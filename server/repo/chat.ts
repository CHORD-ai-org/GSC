import { randomUUID, createHash } from 'node:crypto';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import type { Database } from '../persistence/client.ts';
import {
  conversations, messages, messageBlocks, tasks, taskStages, uiflows, uiflowEvents, taskPatches, taskEvents, taskCheckpoints,
} from '../persistence/schema.ts';

/* ── GSC 对话工作面（G7）仓储 — GSC_CHAT_PLAN.md v2 Step 2 ──
   ord 稀疏惯例：间隔 1024，插入免重排。枚举语义由 DB CHECK 兜底，此处做白名单/转移表。 */

export type ConversationDTO = { id: string; title: string; created_at: string };
export type MessageDTO = { id: string; conversation_id: string; role: string; content: string; created_at: string };
export type BlockKind = 'text' | 'operation' | 'flow' | 'reference' | 'note' | 'proposal_ref';
export type BlockDTO = { id: string; message_id: string; kind: BlockKind; ord: number; ref_id: string | null; content: string };
export type StageKind = 'collect' | 'synthesize' | 'compose' | 'confirm';
export type StageStatus = 'pending' | 'running' | 'awaiting_user' | 'done' | 'failed';
export type StageDTO = {
  id: string; task_id: string; kind: StageKind; name: string; ord: number;
  status: StageStatus; attempts: number; steps: string[]; detail: string;
  phase: string; assumption: string; acceptance: string;
  /* V3.3（0043）：0 = 不可逆段。 */
  reversible: number;
};
export type TaskDTO = {
  id: string; message_id: string; title: string; goal: string; status: string; version: number; plan_version: number;
  /* V3.3（0043）：授权闸门。 */
  requires_authorization: number; authorized_at: string | null;
};

export type PatchOp =
  | { op: 'add_stage'; after?: string | number; kind: StageKind; name: string; steps?: string[] }
  | { op: 'update_stage'; target: string | number; name?: string; steps?: string[]; kind?: StageKind; phase?: string; assumption?: string; acceptance?: string }
  | { op: 'remove_stage'; target: string | number }
  | { op: 'move_stage'; target: string | number; after?: string | number };

export type PatchOutcome = {
  applied: { op_hash: string; op: PatchOp }[];
  proposed: { patch_id: string; op_hash: string; op: PatchOp }[];
  replayed: number;
};

export class InvalidTransitionError extends Error {
  constructor(from: string, to: string) {
    super(`Invalid stage transition: ${from} -> ${to}`);
    this.name = 'InvalidTransitionError';
  }
}

export class VersionConflictError extends Error {
  constructor(expected: number, actual: number) {
    super(`Version conflict: expected ${expected}, actual ${actual}`);
    this.name = 'VersionConflictError';
  }
}

export class PatchTargetError extends Error {
  constructor(ref: string) {
    super(`Patch target not found: ${ref}`);
    this.name = 'PatchTargetError';
  }
}

/* ── 状态机转移表（非法迁移全拒）── */
const TRANSITIONS: Record<StageStatus, StageStatus[]> = {
  pending: ['running'],
  running: ['running', 'awaiting_user', 'done', 'failed'], // running→running = 重试
  awaiting_user: ['running', 'failed'],
  done: [],
  failed: [],
};

export function canTransition(from: StageStatus, to: StageStatus): boolean {
  return TRANSITIONS[from]?.includes(to) ?? false;
}

const ORD_STEP = 1024;

async function nextOrdOf(fetch: () => Promise<{ ord: number }[]>): Promise<number> {
  const rows = await fetch();
  return rows.reduce((m, r) => Math.max(m, r.ord), 0) + ORD_STEP;
}

/** ord 竞态重试：并发分配撞 UNIQUE(task/message_id, ord) 时重算再插（≤3 次）。
    drizzle 的唯一键违例在 error.code='23505'/detail 里，不在 message 里。 */
function isUniqueViolation(e: unknown): boolean {
  let cur: unknown = e;
  for (let depth = 0; cur && depth < 4; depth += 1) {
    const err = cur as { message?: string; detail?: string; code?: string };
    const hay = `${err.message ?? ''} ${err.detail ?? ''} ${err.code ?? ''}`;
    if (hay.includes('23505') || hay.includes('already exists') || hay.includes('duplicate key')) return true;
    cur = (cur as { cause?: unknown }).cause;
  }
  return false;
}

async function insertWithOrdRetry<T>(attempt: () => Promise<T>, max = 10): Promise<T> {
  for (let i = 0; ; i += 1) {
    try {
      return await attempt();
    } catch (e) {
      if (i >= max - 1 || !isUniqueViolation(e)) throw e;
    }
  }
}

function parseSteps(raw: string): string[] {
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
}

