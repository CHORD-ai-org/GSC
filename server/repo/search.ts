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

/* L2 multi-term matching (AGENT_ACCESS_DESIGN §1.1: "X 是什么" must work).
   Pure lexical: no stemming, no vectors (DESIGN_BOUNDARIES §3).
   A sentence like "GSC是什么" is split into terms; ANY term may match, and
   results are ranked by how many distinct terms they contain. */
const STOPWORDS = new Set([
  '的', '了', '是', '在', '和', '与', '也', '都', '就', '我', '你', '他', '她', '它',
  '这', '那', '什么', '怎么', '为什么', '如何', '哪个', '哪些', '是否', '之前', '说过',
  '一个', '关于', '有', '吗', '呢', '吧', '啊', '请', '帮我', '告诉',
  '想法', '不', '没', '很', '要', '再', '又', '还', '但', '而', '所以',
  /* Deliberately excluded: 会 / 能 / 想 / 说 — they appear inside real terms
     (智能, 会话, 想法). Cutting them silently mangles the query. */
  'the', 'a', 'an', 'is', 'are', 'was', 'what', 'how', 'why', 'of', 'to', 'in', 'and', 'or', 'for', 'my',
]);

/** CJK multi-char stopwords, longest first so "是什么" wins over "是". */
const CJK_STOPWORDS = [...STOPWORDS]
  .filter((w) => /[\u4e00-\u9fa5]/.test(w))
  .sort((a, b) => b.length - a.length);

/** Split a query into searchable terms.
    Latin text splits on whitespace/punctuation; CJK has no word boundaries,
    so stopwords are cut out of the run and the remaining fragments are terms. */
