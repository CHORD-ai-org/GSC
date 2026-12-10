/**
 * adapters/relation.ts — `RelationDTO` ↔ 前端 `ItemRelation`（FI-2b）。
 *
 * 前端 `ItemRelation` 只有 `{targetId,label}`；FI-2b 给它补了可选 `kind` 以承载
 * 后端的 9 种关系类型（见 types/gsc.ts）。`note` 与 `label` 互转。
 */
import type { RelationDTO, CreateRelationBody, RelationKind } from '../api/contracts';
import type { ItemRelation } from '../types/gsc';
import { RELATION_KIND_LABEL } from './item.ts';

/** 把一条关系投影成「从某一端看出去」的前端形态。 */
export function relationFromDto(dto: RelationDTO, perspective: 'from' | 'to' = 'from'): ItemRelation {
  const targetId = perspective === 'from' ? dto.to_id : dto.from_id;
  return {
    targetId,
    label: dto.note || RELATION_KIND_LABEL[dto.kind],
    kind: dto.kind,
  };
}

export function itemRelationToCreateBody(
  fromId: string,
  rel: ItemRelation,
  opts: { createdBy?: CreateRelationBody['created_by'] } = {},
): CreateRelationBody {
  return {
    kind: (rel.kind ?? 'related_to') as RelationKind,
    from_id: fromId,
    to_id: rel.targetId,
    note: rel.label || undefined,
    ...(opts.createdBy ? { created_by: opts.createdBy } : {}),
  };
}