function stageDTO(r: typeof taskStages.$inferSelect): StageDTO {
  return {
    id: r.id, task_id: r.task_id, kind: r.kind as StageKind, name: r.name, ord: r.ord,
    status: r.status as StageStatus, attempts: r.attempts, steps: parseSteps(r.steps), detail: r.detail,
    phase: r.phase, assumption: r.assumption, acceptance: r.acceptance, reversible: r.reversible,
  };
}

function taskDTO(r: typeof tasks.$inferSelect): TaskDTO {
  return {
    id: r.id, message_id: r.message_id, title: r.title, goal: r.goal, status: r.status,
    version: r.version, plan_version: r.plan_version,
    requires_authorization: r.requires_authorization,
    authorized_at: r.authorized_at ? r.authorized_at.toISOString() : null,
  };
}

async function logTaskEvent(db: Database, taskId: string, stageId: string | null, action: string, detail: string, actor = 'agent'): Promise<void> {
  await db.insert(taskEvents).values({
    id: `tev_${randomUUID()}`, task_id: taskId, stage_id: stageId, actor, action, detail, at: new Date(),
  });
}

/* ── 对话与消息块 ── */

export async function createConversation(db: Database, title: string, ownerId = 'usr_local'): Promise<ConversationDTO> {
  const id = `cnv_${randomUUID()}`;
  const now = new Date();
  /* C1：对话是产品级隐私面——必须归属，否则按 id 谁都能读别人的整段对话。 */
  await db.insert(conversations).values({ id, owner_id: ownerId, title: title.slice(0, 200), created_at: now });
  return { id, title, created_at: now.toISOString() };
}

export async function listConversations(db: Database, ownerId?: string): Promise<ConversationDTO[]> {
  /* C1：只列自己的对话。 */
  const rows = ownerId
    ? await db.select().from(conversations).where(eq(conversations.owner_id, ownerId)).orderBy(desc(conversations.created_at))
    : await db.select().from(conversations).orderBy(desc(conversations.created_at));
  return rows.map((r) => ({ id: r.id, title: r.title, created_at: r.created_at.toISOString() }));
}

export async function getConversation(db: Database, id: string): Promise<ConversationDTO | undefined> {
  const [row] = await db.select().from(conversations).where(eq(conversations.id, id)).limit(1);
  return row ? { id: row.id, title: row.title, created_at: row.created_at.toISOString() } : undefined;
}

/** C1：对话归属（undefined = 不存在）。 */
export async function conversationOwner(db: Database, id: string): Promise<string | undefined> {
  const [row] = await db.select({ owner: conversations.owner_id }).from(conversations).where(eq(conversations.id, id)).limit(1);
  return row?.owner ?? undefined;
}

export async function addMessage(
  db: Database,
  conversationId: string,
  role: 'user' | 'agent',
  content: string,
  blocks: { kind: BlockKind; ref_id?: string; content: string }[] = [],
): Promise<{ message: MessageDTO; blocks: BlockDTO[] }> {
  const id = `msg_${randomUUID()}`;
  const now = new Date();
  await db.insert(messages).values({ id, conversation_id: conversationId, role, content, created_at: now });
  const out: BlockDTO[] = [];
  for (const b of blocks) {
    const bid = `blk_${randomUUID()}`;
    const ord = await insertWithOrdRetry(async () => {
      const o = await nextOrdOf(() => db.select({ ord: messageBlocks.ord }).from(messageBlocks).where(eq(messageBlocks.message_id, id)));
      await db.insert(messageBlocks).values({
        id: bid, message_id: id, kind: b.kind, ord: o, ref_id: b.ref_id ?? null, content: b.content,
      });
      return o;
    });
    out.push({ id: bid, message_id: id, kind: b.kind, ord, ref_id: b.ref_id ?? null, content: b.content });
  }
  return {
    message: { id, conversation_id: conversationId, role, content, created_at: now.toISOString() },
    blocks: out,
  };
}

export async function addBlock(db: Database, messageId: string, b: { kind: BlockKind; ref_id?: string; content: string }): Promise<BlockDTO> {
  const id = `blk_${randomUUID()}`;
  const ord = await insertWithOrdRetry(async () => {
    const o = await nextOrdOf(() => db.select({ ord: messageBlocks.ord }).from(messageBlocks).where(eq(messageBlocks.message_id, messageId)));
    await db.insert(messageBlocks).values({
      id, message_id: messageId, kind: b.kind, ord: o, ref_id: b.ref_id ?? null, content: b.content,
    });
    return o;
  });
  return { id, message_id: messageId, kind: b.kind, ord, ref_id: b.ref_id ?? null, content: b.content };
}

