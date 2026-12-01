/**
 * Public read-only AI links (project-level, 30 days, revocable).
 * The URL is the credential: 32 random bytes, stored only as SHA-256.
 * Anyone with the link can read one cluster's projection — nothing else.
 */
import { createHash, randomBytes } from 'node:crypto';
import { and, desc, eq, isNull } from 'drizzle-orm';
import type { Database } from '../persistence/client.ts';
import { shareLinks } from '../persistence/schema.ts';

export const SHARE_LINK_TTL_DAYS = 30;

export type ShareLinkDTO = {
  id: string;
  cluster_id: string;
  expires_at: string;
  revoked_at: string | null;
  access_count: number;
  last_access_at: string | null;
  created_at: string;
};

function hash(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function toDTO(row: typeof shareLinks.$inferSelect): ShareLinkDTO {
  return {
    id: row.id,
    cluster_id: row.cluster_id,
    expires_at: row.expires_at.toISOString(),
    revoked_at: row.revoked_at ? row.revoked_at.toISOString() : null,
    access_count: row.access_count,
    last_access_at: row.last_access_at ? row.last_access_at.toISOString() : null,
    created_at: row.created_at.toISOString(),
  };
}

/** Returns the plaintext token exactly once. Only its hash is persisted. */
export async function createShareLink(
  db: Database,
  input: { clusterId: string; ownerId: string; ttlDays?: number },
): Promise<{ link: ShareLinkDTO; token: string; url_path: string }> {
  const token = `gsl_${randomBytes(32).toString('base64url')}`;
  const now = new Date();
  const days = Math.min(Math.max(input.ttlDays ?? SHARE_LINK_TTL_DAYS, 1), SHARE_LINK_TTL_DAYS);
  const row = await db.insert(shareLinks).values({
    id: `shl_${randomBytes(8).toString('hex')}`,
    token_hash: hash(token),
    cluster_id: input.clusterId,
    owner_id: input.ownerId,
    expires_at: new Date(now.getTime() + days * 86_400_000),
    created_at: now,
  }).returning().then((r) => r[0]);
  return { link: toDTO(row), token, url_path: `/p/${token}` };
}

export async function listShareLinks(db: Database, clusterId: string): Promise<ShareLinkDTO[]> {
  const rows = await db.select().from(shareLinks)
    .where(eq(shareLinks.cluster_id, clusterId))
    .orderBy(desc(shareLinks.created_at));
  return rows.map(toDTO);
}

export async function revokeShareLink(db: Database, clusterId: string, id: string): Promise<boolean> {
  const rows = await db.update(shareLinks)
    .set({ revoked_at: new Date() })
    .where(and(eq(shareLinks.id, id), eq(shareLinks.cluster_id, clusterId), isNull(shareLinks.revoked_at)))
    .returning({ id: shareLinks.id });
  return rows.length > 0;
}

export type ResolvedShareLink = { id: string; cluster_id: string; expires_at: Date };

/** Public read gate: invalid, expired, or revoked all look identical (404). */
export async function resolveShareLink(db: Database, token: string): Promise<ResolvedShareLink | null> {
  if (!token.startsWith('gsl_')) return null;
  const row = await db.select().from(shareLinks)
    .where(eq(shareLinks.token_hash, hash(token))).then((r) => r[0]);
  if (!row || row.revoked_at || row.expires_at.getTime() <= Date.now()) return null;
  await db.update(shareLinks)
    .set({ access_count: row.access_count + 1, last_access_at: new Date() })
    .where(eq(shareLinks.id, row.id));
  return { id: row.id, cluster_id: row.cluster_id, expires_at: row.expires_at };
}
