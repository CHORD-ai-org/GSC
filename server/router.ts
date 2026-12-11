import type { IncomingMessage, ServerResponse } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Config } from './config.ts';
import type { Database } from './persistence/client.ts';
import { apiError } from '../src/lib/api.ts';
import {
  validateCreateItemBody,
  validateUpdateItemBody,
} from '../src/lib/items.ts';
import { validateCreateRelationBody } from '../src/lib/relations.ts';
import {
  validateAddContextMemberBody,
  validateCreateContextBody,
  validateUpdateContextBody,
} from '../src/lib/contexts.ts';
import { ApiFailure, sendJson } from './http.ts';
import { metrics, renderMetrics } from './metrics.ts';
import { and, eq, sql } from 'drizzle-orm';
import { RateLimiter, rateRuleFor } from './ratelimit.ts';
import { newRequestId } from './idempotency.ts';
import { logRequest, log } from './log.ts';
import { chatComplete } from './agent/llm.ts';
import { clearLocalUserId, llmPublicConfig, markLlmVerified, readLocalUserId, resolveLlmConfig, writeLlmApiKey, writeLlmSettings, writeLocalUserId } from './storage/settings.ts';
import { isProviderId, detectProvider, USD_PER_MILLION } from '../src/lib/providers.ts';
import { buildOpenApi } from './openapi.ts';
import { handleHttpMcp } from './mcp/http.ts';
import { AUTOMATION_TEMPLATES, templateById, type AutomationCategory, type AutomationTrigger } from './automations/catalog.ts';
import { executeAutomation } from './automations/executor.ts';
import { listRecent, type RecentScope } from './repo/recent.ts';
import {
  createAutomation, listAutomations, getAutomation, updateAutomation, deleteAutomation,
  startRun, finishRun, listRuns, bumpProposalCount,
} from './repo/automations.ts';
import { paymentOrders, taskStages } from './persistence/schema.ts';
import { WatchStore, computeChangeDigests } from './watch.ts';
import { createShareLink, listShareLinks, resolveShareLink, revokeShareLink } from './repo/share-links.ts';
import { renderClusterMarkdown } from './public-page.ts';
import { withAcContext } from './agent/ac-context.ts';
import { AGENTS_TUTORIAL_MD } from './agents-tutorial.ts';
import { createNewsItem, deleteNewsItem, readNews, updateNewsItem } from './storage/news.ts';
import { createItem, deleteItem, getItem, hasOwnedItemWithSourceLabel, ItemVersionConflictError, listDeletedItems, listItems, listItemsPaged, purgeItem, restoreItem, updateItem } from './repo/items.ts';
import { searchAll } from './repo/search.ts';
import { createRelation, deleteRelation, listRelations, listRelationsForItems, relationEndpoints } from './repo/relations.ts';
import { listEvents, listEventsForItems, appendEvent, activityCountsByItem } from './repo/events.ts';
import { getSpatialLayout, putSpatialLayout } from './repo/spatial.ts';
import {
  listSchedules, getSchedule, createSchedule, updateSchedule, deleteSchedule,
} from './repo/schedules.ts';
import { runScheduleNow } from './intel/scheduler.ts';
import { validateCreateScheduleBody, validateUpdateScheduleBody } from '../src/lib/schedules.ts';
import { computeAttribution } from '../src/lib/events.ts';
import {
  addContextMember,
  contextOwner,
  createContext,
  deleteContext,
  getContext,
  listContexts,
  removeContextMember,
  updateContext,
} from './repo/contexts.ts';
import {
  addClusterMember,
  createCluster,
  deleteCluster,
  getCluster,
  itemOwner,
  listClusters,
  removeClusterMember,
  updateCluster,
} from './repo/clusters.ts';
import { createProposal, getProposal, listProposals, rejectProposalsBulk, resolveProposalApplying, checkProposalPending } from './repo/proposals.ts';
import { proposeProjectBrief } from './agent/project-brief.ts';
/* G10 M4/M5 — entity map + export self-check. */
import { buildProjectExport } from './agent/export.ts';
import { detectCqConflicts, proposeEntityMap } from './agent/entities.ts';
import { ensureOutlineNodes, listOutline } from './repo/outline.ts';
import { suggestTitles } from './agent/titler.ts';
import {
  createTagDefinition,
  createTagValue,
  deleteTagValue,
  listTagDefinitions,
  listTagValues,
  setTagValueConfirmed,
  listMetaGroups,
  listTagGroupIds,
  setItemParams,
  getTagValueRow,
  filterItemIds,
} from './repo/tags.ts';
import {
  PROFILE_DEFINITION_ID,
  validateCreateTagDefinitionBody,
  validateCreateTagValueBody,
} from '../src/lib/tags.ts';
import {
  validateAddClusterMemberBody,
  validateCreateClusterBody,
  validateUpdateClusterBody,
} from '../src/lib/clusters.ts';
import {
  validateCreateProposalBody,
  validateResolveProposalBody,
} from '../src/lib/proposals.ts';
import {
  createSource,
  deleteSource,
  getSource,
  listSources,
  markSync,
  sourceOwner,
  updateSource,
} from './repo/sources.ts';
import {
  validateCreateSourceBody,
  validateUpdateSourceBody,
} from '../src/lib/sources.ts';
import { runGithubSync } from './sync/github.ts';
import { runSourceSync, processCaptureTask } from './intel/pipeline.ts';
import { latestSnapshotAtBySource } from './repo/snapshots.ts';
import {
  createConversation, getConversation, conversationOwner, taskOwner, uiflowOwner, listMessages, listBlocks,
  getTaskWithStages, listTaskPatches, patchTask, listUiflowsByTask, getUiflow, listConversationsWithStatus,
  VersionConflictError, PatchTargetError, InvalidTransitionError,
  commentToPatch, previewStageDiff, listStageComments,
  authorizeTask, rollbackStageToCheckpoint, listTaskCheckpoints,
  addUiflowEvent, listUiflowEvents, type UiflowEventKind,
  getConversationSettings, setConversationCheckin,
} from './repo/chat.ts';
import { startTask, resumeTask, runStages, completeFlow } from './agent/orchestrator.ts';
import { validateIngestBatchBody } from '../src/lib/ingest.ts';
import { ingestBatch } from './intel/batch.ts';
import type { IngestBatchBody } from '../src/lib/ingest.ts';
import { createTask, getTask, listTasks, updateTask } from './repo/tasks.ts';
import { suggestForChunks } from './agent/proposer.ts';
import { runDetection, maybeDetectOnIngest } from './agent/detector.ts';
import { randomUUID } from 'node:crypto';
import { buildInitialProfile } from './agent/profile-init.ts';
import { fishConfigured, ttsSpeak } from './integrations/fishaudio.ts';
import { authorizeUrl, exchangeCode, newVerifier, xConfigured } from './integrations/xoauth.ts';
import { hasOauthToken, saveOauthToken } from './repo/oauth.ts';
import { overviewFeed, overviewStats } from './repo/overview.ts';
import { buildClusterProjection, buildContextProjection } from './agent/projection.ts';
import { buildProfileFragments } from './agent/fragments.ts';
import { readSecret, writeSecret } from './storage/secrets.ts';
import { DEFAULT_USER_ID, verifyApiToken, listTokens, createApiToken, revokeApiToken } from './storage/tokens.ts';
import {
  createUser,
  deleteUser,
  getCompanionName,
  getUser,
  isAdmin,
  listShares,
  listUsers,
  revokeShare,
  setCompanionName,
  shareCluster,
} from './repo/users.ts';
import { dirname } from 'node:path';
import { fetchUrlText, SsrfError } from './ingest/html.ts';
import { storeTextFile } from './storage/local.ts';
import { createAuthz } from './authz.ts';
import { createChordVerifier, hasScope, resolveChordUser } from './auth/chord.ts';
import type { RouteCtx, RouteResult, RouteSpec } from './pipeline.ts';
import { dispatch, fail, knownRoutes, ok } from './pipeline.ts';
import { MultipartError, readMultipart, type MultipartBody } from './http-multipart.ts';
import { ingestFileBatch } from './assets/ingest.ts';
import { makeStore } from './storage/store.ts';
import { decideRetention, RETENTION_MESSAGE } from './assets/retention.ts';
import { newVerifier as newPkceVerifier } from './integrations/google-oauth.ts';
import { connectorFor } from './connectors/index.ts';
import { getOauthToken } from './repo/oauth.ts';
import { runDriveSync } from './connectors/sync-drive.ts';
import { profileFor, resolveMime } from './assets/registry.ts';
import { findAssetSnapshotId, markOriginalDiscarded, recordDiscardedOriginal } from './repo/assets.ts';
import { MCP_SERVER_INFO, MCP_TOOLS } from './mcp/tools.ts';
/* PAYMENT_SYSTEM_PLAN batch B — PayPal channel; usdt reserved, not registered. */
import { PayPalProvider } from './payments/paypal.ts';
import { configuredChannels, providerFor, registerProvider } from './payments/provider.ts';
import { handleWebhookEvent } from './payments/handler.ts';
import { readRawBody } from './payments/rawbody.ts';
import { meterResponse, requestBytes, shouldMeter } from './payments/meter.ts';
import { createOrder, getAcBalance, getEntitlement, getOrderByExternalId, isPlan, listUsage, PLANS, quotaLimit, transitionOrder, usageSince } from './repo/payments.ts';
/* E7 — local invite codes. */
import { createInviteCode, redeemInviteCode } from './repo/invites.ts';
/* AGENT_MEMORY_HOOK_PLAN batch B — session recap for hook-driven memory. */
import { recentAgentMemories, pendingProposalCount } from './repo/memory.ts';

const rateLimiter = new RateLimiter(); // O1-5: single-process bucket store

/**
 * C2：身份存在性缓存。「这个本地绑定用户还在不在」原本每请求一次查库；
 * 2 秒 TTL 足够（删除用户不是高频操作），过期后自然回落。
 */
const userExistsCache = new Map<string, { value: boolean; at: number }>();
const USER_EXISTS_TTL_MS = 2_000;

async function cachedUserExists(db: Database, userId: string): Promise<boolean> {
  const hit = userExistsCache.get(userId);
  if (hit && Date.now() - hit.at < USER_EXISTS_TTL_MS) return hit.value;
  const value = Boolean(await getUser(db, userId));
  if (userExistsCache.size > 1_000) userExistsCache.clear();
  userExistsCache.set(userId, { value, at: Date.now() });
  return value;
}

/**
 * C1：handler 级内部错误的统一出口——原文只进日志，响应只给标签 + request id。
 * 采集/同步这类「用户要看到失败原因」的路径不走这里（产品契约：如实上报不静默）。
 */
function internalFail(label: string, error: unknown): RouteResult {
  log('error', 'handler_error', {
    label,
    error: error instanceof Error ? error.message : String(error),
  });
  return fail('internal', `${label} failed`);
}

function safeHost(origin: string): string {
  try {
    return new URL(origin).host;
  } catch {
    return '';
  }
}

/* V1 engagement traces: throttle duplicate 'opened' events per viewer+item (10 min). */
const openThrottle = new Map<string, number>();

/**
 * Low-cardinality route label for metrics: collapse id-shaped segments so
 * `/api/items/raw_abc123` and `/api/items/raw_def456` share one series.
 */
function metricRoute(path: string): string {
  return path
    .split('/')
    .map((seg) => (/^[a-z]{2,5}_[0-9a-z-]{6,}$/i.test(seg) || /^[0-9a-f-]{16,}$/i.test(seg) ? ':id' : seg))
    .join('/');
}

/* ------------------------------------------------------------------ *
 * Handlers (B1): pure route logic, everything per-request comes from
 * RouteCtx; shared guard idioms live in authz.ts / pipeline.ts.
 * Policy (D-092): invisible → 404 (hide existence); visible but not
 * permitted → 403.
 * ------------------------------------------------------------------ */

function contextHidden(ctx: RouteCtx, id: string): Promise<RouteResult | null> | RouteResult | null {
  if (ctx.authz.unrestricted) return null;
  return contextOwner(ctx.db, id).then((owner) =>
    owner === ctx.viewerId ? null : fail('not_found', 'Context not found'),
  );
}

function sourceHidden(ctx: RouteCtx, id: string): Promise<RouteResult | null> {
  if (ctx.authz.unrestricted) return Promise.resolve(null);
  return sourceOwner(ctx.db, id).then((owner) =>
    owner === ctx.viewerId ? null : fail('not_found', 'Source not found'),
  );
}

async function clusterOwnerOnly(ctx: RouteCtx, id: string, message: string): Promise<RouteResult | null> {
  const role = await ctx.authz.clusterRole(id);
  if (!role) return fail('not_found', 'Cluster not found');
  if (role !== 'owner') return fail('forbidden', message);
  return null;
}

/**
 * C1 统一守卫：按「资源归属者」判定读写。
 * 静态门禁（authz_static_gate.test.ts）认这个函数名——新增带 :id 的路由时，
 * 用 ownerOnly 就能通过闸门，而且漏写会变成测试红，而不是线上越权。
 *
 * owner === undefined → 资源不存在（404，不泄露存在）
 * owner !== viewer → 单机开放模式放行，否则 404（与 D-092 的「不可见即 404」一致）
 */
function ownerOnly(ctx: RouteCtx, owner: string | undefined, notFound: string): RouteResult | null {
  if (owner === undefined) return fail('not_found', notFound);
  if (!ctx.authz.unrestricted && owner !== ctx.viewerId) return fail('not_found', notFound);
  return null;
}


async function requireOps(ctx: RouteCtx): Promise<RouteResult | null> {
  /* C7：运维面（用户 / token 管理）只有管理员能进。
     此前任何 rw token 都能删任意用户、枚举全部 token——评估 A-1/A-2。
     判据是显式的 users.is_admin，而不是「id 等于 usr_local」这种间接推断。 */
  if (ctx.authz.unrestricted) return null;
  if (await isAdmin(ctx.db, ctx.viewerId)) return null;
  return fail('not_found', 'Not found');
}

async function hTrashGet(ctx: RouteCtx): Promise<RouteResult> {
  /* A-3：回收站是「我删掉的」，不是全库删掉的。 */
  const viewerFiltered = ctx.authz.unrestricted ? undefined : ctx.viewerId;
  return ok({ ok: true, items: await listDeletedItems(ctx.db, viewerFiltered) });
}

/* M-2: MCP onboarding metadata — the Settings page renders the tool list and
   connect command from here (never hardcoded in the UI). Read-only, no secrets. */
/* PAYMENT_SYSTEM_PLAN batch B — billing handlers. Provider registration is
   idempotent and happens once at module load; only PayPal is registered. */
function ensurePaypalProvider(config: Config): void {
  if (config.paypalClientId && config.paypalClientSecret && !providerFor('paypal')) {
    registerProvider(new PayPalProvider(config));
  }
}

function hBillingPlans(): RouteResult {
  return ok({
    ok: true,
    plans: Object.values(PLANS).map((p) => ({
      id: p.plan, price_usd_cents: p.priceCents, bt_gb: p.btBytes / 1_000_000_000,
      ac: p.ac, seats: p.seats, period_days: p.periodDays,
    })),
    usage_rates: {
      standard: { bt_per_gb_cents: 100, ac_per_1000_cents: 300 },
      subscriber: { bt_per_gb_cents: 50, ac_per_1000_cents: 200 },
      max_business: { bt_per_gb_cents: 30, ac_per_1000_cents: 150 },
    },
    channels: configuredChannels(),
  });
}

async function hBillingEntitlement(ctx: RouteCtx): Promise<RouteResult> {
  const ent = await getEntitlement(ctx.db, ctx.viewerId);
  if (!ent) return ok({ ok: true, entitlement: null });
  const entAny = ent as unknown as Record<string, unknown>;
  const since = entAny.period_start as Date;
  const bt = await usageSince(ctx.db, ctx.viewerId, since, 'bt');
  const ac = await usageSince(ctx.db, ctx.viewerId, since, 'ac');
  return ok({
    ok: true,
    entitlement: {
      plan: ent.plan, status: ent.status,
      bt_allowance_bytes: ent.bt_allowance_bytes, ac_allowance: ent.ac_allowance,
      period_end: ent.period_end,
      used_bt_bytes: bt, used_ac: ac,
      bt_ratio: ent.bt_allowance_bytes ? bt / ent.bt_allowance_bytes : 0,
      ac_ratio: ent.ac_allowance ? ac / ent.ac_allowance : 0,
    },
  });
}

/* B — balance and paged usage. Available to every viewer, including
   pay-as-you-go users with no entitlement row (free default / pack only). */
async function hBillingBalance(ctx: RouteCtx): Promise<RouteResult> {
  return ok({ ok: true, balance: await getAcBalance(ctx.db, ctx.viewerId) });
}

async function hBillingUsage(ctx: RouteCtx): Promise<RouteResult> {
  const limitRaw = Number(ctx.url.searchParams.get('limit') ?? '50');
  const limit = Number.isFinite(limitRaw) ? limitRaw : 50;
  const kindRaw = ctx.url.searchParams.get('kind');
  const kind = kindRaw === 'bt' || kindRaw === 'ac' ? kindRaw : undefined;
  const result = await listUsage(ctx.db, ctx.viewerId, {
    limit, cursor: ctx.url.searchParams.get('cursor') ?? undefined, kind,
  });
  return ok({
    ok: true,
    usage: result.rows.map((r) => ({
      id: r.id, kind: r.kind, amount: r.amount,
      provider: r.provider, model: r.model, request_id: r.request_id,
      created_at: r.created_at.toISOString(),
    })),
    next_cursor: result.next_cursor,
  });
}

async function hBillingCheckout(ctx: RouteCtx): Promise<RouteResult> {
  const config = ctx.config;
  ensurePaypalProvider(config);
  const provider = providerFor('paypal');
  if (!provider) return fail('internal', 'Billing is not configured (paypal credentials missing)');
  const body = ctx.body as { plan_id?: string; kind?: 'subscription' | 'credit_pack' } | undefined;
  const planId = body?.plan_id ?? '';
  if (!isPlan(planId) || planId === 'free') return fail('contract', 'Unknown or non-billable plan');
  const kind = body?.kind === 'credit_pack' ? 'credit_pack' : 'subscription';
  const plan = PLANS[planId];
  const origin = ctx.url.origin || 'http://localhost:5174';
  const result = await provider.createCheckout({
    userId: ctx.viewerId, planId, amountUsdCents: plan.priceCents, kind,
    returnUrl: `${origin}/settings?section=billing&checkout=return`,
    cancelUrl: `${origin}/settings?section=billing&checkout=cancel`,
  });
  const localOrderId = result.localOrderId ?? result.orderId;
  await createOrder(ctx.db, {
    userId: ctx.viewerId, channel: 'paypal', kind, planId,
    amountUsdCents: plan.priceCents, externalOrderId: localOrderId,
    providerOrderId: result.orderId,
  });
  /* D2: return BOTH ids. The frontend needs the PayPal id to capture after
     approval; the local id remains the webhook-matching key. */
  return ok({
    ok: true, approve_url: result.approveUrl,
    order_id: localOrderId, provider_order_id: result.orderId,
  });
}

/* D2 — capture an approved PayPal order. Money moves here, not in webhook.
   Idempotent: repeated capture on an already-captured order is a no-op. */
async function hBillingCapture(ctx: RouteCtx): Promise<RouteResult> {
  const config = ctx.config;
  ensurePaypalProvider(config);
  const provider = providerFor('paypal');
  if (!provider) return fail('internal', 'Billing is not configured');
  const body = (ctx.body ?? {}) as { order_id?: unknown; provider_order_id?: unknown };
  const localId = typeof body.order_id === 'string' ? body.order_id : '';
  const providerIdFromBody = typeof body.provider_order_id === 'string' ? body.provider_order_id : '';
  if (!localId && !providerIdFromBody) return fail('contract', 'order_id or provider_order_id is required');
  const order = providerIdFromBody
    ? await ctx.db.select().from(paymentOrders).where(and(
        eq(paymentOrders.channel, 'paypal'), eq(paymentOrders.provider_order_id, providerIdFromBody),
      )).then((r) => r[0] ?? null)
    : await getOrderByExternalId(ctx.db, 'paypal', localId);
  const resolvedLocalId = localId || order?.external_order_id || '';
  if (!order) return fail('not_found', 'Order not found');
  if (order.user_id !== ctx.viewerId) return fail('not_found', 'Order not found');
  if (order.status !== 'created' && order.status !== 'authorized') {
    return ok({ ok: true, order_id: resolvedLocalId, status: order.status, already_done: true });
  }
  const providerId = providerIdFromBody || (order as unknown as { provider_order_id?: string }).provider_order_id || resolvedLocalId;
  try {
    await provider.capture(providerId);
    await transitionOrder(ctx.db, order.id, 'captured');
    return ok({ ok: true, order_id: resolvedLocalId, status: 'captured' });
  } catch (e) {
    const message = e instanceof Error ? e.message : 'capture failed';
    return fail('contract', `Capture failed: ${message}`);
  }
}

async function hBillingWebhook(ctx: RouteCtx): Promise<RouteResult> {
  const config = ctx.config;
  ensurePaypalProvider(config);
  const provider = providerFor('paypal');
  if (!provider) return fail('internal', 'Billing is not configured');
  let raw: string;
  try {
    raw = await readRawBody(ctx.req);
  } catch {
    return fail('payload_too_large', 'Webhook payload too large');
  }
  let events;
  try {
    events = await provider.verifyWebhook({ headers: ctx.req.headers as Record<string, string | string[] | undefined>, rawBody: raw });
  } catch (e) {
    // Unverified signatures are rejected so PayPal retries; no business effect.
    return fail('forbidden', `Webhook verification failed: ${e instanceof Error ? e.message : e}`);
  }
  for (const event of events) {
    await handleWebhookEvent(ctx.db, {
      channel: 'paypal', event,
      payloadHash: PayPalProvider.payloadHash(raw),
    });
  }
  return ok({ ok: true, received: events.length });
}

