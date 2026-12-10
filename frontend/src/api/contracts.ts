/**
 * contracts.ts — GSC API v1 契约的**前端镜像**（FI-2a）。
 *
 * ⚠️ 这不是第二真源。唯一真源是仓库根的 `API_CONTRACT.md` 与 `src/lib/*.ts`。
 * 本文件是 `src/lib/{api,items,relations,events,contexts,clusters,proposals}.ts`
 * 的快照，供新前端（`frontend/`）独立消费。契约变更时**必须同步本文件**；
 * FI-7 收口时考虑去重（抽共享包）。
 */

/* ── 错误契约（镜像 src/lib/api.ts） ───────────────────────────── */

export type ApiErrorKind =
  | 'contract'
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'method_not_allowed'
  | 'conflict'
  | 'duplicate'
  | 'payload_too_large'
  | 'rate_limited'
  | 'db_unavailable'
  | 'internal';

export type ApiError = {
  ok: false;
  kind: ApiErrorKind;
  message: string;
  retryable: boolean;
};

/** 输入上限（O1-2），镜像 src/lib/api.ts。 */
export const INPUT_LIMITS = {
  title: 512,
  shortText: 2000,
  fieldValue: 65536,
  longText: 8000,
  scope: 200,
} as const;

/* ── 条目 Item（镜像 src/lib/items.ts） ─────────────────────────── */

export const RAW_TYPES = [
  'raw.document',
  'raw.message',
  'raw.evidence',
  'raw.filecontent',
] as const;

export const OBJECT_TYPES = [
  'object.concept',
  'object.hypothesis',
  'object.methodology',
  'object.decision',
  'object.evidencereference',
  'object.competency_question',
] as const;

export const ITEM_TYPES = [...RAW_TYPES, ...OBJECT_TYPES] as const;
export type ItemType = (typeof ITEM_TYPES)[number];
export type RawType = (typeof RAW_TYPES)[number];
export type ObjectType = (typeof OBJECT_TYPES)[number];

export const DOMAINS = ['knowledge', 'work', 'user', 'coworker', 'artifact'] as const;
export type Domain = (typeof DOMAINS)[number];
export const ORIGINS = ['user', 'import', 'agent'] as const;
export type Origin = (typeof ORIGINS)[number];
export const RAW_STATUSES = ['active', 'archived'] as const;
export const OBJECT_STATUSES = ['draft', 'active', 'superseded', 'outdated'] as const;
export type Status = (typeof RAW_STATUSES)[number] | (typeof OBJECT_STATUSES)[number];

export type ItemFields = {
  content_text?: string;
  author?: string;
  locator?: string;
  filename?: string;
  storage_ref?: string;
  mime_type?: string;
  captured_at?: string;
  measured_at?: string;
  definition?: string;
  notes?: string;
  claim?: string;
  entity_kind?: string;
  file_size?: string;
  original_state?: string;
  reasoning?: string;
  name?: string;
  steps?: string;
  intended_use?: string;
  statement?: string;
  alternatives?: string;
  consequences?: string;
  source_item_id?: string;
  question?: string;
  axis?: string;
  done_looks_like?: string;
};

export type ItemDTO = {
  id: string;
  type: ItemType;
  title: string;
  domain: Domain;
  origin: Origin;
  source_label: string;
  status: Status;
  /** C5：乐观锁版本。PATCH 带上它即严格校验，冲突返回 409。 */
  version: number;
  created_at: string;
  updated_at: string;
  fields: ItemFields;
};

export type CreateItemBody = {
  type: ItemType;
  title: string;
  domain: Domain;
  origin: Origin;
  source_label?: string;
  /**
   * 创建时也能带初始状态：后端 `isItemBody` 已接受（合法枚举内），
   * 前端用它表达「心智草稿(draft) / 正常(active)」。此前契约漏写，导致适配层编译不过。
   */
  status?: Status;
  fields?: ItemFields;
};

export type UpdateItemBody = {
  expected_version?: number;
  title?: string;
  domain?: Domain;
  origin?: Origin;
  source_label?: string;
  status?: Status;
  fields?: ItemFields;
};

/* ── 关系 Relation（镜像 src/lib/relations.ts） ─────────────────── */

export const RELATION_KINDS = [
  'derived_from',
  'references',
  'related_to',
  'supports',
  'challenges',
  'superseded_by',
  'mentions',
  'answers',
  'attached_to',
] as const;
export type RelationKind = (typeof RELATION_KINDS)[number];

