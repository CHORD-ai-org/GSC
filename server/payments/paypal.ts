/**
 * PayPal Orders v2 + official webhook signature verification.
 * No card data touches GSC; all calls are server-to-server with an access token.
 */
import { createHash } from 'node:crypto';
import type { Config } from '../config.ts';
import type { CheckoutResult, PaymentProvider, WebhookEvent } from './provider.ts';
import { randomUUID } from 'node:crypto';

const BASE = { sandbox: 'https://api-m.sandbox.paypal.com', live: 'https://api-m.paypal.com' } as const;

let cachedToken: { token: string; expiresAt: number } | null = null;

async function accessToken(config: Config, fetchImpl: typeof fetch = fetch): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.token;
  if (!config.paypalClientId || !config.paypalClientSecret) throw new Error('paypal_not_configured');
  const res = await fetchImpl(`${BASE[config.paypalEnv]}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      authorization: `Basic ${Buffer.from(`${config.paypalClientId}:${config.paypalClientSecret}`).toString('base64')}`,
      'content-type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`paypal_auth_failed:${res.status}`);
  const json = await res.json() as { access_token: string; expires_in: number };
  cachedToken = { token: json.access_token, expiresAt: Date.now() + json.expires_in * 1000 };
  return json.access_token;
}

export class PayPalProvider implements PaymentProvider {
  readonly channel = 'paypal' as const;
  private readonly config: Config;
  private readonly fetchImpl: typeof fetch;
  constructor(config: Config, fetchImpl: typeof fetch = fetch) {
    this.config = config;
    this.fetchImpl = fetchImpl;
  }

  async createCheckout(input: Parameters<PaymentProvider['createCheckout']>[0]): Promise<CheckoutResult> {
    const token = await accessToken(this.config, this.fetchImpl);
    const externalId = `gsc-${randomUUID()}`;
    const res = await this.fetchImpl(`${BASE[this.config.paypalEnv]}/v2/checkout/orders`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
        'paypal-request-id': externalId,
      },
      body: JSON.stringify({
        id: externalId,
        intent: 'CAPTURE',
        purchase_units: [{
          /* CREDITS_PLAN §9.1: 4th segment carries the PayPal order id so the
             webhook can find the exact order for credit-pack accounting.
             Old 3-segment references stay valid (subscription path). */
          reference_id: `${input.kind}:${input.planId}:${input.userId}:${externalId}`,
          amount: { currency_code: 'USD', value: (input.amountUsdCents / 100).toFixed(2) },
        }],
        application_context: { return_url: input.returnUrl, cancel_url: input.cancelUrl, user_action: 'PAY_NOW' },
      }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) throw new Error(`paypal_order_failed:${res.status}`);
    const order = await res.json() as { id: string; links?: { rel: string; href: string }[] };
    const approve = order.links?.find((l) => l.rel === 'approve')?.href;
    if (!approve) throw new Error('paypal_approve_link_missing');
    /* D2: return the REAL PayPal order id — capture requires it. The local id
       stays in reference_id (webhook matching) and is passed back to the
       caller as `localOrderId`. */
    return { orderId: order.id, approveUrl: approve, localOrderId: externalId };
  }

  /** Capture an approved order. Only CAPTURED authorizes entitlement. */
  async capture(orderId: string): Promise<void> {
    const token = await accessToken(this.config, this.fetchImpl);
    const res = await this.fetchImpl(`${BASE[this.config.paypalEnv]}/v2/checkout/orders/${orderId}/capture`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) throw new Error(`paypal_capture_failed:${res.status}`);
  }

  async verifyWebhook(input: Parameters<PaymentProvider['verifyWebhook']>[0]): Promise<WebhookEvent[]> {
    const header = (name: string) => {
      const v = input.headers[name.toLowerCase()];
      return Array.isArray(v) ? v[0] : v;
    };
    const transmissionId = header('paypal-transmission-id');
    const transmissionTime = header('paypal-transmission-time');
    const certUrl = header('paypal-cert-url');
    const authAlgo = header('paypal-auth-algo');
    const transmissionSig = header('paypal-transmission-sig');
    if (!transmissionId || !transmissionTime || !certUrl || !authAlgo || !transmissionSig) {
      throw new Error('paypal_webhook_headers_missing');
    }
    // Official verification endpoint — never compare the token ourselves.
    const token = await accessToken(this.config, this.fetchImpl);
    const raw = JSON.stringify({
      auth_algo: authAlgo,
      cert_url: certUrl,
      transmission_id: transmissionId,
      transmission_sig: transmissionSig,
      transmission_time: transmissionTime,
      webhook_id: this.config.paypalWebhookId,
      webhook_event: JSON.parse(input.rawBody),
    });
    const res = await this.fetchImpl(`${BASE[this.config.paypalEnv]}/v1/notifications/verify-webhook-signature`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: raw,
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`paypal_verify_failed:${res.status}`);
    const verdict = await res.json() as { verification_status: string };
    if (verdict.verification_status !== 'SUCCESS') throw new Error('paypal_webhook_unverified');
    const payload = JSON.parse(input.rawBody) as { id: string; event_type: string; resource?: Record<string, unknown> };
    return [{ id: payload.id, type: payload.event_type, resource: payload.resource ?? {} }];
  }

  /** SHA-256 of the raw body, stored with each webhook event for audit. */
  static payloadHash(raw: string): string {
    return createHash('sha256').update(raw).digest('hex');
  }
}
