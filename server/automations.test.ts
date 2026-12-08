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
import { readConfig } from './config.ts';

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
    expect(outcome.steps).toHaveLength(4); // 检索 / 提取 / 构造 / 已生成
    const pending = await listProposals(h.db, 'pending');
    expect(pending.some((p) => p.id === outcome.proposalId)).toBe(true);
  });

  it('calls the real LLM when configured, and marks mode=llm', async () => {
    const h = await fresh();
    const item = await createItem(h.db, {
      type: 'raw.document', title: 'LLM target', domain: 'knowledge', origin: 'user',
      fields: { content_text: 'body' },
    }, undefined, OWNER);
    const auto = await createAutomation(h.db, {
      ownerId: OWNER, name: 'LLM rule', category: 'gsc_pipeline', trigger: 'manual', instruction: 'summarize',
    });
    const original = globalThis.fetch;
    globalThis.fetch = (async () => new Response(JSON.stringify({
      model: 'test', choices: [{ message: { content: '{"value":"LLM 产出的事实","rationale":"模型判断"}' } }],
      usage: {},
    }), { status: 200, headers: { 'content-type': 'application/json' } })) as typeof fetch;
    try {
      const config = readConfig({ GSC_LLM_API_KEY: 'k', GSC_LLM_BASE_URL: 'https://example.invalid/v1' });
      const outcome = await executeAutomation(h.db, {
        automationId: auto.id, name: auto.name, instruction: auto.instruction,
        targetClusterId: null, ownerId: OWNER, visibleIds: new Set([item.id]), config,
      });
      expect(outcome.mode).toBe('llm');
      const p = (await listProposals(h.db, 'pending')).find((x) => x.id === outcome.proposalId);
      expect(p?.proposed_value).toBe('LLM 产出的事实');
    } finally {
      globalThis.fetch = original;
    }
  });

  it('degrades to a rule proposal when the LLM fails', async () => {
    const h = await fresh();
    const item = await createItem(h.db, {
      type: 'raw.document', title: 'No LLM', domain: 'knowledge', origin: 'user', fields: {},
    }, undefined, OWNER);
    const auto = await createAutomation(h.db, {
      ownerId: OWNER, name: 'Degrade', category: 'news', trigger: 'manual', instruction: 'digest',
    });
    const config = readConfig({ GSC_LLM_BASE_URL: 'https://example.invalid/v1' }); // no key -> auth error
    const outcome = await executeAutomation(h.db, {
      automationId: auto.id, name: auto.name, instruction: auto.instruction,
      targetClusterId: null, ownerId: OWNER, visibleIds: new Set([item.id]), config,
    });
    expect(outcome.mode).toBe('fallback');
    expect(outcome.proposalId).toMatch(/^prp_/);
    expect(outcome.steps.join(' ')).toContain('已降级');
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