/* AGENT_MEMORY_HOOK_PLAN batch B — session recap for hook-driven memory. */
async function hMemoryRecap(ctx: RouteCtx): Promise<RouteResult> {
  const hours = Number(ctx.url.searchParams.get('hours') ?? 24);
  const sinceHours = Number.isFinite(hours) && hours > 0 && hours <= 168 ? hours : 24;
  const [memories, pending] = await Promise.all([
    recentAgentMemories(ctx.db, sinceHours),
    pendingProposalCount(ctx.db),
  ]);
  return ok({ ok: true, since_hours: sinceHours, memories, pending_proposals: pending });
}

function hMetaMcpGet(): RouteResult {
  return ok({
    ok: true,
    server: MCP_SERVER_INFO,
    command: 'npm run mcp',
    env: [
      { name: 'GSC_API_URL', required: true, example: 'http://127.0.0.1:8788' },
      { name: 'GSC_API_TOKEN', required: true, example: '<PAT — scope read for tools, rw for gsc_propose>' },
    ],
    tools: MCP_TOOLS,
  });
}

/* SEMANTIC_TITLE_PLAN (batch B/C): on-expand title generation. Rule-title
   outline nodes without a pending proposal become semantic_name proposals
   (target_path-scoped); user/agent titles are never regenerated. */
async function hOutlineGet(ctx: RouteCtx): Promise<RouteResult> {
  const id = ctx.params[0];
  /* C1：outline 会读出正文切片，等同条目正文——必须与 GET item 同档可见性。
     此前这里零授权（陌生 token 可读任意条目原文，已由 authz_matrix.test.ts 钉住）。 */
  if (!(await ctx.authz.canViewItem(id))) return fail('not_found', 'Item not found');
  const item = await getItem(ctx.db, id);
  if (!item) return fail('not_found', 'Item not found');
  // derivation is pure/cheap and part of display (G4); title GENERATION stays
  // on-demand (ensure-titles) — a fresh item must still show its outline.
  const outline = await ensureOutlineNodes(ctx.db, id, item.fields.content_text ?? item.title);
  const pending = (await listProposals(ctx.db, 'pending'))
    .filter((p) => p.kind === 'semantic_name' && p.target_id === id && p.target_path)
    .map((p) => p.target_path as string);
  return ok({ ok: true, outline, pending_paths: pending });
}

async function hOutlineEnsureTitles(ctx: RouteCtx): Promise<RouteResult> {
  const id = ctx.params[0];
  const item = await getItem(ctx.db, id);
  if (!item) return fail('not_found', 'Item not found');
  const denied = await ctx.authz.itemWriteDenied(id);
  if (denied === 'hidden') return fail('not_found', 'Item not found');
  if (denied === 'forbidden') return fail('forbidden', 'Item is not editable by this token');
  const content = item.fields.content_text ?? item.title;
  const outline = await ensureOutlineNodes(ctx.db, id, content);
  const pending = (await listProposals(ctx.db, 'pending'))
    .filter((p) => p.kind === 'semantic_name' && p.target_id === id && p.target_path);
  const claimed = new Set(pending.map((p) => p.target_path as string));
  const candidates = outline.filter((n) => n.nameOrigin === 'rule' && !claimed.has(n.path));
  const confirmed = outline
    .filter((n) => n.nameOrigin !== 'rule')
    .map((n) => ({ path: n.path, title: n.title }));
  // siblings under one parent generate together (naming consistency)
  const groups = new Map<string, typeof candidates>();
  for (const node of candidates) {
    const parentPath = node.path.includes('.') ? node.path.slice(0, node.path.lastIndexOf('.')) : '';
    const group = groups.get(parentPath) ?? [];
    group.push(node);
    groups.set(parentPath, group);
  }
  let proposed = 0;
  for (const [parentPath, group] of groups) {
    const batch = group.slice(0, 5);
    const parent = parentPath ? outline.find((n) => n.path === parentPath) : undefined;
    const nodes = batch.map((n) => ({ path: n.path, level: n.level, text: content.slice(n.start, n.end) }));
    try {
      const titles = await suggestTitles(ctx.config, parent?.title ?? item.title, nodes, confirmed);
      for (const candidate of titles) {
        await createProposal(ctx.db, {
          kind: 'semantic_name',
          target_id: id,
          target_path: candidate.path,
          proposed_value: candidate.title,
          rationale: candidate.rationale,
          source: 'agent',
        });
        claimed.add(candidate.path); // just-created proposals count as pending
        proposed += 1;
      }
    } catch (err) {
      log('warn', 'outline title generation failed', { item: id, error: (err as Error)?.message ?? String(err) });
    }
  }
  return ok({ ok: true, outline: await listOutline(ctx.db, id), proposed, pending_paths: [...claimed] });
}

async function hItemRestore(ctx: RouteCtx): Promise<RouteResult> {
  const { db, authz, params } = ctx;
  /* C1：这里原来只判 'hidden'，把 'forbidden'（共享成员）也当放行。
     恢复/销毁统一走 owner-only 判定。 */
  const deny = await authz.itemDestroyDenied(params[0]);
  if (deny === 'hidden') return fail('not_found', 'Item not found');
  if (deny === 'forbidden') return fail('forbidden', 'Only the owner can restore this item');
  const restored = await restoreItem(db, params[0]);
  if (!restored) return fail('not_found', 'Item not found');
  return ok({ ok: true, restored: true });
}

async function hItemPurge(ctx: RouteCtx): Promise<RouteResult> {
  const { db, authz, params } = ctx;
  const deny = await authz.itemDestroyDenied(params[0]);
  if (deny === 'hidden') return fail('not_found', 'Item not found');
  if (deny === 'forbidden') return fail('forbidden', 'Only the owner can purge this item');
  const purged = await purgeItem(db, params[0]);
  if (!purged) return fail('not_found', 'Item not found');
  return ok({ ok: true, purged: true });
}

async function hSearchGet(ctx: RouteCtx): Promise<RouteResult> {
  const { db, url, authz } = ctx;
  const q = url.searchParams.get('q') ?? '';
  /* C1：三组结果各自按可见集过滤。C3：items 组用 SQL 谓词（不再拉全部 id 进内存）。 */
  const itemPredicate = authz.visibleItemPredicate();
  const [clusterIds, contextIds] = await Promise.all([
    authz.visibleClusterIds(), authz.visibleContextIds(),
  ]);
  const hits = await searchAll(db, q, 30, { itemPredicate, clusterIds, contextIds });
  return ok({ ok: true, hits });
}

async function hItemsList(ctx: RouteCtx): Promise<RouteResult> {
  const { db, url, authz } = ctx;
  const filters = {
    type: url.searchParams.get('type') ?? undefined,
    domain: url.searchParams.get('domain') ?? undefined,
    q: url.searchParams.get('q') ?? undefined,
  };
  /* META_TAG_V1 筛选: ?group=&tag=&param.<key>=<value> → id set intersection. */
  const groupId = url.searchParams.get('group') ?? undefined;
  const tagId = url.searchParams.get('tag') ?? undefined;
  const metaParams: Record<string, string> = {};
  for (const [k, v] of url.searchParams.entries()) {
    if (k.startsWith('param.')) metaParams[k.slice(6)] = v;
  }
  const metaFilterIds = (groupId || tagId || Object.keys(metaParams).length > 0)
    ? await filterItemIds(db, { groupId, tagId, params: metaParams })
    : undefined;
  /* T202: cursor pagination — cursor/limit present or always (default 50).
     B2/F8: viewer scope applied in the query so total/cursor are honest.
     C3: 以 SQL 谓词进场——不再把可见 id 全集拉回进程再拼 IN(...)。 */
  const page = await listItemsPaged(db, {
    ...filters,
    ids: metaFilterIds,
    cursor: url.searchParams.get('cursor') ?? undefined,
    limit: url.searchParams.get('limit') ? Number(url.searchParams.get('limit')) : undefined,
  }, { visible: authz.visibleItemPredicate() });
  /* V1 engagement traces: per-item user/agent counts (batched, no N+1). */
  const activity = await activityCountsByItem(db, page.items.map((i) => i.id));
  return ok({
    ok: true,
    items: page.items,
    next_cursor: page.next_cursor,
    total: page.total,
    activity: Object.fromEntries(activity),
  });
}

async function hItemsCreate(ctx: RouteCtx): Promise<RouteResult> {
  const { db, config, body, viewerId } = ctx;
  const item = await createItem(db, body as Parameters<typeof createItem>[1], async (id, fields) => {
    if ((body as { type: string }).type !== 'raw.filecontent') return fields;
    const stored = await storeTextFile(
      config,
      id,
      fields.filename ?? 'import.txt',
      fields.content_text ?? '',
    );
    return { ...fields, ...stored };
  }, viewerId);
  return ok({ ok: true, item }, 201);
}

async function hItemGet(ctx: RouteCtx): Promise<RouteResult> {
  const { db, authz, params, viewerId } = ctx;
  const item = await getItem(db, params[0]);
  if (!item || !(await authz.canViewItem(item.id))) {
    return fail('not_found', 'Item not found');
  }
  const [relations, history] = await Promise.all([
    listRelations(db, item.id),
    listEvents(db, item.id),
  ]);
  /* V1: 'opened' trace is now explicit (U1) — only `?trace=1` (the UI detail
     view) records it. Plain reads (export, indexing) stay side-effect-free. */
  if (ctx.url.searchParams.get('trace') === '1') {
    const throttleKey = `${viewerId}:${item.id}`;
    const lastOpen = openThrottle.get(throttleKey) ?? 0;
    if (Date.now() - lastOpen > 10 * 60_000) {
      openThrottle.set(throttleKey, Date.now());
      await appendEvent(db, { item_id: item.id, actor: 'user', actor_id: viewerId, action: 'opened', detail: '' });
    }
  }
  return ok({ ok: true, item, relations, events: history, attribution: computeAttribution(history) });
}

async function hItemPatch(ctx: RouteCtx): Promise<RouteResult> {
  const { db, authz, params, body } = ctx;
  const deny = await authz.itemWriteDenied(params[0]);
  if (deny === 'hidden') return fail('not_found', 'Item not found');
  if (deny === 'forbidden') return fail('forbidden', 'Only the owner can edit this item');
  try {
    const item = await updateItem(db, params[0], body as Parameters<typeof updateItem>[2]);
    if (!item) return fail('not_found', 'Item not found');
    return ok({ ok: true, item });
  } catch (e) {
    /* C5: version conflict is 409, not 5xx — the client should retry with the fresh version. */
    if (e instanceof ItemVersionConflictError) return fail('conflict', e.message);
    return internalFail('item_patch', e);
  }
}

async function hItemDelete(ctx: RouteCtx): Promise<RouteResult> {
  const { db, authz, params } = ctx;
  /* C1：删除与恢复/销毁同档（只有 owner）。共享成员删了以后自己无权恢复，
     必须 owner 介入——那就不该让共享成员按下这个按钮。 */
  const deny = await authz.itemDestroyDenied(params[0]);
  if (deny === 'hidden') return fail('not_found', 'Item not found');
  if (deny === 'forbidden') return fail('forbidden', 'Only the owner can delete this item');
  const removed = await deleteItem(db, params[0]);
  if (!removed) return fail('not_found', 'Item not found');
  return ok({ ok: true, deleted: true });
}

async function hEventsGet(ctx: RouteCtx): Promise<RouteResult> {
  /* V2 (M2) timeline projection: batched read-only event stream. */
  const { db, url, authz } = ctx;
  const ids = (url.searchParams.get('item_ids') ?? '').split(',').map((s) => s.trim()).filter(Boolean).slice(0, 200);
  if (ids.length === 0) return fail('contract', 'item_ids required');
  /* C3：客户端最多给 200 个 id——只为这批 id 做一次有限可见性查询，
     不再把整表可见 id 拉回进程。 */
  const allowed = await authz.filterVisibleIds(ids);
  const scoped = allowed ? ids.filter((id) => allowed.has(id)) : ids;
  const stream = await listEventsForItems(db, scoped, {
    since: url.searchParams.get('since') ?? undefined,
    limit: url.searchParams.get('limit') ? Number(url.searchParams.get('limit')) : undefined,
  });
  return ok({ ok: true, events: stream });
}

async function hSpatialGet(ctx: RouteCtx): Promise<RouteResult> {
  /* V4 (M4) kept-tier spatial layout read (owner + page scoped). */
  const { db, url, viewerId } = ctx;
  const page = url.searchParams.get('page') ?? '';
  if (!page || page.length > 40) return fail('contract', 'page required');
  return ok({ ok: true, positions: await getSpatialLayout(db, viewerId, page) });
}

async function hSpatialPut(ctx: RouteCtx): Promise<RouteResult> {
  /* V4 (M4) kept-tier spatial layout write — per-row coordinates, no item mutation. */
  const { db, url, body, viewerId } = ctx;
  const page = url.searchParams.get('page') ?? '';
  const entries = (body as Record<string, unknown>)?.items;
  if (!page || page.length > 40 || !Array.isArray(entries) || entries.length > 500
    || entries.some((e) => typeof (e as Record<string, unknown>)?.item_id !== 'string'
      || typeof (e as Record<string, unknown>)?.x !== 'number'
      || typeof (e as Record<string, unknown>)?.y !== 'number')) {
    return fail('contract', 'Invalid spatial layout body');
  }
  const saved = await putSpatialLayout(
    db,
    viewerId,
    page,
    entries as { item_id: string; x: number; y: number }[],
    Boolean((body as Record<string, unknown>).replace),
  );
  return ok({ ok: true, saved });
}

async function hSchedulesList(ctx: RouteCtx): Promise<RouteResult> {
  /* LOCAL_SIM: scheduler registry read. */
  return ok({ ok: true, schedules: await listSchedules(ctx.db) });
}

async function hSchedulesCreate(ctx: RouteCtx): Promise<RouteResult> {
  const { db, body, viewerId } = ctx;
  return ok({ ok: true, schedule: await createSchedule(db, body as Parameters<typeof createSchedule>[1], viewerId) }, 201);
}

async function hSchedulePatch(ctx: RouteCtx): Promise<RouteResult> {
  const { db, body, params } = ctx;
  /* C1：schedule 有归属——只有自己的能改（此前任何 rw token 都能改任何 schedule）。 */
  const current = await getSchedule(db, params[0]);
  const denied = ownerOnly(ctx, current?.owner_id, 'Schedule not found');
  if (denied) return denied;
  const updated = await updateSchedule(db, params[0], body as Parameters<typeof updateSchedule>[2]);
  return updated ? ok({ ok: true, schedule: updated }) : fail('not_found', 'Schedule not found');
}

async function hScheduleDelete(ctx: RouteCtx): Promise<RouteResult> {
  const current = await getSchedule(ctx.db, ctx.params[0]);
  const denied = ownerOnly(ctx, current?.owner_id, 'Schedule not found');
  if (denied) return denied;
  const removed = await deleteSchedule(ctx.db, ctx.params[0]);
  return removed ? ok({ ok: true, deleted: true }) : fail('not_found', 'Schedule not found');
}

async function hScheduleRun(ctx: RouteCtx): Promise<RouteResult> {
  /* Console "run now": inline execution guarded by the running lock.
     C1：schedule 是会写库的定时任务——只有自己的 schedule 能跑（此前任何 rw token 都能跑）。 */
  const { db, config, params } = ctx;
  const schedule = await getSchedule(db, params[0]);
  const denied = ownerOnly(ctx, schedule?.owner_id, 'Schedule not found');
  if (denied) return denied;
  const result = await runScheduleNow(db, config, params[0]);
  return result.ok ? ok({ ok: true, detail: result.detail }) : fail('contract', result.detail);
}

async function hIngestBatch(ctx: RouteCtx): Promise<RouteResult> {
  /* G2 batch intake — thin wrapper over intel/batch.ts (shared with the
     integrations test probe). */
  const { db, config, body, viewerId } = ctx;
  const t0 = new Date();
  const result = await ingestBatch(db, config, body as IngestBatchBody, viewerId);
  // META_TAG_PIPELINE M2：采集收尾钩子（非阻塞；仅本次新增条目；GSC_DETECT_ON_INGEST=0 关）
  try {
    const created = (await listItems(db)).filter((i) => i.created_at >= t0.toISOString()).map((i) => i.id);
    void maybeDetectOnIngest(db, config, created);
  } catch {
    /* 非阻塞 */
  }
  return ok({ ok: true, ...result }, 201);
}

/* ── GSC 对话骨架（G7 前置，SIDEBAR_PLAN 数据源）── */

/* ── G7 对话工作面 API（GSC_CHAT_PLAN Step 4：RouteSpec+idem+乐观锁）── */

function mapTaskError(e: unknown): RouteResult | undefined {
  if (e instanceof VersionConflictError) return fail('conflict', e.message);
  if (e instanceof PatchTargetError) return fail('not_found', e.message);
  if (e instanceof InvalidTransitionError) return ok(apiError('contract', e.message), 422);
  return undefined;
}

async function hConversationMessagesCreate(ctx: RouteCtx): Promise<RouteResult> {
  const { db, config, body, params } = ctx;
  const content = (body as { content?: string }).content;
  if (typeof content !== 'string' || !content.trim() || content.length > 8000) {
    return fail('contract', 'content is required (1..8000 chars)');
  }
  /* C1：发消息等于写进这段对话——不是 owner 一律 404。 */
  const convOwner = await conversationOwner(db, params[0]);
  if (!convOwner || (!ctx.authz.unrestricted && convOwner !== ctx.viewerId)) {
    return fail('not_found', 'conversation not found');
  }
  const conv = await getConversation(db, params[0]);
  if (!conv) return fail('not_found', 'conversation not found');
  /* AT-2：@ 引用（reference 块）。只收 {id,title} 字符串；最多 12 条。 */
  const rawRefs = (body as { references?: unknown }).references;
  if (rawRefs !== undefined && !Array.isArray(rawRefs)) return fail('contract', 'references must be an array');
  const refs = (Array.isArray(rawRefs) ? rawRefs : [])
    .filter((r): r is { id: string; title?: unknown; kind?: unknown } => {
      const id = (r as { id?: unknown })?.id;
      return typeof id === 'string' && id.length > 0;
    })
    .map((r) => ({
      id: r.id,
      title: typeof r.title === 'string' ? r.title : r.id,
      kind: typeof r.kind === 'string' ? r.kind : undefined,
    }))
    .slice(0, 12);
  const requireAuthorization = (body as { authorize_before_run?: unknown }).authorize_before_run === true;
  try {
    const result = await startTask(db, config, conv.id, content.trim(), { requireAuthorization }, refs);
    return ok({ ok: true, ...result }, 201);
  } catch (e) {
    return mapTaskError(e) ?? internalFail('startTask', e);
  }
}

async function hConversationMessagesList(ctx: RouteCtx): Promise<RouteResult> {
  const { db, url, params } = ctx;
  /* C1：对话内容只对 owner 可见——此前任何 rw token 按 id 就能读别人的整段对话。 */
  const owner = await conversationOwner(db, params[0]);
  if (!owner || (!ctx.authz.unrestricted && owner !== ctx.viewerId)) {
    return fail('not_found', 'conversation not found');
  }
  const conv = await getConversation(db, params[0]);
  if (!conv) return fail('not_found', 'conversation not found');
  const limit = Math.min(Math.max(Number(url.searchParams.get('limit') ?? 50) || 50, 1), 200);
  const cursor = url.searchParams.get('cursor') ?? undefined;
  const rows = await listMessages(db, conv.id);
  const page = rows.filter((m) => !cursor || m.created_at > cursor).slice(0, limit);
  const blocks = await listBlocks(db, page.map((m) => m.id));
  return ok({
    ok: true,
    messages: page.map((m) => ({ ...m, blocks: blocks.filter((b) => b.message_id === m.id) })),
    next_cursor: page.length === limit ? page.at(-1)?.created_at ?? null : null,
  });
}

async function hTaskGet(ctx: RouteCtx): Promise<RouteResult> {
  /* C1：任务归属沿 task→message→conversation 还原；不是 owner 一律 404。 */
  const owner = await taskOwner(ctx.db, ctx.params[0]);
  if (owner === undefined) return fail('not_found', 'task not found');
  if (!ctx.authz.unrestricted && owner !== ctx.viewerId) return fail('not_found', 'task not found');
  const loaded = await getTaskWithStages(ctx.db, ctx.params[0]);
  if (!loaded) return fail('not_found', 'task not found');
  const flows = await listUiflowsByTask(ctx.db, loaded.task.id);
  const patches = await listTaskPatches(ctx.db, loaded.task.id);
  const checkpoints = await listTaskCheckpoints(ctx.db, loaded.task.id);
  return ok({ ok: true, ...loaded, uiflows: flows, patches, checkpoints });
}

