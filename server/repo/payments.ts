/**
 * PAYMENT_SYSTEM_PLAN batch A — payment orders, webhook idempotency and entitlements.
 * Channel domain reserves 'usdt'; only 'paypal' is produced by the current code.
 */
import { randomUUID } from 'node:crypto';
import { and, eq, gte, sql } from 'drizzle-orm';
import type { Database } from '../persistence/client.ts';
import { creditPacks, entitlements, paymentOrders, paymentWebhookEvents, providerPrices, usageLedger, users } from '../persistence/schema.ts';
import { desc, lt } from 'drizzle-orm';

export type Channel = 'paypal' | 'usdt';
export type OrderStatus = 'created' | 'authorized' | 'captured' | 'refunded' | 'canceled';
export type EntitlementStatus = 'active' | 'past_due' | 'canceled';

const ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  created: ['authorized', 'captured', 'canceled'],
  authorized: ['captured', 'canceled'],
  captured: ['refunded'],
  refunded: [],
  canceled: [],
};

export type PlanQuota = { plan: string; btBytes: number; ac: number; seats: number; priceCents: number; periodDays: number };

/** v4 plans (PRICING_PLAN.md). BT GB = 10^9 bytes. */
export const PLANS: Record<string, PlanQuota> = {
  free: { plan: 'free', btBytes: 1_000_000_000, ac: 500, seats: 1, priceCents: 0, periodDays: 30 },
  pro: { plan: 'pro', btBytes: 15_000_000_000, ac: 1_500, seats: 1, priceCents: 990, periodDays: 30 },
  max: { plan: 'max', btBytes: 80_000_000_000, ac: 8_000, seats: 3, priceCents: 3_990, periodDays: 30 },
  business: { plan: 'business', btBytes: 60_000_000_000, ac: 6_000, seats: 10, priceCents: 2_990, periodDays: 30 },
};

export function isPlan(id: string): id is keyof typeof PLANS {
  return Object.hasOwn(PLANS, id);
}

export function createOrder(
  db: Database,
  input: { userId: string; channel: Channel; kind: 'subscription' | 'credit_pack'; planId: string; amountUsdCents: number; externalOrderId: string; providerOrderId?: string },
): Promise<typeof paymentOrders.$inferSelect> {
  if (!isPlan(input.planId) && input.kind === 'subscription') throw new Error('unknown_plan');
  const now = new Date();
  return db.insert(paymentOrders).values({
    id: `pay_${randomUUID()}`,
    user_id: input.userId,
    channel: input.channel,
    kind: input.kind,
    plan_id: input.planId,
    status: 'created',
    amount_usd_cents: input.amountUsdCents,
    external_order_id: input.externalOrderId,
    provider_order_id: input.providerOrderId ?? null,
    created_at: now,
    updated_at: now,
  }).returning().then((rows) => rows[0]);
}

export function getOrderByExternalId(db: Database, channel: Channel, externalOrderId: string) {
  return db.select().from(paymentOrders).where(and(
    eq(paymentOrders.channel, channel),
    eq(paymentOrders.external_order_id, externalOrderId),
  )).then((r) => r[0] ?? null);
}

export function transitionOrder(db: Database, orderId: string, next: OrderStatus) {
  return db.transaction(async (tx) => {
    const order = await tx.select().from(paymentOrders).where(eq(paymentOrders.id, orderId)).then((r) => r[0]);
    if (!order) throw new Error('order_not_found');
    if (!ORDER_TRANSITIONS[order.status as OrderStatus]?.includes(next)) throw new Error(`illegal_transition:${order.status}->${next}`);
    const updated = await tx.update(paymentOrders)
      .set({ status: next, updated_at: new Date() })
      .where(eq(paymentOrders.id, orderId))
      .returning();
    return updated[0];
  });
}

/**
 * Webhook idempotency: insert (channel, event_id). Returns false on a duplicate,
 * so the caller can acknowledge with 2xx without re-processing the business effect.
 */
export function recordWebhookEvent(
  db: Database,
  input: { channel: Channel; eventId: string; type: string; payloadHash: string },
): Promise<boolean> {
  return db.insert(paymentWebhookEvents).values({
    id: input.eventId,
    channel: input.channel,
    type: input.type,
    payload_hash: input.payloadHash,
    status: 'received',
    received_at: new Date(),
  }).onConflictDoNothing().returning({ id: paymentWebhookEvents.id }).then((rows) => rows.length > 0);
}

