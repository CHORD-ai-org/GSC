/**
 * AGENT_MEMORY_HOOK_PLAN batch B — session recap source.
 * "Hook memory" = items captured by client hooks (source_label agent:<client>:<project>),
 * i.e. what agents saved about working with the user. Not capture/import bulk.
 */
import { and, desc, eq, gte, like, or } from 'drizzle-orm';
import type { Database } from '../persistence/client.ts';
import { itemContent, items, proposals } from '../persistence/schema.ts';

export type MemoryRecapEntry = { title: string; excerpt: string; created_at: string };

export async function recentAgentMemories(db: Database, sinceHours = 24, limit = 12): Promise<MemoryRecapEntry[]> {
  const since = new Date(Date.now() - sinceHours * 3_600_000);
  const rows = await db
    .select({
      title: items.title,
      content: itemContent.content_text,
      created_at: items.created_at,
    })
    .from(items)
    .leftJoin(itemContent, eq(itemContent.item_id, items.id))
    .where(and(
      // hook captures land as sync:agent:... (ingestBatch), direct agent:... is future-proofing
      or(like(items.source_label, 'sync:agent:%'), like(items.source_label, 'agent:%')),
      eq(items.status, 'active'),
      gte(items.created_at, since),
    ))
    .orderBy(desc(items.created_at))
    .limit(limit);
  return rows.map((r) => ({
    title: r.title,
    excerpt: (r.content ?? '').slice(0, 200),
    created_at: r.created_at.toISOString(),
  }));
}

export async function pendingProposalCount(db: Database): Promise<number> {
  const rows = await db.select({ id: proposals.id }).from(proposals).where(eq(proposals.status, 'pending'));
  return rows.length;
}
