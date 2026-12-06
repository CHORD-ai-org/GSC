/**
 * Authorization decision point (B2) — one module answering "what may this
 * viewer do", instead of four hand-copied shapes spread across the router.
 *
 * Policy (D-092): invisible resource → 404 'not found' (hide existence);
 * visible but insufficient role → 403 'forbidden'. Token-scope denials
 * (read-only token writing) are a separate concern and stay 403 upstream.
 *
 * Everything here crosses the same seam callers and tests use: build one
 * Authz per request with `createAuthz(config, db, viewerId)`.
 */
import { eq, sql, type SQL } from 'drizzle-orm';
import type { Config } from './config.ts';
import type { Database } from './persistence/client.ts';
import { clusterMembers, clusters, contexts, items, shares } from './persistence/schema.ts';
import { clusterOwner, itemOwner, sharedClusterIds, sharedItemIds } from './repo/clusters.ts';
import { shareFor } from './repo/users.ts';
import type { ScopeType } from './scopes.ts';
import type { ShareRole } from './scopes.ts';
import { DEFAULT_USER_ID } from './storage/tokens.ts';

export type ClusterRole = 'owner' | 'view' | 'edit' | 'manage';

export type Authz = {
  /** default single-user mode: no ownership enforcement */
  unrestricted: boolean;
  viewerId: string;
  /** viewer may see the item (owner, or member of a cluster shared to them) */
  canViewItem(itemId: string): Promise<boolean>;
  /** null = no filtering; otherwise the set of item ids the viewer may see */
  visibleItemIds(): Promise<Set<string> | null>;
  /**
   * 与 visibleItemIds 同语义，但作为 SQL 谓词直接进查询（不把 id 拉回进程）。
   * C3 的落点：列表/搜索/事件/聚合都用它，`visibleItemIds()` 只剩少数需要 Set 的地方。
   * null = 不过滤（单机开放模式）。
   */
  visibleItemPredicate(): SQL | null;
  /** viewer 可见的分组/上下文 id；null = 不过滤（搜索按分组/上下文分组用）。 */
  visibleClusterIds(): Promise<Set<string> | null>;
  visibleContextIds(): Promise<Set<string> | null>;
  /** null = invisible (deny 404); otherwise the viewer's role on the cluster */
  clusterRole(clusterId: string): Promise<ClusterRole | null>;
  /** G9：按类别取共享角色（owner 概念只在 cluster；其他类别由各自的 scope 决定） */
  scopeRole(scopeType: ScopeType, scopeId: string): Promise<ShareRole | null>;
  /** null = allowed to write; 'hidden' → deny 404; 'forbidden' → deny 403 */
  itemWriteDenied(itemId: string): Promise<'hidden' | 'forbidden' | null>;
  /** 物理删除/恢复：owner-only（共享人不是 owner，即便有 edit/manage） */
  itemDestroyDenied(itemId: string): Promise<'hidden' | 'forbidden' | null>;
};

