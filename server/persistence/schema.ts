import { boolean, doublePrecision, index, integer, pgTable, primaryKey, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';

export const items = pgTable('items', {
  id: text('id').primaryKey(),
  type: text('type').notNull(),
  title: text('title').notNull(),
  domain: text('domain').notNull().default('knowledge'),
  origin: text('origin').notNull().default('user'),
  source_label: text('source_label').notNull().default(''),
  status: text('status').notNull().default('draft'),
  owner_id: text('owner_id').notNull().default('usr_local'),
  /* C5：乐观锁版本。并发 PATCH 靠它分辨谁先到；没有它后写会静默覆盖先写。 */
  version: integer('version').notNull().default(1),
  created_at: timestamp('created_at', { withTimezone: true }).notNull(),
  updated_at: timestamp('updated_at', { withTimezone: true }).notNull(),
  deleted_at: timestamp('deleted_at', { withTimezone: true }),
});

export const itemContent = pgTable('item_content', {
  item_id: text('item_id').primaryKey().references(() => items.id, { onDelete: 'cascade' }),
  content_text: text('content_text'),
  author: text('author'),
  locator: text('locator'),
  filename: text('filename'),
  storage_ref: text('storage_ref'),
  mime_type: text('mime_type'),
  captured_at: text('captured_at'),
  measured_at: text('measured_at'),
  definition: text('definition'),
  entity_kind: text('entity_kind'),
  /* D-128：资产条目——原文件大小与原件状态（kept / discarded）。 */
  file_size: text('file_size'),
  original_state: text('original_state'),
  notes: text('notes'),
  claim: text('claim'),
  reasoning: text('reasoning'),
  name: text('name'),
  steps: text('steps'),
  intended_use: text('intended_use'),
  statement: text('statement'),
  alternatives: text('alternatives'),
  consequences: text('consequences'),
  source_item_id: text('source_item_id').references(() => items.id),
  /* G10 M1：能力问题（object.competency_question，0024） */
  question: text('question'),
  axis: text('axis'),
  done_looks_like: text('done_looks_like'),
});

export const relations = pgTable('relations', {
  id: text('id').primaryKey(),
  kind: text('kind').notNull(),
  from_id: text('from_id').notNull().references(() => items.id, { onDelete: 'cascade' }),
  to_id: text('to_id').notNull().references(() => items.id, { onDelete: 'cascade' }),
  note: text('note').notNull().default(''),
  created_at: timestamp('created_at', { withTimezone: true }).notNull(),
  created_by: text('created_by').notNull().default('user'),
}, (table) => ({
  edgeUnique: uniqueIndex('relations_edge_unique').on(table.kind, table.from_id, table.to_id),
}));

export const events = pgTable('events', {
  id: text('id').primaryKey(),
  item_id: text('item_id').notNull().references(() => items.id, { onDelete: 'cascade' }),
  at: timestamp('at', { withTimezone: true }).notNull(),
  actor: text('actor').notNull().default('user'),
  /* G9: 谁做的（0022）。可空——老事件没有归属，展示时退化为「有人」。 */
  actor_id: text('actor_id'),
  action: text('action').notNull(),
  detail: text('detail').notNull().default(''),
});

export const contexts = pgTable('contexts', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  subject: text('subject').notNull(),
  scope: text('scope').notNull(),
  purpose: text('purpose').notNull(),
  owner_id: text('owner_id').notNull().default('usr_local'),
  created_at: timestamp('created_at', { withTimezone: true }).notNull(),
  updated_at: timestamp('updated_at', { withTimezone: true }).notNull(),
});

export const contextMembers = pgTable('context_members', {
  context_id: text('context_id').notNull().references(() => contexts.id, { onDelete: 'cascade' }),
  item_id: text('item_id').notNull().references(() => items.id, { onDelete: 'cascade' }),
  added_at: timestamp('added_at', { withTimezone: true }).notNull(),
  position: integer('position').notNull().default(0),
}, (table) => ({
  pk: primaryKey({ columns: [table.context_id, table.item_id] }),
}));

