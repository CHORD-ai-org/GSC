import { beforeEach, describe, expect, it } from 'vitest';
import { createDatabase, setDatabase, type DatabaseHandle } from './client.ts';
import { migrationSql } from './migrate.ts';
import { createItem, getItem, updateItem } from '../repo/items.ts';
import { listEvents } from '../repo/events.ts';
import type { ItemFields, ItemType } from '../../src/lib/items.ts';

let handle: DatabaseHandle;

beforeEach(async () => {
  handle = createDatabase();
  await handle.exec(migrationSql());
  setDatabase(handle);
});

type RawCase = { type: ItemType; fields: ItemFields };

const rawCases: RawCase[] = [
  { type: 'raw.document', fields: { content_text: 'original document' } },
  { type: 'raw.message', fields: { content_text: 'original message', author: 'Author' } },
  { type: 'raw.evidence', fields: { content_text: 'original evidence', locator: 'p.1' } },
  { type: 'raw.filecontent', fields: { filename: 'a.txt', content_text: 'original file' } },
];

const attemptedRawMutation: ItemFields = {
  content_text: 'MUTATED',
  author: 'MUTATED',
  locator: 'MUTATED',
  filename: 'MUTATED',
  storage_ref: 'MUTATED',
  mime_type: 'MUTATED',
};

describe.each(rawCases)('$type raw invariants', ({ type, fields }) => {
  it('keeps content fields immutable while allowing metadata and lifecycle updates', async () => {
    const created = await createItem(handle.db, {
      type,
      title: 'Original title',
      domain: 'knowledge',
      origin: 'user',
      source_label: 'p.1',
      fields,
    });
    const before = await getItem(handle.db, created.id);

    const updated = await updateItem(handle.db, created.id, {
      title: 'Renamed',
      source_label: 'p.2',
      status: 'archived',
      fields: attemptedRawMutation,
    });

    expect(updated?.id).toBe(created.id);
    expect(updated?.type).toBe(type);
    expect(updated?.title).toBe('Renamed');
    expect(updated?.source_label).toBe('p.2');
    expect(updated?.status).toBe('archived');

    for (const key of Object.keys(attemptedRawMutation) as (keyof ItemFields)[]) {
      expect(updated?.fields[key]).toBe(before?.fields[key]);
    }

    const events = await listEvents(handle.db, created.id);
    expect(events.some((event) => event.action === 'status_changed')).toBe(true);
  });
});

type ObjectCase = { type: ItemType; fields: ItemFields };

const objectCases: ObjectCase[] = [
  { type: 'object.concept', fields: { definition: 'A concept' } },
  { type: 'object.hypothesis', fields: { claim: 'A claim' } },
  { type: 'object.methodology', fields: { name: 'Method', steps: 'Step 1' } },
  { type: 'object.decision', fields: { statement: 'Decide', reasoning: 'Because' } },
  { type: 'object.competency_question', fields: { question: 'What must be true?' } },
];

describe.each(objectCases)('$type object invariants', ({ type, fields }) => {
  it('keeps identity and type while allowing type fields and lifecycle updates', async () => {
    const created = await createItem(handle.db, {
      type,
      title: 'Original object',
      domain: 'knowledge',
      origin: 'user',
      fields,
    });
    expect(created.status).toBe('draft');

    const updated = await updateItem(handle.db, created.id, {
      status: 'active',
      fields: { notes: 'updated notes' },
    });

    expect(updated?.id).toBe(created.id);
    expect(updated?.type).toBe(type);
    expect(updated?.status).toBe('active');
    expect(updated?.fields.notes).toBe('updated notes');

    const events = await listEvents(handle.db, created.id);
    expect(events.some((event) => event.action === 'status_changed')).toBe(true);
  });
});

describe('object.evidencereference invariants', () => {
  it('keeps identity while updating notes and resolving its raw source', async () => {
    const raw = await createItem(handle.db, {
      type: 'raw.document',
      title: 'Raw source',
      domain: 'knowledge',
      origin: 'import',
      fields: { content_text: 'Source text' },
    });
    const created = await createItem(handle.db, {
      type: 'object.evidencereference',
      title: 'Evidence reference',
      domain: 'knowledge',
      origin: 'user',
      fields: { claim: 'Source supports claim', source_item_id: raw.id },
    });

    const updated = await updateItem(handle.db, created.id, {
      status: 'active',
      fields: { notes: 'updated notes' },
    });

    expect(updated?.id).toBe(created.id);
    expect(updated?.type).toBe('object.evidencereference');
    expect(updated?.status).toBe('active');
    expect(updated?.fields.source_item_id).toBe(raw.id);
    expect(updated?.fields.notes).toBe('updated notes');
  });
});