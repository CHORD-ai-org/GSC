/**
 * PAYMENT_SYSTEM_PLAN batch B — channel abstraction.
 * Interface only: PayPal is implemented; the `usdt` branch is reserved but
 * never registered, so no USDT adapter/price feed/UI entry exists.
 */
import type { Channel } from '../repo/payments.ts';

export type CheckoutResult = { orderId: string; approveUrl: string; localOrderId?: string };
export type WebhookEvent = { id: string; type: string; resource: Record<string, unknown> };

export interface PaymentProvider {
  readonly channel: Channel;
  /** Create an order and return the hosted-checkout redirect URL. */
  createCheckout(input: {
    userId: string; planId: string; amountUsdCents: number; kind: 'subscription' | 'credit_pack';
    returnUrl: string; cancelUrl: string;
  }): Promise<CheckoutResult>;
  /** Capture an approved order — this is what actually moves the money. */
  capture(orderId: string): Promise<void>;
  /** Verify the raw request and normalize provider events; throw on bad signature. */
  verifyWebhook(input: {
    headers: Record<string, string | string[] | undefined>; rawBody: string;
  }): Promise<WebhookEvent[]>;
}

const registry = new Map<Channel, PaymentProvider>();

export function registerProvider(provider: PaymentProvider): void {
  registry.set(provider.channel, provider);
}

export function providerFor(channel: Channel): PaymentProvider | undefined {
  return registry.get(channel);
}

export function configuredChannels(): Channel[] {
  return [...registry.keys()];
}