export const clusters = pgTable('clusters', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  owner_id: text('owner_id').notNull().default('usr_local'),
  created_at: timestamp('created_at', { withTimezone: true }).notNull(),
  updated_at: timestamp('updated_at', { withTimezone: true }).notNull(),
});

export const clusterMembers = pgTable('cluster_members', {
  cluster_id: text('cluster_id').notNull().references(() => clusters.id, { onDelete: 'cascade' }),
  item_id: text('item_id').notNull().references(() => items.id, { onDelete: 'cascade' }),
  added_at: timestamp('added_at', { withTimezone: true }).notNull(),
}, (table) => ({
  pk: primaryKey({ columns: [table.cluster_id, table.item_id] }),
}));

export const users = pgTable('users', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  /* C7：运维面（用户/token 管理）的显式判据。见 0039 迁移。 */
  is_admin: boolean('is_admin').notNull().default(false),
  created_at: timestamp('created_at', { withTimezone: true }).notNull(),
});

/** G9：通用共享单元。scope_type 见 server/scopes.ts 的注册表（当前只有 cluster）。 */
export const shares = pgTable('shares', {
  scope_type: text('scope_type').notNull(),
  scope_id: text('scope_id').notNull(),
  user_id: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  role: text('role').notNull().default('view'),
  created_at: timestamp('created_at', { withTimezone: true }).notNull(),
}, (table) => ({
  pk: primaryKey({ columns: [table.scope_type, table.scope_id, table.user_id] }),
}));

export const clusterShareEvents = pgTable('cluster_share_events', {
  id: text('id').primaryKey(),
  cluster_id: text('cluster_id').notNull().references(() => clusters.id, { onDelete: 'cascade' }),
  user_id: text('user_id').notNull(),
  role: text('role').notNull(),
  action: text('action').notNull(),
  at: timestamp('at', { withTimezone: true }).notNull(),
});

export const proposals = pgTable('proposals', {
  id: text('id').primaryKey(),
  kind: text('kind').notNull(),
  target_id: text('target_id').notNull().references(() => items.id, { onDelete: 'cascade' }),
  related_id: text('related_id').references(() => items.id, { onDelete: 'cascade' }),
  /* META_TAG_V1: tag definition id for kind='meta_tag' (related_id is an items FK). */
  related_definition_id: text('related_definition_id'),
  /* SEMANTIC_TITLE_PLAN: outline node path for kind='semantic_name' node titles
     (target_id stays the owning item — items FK). */
  target_path: text('target_path'),
  proposed_value: text('proposed_value').notNull(),
  rationale: text('rationale').notNull().default(''),
  source: text('source').notNull().default('agent'),
  status: text('status').notNull().default('pending'),
  created_at: timestamp('created_at', { withTimezone: true }).notNull(),
  resolved_at: timestamp('resolved_at', { withTimezone: true }),
});

export const sources = pgTable('sources', {
  id: text('id').primaryKey(),
  kind: text('kind').notNull(),
  label: text('label').notNull(),
  scope: text('scope').notNull().default(''),
  status: text('status').notNull().default('connected'),
  frequency: text('frequency').notNull().default('manual'),
  last_sync_at: timestamp('last_sync_at', { withTimezone: true }),
  last_error: text('last_error').notNull().default(''),
  /* PLAN-11 M2：增量游标（Drive startPageToken / Dropbox cursor），语义由 kind 决定。 */
  cursor: text('cursor').notNull().default(''),
  cursor_at: timestamp('cursor_at', { withTimezone: true }),
  owner_id: text('owner_id').notNull().default('usr_local'),
  created_at: timestamp('created_at', { withTimezone: true }).notNull(),
  updated_at: timestamp('updated_at', { withTimezone: true }).notNull(),
});

export const tagDefinitions = pgTable('tag_definitions', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  created_at: timestamp('created_at', { withTimezone: true }).notNull(),
});

