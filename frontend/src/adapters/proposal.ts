/**
 * adapters/proposal.ts — `ProposalDTO` ↔ 前端 `Proposal`（FI-2b）。
 *
 * ⚠️ 两侧是**两套分类学**（见 FI2_DATA_BRIDGE_PLAN.md §3.4）：
 *   - 后端 kind（10 种）是「机器产出的语义类别」；
 *   - 前端 type（8 种）是「界面上怎么呈现/裁决」。
 * 映射是多对一。前端独有、后端无对应的 type（style / pipeline_doc / portrait / plan_patch）
 * 写回时返回 `null`，调用方必须诚实降级（不伪造后端受理）。
 */
import type { ProposalDTO, ProposalKind, ProposalStatus } from '../api/contracts';
import type { Proposal, ProposalType } from '../types/gsc';

const KIND_TO_TYPE: Record<ProposalKind, ProposalType> = {
  semantic_name: 'rename',
  classification: 'tag',
  meta_tag: 'tag',
  pending_definition: 'definition',
  association: 'group',
  cluster: 'group',
  dedupe: 'group',
  metadata: 'tag',
  project_brief: 'definition',
  entity_map: 'group',
};

/** 前端 type → 后端 kind 的**规范代表**（多对一，取最常见者）。无可写 kind 时返回 null。 */
export const TYPE_TO_KIND: Record<ProposalType, ProposalKind | null> = {
  rename: 'semantic_name',
  tag: 'meta_tag',
  group: 'association',
  definition: 'project_brief',
  style: null,
  pipeline_doc: null,
  portrait: null,
  plan_patch: null,
};

const TYPE_LABEL: Record<ProposalType, string> = {
  group: '归组',
  rename: '改名',
  tag: '打标',
  definition: '起草定义',
  style: '视觉风格',
  pipeline_doc: '标准化文档',
  portrait: '画像',
  plan_patch: '计划修改',
};

const KIND_SCOPE: Record<ProposalKind, string> = {
  semantic_name: '条目标题',
  classification: '条目分类',
  meta_tag: '标签',
  pending_definition: '新标签定义',
  association: '条目关联',
  cluster: '项目归组',
  dedupe: '重复条目',
  metadata: '条目字段',
  project_brief: '项目定义',
  entity_map: '实体与关系',
};

export function proposalKindToType(kind: ProposalKind): ProposalType {
  return KIND_TO_TYPE[kind];
}

export function proposalTypeToKind(type: ProposalType): ProposalKind | null {
  return TYPE_TO_KIND[type];
}

const CLUSTER_SCOPED: ReadonlySet<ProposalKind> = new Set(['cluster', 'association', 'project_brief']);

export function proposalFromDto(dto: ProposalDTO): Proposal {
  const type = proposalKindToType(dto.kind);
  const toCluster = CLUSTER_SCOPED.has(dto.kind);
  return {
    id: dto.id,
    type,
    typeLabel: TYPE_LABEL[type],
    title: dto.proposed_value,
    reason: dto.rationale,
    impactScope: KIND_SCOPE[dto.kind],
    targetItemId: toCluster ? undefined : dto.target_id,
    targetClusterId: toCluster ? dto.target_id : undefined,
    proposedValue: dto.proposed_value,
    status: dto.status as ProposalStatus,
    createdAt: dto.created_at,
  };
}