/** C5: 读一条已有 webhook 事件（重投判三态用）。 */
export async function getWebhookEvent(
  db: Database,
  channel: Channel,
  eventId: string,
): Promise<{ status: string; user_id: string | null } | undefined> {
  const [row] = await db
    .select({ status: paymentWebhookEvents.status, user_id: paymentWebhookEvents.user_id })
    .from(paymentWebhookEvents)
    .where(and(eq(paymentWebhookEvents.channel, channel), eq(paymentWebhookEvents.id, eventId)))
    .limit(1)
  return row ?? undefined
}

export function markWebhookEvent(db: Database, channel: Channel, eventId: string, status: 'received' | 'processed' | 'failed') {
  return db.update(paymentWebhookEvents).set({ status }).where(and(
    eq(paymentWebhookEvents.channel, channel),
    eq(paymentWebhookEvents.id, eventId),
  ));
}

/** Entitlement is channel-independent: it never stores the payment channel. */
export function grantEntitlement(
  db: Database,
  input: { userId: string; planId: string; externalSubId?: string; now?: Date },
): Promise<typeof entitlements.$inferSelect> {
  const plan = PLANS[input.planId];
  if (!plan) throw new Error('unknown_plan');
  const now = input.now ?? new Date();
  const periodEnd = new Date(now.getTime() + plan.periodDays * 86_400_000);
  const active = db.select().from(entitlements).where(and(
    eq(entitlements.user_id, input.userId),
    eq(entitlements.status, 'active'),
  )).then((rows) => rows[0]);
  return active.then((existing) => {
    if (existing) {
      return db.update(entitlements).set({
        plan: input.planId,
        bt_allowance_bytes: plan.btBytes,
        ac_allowance: plan.ac,
        period_start: now,
        period_end: periodEnd,
        external_sub_id: input.externalSubId ?? existing.external_sub_id,
        status: 'active',
        updated_at: now,
      }).where(eq(entitlements.id, existing.id)).returning().then((r) => r[0]);
    }
    return db.insert(entitlements).values({
      id: `ent_${randomUUID()}`,
      user_id: input.userId,
      plan: input.planId,
      status: 'active',
      bt_allowance_bytes: plan.btBytes,
      ac_allowance: plan.ac,
      period_start: now,
      period_end: periodEnd,
      external_sub_id: input.externalSubId ?? null,
      created_at: now,
      updated_at: now,
    }).returning().then((r) => r[0]);
  });
}

export function revokeEntitlement(db: Database, userId: string) {
  return db.update(entitlements)
    .set({ status: 'canceled', updated_at: new Date() })
    .where(and(eq(entitlements.user_id, userId), eq(entitlements.status, 'active')));
}

export function getEntitlement(db: Database, userId: string) {
  return db.select().from(entitlements).where(and(
    eq(entitlements.user_id, userId),
    eq(entitlements.status, 'active'),
  )).then((rows) => rows[0] ?? null);
}

export async function appendUsage(
  db: Database,
  input: { userId: string; kind: 'bt' | 'ac'; amount: number; provider?: string; model?: string; requestId?: string },
) {
  if (!Number.isFinite(input.amount) || input.amount <= 0) throw new Error('invalid_usage_amount');
  return db.insert(usageLedger).values({
    id: `use_${randomUUID()}`,
    user_id: input.userId,
    kind: input.kind,
    amount: Math.round(input.amount),
    provider: input.provider ?? null,
    model: input.model ?? null,
    request_id: input.requestId ?? null,
    created_at: new Date(),
  }).returning().then((r) => r[0]);
}

/** Sum of metered usage since the active period started (BT bytes / AC units). */
export async function usageSince(db: Database, userId: string, since: Date, kind: 'bt' | 'ac') {
  /* C2: 在 SQL 里聚合。原实现把该用户**全部**用量行读进内存再 filter 求和，
     而这条查询在每个鉴权请求的配额闸门上都跑一次——是条与数据量无关的常数税。
     现在走 (user_id, kind, created_at) 索引做一次范围扫描。 */
  const [row] = await db
    .select({ total: sql<number>`coalesce(sum(${usageLedger.amount}), 0)::int` })
    .from(usageLedger)
    .where(and(
      eq(usageLedger.user_id, userId),
      eq(usageLedger.kind, kind),
      gte(usageLedger.created_at, since),
    ));
  return Number(row?.total ?? 0);
}

