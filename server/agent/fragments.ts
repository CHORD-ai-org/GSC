/**
 * G4_EXEC_PLAN G4A-1：画像碎片装配器（GET /api/profile/fragments，只读现算）。
 * 碎片=画像的一条断言（三字段：结论/来源/置信）；五类=trait/experience/expertise/ask/
 * placeholder（维度组零 confirmed → 虚线占位=诚实设计）。零新表零 JSONB。
 */
import type { Database } from '../persistence/client.ts';
import { listTagDefinitions, listTagValues, listMetaGroups } from '../repo/tags.ts';
import { metaTagGroups } from '../persistence/schema.ts';
import { inArray, type SQL } from 'drizzle-orm';
import { overviewFeed, overviewStats } from '../repo/overview.ts';

export type ProfileFragment = {
  id: string;
  kind: 'trait' | 'experience' | 'expertise' | 'ask' | 'placeholder';
  dimension: string;
  conclusion: string;
  sources: number;
  confidence: 'confirmed' | 'inferred';
  event_at: string | null;
  /** G4B：证据链下钻——支撑此断言的来源条目 id（L3 用）。 */
  source_ids: string[];
};

export type FragmentsResponse = { fragments: ProfileFragment[]; generated_at: string };

function verbZh(action: string): string {
  const map: Record<string, string> = {
    created: '写下了', updated: '更新了', viewed: '查看了', archived: '归档了', restored: '找回了', renamed: '改名了',
  };
  return map[action] ?? '动了动';
}

export async function buildProfileFragments(
  db: Database,
  scope: { visibleItemIds?: Set<string> | null; itemPredicate?: SQL | null } = {},
): Promise<FragmentsResponse> {
  const defs = await listTagDefinitions(db);
  const defById = new Map(defs.map((d) => [d.id, d]));
  const groups = await listMetaGroups(db);
  const groupByKey = new Map(groups.map((g) => [g.key, g]));
  /* 维度归属：definition → 组 key（meta_tag_groups 边）。 */
  const profileGroupIds = [groupByKey.get('用户画像')?.id, groupByKey.get('个人经历')?.id].filter(Boolean) as string[];
  const edges = profileGroupIds.length
    ? await db.select({ tag_id: metaTagGroups.tag_id, group_id: metaTagGroups.group_id }).from(metaTagGroups).where(inArray(metaTagGroups.group_id, profileGroupIds))
    : [];
  const defGroup = new Map(edges.map((e) => [e.tag_id, e.group_id]));
  const experienceDefs = new Set(edges.filter((e) => e.group_id === groupByKey.get('个人经历')?.id).map((e) => e.tag_id));

  /* C1：碎片来自标签值，标签值挂在条目上——先按条目可见性收窄，再装配。 */
  const values = (await listTagValues(db, {})).filter((v) =>
    v.confirmed && (!scope.visibleItemIds || scope.visibleItemIds.has(v.item_id)));
  /* sources=同 definition 下 confirmed 值数（证据广度代理）；source_ids=承载条目（证据链）。 */
  const perDef = new Map<string, number>();
  const perDefItems = new Map<string, Set<string>>();
  for (const v of values) {
    perDef.set(v.definition_id, (perDef.get(v.definition_id) ?? 0) + 1);
    if (!perDefItems.has(v.definition_id)) perDefItems.set(v.definition_id, new Set());
    perDefItems.get(v.definition_id)!.add(v.item_id);
  }
  const allSourceIds = [...new Set(values.map((v) => v.item_id))].slice(0, 8);

  const fragments: ProfileFragment[] = [];
  for (const v of values) {
    const def = defById.get(v.definition_id);
    if (!def || !defGroup.has(v.definition_id)) continue; // 只装用户画像/个人经历两组
    const isExpertise = /专长|expertise/i.test(def.name);
    fragments.push({
      id: v.id,
      kind: experienceDefs.has(v.definition_id) ? 'experience' : isExpertise ? 'expertise' : 'trait',
      dimension: def.name,
      conclusion: v.value,
      sources: perDef.get(v.definition_id) ?? 1,
      confidence: 'confirmed',
      event_at: v.created_at,
      source_ids: [...(perDefItems.get(v.definition_id) ?? [])].slice(0, 8),
    });
  }

  /* ask 卡四问（user 级装配：实况+叙事+推断，严格标注）。 */
  const stats = await overviewStats(db, { itemPredicate: scope.itemPredicate ?? null });
  const feed = await overviewFeed(db, 3, { itemPredicate: scope.itemPredicate ?? null });
  fragments.push(
    {
      id: 'ask_info',
      kind: 'ask',
      dimension: '这是什么',
      conclusion: `你的画像锚点：已确认 ${fragments.length} 条断言，来自 ${perDef.size} 个维度。`,
      sources: fragments.length,
      confidence: 'confirmed',
      event_at: null,
      source_ids: allSourceIds,
    },
    {
      id: 'ask_trajectory',
      kind: 'ask',
      dimension: '何以至此',
      conclusion: feed.length > 0 ? feed.map((f) => `${f.actor === 'user' ? '你' : 'Agent'}${verbZh(f.verb)}「${f.target_title}」`).join('；') : '还没有活动轨迹。',
      sources: feed.length,
      confidence: 'confirmed',
      event_at: feed[0]?.at ?? null,
      source_ids: [],
    },
    {
      id: 'ask_vision',
      kind: 'ask',
      dimension: '何往',
      conclusion: stats.today_items + stats.today_proposals > 0
        ? '近期仍在活跃记录，方向随记录生长。'
        : '近期平静，方向未定。',
      sources: stats.days.reduce((n, d) => n + d.count, 0),
      confidence: 'inferred',
      event_at: null,
      source_ids: [],
    },
  );
  const posValues = values.filter((v) => v.definition_id === 'tag_user_profile');
  const positions = posValues.map((v) => v.value);
  fragments.push({
    id: 'ask_position',
    kind: 'ask',
    dimension: '立场/偏好',
    conclusion: positions.length > 0 ? positions.join('；') : '无 confirmed 标注——不断言。',
    sources: positions.length,
    confidence: positions.length > 0 ? 'confirmed' : 'inferred',
    event_at: null,
    source_ids: posValues.map((v) => v.item_id),
  });

  /* placeholder：维度组零 confirmed → 虚线占位（诚实设计）。 */
  for (const key of ['用户画像', '个人经历']) {
    const g = groupByKey.get(key);
    if (!g) continue;
    const has = edges.some((e) => e.group_id === g.id && perDef.has(e.tag_id));
    if (!has) {
      fragments.push({
        id: `placeholder_${g.id}`,
        kind: 'placeholder',
        dimension: g.name,
        conclusion: '这里我还不了解你——去采集或校准，碎片会长出来。',
        sources: 0,
        confidence: 'inferred',
        event_at: null,
        source_ids: [],
      });
    }
  }

  return { fragments, generated_at: new Date().toISOString() };
}
