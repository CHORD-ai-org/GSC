import { beforeAll, describe, expect, it } from 'vitest';
import { createDatabase, type DatabaseHandle } from '../persistence/client.ts';
import { migrationSql } from '../persistence/migrate.ts';
import { users } from '../persistence/schema.ts';
import { acFromCents, createOrder, creditPackBalance, grantCreditPack, listCreditPacks } from '../repo/payments.ts';
import { handleWebhookEvent } from './handler.ts';

const USER = 'usr_pack_test';
let handle: DatabaseHandle;

beforeAll(async () => {
  handle = createDatabase();
  await handle.exec(migrationSql());
  await handle.db.insert(users).values({ id: USER, name: 'Pack fixture', created_at: new Date() }).onConflictDoNothing();
});

describe('CREDITS_PLAN §9.1 — independent credit pack ledger', () => {
  it('converts cents to AC at 1 AC = 0.1 cents', () => {
    expect(acFromCents(9990)).toBe(999);
    expect(acFromCents(0)).toBe(0);
    expect(acFromCents(5)).toBe(0);
  });

  it('grants once per order and never twice', async () => {
    const order = await createOrder(handle.db, {
      userId: USER, channel: 'paypal', kind: 'credit_pack', planId: 'pro',
      amountUsdCents: 9990, externalOrderId: 'pack-once-1',
    });
    const a = await grantCreditPack(handle.db, { userId: USER, orderId: order.id, amountUsdCents: 9990 });
    const b = await grantCreditPack(handle.db, { userId: USER, orderId: order.id, amountUsdCents: 9990 });
    expect(a.granted).toBe(true);
    expect(b.granted).toBe(false);
    expect(a.grantedAc).toBe(999);
    expect(b.packId).toBe(a.packId);
    expect(await creditPackBalance(handle.db, USER)).toBe(999);
  });

  it('webhook credits a pack order and ignores a duplicate event', async () => {
    const externalId = 'pack-wh-1';
    const order = await createOrder(handle.db, {
      userId: USER, channel: 'paypal', kind: 'credit_pack', planId: 'pro',
      amountUsdCents: 5000, externalOrderId: externalId,
    });
    const before = await creditPackBalance(handle.db, USER);
    const event = {
      id: 'WH-PACK-1', type: 'PAYMENT.CAPTURE.COMPLETED',
      resource: { purchase_units: [{ reference_id: `credit_pack:pro:${USER}:${externalId}` }] },
    };
    const first = await handleWebhookEvent(handle.db, { channel: 'paypal', event, payloadHash: 'h1' });
    const second = await handleWebhookEvent(handle.db, { channel: 'paypal', event, payloadHash: 'h1' });
    expect(first.effect).toBe('credit_pack_granted');
    expect(second.duplicated).toBe(true);
    expect(await creditPackBalance(handle.db, USER)).toBe(before + 500);
    const packs = await listCreditPacks(handle.db, USER);
    expect(packs.some((p) => p.order_id === order.id && p.granted_ac === 500)).toBe(true);
  });
});