export const tagValues = pgTable('tag_values', {
  id: text('id').primaryKey(),
  definition_id: text('definition_id').notNull().references(() => tagDefinitions.id, { onDelete: 'cascade' }),
  item_id: text('item_id').references(() => items.id, { onDelete: 'cascade' }),
  value: text('value').notNull(),
  scope: text('scope').notNull().default('global'),
  confirmed: integer('confirmed').notNull().default(0),
  owner_id: text('owner_id').notNull().default('usr_local'),
  created_at: timestamp('created_at', { withTimezone: true }).notNull(),
});

/* META_TAG_SYSTEM_V1 (0014): groups ←multi-parent→ tags → assignments + typed params. */
export const metaGroups = pgTable('meta_groups', {
  id: text('id').primaryKey(),
  key: text('key').notNull().unique(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  visibility_default: text('visibility_default').notNull().default('private'),
  created_at: timestamp('created_at', { withTimezone: true }).notNull(),
});

export const metaTagGroups = pgTable('meta_tag_groups', {
  tag_id: text('tag_id').notNull().references(() => tagDefinitions.id, { onDelete: 'cascade' }),
  group_id: text('group_id').notNull().references(() => metaGroups.id, { onDelete: 'cascade' }),
  created_at: timestamp('created_at', { withTimezone: true }).notNull(),
}, (t) => [primaryKey({ columns: [t.tag_id, t.group_id] })]);

export const assignmentParams = pgTable('assignment_params', {
  id: text('id').primaryKey(),
  assignment_id: text('assignment_id').notNull().references(() => tagValues.id, { onDelete: 'cascade' }),
  key: text('key').notNull(),
  value: text('value').notNull(),
  value_type: text('value_type').notNull().default('text'),
  created_at: timestamp('created_at', { withTimezone: true }).notNull(),
}, (t) => [uniqueIndex('assignment_params_unique').on(t.assignment_id, t.key)]);

export const itemMetaParams = pgTable('item_meta_params', {
  id: text('id').primaryKey(),
  item_id: text('item_id').notNull().references(() => items.id, { onDelete: 'cascade' }),
  key: text('key').notNull(),
  value: text('value').notNull(),
  value_type: text('value_type').notNull().default('text'),
  created_at: timestamp('created_at', { withTimezone: true }).notNull(),
}, (t) => [uniqueIndex('item_meta_params_unique').on(t.item_id, t.key)]);

/* GSC 对话（G7）骨架（0015）：对话与消息。消息块/任务/管线随 G7 Step 1 补。 */
export const conversations = pgTable('conversations', {
  id: text('id').primaryKey(),
  /* C1：对话是产品级隐私面——必须归属，否则按 id 谁都能读别人的整段对话。 */
  owner_id: text('owner_id'),
  title: text('title').notNull().default(''),
  created_at: timestamp('created_at', { withTimezone: true }).notNull(),
  /* G7 乐观锁（0016）。 */
  version: integer('version').notNull().default(1),
  /* V3.3（0043）：check-in 节奏（0=关）与上次提醒时间（防同一静置窗口重复）。 */
  checkin_minutes: integer('checkin_minutes').notNull().default(0),
  last_checkin_at: timestamp('last_checkin_at', { withTimezone: true }),
});

export const messages = pgTable('messages', {
  id: text('id').primaryKey(),
  conversation_id: text('conversation_id').notNull().references(() => conversations.id, { onDelete: 'cascade' }),
  role: text('role').notNull(),
  content: text('content').notNull().default(''),
  created_at: timestamp('created_at', { withTimezone: true }).notNull(),
}, (t) => [index('messages_conversation_idx').on(t.conversation_id, t.created_at)]);

/* G7 对话工作面（0016）：消息块（UI 投影源）/ 任务 / 阶段状态机 / DSL 面。 */
export const messageBlocks = pgTable('message_blocks', {
  id: text('id').primaryKey(),
  message_id: text('message_id').notNull().references(() => messages.id, { onDelete: 'cascade' }),
  kind: text('kind').notNull(),
  ord: integer('ord').notNull(),
  ref_id: text('ref_id'),
  content: text('content').notNull().default(''),
}, (t) => [uniqueIndex('message_blocks_message_ord').on(t.message_id, t.ord), index('message_blocks_message_idx').on(t.message_id, t.ord)]);

export const tasks = pgTable('tasks', {
  id: text('id').primaryKey(),
  message_id: text('message_id').notNull().references(() => messages.id, { onDelete: 'cascade' }),
  title: text('title').notNull().default(''),
  goal: text('goal').notNull().default(''),
  status: text('status').notNull().default('active'),
  version: integer('version').notNull().default(1),
  plan_version: integer('plan_version').notNull().default(1),
  /* V3.3（0043）：授权闸门（opt-in）。 */
  requires_authorization: integer('requires_authorization').notNull().default(0),
  authorized_at: timestamp('authorized_at', { withTimezone: true }),
});

export const taskStages = pgTable('task_stages', {
  id: text('id').primaryKey(),
  task_id: text('task_id').notNull().references(() => tasks.id, { onDelete: 'cascade' }),
  kind: text('kind').notNull(),
  name: text('name').notNull().default(''),
  ord: integer('ord').notNull(),
  status: text('status').notNull().default('pending'),
  attempts: integer('attempts').notNull().default(0),
  steps: text('steps').notNull().default('[]'),
  detail: text('detail').notNull().default(''),
  phase: text('phase').notNull().default(''),
  assumption: text('assumption').notNull().default(''),
  acceptance: text('acceptance').notNull().default(''),
  /* V3.3（0043）：0 = 不可逆段（失败不自动重试）。 */
  reversible: integer('reversible').notNull().default(1),
}, (t) => [uniqueIndex('task_stages_task_ord').on(t.task_id, t.ord), index('task_stages_task_idx').on(t.task_id, t.ord)]);

/* V3.3（0043）：stage 状态迁移检查点（受控小快照，非记录系统）。 */
export const taskCheckpoints = pgTable('task_checkpoints', {
  id: text('id').primaryKey(),
  task_id: text('task_id').notNull().references(() => tasks.id, { onDelete: 'cascade' }),
  stage_id: text('stage_id').notNull(),
  action: text('action').notNull().default(''),
  state_hash: text('state_hash').notNull(),
  snapshot: text('snapshot').notNull().default(''),
  reversible: integer('reversible').notNull().default(1),
  created_at: timestamp('created_at', { withTimezone: true }).notNull(),
}, (t) => [index('task_checkpoints_task_idx').on(t.task_id, t.created_at)]);

/* G8（0044）：特征级画像事实（带证据回指）+ 拒绝记忆。 */
export const profileFacts = pgTable('profile_facts', {
  id: text('id').primaryKey(),
  owner_id: text('owner_id').notNull(),
  dimension: text('dimension').notNull(),
  statement: text('statement').notNull(),
  confidence: text('confidence').notNull().default('medium'),
  source: text('source').notNull().default('agent'),
  evidence_item_id: text('evidence_item_id'),
  evidence_quote: text('evidence_quote').notNull().default(''),
  status: text('status').notNull().default('confirmed'),
  superseded_by: text('superseded_by'),
  created_at: timestamp('created_at', { withTimezone: true }).notNull(),
}, (t) => [index('profile_facts_owner_idx').on(t.owner_id, t.dimension), index('profile_facts_evidence_idx').on(t.evidence_item_id)]);

export const profileRejections = pgTable('profile_rejections', {
  id: text('id').primaryKey(),
  owner_id: text('owner_id').notNull(),
  dimension: text('dimension').notNull(),
  statement: text('statement').notNull(),
  reason: text('reason').notNull().default(''),
  created_at: timestamp('created_at', { withTimezone: true }).notNull(),
}, (t) => [index('profile_rejections_owner_idx').on(t.owner_id, t.dimension)]);

export const profileFactEvidence = pgTable('profile_fact_evidence', {
  id: text('id').primaryKey(),
  fact_id: text('fact_id').notNull(),
  item_id: text('item_id'),
  quote: text('quote').notNull().default(''),
  created_at: timestamp('created_at', { withTimezone: true }).notNull(),
}, (t) => [index('profile_fact_evidence_fact_idx').on(t.fact_id), index('profile_fact_evidence_item_idx').on(t.item_id)]);

/* D-165 (G2): per-run capture history (push + pull), for the source health surface. */
export const sourceRuns = pgTable('source_runs', {
  id: text('id').primaryKey(),
  source_id: text('source_id').notNull(),
  trigger: text('trigger').notNull().default('manual'),
  ok: boolean('ok').notNull().default(true),
  imported: integer('imported').notNull().default(0),
  skipped: integer('skipped').notNull().default(0),
  updated: integer('updated').notNull().default(0),
  blocks: integer('blocks').notNull().default(0),
  error: text('error').notNull().default(''),
  started_at: timestamp('started_at', { withTimezone: true }).notNull(),
  finished_at: timestamp('finished_at', { withTimezone: true }).notNull(),
}, (t) => [index('source_runs_source_idx').on(t.source_id, t.started_at)]);

export const uiflows = pgTable('uiflows', {
  id: text('id').primaryKey(),
  task_id: text('task_id').notNull().references(() => tasks.id, { onDelete: 'cascade' }),
  stage_id: text('stage_id').notNull().references(() => taskStages.id, { onDelete: 'cascade' }),
  kind: text('kind').notNull().default('onboarding'),
  dsl_text: text('dsl_text').notNull().default(''),
  status: text('status').notNull().default('draft'),
  /* V3.2（0042）：规格/目录版本化。 */
  spec_version: text('spec_version').notNull().default('ui-v1'),
  catalog_version: text('catalog_version').notNull().default('cat-2026-12'),
});

/* V3.2（0042）：界面操作回流（change/select/confirm/cancel）。 */
export const uiflowEvents = pgTable('uiflow_events', {
  id: text('id').primaryKey(),
  uiflow_id: text('uiflow_id').notNull().references(() => uiflows.id, { onDelete: 'cascade' }),
  node_key: text('node_key').notNull(),
  event_kind: text('event_kind').notNull(),
  value: text('value').notNull().default(''),
  created_at: timestamp('created_at', { withTimezone: true }).notNull(),
}, (t) => [index('uiflow_events_flow_idx').on(t.uiflow_id, t.created_at)]);

/* G7 任务域提案载体 + 审计线（0016）：proposals.target_id 是 items 外键指向不了
   task —— 任务域「机器产物待确认」住 task_patches；stage 迁移审计住 task_events。 */
export const taskPatches = pgTable('task_patches', {
  id: text('id').primaryKey(),
  task_id: text('task_id').notNull().references(() => tasks.id, { onDelete: 'cascade' }),
  op_hash: text('op_hash').notNull(),
  op_kind: text('op_kind').notNull(),
  op: text('op').notNull(),
  status: text('status').notNull().default('applied'),
  created_at: timestamp('created_at', { withTimezone: true }).notNull(),
  resolved_at: timestamp('resolved_at', { withTimezone: true }),
}, (t) => [uniqueIndex('task_patches_task_hash').on(t.task_id, t.op_hash)]);

export const taskEvents = pgTable('task_events', {
  id: text('id').primaryKey(),
  task_id: text('task_id').notNull().references(() => tasks.id, { onDelete: 'cascade' }),
  stage_id: text('stage_id'),
  actor: text('actor').notNull().default('agent'),
  action: text('action').notNull(),
  detail: text('detail').notNull().default(''),
  at: timestamp('at', { withTimezone: true }).notNull(),
}, (t) => [index('task_events_task_idx').on(t.task_id, t.at)]);

/* C5: 幂等键。stored_key = sha256(viewerId|key|endpoint)，跨租户不互撞。
   status/body 可空 = 已占位、仍在执行（并发同键的第二个请求会看到这个状态）。 */
export const idempotencyKeys = pgTable('idempotency_keys', {
  stored_key: text('stored_key').primaryKey(),
  source_endpoint: text('source_endpoint').notNull(),
  request_hash: text('request_hash').notNull(),
  status: integer('status'),
  body: text('body'),
  created_at: timestamp('created_at', { withTimezone: true }).notNull(),
});

export const sourceSnapshots = pgTable('source_snapshots', {
  id: text('id').primaryKey(),
  source_id: text('source_id').references(() => sources.id, { onDelete: 'set null' }),
  external_id: text('external_id').notNull(),
  url: text('url').notNull().default(''),
  canonical_url: text('canonical_url').notNull().default(''),
  title: text('title').notNull().default(''),
  content_text: text('content_text').notNull().default(''),
  author: text('author').notNull().default(''),
  published_at: text('published_at').notNull().default(''),
  site_name: text('site_name').notNull().default(''),
  description: text('description').notNull().default(''),
  content_hash: text('content_hash').notNull().default(''),
  extractor_version: text('extractor_version').notNull().default('1'),
  status: text('status').notNull().default('ok'),
  error: text('error').notNull().default(''),
  retrieved_at: timestamp('retrieved_at', { withTimezone: true }).notNull(),
}, (table) => ({
  identity: uniqueIndex('source_snapshots_identity').on(table.external_id, table.content_hash),
}));

export const captureTasks = pgTable('capture_tasks', {
  id: text('id').primaryKey(),
  /* C1：采集任务必须归属——没有这一列时任何人能读任何人抓回来的正文。 */
  owner_id: text('owner_id'),
  source_id: text('source_id'),
  kind: text('kind').notNull().default('web'),
  url: text('url').notNull().default(''),
  status: text('status').notNull().default('pending'),
  stage: text('stage').notNull().default('queued'),
  retry_count: integer('retry_count').notNull().default(0),
  last_error: text('last_error').notNull().default(''),
  created_at: timestamp('created_at', { withTimezone: true }).notNull(),
  updated_at: timestamp('updated_at', { withTimezone: true }).notNull(),
  claimed_at: timestamp('claimed_at', { withTimezone: true }),
  completed_at: timestamp('completed_at', { withTimezone: true }),
});

/* V4 (M4) kept-tier spatial layout — per-row coordinates (Q-E scratch/kept;
   no JSONB blob, scratch tier stays in localStorage). */
export const spatialLayouts = pgTable('spatial_layouts', {
  item_id: text('item_id').notNull().references(() => items.id, { onDelete: 'cascade' }),
  page: text('page').notNull(),
  owner_id: text('owner_id').notNull().default('usr_local'),
  x: doublePrecision('x').notNull(),
  y: doublePrecision('y').notNull(),
}, (table) => ({
  pk: primaryKey({ columns: [table.item_id, table.page, table.owner_id] }),
}));

/* SEMANTIC_TITLE_PLAN (batch A): outline nodes L1–L4 — the targets semantic
   titles hang on. Rows are derived from content (ensure re-derives); titles
   carry nameOrigin: rule → agent (proposal accepted) → user (direct edit). */
export const outlineNodes = pgTable('outline_nodes', {
  id: text('id').primaryKey(),
  item_id: text('item_id').notNull().references(() => items.id, { onDelete: 'cascade' }),
  path: text('path').notNull(),
  level: integer('level').notNull(),
  start_offset: integer('start_offset').notNull(),
  end_offset: integer('end_offset').notNull(),
  title: text('title').notNull(),
  name_origin: text('name_origin').notNull().default('rule'),
  /* change detector: agent titles are bound to the text they describe —
     when the slice head changes the title resets to rule (user titles don't). */
  text_head: text('text_head').notNull().default(''),
  created_at: timestamp('created_at', { withTimezone: true }).notNull(),
  updated_at: timestamp('updated_at', { withTimezone: true }).notNull(),
}, (table) => ({
  uniq: uniqueIndex('outline_nodes_item_path').on(table.item_id, table.path),
}));

/* LOCAL_SIM (cloud-isomorphic): scheduler registry — folder scans and web crawls
   run on the worker with interval + in-flight lock (idle/running). */
export const schedules = pgTable('schedules', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  kind: text('kind').notNull(), // 'folder' | 'web' | 'source'
  root_path: text('root_path').notNull().default(''),
  url_list: text('url_list').notNull().default(''), // newline-separated URLs
  /* D-162 P0: source<->schedule unification (kind='source' binds a source id). */
  source_id: text('source_id'),
  interval_min: integer('interval_min').notNull().default(5),
  enabled: boolean('enabled').notNull().default(true),
  status: text('status').notNull().default('idle'), // 'idle' | 'running'
  last_run_at: timestamp('last_run_at', { withTimezone: true }),
  started_at: timestamp('started_at', { withTimezone: true }),
  owner_id: text('owner_id').notNull().default('usr_local'),
  created_at: timestamp('created_at', { withTimezone: true }).notNull(),
  updated_at: timestamp('updated_at', { withTimezone: true }).notNull(),
});

