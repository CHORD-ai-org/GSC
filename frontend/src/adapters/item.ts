/**
 * adapters/item.ts — `ItemDTO` ↔ 前端 `Item`（FI-2b）。
 *
 * 关键口径（见 FI2_DATA_BRIDGE_PLAN.md §3.1）：
 *   - `kind` 与后端 `type` 双向映射；前端 kind 扩到与后端 10 类型**双射**（含
 *     methodology / evidence_reference / evidence），不再丢后端类型。
 *   - `content` ↔ `fields.content_text`；`fields` 其余键**原样保留**（后端英文键）。
 *   - `summary` 是**展示派生**（取内容首行），后端无该字段，不落库。
 *   - `domain`：后端是受控枚举，前端种子用中文自由文本；写回时非枚举值降级为
 *     `knowledge`（有损，已在 KNOWN_ISSUES / 对账表 C 记录）。
 *   - `tags`/`clusterIds`/`relations`/`evidenceItemIds` 来自 join，通过 side 传入。
 */
import type {
  ItemDTO,
  ItemType,
  ItemFields,
  Domain,
  Origin,
  Status,
  CreateItemBody,
  UpdateItemBody,
  RelationKind,
} from '../api/contracts';
import { DOMAINS } from '../api/contracts';
import type { AxisType, Item, ItemKind, ItemRelation } from '../types/gsc';
import { deriveSummary } from './util.ts';

export const TYPE_TO_KIND: Record<ItemType, ItemKind> = {
  'raw.document': 'document',
  'raw.message': 'conversation',
  'raw.evidence': 'evidence',
  'raw.filecontent': 'file',
  'object.concept': 'concept',
  'object.hypothesis': 'hypothesis',
  'object.methodology': 'methodology',
  'object.decision': 'decision',
  'object.evidencereference': 'evidence_reference',
  'object.competency_question': 'cq',
};

export const KIND_TO_TYPE: Record<ItemKind, ItemType> = {
  document: 'raw.document',
  conversation: 'raw.message',
  evidence: 'raw.evidence',
  file: 'raw.filecontent',
  concept: 'object.concept',
  hypothesis: 'object.hypothesis',
  methodology: 'object.methodology',
  decision: 'object.decision',
  evidence_reference: 'object.evidencereference',
  cq: 'object.competency_question',
};

const SOURCE_TYPE_LABEL: Record<ItemType, string> = {
  'raw.document': '文档',
  'raw.message': '对话',
  'raw.evidence': '证据',
  'raw.filecontent': '文件',
  'object.concept': '概念',
  'object.hypothesis': '假设',
  'object.methodology': '方法',
  'object.decision': '决策',
  'object.evidencereference': '证据引用',
  'object.competency_question': '能力问题',
};

export function typeToKind(type: ItemType): ItemKind {
  return TYPE_TO_KIND[type];
}

export function kindToType(kind: ItemKind): ItemType {
  return KIND_TO_TYPE[kind];
}

export function typeCategory(type: ItemType): 'raw' | 'object' {
  return type.startsWith('raw.') ? 'raw' : 'object';
}

const AXES: readonly AxisType[] = ['信息', '轨迹', '方向', '立场'];

function asAxis(value: unknown): AxisType | undefined {
  return typeof value === 'string' && (AXES as readonly string[]).includes(value)
    ? (value as AxisType)
    : undefined;
}

/** 写回后端时把前端自由 domain 收敛到受控枚举（未知 → knowledge，有损）。 */
export function toBackendDomain(value: string): Domain {
  return (DOMAINS as readonly string[]).includes(value) ? (value as Domain) : 'knowledge';
}

export type ItemSideData = {
  tags?: string[];
  clusterIds?: string[];
  relations?: ItemRelation[];
  evidenceItemIds?: string[];
  ownerId?: string;
};

/**
 * 每种类型的「主文本」字段。后端只保留 `fieldKeysFor(type)` 内的键
 * （`server/repo/items.ts:219` 会丢弃其他键），因此正文必须写进对应键，
 * 不能一律写 `content_text` —— 否则对象条目会静默丢正文（FI-2d 实测）。
 */
