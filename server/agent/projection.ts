/**
 * AGENT_ACCESS_DESIGN MA-2：画像投影（L3 读取面）——G6 口径：投影层不新增存储，
 * items/relations/events/tag_values 现算；四问中 vision/position 必须带推断/仅 confirmed
 * 标注；boundary 契约件（coverage 三档/freshness/scope）=「哪些问题答不了」如实告知。
 */
import type { Database } from '../persistence/client.ts';
import { getCluster } from '../repo/clusters.ts';
import { listItems } from '../repo/items.ts';
import { listRelationsForItems } from '../repo/relations.ts';
import { listEventsForItems } from '../repo/events.ts';
import { listTagValues } from '../repo/tags.ts';

export type ProfileProjection = {
  id: string;
  title: string;
  description: string;
  four_asks: {
    info: string;
    trajectory: string[];
    vision: { value: string; note: 'inferred' };
    position: { values: string[]; note: 'confirmed_only' } | { values: null; note: 'no_confirmed_tags' };
  };
  members: { id: string; title: string; type: string }[];
  relations: { kind: string; to: string }[];
  boundary: {
    coverage: { strong: string[]; thin: string[]; absent: string[] };
    freshness: { last_event_at: string | null; stale: boolean };
    scope: { visible: 'owner' | 'shared'; hidden_counts: number };
  };
};

/** E5: one projection implementation for ANY scope (cluster or context).
    No new storage — same four asks + boundary contract for both read faces. */
export type ProjectionScope = { id: string; title: string; description: string; memberIds: string[] };

export async function buildScopeProjection(db: Database, scope: ProjectionScope): Promise<ProfileProjection> {
  const { id, title, description, memberIds } = scope;
  const all = await listItems(db);
  const members = all.filter((i) => memberIds.includes(i.id));

  /* trajectory：成员事件升序（narrate 同源语义，服务端简版动词映射）。 */
  const evs = await listEventsForItems(db, memberIds.slice(0, 100), { limit: 200 });
  const sorted = [...evs].sort((a, b) => a.at.localeCompare(b.at));
  const trajectory = sorted.slice(-6).map((e) => {
    const who = e.actor === 'user' ? '用户' : 'Agent';
    const title = members.find((m) => m.id === e.item_id)?.title ?? '（已删除条目）';
    return `${e.at.slice(0, 10)} ${who}${verbZh(e.action)}「${title}」`;
  });

  /* relations：成员间/对外关系（前 12）。 */
  const rels = await listRelationsForItems(db, memberIds.slice(0, 100));
  const relations = rels.slice(0, 12).map((r) => ({ kind: r.kind, to: r.to_id ?? '' }));

  /* position：仅 confirmed 标注可断言。 */
  const valueRows = await Promise.all(memberIds.slice(0, 50).map((id) => listTagValues(db, { itemId: id })));
  const confirmed = valueRows.flat().filter((v) => v.confirmed).map((v) => v.value).slice(0, 12);
  const position = confirmed.length > 0
    ? ({ values: confirmed, note: 'confirmed_only' } as const)
    : ({ values: null, note: 'no_confirmed_tags' } as const);

  /* boundary */
  const lastAt = sorted.length > 0 ? sorted[sorted.length - 1].at : null;
  const stale = lastAt ? Date.now() - new Date(lastAt).getTime() > 14 * 86400_000 : true;
  const strong = members.filter((m) => evs.filter((e) => e.item_id === m.id).length >= 2).map((m) => m.title).slice(0, 5);
  const thin = members.filter((m) => !strong.includes(m.title)).map((m) => m.title).slice(0, 5);

  return {
    id,
    title,
    description,
    four_asks: {
      info: description || `「${title}」是一个由 ${members.length} 个成员组成的主题单元。`,
      trajectory,
      vision: {
        value: lastAt && !stale
          ? `近两周仍有活动（最近 ${lastAt.slice(0, 10)}），动向围绕「${members[0]?.title ?? title}」展开`
          : '近期无新活动，方向不明',
        note: 'inferred',
      },
      position,
    },
    members: members.map((m) => ({ id: m.id, title: m.title, type: m.type })),
    relations,
    boundary: {
      coverage: {
        strong,
        thin,
        absent: ['本单元成员之外的领域不在此断言——请用 gsc_search 或查询其他 cluster'],
      },
      freshness: { last_event_at: lastAt, stale },
      scope: { visible: 'owner', hidden_counts: 0 },
    },
  };
}

function verbZh(action: string): string {
  const map: Record<string, string> = {
    created: '写下了', updated: '更新了', viewed: '查看了', archived: '归档了', restored: '找回了', renamed: '改名了',
  };
  return map[action] ?? '动了动';
}


/** Cluster view (existing consumer). */
export async function buildClusterProjection(db: Database, clusterId: string): Promise<ProfileProjection | undefined> {
  const cluster = await getCluster(db, clusterId);
  if (!cluster) return undefined;
  const memberIds = 'member_ids' in cluster ? (cluster as { member_ids?: string[] }).member_ids ?? [] : [];
  return buildScopeProjection(db, {
    id: cluster.id, title: cluster.title, description: cluster.description, memberIds,
  });
}

/** Context view — same four-asks/boundary JSON shape as cluster (E5). */
export async function buildContextProjection(db: Database, contextId: string): Promise<ProfileProjection | undefined> {
  const { getContext } = await import('../repo/contexts.ts');
  const ctx = await getContext(db, contextId);
  if (!ctx) return undefined;
  return buildScopeProjection(db, {
    id: ctx.id, title: ctx.title, description: ctx.purpose || ctx.subject, memberIds: ctx.member_ids ?? [],
  });
}