export const oauthTokens = pgTable('oauth_tokens', {
  user_id: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  provider: text('provider').notNull(),
  access_token: text('access_token').notNull(),
  refresh_token: text('refresh_token'),
  scope: text('scope'),
  created_at: timestamp('created_at', { withTimezone: true }).notNull(),
});

/* PAYMENT_SYSTEM_PLAN batch A — channel domain reserves 'usdt' but only PayPal is implemented. */
export const paymentOrders = pgTable('payment_orders', {
  id: text('id').primaryKey(),
  user_id: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  channel: text('channel').notNull(),
  kind: text('kind').notNull(),
  plan_id: text('plan_id').notNull(),
  status: text('status').notNull(),
  amount_usd_cents: integer('amount_usd_cents').notNull(),
  external_order_id: text('external_order_id').notNull(),
  provider_order_id: text('provider_order_id'),
  created_at: timestamp('created_at', { withTimezone: true }).notNull(),
  updated_at: timestamp('updated_at', { withTimezone: true }).notNull(),
}, (table) => ({
  channelOrder: uniqueIndex('payment_orders_channel_order').on(table.channel, table.external_order_id),
}));

export const paymentWebhookEvents = pgTable('payment_webhook_events', {
  id: text('id').notNull(),
  channel: text('channel').notNull(),
  /* C5: 解析出的受益租户——失败重投时用来认领 */
  user_id: text('user_id'),
  type: text('type').notNull(),
  payload_hash: text('payload_hash').notNull(),
  status: text('status').notNull(),
  received_at: timestamp('received_at', { withTimezone: true }).notNull(),
}, (table) => ({
  pk: primaryKey({ columns: [table.channel, table.id] }),
}));