export async function listMessages(db: Database, conversationId: string): Promise<MessageDTO[]> {
  const rows = await db.select().from(messages)
    .where(eq(messages.conversation_id, conversationId))
    .orderBy(messages.created_at);
  return rows.map((r) => ({
    id: r.id, conversation_id: r.conversation_id, role: r.role, content: r.content, created_at: r.created_at.toISOString(),
  }));
}

export async function listBlocks(db: Database, messageIds: string[]): Promise<BlockDTO[]> {
  if (messageIds.length === 0) return [];
  const rows = await db.select().from(messageBlocks)
    .where(inArray(messageBlocks.message_id, messageIds))
    .orderBy(asc(messageBlocks.ord));
  return rows.map((r) => ({
    id: r.id, message_id: r.message_id, kind: r.kind as BlockKind, ord: r.ord, ref_id: r.ref_id, content: r.content,
  }));
}

/* ── 任务与阶段 ── */

export type StageInput = {
  kind: StageKind; name: string; steps?: string[];
  phase?: string; assumption?: string; acceptance?: string;
  /** V3.3：false = 不可逆段（失败不自动重试）。 */
  reversible?: boolean;
};

export async function createTask(
  db: Database,
  body: { message_id: string; title: string; goal: string; stages: StageInput[]; requires_authorization?: boolean; plan_version?: number },
): Promise<{ task: TaskDTO; stages: StageDTO[] }> {
  const id = `tsk_${randomUUID()}`;
  const requiresAuth = body.requires_authorization ? 1 : 0;
  await db.insert(tasks).values({
    id, message_id: body.message_id, title: body.title.slice(0, 200), goal: body.goal, status: 'active', version: 1,
    plan_version: body.plan_version ?? 1, requires_authorization: requiresAuth,
  });
  await logTaskEvent(db, id, null, 'created', `task "${body.title}" created`);
  if (requiresAuth) await logTaskEvent(db, id, null, 'awaiting_authorization', 'plan created; waiting for user authorization');
  const stages: StageDTO[] = [];
  for (const [i, s] of body.stages.entries()) {
    stages.push(await insertStage(db, id, s, (i + 1) * ORD_STEP));
  }
  const [row] = await db.select().from(tasks).where(eq(tasks.id, id)).limit(1);
  return { task: taskDTO(row), stages };
}

async function insertStage(db: Database, taskId: string, s: StageInput, ord: number): Promise<StageDTO> {
  const id = `stg_${randomUUID()}`;
  const reversible = s.reversible === false ? 0 : 1;
  await insertWithOrdRetry(async () => {
    await db.insert(taskStages).values({
      id, task_id: taskId, kind: s.kind, name: s.name.slice(0, 80), ord,
      status: 'pending', attempts: 0, steps: JSON.stringify(s.steps ?? []), detail: '',
      phase: (s.phase ?? '').slice(0, 80), assumption: (s.assumption ?? '').slice(0, 500),
      acceptance: (s.acceptance ?? '').slice(0, 500), reversible,
    });
  });
  await logTaskEvent(db, taskId, id, 'stage_created', `${s.kind} "${s.name}"`);
  return {
    id, task_id: taskId, kind: s.kind, name: s.name, ord, status: 'pending', attempts: 0,
    steps: s.steps ?? [], detail: '',
    phase: (s.phase ?? '').slice(0, 80), assumption: (s.assumption ?? '').slice(0, 500),
    acceptance: (s.acceptance ?? '').slice(0, 500), reversible,
  };
}

export async function getTaskWithStages(db: Database, taskId: string): Promise<{ task: TaskDTO; stages: StageDTO[] } | undefined> {
  const [row] = await db.select().from(tasks).where(eq(tasks.id, taskId)).limit(1);
  if (!row) return undefined;
  const rows = await db.select().from(taskStages).where(eq(taskStages.task_id, taskId)).orderBy(asc(taskStages.ord));
  return { task: taskDTO(row), stages: rows.map(stageDTO) };
}

/**
 * 状态机迁移（转移表白名单）；非法迁移 throw InvalidTransitionError。
 * 对账不变式：每次迁移留 task_events 行。bumpAttempts=重试计数。
 */
export async function transitionStage(
  db: Database,
  stageId: string,
  to: StageStatus,
  opts: { detail?: string; bumpAttempts?: boolean; actor?: string } = {},
): Promise<StageDTO> {
  const [row] = await db.select().from(taskStages).where(eq(taskStages.id, stageId)).limit(1);
  if (!row) throw new PatchTargetError(stageId);
  const from = row.status as StageStatus;
  if (!canTransition(from, to)) throw new InvalidTransitionError(from, to);
  await db.update(taskStages).set({
    status: to,
    attempts: opts.bumpAttempts ? row.attempts + 1 : row.attempts,
    detail: opts.detail ?? row.detail,
  }).where(eq(taskStages.id, stageId));
  await logTaskEvent(db, row.task_id, stageId, 'stage_transition', `${from} -> ${to}${opts.detail ? ` (${opts.detail})` : ''}`, opts.actor ?? 'agent');
  const [updated] = await db.select().from(taskStages).where(eq(taskStages.id, stageId)).limit(1);
  await saveCheckpoint(db, row.task_id, stageId, `${from}->${to}`, updated);
  return stageDTO(updated);
}

