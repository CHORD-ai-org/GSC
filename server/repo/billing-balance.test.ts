import { beforeEach, describe, expect, it } from 'vitest';
import { createDatabase, type DatabaseHandle } from '../persistence/client.ts';
import { migrationSql } from '../persistence/migrate.ts';
import { users } from '../persistence/schema.ts';
import { appendUsage, createOrder, getAcBalance, grantCreditPack, grantEntitlement, listUsage } from './payments.ts';

const USER = 'usr_balance_test';
let handle: DatabaseHandle;

beforeEach(async () => {
  handle = createDatabase();
  await handle.exec(migrationSql());
  await handle.db.insert(users).values({ id: USER, name: 'Balance fixture', created_at: new Date() });
});

describe('B — balance queries', () => {
  it('free default: 500 AC allowance, no entitlement row', async () => {
    const b = await getAcBalance(handle.db, USER);
    expect(b.plan).toBe('free');
    expect(b.source).toBe('free_default');
    expect(b.subscription_allowance).toBe(500);
    expect(b.available).toBe(500);
  });

  it('subscription: remaining = allowance - usage, pack added separately', async () => {
    await grantEntitlement(handle.db, { userId: USER, planId: 'pro' });
    await appendUsage(handle.db, { userId: USER, kind: 'ac', amount: 100 });
    const order = await createOrder(handle.db, {
      userId: USER, channel: 'paypal', kind: 'credit_pack', planId: 'pro',
      amountUsdCents: 5000, externalOrderId: 'bal-pack-1',
    });
    await grantCreditPack(handle.db, { userId: USER, orderId: order.id, amountUsdCents: 5000 });
    const b = await getAcBalance(handle.db, USER);
    expect(b.plan).toBe('pro');
    expect(b.subscription_allowance).toBe(1500);
    expect(b.used_this_period).toBe(100);
    expect(b.subscription_remaining).toBe(1400);
    expect(b.pack_balance).toBe(500);
    expect(b.available).toBe(1900);
    expect(b.source).toBe('subscription');
  });

  it('pack-only user still gets a balance (no entitlement)', async () => {
    const order = await createOrder(handle.db, {
      userId: USER, channel: 'paypal', kind: 'credit_pack', planId: 'pro',
      amountUsdCents: 2000, externalOrderId: 'bal-pack-2',
    });
    await grantCreditPack(handle.db, { userId: USER, orderId: order.id, amountUsdCents: 2000 });
    const b = await getAcBalance(handle.db, USER);
    expect(b.pack_balance).toBe(200);
    expect(b.available).toBeGreaterThanOrEqual(200);
  });
});

describe('B — usage paging', () => {
  it('returns newest first with a working cursor', async () => {
    for (let i = 1; i <= 5; i += 1) {
      await appendUsage(handle.db, { userId: USER, kind: 'ac', amount: i, model: 'm' });
    }
    const page1 = await listUsage(handle.db, USER, { limit: 2, kind: 'ac' });
    expect(page1.rows).toHaveLength(2);
    expect(page1.rows[0].amount).toBe(5);
    expect(page1.next_cursor).toBeTruthy();
    const page2 = await listUsage(handle.db, USER, { limit: 2, kind: 'ac', cursor: page1.next_cursor! });
    expect(page2.rows[0].amount).toBeLessThan(page1.rows[1].amount);
    expect(page2.rows.some((r) => r.id === page1.rows[0].id)).toBe(false);
  });
});