export function putProviderPrice(
  db: Database,
  input: { version: string; provider: string; model: string; inMicro: number; outMicro: number; cacheMicro: number; effectiveFrom?: Date },
) {
  return db.insert(providerPrices).values({
    version: input.version,
    provider: input.provider,
    model: input.model,
    in_miss_micro_usd: input.inMicro,
    out_micro_usd: input.outMicro,
    cache_micro_usd: input.cacheMicro,
    effective_from: input.effectiveFrom ?? new Date(),
  }).onConflictDoUpdate({
    target: [providerPrices.version, providerPrices.provider, providerPrices.model],
    set: {
      in_miss_micro_usd: input.inMicro,
      out_micro_usd: input.outMicro,
      cache_micro_usd: input.cacheMicro,
      effective_from: input.effectiveFrom ?? new Date(),
    },
  });
}


/* CREDITS_PLAN §9.1 — independent credit pack ledger.
   1 AC = $0.001 = 0.1 US cents, so a $9.99 pack grants 9_990 / 10 = 999 AC.
   Integer division is intentional: the price table is in whole cents. */
export function acFromCents(amountUsdCents: number): number {
  if (!Number.isInteger(amountUsdCents) || amountUsdCents <= 0) return 0;
  return Math.floor(amountUsdCents / 10);
}

export type CreditPackGrant = { granted: boolean; packId: string; grantedAc: number };

/** Idempotent by order_id — a duplicated webhook returns granted:false. */
export async function grantCreditPack(
  db: Database,
  input: { userId: string; orderId: string; amountUsdCents: number; now?: Date },
): Promise<CreditPackGrant> {
  const grantedAc = acFromCents(input.amountUsdCents);
  if (grantedAc <= 0) throw new Error('invalid_pack_amount');
  const existing = await db.select().from(creditPacks)
    .where(eq(creditPacks.order_id, input.orderId)).limit(1);
  if (existing[0]) {
    return { granted: false, packId: existing[0].id, grantedAc: existing[0].granted_ac };
  }
  const now = input.now ?? new Date();
  const id = `pack_${randomUUID()}`;
  try {
    await db.insert(creditPacks).values({
      id, user_id: input.userId, order_id: input.orderId,
      granted_ac: grantedAc, used_ac: 0, status: 'active',
      created_at: now, updated_at: now,
    });
    return { granted: true, packId: id, grantedAc };
  } catch (e) {
    // Concurrent duplicate webhook: unique(order_id) wins, re-read the winner.
    const raced = await db.select().from(creditPacks)
      .where(eq(creditPacks.order_id, input.orderId)).limit(1);
    if (raced[0]) return { granted: false, packId: raced[0].id, grantedAc: raced[0].granted_ac };
    throw e;
  }
}

/** Unused AC across all active packs. Consumed AC is tracked in usage_ledger
    (kind='ac'); this function returns grant-minus-used without mutating. */
export async function creditPackBalance(db: Database, userId: string): Promise<number> {
  const rows = await db.select().from(creditPacks).where(and(
    eq(creditPacks.user_id, userId),
    eq(creditPacks.status, 'active'),
  ));
  return rows.reduce((sum, r) => sum + Math.max(0, r.granted_ac - r.used_ac), 0);
}

export async function listCreditPacks(db: Database, userId: string) {
  return db.select().from(creditPacks).where(eq(creditPacks.user_id, userId));
}


/**
 * C2: 配额闸门要的两个数（AC 可用余额、BT 是否超限），一次查询解决。
 *
 * 原实现每请求要 getAcBalance（entitlement + pack + usage 三条）再单独 getEntitlement
 * 再 usageSince('bt')——认证用户每个请求 4 次往返，而且 usage 是内存求和。
 *
 * 前提：没有 entitlement = free plan（500 AC / 30 天），这时 bt 永不超过（free 无 BT 配额）。
 * 返回 null = 未超限；'ac' / 'bt' = 超了哪一项。
 */