/* ── V3.3（0043）：检查点 / 回滚 / 授权 / check-in ── */

export type CheckpointDTO = {
  id: string; task_id: string; stage_id: string; action: string;
  state_hash: string; reversible: number; created_at: string;
};

function snapshotHash(stageId: string, r: typeof taskStages.$inferSelect): string {
  return createHash('sha1').update(`${stageId}|${r.status}|${r.attempts}|${r.detail}`).digest('hex');
}

async function saveCheckpoint(
  db: Database, taskId: string, stageId: string, action: string, r: typeof taskStages.$inferSelect,
): Promise<void> {
  await db.insert(taskCheckpoints).values({
    id: `ckp_${randomUUID()}`, task_id: taskId, stage_id: stageId, action,
    state_hash: snapshotHash(stageId, r),
    snapshot: JSON.stringify({ status: r.status, attempts: r.attempts, detail: r.detail }).slice(0, 2000),
    reversible: r.reversible, created_at: new Date(),
  });
}

export async function listTaskCheckpoints(db: Database, taskId: string, limit = 40): Promise<CheckpointDTO[]> {
  const rows = await db.select().from(taskCheckpoints)
    .where(eq(taskCheckpoints.task_id, taskId)).orderBy(desc(taskCheckpoints.created_at)).limit(limit);
  return rows.map((r) => ({
    id: r.id, task_id: r.task_id, stage_id: r.stage_id, action: r.action,
    state_hash: r.state_hash, reversible: r.reversible, created_at: r.created_at.toISOString(),
  }));
}

/** 从检查点回滚一个 stage（审计化例外：绕开转移表，留 `stage_rollback` 事件）。 */
export async function rollbackStageToCheckpoint(
  db: Database, taskId: string, checkpointId: string, actor = 'user',
): Promise<StageDTO> {
  const [cp] = await db.select().from(taskCheckpoints).where(eq(taskCheckpoints.id, checkpointId)).limit(1);
  if (!cp || cp.task_id !== taskId) throw new PatchTargetError(checkpointId);
  const snap = JSON.parse(cp.snapshot) as { status: StageStatus; attempts: number; detail: string };
  await db.update(taskStages).set({ status: 'pending', attempts: snap.attempts ?? 0, detail: snap.detail ?? '' })
    .where(eq(taskStages.id, cp.stage_id));
  await logTaskEvent(db, taskId, cp.stage_id, 'stage_rollback', `-> ${cp.state_hash.slice(0, 8)}`, actor);
  const [updated] = await db.select().from(taskStages).where(eq(taskStages.id, cp.stage_id)).limit(1);
  return stageDTO(updated);
}

/** 授权闸门（opt-in）：记录用户放行，之后由调用方驱动 runStages。 */
export async function authorizeTask(db: Database, taskId: string, actor = 'user'): Promise<TaskDTO> {
  const [row] = await db.select().from(tasks).where(eq(tasks.id, taskId)).limit(1);
  if (!row) throw new PatchTargetError(taskId);
  if (row.authorized_at) return taskDTO(row); // 幂等
  const now = new Date();
  await db.update(tasks).set({ authorized_at: now }).where(eq(tasks.id, taskId));
  await logTaskEvent(db, taskId, null, 'task_authorized', 'user authorized execution', actor);
  const [updated] = await db.select().from(tasks).where(eq(tasks.id, taskId)).limit(1);
  return taskDTO(updated);
}

/* ── 卡内 PATCH（§1.4：算子+op_hash 幂等+即时/提案分流）── */

function canonicalOp(op: PatchOp): string {
  const keys = Object.keys(op as Record<string, unknown>).sort();
  return JSON.stringify(op, keys);
}

function opHash(op: PatchOp): string {
  return createHash('sha1').update(canonicalOp(op)).digest('hex');
}

/** 算子分流：add/update(改名/追加 steps)=即时；remove/move/update 改 kind=提案。 */
function isImmediate(op: PatchOp): boolean {
  if (op.op === 'add_stage') return true;
  if (op.op === 'update_stage') return op.kind === undefined; // 改 kind 走提案
  return false;
}