/** V3.3 授权闸门：用户放行后驱动执行（幂等）。 */
async function hTaskAuthorize(ctx: RouteCtx): Promise<RouteResult> {
  const { db, config, body, params } = ctx;
  const owner = await taskOwner(db, params[0]);
  if (owner === undefined) return fail('not_found', 'task not found');
  if (!ctx.authz.unrestricted && owner !== ctx.viewerId) return fail('not_found', 'task not found');
  const b = body as { version?: unknown };
  if (typeof b.version !== 'number') return fail('contract', 'body: {version:number}');
  const loaded = await getTaskWithStages(db, params[0]);
  if (!loaded) return fail('not_found', 'task not found');
  if (loaded.task.version !== b.version) {
    return fail('conflict', `Version conflict: expected ${b.version}, actual ${loaded.task.version}`);
  }
  try {
    await authorizeTask(db, params[0], 'user');
    await runStages(db, config, params[0]);
    const after = await getTaskWithStages(db, params[0]);
    return ok({ ok: true, ...after! });
  } catch (e) {
    return mapTaskError(e) ?? internalFail('authorizeTask', e);
  }
}

/** V3.3 回滚：从最近检查点恢复某段到 pending（审计化例外），随后可 advance 续跑。 */
async function hTaskRollback(ctx: RouteCtx): Promise<RouteResult> {
  const { db, body, params } = ctx;
  const owner = await taskOwner(db, params[0]);
  if (owner === undefined) return fail('not_found', 'task not found');
  if (!ctx.authz.unrestricted && owner !== ctx.viewerId) return fail('not_found', 'task not found');
  const b = body as { version?: unknown; checkpoint_id?: unknown };
  if (typeof b.version !== 'number' || typeof b.checkpoint_id !== 'string') {
    return fail('contract', 'body: {version:number, checkpoint_id:string}');
  }
  const loaded = await getTaskWithStages(db, params[0]);
  if (!loaded) return fail('not_found', 'task not found');
  if (loaded.task.version !== b.version) {
    return fail('conflict', `Version conflict: expected ${b.version}, actual ${loaded.task.version}`);
  }
  try {
    await rollbackStageToCheckpoint(db, params[0], b.checkpoint_id, 'user');
    const after = await getTaskWithStages(db, params[0]);
    return ok({ ok: true, ...after! });
  } catch (e) {
    return mapTaskError(e) ?? internalFail('rollbackTask', e);
  }
}

/** V3.2：界面操作回流——GET 回看 / POST 记账（提案仍是写入唯一事实源）。 */
async function hUiflowEventsList(ctx: RouteCtx): Promise<RouteResult> {
  const owner = await uiflowOwner(ctx.db, ctx.params[0]);
  if (owner === undefined) return fail('not_found', 'uiflow not found');
  if (!ctx.authz.unrestricted && owner !== ctx.viewerId) return fail('not_found', 'uiflow not found');
  return ok({ ok: true, events: await listUiflowEvents(ctx.db, ctx.params[0]) });
}

async function hUiflowEventsCreate(ctx: RouteCtx): Promise<RouteResult> {
  const { db, body, params } = ctx;
  const owner = await uiflowOwner(db, params[0]);
  if (owner === undefined) return fail('not_found', 'uiflow not found');
  if (!ctx.authz.unrestricted && owner !== ctx.viewerId) return fail('not_found', 'uiflow not found');
  const b = body as { node_key?: unknown; event_kind?: unknown; value?: unknown };
  if (typeof b.node_key !== 'string' || !b.node_key.trim() || b.node_key.length > 120) {
    return fail('contract', 'body: {node_key:string(1..120), event_kind, value?}');
  }
  if (typeof b.event_kind !== 'string' || !['change', 'select', 'confirm', 'cancel'].includes(b.event_kind)) {
    return fail('contract', 'event_kind must be change|select|confirm|cancel');
  }
  if (b.value !== undefined && typeof b.value !== 'string') return fail('contract', 'value must be a string');
  const event = await addUiflowEvent(db, params[0], {
    node_key: b.node_key.trim(),
    event_kind: b.event_kind as UiflowEventKind,
    value: b.value as string | undefined,
  });
  return ok({ ok: true, event }, 201);
}

/** V3.3 check-in 设置：0=关；范围 0..1440 分钟。 */
async function hConversationSettingsGet(ctx: RouteCtx): Promise<RouteResult> {
  const owner = await conversationOwner(ctx.db, ctx.params[0]);
  if (!owner || (!ctx.authz.unrestricted && owner !== ctx.viewerId)) return fail('not_found', 'conversation not found');
  const settings = await getConversationSettings(ctx.db, ctx.params[0]);
  if (!settings) return fail('not_found', 'conversation not found');
  return ok({ ok: true, settings });
}

async function hConversationSettingsPatch(ctx: RouteCtx): Promise<RouteResult> {
  const { db, body, params } = ctx;
  const owner = await conversationOwner(db, params[0]);
  if (!owner || (!ctx.authz.unrestricted && owner !== ctx.viewerId)) return fail('not_found', 'conversation not found');
  const b = body as { checkin_minutes?: unknown };
  if (typeof b.checkin_minutes !== 'number' || !Number.isFinite(b.checkin_minutes)) {
    return fail('contract', 'body: {checkin_minutes:number}');
  }
  const settings = await setConversationCheckin(db, params[0], b.checkin_minutes);
  if (!settings) return fail('not_found', 'conversation not found');
  return ok({ ok: true, settings });
}

const PATCH_OPS = new Set(['add_stage', 'update_stage', 'remove_stage', 'move_stage']);

/* V3.1 — node-scoped review: comment on a stage -> deterministic PATCH + diff. */
async function hTaskStageComments(ctx: RouteCtx): Promise<RouteResult> {
  const { db, params } = ctx;
  const owner = await taskOwner(db, params[0]);
  if (owner === undefined) return fail('not_found', 'task not found');
  if (!ctx.authz.unrestricted && owner !== ctx.viewerId) return fail('not_found', 'task not found');
  return ok({ ok: true, comments: await listStageComments(db, params[0]) });
}

async function hTaskStageDiff(ctx: RouteCtx): Promise<RouteResult> {
  const { db, params, body } = ctx;
  const owner = await taskOwner(db, params[0]);
  if (owner === undefined) return fail('not_found', 'task not found');
  if (!ctx.authz.unrestricted && owner !== ctx.viewerId) return fail('not_found', 'task not found');
  const b = (body ?? {}) as { stage_id?: unknown; comment?: unknown };
  if (typeof b.stage_id !== 'string' || typeof b.comment !== 'string' || !b.comment.trim()) {
    return fail('contract', 'body: {stage_id:string, comment:string}');
  }
  const stageRows = await db.select().from(taskStages).where(eq(taskStages.task_id, params[0]));
  if (!stageRows.some((r) => r.id === b.stage_id)) return fail('not_found', 'stage not found');
  const op = commentToPatch(b.stage_id, b.comment);
  const diff = await previewStageDiff(db, params[0], [op]);
  return ok({ ok: true, op, diff });
}

async function hTaskPatch(ctx: RouteCtx): Promise<RouteResult> {
  const { db, body, params } = ctx;
  /* C1：改任务前先过归属（否则任何 rw token 能改别人的任务阶段）。 */
  const patchOwner = await taskOwner(db, params[0]);
  if (patchOwner === undefined) return fail('not_found', 'task not found');
  if (!ctx.authz.unrestricted && patchOwner !== ctx.viewerId) return fail('not_found', 'task not found');
  const b = body as { version?: unknown; ops?: unknown };
  if (typeof b.version !== 'number' || !Array.isArray(b.ops) || b.ops.length < 1 || b.ops.length > 20) {
    return fail('contract', 'body: {version:number, ops:1..20}');
  }
  const ops = b.ops as { op?: string }[];
  if (!ops.every((o) => typeof o?.op === 'string' && PATCH_OPS.has(o.op))) {
    return fail('contract', 'ops[].op must be add_stage|update_stage|remove_stage|move_stage');
  }
  try {
    const outcome = await patchTask(db, params[0], ops as never, b.version);
    return ok({ ok: true, ...outcome });
  } catch (e) {
    return mapTaskError(e) ?? internalFail('patchTask', e);
  }
}

async function hTaskAdvance(ctx: RouteCtx): Promise<RouteResult> {
  const { db, config, body, params } = ctx;
  /* C1：推进阶段会跑 LLM 与写库——先过归属。 */
  const advanceOwner = await taskOwner(db, params[0]);
  if (advanceOwner === undefined) return fail('not_found', 'task not found');
  if (!ctx.authz.unrestricted && advanceOwner !== ctx.viewerId) return fail('not_found', 'task not found');
  const b = body as { version?: unknown; stage_id?: unknown; input?: unknown };
  if (typeof b.version !== 'number' || typeof b.stage_id !== 'string') {
    return fail('contract', 'body: {version:number, stage_id:string, input?:string}');
  }
  const loaded = await getTaskWithStages(db, params[0]);
  if (!loaded) return fail('not_found', 'task not found');
  if (loaded.task.version !== b.version) {
    return fail('conflict', `Version conflict: expected ${b.version}, actual ${loaded.task.version}`);
  }
  const stage = loaded.stages.find((s) => s.id === b.stage_id);
  if (!stage) return fail('not_found', 'stage not found');
  if (stage.status === 'done' || stage.status === 'failed') {
    return ok(apiError('contract', `cannot advance stage in status ${stage.status}`), 422);
  }
  try {
    if (stage.status === 'awaiting_user') {
      await resumeTask(db, config, params[0], b.stage_id, typeof b.input === 'string' ? b.input : '');
    } else {
      await runStages(db, config, params[0]); // 手动推进（跳过已完成段）
    }
    const after = await getTaskWithStages(db, params[0]);
    return ok({ ok: true, ...after! });
  } catch (e) {
    return mapTaskError(e) ?? internalFail('advanceTask', e);
  }
}

async function hUiflowGet(ctx: RouteCtx): Promise<RouteResult> {
  /* C1：uiflow 同样沿链归属。 */
  const owner = await uiflowOwner(ctx.db, ctx.params[0]);
  if (owner === undefined) return fail('not_found', 'uiflow not found');
  if (!ctx.authz.unrestricted && owner !== ctx.viewerId) return fail('not_found', 'uiflow not found');
  const flow = await getUiflow(ctx.db, ctx.params[0]);
  if (!flow) return fail('not_found', 'uiflow not found');
  return ok({ ok: true, uiflow: flow });
}

async function hUiflowComplete(ctx: RouteCtx): Promise<RouteResult> {
  /* Step 7：confirm→提案链→resume。表单结果（values/choices）随 resume 回流。 */
  const { db, config, body } = ctx;
  /* C1：complete 会推进任务状态——必须先过归属。 */
  const flowOwner = await uiflowOwner(db, ctx.params[0]);
  if (flowOwner === undefined) return fail('not_found', 'uiflow not found');
  if (!ctx.authz.unrestricted && flowOwner !== ctx.viewerId) return fail('not_found', 'uiflow not found');
  const exists = await getUiflow(db, ctx.params[0]);
  if (!exists) return fail('not_found', 'uiflow not found');
  const b = body as { values?: unknown; choices?: unknown };
  const values = (b.values ?? {}) as Record<string, string>;
  const choices = (b.choices ?? {}) as Record<string, string>;
  if (typeof values !== 'object' || typeof choices !== 'object') return fail('contract', 'body: {values?, choices?}');
  try {
    const result = await completeFlow(db, config, ctx.params[0], {
      values: Object.fromEntries(Object.entries(values).map(([k, v]) => [String(k), String(v).slice(0, 2000)])),
      choices: Object.fromEntries(Object.entries(choices).map(([k, v]) => [String(k), String(v).slice(0, 200)])),
    });
    return ok({ ok: true, ...result });
  } catch (e) {
    return mapTaskError(e) ?? internalFail('completeTask', e);
  }
}

async function hConversationsList(ctx: RouteCtx): Promise<RouteResult> {
  return ok({ ok: true, conversations: await listConversationsWithStatus(ctx.db, ctx.viewerId) });
}

async function hConversationsCreate(ctx: RouteCtx): Promise<RouteResult> {
  const title = (ctx.body as { title?: string }).title ?? '';
  if (typeof title !== 'string' || title.length > 200) return fail('contract', 'title must be ≤200 chars');
  return ok({ ok: true, conversation: await createConversation(ctx.db, title || '未命名对话', ctx.viewerId) }, 201);
}


/* ── G2 integrations management (download / config / link test) ── */

const INTEGRATION_FILES: Record<string, { path: string; filename: string }> = {
  'gsc-push.mjs': { path: 'gsc-push.mjs', filename: 'gsc-push.mjs' },
  'opencode-plugin.js': { path: 'opencode/gsc-push.js', filename: 'gsc-push.js' },
  'codex-dispatcher.mjs': { path: 'codex/notify-dispatcher.mjs', filename: 'notify-dispatcher.mjs' },
  'codex-readme.md': { path: 'codex/README.md', filename: 'codex-README.md' },
  'workbuddy-skill.md': { path: 'workbuddy/SKILL.md', filename: 'gsc-push-SKILL.md' },
};

async function hIntegrationsFiles(ctx: RouteCtx): Promise<RouteResult> {
  /* JSON+base64 payload (the route contract is JSON-only); the frontend turns
     it into a browser download. Allowlisted files only. */
  const entry = INTEGRATION_FILES[ctx.params[0]];
  if (!entry) return fail('not_found', 'Unknown integration file');
  /* Path resolution: module-relative first (bare node), cwd fallback (vitest
     rewrites import.meta.url). */
  const candidates = [
    path.join(fileURLToPath(new URL('../../integrations/', import.meta.url)), entry.path),
    path.join(process.cwd(), 'integrations', entry.path),
  ];
  let buf: Buffer | undefined;
  for (const file of candidates) {
    try {
      buf = await readFile(file);
      break;
    } catch {
      /* try next */
    }
  }
  if (!buf) return fail('not_found', 'Integration file missing on disk');
  return ok({ ok: true, name: entry.filename, content_base64: buf.toString('base64'), size: buf.length });
}

async function hIntegrationsStatus(ctx: RouteCtx): Promise<RouteResult> {
  /* Per-client connection status: an `agent:<client>:*` source anchor with a
     snapshot = connected; snapshot time = last activity. */
  const { db, viewerId } = ctx;
  const sources = await listSources(db, viewerId);
  const latest = await latestSnapshotAtBySource(db);
  const clients = ['opencode', 'codex', 'workbuddy', 'manual'].map((client) => {
    const anchors = sources.filter((s) => s.kind === 'agent' && s.label.startsWith(`agent:${client}:`));
    const times = anchors.map((s) => latest.get(s.id)).filter((v): v is string => !!v).sort();
    return {
      client,
      connected: anchors.length > 0,
      anchors: anchors.map((s) => s.label),
      last_activity: times.at(-1) ?? null,
    };
  });
  return ok({ ok: true, clients });
}

async function hIntegrationsTest(ctx: RouteCtx): Promise<RouteResult> {
  /* Link test: push a tiny self-test doc through the real ingest path and
     report the outcome — this is exactly what the client plugins do. */
  const { db, config, body, viewerId } = ctx;
  const client = (body as { client?: string }).client ?? 'manual';
  if (!['opencode', 'codex', 'workbuddy', 'manual'].includes(client)) {
    return fail('contract', 'client must be opencode|codex|workbuddy|manual');
  }
  const result = await ingestBatch(db, config, {
    group: { client: client as 'manual', project: 'gsc-selftest', session_id: `test-${Date.now()}` },
    docs: [{ title: 'GSC 集成测试', content_text: `GSC integration self-test from ${client} — safe to delete.`, captured_at: new Date().toISOString() }],
  }, viewerId);
  return ok({ ok: true, result });
}

async function hRelationsGet(ctx: RouteCtx): Promise<RouteResult> {
  /* V2 (M2) relations projection: batched read-only edge listing. */
  const { db, url, authz } = ctx;
  const ids = (url.searchParams.get('item_ids') ?? '').split(',').map((s) => s.trim()).filter(Boolean).slice(0, 200);
  if (ids.length === 0) return fail('contract', 'item_ids required');
  const allowed = await authz.filterVisibleIds(ids);
  const scoped = allowed ? ids.filter((id) => allowed.has(id)) : ids;
  const edges = await listRelationsForItems(db, scoped);
  const out = allowed ? edges.filter((r) => allowed.has(r.from_id) && allowed.has(r.to_id)) : edges;
  return ok({ ok: true, relations: out });
}


async function hRelationsCreate(ctx: RouteCtx): Promise<RouteResult> {
  const { db, authz, body, viewerId } = ctx;
  /* A-7：关系是一条横跨两个条目的写。两端都必须是可见的，源端还必须可写
     （否则等于往别人条目上挂边）。此前只校验 id 存在。 */
  const rel = body as { from_id?: unknown; to_id?: unknown };
  for (const id of [rel.from_id, rel.to_id]) {
    if (typeof id !== 'string' || !(await authz.canViewItem(id))) {
      return fail('not_found', 'Item not found');
    }
  }
  const writeDenied = await authz.itemWriteDenied(rel.from_id as string);
  if (writeDenied === 'forbidden') return fail('forbidden', 'Item is not editable by this token');
  const created = await createRelation(
    db,
    body as Parameters<typeof createRelation>[1],
    viewerId,
  );
  if (!created.ok) {
    return ok(apiError(created.reason, created.message), created.reason === 'not_found' ? 404 : 409);
  }
  return ok({ ok: true, relation: created.relation }, 201);
}


async function hRelationDelete(ctx: RouteCtx): Promise<RouteResult> {
  /* A-6：删边之前要确认「这条边两端你能看见」——此前任何 rw token 按 id 就能删别人的边。 */
  const endpoints = await relationEndpoints(ctx.db, ctx.params[0]);
  if (!endpoints) return fail('not_found', 'Relation not found');
  if (!ctx.authz.unrestricted) {
    const canSeeFrom = await ctx.authz.canViewItem(endpoints.from_id);
    const canSeeTo = await ctx.authz.canViewItem(endpoints.to_id);
    if (!canSeeFrom && !canSeeTo) return fail('not_found', 'Relation not found');
  }
  const removed = await deleteRelation(ctx.db, ctx.params[0], ctx.viewerId);
  if (!removed) return fail('not_found', 'Relation not found');
  return ok({ ok: true, deleted: true });
}

async function hContextsList(ctx: RouteCtx): Promise<RouteResult> {
  // B2: owner-scoped list (contexts have no share mechanism).
  const { db, authz } = ctx;
  return ok({ ok: true, contexts: await listContexts(db, authz.unrestricted ? undefined : ctx.viewerId) });
}

async function hContextsCreate(ctx: RouteCtx): Promise<RouteResult> {
  const { db, body, viewerId } = ctx;
  return ok({ ok: true, context: await createContext(db, body as Parameters<typeof createContext>[1], viewerId) }, 201);
}

async function hContextGet(ctx: RouteCtx): Promise<RouteResult> {
  const { db, params } = ctx;
  const hidden = await contextHidden(ctx, params[0]);
  if (hidden) return hidden;
  const context = await getContext(db, params[0]);
  if (!context) return fail('not_found', 'Context not found');
  return ok({ ok: true, context });
}

async function hContextPatch(ctx: RouteCtx): Promise<RouteResult> {
  const { db, params, body } = ctx;
  const hidden = await contextHidden(ctx, params[0]);
  if (hidden) return hidden;
  const context = await updateContext(db, params[0], body as Parameters<typeof updateContext>[2]);
  if (!context) return fail('not_found', 'Context not found');
  return ok({ ok: true, context });
}

async function hContextDelete(ctx: RouteCtx): Promise<RouteResult> {
  const { db, params } = ctx;
  const hidden = await contextHidden(ctx, params[0]);
  if (hidden) return hidden;
  const removed = await deleteContext(db, params[0]);
  if (!removed) return fail('not_found', 'Context not found');
  return ok({ ok: true, deleted: true });
}

async function hContextMemberAdd(ctx: RouteCtx): Promise<RouteResult> {
  const { db, params, body } = ctx;
  const hidden = await contextHidden(ctx, params[0]);
  if (hidden) return hidden;
  const result = await addContextMember(db, params[0], (body as { item_id: string }).item_id);
  if (!result.ok) return fail(result.reason, result.message);
  return ok({ ok: true, context: result.context }, 201);
}

async function hContextMemberRemove(ctx: RouteCtx): Promise<RouteResult> {
  const { db, params, body } = ctx;
  const hidden = await contextHidden(ctx, params[0]);
  if (hidden) return hidden;
  const result = await removeContextMember(db, params[0], (body as { item_id: string }).item_id);
  if (!result.ok) return fail(result.reason, result.message);
  return ok({ ok: true, context: result.context });
}

async function hClustersList(ctx: RouteCtx): Promise<RouteResult> {
  // B2: scoped list — owner OR shared to the viewer.
  const { db, authz } = ctx;
  return ok({ ok: true, clusters: await listClusters(db, authz.unrestricted ? undefined : ctx.viewerId) });
}

async function hClustersCreate(ctx: RouteCtx): Promise<RouteResult> {
  const { db, body, viewerId } = ctx;
  return ok({ ok: true, cluster: await createCluster(db, body as Parameters<typeof createCluster>[1], viewerId) }, 201);
}

async function hClusterGet(ctx: RouteCtx): Promise<RouteResult> {
  const { db, authz, params } = ctx;
  const role = await authz.clusterRole(params[0]);
  if (!role) return fail('not_found', 'Cluster not found');
  const cluster = await getCluster(db, params[0]);
  if (!cluster) return fail('not_found', 'Cluster not found');
  return ok({ ok: true, cluster });
}

async function hClusterPatch(ctx: RouteCtx): Promise<RouteResult> {
  const { db, params, body } = ctx;
  const denied = await clusterOwnerOnly(ctx, params[0], 'Only the owner can edit a cluster');
  if (denied) return denied;
  const cluster = await updateCluster(db, params[0], body as Parameters<typeof updateCluster>[2]);
  if (!cluster) return fail('not_found', 'Cluster not found');
  return ok({ ok: true, cluster });
}

