import { and, desc, eq, inArray, or, sql, type SQL } from 'drizzle-orm';
import type { Database } from '../persistence/client.ts';
import { items, itemContent, clusters, contexts, tagDefinitions, tagValues } from '../persistence/schema.ts';
import { itemTextForFilter } from '../../src/lib/items.ts';
import { toDTO } from './items.ts';

export type SearchHit = {
  id: string;
  group: 'items' | 'objects' | 'clusters' | 'contexts';
  kind: string;
  title: string;
  snippet: string;
  updated_at: string;
};

function snippetAround(text: string, needle: string, width = 90): string {
  const idx = text.toLowerCase().indexOf(needle.toLowerCase());
  if (idx < 0) return text.slice(0, width);
  const start = Math.max(0, idx - 30);
  return (start > 0 ? '…' : '') + text.slice(start, start + width) + (start + width < text.length ? '…' : '');
}

/**
 * 搜索范围：
 * - C1：三组结果各自按可见性过滤（此前只过滤 items，分组/上下文标题跨租户泄漏）。
 * - C3：items 组改成 SQL 谓词 `itemPredicate`，不再把可见 id 拉回进程。
 * null/缺省 = 不过滤（单机开放模式）。
 */
export type SearchScope = {
  itemPredicate?: SQL | null;
  clusterIds?: Set<string> | null;
  contextIds?: Set<string> | null;
};

export async function searchAll(
  db: Database,
  q: string,
  limit = 30,
  scope: SearchScope = {},
): Promise<SearchHit[]> {
  const needle = q.trim().toLowerCase();
  if (!needle) return [];
  const hits: SearchHit[] = [];

  /* C3：匹配在 SQL 里做。此前是「拉 400 条 item + 整张 item_content 到内存 includes」，
     1 万条时 649ms（docs/BACKEND_PERF_BASELINE_10K.md）。现在只回命中行，
     content 只为命中行取。 */
  const like = `%${q.trim().toLowerCase().replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
  const itemConds = [
    or(
      sql`lower(${items.title}) like ${like}`,
      sql`lower(${items.source_label}) like ${like}`,
      sql`exists (select 1 from item_content sc where sc.item_id = ${items.id} and lower(coalesce(sc.content_text, '')) like ${like})`,
    )!,
  ];
  if (scope.itemPredicate) itemConds.push(scope.itemPredicate);
  const itemRows = await db
    .select()
    .from(items)
    .where(and(...itemConds))
    .orderBy(desc(items.updated_at))
    .limit(limit);
  const hitsContent = itemRows.length > 0
    ? await db.select().from(itemContent).where(inArray(itemContent.item_id, itemRows.map((r) => r.id)))
    : [];
  const contentById = new Map(hitsContent.map((c) => [c.item_id, c]));
  for (const row of itemRows) {
    const dto = toDTO(row, contentById.get(row.id));
    const text = itemTextForFilter(dto);
    hits.push({
      id: dto.id,
      group: dto.type.startsWith('object.') ? 'objects' : 'items',
      kind: dto.type,
      title: dto.title,
      snippet: snippetAround(text, needle),
      updated_at: dto.updated_at,
    });
    if (hits.length >= limit) return hits;
  }

  const clusterRows = await db.select().from(clusters).orderBy(desc(clusters.updated_at)).limit(200);
  for (const row of clusterRows) {
    if (scope.clusterIds && !scope.clusterIds.has(row.id)) continue;
    const hay = `${row.title} ${row.description ?? ''}`.toLowerCase();
    if (!hay.includes(needle)) continue;
    hits.push({ id: row.id, group: 'clusters', kind: 'cluster', title: row.title, snippet: snippetAround(row.description ?? row.title, needle), updated_at: row.updated_at.toISOString() });
    if (hits.length >= limit) return hits;
  }

  const contextRows = await db.select().from(contexts).orderBy(desc(contexts.updated_at)).limit(200);
  for (const row of contextRows) {
    if (scope.contextIds && !scope.contextIds.has(row.id)) continue;
    const hay = `${row.title} ${row.subject} ${row.scope}`.toLowerCase();
    if (!hay.includes(needle)) continue;
    hits.push({ id: row.id, group: 'contexts', kind: 'context', title: row.title, snippet: snippetAround(`${row.subject} · ${row.scope}`, needle), updated_at: row.updated_at.toISOString() });
    if (hits.length >= limit) return hits;
  }

  /* tag values（维度名 + 值文本）：同样在 SQL 里匹配，并 JOIN 条目拿标题与可见性。
     旧实现是「取 300 条标签值 → 再到 400 条 item 里 find」，两个上限都会漏。 */
  const tagConds = [
    or(
      sql`lower(coalesce(${tagDefinitions.name}, '')) like ${like}`,
      sql`lower(${tagValues.value}) like ${like}`,
    )!,
  ];
  if (scope.itemPredicate) tagConds.push(scope.itemPredicate);
  const tagRows = await db
    .select({
      value: tagValues.value,
      defName: tagDefinitions.name,
      itemId: items.id,
      title: items.title,
      type: items.type,
      updatedAt: items.updated_at,
    })
    .from(tagValues)
    .innerJoin(items, eq(tagValues.item_id, items.id))
    .leftJoin(tagDefinitions, eq(tagValues.definition_id, tagDefinitions.id))
    .where(and(...tagConds))
    .limit(limit);
  for (const row of tagRows) {
    if (hits.some((h) => h.id === row.itemId)) continue; // 同一条目已经命中过就不再重复
    hits.push({
      id: row.itemId,
      group: row.type.startsWith('object.') ? 'objects' : 'items',
      kind: `tag:${row.defName ?? ''}`,
      title: row.title,
      snippet: `${row.defName ?? ''} = ${row.value}`,
      updated_at: row.updatedAt.toISOString(),
    });
    if (hits.length >= limit) return hits;
  }

  return hits;
}
