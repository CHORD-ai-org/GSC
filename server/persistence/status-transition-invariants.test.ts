import { beforeEach, describe, expect, it } from 'vitest';
import { createDatabase, setDatabase, type DatabaseHandle } from './client.ts';
import { migrationSql } from './migrate.ts';
import { createItem, getItem, updateItem } from '../repo/items.ts';
import { listEvents } from '../repo/events.ts';

let handle: DatabaseHandle;

beforeEach(async () => {
  handle = createDatabase();
  await handle.exec(migrationSql());
  setDatabase(handle);
});

describe('lifecycle status invariants', () => {
  it('rejects a Raw status outside active/archived', async () => {
    const raw = await createItem(handle.db, {
      type: 'raw.document',
      title: 'Raw document',
      domain: 'knowledge',
      origin: 'user',
      fields: { content_text: 'Original' },
    });

    await expect(
      updateItem(handle.db, raw.id, { status: 'superseded' as never }),
    ).rejects.toThrow(/not valid|invalid/i);

    const after = await getItem(handle.db, raw.id);
    expect(after?.status).toBe('active');
  });

  it('rejects an Object status outside draft/active/superseded/outdated', async () => {
    const concept = await createItem(handle.db, {
      type: 'object.concept',
      title: 'Concept',
      domain: 'knowledge',
      origin: 'user',
      fields: { definition: 'A concept' },
    });

    await expect(
      updateItem(handle.db, concept.id, { status: 'archived' as never }),
    ).rejects.toThrow(/not valid|invalid/i);

    const after = await getItem(handle.db, concept.id);
    expect(after?.status).toBe('draft');
  });

  it('accepts valid lifecycle transitions and records status_changed events', async () => {
    const raw = await createItem(handle.db, {
      type: 'raw.document',
      title: 'Raw document',
      domain: 'knowledge',
      origin: 'user',
      fields: { content_text: 'Original' },
    });
    const rawArchived = await updateItem(handle.db, raw.id, { status: 'archived' });
    expect(rawArchived?.status).toBe('archived');
    expect((await listEvents(handle.db, raw.id)).some((event) => event.action === 'status_changed')).toBe(true);

    const concept = await createItem(handle.db, {
      type: 'object.concept',
      title: 'Concept',
      domain: 'knowledge',
      origin: 'user',
      fields: { definition: 'A concept' },
    });
    const active = await updateItem(handle.db, concept.id, { status: 'active' });
    expect(active?.status).toBe('active');
    const superseded = await updateItem(handle.db, concept.id, { status: 'superseded' });
    expect(superseded?.status).toBe('superseded');
    expect((await listEvents(handle.db, concept.id)).filter((event) => event.action === 'status_changed')).toHaveLength(2);
  });
});