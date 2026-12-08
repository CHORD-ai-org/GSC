import { describe, expect, it } from 'vitest';
import { createDatabase } from './persistence/client.ts';
import { migrationSql } from './persistence/migrate.ts';
import { users } from './persistence/schema.ts';
import { createItem } from './repo/items.ts';
import { createCluster } from './repo/clusters.ts';
import { listRecent } from './repo/recent.ts';

const A = 'usr_recent_a';
const B = 'usr_recent_b';

async function fresh() {
  const h = createDatabase();
  await h.exec(migrationSql());
  await h.db.insert(users).values([
    { id: A, name: 'A', created_at: new Date() },
    { id: B, name: 'B', created_at: new Date() },
  ]);
  return h;
}

describe('B4 — recent aggregation', () => {
  it('returns newest first across kinds', async () => {
    const h = await fresh();
    await createItem(h.db, { type: 'raw.document', title: 'raw one', domain: 'knowledge', origin: 'user', fields: {} }, undefined, A);
    await createItem(h.db, { type: 'object.concept', title: 'concept one', domain: 'knowledge', origin: 'user', fields: {} }, undefined, A);
    await createCluster(h.db, { title: 'cluster one' }, A);
    const page = await listRecent(h.db, A, { limit: 20, scope: 'all', visible: null, unrestricted: true });
    expect(page.entries.length).toBe(3);
    const kinds = page.entries.map((e) => e.kind).sort();
    expect(kinds).toEqual(['cluster', 'object', 'raw']);
    const times = page.entries.map((e) => e.updated_at);
    expect([...times].sort().reverse()).toEqual(times);
  });

  it('scope filters to one kind', async () => {
    const h = await fresh();
    await createItem(h.db, { type: 'raw.document', title: 'raw', domain: 'knowledge', origin: 'user', fields: {} }, undefined, A);
    await createCluster(h.db, { title: 'cluster' }, A);
    const rawOnly = await listRecent(h.db, A, { limit: 20, scope: 'raw', visible: null, unrestricted: true });
    expect(rawOnly.entries.every((e) => e.kind === 'raw')).toBe(true);
    const clusterOnly = await listRecent(h.db, A, { limit: 20, scope: 'cluster', visible: null, unrestricted: true });
    expect(clusterOnly.entries.every((e) => e.kind === 'cluster')).toBe(true);
  });

  it('another viewer never sees private items (owner-scoped visibility)', async () => {
    const h = await fresh();
    await createItem(h.db, { type: 'raw.document', title: 'private to A', domain: 'knowledge', origin: 'user', fields: {} }, undefined, A);
    // B is restricted: pass an empty-visible predicate equivalent by scope check.
    const asB = await listRecent(h.db, B, { limit: 20, scope: 'all', visible: null, unrestricted: false });
    expect(asB.entries.some((e) => e.title === 'private to A')).toBe(false);
    const asA = await listRecent(h.db, A, { limit: 20, scope: 'all', visible: null, unrestricted: true });
    expect(asA.entries.some((e) => e.title === 'private to A')).toBe(true);
  });

  it('limit and cursor page without duplicates', async () => {
    const h = await fresh();
    for (let i = 0; i < 5; i += 1) {
      await createItem(h.db, { type: 'raw.document', title: `doc ${i}`, domain: 'knowledge', origin: 'user', fields: {} }, undefined, A);
    }
    const first = await listRecent(h.db, A, { limit: 2, scope: 'raw', visible: null, unrestricted: true });
    expect(first.entries).toHaveLength(2);
    expect(first.next_cursor).toBeTruthy();
    const second = await listRecent(h.db, A, { limit: 2, scope: 'raw', visible: null, unrestricted: true, cursor: first.next_cursor });
    expect(second.entries.some((e) => first.entries.some((f) => f.id === e.id))).toBe(false);
  });
});