async function hClusterDelete(ctx: RouteCtx): Promise<RouteResult> {
  const { db, params } = ctx;
  const denied = await clusterOwnerOnly(ctx, params[0], 'Only the owner can delete a cluster');
  if (denied) return denied;
  const removed = await deleteCluster(db, params[0]);
  if (!removed) return fail('not_found', 'Cluster not found');
  return ok({ ok: true, deleted: true });
}

async function hClusterSharesList(ctx: RouteCtx): Promise<RouteResult> {
  const { db, params } = ctx;
  const denied = await clusterOwnerOnly(ctx, params[0], 'Only the owner can view shares');
  if (denied) return denied;
  return ok({ ok: true, shares: await listShares(db, params[0]) });
}

/**
 * G10 M3 — 用项目里的材料起草一份 project_brief 提案。
 * 只产提案不落库：人裁决后才建 CQ（D-042）。写权限与「加条目」同档（edit 及以上）。
 */
async function hClusterBriefCreate(ctx: RouteCtx): Promise<RouteResult> {
  const { db, config, authz, params } = ctx;
  const role = await authz.clusterRole(params[0]);
  if (!role) return fail('not_found', 'Cluster not found');
  if (role !== 'owner' && role !== 'edit' && role !== 'manage') {
    return fail('forbidden', 'View-only share cannot draft a brief');
  }
  const cluster = await getCluster(db, params[0]);
  if (!cluster) return fail('not_found', 'Cluster not found');
  const result = await proposeProjectBrief(config, db, params[0], cluster.title);
  if (!result.ok) {
    const kind = result.reason === 'not_found' ? 'not_found' : 'contract';
    return fail(kind, result.message);
  }
  return ok({ ok: true, proposal_id: result.proposal_id, brief: result.brief }, 201);
}

/* G10 M5 — export only after the three self-checks are computed. */
async function hClusterExport(ctx: RouteCtx): Promise<RouteResult> {
  /* C1：导出含全成员正文——至少要是成员。 */
  const id = ctx.params[0] ?? '';
  const role = await ctx.authz.clusterRole(id);
  if (!role) return fail('not_found', 'Cluster not found');
  const result = await buildProjectExport(ctx.db, id, makeStore(ctx.config));
  if (!result) return fail('not_found', 'Cluster not found');
  return ok({ ok: true, export: result });
}

/* G10 M4 — entity map. Proposals only; never writes object.* directly. */
async function hClusterEntities(ctx: RouteCtx): Promise<RouteResult> {
  const role = await ctx.authz.clusterRole(ctx.params[0]);
  if (!role) return fail('not_found', 'Cluster not found');
  if (role === 'view') return fail('forbidden', 'View-only share cannot propose entities');
  const cluster = await getCluster(ctx.db, ctx.params[0]);
  if (!cluster) return fail('not_found', 'Cluster not found');
  const result = await proposeEntityMap(ctx.config, ctx.db, ctx.params[0], cluster.title);
  if (!result.ok) return fail('contract', '项目里还没有材料，先放几份再抽实体');
  return ok({ ...result }, 201);
}

/* D-128 — 上传资料。multipart 不走 JSON body 中间件，由本 handler 自己读流。 */
async function hIngestFile(ctx: RouteCtx): Promise<RouteResult> {
  const ctype = String(ctx.req.headers['content-type'] ?? '');
  if (!ctype.includes('multipart/form-data')) return fail('contract', '需要 multipart/form-data 请求');
  let parsed: MultipartBody;
  try {
    parsed = await readMultipart(ctx.req, { maxBytes: 80 * 1024 * 1024, maxFiles: 20 });
  } catch (e) {
    if (e instanceof MultipartError) return fail('contract', e.message);
    throw e;
  }
  if (parsed.files.length === 0) return fail('contract', '没有收到文件');

  const clusterId = (parsed.fields.cluster_id ?? '').trim() || undefined;
  if (clusterId) {
    const role = await ctx.authz.clusterRole(clusterId);
    if (!role) return fail('not_found', 'Cluster not found');
    if (role === 'view') return fail('forbidden', 'View-only share cannot add materials');
  }
  const result = await ingestFileBatch(ctx.db, ctx.config, parsed.files, { clusterId, ownerId: ctx.viewerId });
  return ok({ ...result }, 201);
}

/* D-128 — 释放原件。规则由 decideRetention 判定，不满足就 409 并说明原因（不静默跳过）。 */
async function hItemDiscardOriginal(ctx: RouteCtx): Promise<RouteResult> {
  const id = ctx.params[0] ?? '';
  const denied = await ctx.authz.itemWriteDenied(id);
  if (denied === 'hidden') return fail('not_found', 'Item not found');
  if (denied === 'forbidden') return fail('forbidden', 'Read-only share cannot release originals');

  const item = await getItem(ctx.db, id);
  if (!item) return fail('not_found', 'Item not found');

  const mime = resolveMime(String(item.fields?.mime_type ?? ''), String(item.fields?.filename ?? ''));
  const profile = profileFor(mime, String(item.fields?.filename ?? ''));
  const existingSnapshot = await findAssetSnapshotId(ctx.db, id);
  const pendingProcessors = profile ? profile.processors.filter((p) => p !== 'text-layer' || !item.fields?.content_text) : [];

  /* 先把凭据写出来（缺凭据不许丢），再判能不能丢。顺序在这里是安全边界。 */
  let snapshotId = existingSnapshot;
  const store = makeStore(ctx.config);
  const ref = String(item.fields?.storage_ref ?? '');
  let bytes: Buffer | null = null;
  if (ref) {
    try { bytes = (await store.get(ref)).bytes; } catch { bytes = null; }
  }
  if (!snapshotId) {
    snapshotId = await recordDiscardedOriginal(ctx.db, item, bytes);
  }

  const decision = decideRetention({
    profile,
    originalState: String(item.fields?.original_state ?? ''),
    hasSnapshot: Boolean(snapshotId),
    pendingProcessors,
    keepOriginals: ctx.config.keepOriginals,
  });

  if (decision.keepOriginal) {
    const reason = decision.reason;
    return fail('conflict', `${RETENTION_MESSAGE[reason]}（${reason}）`);
  }

  if (ref) await store.remove(ref);
  await markOriginalDiscarded(ctx.db, id);
  return ok({ ok: true, original_state: 'discarded', snapshot_id: snapshotId, freed_bytes: bytes?.length ?? 0 });
}