async function resolveStageRef(db: Database, taskId: string, ref: string | number | undefined): Promise<{ id: string; ord: number } | undefined> {
  if (ref === undefined || ref === null) return undefined;
  const rows = await db.select().from(taskStages).where(eq(taskStages.task_id, taskId)).orderBy(asc(taskStages.ord));
  if (typeof ref === 'number' || /^\d+$/.test(String(ref))) {
    const idx = Number(ref) - 1; // 流水序号 1-based
    return rows[idx] ? { id: rows[idx].id, ord: rows[idx].ord } : undefined;
  }
  const found = rows.find((r) => r.id === ref);
  return found ? { id: found.id, ord: found.ord } : undefined;
}

async function applyOp(db: Database, taskId: string, op: PatchOp): Promise<void> {
  if (op.op === 'add_stage') {
    await insertWithOrdRetry(async () => {
      const after = await resolveStageRef(db, taskId, op.after);
      const ord = after ? after.ord + ORD_STEP / 2 : await nextOrdOf(() => db.select({ ord: taskStages.ord }).from(taskStages).where(eq(taskStages.task_id, taskId)));
      await insertStage(db, taskId, { kind: op.kind, name: op.name, steps: op.steps ?? [] }, ord);
    });
    return;
  }
  const target = await resolveStageRef(db, taskId, op.target);
  if (!target) throw new PatchTargetError(String(op.target));
  if (op.op === 'update_stage') {
    const patch: Record<string, unknown> = {};
    if (op.name !== undefined) patch.name = op.name.slice(0, 80);
    if (op.steps !== undefined) patch.steps = JSON.stringify(op.steps);
    if (op.kind !== undefined) patch.kind = op.kind;
    if (op.phase !== undefined) patch.phase = op.phase.slice(0, 80);
    if (op.assumption !== undefined) patch.assumption = op.assumption.slice(0, 500);
    if (op.acceptance !== undefined) patch.acceptance = op.acceptance.slice(0, 500);
    if (Object.keys(patch).length > 0) await db.update(taskStages).set(patch).where(eq(taskStages.id, target.id));
    await logTaskEvent(db, taskId, target.id, 'stage_updated', canonicalOp(op));
  } else if (op.op === 'remove_stage') {
    await db.delete(taskStages).where(eq(taskStages.id, target.id));
    await logTaskEvent(db, taskId, target.id, 'stage_removed', `ord ${target.ord}`);
  } else if (op.op === 'move_stage') {
    const after = await resolveStageRef(db, taskId, op.after);
    const ord = after ? after.ord + ORD_STEP / 2 : ORD_STEP / 2;
    await db.update(taskStages).set({ ord }).where(eq(taskStages.id, target.id));
    await logTaskEvent(db, taskId, target.id, 'stage_moved', `after ${op.after ?? 'head'}`);
  }
}

/**
 * 卡内 PATCH：乐观锁 version 校验 → 逐算子 op_hash 幂等 → 即时应用 / 提案落 task_patches。
 * 重放（同 (task_id, op_hash)）零重复，回执标记 replayed。
 */
export async function patchTask(
  db: Database,
  taskId: string,
  ops: PatchOp[],
  version: number,
): Promise<PatchOutcome> {
  const [task] = await db.select().from(tasks).where(eq(tasks.id, taskId)).limit(1);
  if (!task) throw new PatchTargetError(taskId);
  if (task.version !== version) throw new VersionConflictError(version, task.version);

  const outcome: PatchOutcome = { applied: [], proposed: [], replayed: 0 };
  let bumped = false;
  for (const op of ops) {
    const hash = opHash(op);
    const [existing] = await db.select().from(taskPatches)
      .where(and(eq(taskPatches.task_id, taskId), eq(taskPatches.op_hash, hash))).limit(1);
    if (existing) {
      outcome.replayed += 1;
      continue;
    }
    const patchId = `tpa_${randomUUID()}`;
    const now = new Date();
    if (isImmediate(op)) {
      await applyOp(db, taskId, op);
      await db.insert(taskPatches).values({
        id: patchId, task_id: taskId, op_hash: hash, op_kind: op.op, op: canonicalOp(op),
        status: 'applied', created_at: now,
      });
      outcome.applied.push({ op_hash: hash, op });
      bumped = true;
    } else {
      await db.insert(taskPatches).values({
        id: patchId, task_id: taskId, op_hash: hash, op_kind: op.op, op: canonicalOp(op),
        status: 'proposed', created_at: now,
      });
      await logTaskEvent(db, taskId, null, 'patch_proposed', `${op.op} ${hash.slice(0, 8)}`);
      outcome.proposed.push({ patch_id: patchId, op_hash: hash, op });
    }
  }
  if (bumped) {
    // 结构变更只在批次收口处推进 version 一次（乐观锁语义：一批=一个版本）
    await db.update(tasks).set({ version: version + 1 }).where(eq(tasks.id, taskId));
  }
  return outcome;
}

