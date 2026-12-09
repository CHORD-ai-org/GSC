import { beforeEach, describe, expect, it } from 'vitest';
import { createDatabase, setDatabase, type DatabaseHandle } from './client.ts';
import { migrationSql } from './migrate.ts';
import { createItem } from '../repo/items.ts';
import { addContextMember, createContext, getContext, setContextBoundary } from '../repo/contexts.ts';

let handle: DatabaseHandle;

beforeEach(async () => {
  handle = createDatabase();
  await handle.exec(migrationSql());
  setDatabase(handle);
});

describe('context boundary (RD-04-002)', () => {
  it('declares missing coverage without changing membership, and undeclared is explicit', async () => {
    const raw = await createItem(handle.db, {
      type: 'raw.document', title: 'Source', domain: 'knowledge', origin: 'import',
      fields: { content_text: 'source text' },
    });
    const concept = await createItem(handle.db, {
      type: 'object.concept', title: 'Concept', domain: 'knowledge', origin: 'user',
      fields: { definition: 'a concept' },
    });

    const context = await createContext(handle.db, {
      title: 'MVP Context', subject: 'Context contract', scope: 'MVP', purpose: '写方案',
    }, 'usr_owner');
    await addContextMember(handle.db, context.id, raw.id);
    await addContextMember(handle.db, context.id, concept.id);

    // No Boundary set yet → explicitly declared=false, never silently "complete".
    const before = await getContext(handle.db, context.id);
    expect(before?.boundary.declared).toBe(false);
    expect(before?.boundary.covers).toBeNull();
    expect(before?.boundary.missing).toBeNull();
    expect(before?.boundary.as_of).toBeNull();

    // Declare a Boundary: what it covers and what it explicitly does not.
    const declared = await setContextBoundary(handle.db, context.id, {
      covers: ['information model', 'context contract'],
      missing: ['领域 09 权限矩阵', '生产部署与多租户'],
      as_of: new Date('2026-12-10T00:00:00Z').toISOString(),
    });
    expect(declared?.boundary.declared).toBe(true);
    expect(declared?.boundary.missing).toEqual(['领域 09 权限矩阵', '生产部署与多租户']);
    expect(declared?.boundary.missing?.length ?? 0).toBeGreaterThan(0);
    expect(declared?.boundary.as_of).toBe('2026-12-10T00:00:00.000Z');

    // Setting Boundary must not add, drop or reorder members.
    const after = await getContext(handle.db, context.id);
    expect(after?.member_ids).toEqual([raw.id, concept.id]);

    // A different Context with no Boundary stays undeclared (no false "complete").
    const other = await createContext(handle.db, {
      title: 'Other', subject: 'x', scope: 'y', purpose: 'z',
    }, 'usr_owner');
    expect((await getContext(handle.db, other.id))?.boundary.declared).toBe(false);

    // Clearing the Boundary returns to declared=false without touching members.
    await setContextBoundary(handle.db, context.id, { covers: null, missing: null, as_of: null });
    const cleared = await getContext(handle.db, context.id);
    expect(cleared?.boundary.declared).toBe(false);
    expect(cleared?.member_ids).toEqual([raw.id, concept.id]);
  });
});
