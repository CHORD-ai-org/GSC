/** D-165 (G2): per-run capture history (push + pull) for the health surface. */
import { randomUUID } from 'node:crypto';
import { desc, eq } from 'drizzle-orm';
import type { Database } from '../persistence/client.ts';
import { sourceRuns } from '../persistence/schema.ts';

export type SourceRunDTO = {
  id: string; source_id: string; trigger: string; ok: boolean;
  imported: number; skipped: number; updated: number; blocks: number;
  error: string; started_at: string; finished_at: string;
};

export async function recordSourceRun(
  db: Database,
  run: {
    source_id: string; trigger: string; ok: boolean;
    imported?: number; skipped?: number; updated?: number; blocks?: number; error?: string;
    startedAt?: Date;
  },
): Promise<void> {
  const now = new Date();
  await db.insert(sourceRuns).values({
    id: `run_${randomUUID()}`,
    source_id: run.source_id,
    trigger: run.trigger.slice(0, 24),
    ok: run.ok,
    imported: Math.max(0, Math.trunc(run.imported ?? 0)),
    skipped: Math.max(0, Math.trunc(run.skipped ?? 0)),
    updated: Math.max(0, Math.trunc(run.updated ?? 0)),
    blocks: Math.max(0, Math.trunc(run.blocks ?? 0)),
    error: (run.error ?? '').slice(0, 400),
    started_at: run.startedAt ?? now,
    finished_at: now,
  });
}

export async function listSourceRuns(db: Database, sourceId: string, limit = 10): Promise<SourceRunDTO[]> {
  const rows = await db.select().from(sourceRuns)
    .where(eq(sourceRuns.source_id, sourceId))
    .orderBy(desc(sourceRuns.started_at))
    .limit(limit);
  return rows.map((r) => ({
    id: r.id, source_id: r.source_id, trigger: r.trigger, ok: r.ok,
    imported: r.imported, skipped: r.skipped, updated: r.updated, blocks: r.blocks,
    error: r.error, started_at: r.started_at.toISOString(), finished_at: r.finished_at.toISOString(),
  }));
}
