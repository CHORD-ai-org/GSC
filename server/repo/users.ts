import { randomUUID } from 'node:crypto';
import { and, asc, eq, sql } from 'drizzle-orm';
import type { Database } from '../persistence/client.ts';
import { clusterShareEvents, shares, users } from '../persistence/schema.ts';
import type { ScopeType } from '../scopes.ts';
import { normalizeShareRole } from '../scopes.ts';
import type { ShareRole } from '../scopes.ts';

export type UserDTO = { id: string; name: string; created_at: string; companion_name?: string | null };

/** 见 server/scopes.ts：ShareRole 与 normalizeShareRole 在那里，随类别注册表一起维护。 */
export type { ShareRole };
export { normalizeShareRole };

export type ShareDTO = { cluster_id: string; user_id: string; name: string; role: ShareRole; created_at: string };

type UserRow = typeof users.$inferSelect;

function toDTO(row: UserRow): UserDTO {
  return { id: row.id, name: row.name, created_at: row.created_at.toISOString() };
}

export async function listUsers(db: Database): Promise<UserDTO[]> {
  const rows = await db.select().from(users).orderBy(asc(users.created_at));
  return rows.map(toDTO);
}

export async function createUser(db: Database, name: string): Promise<UserDTO> {
  const id = `usr_${randomUUID()}`;
  await db.insert(users).values({ id, name, created_at: new Date() });
  return (await db.select().from(users).where(eq(users.id, id)).limit(1)).map(toDTO)[0];
}

export async function deleteUser(db: Database, id: string): Promise<boolean> {
  const [row] = await db.select({ id: users.id }).from(users).where(eq(users.id, id)).limit(1);
  if (!row) return false;
  await db.delete(users).where(eq(users.id, id));
  return true;
}

export async function getUser(db: Database, id: string): Promise<UserDTO | undefined> {
  const [row] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return row ? toDTO(row) : undefined;
}

export async function listShares(db: Database, clusterId: string): Promise<ShareDTO[]> {
  const rows = await db
    .select({ cluster_id: shares.scope_id, user_id: shares.user_id, name: users.name, role: shares.role, created_at: shares.created_at })
    .from(shares)
    .leftJoin(users, eq(shares.user_id, users.id))
    .where(and(eq(shares.scope_type, 'cluster'), eq(shares.scope_id, clusterId)))
    .orderBy(asc(shares.created_at));
  return rows.map((r) => ({
    cluster_id: r.cluster_id,
    user_id: r.user_id,
    name: r.name ?? r.user_id,
    role: normalizeShareRole(r.role),
    created_at: r.created_at.toISOString(),
  }));
}

async function audit(db: Database, clusterId: string, userId: string, role: string, action: string) {
  await db.insert(clusterShareEvents).values({
    id: `sev_${randomUUID()}`,
    cluster_id: clusterId,
    user_id: userId,
    role,
    action,
    at: new Date(),
  });
}

export async function shareCluster(
  db: Database,
  clusterId: string,
  userId: string,
  role: ShareRole,
): Promise<{ ok: true } | { ok: false; reason: 'not_found' | 'conflict'; message: string }> {
  const all = await db.select().from(shares).where(and(eq(shares.scope_type, 'cluster'), eq(shares.scope_id, clusterId)));
  if (all.some((s) => s.user_id === userId)) {
    return { ok: false, reason: 'conflict', message: 'Already shared with this user' };
  }
  await db.insert(shares).values({ scope_type: 'cluster', scope_id: clusterId, user_id: userId, role, created_at: new Date() });
  await audit(db, clusterId, userId, role, 'granted');
  return { ok: true };
}

export async function revokeShare(db: Database, clusterId: string, userId: string): Promise<boolean> {
  const all = await db.select().from(shares).where(and(eq(shares.scope_type, 'cluster'), eq(shares.scope_id, clusterId)));
  const target = all.find((s) => s.user_id === userId);
  if (!target) return false;
  await db
    .delete(shares)
    .where(and(eq(shares.scope_type, 'cluster'), eq(shares.scope_id, clusterId), eq(shares.user_id, userId)));
  await audit(db, clusterId, userId, target.role, 'revoked');
  return true;
}

export async function shareFor(
  db: Database,
  scopeId: string,
  userId: string,
  scopeType: ScopeType = 'cluster',
): Promise<ShareRole | null> {
  const rows = await db
    .select({ role: shares.role })
    .from(shares)
    .where(and(
      eq(shares.scope_type, scopeType),
      eq(shares.scope_id, scopeId),
      eq(shares.user_id, userId),
    ))
    .limit(1);
  return rows[0] ? normalizeShareRole(rows[0].role) : null;
}

/**
 * RD-04-004：通用共享授予，复用同一张 `shares` 表（不新增存储）。
 * 不做审计：`cluster_share_events` 是 Cluster 专属（有 cluster_id 外键）；Context 授权的
 * 审计痕迹是单独缺口（领域 09/10）。
 */
export async function grantScopeShare(
  db: Database,
  scopeType: ScopeType,
  scopeId: string,
  userId: string,
  role: ShareRole,
): Promise<{ ok: true } | { ok: false; reason: 'conflict'; message: string }> {
  const existing = await db
    .select()
    .from(shares)
    .where(and(eq(shares.scope_type, scopeType), eq(shares.scope_id, scopeId)));
  if (existing.some((s) => s.user_id === userId)) {
    return { ok: false, reason: 'conflict', message: 'Already shared with this user' };
  }
  await db.insert(shares).values({ scope_type: scopeType, scope_id: scopeId, user_id: userId, role, created_at: new Date() });
  return { ok: true };
}

/** RD-04-004：撤销即删除该授权行；删除后 `shareFor` 立刻返回 null（即时失效）。 */
export async function revokeScopeShare(
  db: Database,
  scopeType: ScopeType,
  scopeId: string,
  userId: string,
): Promise<boolean> {
  const rows = await db
    .select()
    .from(shares)
    .where(and(eq(shares.scope_type, scopeType), eq(shares.scope_id, scopeId), eq(shares.user_id, userId)));
  if (rows.length === 0) return false;
  await db
    .delete(shares)
    .where(and(eq(shares.scope_type, scopeType), eq(shares.scope_id, scopeId), eq(shares.user_id, userId)));
  return true;
}

export async function setCompanionName(db: Database, id: string, companionName: string): Promise<void> {
  // 0017 轻量补列（companion_name 未进 drizzle users 定义，走原始 SQL 模板）
  await db.execute(sql`UPDATE users SET companion_name = ${companionName} WHERE id = ${id}`);
}

export async function getCompanionName(db: Database, id: string): Promise<string | null> {
  const res = await db.execute<{ companion_name: string | null }>(
    sql`SELECT companion_name FROM users WHERE id = ${id}`,
  );
  const rows = (res as unknown as { rows?: { companion_name: string | null }[] }).rows ?? [];
  return rows[0]?.companion_name ?? null;
}

/** G9：某人在某个类别下被共享到的全部单元 id（authz 的可见性过滤用）。 */
export async function sharedScopeIds(
  db: Database,
  scopeType: ScopeType,
  userId: string,
): Promise<string[]> {
  const rows = await db
    .select({ scope_id: shares.scope_id })
    .from(shares)
    .where(and(eq(shares.scope_type, scopeType), eq(shares.user_id, userId)));
  return rows.map((r) => r.scope_id);
}