/** 提案裁决：accept=应用算子（D-042「确认才落」任务域版），reject=留痕不应用。 */
export async function resolvePatchOp(
  db: Database,
  patchId: string,
  decision: 'accepted' | 'rejected',
  version: number,
): Promise<TaskDTO> {
  const [p] = await db.select().from(taskPatches).where(eq(taskPatches.id, patchId)).limit(1);
  if (!p) throw new PatchTargetError(patchId);
  const [task] = await db.select().from(tasks).where(eq(tasks.id, p.task_id)).limit(1);
  if (task.version !== version) throw new VersionConflictError(version, task.version);
  if (p.status !== 'proposed') return taskDTO(task); // 幂等：已裁决不动
  const now = new Date();
  if (decision === 'accepted') {
    const op = JSON.parse(p.op) as PatchOp;
    await applyOp(db, p.task_id, op);
    await db.update(tasks).set({ version: version + 1 }).where(eq(tasks.id, p.task_id));
    await db.update(taskPatches).set({ status: 'accepted', resolved_at: now }).where(eq(taskPatches.id, patchId));
    await logTaskEvent(db, p.task_id, null, 'patch_accepted', `${p.op_kind} ${p.op_hash.slice(0, 8)}`, 'user');
  } else {
    await db.update(taskPatches).set({ status: 'rejected', resolved_at: now }).where(eq(taskPatches.id, patchId));
    await logTaskEvent(db, p.task_id, null, 'patch_rejected', `${p.op_kind} ${p.op_hash.slice(0, 8)}`, 'user');
  }
  const [t] = await db.select().from(tasks).where(eq(tasks.id, p.task_id)).limit(1);
  return taskDTO(t);
}

export async function listTaskPatches(db: Database, taskId: string, status?: string): Promise<{ id: string; op_hash: string; op_kind: string; op: string; status: string }[]> {
  const rows = status
    ? await db.select().from(taskPatches).where(and(eq(taskPatches.task_id, taskId), eq(taskPatches.status, status)))
    : await db.select().from(taskPatches).where(eq(taskPatches.task_id, taskId));
  return rows.map((r) => ({ id: r.id, op_hash: r.op_hash, op_kind: r.op_kind, op: r.op, status: r.status }));
}


/* ── Step 3 编排器支撑 ── */

export async function getMessage(db: Database, id: string): Promise<MessageDTO | undefined> {
  const [row] = await db.select().from(messages).where(eq(messages.id, id)).limit(1);
  return row ? { id: row.id, conversation_id: row.conversation_id, role: row.role, content: row.content, created_at: row.created_at.toISOString() } : undefined;
}

export async function setTaskStatus(db: Database, taskId: string, status: 'active' | 'done' | 'failed'): Promise<void> {
  await db.update(tasks).set({ status }).where(eq(tasks.id, taskId));
}

export type UiFlowDTO = {
  id: string; task_id: string; stage_id: string; kind: string; dsl_text: string; status: string;
  /* V3.2（0042）。 */
  spec_version: string; catalog_version: string;
};

export async function createUiflow(
  db: Database,
  body: { task_id: string; stage_id: string; kind?: string; dsl_text: string; spec_version?: string; catalog_version?: string },
): Promise<UiFlowDTO> {
  const id = `uif_${randomUUID()}`;
  const specVersion = body.spec_version ?? 'ui-v1';
  const catalogVersion = body.catalog_version ?? 'cat-2026-12';
  await db.insert(uiflows).values({
    id, task_id: body.task_id, stage_id: body.stage_id, kind: body.kind ?? 'onboarding',
    dsl_text: body.dsl_text, status: 'active', spec_version: specVersion, catalog_version: catalogVersion,
  });
  return {
    id, task_id: body.task_id, stage_id: body.stage_id, kind: body.kind ?? 'onboarding',
    dsl_text: body.dsl_text, status: 'active', spec_version: specVersion, catalog_version: catalogVersion,
  };
}

export async function setUiflowStatus(db: Database, id: string, status: 'draft' | 'active' | 'done' | 'abandoned'): Promise<void> {
  await db.update(uiflows).set({ status }).where(eq(uiflows.id, id));
}

function uiflowDTO(r: typeof uiflows.$inferSelect): UiFlowDTO {
  return {
    id: r.id, task_id: r.task_id, stage_id: r.stage_id, kind: r.kind,
    dsl_text: r.dsl_text, status: r.status, spec_version: r.spec_version, catalog_version: r.catalog_version,
  };
}

export async function listUiflowsByTask(db: Database, taskId: string): Promise<UiFlowDTO[]> {
  const rows = await db.select().from(uiflows).where(eq(uiflows.task_id, taskId));
  return rows.map(uiflowDTO);
}