export const RELATION_CREATORS = ['user', 'agent', 'system'] as const;
export type RelationCreator = (typeof RELATION_CREATORS)[number];

export type RelationDTO = {
  id: string;
  kind: RelationKind;
  from_id: string;
  to_id: string;
  note: string;
  created_at: string;
  created_by: RelationCreator;
};

export type CreateRelationBody = {
  kind: RelationKind;
  from_id: string;
  to_id: string;
  note?: string;
  created_by?: RelationCreator;
};

/* ── 事件 Event（镜像 src/lib/events.ts） ───────────────────────── */

export type EventAction =
  | 'created'
  | 'updated'
  | 'status_changed'
  | 'relation_added'
  | 'relation_removed'
  | 'opened'
  | 'proposed'
  | 'outline_title_set';

export type EventDTO = {
  id: string;
  item_id: string;
  at: string;
  actor: 'user' | 'agent' | 'system';
  actor_id?: string | null;
  action: EventAction;
  detail: string;
};

export type Attribution = {
  user_edits: number;
  agent_edits: number;
  field_owners: Record<string, 'user' | 'agent'>;
};

/* ── 上下文 Context（镜像 src/lib/contexts.ts） ─────────────────── */

export type ContextDTO = {
  id: string;
  title: string;
  subject: string;
  scope: string;
  purpose: string;
  created_at: string;
  updated_at: string;
};

export type ContextDetailDTO = ContextDTO & { member_ids: string[] };

export type CreateContextBody = {
  title: string;
  subject: string;
  scope: string;
  purpose: string;
};

export type UpdateContextBody = Partial<CreateContextBody>;

/* ── 关联组 Cluster（镜像 src/lib/clusters.ts） ─────────────────── */

export type ClusterDTO = {
  id: string;
  title: string;
  description: string;
  owner_id: string;
  created_at: string;
  updated_at: string;
};

export type ClusterDetailDTO = ClusterDTO & { member_ids: string[] };

export type CreateClusterBody = { title: string; description?: string };
export type UpdateClusterBody = { title?: string; description?: string };

/* ── 提案 Proposal（镜像 src/lib/proposals.ts） ─────────────────── */

export const PROPOSAL_KINDS = [
  'semantic_name',
  'classification',
  'meta_tag',
  'pending_definition',
  'association',
  'cluster',
  'dedupe',
  'metadata',
  'project_brief',
  'entity_map',
] as const;
export type ProposalKind = (typeof PROPOSAL_KINDS)[number];

export const PROPOSAL_STATUSES = ['pending', 'accepted', 'rejected'] as const;
export type ProposalStatus = (typeof PROPOSAL_STATUSES)[number];

export const PROPOSAL_SOURCES = ['agent', 'detector'] as const;
export type ProposalSource = (typeof PROPOSAL_SOURCES)[number];

export type ProposalDTO = {
  id: string;
  kind: ProposalKind;
  target_id: string;
  related_id: string;
  related_definition_id?: string;
  target_path?: string;
  proposed_value: string;
  rationale: string;
  source: ProposalSource;
  status: ProposalStatus;
  created_at: string;
  resolved_at: string;
};

export type CreateProposalBody = {
  kind: ProposalKind;
  target_id: string;
  related_id?: string;
  related_definition_id?: string;
  target_path?: string;
  proposed_value: string;
  rationale?: string;
  source?: ProposalSource;
};

export type ResolveProposalBody = { status: 'accepted' | 'rejected' };

/** Kinds whose acceptance writes data today（D-054）。 */
export function isApplicableProposalKind(kind: ProposalKind): boolean {
  return (
    kind === 'semantic_name' ||
    kind === 'association' ||
    kind === 'cluster' ||
    kind === 'project_brief' ||
    kind === 'entity_map'
  );
}

/* ── 用户与共享（镜像 src/services/api.ts / server/repo/users.ts） ── */

export type UserDTO = { id: string; name: string; created_at: string };

/** 后端 scope role：view 只读 / edit 可写内容 / manage 管理成员与裁决（`add` 为遗留值，按 edit 处理）。 */
export type ShareRole = 'view' | 'edit' | 'manage';
export type ShareDTO = {
  cluster_id: string;
  user_id: string;
  name: string;
  role: ShareRole;
  created_at: string;
};
