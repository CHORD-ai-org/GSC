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
import { eq } from 'drizzle-orm';
import type { Config } from './config.ts';
import type { Database } from './persistence/client.ts';
import { clusterMembers, items } from './persistence/schema.ts';
import { clusterOwner, itemOwner, sharedItemIds } from './repo/clusters.ts';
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
  /** null = invisible (deny 404); otherwise the viewer's role on the cluster */
  clusterRole(clusterId: string): Promise<ClusterRole | null>;
  /** G9：按类别取共享角色（owner 概念只在 cluster；其他类别由各自的 scope 决定） */
  scopeRole(scopeType: ScopeType, scopeId: string): Promise<ShareRole | null>;
  /** null = allowed to write; 'hidden' → deny 404; 'forbidden' → deny 403 */
  itemWriteDenied(itemId: string): Promise<'hidden' | 'forbidden' | null>;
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

  return { unrestricted, viewerId, canViewItem, visibleItemIds, clusterRole, scopeRole, itemWriteDenied };
}
