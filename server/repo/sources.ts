import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { Database } from '../persistence/client.ts';
import { sources } from '../persistence/schema.ts';
import type {
  CreateSourceBody,
  SourceDTO,
  SourceFrequency,
  SourceKind,
  SourceStatus,
  UpdateSourceBody,
} from '../../src/lib/sources.ts';

type SourceRow = typeof sources.$inferSelect;

export async function sourceOwner(db: Database, id: string): Promise<string | undefined> {
  const [row] = await db.select({ owner_id: sources.owner_id }).from(sources).where(eq(sources.id, id)).limit(1);
  return row?.owner_id;
}

function toDTO(row: SourceRow): SourceDTO {
  return {
    id: row.id,
    kind: row.kind as SourceKind,
    label: row.label,
    scope: row.scope,
    status: row.status as SourceStatus,
    frequency: row.frequency as SourceFrequency,
    last_sync_at: row.last_sync_at ? row.last_sync_at.toISOString() : '',
    last_error: row.last_error,
    cursor_at: row.cursor_at ? row.cursor_at.toISOString() : '',
    owner_id: row.owner_id,
    created_at: row.created_at.toISOString(),
    updated_at: row.updated_at.toISOString(),
  };
}

export async function listSources(db: Database, ownerId?: string): Promise<SourceDTO[]> {
  // B2: scoped list — ownerId filters at the query seam (owner-only visibility).
  const rows = ownerId
    ? await db.select().from(sources).where(eq(sources.owner_id, ownerId))
    : await db.select().from(sources);
  return rows.map(toDTO);
}

export async function getSource(db: Database, id: string): Promise<SourceDTO | undefined> {
  const [row] = await db.select().from(sources).where(eq(sources.id, id)).limit(1);
  return row ? toDTO(row) : undefined;
}

export async function createSource(db: Database, body: CreateSourceBody, ownerId?: string): Promise<SourceDTO> {
  const id = `src_${randomUUID()}`;
  const now = new Date();
  await db.insert(sources).values({
    id,
    kind: body.kind,
    label: body.label,
    scope: body.scope ?? '',
    status: 'connected',
    frequency: body.frequency ?? 'manual',
    owner_id: ownerId ?? 'usr_local',
    last_sync_at: null,
    last_error: '',
    created_at: now,
    updated_at: now,
  });
  return (await getSource(db, id)) as SourceDTO;
}

export async function updateSource(
  db: Database,
  id: string,
  body: UpdateSourceBody,
): Promise<SourceDTO | undefined> {
  const [current] = await db.select().from(sources).where(eq(sources.id, id)).limit(1);
  if (!current) return undefined;
  await db
    .update(sources)
    .set({
      label: body.label ?? current.label,
      scope: body.scope ?? current.scope,
      status: body.status ?? current.status,
      frequency: body.frequency ?? current.frequency,
      updated_at: new Date(),
    })
    .where(eq(sources.id, id));
  return getSource(db, id);
}

export async function deleteSource(db: Database, id: string): Promise<boolean> {
  const [current] = await db.select().from(sources).where(eq(sources.id, id)).limit(1);
  if (!current) return false;
  await db.delete(sources).where(eq(sources.id, id));
  return true;
}

export async function markSync(
  db: Database,
  id: string,
  outcome: { ok: true } | { ok: false; message: string },
): Promise<void> {
  const now = new Date();
  if (outcome.ok) {
    await db
      .update(sources)
      .set({ last_sync_at: now, last_error: '', status: 'connected', updated_at: now })
      .where(eq(sources.id, id));
  } else {
    await db
      .update(sources)
      .set({ last_error: outcome.message, status: 'error', updated_at: now })
      .where(eq(sources.id, id));
  }
}

/** PLAN-11 M2：推进增量游标。与 markSync 分开——一次同步可能成功但游标没推进（无变化）。 */
export async function setCursor(db: Database, id: string, cursor: string): Promise<void> {
  await db.update(sources).set({ cursor, cursor_at: new Date() }).where(eq(sources.id, id));
}

/** 读游标：同步逻辑需要判断"首次全量"还是"增量"。 */
export async function getCursor(db: Database, id: string): Promise<string> {
  const rows = await db.select({ cursor: sources.cursor }).from(sources).where(eq(sources.id, id)).limit(1);
  return rows[0]?.cursor ?? '';
}