export const entitlements = pgTable('entitlements', {
  id: text('id').primaryKey(),
  user_id: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  plan: text('plan').notNull(),
  status: text('status').notNull(),
  bt_allowance_bytes: doublePrecision('bt_allowance_bytes').notNull(),
  ac_allowance: integer('ac_allowance').notNull(),
  period_start: timestamp('period_start', { withTimezone: true }).notNull(),
  period_end: timestamp('period_end', { withTimezone: true }).notNull(),
  external_sub_id: text('external_sub_id'),
  created_at: timestamp('created_at', { withTimezone: true }).notNull(),
  updated_at: timestamp('updated_at', { withTimezone: true }).notNull(),
});

export const usageLedger = pgTable('usage_ledger', {
  id: text('id').primaryKey(),
  user_id: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  kind: text('kind').notNull(),
  amount: integer('amount').notNull(),
  provider: text('provider'),
  model: text('model'),
  request_id: text('request_id'),
  created_at: timestamp('created_at', { withTimezone: true }).notNull(),
}, (table) => ({
  userKind: index('usage_ledger_user_kind').on(table.user_id, table.kind, table.created_at),
}));

export const providerPrices = pgTable('provider_prices', {
  version: text('version').notNull(),
  provider: text('provider').notNull(),
  model: text('model').notNull(),
  in_miss_micro_usd: integer('in_miss_micro_usd').notNull(),
  out_micro_usd: integer('out_micro_usd').notNull(),
  cache_micro_usd: integer('cache_micro_usd').notNull(),
  effective_from: timestamp('effective_from', { withTimezone: true }).notNull(),
}, (table) => ({
  pk: primaryKey({ columns: [table.version, table.provider, table.model] }),
}));

