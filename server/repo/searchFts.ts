import { sql } from 'drizzle-orm';
import type { Database } from '../persistence/client.ts';

export type FtsHit = {
  id: string;
  title: string;
  snippet: string;
  rank: number;
};

/**
 * RD-06-002 candidate: PostgreSQL full-text search over items, ranked by ts_rank.
 *
 * Document = items.title + items.source_label + item_content.content_text.
 * Query = plainto_tsquery against the same text search configuration.
 * The configuration is the Postgres default ('english'); a CJK-aware parser
 * (zhparser / pg_jieba) is explicitly out of scope for this experiment.
 *
 * This mirrors the item scope of searchAll() (which additionally scans clusters,
 * contexts and tag values). The RD-06-002 fixture contains only items, so both
 * paths cover exactly the same rows and only the retrieval method varies.
 */
export async function searchItemsFts(
  db: Database,
  q: string,
  limit = 5,
  config = 'english',
): Promise<FtsHit[]> {
  const query = q.trim();
  if (!query) return [];
  const result = await db.execute(sql`
    with doc as (
      select
        i.id,
        i.title,
        coalesce(c.content_text, '') as body,
        to_tsvector(${config}::regconfig,
          coalesce(i.title, '') || ' ' || coalesce(i.source_label, '') || ' ' || coalesce(c.content_text, '')
        ) as tsv
      from items i
      left join item_content c on c.item_id = i.id
    )
    select
      id,
      title,
      left(body, 90) as snippet,
      ts_rank(tsv, plainto_tsquery(${config}::regconfig, ${query})) as rank
    from doc
    where tsv @@ plainto_tsquery(${config}::regconfig, ${query})
    order by rank desc, id asc
    limit ${limit}
  `);
  const rows = ((result as { rows?: unknown[] }).rows ?? (Array.isArray(result) ? result : [])) as Array<{
    id: string;
    title: string;
    snippet: string | null;
    rank: number | string;
  }>;
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    snippet: row.snippet ?? '',
    rank: typeof row.rank === 'string' ? Number(row.rank) : row.rank,
  }));
}
