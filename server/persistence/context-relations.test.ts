import { beforeEach, describe, expect, it } from 'vitest';
import { createDatabase, setDatabase, type DatabaseHandle } from './client.ts';
import { migrationSql } from './migrate.ts';
import { createItem } from '../repo/items.ts';
import { addContextMember, createContext, getContext } from '../repo/contexts.ts';
import { listContextRelations, relateContexts } from '../repo/contextRelations.ts';

let handle: DatabaseHandle;

beforeEach(async () => {
  handle = createDatabase();
  await handle.exec(migrationSql());
  setDatabase(handle);
});

describe('context relations (RD-04-005)', () => {
  it('adds typed edges without copying members; rejects self-links and duplicates', async () => {
    const item = await createItem(handle.db, {
      type: 'raw.document', title: 'Source', domain: 'knowledge', origin: 'import',
      fields: { content_text: 'source' },
    });
    const a = await createContext(handle.db, {
      title: 'Context A', subject: 'base', scope: 'mvp', purpose: 'research',
    }, 'usr_owner');
    const b = await createContext(handle.db, {
      title: 'Context B', subject: 'derived', scope: 'mvp', purpose: 'decision',
    }, 'usr_owner');
    await addContextMember(handle.db, a.id, item.id);

    // B is derived from A.
    const rel = await relateContexts(handle.db, {
      kind: 'derived_from', from: a.id, to: b.id, note: 'B derived from A', by: 'usr_owner',
    });
    expect(rel.ok).toBe(true);
    if (rel.ok) expect(rel.relation.kind).toBe('derived_from');

    // B lists the incoming edge; A lists it as outgoing.
    const viewB = await listContextRelations(handle.db, b.id);
    expect(viewB.incoming.map((r) => r.kind)).toContain('derived_from');
    expect(viewB.incoming[0].from_context_id).toBe(a.id);
    expect(viewB.outgoing).toHaveLength(0);
    const viewA = await listContextRelations(handle.db, a.id);
    expect(viewA.outgoing.map((r) => r.to_context_id)).toContain(b.id);

    // No member copy: B has no members, A still has exactly its one member.
    expect((await getContext(handle.db, b.id))?.member_ids).toEqual([]);
    expect((await getContext(handle.db, a.id))?.member_ids).toEqual([item.id]);

    // Self-link rejected.
    const self = await relateContexts(handle.db, { kind: 'related', from: a.id, to: a.id });
    expect(self.ok).toBe(false);
    if (!self.ok) expect(self.reason).toBe('self_link');

    // Duplicate edge rejected.
    const dup = await relateContexts(handle.db, { kind: 'derived_from', from: a.id, to: b.id });
    expect(dup.ok).toBe(false);
    if (!dup.ok) expect(dup.reason).toBe('duplicate');

    // Unknown kind rejected.
    const bad = await relateContexts(handle.db, { kind: 'invented', from: a.id, to: b.id });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.reason).toBe('unknown_kind');

    // Missing target rejected.
    const missing = await relateContexts(handle.db, { kind: 'reference', from: a.id, to: 'ctx_missing' });
    expect(missing.ok).toBe(false);
    if (!missing.ok) expect(missing.reason).toBe('not_found');

    // A second, different kind between the same pair is allowed (typed edges).
    const supersede = await relateContexts(handle.db, { kind: 'supersede', from: b.id, to: a.id });
    expect(supersede.ok).toBe(true);
  });
});
