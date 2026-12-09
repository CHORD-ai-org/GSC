import { INPUT_LIMITS } from './api.ts';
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
  /* G10：能力问题——项目要能回答什么（CQ4OE 的 competency question）。 */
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

export const ITEM_LABELS: Record<ItemType, string> = {
  'raw.document': 'Document',
  'raw.message': 'Message',
  'raw.evidence': 'Evidence',
  'raw.filecontent': 'File content',
  'object.concept': 'Concept',
  'object.hypothesis': 'Hypothesis',
  'object.methodology': 'Methodology',
  'object.decision': 'Decision',
  'object.evidencereference': 'Evidence reference',
  'object.competency_question': 'Competency question',
};

export const ITEM_GLYPHS: Record<ItemType, string> = {
  'raw.document': 'DO',
  'raw.message': 'MS',
  'raw.evidence': 'EV',
  'raw.filecontent': 'FI',
  'object.concept': 'CO',
  'object.hypothesis': 'HY',
  'object.methodology': 'ME',
  'object.decision': 'DE',
  'object.competency_question': 'CQ',
  'object.evidencereference': 'ER',
};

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
  /** G10 M4：实体类别（person / system / concept）。只有 object.concept 用；decision 用类型本身区分。 */
  entity_kind?: string;
  /** D-128：资产条目——原文件字节数（字符串存，读时 Number()）。 */
  file_size?: string;
  /** D-128：资产条目——原件状态 kept / discarded；空 = 无原文件。 */
  original_state?: string;
  reasoning?: string;
  name?: string;
  steps?: string;
  intended_use?: string;
  statement?: string;
  alternatives?: string;
  consequences?: string;
  source_item_id?: string;
  /* object.competency_question */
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
  fields?: ItemFields;
};

export type UpdateItemBody = {
  /** C5：可选严格乐观锁。带上就按版本校验，不带则服务端重试保 last-write-wins。 */
  expected_version?: number;
  title?: string;
  domain?: Domain;
  origin?: Origin;
  source_label?: string;
  status?: Status;
  fields?: ItemFields;
};

const requiredByType: Record<ItemType, readonly (keyof ItemFields)[]> = {
  'raw.document': ['content_text'],
  'raw.message': ['content_text', 'author'],
  'raw.evidence': ['content_text', 'locator'],
  /* D-128：视觉资产没有逐字文本，content_text 改为可选；filename 仍必填（来源可追溯）。 */
  'raw.filecontent': ['filename'],
  'object.concept': ['definition'],
  'object.hypothesis': ['claim'],
  'object.methodology': ['name', 'steps'],
  'object.decision': ['statement', 'reasoning'],
  'object.evidencereference': ['claim', 'source_item_id'],
  'object.competency_question': ['question'],
};

const editableRawFields = new Set<string>(['source_label']);

export function isItemType(value: unknown): value is ItemType {
  return typeof value === 'string' && (ITEM_TYPES as readonly string[]).includes(value);
}

export function isObjectType(type: ItemType): boolean {
  return (OBJECT_TYPES as readonly string[]).includes(type);
}

export function statusesFor(type: ItemType): readonly Status[] {
  return isObjectType(type) ? OBJECT_STATUSES : RAW_STATUSES;
}

export function defaultStatus(type: ItemType): Status {
  return statusesFor(type)[0];
}

export function requiredFieldsFor(type: ItemType): readonly (keyof ItemFields)[] {
  return requiredByType[type];
}

export function editableFieldsFor(type: ItemType): readonly (keyof ItemFields)[] {
  return isObjectType(type)
    ? Object.keys(requiredByType[type]).length > 0
      ? (Object.keys(fieldsForType(type)) as (keyof ItemFields)[])
      : []
    : [];
}

