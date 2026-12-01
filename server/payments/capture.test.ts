import { describe, expect, it } from 'vitest';
import { createDatabase } from '../persistence/client.ts';
import { migrationSql } from '../persistence/migrate.ts';
import { readConfig } from '../config.ts';
import { PayPalProvider } from './paypal.ts';
import { createOrder, getOrderByExternalId } from '../repo/payments.ts';
import { handleWebhookEvent } from './handler.ts';
import { creditPackBalance } from '../repo/payments.ts';
import { users } from '../persistence/schema.ts';

const USER = 'usr_capture_test';

describe('D2 — real PayPal order ids and capture', () => {
  it('provider returns the real PayPal order id plus the local matching id', async () => {
    const config = readConfig({ GSC_PAYPAL_CLIENT_ID: 'cid', GSC_PAYPAL_CLIENT_SECRET: 'sec' });
    const fetchImpl = (async (url: string) => {
      if (String(url).includes('/oauth2/token')) {
        return new Response(JSON.stringify({ access_token: 't', expires_in: 3600 }), { status: 200 });
      }
      return new Response(JSON.stringify({
        id: 'PAYPAL-REAL-1',
        links: [
          { rel: 'approve', href: 'https://sandbox.paypal.com/checkoutnow?token=PAYPAL-REAL-1' },
        ],
      }), { status: 200 });
    }) as typeof fetch;
    const result = await new PayPalProvider(config, fetchImpl).createCheckout({
      userId: USER, planId: 'pro', amountUsdCents: 990, kind: 'credit_pack',
      returnUrl: 'http://x', cancelUrl: 'http://y',
    });
    expect(result.orderId).toBe('PAYPAL-REAL-1');
    expect(result.localOrderId).toMatch(/^gsc-/);
  });

  it('webhook crediting still matches by the local id in reference_id', async () => {
    const handle = createDatabase();
    await handle.exec(migrationSql());
    await handle.db.insert(users).values({ id: USER, name: 'Capture fixture', created_at: new Date() });
    const local = 'gsc-local-1';
    const order = await createOrder(handle.db, {
      userId: USER, channel: 'paypal', kind: 'credit_pack', planId: 'pro',
      amountUsdCents: 5000, externalOrderId: local, providerOrderId: 'PAYPAL-REAL-2',
    });
    const stored = await getOrderByExternalId(handle.db, 'paypal', local);
    expect(stored?.id).toBe(order.id);
    expect((stored as unknown as { provider_order_id: string }).provider_order_id).toBe('PAYPAL-REAL-2');

    const result = await handleWebhookEvent(handle.db, {
      channel: 'paypal', payloadHash: 'hash',
      event: {
        id: 'WH-CAP-1', type: 'PAYMENT.CAPTURE.COMPLETED',
        resource: { purchase_units: [{ reference_id: `credit_pack:pro:${USER}:${local}` }] },
      },
    });
    expect(result.effect).toBe('credit_pack_granted');
    expect(await creditPackBalance(handle.db, USER)).toBe(500);
  });
});