export function searchTerms(q: string): string[] {
  const raw = q.trim().toLowerCase();
  if (!raw) return [];
  const parts = raw.split(/[\s,，。.、;；:：!！?？()（）\[\]{}"'“”‘’/\\|]+/).filter(Boolean);
  const terms: string[] = [];
  for (const part of parts) {
    let fragments = [part];
    /* Cut CJK stopwords out of the run: "我之前是不是说过一个关于床垫的想法" -> "床垫". */
    for (const sw of CJK_STOPWORDS) {
      fragments = fragments.flatMap((f) => f.split(sw)).filter(Boolean);
    }
    for (const frag of fragments) {
      if (STOPWORDS.has(frag)) continue;
      /* A single CJK char is too broad to search on (matches almost everything). */
      if (frag.length < 2 && /[\u4e00-\u9fa5]/.test(frag)) continue;
      if (frag.length > 40) continue;
      if (!terms.includes(frag)) terms.push(frag);
    }
  }
  if (terms.length > 0) return terms;
  /* Nothing survived: a purely punctuation/stopword query has no searchable term.
     A literal fallback here would turn "，。！" into a LIKE match, so return []. */
  return /[\u4e00-\u9fa5a-z0-9]/.test(raw) ? [raw] : [];
}

/** Count how many distinct terms appear in a haystack (lowercased). */
function termScore(text: string, terms: string[]): number {
  const hay = text.toLowerCase();
  let score = 0;
  for (const term of terms) if (hay.includes(term)) score += 1;
  return score;
}

/**
 * Snippet source. The searchable text starts with metadata (id / title / type /
 * source_label), so a hit there would hand the agent ids instead of an answer.
 * When a term appears in the item's own fields, cut the window from the body.
 */
function snippetFor(text: string, terms: string[], body = ''): string {
  const bodyHay = body.toLowerCase();
  for (const term of terms) {
    if (bodyHay.includes(term)) return snippetAround(body, term);
  }
  return snippetAround(text, bestNeedle(text, terms));
}

/** Pick the first term actually present in the text. */
function bestNeedle(text: string, terms: string[]): string {
  const hay = text.toLowerCase();
  for (const term of terms) if (hay.includes(term)) return term;
  return terms[0] ?? '';
}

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
  const terms = searchTerms(q);
  const hits: SearchHit[] = [];
  const likeOf = (t: string) => `%${t.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;

  /* C3：匹配在 SQL 里做。此前是「拉 400 条 item + 整张 item_content 到内存 includes」，
     1 万条时 649ms（docs/BACKEND_PERF_BASELINE_10K.md）。现在只回命中行，
     content 只为命中行取。
     L2：每个 term 一组 LIKE，OR 起来；排序在进程内按命中词数做。 */
  const itemConds = [
    or(...terms.map((t) => {
      const like = likeOf(t);
      return or(
        sql`lower(${items.title}) like ${like}`,
        sql`lower(${items.source_label}) like ${like}`,
        sql`exists (select 1 from item_content sc where sc.item_id = ${items.id} and lower(coalesce(sc.content_text, '')) like ${like})`,
      )!;
    }))!,
  ];
  if (scope.itemPredicate) itemConds.push(scope.itemPredicate);
  const itemRows = await db
    .select()
    .from(items)
    .where(and(...itemConds))
    .orderBy(desc(items.updated_at))
    .limit(limit * 3); // fetch extra so ranking has material to reorder
  const hitsContent = itemRows.length > 0
    ? await db.select().from(itemContent).where(inArray(itemContent.item_id, itemRows.map((r) => r.id)))
    : [];
  const contentById = new Map(hitsContent.map((c) => [c.item_id, c]));
  const itemHits = itemRows.map((row) => {
    const dto = toDTO(row, contentById.get(row.id));
    const text = itemTextForFilter(dto);
    /* Body = the item's own field values; snippet windows prefer a hit inside it. */
    const body = Object.values(dto.fields ?? {}).filter((v): v is string => typeof v === 'string').join(' ');
    return {
      score: termScore(`${dto.title} ${dto.source_label ?? ''} ${text}`, terms),
      hit: {
        id: dto.id,
        group: (dto.type.startsWith('object.') ? 'objects' : 'items') as SearchHit['group'],
        kind: dto.type,
        title: dto.title,
        snippet: snippetFor(text, terms, body),
        updated_at: dto.updated_at,
      },
    };
  });
  /* Most distinct terms matched first; ties keep updated_at order from SQL. */
  itemHits.sort((a, b) => b.score - a.score);
  for (const { hit } of itemHits) {
    hits.push(hit);
    if (hits.length >= limit) return hits;
  }

  const clusterRows = await db.select().from(clusters).orderBy(desc(clusters.updated_at)).limit(200);
  const clusterHits = clusterRows
    .filter((row) => !scope.clusterIds || scope.clusterIds.has(row.id))
    .map((row) => {
      const hay = `${row.title} ${row.description ?? ''}`;
      return {
        score: termScore(hay, terms),
        hit: { id: row.id, group: 'clusters' as const, kind: 'cluster', title: row.title, snippet: snippetAround(row.description ?? row.title, bestNeedle(hay, terms)), updated_at: row.updated_at.toISOString() },
      };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  for (const { hit } of clusterHits) {
    hits.push(hit);
    if (hits.length >= limit) return hits;
  }

  const contextRows = await db.select().from(contexts).orderBy(desc(contexts.updated_at)).limit(200);
  const contextHits = contextRows
    .filter((row) => !scope.contextIds || scope.contextIds.has(row.id))
    .map((row) => {
      const hay = `${row.title} ${row.subject} ${row.scope}`;
      return {
        score: termScore(hay, terms),
        hit: { id: row.id, group: 'contexts' as const, kind: 'context', title: row.title, snippet: snippetAround(`${row.subject} · ${row.scope}`, bestNeedle(hay, terms)), updated_at: row.updated_at.toISOString() },
      };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  for (const { hit } of contextHits) {
    hits.push(hit);
    if (hits.length >= limit) return hits;
  }

  /* tag values（维度名 + 值文本）：同样在 SQL 里匹配，并 JOIN 条目拿标题与可见性。
     旧实现是「取 300 条标签值 → 再到 400 条 item 里 find」，两个上限都会漏。 */
  const tagConds = [
    or(...terms.map((t) => {
      const like = likeOf(t);
      return or(
        sql`lower(coalesce(${tagDefinitions.name}, '')) like ${like}`,
        sql`lower(${tagValues.value}) like ${like}`,
      )!;
    }))!,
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
