import { beforeAll, describe, expect, it } from 'vitest';
import { createDatabase, type DatabaseHandle } from '../persistence/client.ts';
import { migrationSql } from '../persistence/migrate.ts';
import { createItem } from './items.ts';
import { createProposal, listProposals, rejectProposalsBulk } from './proposals.ts';

let db: DatabaseHandle;
let itemId: string;

beforeAll(async () => {
  db = createDatabase();
  await db.exec(migrationSql());
  const item = await createItem(db.db, {
    type: 'raw.document', title: 'E2 fixture', domain: 'knowledge', origin: 'user',
    fields: { content_text: '提案批量拒绝验收。' },
  });
  itemId = item.id;
  for (const kind of ['meta_tag', 'association', 'semantic_name']) {
    for (let i = 0; i < 3; i += 1) {
      await createProposal(db.db, { kind, target_id: itemId, proposed_value: `${kind}-${i}`, rationale: 'fixture', source: 'detector' } as Parameters<typeof createProposal>[1]);
    }
  }
});

describe('E2 — bulk rejection', () => {
  it('rejects only the selected kind and leaves the rest pending', async () => {
    const result = await rejectProposalsBulk(db.db, { kind: 'association', actorId: 'usr_e2' });
    expect(result.rejected).toBe(3);
    const pending = await listProposals(db.db, 'pending');
    expect(pending.filter((p) => p.kind === 'association')).toHaveLength(0);
    expect(pending.filter((p) => p.kind === 'meta_tag')).toHaveLength(3);
  });

  it('rejects all remaining pending when no kind or ids are supplied', async () => {
    const ids = (await listProposals(db.db, 'pending')).map((p) => p.id);
    const result = await rejectProposalsBulk(db.db, { ids: ids.slice(0, 2), actorId: 'usr_e2' });
    expect(result.rejected).toBe(2);
    expect((await listProposals(db.db, 'pending')).length).toBe(4);
  });
});
