/**
 * B4 — recent activity aggregation. No new table: items / contexts / clusters
 * already carry updated_at. Visibility is applied per type before merging, so
 * a private item can never leak into another viewer's Recent list.
 */
import { and, desc, eq, inArray, isNull, or } from 'drizzle-orm';
import type { SQL } from 'drizzle-orm';
import type { Database } from '../persistence/client.ts';
import { clusters, contexts, items } from '../persistence/schema.ts';
import { sharedClusterIds } from './clusters.ts';

export type RecentScope = 'all' | 'raw' | 'object' | 'cluster' | 'context';

export type RecentEntry = {
  id: string;
  kind: 'raw' | 'object' | 'cluster' | 'context';
  title: string;
  updated_at: string;
  cluster_id: string | null;
};

export type RecentPage = { entries: RecentEntry[]; next_cursor: string | null };

function kindOf(type: string): 'raw' | 'object' {
  return type.startsWith('raw.') ? 'raw' : 'object';
}

export async function listRecent(
  db: Database,
  viewerId: string,
  opts: {
    limit?: number;
    cursor?: string | null;
    scope?: RecentScope;
    /** Visible item predicate from authz (null = unrestricted). */
    visible: SQL | null;
    /** Context visibility: contexts are owner-scoped. */
    unrestricted?: boolean;
  },
): Promise<RecentPage> {
  const limit = Math.min(Math.max(opts.limit ?? 20, 1), 100);
  const scope = opts.scope ?? 'all';
  const cursorAt = opts.cursor ? new Date(opts.cursor) : null;
  const before = cursorAt && !Number.isNaN(cursorAt.getTime()) ? cursorAt : null;

  const entries: RecentEntry[] = [];

  if (scope === 'all' || scope === 'raw' || scope === 'object') {
    const conds = [isNull(items.deleted_at)];
    if (opts.visible) conds.push(opts.visible);
    /* Safety net: a restricted viewer with no predicate must still be scoped
       to their own items rather than seeing everything. */
    else if (!opts.unrestricted) conds.push(eq(items.owner_id, viewerId));
    const rows = await db.select({
      id: items.id, type: items.type, title: items.title, updated_at: items.updated_at,
    }).from(items).where(and(...conds))
      .orderBy(desc(items.updated_at))
      .limit(limit * 2);
    for (const r of rows) {
      const kind = kindOf(r.type);
      if (scope !== 'all' && scope !== kind) continue;
      entries.push({ id: r.id, kind, title: r.title, updated_at: r.updated_at.toISOString(), cluster_id: null });
    }
  }

  if (scope === 'all' || scope === 'context') {
    const conds = opts.unrestricted ? [] : [eq(contexts.owner_id, viewerId)];
    const rows = await db.select({
      id: contexts.id, title: contexts.title, updated_at: contexts.updated_at,
    }).from(contexts)
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(desc(contexts.updated_at))
      .limit(limit);
    for (const r of rows) {
      entries.push({ id: r.id, kind: 'context', title: r.title, updated_at: r.updated_at.toISOString(), cluster_id: null });
    }
  }

  if (scope === 'all' || scope === 'cluster') {
    const shared = opts.unrestricted ? [] : await sharedClusterIds(db, viewerId);
    const cond = opts.unrestricted
      ? undefined
      : shared.length > 0
        ? or(eq(clusters.owner_id, viewerId), inArray(clusters.id, shared))
        : eq(clusters.owner_id, viewerId);
    const rows = await db.select({
      id: clusters.id, title: clusters.title, updated_at: clusters.updated_at,
    }).from(clusters)
      .where(cond)
      .orderBy(desc(clusters.updated_at))
      .limit(limit);
    for (const r of rows) {
      entries.push({ id: r.id, kind: 'cluster', title: r.title, updated_at: r.updated_at.toISOString(), cluster_id: r.id });
    }
  }

  const filtered = before
    ? entries.filter((e) => new Date(e.updated_at) < before)
    : entries;
  filtered.sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  const page = filtered.slice(0, limit);
  return {
    entries: page,
    next_cursor: filtered.length > limit && page.length ? page[page.length - 1].updated_at : null,
  };
}