export async function quotaLimit(db: Database, userId: string): Promise<'ac' | 'bt' | null> {
  const now = new Date();
  const free = PLANS.free;
  const freeStart = new Date(now.getTime() - free.periodDays * 86_400_000);

  const [entRows, packRows] = await Promise.all([
    db.select().from(entitlements).where(and(eq(entitlements.user_id, userId), eq(entitlements.status, 'active'))).limit(1),
    db.select().from(creditPacks).where(and(eq(creditPacks.user_id, userId), eq(creditPacks.status, 'active'))),
  ]);
  const ent = entRows[0] ?? null;
  const pack = packRows.reduce((sum, r) => sum + Math.max(0, r.granted_ac - r.used_ac), 0);

  const since = ent ? ent.period_start : freeStart;
  const [acUsed, btUsed] = await Promise.all([
    usageSince(db, userId, since, 'ac'),
    ent ? usageSince(db, userId, since, 'bt') : Promise.resolve(0),
  ]);

  const acAllowance = ent ? ent.ac_allowance : free.ac;
  const available = Math.max(0, acAllowance - acUsed) + pack;
  if (available <= 0) return 'ac';
  if (ent && btUsed >= ent.bt_allowance_bytes) return 'bt';
  return null;
}

/* B — balance and usage queries. Three balances stay separate on purpose:
   a subscription allowance resets, a purchased pack does not. */
export type AcBalance = {
  plan: string;
  period_start: string | null;
  period_end: string | null;
  subscription_allowance: number;
  used_this_period: number;
  subscription_remaining: number;
  pack_balance: number;
  available: number;
  source: 'subscription' | 'free_default' | 'pack_only';
  /** 该档位允许的席位数（PLANS 声明值）。 */
  seats: number;
  /**
   * 已用席位 = 工作区账号数。
   * 注意：这只是**可见**，不构成准入限制——GSC 目前没有「工作区成员」这张表，
   * 成员是按项目（cluster）挂的。要做真限制，得先定义超用时是拒绝邀请还是照收。
   */
  seats_used: number;
};

/** 工作区账号数。用于席位「可见化」——不做准入判定。 */
async function countUsers(db: Database): Promise<number> {
  const rows = await db.select({ n: sql<number>`count(*)::int` }).from(users);
  return Number(rows[0]?.n ?? 0);
}

export async function getAcBalance(db: Database, userId: string, now = new Date()): Promise<AcBalance> {
  const [ent, pack] = await Promise.all([
    getEntitlement(db, userId),
    creditPackBalance(db, userId),
  ]);
  if (!ent) {
    // Free default: 500 AC / 30 days, no entitlement row (decision §11.6 #3).
    const free = PLANS.free;
    const periodStart = new Date(now.getTime() - free.periodDays * 86_400_000);
    const used = await usageSince(db, userId, periodStart, 'ac');
    return {
      plan: 'free',
      period_start: periodStart.toISOString(),
      period_end: now.toISOString(),
      subscription_allowance: free.ac,
      used_this_period: used,
      subscription_remaining: Math.max(0, free.ac - used),
      pack_balance: pack,
      available: Math.max(0, free.ac - used) + pack,
      source: pack === 0 ? 'free_default' : 'pack_only',
      seats: free.seats,
      seats_used: await countUsers(db),
    };
  }
  const used = await usageSince(db, userId, ent.period_start, 'ac');
  const remaining = Math.max(0, ent.ac_allowance - used);
  return {
    plan: ent.plan,
    period_start: ent.period_start.toISOString(),
    period_end: ent.period_end.toISOString(),
    subscription_allowance: ent.ac_allowance,
    used_this_period: used,
    subscription_remaining: remaining,
    pack_balance: pack,
    available: remaining + pack,
    source: 'subscription',
    seats: PLANS[ent.plan]?.seats ?? 1,
    seats_used: await countUsers(db),
  };
}

export async function listUsage(
  db: Database,
  userId: string,
  input: { limit?: number; cursor?: string; kind?: 'bt' | 'ac' },
): Promise<{ rows: typeof usageLedger.$inferSelect[]; next_cursor: string | null }> {
  const limit = Math.min(Math.max(input.limit ?? 50, 1), 200);
  const conditions = [eq(usageLedger.user_id, userId)];
  if (input.kind === 'bt' || input.kind === 'ac') conditions.push(eq(usageLedger.kind, input.kind));
  if (input.cursor) {
    const cursorAt = new Date(input.cursor);
    if (!Number.isNaN(cursorAt.getTime())) conditions.push(lt(usageLedger.created_at, cursorAt));
  }
  const rows = await db.select().from(usageLedger)
    .where(and(...conditions))
    .orderBy(desc(usageLedger.created_at))
    .limit(limit + 1);
  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  return {
    rows: page,
    next_cursor: hasMore && page.length ? page[page.length - 1].created_at.toISOString() : null,
  };
}
