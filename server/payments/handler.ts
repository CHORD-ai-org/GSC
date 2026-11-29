/**
 * PAYMENT_SYSTEM_PLAN batch B — webhook business effects.
 * Signature is verified by the provider first; this layer is idempotent and
 * channel-agnostic: only COMPLETED grants, only REFUNDED/CANCELED revokes.
 */
import type { Database } from '../persistence/client.ts';
import type { Channel, OrderStatus } from '../repo/payments.ts';
import {
  grantEntitlement, markWebhookEvent, recordWebhookEvent, revokeEntitlement,
  transitionOrder,
} from '../repo/payments.ts';
import type { WebhookEvent } from './provider.ts';

export type WebhookOutcome = { duplicated: boolean; effect: string; userId?: string };

const COMPLETED = new Set([
  // Only money actually captured grants access. ORDER.APPROVED means the buyer
  // clicked "agree" but no payment has happened yet — never grant on it.
  'PAYMENT.CAPTURE.COMPLETED',
  'BILLING.SUBSCRIPTION.ACTIVATED',
  'BILLING.SUBSCRIPTION.RENEWED',
]);
const REVOKED = new Set([
  'PAYMENT.CAPTURE.REFUNDED',
  'BILLING.SUBSCRIPTION.CANCELED',
  'BILLING.SUBSCRIPTION.EXPIRED',
  'RISK.DISPUTE.CREATED',
]);

function userIdFromResource(resource: Record<string, unknown>): string | undefined {
  const ref = (resource.purchase_units as { reference_id?: string }[] | undefined)?.[0]?.reference_id
    ?? (resource as { custom_id?: string }).custom_id;
  // reference_id = "<kind>:<plan>:<userId>"
  const parts = typeof ref === 'string' ? ref.split(':') : [];
  return parts.length === 3 ? parts[2] : undefined;
}

export async function handleWebhookEvent(
  db: Database,
  input: { channel: Channel; event: WebhookEvent; payloadHash: string },
): Promise<WebhookOutcome> {
  const fresh = await recordWebhookEvent(db, {
    channel: input.channel,
    eventId: input.event.id,
    type: input.event.type,
    payloadHash: input.payloadHash,
  });
  if (!fresh) return { duplicated: true, effect: 'none' };
  try {
    const userId = userIdFromResource(input.event.resource);
    if (COMPLETED.has(input.event.type) && userId) {
      const planId = String((input.event.resource.purchase_units as { reference_id?: string }[] | undefined)?.[0]?.reference_id?.split(':')[1] ?? 'pro');
      await grantEntitlement(db, { userId, planId });
      await markWebhookEvent(db, input.channel, input.event.id, 'processed');
      return { duplicated: false, effect: 'entitlement_granted', userId };
    }
    if (REVOKED.has(input.event.type) && userId) {
      await revokeEntitlement(db, userId);
      await markWebhookEvent(db, input.channel, input.event.id, 'processed');
      return { duplicated: false, effect: 'entitlement_revoked', userId };
    }
    await markWebhookEvent(db, input.channel, input.event.id, 'processed');
    return { duplicated: false, effect: 'no_op', userId };
  } catch (e) {
    await markWebhookEvent(db, input.channel, input.event.id, 'failed');
    throw e;
  }
}

/** Authoritative order transition helper (payment handler only, not exposed to UI). */
export function advanceOrder(db: Database, orderId: string, status: OrderStatus) {
  return transitionOrder(db, orderId, status);
}
