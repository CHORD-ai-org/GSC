/**
 * P5 (assumed) — change digests for agents. Push is NOT implemented: hosts do
 * not confirm subscriptions/listen support, and pushing content is a token and
 * privacy hazard. Instead: summary events only (no body), pulled on demand,
 * with per-agent opt-in and a quiet period.
 *
 * Summary shape (research §8.3): { cluster_id, changed: [...], at, ref }
 * changed categories: cluster | members | content
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { and, eq, gt, inArray } from 'drizzle-orm';
import type { Database } from './persistence/client.ts';
import { clusterMembers, clusters, events } from './persistence/schema.ts';

export type ChangeCategory = 'cluster' | 'members' | 'content';
export type ChangeDigest = { cluster_id: string; changed: ChangeCategory[]; at: string; ref: string };

export type WatchSubscription = {
  id: string;
  user_id: string;
  agent: string;
  cluster_id: string;
  quiet_minutes: number;
  enabled: boolean;
  last_notified_at: string | null;
  created_at: string;
};

const DEFAULT_FILE = '.data/watch-subscriptions.json';
const MAX_QUIET_MINUTES = 24 * 60;

export class WatchStore {
  private readonly file: string;
  constructor(file: string = process.env.GSC_WATCH_FILE ?? DEFAULT_FILE) { this.file = file; }

  private all(): WatchSubscription[] {
    try {
      return existsSync(this.file) ? JSON.parse(readFileSync(this.file, 'utf8')) as WatchSubscription[] : [];
    } catch {
      return [];
    }
  }

  private save(rows: WatchSubscription[]): void {
    mkdirSync(path.dirname(this.file), { recursive: true });
    writeFileSync(this.file, `${JSON.stringify(rows, null, 2)}\n`, 'utf8');
  }

  upsert(input: Omit<WatchSubscription, 'id' | 'created_at' | 'last_notified_at'>): WatchSubscription {
    const rows = this.all();
    const existing = rows.find((r) => r.user_id === input.user_id && r.agent === input.agent && r.cluster_id === input.cluster_id);
    if (existing) {
      existing.quiet_minutes = Math.min(Math.max(input.quiet_minutes, 0), MAX_QUIET_MINUTES);
      existing.enabled = input.enabled;
      this.save(rows);
      return existing;
    }
    const row: WatchSubscription = {
      id: `wat_${randomUUID()}`, ...input,
      quiet_minutes: Math.min(Math.max(input.quiet_minutes, 0), MAX_QUIET_MINUTES),
      last_notified_at: null, created_at: new Date().toISOString(),
    };
    rows.push(row);
    this.save(rows);
    return row;
  }

  list(userId: string, agent?: string): WatchSubscription[] {
    return this.all().filter((r) => r.user_id === userId && (!agent || r.agent === agent));
  }

  remove(userId: string, id: string): boolean {
    const rows = this.all();
    const next = rows.filter((r) => !(r.id === id && r.user_id === userId));
    if (next.length === rows.length) return false;
    this.save(next);
    return true;
  }

  /** Returns the row when a digest may be surfaced; null inside the quiet window. */
  mayNotify(row: WatchSubscription, now = Date.now()): boolean {
    if (!row.enabled) return false;
    if (!row.last_notified_at) return true;
    return now - new Date(row.last_notified_at).getTime() >= row.quiet_minutes * 60_000;
  }

  markNotified(userId: string, id: string, at = new Date().toISOString()): void {
    const rows = this.all();
    const row = rows.find((r) => r.id === id && r.user_id === userId);
    if (!row) return;
    row.last_notified_at = at;
    this.save(rows);
  }
}

function digestRef(clusterId: string, changed: ChangeCategory[], at: string): string {
  return `${clusterId}:${changed.sort().join('+')}:${at}`;
}

/** Compute summary digests for clusters visible to this user. No content. */
export async function computeChangeDigests(
  db: Database,
  input: { userId: string; since: string; clusterIds?: string[] },
): Promise<ChangeDigest[]> {
  const since = new Date(input.since);
  if (Number.isNaN(since.getTime())) return [];
  const rows = await db.select().from(clusters).where(gt(clusters.updated_at, since));
  const visible = input.clusterIds?.length ? rows.filter((r) => input.clusterIds!.includes(r.id)) : rows;
  if (visible.length === 0) return [];

  const ids = visible.map((r) => r.id);
  const members = await db.select().from(clusterMembers).where(inArray(clusterMembers.cluster_id, ids));
  const memberItemIds = [...new Set(members.map((m) => m.item_id))];
  const recentEvents = memberItemIds.length
    ? await db.select().from(events).where(and(gt(events.at, since), inArray(events.item_id, memberItemIds)))
    : [];

  return visible.map((cluster) => {
    const changed: ChangeCategory[] = [];
    if (cluster.updated_at > since) changed.push('cluster');
    if (members.some((m) => m.cluster_id === cluster.id && m.added_at > since)) changed.push('members');
    if (recentEvents.some((e) => memberItemIds.includes(e.item_id))) changed.push('content');
    const at = new Date(Math.max(
      cluster.updated_at.getTime(),
      ...members.filter((m) => m.cluster_id === cluster.id).map((m) => m.added_at.getTime()),
      0,
    )).toISOString();
    return {
      cluster_id: cluster.id,
      changed: changed.length ? changed : ['cluster'],
      at,
      ref: digestRef(cluster.id, changed.length ? changed : ['cluster'], at),
    };
  });
}
