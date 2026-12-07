import { beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { createDatabase, setDatabase, type DatabaseHandle } from './client.ts';
import { migrationSql } from './migrate.ts';
import { createItem } from '../repo/items.ts';
import {
  addContextMember,
  contextOwner,
  createContext,
  getContext,
  removeContextMember,
  updateContext,
} from '../repo/contexts.ts';
import { contextMembers, itemContent, items } from './schema.ts';

let handle: DatabaseHandle;

beforeEach(async () => {
  handle = createDatabase();
  await handle.exec(migrationSql());
  setDatabase(handle);
});

describe('context contract invariants', () => {
  it('serves two consumers from one explicit membership without copying items', async () => {
    const raw = await createItem(handle.db, {
      type: 'raw.document',
      title: 'Source paper',
      domain: 'knowledge',
      origin: 'import',
      fields: { content_text: 'Original source' },
    });
    const concept = await createItem(handle.db, {
      type: 'object.concept',
      title: 'Concept',
      domain: 'knowledge',
      origin: 'user',
      fields: { definition: 'A concept' },
    });

    const context = await createContext(handle.db, {
      title: 'Knowledge Context',
      subject: 'Context contract',
      scope: 'MVP',
      purpose: '写方案',
    }, 'usr_owner');
    expect(await contextOwner(handle.db, context.id)).toBe('usr_owner');

    const first = await addContextMember(handle.db, context.id, raw.id);
    const second = await addContextMember(handle.db, context.id, concept.id);
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    const duplicate = await addContextMember(handle.db, context.id, raw.id);
    expect(duplicate.ok).toBe(false);
    if (!duplicate.ok) expect(duplicate.reason).toBe('duplicate');

    // Two consumers ("write a proposal" and "make a decision") read the same explicit membership.
    const writerView = await getContext(handle.db, context.id);
    const decisionView = await getContext(handle.db, context.id);
    expect(writerView?.member_ids).toEqual([raw.id, concept.id]);
    expect(decisionView?.member_ids).toEqual(writerView?.member_ids);

    // Changing the task-facing purpose does not copy or drop members.
    const updated = await updateContext(handle.db, context.id, { purpose: '做决策' });
    expect(updated?.purpose).toBe('做决策');
    const afterPurpose = await getContext(handle.db, context.id);
    expect(afterPurpose?.member_ids).toEqual([raw.id, concept.id]);

    const itemRows = await handle.db.select().from(items).where(eq(items.id, concept.id));
    const contentRows = await handle.db
      .select()
      .from(itemContent)
      .where(eq(itemContent.item_id, concept.id));
    expect(itemRows).toHaveLength(1);
    expect(contentRows).toHaveLength(1);

    // A second Context may reference the same object without copying it either.
    const secondContext = await createContext(handle.db, {
      title: 'Decision Context',
      subject: 'Decision',
      scope: 'MVP',
      purpose: '做决策',
    });
    await addContextMember(handle.db, secondContext.id, concept.id);
    const links = await handle.db
      .select()
      .from(contextMembers)
      .where(eq(contextMembers.item_id, concept.id));
    expect(links).toHaveLength(2);
    expect(await handle.db.select().from(items).where(eq(items.id, concept.id))).toHaveLength(1);

    // Removing from the first Context leaves the second Context intact.
    await removeContextMember(handle.db, context.id, concept.id);
    expect((await getContext(handle.db, context.id))?.member_ids).toEqual([raw.id]);
    expect((await getContext(handle.db, secondContext.id))?.member_ids).toEqual([concept.id]);
  });
});