/* CREDITS_PLAN §9.1 — independent AC credit pack ledger. One payment order =
   one grant (UNIQUE order_id). Does not reset with subscription periods. */
export const automations = pgTable('automations', {
  id: text('id').primaryKey(),
  owner_id: text('owner_id').notNull().default('usr_local'),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  category: text('category').notNull().default('gsc_pipeline'),
  trigger: text('trigger').notNull().default('schedule'),
  cron_expr: text('cron_expr').notNull().default(''),
  schedule_label: text('schedule_label').notNull().default(''),
  target_cluster_id: text('target_cluster_id'),
  instruction: text('instruction').notNull(),
  status: text('status').notNull().default('active'),
  last_run_at: timestamp('last_run_at', { withTimezone: true }),
  proposal_count: integer('proposal_count').notNull().default(0),
  created_at: timestamp('created_at', { withTimezone: true }).notNull(),
  updated_at: timestamp('updated_at', { withTimezone: true }).notNull(),
}, (t) => [index('automations_owner_idx').on(t.owner_id, t.created_at)]);

export const automationRuns = pgTable('automation_runs', {
  id: text('id').primaryKey(),
  automation_id: text('automation_id').notNull().references(() => automations.id, { onDelete: 'cascade' }),
  owner_id: text('owner_id').notNull().default('usr_local'),
  trigger: text('trigger').notNull(),
  status: text('status').notNull().default('running'),
  steps: text('steps').notNull().default('[]'),
  summary: text('summary').notNull().default(''),
  proposal_id: text('proposal_id'),
  error: text('error').notNull().default(''),
  started_at: timestamp('started_at', { withTimezone: true }).notNull(),
  finished_at: timestamp('finished_at', { withTimezone: true }),
}, (t) => [index('automation_runs_auto_idx').on(t.automation_id, t.started_at)]);

