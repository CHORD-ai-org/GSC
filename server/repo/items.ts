import { randomUUID } from 'node:crypto';
import { and, count, desc, eq, inArray, isNotNull, isNull, lt, or, sql, type SQL } from 'drizzle-orm';
import type { Database } from '../persistence/client.ts';
import { events, itemContent, items } from '../persistence/schema.ts';
import { FIELD_KEYS } from '../../src/lib/itemFields.ts';
import type {
  CreateItemBody,
  Domain,
  ItemDTO,
  ItemFields,
  ItemType,
  Origin,
  Status,
  UpdateItemBody,
} from '../../src/lib/items.ts';
import { defaultStatus, fieldKeysFor, itemTextForFilter } from '../../src/lib/items.ts';

type ItemRow = typeof items.$inferSelect;
type ContentRow = typeof itemContent.$inferSelect;

/* U3: field vocabulary is single-sourced in src/lib/itemFields.ts (FIELD_KEYS). */

/** Single source for the soft-delete predicate (B3): items alive = deleted_at IS NULL. */
function notDeleted() {
  return isNull(items.deleted_at);
}

export function toDTO(row: ItemRow, content?: ContentRow): ItemDTO {
  const fields: ItemFields = {};
  if (content) {
    for (const key of FIELD_KEYS) {
      const value = content[key];
      if (typeof value === 'string') fields[key] = value;
      /* D-128：file_size 是 integer 列，DTO 的字段是字符串（field_size 由 UI 直接显示）。 */
      else if (typeof value === 'number') fields[key] = String(value);
    }
  }
  return {
    id: row.id,
    type: row.type as ItemType,
    title: row.title,
    domain: row.domain as Domain,
    origin: row.origin as Origin,
    source_label: row.source_label,
    status: row.status as Status,
    version: row.version,
    created_at: row.created_at.toISOString(),
    updated_at: row.updated_at.toISOString(),
    fields,
  };
}

/** C5：内部信号——条件更新命中 0 行（version 已被别人推进）。 */
class VersionMiss extends Error {}

/** C5：并发写冲突。router 映射成 409；不是「没找到」。 */
export class ItemVersionConflictError extends Error {
  readonly expected: number;
  readonly actual: number;
  constructor(expected: number, actual: number) {
    super(`Item version conflict: expected ${expected}, actual ${actual}`);
    this.name = 'ItemVersionConflictError';
    this.expected = expected;
    this.actual = actual;
  }
}

function idFor(type: ItemType): string {
  const prefix = type.startsWith('raw.') ? 'raw' : 'obj';
  return `${prefix}_${randomUUID()}`;
}

export type ItemPage = { items: ItemDTO[]; next_cursor?: string; total: number };

function encodeCursor(updatedAt: Date | string, id: string): string {
  return Buffer.from(`${new Date(updatedAt).toISOString()}|${id}`).toString('base64url');
}

function decodeCursor(cursor: string): { at: string; id: string } | undefined {
  try {
    const [at, id] = Buffer.from(cursor, 'base64url').toString('utf8').split('|');
    if (!at || !id) return undefined;
    return { at, id };
  } catch {
    return undefined;
  }
}

