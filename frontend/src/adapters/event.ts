/**
 * adapters/event.ts — `EventDTO` ↔ 前端 `TraceEvent`（FI-2b）。
 *
 * 后端 `detail` 是紧凑键值串（如 `title,fields.claim | via proposal p_1`），
 * 前端展示需要一句人话 → 这里做 humanize。actor 先用粗标签，真实姓名由 side 传入。
 */
import type { EventDTO } from '../api/contracts';
import type { ItemKind, TraceEvent } from '../types/gsc';

const ACTOR_LABEL: Record<EventDTO['actor'], string> = {
  user: '你',
  agent: 'Agent',
  system: '系统',
};

const ACTION_PHRASE: Record<EventDTO['action'], string> = {
  created: '新建了条目',
  updated: '更新了',
  status_changed: '变更了状态',
  relation_added: '建立了一条关系',
  relation_removed: '移除了一条关系',
  opened: '查看了条目',
  proposed: '提出了一条建议',
  outline_title_set: '设置了语义标题',
};

export function describeEvent(dto: EventDTO): string {
  const phrase = ACTION_PHRASE[dto.action];
  const keys = dto.detail.split('|')[0].trim();
  if (!keys) return phrase;
  if (dto.action === 'created' || dto.action === 'opened' || dto.action === 'proposed') {
    return `${phrase}${dto.detail.includes('via proposal') ? '（经提案）' : ''}`;
  }
  return `${phrase} ${keys}`;
}

export type EventSideData = {
  actorName?: string;
  sourceIcon?: ItemKind;
  clusterId?: string;
};

export function eventFromDto(dto: EventDTO, side: EventSideData = {}): TraceEvent {
  return {
    id: dto.id,
    itemId: dto.item_id,
    clusterId: side.clusterId,
    actorId: dto.actor_id ?? dto.actor,
    actorName: side.actorName ?? ACTOR_LABEL[dto.actor],
    narrative: describeEvent(dto),
    sourceIcon: side.sourceIcon ?? 'document',
    createdAt: dto.at,
  };
}