export function createAuthz(config: Config, db: Database, viewerId: string): Authz {
  const unrestricted = !config.authRequired && viewerId === DEFAULT_USER_ID;

  /** 该条目所在分组里，viewer 的角色集合（一个人可能在多个分组里，取并集）。 */
  async function itemShareRoles(itemId: string): Promise<ClusterRole[]> {
    const memberships = await db
      .select({ cluster_id: clusterMembers.cluster_id })
      .from(clusterMembers)
      .where(eq(clusterMembers.item_id, itemId));
    const roles: ClusterRole[] = [];
    for (const m of memberships) {
      const role = await shareFor(db, m.cluster_id, viewerId);
      if (role) roles.push(role);
    }
    return roles;
  }

  async function canViewItem(itemId: string): Promise<boolean> {
    if (unrestricted) return true;
    if ((await itemOwner(db, itemId)) === viewerId) return true;
    return (await itemShareRoles(itemId)).length > 0;
  }

  async function visibleItemIds(): Promise<Set<string> | null> {
    if (unrestricted) return null; // null = no filtering
    const visible = new Set<string>();
    // One query for ownership (id + owner only — no content join), one for shares.
    const rows = await db.select({ id: items.id, owner: items.owner_id }).from(items);
    for (const row of rows) {
      if (row.owner === viewerId) visible.add(row.id);
    }
    for (const id of await sharedItemIds(db, viewerId)) visible.add(id);
    return visible;
  }

  /**
   * 可见性谓词（C3）：owner 或「所在分组被共享给 viewer」。
   * 直接进 SQL，避免把全表 id 拉回进程再拼 IN(...)。
   * 语义必须与 visibleItemIds() 完全等价——两者由同一份规则推导。
   */
  function visibleItemPredicate(): SQL | null {
    if (unrestricted) return null;
    return sql`(${items.owner_id} = ${viewerId} or exists (
      select 1 from ${clusterMembers} cm
      join ${shares} s on s.scope_type = 'cluster' and s.scope_id = cm.cluster_id
      where cm.item_id = ${items.id} and s.user_id = ${viewerId}
    ))`;
  }

  async function visibleClusterIds(): Promise<Set<string> | null> {
    if (unrestricted) return null;
    const visible = new Set<string>();
    const owned = await db.select({ id: clusters.id }).from(clusters).where(eq(clusters.owner_id, viewerId));
    for (const row of owned) visible.add(row.id);
    for (const id of await sharedClusterIds(db, viewerId)) visible.add(id);
    return visible;
  }

  /** 上下文目前只有 owner 可见（没有共享通道）——与 contextHidden 同一口径。 */
  async function visibleContextIds(): Promise<Set<string> | null> {
    if (unrestricted) return null;
    const rows = await db.select({ id: contexts.id }).from(contexts).where(eq(contexts.owner_id, viewerId));
    return new Set(rows.map((r) => r.id));
  }

  /** 泛化入口：任何类别的共享角色都从这里取，权限代码不分类别。 */
  async function scopeRole(scopeType: ScopeType, scopeId: string): Promise<ShareRole | null> {
    if (unrestricted) return 'manage';
    return shareFor(db, scopeId, viewerId, scopeType);
  }

  async function clusterRole(clusterId: string): Promise<ClusterRole | null> {
    if (unrestricted) return 'owner';
    if ((await clusterOwner(db, clusterId)) === viewerId) return 'owner';
    return (await shareFor(db, clusterId, viewerId, 'cluster')) ?? null;
  }

  /**
   * G9 角色语义落到写判定：owner / manage / edit 可写；view 只读（403）；
   * 完全看不到的人仍是 404（不泄露存在）。manage 与 edit 在这一层的差别不体现——
   * 裁决权是提案层的事，由 proposals 的 owner/manage 判定，不在这里。
   */
  async function itemWriteDenied(itemId: string): Promise<'hidden' | 'forbidden' | null> {
    if (unrestricted) return null;
    if ((await itemOwner(db, itemId)) === viewerId) return null;
    const roles = await itemShareRoles(itemId);
    if (roles.length === 0) return 'hidden';
    if (roles.some((r) => r === 'edit' || r === 'manage')) return null;
    return 'forbidden';
  }

  /**
   * 物理删除 / 恢复：只有 owner 能做。edit/manage 共享人可以改内容，但不能让别人
   * 的东西消失（不可逆操作与写权限不是一档）。返回语义与 itemWriteDenied 一致。
   */
  async function itemDestroyDenied(itemId: string): Promise<'hidden' | 'forbidden' | null> {
    if (unrestricted) return null;
    const owner = await itemOwner(db, itemId);
    if (owner === viewerId) return null;
    if (owner === undefined) return 'hidden';
    return (await itemShareRoles(itemId)).length > 0 ? 'forbidden' : 'hidden';
  }

  return {
    unrestricted, viewerId, canViewItem, visibleItemIds, visibleItemPredicate,
    visibleClusterIds, visibleContextIds, clusterRole, scopeRole, itemWriteDenied,
    itemDestroyDenied,
  };
}
