import { beforeEach, describe, expect, it } from 'vitest';
import { Readable } from 'node:stream';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { readConfig } from './config.ts';
import { createApiRouter } from './router.ts';
import { createDatabase, type DatabaseHandle } from './persistence/client.ts';
import { migrationSql } from './persistence/migrate.ts';
import { users } from './persistence/schema.ts';
import { appendUsage, createOrder, grantCreditPack, grantEntitlement } from './repo/payments.ts';
import { createApiToken } from './storage/tokens.ts';

const USER = 'usr_quota_test';
let handle: DatabaseHandle;
let router: ReturnType<typeof createApiRouter>;
let token: string;
const secretsDir = '.data/quota-hardstop-test';

function reqWithAuth(url: string, presented: string): IncomingMessage {
  const req = Readable.from([]) as IncomingMessage;
  Object.assign(req, {
    method: 'GET', url,
    headers: { authorization: `Bearer ${presented}` },
    socket: { remoteAddress: '127.0.0.1' },
  });
  return req;
}
async function call(url: string) {
  const res = { statusCode: 200, body: '', headers: {} as Record<string, string>,
    setHeader(this: { headers: Record<string, string> }, k: string, v: string) { this.headers[k.toLowerCase()] = String(v); },
    end(this: { body: string }, c?: string) { this.body = c ?? ''; },
  } as unknown as ServerResponse & { body: string; headers: Record<string, string> };
  await router(reqWithAuth(url, token), res, () => {});
  return { status: res.statusCode, limit: res.headers['x-gsc-limit'] };
}

beforeEach(async () => {
  handle = createDatabase();
  await handle.exec(migrationSql());
  await handle.db.insert(users).values({ id: USER, name: 'Quota fixture', created_at: new Date() });
  token = createApiToken(secretsDir, 'quota-test', 'rw', USER).token;
  router = createApiRouter(readConfig({
    GSC_AUTH_REQUIRED: '1',
    PGLITE_DIR: `${secretsDir}/db`,
  }), handle.db);
});

describe('D — hard-stop counts purchased packs', () => {
  it('allows a request when the subscription is exhausted but a pack has balance', async () => {
    await grantEntitlement(handle.db, { userId: USER, planId: 'pro' }); // 1500 AC
    await appendUsage(handle.db, { userId: USER, kind: 'ac', amount: 1500 });
    expect((await call('/api/v1/clusters')).status).toBe(429);

    const order = await createOrder(handle.db, {
      userId: USER, channel: 'paypal', kind: 'credit_pack', planId: 'pro',
      amountUsdCents: 5000, externalOrderId: 'quota-pack-1',
    });
    await grantCreditPack(handle.db, { userId: USER, orderId: order.id, amountUsdCents: 5000 });
    const allowed = await call('/api/v1/clusters');
    expect(allowed.status).toBe(200);
    expect(allowed.limit).toBeUndefined();
  });

  it('hard-stops when both subscription and packs are exhausted', async () => {
    await grantEntitlement(handle.db, { userId: USER, planId: 'pro' });
    await appendUsage(handle.db, { userId: USER, kind: 'ac', amount: 2000 });
    const res = await call('/api/v1/clusters');
    expect(res.status).toBe(429);
    expect(res.limit).toBe('ac');
  });

  it('hard-stops free default users without an entitlement row', async () => {
    await appendUsage(handle.db, { userId: USER, kind: 'ac', amount: 500 });
    const res = await call('/api/v1/clusters');
    expect(res.status).toBe(429);
    expect(res.limit).toBe('ac');
  });
});