export const shareLinks = pgTable('share_links', {
  id: text('id').primaryKey(),
  token_hash: text('token_hash').notNull().unique(),
  cluster_id: text('cluster_id').notNull().references(() => clusters.id, { onDelete: 'cascade' }),
  owner_id: text('owner_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  expires_at: timestamp('expires_at', { withTimezone: true }).notNull(),
  revoked_at: timestamp('revoked_at', { withTimezone: true }),
  access_count: integer('access_count').notNull().default(0),
  last_access_at: timestamp('last_access_at', { withTimezone: true }),
  created_at: timestamp('created_at', { withTimezone: true }).notNull(),
}, (table) => ({
  byCluster: index('share_links_cluster').on(table.cluster_id, table.created_at),
}));

export const chordIdentities = pgTable('chord_identities', {
  subject: text('subject').primaryKey(),
  user_id: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  created_at: timestamp('created_at', { withTimezone: true }).notNull(),
  updated_at: timestamp('updated_at', { withTimezone: true }).notNull(),
});

export const creditPacks = pgTable('credit_packs', {
  id: text('id').primaryKey(),
  user_id: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  order_id: text('order_id').notNull().references(() => paymentOrders.id, { onDelete: 'restrict' }).unique(),
  granted_ac: integer('granted_ac').notNull(),
  used_ac: integer('used_ac').notNull().default(0),
  status: text('status').notNull().default('active'),
  created_at: timestamp('created_at', { withTimezone: true }).notNull(),
  updated_at: timestamp('updated_at', { withTimezone: true }).notNull(),
}, (table) => ({
  userStatus: index('credit_packs_user_status').on(table.user_id, table.status),
}));

export const schema = { items, itemContent, relations, events, contexts, contextMembers, clusters, clusterMembers, proposals, sources, users, shares, clusterShareEvents, tagDefinitions, tagValues, idempotencyKeys, sourceSnapshots, captureTasks, spatialLayouts, outlineNodes, schedules, metaGroups, metaTagGroups, assignmentParams, itemMetaParams, oauthTokens, paymentOrders, paymentWebhookEvents, entitlements, usageLedger, providerPrices, creditPacks, chordIdentities, shareLinks, automations, automationRuns };
