import { beforeEach, describe, expect, it } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { eq } from 'drizzle-orm';
import { createDatabase, type DatabaseHandle } from './persistence/client.ts';
import { migrationSql } from './persistence/migrate.ts';
import { clusterMembers, clusters, users } from './persistence/schema.ts';
import { createItem } from './repo/items.ts';
import { WatchStore, computeChangeDigests } from './watch.ts';

let handle: DatabaseHandle;
const USER = 'usr_watch';

beforeEach(async () => {
  handle = createDatabase();
  await handle.exec(migrationSql());
  await handle.db.insert(users).values({ id: USER, name: 'Watch fixture', created_at: new Date() });
});

describe('P5 (assumed) — summary change digests', () => {
  it('reports cluster/members/content categories without content', async () => {
    const since = new Date(Date.now() - 60_000);
    const cluster = await handle.db.insert(clusters).values({
      id: 'clu_w1', title: 'Watch me', description: 'secret body', owner_id: USER,
      created_at: new Date(), updated_at: new Date(),
    }).returning().then((r) => r[0]);
    const item = await createItem(handle.db, { type: 'raw.document', title: 'Item', domain: 'knowledge', origin: 'user', fields: { content_text: 'body text' } });
    await handle.db.insert(clusterMembers).values({ cluster_id: cluster.id, item_id: item.id, added_at: new Date() });

    const digests = await computeChangeDigests(handle.db, { userId: USER, since: since.toISOString() });
    const d = digests.find((x) => x.cluster_id === 'clu_w1');
    expect(d).toBeDefined();
    expect(d!.changed).toContain('members');
    expect(d!.changed).toContain('cluster');
    expect(JSON.stringify(d)).not.toContain('secret body');
    expect(JSON.stringify(d)).not.toContain('body text');
    expect(d!.ref).toContain('clu_w1');
  });

  it('returns nothing for a since later than the change', async () => {
    await handle.db.insert(clusters).values({
      id: 'clu_w2', title: 'Old', description: '', owner_id: USER,
      created_at: new Date(Date.now() - 3600_000), updated_at: new Date(Date.now() - 3600_000),
    });
    const digests = await computeChangeDigests(handle.db, { userId: USER, since: new Date().toISOString() });
    expect(digests.find((x) => x.cluster_id === 'clu_w2')).toBeUndefined();
  });
});

describe('P5 — per-agent subscriptions and quiet period', () => {
  it('suppresses digests inside the quiet window and re-allows after it', () => {
    const store = new WatchStore(path.join(mkdtempSync(path.join(tmpdir(), 'gsc-watch-')), 'w.json'));
    const sub = store.upsert({ user_id: USER, agent: 'codex', cluster_id: 'clu_w1', quiet_minutes: 30, enabled: true });
    expect(store.mayNotify(sub)).toBe(true);
    store.markNotified(USER, sub.id, new Date().toISOString());
    const after = store.list(USER, 'codex')[0];
    expect(store.mayNotify(after)).toBe(false);
    expect(store.mayNotify(after, Date.now() + 31 * 60_000)).toBe(true);
  });

  it('keeps subscriptions per user and caps the quiet window', () => {
    const store = new WatchStore(path.join(mkdtempSync(path.join(tmpdir(), 'gsc-watch-')), 'w.json'));
    const sub = store.upsert({ user_id: USER, agent: 'cursor', cluster_id: 'clu_x', quiet_minutes: 99_999, enabled: true });
    expect(sub.quiet_minutes).toBe(1440);
    expect(store.list('usr_other')).toHaveLength(0);
    expect(store.remove('usr_other', sub.id)).toBe(false);
    expect(store.remove(USER, sub.id)).toBe(true);
  });
});