const CONTENT_KEY: Record<ItemType, keyof ItemFields> = {
  'raw.document': 'content_text',
  'raw.message': 'content_text',
  'raw.evidence': 'content_text',
  'raw.filecontent': 'content_text',
  'object.concept': 'definition',
  'object.hypothesis': 'claim',
  'object.methodology': 'steps',
  'object.decision': 'statement',
  'object.evidencereference': 'claim',
  'object.competency_question': 'question',
};

export function contentKeyFor(type: ItemType): keyof ItemFields {
  return CONTENT_KEY[type];
}

function cleanFields(fields: ItemFields, type: ItemType): Record<string, string> {
  const skip = contentKeyFor(type);
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(fields)) {
    if (k === skip || k === 'content_text') continue;
    if (typeof v === 'string') out[k] = v;
  }
  return out;
}

export function itemFromDto(dto: ItemDTO, side: ItemSideData = {}): Item {
  const content = dto.fields[contentKeyFor(dto.type)] ?? '';
  return {
    id: dto.id,
    title: dto.title,
    category: typeCategory(dto.type),
    kind: typeToKind(dto.type),
    domain: dto.domain,
    axis: asAxis(dto.fields.axis),
    sourceName: dto.source_label,
    sourceType: SOURCE_TYPE_LABEL[dto.type],
    summary: deriveSummary(content),
    content,
    tags: side.tags ?? [],
    clusterIds: side.clusterIds ?? [],
    fields: cleanFields(dto.fields, dto.type),
    relations: side.relations ?? [],
    evidenceItemIds: side.evidenceItemIds ?? [],
    createdAt: dto.created_at,
    lastTouchedAt: dto.updated_at,
    authorId: side.ownerId ?? '',
    version: dto.version,
    // 后端「草稿」只存在于对象类型；raw 只有 active/archived。
    isDraft: dto.status === 'draft' ? true : undefined,
  };
}

function fieldsForWrite(item: Item): ItemFields {
  const type = kindToType(item.kind);
  const fields: ItemFields = { ...item.fields };
  if (item.axis && type === 'object.competency_question') fields.axis = item.axis;
  if (item.content) fields[contentKeyFor(type)] = item.content;
  // 避免把错误类型的正文键带到后端（后端会丢弃，但显式清理更诚实）。
  if (contentKeyFor(type) !== 'content_text') delete fields.content_text;
  return fields;
}

/** `isDraft` → 后端 status（对象可 draft；raw 只有 active/archived，无法表达草稿）。 */
function statusForWrite(item: Item): Status | undefined {
  const type = kindToType(item.kind);
  if (item.isDraft === true) return typeCategory(type) === 'object' ? 'draft' : undefined;
  if (item.isDraft === false) return 'active';
  return undefined;
}

export function itemToCreateBody(
  item: Item,
  opts: { origin?: Origin } = {},
): CreateItemBody {
  return {
    type: kindToType(item.kind),
    title: item.title,
    domain: toBackendDomain(item.domain),
    origin: opts.origin ?? 'user',
    source_label: item.sourceName || undefined,
    status: statusForWrite(item),
    fields: fieldsForWrite(item),
  };
}

export function itemToUpdateBody(
  item: Item,
  opts: { expectedVersion?: number } = {},
): UpdateItemBody {
  return {
    ...(opts.expectedVersion !== undefined
      ? { expected_version: opts.expectedVersion }
      : {}),
    title: item.title,
    domain: toBackendDomain(item.domain),
    source_label: item.sourceName,
    status: statusForWrite(item),
    fields: fieldsForWrite(item),
  };
}

/** 关系类型的中文短标（供 UI 显示，纯数据）。 */
export const RELATION_KIND_LABEL: Record<RelationKind, string> = {
  derived_from: '源自',
  references: '引用',
  related_to: '相关',
  supports: '支持',
  challenges: '驳斥',
  superseded_by: '被取代',
  mentions: '提及',
  answers: '回答',
  attached_to: '附件',
};
