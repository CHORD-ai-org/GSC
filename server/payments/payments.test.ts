import { beforeAll, describe, expect, it } from 'vitest';
import { createDatabase, type DatabaseHandle } from '../persistence/client.ts';
import { migrationSql } from '../persistence/migrate.ts';
import { entitlements } from '../persistence/schema.ts';
import { eq } from 'drizzle-orm';
import type { Config } from '../config.ts';
import { PayPalProvider } from './paypal.ts';
import { handleWebhookEvent } from './handler.ts';
import { getEntitlement } from '../repo/payments.ts';

let handle: DatabaseHandle;
const USER = 'usr_webhook_test';

const CONFIG = {
  paypalClientId: 'cid', paypalClientSecret: 'secret', paypalWebhookId: 'whid', paypalEnv: 'sandbox',
} as Config;

beforeAll(async () => {
  handle = createDatabase();
  await handle.exec(migrationSql());
  const { users } = await import('../persistence/schema.ts');
  await handle.db.insert(users).values({ id: USER, name: 'Webhook fixture', created_at: new Date() }).onConflictDoNothing();
});

/** Stub fetch: OAuth token + verify-webhook-signature verdict. */
function stubFetch(verdict: string) {
  return (async (url: string, init?: RequestInit) => {
    const u = String(url);
    const body = {
      ok: true, status: 200,
      json: async () => u.includes('/v1/oauth2/token')
        ? { access_token: 'tok', expires_in: 3600 }
        : { verification_status: verdict },
    };
    void init;
    return body;
  }) as unknown as typeof fetch;
}

const HEADERS = {
  'paypal-transmission-id': 't1',
  'paypal-transmission-time': '2026-11-29T00:00:00Z',
  'paypal-cert-url': 'https://api-m.sandbox.paypal.com/cert.pem',
  'paypal-auth-algo': 'SHA256withRSA',
  'paypal-transmission-sig': 'sig',
};

function event(id: string, type: string, referenceId: string) {
  return { id, type, resource: { purchase_units: [{ reference_id: referenceId }] } };
}

describe('PAYMENT_SYSTEM_PLAN batch B — PayPal verification', () => {
  it('accepts a verified event and rejects an unverified one', async () => {
    const provider = new PayPalProvider(CONFIG, stubFetch('SUCCESS'));
    const raw = JSON.stringify({ id: 'WH-1', event_type: 'PAYMENT.CAPTURE.COMPLETED' });
    const events = await provider.verifyWebhook({ headers: HEADERS, rawBody: raw });
    expect(events).toHaveLength(1);
    expect(events[0].id).toBe('WH-1');
    const bad = new PayPalProvider(CONFIG, stubFetch('FAILURE'));
    await expect(bad.verifyWebhook({ headers: HEADERS, rawBody: raw })).rejects.toThrow('unverified');
  });

  it('rejects missing signature headers', async () => {
    const provider = new PayPalProvider(CONFIG, stubFetch('SUCCESS'));
    await expect(provider.verifyWebhook({ headers: {}, rawBody: '{}' })).rejects.toThrow('headers_missing');
  });
});

describe('webhook business effects', () => {
  it('grants entitlement once on COMPLETED and ignores duplicates', async () => {
    const first = await handleWebhookEvent(handle.db, {
      channel: 'paypal', event: event('WH-2', 'PAYMENT.CAPTURE.COMPLETED', `subscription:max:${USER}`),
      payloadHash: 'hash2',
    });
    expect(first).toMatchObject({ duplicated: false, effect: 'entitlement_granted', userId: USER });
    expect((await getEntitlement(handle.db, USER))?.plan).toBe('max');
    const again = await handleWebhookEvent(handle.db, {
      channel: 'paypal', event: event('WH-2', 'PAYMENT.CAPTURE.COMPLETED', `subscription:max:${USER}`),
      payloadHash: 'hash2',
    });
    expect(again).toMatchObject({ duplicated: true, effect: 'none' });
  });

  it('revokes on REFUNDED', async () => {
    const out = await handleWebhookEvent(handle.db, {
      channel: 'paypal', event: event('WH-3', 'PAYMENT.CAPTURE.REFUNDED', `subscription:max:${USER}`),
      payloadHash: 'hash3',
    });
    expect(out.effect).toBe('entitlement_revoked');
    expect(await getEntitlement(handle.db, USER)).toBeNull();
  });

  it('does not grant on APPROVED alone (only captured money is authoritative)', async () => {
    const approved = await handleWebhookEvent(handle.db, {
      channel: 'paypal', event: event('WH-4', 'CHECKOUT.ORDER.APPROVED', `subscription:pro:${USER}`),
      payloadHash: 'hash4',
    });
    expect(approved.effect).toBe('no_op');
    expect(await getEntitlement(handle.db, USER)).toBeNull();
  });
});