export async function getUiflow(db: Database, id: string): Promise<UiFlowDTO | undefined> {
  const [row] = await db.select().from(uiflows).where(eq(uiflows.id, id)).limit(1);
  return row ? uiflowDTO(row) : undefined;
}

/* ── V3.2（0042）：界面操作回流 ── */

export type UiflowEventKind = 'change' | 'select' | 'confirm' | 'cancel';
export type UiflowEventDTO = { id: string; uiflow_id: string; node_key: string; event_kind: UiflowEventKind; value: string; created_at: string };

export async function addUiflowEvent(
  db: Database,
  uiflowId: string,
  e: { node_key: string; event_kind: UiflowEventKind; value?: string },
): Promise<UiflowEventDTO> {
  const id = `ufe_${randomUUID()}`;
  const now = new Date();
  const value = (e.value ?? '').slice(0, 2000);
  await db.insert(uiflowEvents).values({
    id, uiflow_id: uiflowId, node_key: e.node_key.slice(0, 120), event_kind: e.event_kind, value, created_at: now,
  });
  return { id, uiflow_id: uiflowId, node_key: e.node_key.slice(0, 120), event_kind: e.event_kind, value, created_at: now.toISOString() };
}

export async function listUiflowEvents(db: Database, uiflowId: string): Promise<UiflowEventDTO[]> {
  const rows = await db.select().from(uiflowEvents)
    .where(eq(uiflowEvents.uiflow_id, uiflowId)).orderBy(asc(uiflowEvents.created_at));
  return rows.map((r) => ({
    id: r.id, uiflow_id: r.uiflow_id, node_key: r.node_key,
    event_kind: r.event_kind as UiflowEventKind, value: r.value, created_at: r.created_at.toISOString(),
  }));
}

/* ── V3.3（0043）：check-in 设置与判定 ── */

export type ConversationSettingsDTO = { id: string; checkin_minutes: number; last_checkin_at: string | null };

export async function getConversationSettings(db: Database, id: string): Promise<ConversationSettingsDTO | undefined> {
  const [row] = await db.select().from(conversations).where(eq(conversations.id, id)).limit(1);
  if (!row) return undefined;
  return { id: row.id, checkin_minutes: row.checkin_minutes, last_checkin_at: row.last_checkin_at ? row.last_checkin_at.toISOString() : null };
}

export async function setConversationCheckin(db: Database, id: string, minutes: number): Promise<ConversationSettingsDTO | undefined> {
  const [row] = await db.select().from(conversations).where(eq(conversations.id, id)).limit(1);
  if (!row) return undefined;
  const v = Math.max(0, Math.min(1440, Math.floor(minutes)));
  await db.update(conversations).set({ checkin_minutes: v }).where(eq(conversations.id, id));
  return { id, checkin_minutes: v, last_checkin_at: row.last_checkin_at ? row.last_checkin_at.toISOString() : null };
}

export async function conversationHasActiveTask(db: Database, conversationId: string): Promise<boolean> {
  const msgs = await db.select({ id: messages.id }).from(messages).where(eq(messages.conversation_id, conversationId));
  if (msgs.length === 0) return false;
  const rows = await db.select({ id: tasks.id, status: tasks.status }).from(tasks)
    .where(inArray(tasks.message_id, msgs.map((m) => m.id)));
  return rows.some((t) => t.status === 'active');
}

export async function latestActivityAt(db: Database, conversationId: string): Promise<Date | null> {
  const [row] = await db.select({ created_at: messages.created_at }).from(messages)
    .where(eq(messages.conversation_id, conversationId)).orderBy(desc(messages.created_at)).limit(1);
  return row?.created_at ?? null;
}

export async function markConversationCheckin(db: Database, conversationId: string, at: Date): Promise<void> {
  await db.update(conversations).set({ last_checkin_at: at }).where(eq(conversations.id, conversationId));
}

export async function listConversationsForCheckin(db: Database): Promise<{ id: string; checkin_minutes: number; last_checkin_at: Date | null }[]> {
  const rows = await db.select().from(conversations);
  return rows
    .filter((c) => c.checkin_minutes > 0)
    .map((c) => ({ id: c.id, checkin_minutes: c.checkin_minutes, last_checkin_at: c.last_checkin_at }));
}

/**
 * C1：任务归属沿 task → message → conversation 链还原。
 * tasks 表没有 owner 列，但 message 属于一条对话，对话有 owner——这条链是唯一的归属来源。
 * undefined = 任务不存在；'' = 存在但没有可追溯的 owner（老数据）。
 */
