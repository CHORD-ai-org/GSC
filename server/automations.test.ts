import { describe, expect, it } from 'vitest';
import { createDatabase } from './persistence/client.ts';
import { migrationSql } from './persistence/migrate.ts';
import { users } from './persistence/schema.ts';
import { createItem } from './repo/items.ts';
import { listProposals } from './repo/proposals.ts';
import { AUTOMATION_TEMPLATES, templateById } from './automations/catalog.ts';
import {
  createAutomation, listAutomations, getAutomation, updateAutomation,
  deleteAutomation, listRuns,
} from './repo/automations.ts';
import { executeAutomation } from './automations/executor.ts';

const OWNER = 'usr_auto_owner';
const OTHER = 'usr_auto_other';

async function fresh() {
  const handle = createDatabase();
  await handle.exec(migrationSql());
  await handle.db.insert(users).values([
    { id: OWNER, name: 'Owner', created_at: new Date() },
    { id: OTHER, name: 'Other', created_at: new Date() },
  ]);
  return handle;
}

describe('B1 — automation engine', () => {
  it('serves 12 curated templates with required fields', () => {
    expect(AUTOMATION_TEMPLATES).toHaveLength(12);
    for (const t of AUTOMATION_TEMPLATES) {
      expect(t.name && t.description && t.instruction).toBeTruthy();
      expect(['gsc_pipeline', 'news', 'research', 'productivity']).toContain(t.category);
    }
    expect(templateById('conflict-sentinel')?.default_trigger).toBe('on_conflict');
  });

  it('CRUD is owner-scoped: another user cannot see or edit', async () => {
    const h = await fresh();
    const auto = await createAutomation(h.db, {
      ownerId: OWNER, name: 'Mine', category: 'gsc_pipeline', trigger: 'manual', instruction: 'do stuff',
    });
    expect(await listAutomations(h.db, OWNER)).toHaveLength(1);
    expect(await listAutomations(h.db, OTHER)).toHaveLength(0);
    expect(await getAutomation(h.db, auto.id, OTHER)).toBeUndefined();
    expect(await updateAutomation(h.db, auto.id, OTHER, { name: 'Hacked' })).toBeUndefined();
    expect((await getAutomation(h.db, auto.id, OWNER))?.name).toBe('Mine');
    expect(await deleteAutomation(h.db, auto.id, OTHER)).toBe(false);
    expect(await deleteAutomation(h.db, auto.id, OWNER)).toBe(true);
  });

  it('Run Now writes a real pending proposal and a run with three steps', async () => {
    const h = await fresh();
    const item = await createItem(h.db, {
      type: 'raw.document', title: 'Auto target', domain: 'knowledge', origin: 'user',
      fields: { content_text: 'body' },
    }, undefined, OWNER);
    const auto = await createAutomation(h.db, {
      ownerId: OWNER, name: 'Sentinel', category: 'gsc_pipeline', trigger: 'manual', instruction: 'check conflicts',
    });
    const outcome = await executeAutomation(h.db, {
      automationId: auto.id, name: auto.name, instruction: auto.instruction,
      targetClusterId: null, ownerId: OWNER, visibleIds: new Set([item.id]),
    });
    expect(outcome.proposalId).toMatch(/^prp_/);
    expect(outcome.steps).toHaveLength(3);
    const pending = await listProposals(h.db, 'pending');
    expect(pending.some((p) => p.id === outcome.proposalId)).toBe(true);
  });

  it('no visible item -> no proposal, still completes with explanation', async () => {
    const h = await fresh();
    const auto = await createAutomation(h.db, {
      ownerId: OWNER, name: 'Empty', category: 'news', trigger: 'manual', instruction: 'digest',
    });
    const outcome = await executeAutomation(h.db, {
      automationId: auto.id, name: auto.name, instruction: auto.instruction,
      targetClusterId: null, ownerId: OWNER, visibleIds: new Set(),
    });
    expect(outcome.proposalId).toBeNull();
    expect(outcome.steps).toHaveLength(3);
    expect(outcome.error).toBeUndefined();
  });
});
