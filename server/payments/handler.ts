/**
 * PAYMENT_SYSTEM_PLAN batch B — webhook business effects.
 * Signature is verified by the provider first; this layer is idempotent and
 * channel-agnostic: only COMPLETED grants, only REFUNDED/CANCELED revokes.
 */
import type { Database } from '../persistence/client.ts';
import type { Channel, OrderStatus } from '../repo/payments.ts';
import {
  getOrderByExternalId, getWebhookEvent, grantCreditPack, grantEntitlement, markWebhookEvent, recordWebhookEvent,
  revokeEntitlement, transitionOrder,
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
  // reference_id = "<kind>:<plan>:<userId>" or
  // "<kind>:<plan>:<userId>:<orderId>" (credit packs, CREDITS_PLAN §9.1)
  const parts = typeof ref === 'string' ? ref.split(':') : [];
  return parts.length >= 3 ? parts[2] : undefined;
}

export async function handleWebhookEvent(
  db: Database,
  input: { channel: Channel; event: WebhookEvent; payloadHash: string },
): Promise<WebhookOutcome> {
  /* C5：重投语义。
     原实现把失败事件标成 'failed' 后再抛；provider 重投同一 event id 时
     recordWebhookEvent 返回非 fresh → 直接短路成 duplicated → 这笔支付永久丢失。
     现在区分三态：
       - 已 processed：真重复，回放 duplicated
       - 已 failed   ：上次失败，允许重试（把状态重置为 received 再处理）
       - 新事件      ：占位后处理 */
  const prior = await getWebhookEvent(db, input.channel, input.event.id);
  if (prior?.status === 'processed') return { duplicated: true, effect: 'none', userId: prior.user_id ?? undefined };
  if (prior?.status === 'failed') {
    await markWebhookEvent(db, input.channel, input.event.id, 'received');
  } else {
    const fresh = await recordWebhookEvent(db, {
      channel: input.channel,
      eventId: input.event.id,
      type: input.event.type,
      payloadHash: input.payloadHash,
    });
    if (!fresh) return { duplicated: true, effect: 'none' };
  }
  try {
    const userId = userIdFromResource(input.event.resource);
    if (COMPLETED.has(input.event.type) && userId) {
      const ref = String((input.event.resource.purchase_units as { reference_id?: string }[] | undefined)?.[0]?.reference_id ?? '');
      const parts = ref.split(':');
      if (parts[0] === 'credit_pack') {
        // CREDITS_PLAN §9.1: money paid for a pack must create AC, not an entitlement.
        const externalId = parts[3] ?? '';
        const order = externalId ? await getOrderByExternalId(db, input.channel, externalId) : null;
        if (!order) throw new Error('pack_order_not_found');
        const grant = await grantCreditPack(db, {
          userId, orderId: order.id, amountUsdCents: order.amount_usd_cents,
        });
        await transitionOrder(db, order.id, 'captured');
        await markWebhookEvent(db, input.channel, input.event.id, 'processed');
        return { duplicated: false, effect: grant.granted ? 'credit_pack_granted' : 'credit_pack_duplicate', userId };
      }
      const planId = parts[1] || 'pro';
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
