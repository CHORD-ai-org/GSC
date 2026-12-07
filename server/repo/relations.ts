import { randomUUID } from 'node:crypto';
import { and, asc, eq, inArray, or } from 'drizzle-orm';
import type { Database } from '../persistence/client.ts';
import { relations } from '../persistence/schema.ts';
import type { CreateRelationBody, RelationDTO, RelationKind } from '../../src/lib/relations.ts';
import { appendEvent } from './events.ts';
import { itemExists } from './items.ts';

type RelationRow = typeof relations.$inferSelect;

function toDTO(row: RelationRow): RelationDTO {
  return {
    id: row.id,
    kind: row.kind as RelationKind,
    from_id: row.from_id,
    to_id: row.to_id,
    note: row.note,
    created_at: row.created_at.toISOString(),
    created_by: row.created_by as RelationDTO['created_by'],
  };
}

export async function listRelations(
  db: Database,
  itemId: string,
): Promise<{ outgoing: RelationDTO[]; incoming: RelationDTO[] }> {
  const outgoing = await db.select().from(relations).where(eq(relations.from_id, itemId)).orderBy(asc(relations.created_at));
  const incoming = await db.select().from(relations).where(eq(relations.to_id, itemId)).orderBy(asc(relations.created_at));
  return { outgoing: outgoing.map(toDTO), incoming: incoming.map(toDTO) };
}

/** V2 (M2) relations projection: all edges touching a set of items (one batched query). */
export async function listRelationsForItems(db: Database, ids: string[]): Promise<RelationDTO[]> {
  if (ids.length === 0) return [];
  const rows = await db
    .select()
    .from(relations)
    .where(or(inArray(relations.from_id, ids), inArray(relations.to_id, ids)))
    .orderBy(asc(relations.created_at));
  return rows.map(toDTO);
}

export type CreateRelationResult =
  | { ok: true; relation: RelationDTO }
  | { ok: false; reason: 'not_found' | 'duplicate' | 'conflict'; message: string };

export async function createRelation(
  db: Database,
  body: CreateRelationBody,
  /** G9/G10：谁建的边；写进 events.actor_id。 */
  actorId?: string,
): Promise<CreateRelationResult> {
  if (!(await itemExists(db, body.from_id)) || !(await itemExists(db, body.to_id))) {
    return { ok: false, reason: 'not_found', message: 'Relation endpoint not found' };
  }
  const duplicate = await db
    .select()
    .from(relations)
    .where(and(eq(relations.kind, body.kind), eq(relations.from_id, body.from_id), eq(relations.to_id, body.to_id)))
    .limit(1);
  if (duplicate.length > 0) {
    return { ok: false, reason: 'duplicate', message: 'This relation already exists' };
  }
  if (body.kind === 'derived_from') {
    const existing = await db
      .select()
      .from(relations)
      .where(and(eq(relations.kind, 'derived_from'), eq(relations.from_id, body.from_id)))
      .limit(1);
    if (existing.length > 0) {
      return { ok: false, reason: 'conflict', message: 'An object has at most one derived_from edge' };
    }
  }
  const id = `rel_${randomUUID()}`;
  const now = new Date();
  const created_by = body.created_by ?? 'user';
  await db.insert(relations).values({
    id,
    kind: body.kind,
    from_id: body.from_id,
    to_id: body.to_id,
    note: body.note ?? '',
    created_at: now,
    created_by,
  });
  await appendEvent(db, {
    item_id: body.from_id,
    at: now,
    actor: created_by,
    actor_id: actorId ?? null,
    action: 'relation_added',
    detail: `${body.kind} → ${body.to_id}`,
  });
  await appendEvent(db, {
    item_id: body.to_id,
    at: now,
    actor: created_by,
    actor_id: actorId ?? null,
    action: 'relation_added',
    detail: `incoming ${body.kind} ← ${body.from_id}`,
  });
  const [row] = await db.select().from(relations).where(eq(relations.id, id)).limit(1);
  return { ok: true, relation: toDTO(row) };
}

/**
 * G10 M2：删掉一条关系（目前用于「这个材料不再回答这个问题」）。
 * 两侧都留痕——单向删除会让另一个条目上的历史看不出发生了什么。
 */
/** C7：一条边的两端 id（删除/可见性判定用；undefined = 边不存在）。 */
export async function relationEndpoints(
  db: Database,
  id: string,
): Promise<{ from_id: string; to_id: string } | undefined> {
  const [row] = await db.select({ from_id: relations.from_id, to_id: relations.to_id })
    .from(relations).where(eq(relations.id, id)).limit(1);
  return row ?? undefined;
}

export async function deleteRelation(db: Database, id: string, actorId?: string): Promise<boolean> {
  const [row] = await db.select().from(relations).where(eq(relations.id, id)).limit(1);
  if (!row) return false;
  await db.delete(relations).where(eq(relations.id, id));
  await appendEvent(db, {
    item_id: row.from_id,
    actor: 'user',
    actor_id: actorId ?? null,
    action: 'relation_removed',
    detail: `${row.kind} → ${row.to_id}`,
  });
  await appendEvent(db, {
    item_id: row.to_id,
    actor: 'user',
    actor_id: actorId ?? null,
    action: 'relation_removed',
    detail: `incoming ${row.kind} ← ${row.from_id}`,
  });
  return true;
}
