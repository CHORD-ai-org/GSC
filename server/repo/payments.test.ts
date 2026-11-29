import { beforeAll, describe, expect, it } from 'vitest';
import { createDatabase, type DatabaseHandle } from '../persistence/client.ts';
import { migrationSql } from '../persistence/migrate.ts';
import {
  appendUsage, createOrder, getEntitlement, grantEntitlement, isPlan, markWebhookEvent,
  PLANS, putProviderPrice, recordWebhookEvent, revokeEntitlement, transitionOrder, usageSince,
} from './payments.ts';

let handle: DatabaseHandle;
const USER = 'usr_payment_test';

beforeAll(async () => {
  handle = createDatabase();
  await handle.exec(migrationSql());
  await handle.db.insert((await import('../persistence/schema.ts')).users).values({
    id: USER, name: 'Payment fixture', created_at: new Date(),
  }).onConflictDoNothing();
});

describe('PAYMENT_SYSTEM_PLAN batch A — v4 plans', () => {
  it('matches founder-set price points and quotas', () => {
    expect(PLANS.pro.priceCents).toBe(990);
    expect(PLANS.max.priceCents).toBe(3_990);
    expect(PLANS.business.priceCents).toBe(2_990);
    expect(PLANS.business.seats).toBe(10);
    expect(isPlan('pro')).toBe(true);
    expect(isPlan('enterprise')).toBe(false);
  });
});

describe('order state machine and webhook idempotency', () => {
  it('rejects illegal transitions and duplicate external orders', async () => {
    const order = await createOrder(handle.db, {
      userId: USER, channel: 'paypal', kind: 'subscription', planId: 'pro',
      amountUsdCents: 990, externalOrderId: 'PAY-ORDER-1',
    });
    expect(order.status).toBe('created');
    await expect(transitionOrder(handle.db, order.id, 'refunded')).rejects.toThrow('illegal_transition');
    const captured = await transitionOrder(handle.db, order.id, 'captured');
    expect(captured.status).toBe('captured');
    await expect(transitionOrder(handle.db, order.id, 'captured')).rejects.toThrow('illegal_transition');
    await expect(createOrder(handle.db, {
      userId: USER, channel: 'paypal', kind: 'subscription', planId: 'pro',
      amountUsdCents: 990, externalOrderId: 'PAY-ORDER-1',
    })).rejects.toThrow();
  });

  it('records an event once and allows marking it processed', async () => {
    const input = { channel: 'paypal' as const, eventId: 'WH-EVT-1', type: 'PAYMENT.CAPTURE.COMPLETED', payloadHash: 'hash1' };
    expect(await recordWebhookEvent(handle.db, input)).toBe(true);
    expect(await recordWebhookEvent(handle.db, input)).toBe(false);
    await markWebhookEvent(handle.db, 'paypal', 'WH-EVT-1', 'processed');
  });
});

describe('entitlements and usage ledger', () => {
  it('grants/updates a channel-independent entitlement and revokes it', async () => {
    const ent = await grantEntitlement(handle.db, { userId: USER, planId: 'max', externalSubId: 'sub_1' });
    expect(ent.plan).toBe('max');
    expect(ent.bt_allowance_bytes).toBe(80_000_000_000);
    expect(ent.ac_allowance).toBe(8_000);
    const again = await grantEntitlement(handle.db, { userId: USER, planId: 'pro' });
    expect(again.id).toBe(ent.id); // update in place, no duplicate active rows
    expect(again.plan).toBe('pro');
    expect((await getEntitlement(handle.db, USER))?.plan).toBe('pro');
    await revokeEntitlement(handle.db, USER);
    expect(await getEntitlement(handle.db, USER)).toBeNull();
  });

  it('rejects non-positive usage and sums only the current period', async () => {
    await expect(appendUsage(handle.db, { userId: USER, kind: 'bt', amount: 0 })).rejects.toThrow('invalid_usage_amount');
    await appendUsage(handle.db, { userId: USER, kind: 'bt', amount: 1024, requestId: 'req-1' });
    await appendUsage(handle.db, { userId: USER, kind: 'ac', amount: 250, provider: 'deepseek', model: 'v4.1-flash' });
    const since = new Date(Date.now() - 60_000);
    expect(await usageSince(handle.db, USER, since, 'bt')).toBe(1024);
    expect(await usageSince(handle.db, USER, since, 'ac')).toBe(250);
    expect(await usageSince(handle.db, USER, new Date(Date.now() + 60_000), 'bt')).toBe(0);
  });

  it('upserts versioned provider prices', async () => {
    await putProviderPrice(handle.db, { version: 'v1', provider: 'deepseek', model: 'v4.1-flash', inMicro: 150, outMicro: 600, cacheMicro: 3 });
    await putProviderPrice(handle.db, { version: 'v1', provider: 'deepseek', model: 'v4.1-flash', inMicro: 300, outMicro: 1200, cacheMicro: 6 });
  });
});