export async function listItemsPaged(
  db: Database,
  filters: { type?: string; domain?: string; q?: string; cursor?: string; limit?: number; ids?: string[] } = {},
  // B2/F8: viewer scope applied in SQL *before* pagination so total/cursor
  // only describe rows the viewer can see. null/absent = unscoped.
  // C3: `visible` 是对应的 SQL 谓词（authz.visibleItemPredicate）——首选形态，
  // 不再把可见 id 拉回进程再拼 IN(...)（1 万条时那是几千个参数）。
  scope: { visibleIds?: Set<string> | null; visible?: SQL | null } = {},
): Promise<ItemPage> {
  const limit = Math.min(Math.max(filters.limit ?? 50, 1), 200);
  const baseConditions = [notDeleted()];
  if (scope.visible) {
    baseConditions.push(scope.visible);
  } else if (scope.visibleIds) {
    // Empty visible set must match nothing (postgres rejects `IN ()`).
    baseConditions.push(scope.visibleIds.size > 0 ? inArray(items.id, [...scope.visibleIds]) : sql`1 = 0`);
  }
  if (filters.type) baseConditions.push(eq(items.type, filters.type));
  if (filters.domain) baseConditions.push(eq(items.domain, filters.domain));
  /* META_TAG_V1 筛选: restrict to a pre-computed id set (group/tag/param filter). */
  if (filters.ids) {
    baseConditions.push(filters.ids.length > 0 ? inArray(items.id, filters.ids) : sql`1 = 0`);
  }
  if (filters.q) {
    // D-020 keyword filter pushed into SQL (DB-4): the old shape filtered the
    // page in JS *after* pagination — it could only ever match within one page
    // of rows and made `total` a lie. Substring, case-insensitive, over title,
    // source label and typed text (content_text).
    // F-1 (strict re-audit): escape LIKE metacharacters — the JS filter was a
    // plain substring match, so raw LIKE would turn `%`/`_` into wildcards.
    const needle = `%${filters.q.toLowerCase().replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
    baseConditions.push(or(
      sql`lower(${items.title}) like ${needle}`,
      sql`lower(${items.source_label}) like ${needle}`,
      sql`exists (select 1 from item_content qc where qc.item_id = ${items.id} and lower(coalesce(qc.content_text, '')) like ${needle})`,
    )!);
  }
  // total must describe exactly the rows a page can draw from — filter and
  // scope conditions, but never the cursor keyset (F8).
  const conditions = [...baseConditions];
  const cursor = filters.cursor ? decodeCursor(filters.cursor) : undefined;
  if (cursor) {
    const keyset = or(
      lt(items.updated_at, new Date(cursor.at)),
      and(eq(items.updated_at, new Date(cursor.at)), lt(items.id, cursor.id)),
    );
    if (keyset) conditions.push(keyset);
  }
  const rows = await db
    .select()
    .from(items)
    .where(and(...conditions))
    .orderBy(desc(items.updated_at), desc(items.id))
    .limit(limit + 1);
  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;

  // DB-4: fetch content only for the page's rows — this used to pull the whole
  // item_content table per request (multi-MB at 10k items; the list endpoint
  // was 686ms p50 because of it).
  const contents = page.length > 0
    ? await db.select().from(itemContent).where(inArray(itemContent.item_id, page.map((r) => r.id)))
    : [];
  const contentById = new Map(contents.map((c) => [c.item_id, c]));
  const all = page.map((row) => toDTO(row, contentById.get(row.id)));
  const [{ rowCount }] = await db.select({ rowCount: count() }).from(items).where(and(...baseConditions));
  const last = page[page.length - 1];
  return {
    items: all,
    next_cursor: hasMore && last ? encodeCursor(last.updated_at, last.id) : undefined,
    total: Number(rowCount),
  };
}

export async function listItems(
  db: Database,
  filters: { type?: string; domain?: string; q?: string } = {},
): Promise<ItemDTO[]> {
  const conditions = [notDeleted()];
  if (filters.type) conditions.push(eq(items.type, filters.type));
  if (filters.domain) conditions.push(eq(items.domain, filters.domain));
  const rows = await db
    .select()
    .from(items)
    .where(and(...conditions))
    .orderBy(desc(items.updated_at));
  // join typed content in memory so `fields` and the keyword filter see it (D-020)
  const contents = await db.select().from(itemContent);
  const contentById = new Map(contents.map((c) => [c.item_id, c]));
  const all = rows.map((row) => toDTO(row, contentById.get(row.id)));
  if (!filters.q) return all;
  const needle = filters.q.toLowerCase();
  return all.filter((item) => itemTextForFilter(item).includes(needle));
}

/** G8（D-156）：按 owner 取条目（画像取材只认画像用户自己的材料）。 */
export async function listItemsByOwner(db: Database, ownerId: string, limit = 200): Promise<ItemDTO[]> {
  const rows = await db
    .select()
    .from(items)
    .where(and(notDeleted(), eq(items.owner_id, ownerId)))
    .orderBy(desc(items.updated_at))
    .limit(limit);
  const contents = await db.select().from(itemContent);
  const contentById = new Map(contents.map((c) => [c.item_id, c]));
  return rows.map((row) => toDTO(row, contentById.get(row.id)));
}

export async function getItem(db: Database, id: string): Promise<ItemDTO | undefined> {
  /* T203: soft-deleted items are hidden from normal access (trash only) */
  const [row] = await db.select().from(items).where(and(eq(items.id, id), notDeleted())).limit(1);
  if (!row) return undefined;
  const [content] = await db.select().from(itemContent).where(eq(itemContent.item_id, id)).limit(1);
  return toDTO(row, content);
}

/** D-162 P0: find the live item produced by a source snapshot (by source_label). */
export async function getItemBySourceLabel(db: Database, sourceLabel: string): Promise<ItemDTO | undefined> {
  const [row] = await db.select().from(items)
    .where(and(eq(items.source_label, sourceLabel), notDeleted()))
    .orderBy(desc(items.updated_at)).limit(1);
  if (!row) return undefined;
  const [content] = await db.select().from(itemContent).where(eq(itemContent.item_id, row.id)).limit(1);
  return toDTO(row, content);
}

export async function createItem(
  db: Database,
  body: CreateItemBody,
  prepareFields?: (id: string, fields: ItemFields) => Promise<ItemFields>,
  ownerId?: string,
): Promise<ItemDTO> {
  const id = idFor(body.type);
  const now = new Date();
  // File/storage preparation happens before the transaction: it is not transactional.
  const rawFields = body.fields ?? {};
  const fields = prepareFields ? await prepareFields(id, rawFields) : rawFields;
  // O1-4: items + content + events commit or roll back together.
  await db.transaction(async (tx) => {
    const t = tx as unknown as Database;
    await t.insert(items).values({
      id,
      type: body.type,
      title: body.title,
      domain: body.domain ?? 'knowledge',
      origin: body.origin ?? 'user',
      source_label: body.source_label ?? '',
      status: defaultStatus(body.type),
      owner_id: ownerId ?? 'usr_local',
      created_at: now,
      updated_at: now,
    });
    const content: Record<string, string | null> = { item_id: id };
    for (const key of fieldKeysFor(body.type)) content[key] = fields[key] ?? null;
    await t.insert(itemContent).values(content as typeof itemContent.$inferInsert);
    await t.insert(events).values({
      id: `evt_${randomUUID()}`,
      item_id: id,
      at: now,
      actor: body.origin ?? 'user',
      actor_id: ownerId ?? 'usr_local',
      action: 'created',
      detail: `${body.type} created`,
    });
  });
  return getItem(db, id) as Promise<ItemDTO>;
}

export async function updateItem(
  db: Database,
  id: string,
  body: UpdateItemBody,
  opts: {
    actor?: 'user' | 'agent' | 'system';
    via?: string;
    /** C5：客户端看到的版本。传了就是严格乐观锁（冲突 → ItemVersionConflictError）；不传则内部重试保 last-write-wins。 */
    expectedVersion?: number;
  } = {},
): Promise<ItemDTO | undefined> {
  /* C5：乐观锁。原实现是 getItem → 拼新值 → update，中间没有版本条件：
     两个并发 PATCH 后写覆盖先写，静默丢更新，正文与事件表还能不一致。
     现在条件更新带 version，更新 0 行即冲突。 */
  /* 契约里把它放在 body.expected_version；opts 版本供内部调用（提案应用等）直传。 */
  const expected = opts.expectedVersion ?? body.expected_version;
  const STRICT = expected !== undefined;
  const MAX_ATTEMPTS = STRICT ? 1 : 20;
  let attempt = 0;
  while (attempt < MAX_ATTEMPTS) {
    attempt += 1;
    const current = await getItem(db, id);
    if (!current) return undefined;
    if (STRICT && current.version !== expected) {
      throw new ItemVersionConflictError(expected as number, current.version);
    }
    const now = new Date();
    const applied = await applyUpdate(db, id, current, body, now, opts);
    if (applied) return getItem(db, id);
    /* 严格模式：抢输就报冲突。不做 LWW——客户端明确要求版本校验时，悄悄覆盖是违背契约。 */
    if (STRICT) {
      const latest = await getItem(db, id);
      throw new ItemVersionConflictError(expected as number, latest?.version ?? current.version + 1);
    }
  }
  /* 无版本号（非 STRICT）的重试次数已用完——说明这段时间一直有人在写。
     这时**不能**报冲突：客户端没传 expected_version，它没有冲突的概念，报 409 是错的。
     Last-write-wins：不带版本条件落盘一次，并如实记一条事件说「有竞争写」。 */
  const latest = await getItem(db, id);
  if (!latest) return undefined;
  const now = new Date();
  await db.transaction(async (tx) => {
    const t = tx as unknown as Database;
    await t.update(items).set({
      title: body.title ?? latest.title,
      domain: body.domain ?? latest.domain,
      origin: body.origin ?? latest.origin,
      source_label: body.source_label ?? latest.source_label,
      status: (body.status ?? latest.status) as Status,
      version: latest.version + 1,
      updated_at: now,
    }).where(eq(items.id, id));
    const editable = fieldKeysFor(latest.type);
    const patch: Record<string, string | null> = {};
    for (const key of editable) {
      if (body.fields && key in body.fields) patch[key] = body.fields[key] ?? null;
    }
    if (Object.keys(patch).length > 0) {
      await t.update(itemContent).set(patch).where(eq(itemContent.item_id, id));
    }
    await t.insert(events).values({
      id: `evt_${randomUUID()}`,
      item_id: id,
      at: now,
      actor: opts.actor ?? 'user',
      action: 'updated',
      detail: 'concurrency_retry_exhausted (last-write-wins)',
    });
  });
  return getItem(db, id);
}

/**
 * C5：一次条件更新（带 version 谓词）。返回 false = 有人抢先写了，调用方决定重试或报冲突。
 * 条目行、正文、事件在同一个事务里：要么全成，要么全不成。
 */
async function applyUpdate(
  db: Database,
  id: string,
  current: ItemDTO,
  body: UpdateItemBody,
  now: Date,
  opts: { actor?: 'user' | 'agent' | 'system'; via?: string },
): Promise<boolean> {
  try {
    await db.transaction(async (tx) => {
      const t = tx as unknown as Database;
      const rows = await t
        .update(items)
        .set({
          title: body.title ?? current.title,
          domain: body.domain ?? current.domain,
          origin: body.origin ?? current.origin,
          source_label: body.source_label ?? current.source_label,
          status: (body.status ?? current.status) as Status,
          version: current.version + 1,
          updated_at: now,
        })
        .where(and(eq(items.id, id), eq(items.version, current.version)))
        .returning({ id: items.id });
      if (rows.length === 0) throw new VersionMiss();

      const editable = fieldKeysFor(current.type);
      const patch: Record<string, string | null> = {};
      for (const key of editable) {
        if (body.fields && key in body.fields) patch[key] = body.fields[key] ?? null;
      }
      if (Object.keys(patch).length > 0) {
        await t.update(itemContent).set(patch).where(eq(itemContent.item_id, id));
      }
      await t.insert(events).values({
        id: `evt_${randomUUID()}`,
        item_id: id,
        at: now,
        actor: opts.actor ?? 'user',
        action: body.status && body.status !== current.status ? 'status_changed' : 'updated',
        detail: (Object.keys(body).length > 0
          ? Object.entries(body).flatMap(([k, v]) =>
              k === 'fields' && v && typeof v === 'object' ? Object.keys(v as object).map((fk) => `fields.${fk}`) : [k],
            ).join(', ')
          : 'updated') + (opts.via ? ` | via proposal ${opts.via}` : ''),
      });
    });
    return true;
  } catch (e) {
    if (e instanceof VersionMiss) return false;
    throw e;
  }
}

export async function itemExists(db: Database, id: string): Promise<boolean> {
  const [row] = await db.select({ id: items.id }).from(items).where(eq(items.id, id)).limit(1);
  return Boolean(row);
}

/**
 * C1：按「归属 + 来源标签」判存在。画像是否初始化是**每个用户自己的**状态，
 * 不能用全库 listItems() 判断（那会把别人的画像算成自己的）。
 */
export async function hasOwnedItemWithSourceLabel(
  db: Database,
  sourceLabel: string,
  ownerId: string,
): Promise<boolean> {
  const [row] = await db
    .select({ id: items.id })
    .from(items)
    .where(and(eq(items.source_label, sourceLabel), eq(items.owner_id, ownerId), notDeleted()))
    .limit(1);
  return Boolean(row);
}

export async function deleteItem(db: Database, id: string): Promise<boolean> {
  /* T203 soft delete: row stays (relations/events preserved for restore) */
  const [row] = await db.select({ id: items.id }).from(items).where(and(eq(items.id, id), notDeleted())).limit(1);
  if (!row) return false;
  await db.update(items).set({ deleted_at: new Date() }).where(eq(items.id, id));
  return true;
}

export async function restoreItem(db: Database, id: string): Promise<boolean> {
  const [row] = await db.select({ id: items.id }).from(items).where(eq(items.id, id)).limit(1);
  if (!row) return false;
  await db.update(items).set({ deleted_at: null }).where(eq(items.id, id));
  return true;
}

export async function purgeItem(db: Database, id: string): Promise<boolean> {
  const existing = await itemExists(db, id);
  if (!existing) return false;
  // hard delete: cascades item_content, relations, events, context_members
  await db.delete(items).where(eq(items.id, id));
  return true;
}

export async function listDeletedItems(db: Database, ownerId?: string): Promise<ItemDTO[]> {
  /* C7(A-3)：回收站只列自己的（ownerId 缺省 = 不过滤，仅单机开放模式用）。
     顺带只取涉及的正文行——原来把整张 item_content 拉回来。 */
  const where = ownerId
    ? and(isNotNull(items.deleted_at), eq(items.owner_id, ownerId))
    : isNotNull(items.deleted_at);
  const rows = await db.select().from(items).where(where).orderBy(desc(items.deleted_at));
  if (rows.length === 0) return [];
  const contents = await db.select().from(itemContent).where(inArray(itemContent.item_id, rows.map((r) => r.id)));
  const contentById = new Map(contents.map((c) => [c.item_id, c]));
  return rows.map((row) => toDTO(row, contentById.get(row.id)));
}