export async function taskOwner(db: Database, taskId: string): Promise<string | undefined> {
  const [task] = await db.select({ messageId: tasks.message_id }).from(tasks).where(eq(tasks.id, taskId)).limit(1);
  if (!task) return undefined;
  const [msg] = await db.select({ conversationId: messages.conversation_id }).from(messages).where(eq(messages.id, task.messageId)).limit(1);
  if (!msg) return '';
  const [conv] = await db.select({ owner: conversations.owner_id }).from(conversations).where(eq(conversations.id, msg.conversationId)).limit(1);
  return conv?.owner ?? '';
}

/** C1：uiflow 的归属经 stage → task → … 同一条链。 */
export async function uiflowOwner(db: Database, uiflowId: string): Promise<string | undefined> {
  const [flow] = await db.select({ taskId: uiflows.task_id }).from(uiflows).where(eq(uiflows.id, uiflowId)).limit(1);
  if (!flow) return undefined;
  return taskOwner(db, flow.taskId);
}

/** SIDEBAR_PLAN 余项：对话行 awaiting_user 黄点（task_stages 聚合，一条 join）。 */
export async function listConversationsWithStatus(db: Database, ownerId?: string): Promise<(ConversationDTO & { awaiting: boolean })[]> {
  const convs = await listConversations(db, ownerId);
  const rows = await db.select().from(taskStages).where(eq(taskStages.status, 'awaiting_user'));
  const taskIds = new Set(rows.map((r) => r.task_id));
  const allTasks = await db.select().from(tasks);
  const convByTask = new Map(allTasks.map((t) => [t.id, t.message_id]));
  const allMsgs = await db.select().from(messages);
  const convByMsg = new Map(allMsgs.map((m) => [m.id, m.conversation_id]));
  const awaitingConvs = new Set<string>();
  for (const tid of taskIds) {
    const mid = convByTask.get(tid);
    const cid = mid ? convByMsg.get(mid) : undefined;
    if (cid) awaitingConvs.add(cid);
  }
  return convs.map((c) => ({ ...c, awaiting: awaitingConvs.has(c.id) }));
}

/* ── V3.1 计划图：局部评论 → PATCH / diff 预览 ── */

export type StageDiff = {
  stage_id: string;
  changes: { field: 'name' | 'steps' | 'phase' | 'assumption' | 'acceptance'; before: string; after: string }[];
};

/** Compose a deterministic, node-scoped PATCH from a review comment.
    Comment text becomes an appended assumption on that stage — no LLM needed
    (V3.1). The caller still goes through patchTask(), so op_hash idempotence
    and the optimistic lock apply unchanged. */
export function commentToPatch(stageId: string, comment: string): PatchOp {
  return { op: 'update_stage', target: stageId, assumption: comment.trim().slice(0, 500) };
}

/** Field-level diff for a proposed set of ops, rendered against current stages.
    Nodes without changes are omitted; the UI can show only the relevant node. */
export async function previewStageDiff(
  db: Database, taskId: string, ops: PatchOp[],
): Promise<StageDiff[]> {
  const rows = await db.select().from(taskStages).where(eq(taskStages.task_id, taskId));
  const byId = new Map(rows.map((r) => [r.id, r]));
  const diffs: StageDiff[] = [];
  for (const op of ops) {
    if (op.op !== 'update_stage') continue;
    const target = await resolveStageRef(db, taskId, op.target);
    if (!target) continue;
    const row = byId.get(target.id);
    if (!row) continue;
    const changes: StageDiff['changes'] = [];
    const fields: (keyof Pick<PatchOp & object, never> | 'name' | 'steps' | 'phase' | 'assumption' | 'acceptance')[] =
      ['name', 'steps', 'phase', 'assumption', 'acceptance'];
    for (const field of fields) {
      const next = (op as Record<string, unknown>)[field];
      if (next === undefined) continue;
      const before = field === 'steps' ? row.steps : String((row as Record<string, unknown>)[field] ?? '');
      const after = field === 'steps' ? JSON.stringify(next) : String(next);
      if (before !== after) changes.push({ field, before, after });
    }
    if (changes.length) diffs.push({ stage_id: target.id, changes });
  }
  return diffs;
}

/** Stage comments are message blocks whose ref_id points at a stage id. */
export async function listStageComments(db: Database, taskId: string): Promise<BlockDTO[]> {
  const task = await db.select().from(tasks).where(eq(tasks.id, taskId)).then((r) => r[0]);
  if (!task) return [];
  const rows = await db.select().from(messageBlocks)
    .where(eq(messageBlocks.message_id, task.message_id))
    .orderBy(asc(messageBlocks.ord));
  const stageIds = new Set((await db.select({ id: taskStages.id }).from(taskStages)
    .where(eq(taskStages.task_id, taskId))).map((r) => r.id));
  return rows.filter((b) => b.kind === 'note' && b.ref_id && stageIds.has(b.ref_id))
    .map((b) => ({ ...b, kind: b.kind as BlockKind }));
}

