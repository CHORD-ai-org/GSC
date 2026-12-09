export const PROPOSAL_KINDS = [
  'semantic_name',
  'classification',
  'meta_tag',
  'pending_definition',
  'association',
  'cluster',
  'dedupe',
  'metadata',
  /* G10 M3：项目定义（一句话目标 + 边界 + 3 条能力问题），接受后落成 CQ 与项目定义卡 */
  'project_brief',
  /* G10 M4：实体地图（实体 + 关系），接受后落成 object.concept/decision 与关系边 */
  'entity_map',
  /* G2 (D-162 P0)：来源内容变更 → 更新提案（不建重复条目、不覆盖历史） */
  'source_update',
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
  /** SEMANTIC_TITLE_PLAN: outline node path for node-scoped semantic_name titles. */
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
  /** META_TAG_V1: tag definition id (kind='meta_tag'). */
  related_definition_id?: string;
  /** SEMANTIC_TITLE_PLAN: outline node path for node-scoped semantic_name titles. */
  target_path?: string;
  proposed_value: string;
  rationale?: string;
  source?: ProposalSource;
};

export type ResolveProposalBody = {
  status: 'accepted' | 'rejected';
};

function nonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

export function isProposalKind(value: unknown): value is ProposalKind {
  return typeof value === 'string' && (PROPOSAL_KINDS as readonly string[]).includes(value);
}

/** Kinds whose acceptance writes data today (D-054). The rest are review-marked only. */
export function isApplicableProposalKind(kind: ProposalKind): boolean {
  return kind === 'semantic_name' || kind === 'association' || kind === 'cluster' || kind === 'project_brief' || kind === 'entity_map' || kind === 'source_update' || kind === 'dedupe';
}

export function validateCreateProposalBody(value: unknown): value is CreateProposalBody {
  if (typeof value !== 'object' || value === null) return false;
  const b = value as Record<string, unknown>;
  return isProposalKind(b.kind)
    && nonEmptyString(b.target_id)
    && nonEmptyString(b.proposed_value)
    && (b.related_id === undefined || typeof b.related_id === 'string')
    && (b.related_definition_id === undefined || typeof b.related_definition_id === 'string')
    && (b.rationale === undefined || typeof b.rationale === 'string')
    && (b.source === undefined || (PROPOSAL_SOURCES as readonly string[]).includes(b.source as string));
}

export function validateResolveProposalBody(value: unknown): value is ResolveProposalBody {
  if (typeof value !== 'object' || value === null) return false;
  return (value as Record<string, unknown>).status === 'accepted' || (value as Record<string, unknown>).status === 'rejected';
}