/* D-128 — 原文件字节。非成员一律 404（不泄露存在性）；原件已释放返回 410。 */
async function hItemFile(ctx: RouteCtx): Promise<RouteResult> {
  const id = ctx.params[0] ?? '';
  if (!(await ctx.authz.canViewItem(id))) return fail('not_found', 'Item not found');
  const item = await getItem(ctx.db, id);
  if (!item) return fail('not_found', 'Item not found');
  const ref = String(item.fields?.storage_ref ?? '');
  if (!ref) return fail('not_found', 'Item has no stored file');

  if (String(item.fields?.original_state ?? '') === 'discarded') {
    ctx.res.writeHead(410, { 'content-type': 'application/json' });
    ctx.res.end(JSON.stringify({ ok: false, kind: 'gone', message: '原文件已释放（摘录与元数据仍保留）', retryable: false }));
    return;
  }

  let bytes: Buffer;
  try {
    ({ bytes } = await makeStore(ctx.config).get(ref));
  } catch {
    return fail('not_found', 'File is missing on disk');
  }
  const mime = String(item.fields?.mime_type ?? '') || 'application/octet-stream';
  const svg = mime === 'image/svg+xml';
  ctx.res.writeHead(200, {
    'content-type': mime,
    'content-length': String(bytes.length),
    'cache-control': 'private, max-age=3600',
    'x-content-type-options': 'nosniff',
    ...(svg ? { 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'" } : {}),
  });
  ctx.res.end(bytes);
}

/* G10 M4 — 冲突检测：只在同一能力问题的答案材料之间两两判断，不猜不编。 */
async function hClusterConflicts(ctx: RouteCtx): Promise<RouteResult> {
  const role = await ctx.authz.clusterRole(ctx.params[0]);
  if (!role) return fail('not_found', 'Cluster not found');
  if (role === 'view') return fail('forbidden', 'View-only share cannot run conflict checks');
  const result = await detectCqConflicts(ctx.config, ctx.db, ctx.params[0]);
  if (result.reason === 'no_llm_key') {
    return fail('contract', '没有可用的模型 key，冲突检测不会靠猜：先配置模型再检查');
  }
  if (result.reason === 'no_cq') return fail('contract', '项目里还没有能力问题');
  return ok({ ...result }, 201);
}

/* E7 — local invite link: owner mints a signed code, nobody needs CHORD login. */
async function hClusterInviteCreate(ctx: RouteCtx): Promise<RouteResult> {
  const { params, secretsDir } = ctx;
  const denied = await clusterOwnerOnly(ctx, params[0], 'Only the owner can invite');
  if (denied) return denied;
  const b = (ctx.body ?? {}) as { role?: string; ttl_hours?: number };
  const role = b.role === 'edit' || b.role === 'manage' ? b.role : 'view';
  const ttl = typeof b.ttl_hours === 'number' && Number.isFinite(b.ttl_hours) ? b.ttl_hours : 72;
  const invite = createInviteCode(secretsDir, { clusterId: params[0], role, ttlHours: ttl });
  return ok({ ok: true, ...invite }, 201);
}

async function hClusterInviteRedeem(ctx: RouteCtx): Promise<RouteResult> {
  const { db, secretsDir, body } = ctx;
  const b = (body ?? {}) as { code?: string; name?: string };
  if (typeof b.code !== 'string' || !b.code) return fail('contract', 'code is required');
  /* 已登录就用当前身份，不再造幽灵用户 */
  const result = await redeemInviteCode(db, secretsDir, b.code, { userId: ctx.viewerId, name: b.name ?? '' });
  if (!result.ok) return fail(result.reason === 'invalid' ? 'contract' : result.reason === 'expired' ? 'conflict' : 'internal', result.reason);
  return ok({ ok: true, userId: result.userId, role: result.role, expiresAt: result.expiresAt });
}

/* P5 (assumed) — summary change digests, pulled on demand. No content push. */
const watchStore = new WatchStore();

/* Public read-only AI link. Deliberately outside /api: the URL is the credential. */
const publicHits = new Map<string, { count: number; windowStart: number }>();
function publicRateLimited(token: string): boolean {
  const now = Date.now();
  const hit = publicHits.get(token);
  if (!hit || now - hit.windowStart > 60_000) {
    publicHits.set(token, { count: 1, windowStart: now });
    return false;
  }
  hit.count += 1;
  return hit.count > 60; // 60 reads/minute per link
}

async function hAiLinkCreate(ctx: RouteCtx): Promise<RouteResult> {
  const { db, params } = ctx;
  const role = await ctx.authz.clusterRole(params[0]);
  if (!role) return fail('not_found', 'Cluster not found');
  if (role !== 'owner' && role !== 'manage') return fail('forbidden', 'Only owner/manage can create AI links');
  const created = await createShareLink(db, { clusterId: params[0], ownerId: ctx.viewerId });
  return ok({
    ok: true,
    link: created.link,
    token: created.token,
    url_path: created.url_path,
    note: 'The token is shown once. Anyone with this link can read this project. Revoke anytime.',
  }, 201);
}

async function hAiLinkList(ctx: RouteCtx): Promise<RouteResult> {
  const { db, params } = ctx;
  const role = await ctx.authz.clusterRole(params[0]);
  if (!role) return fail('not_found', 'Cluster not found');
  if (role !== 'owner' && role !== 'manage') return fail('forbidden', 'Only owner/manage can list AI links');
  return ok({ ok: true, links: await listShareLinks(db, params[0]) });
}

async function hAiLinkRevoke(ctx: RouteCtx): Promise<RouteResult> {
  const { db, params } = ctx;
  const role = await ctx.authz.clusterRole(params[0]);
  if (!role) return fail('not_found', 'Cluster not found');
  if (role !== 'owner' && role !== 'manage') return fail('forbidden', 'Only owner/manage can revoke AI links');
  const removed = await revokeShareLink(db, params[0], params[1]);
  return removed ? ok({ ok: true, revoked: true }) : fail('not_found', 'Link not found');
}

/* B1 — automations. Owner-scoped by repo; no global visibility. */
async function hAutomationTemplates(_ctx: RouteCtx): Promise<RouteResult> {
  return ok({ ok: true, templates: AUTOMATION_TEMPLATES });
}

async function hAutomationList(ctx: RouteCtx): Promise<RouteResult> {
  return ok({ ok: true, automations: await listAutomations(ctx.db, ctx.viewerId) });
}

const AUTO_CATEGORIES: AutomationCategory[] = ['gsc_pipeline', 'news', 'research', 'productivity'];
const AUTO_TRIGGERS: AutomationTrigger[] = ['schedule', 'on_material', 'on_conflict', 'manual'];

async function hAutomationCreate(ctx: RouteCtx): Promise<RouteResult> {
  const b = (ctx.body ?? {}) as {
    template_id?: unknown; name?: unknown; description?: unknown; category?: unknown;
    trigger?: unknown; schedule_label?: unknown; target_cluster_id?: unknown; instruction?: unknown;
  };
  let base = {
    name: '', description: '', category: 'gsc_pipeline' as AutomationCategory,
    trigger: 'schedule' as AutomationTrigger, scheduleLabel: '', instruction: '',
  };
  if (typeof b.template_id === 'string') {
    const tpl = templateById(b.template_id);
    if (!tpl) return fail('not_found', 'Template not found');
    base = {
      name: tpl.name, description: tpl.description, category: tpl.category,
      trigger: tpl.default_trigger, scheduleLabel: tpl.schedule_label, instruction: tpl.instruction,
    };
  }
  const name = typeof b.name === 'string' && b.name.trim() ? b.name.trim() : base.name;
  const instruction = typeof b.instruction === 'string' && b.instruction.trim() ? b.instruction.trim() : base.instruction;
  if (!name || !instruction) return fail('contract', 'name and instruction are required');
  const category = AUTO_CATEGORIES.includes(b.category as AutomationCategory) ? b.category as AutomationCategory : base.category;
  const trigger = AUTO_TRIGGERS.includes(b.trigger as AutomationTrigger) ? b.trigger as AutomationTrigger : base.trigger;
  const created = await createAutomation(ctx.db, {
    ownerId: ctx.viewerId, name, description: typeof b.description === 'string' ? b.description : base.description,
    category, trigger, scheduleLabel: typeof b.schedule_label === 'string' ? b.schedule_label : base.scheduleLabel,
    targetClusterId: typeof b.target_cluster_id === 'string' && b.target_cluster_id ? b.target_cluster_id : null,
    instruction,
  });
  return ok({ ok: true, automation: created }, 201);
}

async function hAutomationGet(ctx: RouteCtx): Promise<RouteResult> {
  const found = await getAutomation(ctx.db, ctx.params[0], ctx.viewerId);
  const denied = ownerOnly(ctx, found?.owner_id, 'Automation not found');
  if (denied) return denied;
  return ok({ ok: true, automation: found! });
}

async function hAutomationPatch(ctx: RouteCtx): Promise<RouteResult> {
  const existing = await getAutomation(ctx.db, ctx.params[0], ctx.viewerId);
  const denied = ownerOnly(ctx, existing?.owner_id, 'Automation not found');
  if (denied) return denied;
  const b = (ctx.body ?? {}) as Record<string, unknown>;
  const patch: Record<string, unknown> = {};
  for (const key of ['name', 'description', 'trigger', 'cron_expr', 'schedule_label', 'target_cluster_id', 'instruction', 'status']) {
    if (typeof b[key] === 'string') patch[key] = b[key];
  }
  const updated = await updateAutomation(ctx.db, ctx.params[0], ctx.viewerId, patch as never);
  return updated ? ok({ ok: true, automation: updated }) : fail('not_found', 'Automation not found');
}

async function hAutomationDelete(ctx: RouteCtx): Promise<RouteResult> {
  const existing = await getAutomation(ctx.db, ctx.params[0], ctx.viewerId);
  const denied = ownerOnly(ctx, existing?.owner_id, 'Automation not found');
  if (denied) return denied;
  return await deleteAutomation(ctx.db, ctx.params[0], ctx.viewerId)
    ? ok({ ok: true, deleted: true }) : fail('not_found', 'Automation not found');
}

async function hAutomationRuns(ctx: RouteCtx): Promise<RouteResult> {
  const found = await getAutomation(ctx.db, ctx.params[0], ctx.viewerId);
  const denied = ownerOnly(ctx, found?.owner_id, 'Automation not found');
  if (denied) return denied;
  return ok({ ok: true, runs: await listRuns(ctx.db, found!.id, ctx.viewerId) });
}

async function hAutomationRunNow(ctx: RouteCtx): Promise<RouteResult> {
  const auto = await getAutomation(ctx.db, ctx.params[0], ctx.viewerId);
  if (!auto) return fail('not_found', 'Automation not found');
  const run = await startRun(ctx.db, auto.id, ctx.viewerId, 'manual');
  const visibleIds = await ctx.authz.visibleItemIds();
  const outcome = await executeAutomation(ctx.db, {
    automationId: auto.id, name: auto.name, instruction: auto.instruction,
    targetClusterId: auto.target_cluster_id, ownerId: ctx.viewerId, visibleIds,
    config: ctx.config,
  });
  const finished = await finishRun(ctx.db, run.id, {
    status: outcome.error ? 'failed' : 'completed',
    steps: outcome.steps, summary: outcome.summary,
    proposalId: outcome.proposalId, error: outcome.error ?? '',
  });
  if (outcome.proposalId) await bumpProposalCount(ctx.db, auto.id);
  return ok({ ok: true, run: finished, proposal_id: outcome.proposalId });
}

/* B4 — recent activity. Visibility is applied per type inside the repo. */
async function hRecentGet(ctx: RouteCtx): Promise<RouteResult> {
  const scopeRaw = ctx.url.searchParams.get('scope') ?? 'all';
  const scope: RecentScope = (['all', 'raw', 'object', 'cluster', 'context'] as RecentScope[]).includes(scopeRaw as RecentScope)
    ? scopeRaw as RecentScope : 'all';
  const limitRaw = Number(ctx.url.searchParams.get('limit') ?? '20');
  const page = await listRecent(ctx.db, ctx.viewerId, {
    limit: Number.isFinite(limitRaw) ? limitRaw : 20,
    cursor: ctx.url.searchParams.get('cursor'),
    scope,
    visible: ctx.authz.visibleItemPredicate(),
    unrestricted: ctx.authz.unrestricted,
  });
  return ok({ ok: true, recent: page.entries, next_cursor: page.next_cursor });
}

async function hWatchChanges(ctx: RouteCtx): Promise<RouteResult> {
  const { db, url, viewerId } = ctx;
  const since = url.searchParams.get('since') ?? '';
  if (!since) return fail('contract', 'since (ISO timestamp) is required');
  const clusterIds = (url.searchParams.get('cluster_ids') ?? '').split(',').map((s) => s.trim()).filter(Boolean).slice(0, 100);
  const agent = url.searchParams.get('agent') ?? '';
  const sub = agent ? watchStore.list(viewerId, agent)[0] : undefined;
  if (sub && !watchStore.mayNotify(sub)) {
    const nextAt = new Date(new Date(sub.last_notified_at ?? 0).getTime() + sub.quiet_minutes * 60_000).toISOString();
    return ok({ ok: true, changes: [], quiet: true, next_allowed_at: nextAt, ref: 'quiet' });
  }
  const changes = await computeChangeDigests(db, { userId: viewerId, since, clusterIds });
  if (sub && changes.length > 0) watchStore.markNotified(viewerId, sub.id);
  return ok({ ok: true, changes, quiet: false });
}

async function hWatchList(ctx: RouteCtx): Promise<RouteResult> {
  const agent = ctx.url.searchParams.get('agent') ?? undefined;
  return ok({ ok: true, subscriptions: watchStore.list(ctx.viewerId, agent) });
}

async function hWatchUpsert(ctx: RouteCtx): Promise<RouteResult> {
  const b = (ctx.body ?? {}) as { cluster_id?: unknown; agent?: unknown; quiet_minutes?: unknown; enabled?: unknown };
  if (typeof b.cluster_id !== 'string' || !b.cluster_id) return fail('contract', 'cluster_id is required');
  if (typeof b.agent !== 'string' || !b.agent) return fail('contract', 'agent is required');
  const quiet = typeof b.quiet_minutes === 'number' && Number.isFinite(b.quiet_minutes) ? b.quiet_minutes : 30;
  const sub = watchStore.upsert({
    user_id: ctx.viewerId, agent: b.agent, cluster_id: b.cluster_id,
    quiet_minutes: quiet, enabled: b.enabled !== false,
  });
  return ok({ ok: true, subscription: sub });
}

async function hWatchDelete(ctx: RouteCtx): Promise<RouteResult> {
  const removed = watchStore.remove(ctx.viewerId, ctx.params[0] ?? '');
  return removed ? ok({ ok: true, deleted: true }) : fail('not_found', 'Subscription not found');
}

async function hClusterShareCreate(ctx: RouteCtx): Promise<RouteResult> {
  const { db, params } = ctx;
  const denied = await clusterOwnerOnly(ctx, params[0], 'Only the owner can manage shares');
  if (denied) return denied;
  const b = (ctx.body ?? {}) as Record<string, unknown>;
  /* G9：view / edit / manage；旧客户端传 'add' 一律映射为 edit（0021 迁移的读取侧兼容）。 */
  const shareRole = b.role === 'manage' ? 'manage' : b.role === 'edit' || b.role === 'add' ? 'edit' : 'view';
  let userId = typeof b.user_id === 'string' ? b.user_id : '';
  if (!userId && typeof b.name === 'string') {
    const found = (await listUsers(db)).find((u) => u.name === b.name);
    if (!found) return fail('not_found', 'User not found');
    userId = found.id;
  }
  if (!userId || !(await getUser(db, userId))) return fail('contract', 'Invalid user');
  const result = await shareCluster(db, params[0], userId, shareRole);
  if (!result.ok) return fail(result.reason, result.message);
  return ok({ ok: true, shares: await listShares(db, params[0]) }, 201);
}

async function hClusterShareRevoke(ctx: RouteCtx): Promise<RouteResult> {
  const { db, params } = ctx;
  const denied = await clusterOwnerOnly(ctx, params[0], 'Only the owner can manage shares');
  if (denied) return denied;
  const revoked = await revokeShare(db, params[0], params[1]);
  if (!revoked) return fail('not_found', 'Share not found');
  return ok({ ok: true, deleted: true });
}

async function hClusterMemberAdd(ctx: RouteCtx): Promise<RouteResult> {
  const { db, authz, params, body } = ctx;
  const role = await authz.clusterRole(params[0]);
  if (!role) return fail('not_found', 'Cluster not found');
  if (role !== 'owner' && role !== 'edit' && role !== 'manage') return fail('forbidden', 'View-only share cannot add items');
  /* A-4（评估里最危险的一条）：原实现只检查「我对这个分组有没有写权限」，
     没检查「要塞进来的这个条目属于谁」。结果任何人可以把别人的条目塞进自己的分组，
     再经 GET /clusters/:id/export 读出全文。补一次条目的可写性检查。 */
  const itemId = (body as { item_id: string }).item_id;
  const itemDenied = await authz.itemWriteDenied(itemId);
  if (itemDenied === 'hidden') return fail('not_found', 'Item not found');
  if (itemDenied === 'forbidden') return fail('forbidden', 'Item is not editable by this token');
  const result = await addClusterMember(db, params[0], itemId);
  if (!result.ok) return fail(result.reason, result.message);
  return ok({ ok: true, cluster: await getCluster(db, params[0]) }, 201);
}

async function hClusterMemberRemove(ctx: RouteCtx): Promise<RouteResult> {
  const { db, authz, params, body } = ctx;
  const role = await authz.clusterRole(params[0]);
  if (!role) return fail('not_found', 'Cluster not found');
  /* 移除别人加进分组的条目比「加」危险一档：owner/manage 才给。 */
  if (role !== 'owner' && role !== 'manage') return fail('forbidden', 'Only the owner or a manager can remove members');
  const result = await removeClusterMember(db, params[0], (body as { item_id: string }).item_id);
  if (!result.ok) return fail(result.reason, result.message);
  return ok({ ok: true, cluster: await getCluster(db, params[0]) });
}

async function hSourcesList(ctx: RouteCtx): Promise<RouteResult> {
  // B2: owner-scoped list (sources have no share mechanism).
  const { db, authz } = ctx;
  return ok({ ok: true, sources: await listSources(db, authz.unrestricted ? undefined : ctx.viewerId) });
}

async function hSourcesCreate(ctx: RouteCtx): Promise<RouteResult> {
  const { db, secretsDir, body, viewerId } = ctx;
  const source = await createSource(db, body as Parameters<typeof createSource>[1], viewerId);
  const token = (body as { token?: string }).token;
  if (token) writeSecret(secretsDir, source.id, token);
  return ok({ ok: true, source }, 201);
}

async function hSourcePatch(ctx: RouteCtx): Promise<RouteResult> {
  const { db, secretsDir, params, body } = ctx;
  const hidden = await sourceHidden(ctx, params[0]);
  if (hidden) return hidden;
  const source = await updateSource(db, params[0], body as Parameters<typeof updateSource>[2]);
  if (!source) return fail('not_found', 'Source not found');
  const token = (body as { token?: string }).token;
  if (typeof token === 'string') writeSecret(secretsDir, source.id, token);
  return ok({ ok: true, source });
}

async function hSourceDelete(ctx: RouteCtx): Promise<RouteResult> {
  const { db, secretsDir, params } = ctx;
  const hidden = await sourceHidden(ctx, params[0]);
  if (hidden) return hidden;
  const removed = await deleteSource(db, params[0]);
  if (!removed) return fail('not_found', 'Source not found');
  writeSecret(secretsDir, params[0], '');
  return ok({ ok: true, deleted: true });
}

async function hSourceSync(ctx: RouteCtx): Promise<RouteResult> {
  const { db, config, secretsDir, params } = ctx;
  const hidden = await sourceHidden(ctx, params[0]);
  if (hidden) return hidden;
  const source = await getSource(db, params[0]);
  if (!source) return fail('not_found', 'Source not found');
  if (source.status === 'paused') return fail('conflict', 'Source is paused');
  try {
    /* PLAN-11 M2：drive 用 oauth_tokens（user 级）而不是 source 级 secret。 */
    const result = source.kind === 'drive' || source.kind === 'dropbox'
      ? await runDriveSync(db, config, source, { ownerId: ctx.viewerId })
      : await (async () => {
          const token = readSecret(secretsDir, source.id);
          return source.kind === 'github'
            ? runGithubSync(db, source, token)
            : runSourceSync(db, config, source, token);
        })();
    await markSync(db, source.id, { ok: true });
    return ok({ ok: true, result });
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Sync failed';
    await markSync(db, source.id, { ok: false, message });
    return fail('internal', message);
  }
}

async function hIngestUrl(ctx: RouteCtx): Promise<RouteResult> {
  const { config, body } = ctx;
  const rawUrl = (body as Record<string, unknown>)?.url;
  if (typeof rawUrl !== 'string' || !/^https?:\/\//i.test(rawUrl)) {
    return fail('contract', 'Invalid url');
  }
  try {
    const result = await fetchUrlText(rawUrl, { allowPrivate: config.allowPrivateIngest });
    return ok({ ok: true, ...result });
  } catch (e) {
    if (e instanceof SsrfError) return fail('contract', e.message);
    return fail('internal', e instanceof Error ? e.message : 'Fetch failed');
  }
}

async function hCaptureList(ctx: RouteCtx): Promise<RouteResult> {
  const rows = await listTasks(ctx.db, ctx.viewerId, 50);
  return ok({
    ok: true,
    tasks: rows.map((r) => ({
      id: r.id,
      url: r.url,
      kind: r.kind,
      status: r.status,
      stage: r.stage,
      retry_count: r.retry_count,
      last_error: r.last_error,
      created_at: r.created_at.toISOString(),
      completed_at: r.completed_at ? r.completed_at.toISOString() : null,
    })),
  });
}

async function hCaptureCreate(ctx: RouteCtx): Promise<RouteResult> {
  // Web Intelligence MVP: explicit URL capture → task → extract → Light Up.
  // Smallest reliable implementation: run the task inline through the real
  // lifecycle (create → processing → completed/failed). A separate async worker
  // can later drain the queue via claimNextTask; processCaptureTask is idempotent.
  const { db, config, body, viewerId } = ctx;
  const rawUrl = (body as Record<string, unknown>)?.url;
  if (typeof rawUrl !== 'string' || !/^https?:\/\//i.test(rawUrl)) {
    return fail('contract', 'Invalid url');
  }
  const task = await createTask(db, { kind: 'web', url: rawUrl, sourceId: null, ownerId: viewerId });
  try {
    await updateTask(db, task.id, { status: 'processing', stage: 'fetching' });
    const outcome = await processCaptureTask(db, config, task, undefined, viewerId);
    await updateTask(db, task.id, { status: 'completed', stage: 'done', completed: true });
    return ok({ ok: true, task_id: task.id, status: 'completed', ...outcome }, 201);
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Capture failed';
    await updateTask(db, task.id, { status: 'failed', stage: 'error', error: message });
    if (e instanceof SsrfError) return fail('contract', e.message);
    return fail('internal', message);
  }
}

async function hCaptureGet(ctx: RouteCtx): Promise<RouteResult> {
  /* C1：采集任务里是抓回来的正文——他人任务一律 404（不泄露存在）。 */
  const task = await getTask(ctx.db, ctx.params[0]);
  if (!task || (!ctx.authz.unrestricted && task.owner_id !== ctx.viewerId)) {
    return fail('not_found', 'Capture task not found');
  }
  return ok({ ok: true, task });
}

async function hProposalsList(ctx: RouteCtx): Promise<RouteResult> {
  const { db, url, authz } = ctx;
  const visible = await authz.visibleItemIds();
  const all = await listProposals(db, url.searchParams.get('status') ?? undefined);
  /* C1：提案读的是目标条目的标题/正文，按目标条目可见性过滤（此前返回全库）。 */
  return ok({ ok: true, proposals: visible ? all.filter((p) => visible.has(p.target_id)) : all });
}


async function hProposalsCreate(ctx: RouteCtx): Promise<RouteResult> {
  const { db, body, authz } = ctx;
  const b = body as Parameters<typeof createProposal>[1];
  /* A-8：提案读的是目标条目的内容，还带 source='agent'（看起来像系统生成）。
     必须先确认目标条目对调用者可见，否则等于往别人条目里投毒。 */
  if (typeof b.target_id === 'string' && !(await authz.canViewItem(b.target_id))) {
    return fail('not_found', 'Target item not found');
  }
  const proposal = await createProposal(db, b);
  /* V1: proposal trace on the target item (best-effort; target may not exist yet).
     Proposals are machine-originated by definition (source: agent|detector) → actor=agent. */
  try {
    await appendEvent(db, {
      item_id: b.target_id,
      actor: 'agent',
      action: 'proposed',
      detail: b.kind,
    });
  } catch { /* trace must never break the write */ }
  return ok({ ok: true, proposal }, 201);
}

async function hProposalResolve(ctx: RouteCtx): Promise<RouteResult> {
  const { db, authz, params, body, viewerId } = ctx;
  const status = (body as { status: 'accepted' | 'rejected' }).status;
  /* C1：裁决会写入目标条目（标签/关系/标题），必须先拿到目标条目的写权限。
     此前任何 rw token 都能裁决他人提案。 */
  const existing = await getProposal(db, params[0]);
  if (!existing) return fail('not_found', 'Proposal not found');
  const deny = await authz.itemWriteDenied(existing.target_id);
  if (deny === 'hidden') return fail('not_found', 'Proposal not found');
  if (deny === 'forbidden') return fail('forbidden', 'Only an owner or editor can resolve this proposal');
  /* State machine: a resolved proposal cannot be re-resolved (409). */
  const outcome = await checkProposalPending(db, params[0]);
  if (outcome === 'not_found') return fail('not_found', 'Proposal not found');
  if (outcome === 'conflict') return fail('conflict', 'Proposal already resolved');
  const proposal = await resolveProposalApplying(db, params[0], status, viewerId);
  if (!proposal) return fail('not_found', 'Proposal not found');
  return ok({ ok: true, proposal });
}

/* E2 — bulk reject only. Acceptance stays per-proposal: a bulk accept would
   write dozens of tags/relations at once with no review. */
async function hProposalsBatchReject(ctx: RouteCtx): Promise<RouteResult> {
  const { db, body, viewerId, authz } = ctx;
  const b = (body ?? {}) as { kind?: unknown; ids?: unknown };
  if (b.kind !== undefined && typeof b.kind !== 'string') return fail('contract', 'kind must be a string');
  if (b.ids !== undefined && (!Array.isArray(b.ids) || b.ids.length > 200 || b.ids.some((id) => typeof id !== 'string'))) {
    return fail('contract', 'ids must be an array of at most 200 strings');
  }
  const result = await rejectProposalsBulk(db, {
    kind: typeof b.kind === 'string' ? b.kind : undefined,
    ids: Array.isArray(b.ids) ? b.ids as string[] : undefined,
    actorId: viewerId,
    /* C1：按 kind 批退会扫全库——只允许退自己看得到的条目上的提案。 */
    visibleItemIds: await authz.visibleItemIds(),
  });
  return ok({ ok: true, ...result });
}

async function hAgentPropose(ctx: RouteCtx): Promise<RouteResult> {
  const { config, secretsDir, body } = ctx;
  const chunks = (body as Record<string, unknown>)?.chunks;
  if (!Array.isArray(chunks) || chunks.length === 0 || chunks.length > 20
    || chunks.some((c) => typeof (c as Record<string, unknown>)?.content !== 'string')) {
    return fail('contract', 'Invalid chunks');
  }
  try {
    const suggestions = await suggestForChunks(resolveLlmConfig(config, secretsDir, ctx.viewerId), chunks.map((c, index) => ({
      index,
      title: String((c as Record<string, unknown>).title ?? ''),
      content: String((c as Record<string, unknown>).content ?? ''),
    })));
    return ok({ ok: true, suggestions });
  } catch (e) {
    return internalFail('agent', e);
  }
}

async function hAgentDetect(ctx: RouteCtx): Promise<RouteResult> {
  try {
    const report = await runDetection(ctx.db, { config: ctx.config, ownerId: ctx.viewerId }); // 五维轮（META_TAG_PIPELINE M1）
    return ok({ ok: true, report });
  } catch (e) {
    return internalFail('detection', e);
  }
}

async function hLlmConfigGet(ctx: RouteCtx): Promise<RouteResult> {
  const { config, secretsDir } = ctx;
  return ok({ ok: true, config: llmPublicConfig(config, secretsDir, ctx.viewerId) });
}

async function hLlmConfigPatch(ctx: RouteCtx): Promise<RouteResult> {
  const { config, secretsDir, body } = ctx;
  const b = (body ?? {}) as Record<string, unknown>;
  const patch: { provider?: string; base_url?: string; model?: string } = {};
  if (b.provider !== undefined) {
    if (!isProviderId(b.provider)) return fail('contract', 'provider must be a known provider id');
    patch.provider = b.provider;
  }
  if (b.base_url !== undefined) {
    if (typeof b.base_url !== 'string' || !/^https?:\/\//.test(b.base_url) || b.base_url.length > 512) {
      return fail('contract', 'base_url must be an http(s) URL');
    }
    patch.base_url = b.base_url.replace(/\/$/, '');
  }
  if (b.model !== undefined) {
    if (typeof b.model !== 'string' || !b.model.trim() || b.model.length > 128) {
      return fail('contract', 'model must be a non-empty string');
    }
    patch.model = b.model.trim();
  }
  if (b.api_key !== undefined) {
    if (typeof b.api_key !== 'string' || b.api_key.length > 512) {
      return fail('contract', 'api_key must be a string of at most 512 chars');
    }
    // Keys are stored per provider so switching providers keeps each
    // credential. The slot follows the provider in this very patch (the
    // settings write below happens after this, so resolve it explicitly).
    const targetProvider = patch.provider ?? (patch.base_url ? detectProvider(patch.base_url) : undefined);
    if (b.api_key) writeLlmApiKey(secretsDir, b.api_key, targetProvider, ctx.viewerId);
  }
  if (Object.keys(patch).length > 0) writeLlmSettings(secretsDir, patch, ctx.viewerId);
  return ok({ ok: true, config: llmPublicConfig(config, secretsDir, ctx.viewerId) });
}

async function hLlmCheck(ctx: RouteCtx): Promise<RouteResult> {
  const { config } = ctx;
  const provider = detectProvider(config.llmBaseUrl);
  if (!config.llmApiKey && !/localhost|127\.0\.0\.1/.test(config.llmBaseUrl)) {
    markLlmVerified(provider, false);
    return fail('contract', 'API key is not configured yet');
  }
  try {
    const startedAt = Date.now();
    const result = await chatComplete(config, [
      { role: 'system', content: 'You are a connectivity probe. Reply with exactly: OK' },
      { role: 'user', content: 'ping' },
    ]);
    markLlmVerified(provider, true);
    return ok({
      ok: true,
      model: result.model,
      ms: Date.now() - startedAt,
      reply: result.content.trim().slice(0, 40),
    });
  } catch (e) {
    markLlmVerified(provider, false);
    return internalFail('llm_check', e);
  }
}

async function hLlmUsage(ctx: RouteCtx): Promise<RouteResult> {
  // LLM cost accounting: factual token totals per model + a clearly-labelled
  // USD estimate (price table in providers.ts; GSC itself bills nothing).
  const { config, secretsDir } = ctx;
  const rows = metrics.llmTokens.snapshot();
  const perModel: Record<string, { prompt_tokens: number; completion_tokens: number }> = {};
  for (const { labels, value } of rows) {
    const model = labels.model ?? 'unknown';
    const slot = (perModel[model] ??= { prompt_tokens: 0, completion_tokens: 0 });
    if (labels.type === 'prompt') slot.prompt_tokens += value;
    if (labels.type === 'completion') slot.completion_tokens += value;
  }
  const provider = detectProvider(resolveLlmConfig(config, secretsDir, ctx.viewerId).llmBaseUrl);
  const price = USD_PER_MILLION[provider] ?? USD_PER_MILLION.custom;
  let prompt_tokens = 0;
  let completion_tokens = 0;
  for (const slot of Object.values(perModel)) {
    prompt_tokens += slot.prompt_tokens;
    completion_tokens += slot.completion_tokens;
  }
  const estimated_usd = (prompt_tokens / 1_000_000) * price.input + (completion_tokens / 1_000_000) * price.output;
  return ok({
    ok: true,
    usage: {
      prompt_tokens,
      completion_tokens,
      estimated_usd: Number(estimated_usd.toFixed(6)),
      price_note: 'estimate only (USD per 1M tokens from public list prices)',
      models: perModel,
    },
  });
}

async function hNewsList(ctx: RouteCtx): Promise<RouteResult> {
  return ok({ ok: true, news: readNews(dirname(ctx.config.pgliteDir)) });
}

async function hNewsCreate(ctx: RouteCtx): Promise<RouteResult> {
  const dir = dirname(ctx.config.pgliteDir);
  const b = (ctx.body ?? {}) as Record<string, unknown>;
  const title = (b.title ?? {}) as Record<string, unknown>;
  if (typeof title.zh !== 'string' && typeof title.en !== 'string') {
    return fail('contract', 'title (zh or en) is required');
  }
  const item = createNewsItem(dir, {
    title: b.title,
    summary: b.summary,
    published: b.published,
  });
  return ok({ ok: true, news: item }, 201);
}

async function hNewsPatch(ctx: RouteCtx): Promise<RouteResult> {
  const dir = dirname(ctx.config.pgliteDir);
  const b = (ctx.body ?? {}) as Record<string, unknown>;
  const item = updateNewsItem(dir, ctx.params[0], {
    title: b.title,
    summary: b.summary,
    published: b.published,
  });
  if (!item) return fail('not_found', 'News item not found');
  return ok({ ok: true, news: item });
}

async function hNewsDelete(ctx: RouteCtx): Promise<RouteResult> {
  const dir = dirname(ctx.config.pgliteDir);
  const removed = deleteNewsItem(dir, ctx.params[0]);
  if (!removed) return fail('not_found', 'News item not found');
  return ok({ ok: true, deleted: true });
}

async function hTagDefsList(ctx: RouteCtx): Promise<RouteResult> {
  /* META_TAG_V1: definitions carry their (multi-parent) group ids. */
  const groups = await listTagGroupIds(ctx.db);
  const defs = await listTagDefinitions(ctx.db);
  return ok({ ok: true, definitions: defs.map((d) => ({ ...d, group_ids: groups.get(d.id) ?? [] })) });
}

async function hMetaGroupsList(ctx: RouteCtx): Promise<RouteResult> {
  return ok({ ok: true, groups: await listMetaGroups(ctx.db) });
}

async function hItemMetaParamsPut(ctx: RouteCtx): Promise<RouteResult> {
  /* Chunk-level meta parameter set (upsert per key). */
  const { db, body, params } = ctx;
  const list = (body as { params?: { key: string; value: string; value_type?: string }[] }).params;
  if (!Array.isArray(list) || list.length < 1 || list.length > 20
    || list.some((p) => typeof p?.key !== 'string' || !p.key || p.key.length > 64
      || typeof p?.value !== 'string' || p.value.length > 2000)) {
    return fail('contract', 'params must be 1..20 {key, value, value_type?}');
  }
  /* C1：元参数挂在条目上——写它等于写条目，必须与条目同档。 */
  const denied = await ctx.authz.itemWriteDenied(params[0]);
  if (denied === 'hidden') return fail('not_found', 'Item not found');
  if (denied === 'forbidden') return fail('forbidden', 'Item is not editable by this token');
  const saved = await setItemParams(db, params[0], list.map((p) => ({ key: p.key, value: p.value, value_type: p.value_type ?? 'text' })));
  return ok({ ok: true, params: saved });
}

async function hTagDefsCreate(ctx: RouteCtx): Promise<RouteResult> {
  const definition = await createTagDefinition(ctx.db, ctx.body as Parameters<typeof createTagDefinition>[1]);
  return ok({ ok: true, definition }, 201);
}

async function hTagValuesList(ctx: RouteCtx): Promise<RouteResult> {
  const { db, url } = ctx;
  return ok({
    ok: true,
    values: await listTagValues(db, {
      itemId: url.searchParams.get('item_id') ?? undefined,
      definitionId: url.searchParams.get('definition_id') ?? undefined,
      ownerId: url.searchParams.get('owner_id') ?? undefined,
    }),
  });
}


async function hTagValuesCreate(ctx: RouteCtx): Promise<RouteResult> {
  const { db, body, viewerId, authz } = ctx;
  /* A-5：标签值挂在条目上——写它等于写条目，必须先过条目的写权限。
     此前任何 rw token 能往别人条目上写标签（评估已复现注入 INJECTED）。 */
  const itemId = (body as { item_id?: unknown }).item_id;
  if (typeof itemId === 'string' && itemId) {
    const denied = await authz.itemWriteDenied(itemId);
    if (denied === 'hidden') return fail('not_found', 'Item not found');
    if (denied === 'forbidden') return fail('forbidden', 'Item is not editable by this token');
  }
  const result = await createTagValue(db, body as Parameters<typeof createTagValue>[1], viewerId);
  if (!result.ok) {
    if (result.reason === 'conflict') {
      return fail('conflict', 'This tag value is already assigned (definition, item, value, scope)');
    }
    return fail('contract', 'Unknown tag definition (controlled definitions, D-064)');
  }
  return ok({ ok: true, value: result.value }, 201);
}

async function hTagValuePatch(ctx: RouteCtx): Promise<RouteResult> {
  const { db, params, body, viewerId } = ctx;
  const confirmed = (body as Record<string, unknown>)?.confirmed;
  if (typeof confirmed !== 'boolean') {
    return fail('contract', 'PATCH expects { confirmed: boolean }');
  }
  /* C1：标签值挂在条目上——归属判定走条目，避免 tag_values.owner_id 与条目 owner 不一致时被绕过。 */
  const row = await getTagValueRow(db, params[0]);
  /* 归属按条目（tag value 的 owner_id 只是镜像，不能作为唯一判据）。 */
  const denied = ownerOnly(ctx, row ? (row.item_id ? await itemOwner(db, row.item_id) : row.owner_id) : undefined, 'Tag value not found');
  if (denied) return denied;
  const value = await setTagValueConfirmed(db, params[0], confirmed, viewerId);
  if (!value) return fail('not_found', 'Tag value not found');
  return ok({ ok: true, value });
}

async function hTagValueDelete(ctx: RouteCtx): Promise<RouteResult> {
  const { db, params, viewerId } = ctx;
  /* C1：同 PATCH——归属按条目，不按标签值自己的 owner 字段。 */
  const row = await getTagValueRow(db, params[0]);
  /* 归属按条目（tag value 的 owner_id 只是镜像，不能作为唯一判据）。 */
  const denied = ownerOnly(ctx, row ? (row.item_id ? await itemOwner(db, row.item_id) : row.owner_id) : undefined, 'Tag value not found');
  if (denied) return denied;
  const removed = await deleteTagValue(db, params[0], viewerId);
  if (!removed) return fail('not_found', 'Tag value not found');
  return ok({ ok: true, deleted: true });
}

/* AGENT_ACCESS MA-2：L3 画像投影（四问+boundary 契约件，现算）。 */
async function hClusterProfile(ctx: RouteCtx): Promise<RouteResult> {
  /* C1：projection 含全成员内容——至少要是成员（owner/view/edit/manage）才能读。 */
  const id = ctx.params[0] ?? '';
  const role = await ctx.authz.clusterRole(id);
  if (!role) return fail('not_found', 'cluster not found');
  const projection = await buildClusterProjection(ctx.db, id);
  if (!projection) return fail('not_found', 'cluster not found');
  return ok({ ok: true, profile: projection });
}

/* E5 — context uses the SAME projection shape as cluster. */
async function hContextProfile(ctx: RouteCtx): Promise<RouteResult> {
  /* C1：context 的 projection 含成员与边界，只有 owner 可读（context 无共享通道）。 */
  const id = ctx.params[0] ?? '';
  if (!ctx.authz.unrestricted && (await contextOwner(ctx.db, id)) !== ctx.viewerId) {
    return fail('not_found', 'context not found');
  }
  const projection = await buildContextProjection(ctx.db, id);
  if (!projection) return fail('not_found', 'context not found');
  return ok({ ok: true, profile: projection });
}

/* G4A-1：画像碎片装配（五类，只读现算）。 */
async function hProfileFragments(ctx: RouteCtx): Promise<RouteResult> {
  /* C1：碎片是全库装配出来的，必须按调用者可见性收窄（此前无 viewer）。 */
  return ok({ ok: true, ...(await buildProfileFragments(ctx.db, {
    visibleItemIds: await ctx.authz.visibleItemIds(),
    itemPredicate: ctx.authz.visibleItemPredicate(),
  })) });
}

/* OVERVIEW_REDESIGN OV-BE：Overview 只读聚合。 */
async function hOverviewStats(ctx: RouteCtx): Promise<RouteResult> {
  return ok({ ok: true, ...(await overviewStats(ctx.db, { itemPredicate: ctx.authz.visibleItemPredicate() })) });
}

async function hOverviewFeed(ctx: RouteCtx): Promise<RouteResult> {
  const limitRaw = Number(ctx.url.searchParams.get('limit') ?? '12');
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 50) : 12;
  return ok({ ok: true, feed: await overviewFeed(ctx.db, limit, { itemPredicate: ctx.authz.visibleItemPredicate() }) });
}

/* G8：onboarding 接线——画像是否已初始化（锚点存在）。 */
async function hProfileStatus(ctx: RouteCtx): Promise<RouteResult> {
  const { db, viewerId } = ctx;
  const user = await getUser(db, viewerId);
  /* C1：只看自己的锚点（此前 listItems 全表扫，别人的画像会让自己显示「已初始化」）。 */
  const initialized = await hasOwnedItemWithSourceLabel(db, 'user_profile', viewerId);
  const companion = await getCompanionName(db, viewerId);
  return ok({ ok: true, initialized, companion: companion ?? 'Tau', user_name: user?.name ?? '' });
}

/* G8 屏 3：伴灵名（Tau 默认，用户可改）。 */
async function hCompanionGet(ctx: RouteCtx): Promise<RouteResult> {
  const name = await getCompanionName(ctx.db, ctx.viewerId);
  return ok({ ok: true, companion: name ?? 'Tau' });
}

async function hCompanionSet(ctx: RouteCtx): Promise<RouteResult> {
  const name = (ctx.body as { name?: unknown })?.name;
  if (typeof name !== 'string' || !name.trim() || name.length > 20) {
    return fail('contract', 'name required (1..20 chars)');
  }
  await setCompanionName(ctx.db, ctx.viewerId, name.trim());
  return ok({ ok: true, companion: name.trim() });
}

/* U4：Fish Audio TTS（key 缺省=如实上报未配置）。 */
async function hTtsStatus(ctx: RouteCtx): Promise<RouteResult> {
  return ok({ ok: true, configured: fishConfigured(ctx.config), model: ctx.config.fishModel });
}

async function hTtsSpeak(ctx: RouteCtx): Promise<void> {
  const text = (ctx.body as { text?: unknown })?.text;
  if (typeof text !== 'string' || !text.trim() || text.length > 500) {
  throw new ApiFailure('contract', 'text required (1..500)');
    return;
  }
  try {
    const audio = await ttsSpeak(ctx.config, text.trim());
    ctx.res.statusCode = 200;
    ctx.res.setHeader('content-type', 'audio/mpeg');
    ctx.res.end(Buffer.from(audio));
  } catch (e) {
  throw new ApiFailure('internal', e instanceof Error ? e.message : 'TTS failed');
  }
}

/* PLAN-11 · 云端连接器（M1 手动导入 + M3 多 provider）。
   provider 从路径取（google | dropbox），行为全在 FileConnector 里，这里只做 HTTP 编排。 */
const connectorVerifierByState = new Map<string, { verifier: string; provider: string; at: number }>();

function connectorRedirectUri(ctx: RouteCtx, provider: string): string {
  const host = (ctx.req.headers.host as string) ?? '127.0.0.1:8793';
  return `http://${host}/api/auth/${provider}/callback`;
}

/** 未配置/未知 provider 都在这里挡掉，各 handler 不再重复判断。 */
function requireConnector(ctx: RouteCtx): { provider: string; connector: NonNullable<ReturnType<typeof connectorFor>> } {
  const provider = ctx.params[0] ?? '';
  const connector = connectorFor(provider);
  if (!connector) throw new ApiFailure('not_found', `不支持的连接器：${provider}`);
  if (!connector.configured(ctx.config)) {
    const env = provider === 'google' ? 'GSC_GOOGLE_CLIENT_ID/SECRET' : 'GSC_DROPBOX_APP_KEY/SECRET';
    throw new ApiFailure('contract', `${provider} 未配置（${env} 缺失）`);
  }
  return { provider, connector };
}

async function hConnectorStatus(ctx: RouteCtx): Promise<RouteResult> {
  const provider = ctx.params[0] ?? '';
  const connector = connectorFor(provider);
  return ok({
    ok: true,
    supported: Boolean(connector),
    configured: connector ? connector.configured(ctx.config) : false,
    connected: connector ? await hasOauthToken(ctx.db, ctx.viewerId, provider) : false,
  });
}

async function hConnectorStart(ctx: RouteCtx): Promise<void> {
  let provider = '';
  let connector: ReturnType<typeof connectorFor>;
  try {
    const resolved = requireConnector(ctx);
    provider = resolved.provider;
    connector = resolved.connector;
  } catch {
    /* 302 型端点的错误也要能看懂：跳回设置页带错误码，而不是吐 JSON。 */
    ctx.res.statusCode = 302;
    ctx.res.setHeader('location', `/onboarding?${provider || 'connector'}=unconfigured`);
    ctx.res.end();
    return;
  }
  const state = randomUUID();
  const verifier = newPkceVerifier();
  connectorVerifierByState.set(state, { verifier, provider, at: Date.now() });
  for (const [k, v] of connectorVerifierByState) if (Date.now() - v.at > 600_000) connectorVerifierByState.delete(k);
  ctx.res.statusCode = 302;
  ctx.res.setHeader('location', connector!.authorizeUrl(ctx.config, connectorRedirectUri(ctx, provider), verifier, state));
  ctx.res.end();
}

async function hConnectorCallback(ctx: RouteCtx): Promise<void> {
  const provider = ctx.params[0] ?? '';
  const uuid = new URL(ctx.req.url ?? '/', 'http://connector');
  const code = uuid.searchParams.get('code');
  const state = uuid.searchParams.get('state') ?? '';
  const entry = connectorVerifierByState.get(state);
  ctx.res.statusCode = 302;
  if (!code || !entry || entry.provider !== provider) {
    ctx.res.setHeader('location', `/onboarding?${provider}=error`);
    ctx.res.end();
    return;
  }
  try {
    const connector = connectorFor(provider);
    if (!connector) throw new Error('unsupported');
    const token = await connector.exchangeCode(ctx.config, code, entry.verifier, connectorRedirectUri(ctx, provider));
    await saveOauthToken(ctx.db, ctx.viewerId, provider, token.access_token, token.refresh_token, token.scope);
    connectorVerifierByState.delete(state);
    ctx.res.setHeader('location', `/onboarding?${provider}=ok`);
  } catch {
    ctx.res.setHeader('location', `/onboarding?${provider}=error`);
  }
  ctx.res.end();
}

/** 取一个能用的 access token。云盘 token 一小时过期，每次刷新最省心（refresh 不耗配额）。 */
async function connectorAccessToken(ctx: RouteCtx, provider: string, connector: NonNullable<ReturnType<typeof connectorFor>>): Promise<string> {
  const row = await getOauthToken(ctx.db, ctx.viewerId, provider);
  if (!row) throw new ApiFailure('unauthorized', `还没连接 ${provider}`);
  if (!row.refresh_token) return row.access_token;
  try {
    const t = await connector.refreshToken(ctx.config, row.refresh_token);
    await saveOauthToken(ctx.db, ctx.viewerId, provider, t.access_token, row.refresh_token, t.scope ?? row.scope ?? undefined);
    return t.access_token;
  } catch {
    return row.access_token;
  }
}

async function hConnectorFiles(ctx: RouteCtx): Promise<RouteResult> {
  const { provider, connector } = requireConnector(ctx);
  const token = await connectorAccessToken(ctx, provider, connector);
  const result = await connector.list(ctx.config, token, {
    ...(ctx.url.searchParams.get('q') ? { q: ctx.url.searchParams.get('q') as string } : {}),
    ...(ctx.url.searchParams.get('folder') ? { folder: ctx.url.searchParams.get('folder') as string } : {}),
    ...(ctx.url.searchParams.get('pageToken') ? { pageToken: ctx.url.searchParams.get('pageToken') as string } : {}),
  });
  return ok({ ok: true, provider, ...result });
}

/** 导入用户勾选的文件：下载字节 → 与本地拖拽完全同一条入库路径（PLAN-10）。 */
async function hConnectorImport(ctx: RouteCtx): Promise<RouteResult> {
  const { provider, connector } = requireConnector(ctx);
  const body = (ctx.body ?? {}) as { files?: unknown; clusterId?: unknown };
  const picked = Array.isArray(body.files) ? body.files : [];
  const wanted = picked
    .map((row) => row as { id?: unknown; name?: unknown; mime?: unknown; mimeType?: unknown; path?: unknown; version?: unknown })
    .filter((r) => typeof r.id === 'string' && typeof r.name === 'string')
    .map((r) => ({
      id: r.id as string,
      name: r.name as string,
      mime: typeof r.mime === 'string' ? r.mime : (typeof r.mimeType === 'string' ? r.mimeType : ''),
      version: typeof r.version === 'string' ? r.version : '',
      ...(typeof r.path === 'string' ? { path: r.path } : {}),
    }));
  if (wanted.length === 0) return fail('contract', '没有选中任何文件');
  if (wanted.length > 20) return fail('contract', '一次最多导入 20 个文件');

  const clusterId = typeof body.clusterId === 'string' ? body.clusterId : undefined;
  if (clusterId) {
    const role = await ctx.authz.clusterRole(clusterId);
    if (!role) return fail('not_found', 'Cluster not found');
    if (role === 'view') return fail('forbidden', 'View-only share cannot add materials');
  }

  const token = await connectorAccessToken(ctx, provider, connector);
  const downloaded: { field: string; filename: string; mime: string; bytes: Buffer }[] = [];
  const rejected: { filename: string; reason: string; detail?: string }[] = [];
  for (const f of wanted) {
    try {
      const got = await connector.download(ctx.config, token, f);
      downloaded.push({ field: 'files', filename: got.name, mime: got.mime || f.mime, bytes: got.bytes });
    } catch (e) {
      rejected.push({ filename: f.name, reason: 'download_failed', detail: e instanceof Error ? e.message.slice(0, 120) : 'unknown' });
    }
  }
  if (downloaded.length === 0) return ok({ ok: true, items: [], rejected }, 201);

  const result = await ingestFileBatch(ctx.db, ctx.config, downloaded, { clusterId, ownerId: ctx.viewerId });
  return ok({ ok: true, provider, items: result.items, rejected: [...rejected, ...result.rejected] }, 201);
}

/* U4：X OAuth 2.0（PKCE）——未配置如实上报；verifier 进程级暂存。 */
const X_PROVIDER = 'x';
const xVerifierByState = new Map<string, { verifier: string; at: number }>();

function redirectUriOf(ctx: RouteCtx): string {
  const host = (ctx.req.headers.host as string) ?? '127.0.0.1';
  return `http://${host}/api/auth/x/callback`;
}

async function hXStatus(ctx: RouteCtx): Promise<RouteResult> {
  return ok({
    ok: true,
    configured: xConfigured(ctx.config),
    connected: await hasOauthToken(ctx.db, ctx.viewerId, X_PROVIDER),
  });
}

async function hXStart(ctx: RouteCtx): Promise<void> {
  if (!xConfigured(ctx.config)) {
  throw new ApiFailure('contract', 'X OAuth 未配置（GSC_X_CLIENT_ID/SECRET 缺失）');
    return;
  }
  const state = randomUUID();
  const verifier = newVerifier();
  xVerifierByState.set(state, { verifier, at: Date.now() });
  for (const [k, v] of xVerifierByState) if (Date.now() - v.at > 600_000) xVerifierByState.delete(k);
  ctx.res.statusCode = 302;
  ctx.res.setHeader('location', authorizeUrl(ctx.config, redirectUriOf(ctx), verifier, state));
  ctx.res.end();
}

async function hXCallback(ctx: RouteCtx): Promise<void> {
  const url = new URL(ctx.req.url ?? '/', 'http://x');
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state') ?? '';
  const entry = xVerifierByState.get(state);
  ctx.res.statusCode = 302;
  if (!code || !entry) {
    ctx.res.setHeader('location', '/onboarding?x=error');
    ctx.res.end();
    return;
  }
  try {
    const token = await exchangeCode(ctx.config, code, entry.verifier, redirectUriOf(ctx));
    await saveOauthToken(ctx.db, ctx.viewerId, X_PROVIDER, token.access_token, token.refresh_token, token.scope);
    ctx.res.setHeader('location', '/onboarding?x=ok');
  } catch {
    ctx.res.setHeader('location', '/onboarding?x=error');
  } finally {
    xVerifierByState.delete(state);
    ctx.res.end();
  }
}

/* USER_PROFILE_INIT_PLAN U1：初始画像构建（屏 2 后端）。 */
/* USER_PROFILE_INIT_PLAN U1：初始画像构建（屏 2 后端）。 */
async function hProfileInit(ctx: RouteCtx): Promise<RouteResult> {
  const { db, config, viewerId, body } = ctx;
  const sourceItemIds = (body as { source_item_ids?: unknown })?.source_item_ids;
  if (sourceItemIds !== undefined && !Array.isArray(sourceItemIds)) {
    return fail('contract', 'source_item_ids must be a string array');
  }
  const user = await getUser(db, viewerId);
  const userName = user?.name ?? '用户';
  try {
    const report = await buildInitialProfile(db, config, {
      userId: viewerId,
      userName,
      sourceItemIds: Array.isArray(sourceItemIds) ? sourceItemIds.map(String).slice(0, 50) : undefined,
    });
    return ok({ ok: true, ...report }, 201);
  } catch (e) {
    return internalFail('profile_init', e);
  }
}

async function hProfileGet(ctx: RouteCtx): Promise<RouteResult> {
  // Read-only User Profile output for external agents (D-066): confirmed values only.
  const { db, viewerId } = ctx;
  const values = await listTagValues(db, {
    definitionId: PROFILE_DEFINITION_ID,
    ownerId: viewerId,
  });
  return ok({
    ok: true,
    profile: values
      .filter((v) => v.confirmed)
      .map((v) => ({ value: v.value, scope: v.scope })),
  });
}


async function hUsersList(ctx: RouteCtx): Promise<RouteResult> {
  /* A-2：全库用户枚举只给运维面；其他身份只看到自己。 */
  const denied = await requireOps(ctx);
  if (denied) {
    const self = await getUser(ctx.db, ctx.viewerId);
    return ok({ ok: true, users: self ? [self] : [] });
  }
  return ok({ ok: true, users: await listUsers(ctx.db) });
}

async function hUsersCreate(ctx: RouteCtx): Promise<RouteResult> {
  const { db, config, body } = ctx;
  const name = (body as Record<string, unknown>)?.name;
  if (typeof name !== 'string' || !name.trim()) return fail('contract', 'Invalid user name');
  const user = await createUser(db, name.trim());
  /* T103: first created user binds as the local account */
  if (!readLocalUserId(dirname(config.pgliteDir))) {
    writeLocalUserId(dirname(config.pgliteDir), user.id);
  }
  return ok({ ok: true, user }, 201);
}


async function hUserDelete(ctx: RouteCtx): Promise<RouteResult> {
  const { db, config, params } = ctx;
  /* A-1：删用户是运维操作，且不能删自己（会把自己的运维面一起删掉）。 */
  const denied = await requireOps(ctx);
  if (denied) return denied;
  if (params[0] === ctx.viewerId) return fail('forbidden', 'Cannot delete your own account');
  const removed = await deleteUser(db, params[0]);
  if (!removed) return fail('not_found', 'User not found');
  if (readLocalUserId(dirname(config.pgliteDir)) === params[0]) {
    clearLocalUserId(dirname(config.pgliteDir));
  }
  return ok({ ok: true, deleted: true });
}


async function hTokensList(ctx: RouteCtx): Promise<RouteResult> {
  /* A-2：只列自己的 token；运维面才列全部。 */
  const dir = dirname(ctx.config.pgliteDir);
  const all = listTokens(dir);
  const denied = await requireOps(ctx);
  if (denied) return ok({ ok: true, tokens: all.filter((t) => t.userId === ctx.viewerId) });
  return ok({ ok: true, tokens: all });
}

async function hTokensCreate(ctx: RouteCtx): Promise<RouteResult> {
  const dir = dirname(ctx.config.pgliteDir);
  const raw = (ctx.body ?? {}) as Record<string, unknown>;
  const name = raw.name;
  const scope: 'read' | 'rw' = raw.scope === 'read' ? 'read' : 'rw';
  if (typeof name !== 'string' || !name.trim()) return fail('contract', 'name is required');
  const created = createApiToken(dir, name.trim(), scope, ctx.viewerId);
  return ok({ ok: true, id: created.id, token: created.token, name: name.trim(), scope }, 201);
}

async function hTokenDelete(ctx: RouteCtx): Promise<RouteResult> {
  /* C1：只能撤销自己名下的 token（此前任何 rw token 可以撤销别人的）。 */
  const dir = dirname(ctx.config.pgliteDir);
  const target = listTokens(dir).find((t) => t.id === ctx.params[0]);
  if (!target || (!ctx.authz.unrestricted && target.userId !== ctx.viewerId)) {
    return fail('not_found', 'Token not found');
  }
  const revoked = revokeApiToken(dir, ctx.params[0]);
  if (!revoked) return fail('not_found', 'Token not found');
  return ok({ ok: true, deleted: true });
}

async function hOpenApi(): Promise<RouteResult> {
  return ok(buildOpenApi());
}

/* FORAGENTS_PLAN F1：agent 自举教程（text/markdown；agent fetch 一等公民）。 */
async function hForAgentsMd(ctx: RouteCtx): Promise<void> {
  const res = ctx.res;
  res.statusCode = 200;
  res.setHeader('content-type', 'text/markdown; charset=utf-8');
  res.end(AGENTS_TUTORIAL_MD);
}

async function hDocs(ctx: RouteCtx): Promise<RouteResult> {
  const res = ctx.res;
  res.statusCode = 200;
  res.setHeader('content-type', 'text/html; charset=utf-8');
  res.end(`<!doctype html><meta charset="utf-8"><title>GSC API</title>
<style>body{font:14px/1.6 ui-sans-serif,system-ui,sans-serif;margin:0;padding:32px;color:#171717}h1{font-size:20px}h2{font-size:14px;letter-spacing:.08em;text-transform:uppercase;color:#6B7280;margin:28px 0 8px}.ep{display:flex;gap:10px;align-items:baseline;padding:5px 0;border-bottom:1px solid #E8E8EC}.m{font:600 11px ui-monospace,monospace;width:56px;text-transform:uppercase}.p{font:12px ui-monospace,monospace}.s{color:#6B7280;font-size:12px}code{background:#F1F1F3;padding:1px 5px;border-radius:6px}</style>
<h1>GSC API · OpenAPI 3.1</h1>
<p class="s">Spec: <a href="/api/openapi.json">/api/openapi.json</a> · Auth: <code>Authorization: Bearer &lt;token&gt;</code>（令牌在 设置→连接 里创建）</p>
<div id="root"></div>
<script>
fetch('/api/openapi.json').then(r => r.json()).then(spec => {
  const byTag = {};
  for (const [p, ops] of Object.entries(spec.paths)) {
    for (const [m, op] of Object.entries(ops)) {
      const tag = (op.tags && op.tags[0]) || 'General';
      (byTag[tag] = byTag[tag] || []).push({ m, p, s: op.summary || '' });
    }
  }
  const root = document.getElementById('root');
  for (const [tag, eps] of Object.entries(byTag)) {
    const h = document.createElement('h2'); h.textContent = tag; root.appendChild(h);
    for (const ep of eps) {
      const row = document.createElement('div'); row.className = 'ep';
      row.innerHTML = '<span class="m">' + ep.m + '</span><span class="p">' + ep.p + '</span><span class="s">' + ep.s + '</span>';
      root.appendChild(row);
    }
  }
});
</script>`);
  return; // raw response already sent
}

/* ------------------------------------------------------------------ *
 * Route table (B1): the single source of route truth. KNOWN_ROUTES and
 * the 405/Allow gate derive from it; every declared method has a handler.
 * ------------------------------------------------------------------ */

export const ROUTES: RouteSpec[] = [
  { pattern: /^\/api\/trash$/, ops: [{ method: 'GET', handler: hTrashGet, access: { kind: 'session' } }] },
  { pattern: /^\/api\/items\/([^/]+)\/restore$/, ops: [{ method: 'POST', handler: hItemRestore, access: { kind: 'owner', from: 'param0', action: 'write' }, idem: true }] },
  { pattern: /^\/api\/items\/([^/]+)\/purge$/, ops: [{ method: 'POST', handler: hItemPurge, access: { kind: 'owner', from: 'param0', action: 'destroy' }, idem: true }] },
  { pattern: /^\/api\/search$/, ops: [{ method: 'GET', handler: hSearchGet, access: { kind: 'session' } }] },
  { pattern: /^\/api\/billing\/plans$/, ops: [{ method: 'GET', handler: hBillingPlans, access: { kind: 'session' } }] },
  { pattern: /^\/api\/memory\/recap$/, ops: [{ method: 'GET', handler: hMemoryRecap, access: { kind: 'session' } }] },
  { pattern: /^\/api\/billing\/entitlement$/, ops: [{ method: 'GET', handler: hBillingEntitlement, access: { kind: 'session' } }] },
  { pattern: /^\/api\/billing\/balance$/, ops: [{ method: 'GET', handler: hBillingBalance, access: { kind: 'session' } }] },
  { pattern: /^\/api\/billing\/usage$/, ops: [{ method: 'GET', handler: hBillingUsage, access: { kind: 'session' } }] },
  { pattern: /^\/api\/billing\/checkout$/, ops: [{ method: 'POST', handler: hBillingCheckout, access: { kind: 'session' }, body: true, idem: true }] },
  { pattern: /^\/api\/billing\/capture$/, ops: [{ method: 'POST', handler: hBillingCapture, access: { kind: 'session' }, body: true, idem: true }] },
  /* PayPal 服务器到服务器回调：没有 GSC 登录态，`session` 会把真回调挡在验签之前。
       安全性由 handler 内的 provider.verifyWebhook（PayPal 签名 + webhook_id）保证。
       两条路径：canonical 与部署时配置的别名，指向同一 handler。 */
  { pattern: /^\/api\/billing\/paypal\/webhook$/, ops: [{ method: 'POST', handler: hBillingWebhook, access: { kind: 'public' } }] },
  { pattern: /^\/api\/webhooks\/paypal$/, ops: [{ method: 'POST', handler: hBillingWebhook, access: { kind: 'public' } }] },
  { pattern: /^\/api\/meta\/mcp$/, ops: [{ method: 'GET', handler: hMetaMcpGet, access: { kind: 'session' } }] },
  { pattern: /^\/api\/items\/([^/]+)\/outline$/, ops: [{ method: 'GET', handler: hOutlineGet, access: { kind: 'owner', from: 'param0', action: 'read' } }] },
  { pattern: /^\/api\/items\/([^/]+)\/outline\/ensure-titles$/, ops: [{ method: 'POST', handler: hOutlineEnsureTitles, access: { kind: 'owner', from: 'param0', action: 'write' }, body: true, idem: true }] },
  {
    pattern: /^\/api\/items$/,
    ops: [
      { method: 'GET', handler: hItemsList, access: { kind: 'session' } },
      { method: 'POST', handler: hItemsCreate, access: { kind: 'session' }, validate: validateCreateItemBody, validateMessage: 'Invalid create item body', idem: true },
    ],
  },
  {
    pattern: /^\/api\/items\/([^/]+)$/,
    ops: [
      { method: 'GET', handler: hItemGet, access: { kind: 'owner', from: 'param0', action: 'read' } },
      { method: 'PATCH', handler: hItemPatch, access: { kind: 'owner', from: 'param0', action: 'write' }, validate: validateUpdateItemBody, validateMessage: 'Invalid update item body', idem: true },
      { method: 'DELETE', handler: hItemDelete, access: { kind: 'owner', from: 'param0', action: 'destroy' }, idem: true },
    ],
  },
  { pattern: /^\/api\/events$/, ops: [{ method: 'GET', handler: hEventsGet, access: { kind: 'session' } }] },
  { pattern: /^\/api\/spatial-layout$/, ops: [{ method: 'GET', handler: hSpatialGet, access: { kind: 'session' } }, { method: 'PUT', handler: hSpatialPut, access: { kind: 'session' }, body: true, idem: true }] },
  {
    pattern: /^\/api\/schedules$/,
    ops: [
      { method: 'GET', handler: hSchedulesList, access: { kind: 'session' } },
      { method: 'POST', handler: hSchedulesCreate, access: { kind: 'session' }, body: true, validate: validateCreateScheduleBody, validateMessage: 'Invalid schedule body', idem: true },
    ],
  },
  {
    pattern: /^\/api\/schedules\/([^/]+)$/,
    ops: [
      { method: 'PATCH', handler: hSchedulePatch, access: { kind: 'owner', from: 'param0', action: 'write', resource: 'schedule' }, body: true, validate: validateUpdateScheduleBody, validateMessage: 'Invalid schedule patch', idem: true },
      { method: 'DELETE', handler: hScheduleDelete, access: { kind: 'owner', from: 'param0', action: 'destroy', resource: 'schedule' }, idem: true },
    ],
  },
  { pattern: /^\/api\/schedules\/([^/]+)\/run$/, ops: [{ method: 'POST', handler: hScheduleRun, access: { kind: 'owner', from: 'param0', action: 'write', resource: 'schedule' }, idem: true }] },
  {
    pattern: /^\/api\/ingest\/batch$/,
    ops: [{
      method: 'POST',
      handler: hIngestBatch,
      access: { kind: 'session' },
      body: true,
      validate: validateIngestBatchBody,
      validateMessage: 'Invalid ingest batch body',
      idem: true,
    }],
  },
  { pattern: /^\/api\/integrations\/files\/([\w.-]+)$/, ops: [{ method: 'GET', handler: hIntegrationsFiles, access: { kind: 'public' } }] },
  {
    pattern: /^\/api\/conversations$/,
    ops: [
      { method: 'GET', handler: hConversationsList, access: { kind: 'session' } },
      { method: 'POST', handler: hConversationsCreate, access: { kind: 'session' }, body: true, idem: true },
    ],
  },
  {
    pattern: /^\/api\/conversations\/([^/]+)\/messages$/,
    ops: [
      { method: 'GET', handler: hConversationMessagesList, access: { kind: 'session' } },
      { method: 'POST', handler: hConversationMessagesCreate, access: { kind: 'session' }, body: true, idem: true },
    ],
  },
  {
    pattern: /^\/api\/tasks\/([^/]+)$/,
    ops: [
      { method: 'GET', handler: hTaskGet, access: { kind: 'session' } },
      { method: 'PATCH', handler: hTaskPatch, access: { kind: 'session' }, body: true, idem: true },
    ],
  },
  {
    pattern: /^\/api\/tasks\/([^/]+)\/stage-comments$/,
    ops: [{ method: 'GET', handler: hTaskStageComments, access: { kind: 'session' } }],
  },
  {
    pattern: /^\/api\/tasks\/([^/]+)\/stage-diff$/,
    ops: [{ method: 'POST', handler: hTaskStageDiff, access: { kind: 'session' }, body: true, idem: true }],
  },
  {
    pattern: /^\/api\/tasks\/([^/]+)\/advance$/,
    ops: [{ method: 'POST', handler: hTaskAdvance, access: { kind: 'session' }, body: true, idem: true }],
  },
  {
    pattern: /^\/api\/uiflows\/([^/]+)$/,
    ops: [{ method: 'GET', handler: hUiflowGet, access: { kind: 'session' } }],
  },
  {
    pattern: /^\/api\/uiflows\/([^/]+)\/complete$/,
    ops: [{ method: 'POST', handler: hUiflowComplete, access: { kind: 'session' }, body: true, idem: true }],
  },
  {
    pattern: /^\/api\/uiflows\/([^/]+)\/events$/,
    ops: [
      { method: 'GET', handler: hUiflowEventsList, access: { kind: 'session' } },
      { method: 'POST', handler: hUiflowEventsCreate, access: { kind: 'session' }, body: true, idem: true },
    ],
  },
  {
    pattern: /^\/api\/tasks\/([^/]+)\/authorize$/,
    ops: [{ method: 'POST', handler: hTaskAuthorize, access: { kind: 'session' }, body: true, idem: true }],
  },
  {
    pattern: /^\/api\/tasks\/([^/]+)\/rollback$/,
    ops: [{ method: 'POST', handler: hTaskRollback, access: { kind: 'session' }, body: true, idem: true }],
  },
  {
    pattern: /^\/api\/conversations\/([^/]+)\/settings$/,
    ops: [
      { method: 'GET', handler: hConversationSettingsGet, access: { kind: 'session' } },
      { method: 'PATCH', handler: hConversationSettingsPatch, access: { kind: 'session' }, body: true, idem: true },
    ],
  },
  { pattern: /^\/api\/integrations\/status$/, ops: [{ method: 'GET', handler: hIntegrationsStatus, access: { kind: 'session' } }] },
  {
    pattern: /^\/api\/integrations\/test$/,
    ops: [{ method: 'POST', handler: hIntegrationsTest, access: { kind: 'session' }, body: true, idem: true }],
  },
  {
    pattern: /^\/api\/relations$/,
    ops: [
      { method: 'GET', handler: hRelationsGet, access: { kind: 'session' } },
      { method: 'POST', handler: hRelationsCreate, access: { kind: 'session' }, bodyRefs: [{ field: 'from_id', as: { type: 'item', action: 'write' } }, { field: 'to_id', as: { type: 'item', action: 'read' } }], validate: validateCreateRelationBody, validateMessage: 'Invalid create relation body', idem: true },
    ],
  },
  {
    /* G10 M2：撤销「这条材料回答这个问题」 */
    pattern: /^\/api\/relations\/([^/]+)$/,
    ops: [
      { method: 'DELETE', handler: hRelationDelete, access: { kind: 'session' }, idem: true },
    ],
  },
  {
    pattern: /^\/api\/contexts$/,
    ops: [
      { method: 'GET', handler: hContextsList, access: { kind: 'session' } },
      { method: 'POST', handler: hContextsCreate, access: { kind: 'session' }, validate: validateCreateContextBody, validateMessage: 'Invalid create context body', idem: true },
    ],
  },
  {
    pattern: /^\/api\/contexts\/([^/]+)$/,
    ops: [
      { method: 'GET', handler: hContextGet, access: { kind: 'session' } },
      { method: 'PATCH', handler: hContextPatch, access: { kind: 'session' }, validate: validateUpdateContextBody, validateMessage: 'Invalid update context body', idem: true },
      { method: 'DELETE', handler: hContextDelete, access: { kind: 'session' }, idem: true },
    ],
  },
  { pattern: /^\/api\/clusters\/([^/]+)\/conflicts$/, ops: [{ method: 'POST', handler: hClusterConflicts, access: { kind: 'scopeRole', from: 'param0', minRole: 'edit' }, idem: true }] },
  { pattern: /^\/api\/contexts\/([^/]+)\/profile$/, ops: [{ method: 'GET', handler: hContextProfile, access: { kind: 'session' } }] },
  {
    pattern: /^\/api\/contexts\/([^/]+)\/members$/,
    ops: [
      { method: 'POST', handler: hContextMemberAdd, access: { kind: 'session' }, validate: validateAddContextMemberBody, validateMessage: 'Invalid member body', idem: true },
      { method: 'DELETE', handler: hContextMemberRemove, access: { kind: 'session' }, validate: validateAddContextMemberBody, validateMessage: 'Invalid member body', idem: true },
    ],
  },
  {
    pattern: /^\/api\/clusters$/,
    ops: [
      { method: 'GET', handler: hClustersList, access: { kind: 'session' } },
      { method: 'POST', handler: hClustersCreate, access: { kind: 'session' }, validate: validateCreateClusterBody, validateMessage: 'Invalid create cluster body', idem: true },
    ],
  },
  {
    pattern: /^\/api\/clusters\/([^/]+)$/,
    ops: [
      { method: 'GET', handler: hClusterGet, access: { kind: 'scopeRole', from: 'param0', minRole: 'view' } },
      { method: 'PATCH', handler: hClusterPatch, access: { kind: 'scopeRole', from: 'param0', minRole: 'edit' }, validate: validateUpdateClusterBody, validateMessage: 'Invalid update cluster body', idem: true },
      { method: 'DELETE', handler: hClusterDelete, access: { kind: 'scopeRole', from: 'param0', minRole: 'manage' }, idem: true },
    ],
  },
  {
    pattern: /^\/api\/clusters\/([^/]+)\/members$/,
    ops: [
      { method: 'POST', handler: hClusterMemberAdd, access: { kind: 'scopeRole', from: 'param0', minRole: 'edit' }, bodyRefs: [{ field: 'item_id', as: { type: 'item', action: 'write' } }], validate: validateAddClusterMemberBody, validateMessage: 'Invalid member body', idem: true },
      { method: 'DELETE', handler: hClusterMemberRemove, access: { kind: 'scopeRole', from: 'param0', minRole: 'manage' }, validate: validateAddClusterMemberBody, validateMessage: 'Invalid member body', idem: true },
    ],
  },
  {
    /* G10 M3：起草项目定义（brief 提案） */
    pattern: /^\/api\/clusters\/([^/]+)\/brief$/,
    ops: [
      { method: 'POST', handler: hClusterBriefCreate, access: { kind: 'scopeRole', from: 'param0', minRole: 'edit' }, idem: true },
    ],
  },
  { pattern: /^\/api\/clusters\/([^/]+)\/export$/, ops: [{ method: 'GET', handler: hClusterExport, access: { kind: 'scopeRole', from: 'param0', minRole: 'view' } }] },
  { pattern: /^\/api\/clusters\/([^/]+)\/entities$/, ops: [{ method: 'POST', handler: hClusterEntities, access: { kind: 'scopeRole', from: 'param0', minRole: 'edit' }, idem: true }] },
  {
    pattern: /^\/api\/clusters\/([^/]+)\/shares$/,
    ops: [
      { method: 'GET', handler: hClusterSharesList, access: { kind: 'scopeRole', from: 'param0', minRole: 'manage' } },
      { method: 'POST', handler: hClusterShareCreate, access: { kind: 'scopeRole', from: 'param0', minRole: 'manage' }, body: true, idem: true },
    ],
  },
  { pattern: /^\/api\/clusters\/([^/]+)\/shares\/([^/]+)$/, ops: [{ method: 'DELETE', handler: hClusterShareRevoke, access: { kind: 'scopeRole', from: 'param0', minRole: 'manage' }, idem: true }] },
  { pattern: /^\/api\/clusters\/([^/]+)\/invite$/, ops: [{ method: 'POST', handler: hClusterInviteCreate, access: { kind: 'scopeRole', from: 'param0', minRole: 'manage' }, body: true, idem: true }] },
  { pattern: /^\/api\/invites\/redeem$/, ops: [{ method: 'POST', handler: hClusterInviteRedeem, access: { kind: 'session' }, body: true, idem: true }] },
  {
    pattern: /^\/api\/proposals$/,
    ops: [
      { method: 'GET', handler: hProposalsList, access: { kind: 'session' } },
      { method: 'POST', handler: hProposalsCreate, access: { kind: 'session' }, bodyRefs: [{ field: 'target_id', as: { type: 'item', action: 'read' } }], validate: validateCreateProposalBody, validateMessage: 'Invalid create proposal body', idem: true },
    ],
  },
  { pattern: /^\/api\/proposals\/batch-reject$/, ops: [{ method: 'POST', handler: hProposalsBatchReject, access: { kind: 'session' }, body: true, idem: true }] },
  { pattern: /^\/api\/proposals\/([^/]+)\/resolve$/, ops: [{ method: 'POST', handler: hProposalResolve, access: { kind: 'session' }, validate: validateResolveProposalBody, validateMessage: 'Invalid resolve proposal body', idem: true }] },
  {
    pattern: /^\/api\/sources$/,
    ops: [
      { method: 'GET', handler: hSourcesList, access: { kind: 'session' } },
      { method: 'POST', handler: hSourcesCreate, access: { kind: 'session' }, validate: validateCreateSourceBody, validateMessage: 'Invalid create source body', idem: true },
    ],
  },
  {
    pattern: /^\/api\/sources\/([^/]+)$/,
    ops: [
      { method: 'PATCH', handler: hSourcePatch, access: { kind: 'session' }, validate: validateUpdateSourceBody, validateMessage: 'Invalid update source body', idem: true },
      { method: 'DELETE', handler: hSourceDelete, access: { kind: 'session' }, idem: true },
    ],
  },
  /* D-128：上传资料 + 读取原文件（不经 JSON body 中间件） */
  { pattern: /^\/api\/ingest\/file$/, ops: [{ method: 'POST', handler: hIngestFile, access: { kind: 'session' } }] },
  /* PLAN-11：云端连接器（google | dropbox）。加第三家只改 CONNECTORS 表。 */
  { pattern: /^\/api\/auth\/([a-z]+)\/status$/, ops: [{ method: 'GET', handler: hConnectorStatus, access: { kind: 'session' } }] },
  { pattern: /^\/api\/auth\/([a-z]+)\/start$/, ops: [{ method: 'GET', handler: hConnectorStart, access: { kind: 'session' } }] },
  { pattern: /^\/api\/auth\/([a-z]+)\/callback$/, ops: [{ method: 'GET', handler: hConnectorCallback, access: { kind: 'public' } }] },
  { pattern: /^\/api\/connectors\/([a-z]+)\/files$/, ops: [{ method: 'GET', handler: hConnectorFiles, access: { kind: 'session' } }] },
  { pattern: /^\/api\/connectors\/([a-z]+)\/import$/, ops: [{ method: 'POST', handler: hConnectorImport, access: { kind: 'session' }, body: true, idem: true }] },
  { pattern: /^\/api\/items\/([^/]+)\/file$/, ops: [{ method: 'GET', handler: hItemFile, access: { kind: 'owner', from: 'param0', action: 'read' } }] },
  { pattern: /^\/api\/items\/([^/]+)\/discard-original$/, ops: [{ method: 'POST', handler: hItemDiscardOriginal, access: { kind: 'owner', from: 'param0', action: 'write' }, idem: true }] },
  { pattern: /^\/api\/sources\/([^/]+)\/sync$/, ops: [{ method: 'POST', handler: hSourceSync, access: { kind: 'session' } }] },
  { pattern: /^\/api\/ingest\/url$/, ops: [{ method: 'POST', handler: hIngestUrl, access: { kind: 'session' }, body: true, idem: true }] },
  { pattern: /^\/api\/agent\/propose$/, ops: [{ method: 'POST', handler: hAgentPropose, access: { kind: 'session' }, body: true, idem: true }] },
  { pattern: /^\/api\/agent\/detect$/, ops: [{ method: 'POST', handler: hAgentDetect, access: { kind: 'session' }, idem: true }] },
  {
    pattern: /^\/api\/users$/,
    ops: [
      { method: 'GET', handler: hUsersList, access: { kind: 'ops' } },
      { method: 'POST', handler: hUsersCreate, access: { kind: 'ops' }, body: true, idem: true },
    ],
  },
  { pattern: /^\/api\/users\/([^/]+)$/, ops: [{ method: 'DELETE', handler: hUserDelete, access: { kind: 'ops' }, idem: true }] },
  {
    pattern: /^\/api\/tags\/definitions$/,
    ops: [
      { method: 'GET', handler: hTagDefsList, access: { kind: 'session' } },
      { method: 'POST', handler: hTagDefsCreate, access: { kind: 'session' }, validate: validateCreateTagDefinitionBody, validateMessage: 'Invalid tag definition body', idem: true },
    ],
  },
  { pattern: /^\/api\/meta\/groups$/, ops: [{ method: 'GET', handler: hMetaGroupsList, access: { kind: 'session' } }] },
  {
    pattern: /^\/api\/items\/([^/]+)\/meta-params$/,
    ops: [{ method: 'PUT', handler: hItemMetaParamsPut, access: { kind: 'owner', from: 'param0', action: 'write' }, body: true, idem: true }],
  },
  {
    pattern: /^\/api\/tags\/values$/,
    ops: [
      { method: 'GET', handler: hTagValuesList, access: { kind: 'session' } },
      { method: 'POST', handler: hTagValuesCreate, access: { kind: 'session' }, bodyRefs: [{ field: 'item_id', as: { type: 'item', action: 'write' } }], validate: validateCreateTagValueBody, validateMessage: 'Invalid tag value body', idem: true },
    ],
  },
  {
    pattern: /^\/api\/tags\/values\/([^/]+)$/,
    ops: [
      { method: 'PATCH', handler: hTagValuePatch, access: { kind: 'session' }, body: true, idem: true },
      { method: 'DELETE', handler: hTagValueDelete, access: { kind: 'session' }, idem: true },
    ],
  },
  { pattern: /^\/api\/profile$/, ops: [{ method: 'GET', handler: hProfileGet, access: { kind: 'session' } }] },
  { pattern: /^\/api\/profile\/init$/, ops: [{ method: 'POST', handler: hProfileInit, access: { kind: 'session' }, body: true, idem: true }] },
  { pattern: /^\/api\/profile\/status$/, ops: [{ method: 'GET', handler: hProfileStatus, access: { kind: 'session' } }] },
  { pattern: /^\/api\/overview\/stats$/, ops: [{ method: 'GET', handler: hOverviewStats, access: { kind: 'session' } }] },
  { pattern: /^\/api\/clusters\/([^/]+)\/profile$/, ops: [{ method: 'GET', handler: hClusterProfile, access: { kind: 'scopeRole', from: 'param0', minRole: 'view' } }] },
  { pattern: /^\/api\/profile\/fragments$/, ops: [{ method: 'GET', handler: hProfileFragments, access: { kind: 'session' } }] },
  { pattern: /^\/api\/overview\/feed$/, ops: [{ method: 'GET', handler: hOverviewFeed, access: { kind: 'session' } }] },
  { pattern: /^\/api\/profile\/companion$/, ops: [
    { method: 'GET', handler: hCompanionGet, access: { kind: 'session' } },
    { method: 'POST', handler: hCompanionSet, access: { kind: 'session' }, body: true, idem: true },
  ] },
  { pattern: /^\/api\/tts\/status$/, ops: [{ method: 'GET', handler: hTtsStatus, access: { kind: 'public' } }] },
  { pattern: /^\/api\/tts$/, ops: [{ method: 'POST', handler: hTtsSpeak, access: { kind: 'session' }, body: true }] },
  { pattern: /^\/api\/auth\/x\/status$/, ops: [{ method: 'GET', handler: hXStatus, access: { kind: 'session' } }] },
  { pattern: /^\/api\/auth\/x\/start$/, ops: [{ method: 'GET', handler: hXStart, access: { kind: 'session' } }] },
  { pattern: /^\/api\/auth\/x\/callback$/, ops: [{ method: 'GET', handler: hXCallback, access: { kind: 'public' } }] },
  {
    pattern: /^\/api\/llm\/config$/,
    ops: [
      { method: 'GET', handler: hLlmConfigGet, access: { kind: 'session' } },
      { method: 'PATCH', handler: hLlmConfigPatch, access: { kind: 'ops' }, body: true, idem: true },
    ],
  },
  { pattern: /^\/api\/llm\/check$/, ops: [{ method: 'POST', handler: hLlmCheck, access: { kind: 'session' } }] },
  { pattern: /^\/api\/llm\/usage$/, ops: [{ method: 'GET', handler: hLlmUsage, access: { kind: 'ops' } }] },
  {
    pattern: /^\/api\/news$/,
    ops: [
      { method: 'GET', handler: hNewsList, access: { kind: 'public' } },
      { method: 'POST', handler: hNewsCreate, access: { kind: 'ops' }, body: true, idem: true },
    ],
  },
  {
    pattern: /^\/api\/news\/([^/]+)$/,
    ops: [
      { method: 'PATCH', handler: hNewsPatch, access: { kind: 'ops' }, body: true, idem: true },
      { method: 'DELETE', handler: hNewsDelete, access: { kind: 'ops' }, idem: true },
    ],
  },
  {
    pattern: /^\/api\/capture$/,
    ops: [
      { method: 'GET', handler: hCaptureList, access: { kind: 'session' } },
      { method: 'POST', handler: hCaptureCreate, access: { kind: 'session' }, body: true, idem: true },
    ],
  },
  { pattern: /^\/api\/capture\/([^/]+)$/, ops: [{ method: 'GET', handler: hCaptureGet, access: { kind: 'owner', from: 'param0', action: 'read', resource: 'capture' } }] },
  {
    pattern: /^\/api\/tokens$/,
    ops: [
      { method: 'GET', handler: hTokensList, access: { kind: 'session' } },
      { method: 'POST', handler: hTokensCreate, access: { kind: 'session' }, body: true, idem: true },
    ],
  },
  { pattern: /^\/api\/tokens\/([^/]+)$/, ops: [{ method: 'DELETE', handler: hTokenDelete, access: { kind: 'session' }, idem: true }] },
  { pattern: /^\/api\/clusters\/([^/]+)\/ai-links$/, ops: [
    { method: 'GET', handler: hAiLinkList, access: { kind: 'scopeRole', from: 'param0', minRole: 'view' } },
    { method: 'POST', handler: hAiLinkCreate, access: { kind: 'scopeRole', from: 'param0', minRole: 'edit' }, body: true, idem: true },
  ] },
  { pattern: /^\/api\/clusters\/([^/]+)\/ai-links\/([^/]+)$/, ops: [{ method: 'DELETE', handler: hAiLinkRevoke, access: { kind: 'scopeRole', from: 'param0', minRole: 'edit' }, idem: true }] },
  { pattern: /^\/api\/recent$/, ops: [{ method: 'GET', handler: hRecentGet, access: { kind: 'session' } }] },
  { pattern: /^\/api\/automations\/templates$/, ops: [{ method: 'GET', handler: hAutomationTemplates, access: { kind: 'session' } }] },
  { pattern: /^\/api\/automations$/, ops: [
    { method: 'GET', handler: hAutomationList, access: { kind: 'session' } },
    { method: 'POST', handler: hAutomationCreate, access: { kind: 'session' }, body: true, idem: true },
  ] },
  { pattern: /^\/api\/automations\/([^/]+)$/, ops: [
    { method: 'GET', handler: hAutomationGet, access: { kind: 'session' } },
    { method: 'PATCH', handler: hAutomationPatch, access: { kind: 'session' }, body: true, idem: true },
    { method: 'DELETE', handler: hAutomationDelete, access: { kind: 'session' }, idem: true },
  ] },
  { pattern: /^\/api\/automations\/([^/]+)\/runs$/, ops: [{ method: 'GET', handler: hAutomationRuns, access: { kind: 'session' } }] },
  { pattern: /^\/api\/automations\/([^/]+)\/run$/, ops: [{ method: 'POST', handler: hAutomationRunNow, access: { kind: 'session' }, idem: true }] },
  { pattern: /^\/api\/watch\/changes$/, ops: [{ method: 'GET', handler: hWatchChanges, access: { kind: 'session' } }] },
  { pattern: /^\/api\/watch\/subscriptions$/, ops: [
    { method: 'GET', handler: hWatchList, access: { kind: 'session' } },
    { method: 'POST', handler: hWatchUpsert, access: { kind: 'session' }, body: true, idem: true },
  ] },
  { pattern: /^\/api\/watch\/subscriptions\/([^/]+)$/, ops: [{ method: 'DELETE', handler: hWatchDelete, access: { kind: 'session' }, idem: true }] },
  { pattern: /^\/api\/openapi\.json$/, ops: [{ method: 'GET', handler: hOpenApi, access: { kind: 'public' } }] },
  { pattern: /^\/api\/docs$/, ops: [{ method: 'GET', handler: hDocs, access: { kind: 'public' } }] },
  { pattern: /^\/api\/foragents\.md$/, ops: [{ method: 'GET', handler: hForAgentsMd, access: { kind: 'public' } }] },
];

/* Route manifest derived from the table above — cannot drift (F9). */
export const KNOWN_ROUTES: { pattern: RegExp; methods: string[] }[] = knownRoutes(ROUTES);

export function createApiRouter(config: Config, db: Database) {
  /* 外部授权服务器（Supabase Auth / CHORD）验签器：进程级一次，JWKS 与 claims 内部缓存。
     未配置 issuer/jwks 时为 null，鉴权只认本地 PAT——与接入前一致。 */
  const externalVerifier = createChordVerifier({
    issuer: config.chordIssuer,
    jwksUrl: config.chordJwksUrl,
    audience: config.chordAudience,
  });

  return async function router(
    req: IncomingMessage,
    res: ServerResponse,
    next: () => void,
  ): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://localhost');
    // v1 prefix is canonical; bare /api/ remains an alias (D-060)
    const path = url.pathname.replace(/^\/api\/v1(?=\/|$)/, '/api');

    // Ops endpoints (INTEGRATION_HARDENING P0-B): liveness, readiness, metrics.
    // Handled before the /api gate and intentionally excluded from RED metrics —
    // health probes are high-frequency noise that would drown the signal.
    if (url.pathname === '/healthz') {
      sendJson(res, 200, { ok: true, uptime_s: Number(process.uptime().toFixed(1)) });
      return;
    }
    /* C1：/readyz 与 /metrics 是运维面，不是公开信息面。开了鉴权就必须带 token；
       单机开放模式（本机 host）保持免鉴权，与 /api 的策略一致。 */
    if (url.pathname === '/readyz' || url.pathname === '/metrics') {
      if (config.authRequired) {
        const presented = String((req.headers ?? {}).authorization ?? '');
        const token = presented.startsWith('Bearer ')
          ? verifyApiToken(dirname(config.pgliteDir), presented.slice(7))
          : null;
        if (!token) {
          sendJson(res, 401, apiError('unauthorized', 'Missing or invalid token'));
          return;
        }
      }
    }
    if (url.pathname === '/readyz') {
      try {
        await db.execute(sql`select 1`);
        sendJson(res, 200, { ok: true, db: 'up' });
      } catch (e) {
        /* 详情只进日志：驱动错误里可能带 DSN 片段。 */
        log('error', 'readyz_db_down', { error: e instanceof Error ? e.message : String(e) });
        sendJson(res, 503, { ok: false, db: 'down' });
      }
      return;
    }
    if (url.pathname === '/metrics') {
      res.statusCode = 200;
      res.setHeader('content-type', 'text/plain; version=0.0.4; charset=utf-8');
      res.setHeader('cache-control', 'no-store');
      res.end(renderMetrics());
      return;
    }

    /* Public AI link: /p/<token>. The token IS the credential; no /api auth. */
    if (path.startsWith('/p/')) {
      const token = path.slice(3);
      if (req.method !== 'GET') { sendJson(res, 405, { ok: false, kind: 'method_not_allowed', message: 'GET required' }); return; }
      if (!token || publicRateLimited(token)) {
        sendJson(res, token ? 429 : 404, { ok: false, kind: token ? 'rate_limited' : 'not_found', message: token ? 'Too many reads' : 'Not found' });
        return;
      }
      const resolved = await resolveShareLink(db, token);
      if (!resolved) { sendJson(res, 404, { ok: false, kind: 'not_found', message: 'Not found' }); return; }
      const md = await renderClusterMarkdown(db, resolved.cluster_id, {
        asOf: new Date().toISOString().slice(0, 16).replace('T', ' '),
        expiresAt: resolved.expires_at.toISOString().slice(0, 10),
      });
      if (!md) { sendJson(res, 404, { ok: false, kind: 'not_found', message: 'Not found' }); return; }
      res.statusCode = 200;
      res.setHeader('content-type', 'text/markdown; charset=utf-8');
      res.setHeader('cache-control', 'no-store');
      res.setHeader('x-robots-tag', 'noindex, nofollow, noarchive');
      res.setHeader('referrer-policy', 'no-referrer');
      res.end(md);
      return;
    }

    /* G11 P2: Streamable HTTP MCP + RFC 9728 discovery. Handled before the
       /api gate because they have their own auth + body semantics. */
    if (await handleHttpMcp(req, res, {
      config, db, secretsDir: dirname(config.pgliteDir),
    })) return;

    if (!path.startsWith('/api/')) {
      next();
      return;
    }

    // O1-7: explicit CORS allowlist (default = same-origin only) and preflight.
    // Browsers send Origin on same-origin POSTs too: same-host Origin is allowed
    // without CORS headers (it IS the same origin). Only cross-origin needs the list.
    const headers = req.headers ?? {};
    const origin = headers.origin;
    if (origin) {
      const originHost = safeHost(origin);
      const requestHost = headers.host ?? '';
      const sameOrigin = originHost !== '' && originHost === requestHost;
      if (!sameOrigin && !config.corsOrigins.includes(origin)) {
        sendJson(res, 403, apiError('forbidden', 'Origin not allowed'));
        return;
      }
      if (!sameOrigin) {
        res.setHeader('access-control-allow-origin', origin);
        res.setHeader('vary', 'Origin');
        res.setHeader('access-control-allow-methods', 'GET, POST, PATCH, DELETE, OPTIONS');
        res.setHeader('access-control-allow-headers', 'content-type, authorization, idempotency-key, x-request-id');
        res.setHeader('access-control-max-age', '600');
      }
    }
    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return;
    }

    // Phase 02: request correlation + structured completion log (no bodies, no titles).
    const reqId = (typeof headers['x-request-id'] === 'string' && headers['x-request-id']) || newRequestId();
    res.setHeader('x-request-id', reqId);
    const startedAt = Date.now();
    const origEnd = res.end.bind(res);
    let logged = false;
    (res as unknown as { end: typeof res.end }).end = ((...args: Parameters<typeof res.end>) => {
      if (!logged) {
        logged = true;
        logRequest({ reqId, method: req.method ?? '?', path, status: res.statusCode, ms: Date.now() - startedAt });
        metrics.httpRequests.inc({ method: req.method ?? '?', route: metricRoute(path), status: String(res.statusCode) });
        metrics.httpDuration.observe({ method: req.method ?? '?', route: metricRoute(path) }, Date.now() - startedAt);
      }
      return origEnd(...args);
    }) as typeof res.end;

    let viewerId = DEFAULT_USER_ID;
    /* C2：开鉴权时身份由 token 决定（下面会覆盖 viewerId），这次绑定用户查询纯属浪费。
       单机浏览器模式下才需要它，且加 2s 缓存——它原本是每请求一次读盘 + 一次查库。 */
    if (!config.authRequired) {
      const boundUser = readLocalUserId(dirname(config.pgliteDir));
      if (boundUser) {
        try {
          if (await cachedUserExists(db, boundUser)) viewerId = boundUser;
        } catch (e) {
          log('warn', 'viewer.resolve_failed', { error: e instanceof Error ? e.message : String(e) });
        }
      }
    }

    /* PayPal webhook 是服务器到服务器回调，没有也不应有 GSC 登录态；
       它的安全由 handler 内的 PayPal 签名校验保证。必须在全局鉴权之前放行，
       否则真回调会被 401 挡在验签之前（access: public 在这里不起作用——
       鉴权先于路由分发执行）。 */
    const isPaypalWebhook = path === '/api/webhooks/paypal' || path === '/api/billing/paypal/webhook';

    if (config.authRequired && !isPaypalWebhook) {
      const header = headers.authorization ?? '';
      const presented = header.startsWith('Bearer ') ? header.slice(7) : '';
      const needsWrite = req.method !== 'GET' && req.method !== 'HEAD';

      /* 两条凭据路：离线 PAT（程序/Agent）与外部 JWT（Supabase Auth / CHORD，人登录） */
      let resolved: { userId: string; scope: 'read' | 'rw' } | null = null;
      const token = presented ? verifyApiToken(dirname(config.pgliteDir), presented) : null;
      if (token) {
        resolved = { userId: token.userId, scope: token.scope };
      } else if (presented && externalVerifier) {
        try {
          const claims = await externalVerifier.verify(presented);
          if (claims) {
            resolved = {
              userId: await resolveChordUser(db, claims),
              scope: hasScope(claims, 'propose') ? 'rw' : 'read',
            };
          }
        } catch {
          resolved = null;
        }
      }

      if (!resolved) {
        // O1-1: missing/invalid credentials are 401, not 400
        sendJson(res, 401, apiError('unauthorized', 'Missing or invalid token'));
        return;
      }
      if (needsWrite && resolved.scope !== 'rw') {
        sendJson(res, 403, apiError('forbidden', 'read-only token cannot write'));
        return;
      }
      viewerId = resolved.userId;
    }

    // O1-5: token-bucket throttle per identity (token id or client IP)
    const rateRule = rateRuleFor(path, req.method ?? 'GET');
    if (rateRule) {
      // Key by token identity when authenticated, else by socket address (XFF is spoofable;
      // trust-proxy support is a documented limitation for multi-instance deployments).
      const rateKey = `${rateRule.name}:${viewerId !== DEFAULT_USER_ID ? viewerId : (req.socket?.remoteAddress ?? 'local')}`;
      const wait = rateLimiter.take(rateKey, rateRule.rule);
      if (wait !== null) {
        res.setHeader('retry-after', String(wait));
        sendJson(res, 429, apiError('rate_limited', `Too many requests; retry in ${wait}s`));
        return;
      }
    }

    // PAYMENT_SYSTEM_PLAN batch C + CREDITS_PLAN D: metered quota hard-stop.
    // Browser (DEFAULT_USER_ID) browsing stays free; billing/webhook paths are exempt.
    // AC uses the unified balance (subscription allowance - used + purchased packs),
    // so a user who bought a pack is NOT hard-stopped at the subscription limit.
    /* C2: quota gate. Free browser sessions skip it entirely; real callers get
       the two numbers the gate needs from one joined query (not 4 queries
       per request). This gate runs on every authenticated request. */
    if (viewerId !== DEFAULT_USER_ID && !path.startsWith('/api/billing/')) {
      const limit = await quotaLimit(db, viewerId);
      if (limit) {
        res.setHeader('x-gsc-limit', limit);
        sendJson(res, 429, apiError('rate_limited', `Quota exhausted (${limit}); upgrade or add credit`));
        return;
      }
    }

    // PAYMENT_SYSTEM_PLAN batch C: record agent-facing transfer bytes on response finish.
    if (shouldMeter(path, req.method ?? 'GET', viewerId !== DEFAULT_USER_ID)) {
      meterResponse(res, {
        db, userId: viewerId, requestId: newRequestId(),
        requestBytes: requestBytes(req),
      });
    }

    // PLAN-7 (D-062/D-063): shared-cluster visibility over items and clusters (B2: one decision point).
    const authz = createAuthz(config, db, viewerId);
    /* E1: ONE effective LLM config per request — probe and all agent paths read
       the same resolved object. Settings writes bump the cache generation. */
    const secretsDir = dirname(config.pgliteDir);
    /* scope = viewerId：用户专属设置覆盖全局默认，全局默认覆盖环境变量。
       少了这个参数，所有用户共用一份配置（B 改设置会覆盖 A 的 key）。 */
    const effectiveConfig = resolveLlmConfig(config, secretsDir, viewerId);
    /* A2: request-scoped AC metering. Browser sessions (DEFAULT_USER_ID) and
       the LLM health probe are non-billable; authenticated agent work is. */
    /* 记账跳过条件：只在「单机开放模式」（未开鉴权）跳过——自用不记自己的账。
       不能用 `viewerId === DEFAULT_USER_ID`：线上第一个登录的账号会认领 usr_local
       （D-16x 认领逻辑），那样这个账号的每次 LLM 调用都不扣 AC，积分系统对它直接失效。 */
    const acSkip = !config.authRequired || path === '/api/llm/check';
    const handled = await withAcContext({ db, userId: viewerId, skip: acSkip }, () => dispatch(ROUTES, {
      req,
      res,
      url,
      path,
      config: effectiveConfig,
      db,
      secretsDir: dirname(config.pgliteDir),
      viewerId,
      authz,
    }));
    if (handled) return;

    sendJson(res, 404, apiError('not_found', 'Unknown API route'));
  };
}
