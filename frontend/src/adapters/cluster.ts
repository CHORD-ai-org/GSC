/**
 * adapters/cluster.ts — `ClusterDetailDTO` ↔ 前端 `Cluster`（FI-2b）。
 *
 *   - `name` ↔ `title`；`definition` ↔ `description`；`itemIds` ↔ `member_ids`。
 *   - `symbol`/`tintHex`/`darkTintHex` 后端无 → 由 id 稳定派生（展示用）。
 *   - `members`：后端 owner_id + shares（ShareRole）→ 前端 UserRole。
 *   - `questions`（能力问题）由 CQ 条目装配，通过 side 传入。
 *   - `homeStyle` 后端无（A5 待定），通过 side 传入。
 */
import type { ClusterDetailDTO, UpdateClusterBody, ShareRole } from '../api/contracts';
import type {
  CapabilityQuestion,
  Cluster,
  ClusterMember,
  Item,
  ProjectHomeStyle,
  UserRole,
} from '../types/gsc';
import { pickFrom } from './util.ts';

const SYMBOLS: readonly Cluster['symbol'][] = [
  'mattress',
  'agent',
  'workflow',
  'novbee',
  'course',
  'default',
];

const TINTS = ['#4F7DFF', '#7C63FF', '#17C3C3', '#EC4899', '#F5A623', '#2FBF71'] as const;

export function symbolForId(id: string): Cluster['symbol'] {
  return pickFrom(SYMBOLS, id);
}

export function tintForId(id: string): string {
  return pickFrom(TINTS, id);
}

/** 深色变体：简单压暗，供项目顶部用。 */
export function darkTintForId(id: string): string {
  const hex = tintForId(id).replace('#', '');
  const r = Math.round(parseInt(hex.slice(0, 2), 16) * 0.7);
  const g = Math.round(parseInt(hex.slice(2, 4), 16) * 0.7);
  const b = Math.round(parseInt(hex.slice(4, 6), 16) * 0.7);
  return `#${[r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('')}`;
}

export function shareRoleToUserRole(role: ShareRole): UserRole {
  if (role === 'view') return 'viewer';
  return 'editor';
}

export type ClusterSideData = {
  members?: ClusterMember[];
  questions?: CapabilityQuestion[];
  selectedSourceIds?: string[];
  needsRecompute?: boolean;
  sharedPublic?: boolean;
  homeStyle?: ProjectHomeStyle;
};

export function clusterFromDto(dto: ClusterDetailDTO, side: ClusterSideData = {}): Cluster {
  const members =
    side.members ??
    (dto.owner_id ? [{ userId: dto.owner_id, role: 'owner' as UserRole }] : []);
  return {
    id: dto.id,
    name: dto.title,
    definition: dto.description,
    symbol: symbolForId(dto.id),
    tintHex: tintForId(dto.id),
    darkTintHex: darkTintForId(dto.id),
    members,
    itemIds: dto.member_ids ?? [],
    selectedSourceIds: side.selectedSourceIds ?? [],
    needsRecompute: side.needsRecompute ?? false,
    questions: side.questions ?? [],
    sharedPublic: side.sharedPublic ?? false,
    lastTouchedAt: dto.updated_at,
    homeStyle: side.homeStyle,
  };
}

export function clusterToUpdateBody(c: Cluster): UpdateClusterBody {
  return { title: c.name, description: c.definition };
}

/** 由 CQ 条目 + 支撑材料 id 装配一条能力问题（FI-2d 会接 `/api/relations`）。 */
export function capabilityQuestionFromItem(item: Item, supportingItemIds: string[]): CapabilityQuestion {
  return {
    id: item.id,
    axis: item.axis ?? '信息',
    prompt: item.title,
    supportingItemIds,
    answerSummary: item.summary,
  };
}
