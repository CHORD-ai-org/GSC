import { randomUUID } from 'node:crypto';
import { and, eq, inArray, or } from 'drizzle-orm';
import type { Database } from '../persistence/client.ts';
import { contextRelations, contexts } from '../persistence/schema.ts';

/** RD-04-005：Context 之间允许的 typed edge。 */
export const CONTEXT_RELATION_KINDS = ['reference', 'derived_from', 'supersede', 'related'] as const;
export type ContextRelationKind = (typeof CONTEXT_RELATION_KINDS)[number];

export type ContextRelationDTO = {
  id: string;
  kind: string;
  from_context_id: string;
  to_context_id: string;
  note: string;
  created_at: string;
  created_by: string;
};

export type RelateResult =
  | { ok: true; relation: ContextRelationDTO }
  | { ok: false; reason: 'unknown_kind' | 'self_link' | 'not_found' | 'duplicate'; message: string };

type Row = typeof contextRelations.$inferSelect;

function toDTO(row: Row): ContextRelationDTO {
  return {
    id: row.id,
    kind: row.kind,
    from_context_id: row.from_context_id,
    to_context_id: row.to_context_id,
    note: row.note,
    created_at: row.created_at.toISOString(),
    created_by: row.created_by,
  };
}

export type ContextRelationsView = {
  outgoing: ContextRelationDTO[];
  incoming: ContextRelationDTO[];
};

/**
 * RD-04-005：创建一条 typed Context edge。拒绝未知 kind、自环、缺失 Context、重复边。
 * 只写关系行，不复制任何成员。
 */
export async function relateContexts(
  db: Database,
  body: { kind: string; from: string; to: string; note?: string; by?: string },
): Promise<RelateResult> {
  if (!(CONTEXT_RELATION_KINDS as readonly string[]).includes(body.kind)) {
    return { ok: false, reason: 'unknown_kind', message: `Unknown relation kind: ${body.kind}` };
  }
  if (body.from === body.to) {
    return { ok: false, reason: 'self_link', message: 'A Context cannot relate to itself' };
  }
  const found = await db
    .select({ id: contexts.id })
    .from(contexts)
    .where(inArray(contexts.id, [body.from, body.to]));
  const ids = new Set(found.map((r) => r.id));
  if (!ids.has(body.from) || !ids.has(body.to)) {
    return { ok: false, reason: 'not_found', message: 'Context not found' };
  }
  const existing = await db
    .select({ id: contextRelations.id })
    .from(contextRelations)
    .where(and(
      eq(contextRelations.kind, body.kind),
      eq(contextRelations.from_context_id, body.from),
      eq(contextRelations.to_context_id, body.to),
    ));
  if (existing.length > 0) {
    return { ok: false, reason: 'duplicate', message: 'Relation already exists' };
  }
  const id = `crel_${randomUUID()}`;
  await db.insert(contextRelations).values({
    id,
    kind: body.kind,
    from_context_id: body.from,
    to_context_id: body.to,
    note: body.note ?? '',
    created_at: new Date(),
    created_by: body.by ?? 'user',
  });
  const [row] = await db.select().from(contextRelations).where(eq(contextRelations.id, id)).limit(1);
  return { ok: true, relation: toDTO(row) };
}

/** RD-04-005：某个 Context 的出边与入边（一次查询按方向分组）。 */
export async function listContextRelations(db: Database, contextId: string): Promise<ContextRelationsView> {
  const rows = await db
    .select()
    .from(contextRelations)
    .where(or(
      eq(contextRelations.from_context_id, contextId),
      eq(contextRelations.to_context_id, contextId),
    ));
  const outgoing: ContextRelationDTO[] = [];
  const incoming: ContextRelationDTO[] = [];
  for (const row of rows) {
    if (row.from_context_id === contextId) outgoing.push(toDTO(row));
    if (row.to_context_id === contextId) incoming.push(toDTO(row));
  }
  return { outgoing, incoming };
}