export function fieldsForType(type: ItemType): ItemFields {
  const groups: Record<ItemType, ItemFields> = {
    'raw.document': { content_text: '', author: '', locator: '', captured_at: '' },
    'raw.message': { content_text: '', author: '', captured_at: '' },
    'raw.evidence': { content_text: '', locator: '', measured_at: '' },
    /* D-128：资产条目额外记大小与原件状态。 */
    'raw.filecontent': { filename: '', content_text: '', storage_ref: '', mime_type: '', file_size: '', original_state: '' },
    /* G10 M4：entity_kind 只允许写，不要求填（人/系统/概念用来区分，decision 用类型本身）。 */
    'object.concept': { definition: '', notes: '', entity_kind: '' },
    'object.hypothesis': { claim: '', reasoning: '', notes: '' },
    'object.methodology': { name: '', steps: '', intended_use: '', notes: '' },
    'object.decision': { statement: '', reasoning: '', alternatives: '', consequences: '', notes: '' },
    'object.evidencereference': { claim: '', source_item_id: '', locator: '', notes: '' },
    'object.competency_question': { question: '', axis: '', done_looks_like: '', notes: '' },
  };
  return groups[type];
}

export function fieldKeysFor(type: ItemType): readonly (keyof ItemFields)[] {
  return Object.keys(fieldsForType(type)) as (keyof ItemFields)[];
}

export function isItemFields(value: unknown): value is ItemFields {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  // O1-2: field values are capped (INPUT_LIMITS.fieldValue)
  return Object.values(value as Record<string, unknown>).every(
    (v) => v === undefined || (typeof v === 'string' && v.length <= INPUT_LIMITS.fieldValue),
  );
}

function withinLimit(v: unknown, max: number): boolean {
  return v === undefined || (typeof v === 'string' && v.length <= max);
}

function nonEmpty(v: unknown): boolean {
  return typeof v === 'string' && v.trim().length > 0;
}

export function validateCreateItemBody(value: unknown): value is CreateItemBody {
  if (typeof value !== 'object' || value === null) return false;
  const b = value as Record<string, unknown>;
  if (!isItemType(b.type) || !nonEmpty(b.title)) return false;
  if (typeof b.title !== 'string' || b.title.length > INPUT_LIMITS.title) return false;
  if (!withinLimit(b.source_label, INPUT_LIMITS.title)) return false;
  if (b.domain !== undefined && !(DOMAINS as readonly string[]).includes(b.domain as string)) return false;
  if (b.origin !== undefined && !(ORIGINS as readonly string[]).includes(b.origin as string)) return false;
  if (b.source_label !== undefined && typeof b.source_label !== 'string') return false;
  if (b.fields !== undefined && !isItemFields(b.fields)) return false;
  const fields = (b.fields ?? {}) as ItemFields;
  return requiredFieldsFor(b.type).every((key) => nonEmpty(fields[key]));
}

export function validateUpdateItemBody(value: unknown): value is UpdateItemBody {
  if (typeof value !== 'object' || value === null) return false;
  const b = value as Record<string, unknown>;
  if (b.title !== undefined && !nonEmpty(b.title)) return false;
  if (typeof b.title === 'string' && b.title.length > INPUT_LIMITS.title) return false;
  if (!withinLimit(b.source_label, INPUT_LIMITS.title)) return false;
  if (b.domain !== undefined && !(DOMAINS as readonly string[]).includes(b.domain as string)) return false;
  if (b.origin !== undefined && !(ORIGINS as readonly string[]).includes(b.origin as string)) return false;
  if (b.source_label !== undefined && typeof b.source_label !== 'string') return false;
  if (b.status !== undefined && !(RAW_STATUSES as readonly string[]).includes(b.status as string)
    && !(OBJECT_STATUSES as readonly string[]).includes(b.status as string)) return false;
  if (b.fields !== undefined && !isItemFields(b.fields)) return false;
  return true;
}

export function itemTextForFilter(item: ItemDTO): string {
  return [
    item.id,
    item.title,
    item.type,
    item.domain,
    item.source_label,
    ...Object.values(item.fields),
  ]
    .filter((v): v is string => typeof v === 'string')
    .join(' ')
    .toLowerCase();
}

export function isRawType(type: ItemType): boolean {
  return !isObjectType(type);
}

export function editableMetadataForRaw(): readonly 'source_label'[] {
  return ['source_label'] as const;
}

export function editableFieldsForUpdate(type: ItemType): readonly (keyof ItemFields)[] {
  return isObjectType(type) ? fieldKeysFor(type) : [];
}

export { editableRawFields };
