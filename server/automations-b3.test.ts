import { describe, expect, it } from 'vitest';
import { createDatabase } from './persistence/client.ts';
import { migrationSql } from './persistence/migrate.ts';
import { users } from './persistence/schema.ts';
import { createItem } from './repo/items.ts';
import { createAutomation, listRuns } from './repo/automations.ts';
import { listProposals } from './repo/proposals.ts';
import { parseDuePolicy, isDue, runDueAutomations, fireAutomationHook } from './automations/scheduler.ts';

const OWNER = 'usr_b3';

async function fresh() {
  const h = createDatabase();
  await h.exec(migrationSql());
  await h.db.insert(users).values({ id: OWNER, name: 'B3', created_at: new Date() });
  await createItem(h.db, {
    type: 'raw.document', title: 'target', domain: 'knowledge', origin: 'user',
    fields: { content_text: 'body' },
  }, undefined, OWNER);
  return h;
}

function autoDTO(o: Awaited<ReturnType<typeof createAutomation>>) { return o; }

describe('B3 — scheduler', () => {
  it('parses the small cron subset and rejects unknown expressions', () => {
    expect(parseDuePolicy('every:5')).toEqual({ kind: 'interval', minutes: 5 });
    expect(parseDuePolicy('daily:8:30')).toEqual({ kind: 'daily', hour: 8, minute: 30 });
    expect(parseDuePolicy('weekly:1:9:0')).toEqual({ kind: 'weekly', day: 1, hour: 9, minute: 0 });
    expect(parseDuePolicy('nonsense')).toBeNull();
  });

  it('only active schedule rules with a valid policy are due', () => {
    const now = new Date('2026-12-07T10:00:00Z');
    const base = {
      id: 'a', owner_id: OWNER, name: 'x', description: '', category: 'gsc_pipeline' as const,
      trigger: 'schedule' as const, cron_expr: 'every:5', schedule_label: '',
      target_cluster_id: null, instruction: 'x', status: 'active' as const,
      last_run_at: null, proposal_count: 0,
      created_at: now.toISOString(), updated_at: now.toISOString(),
    };
    expect(isDue(base, now)).toBe(true);
    expect(isDue({ ...base, trigger: 'manual' }, now)).toBe(false);
    expect(isDue({ ...base, status: 'paused' }, now)).toBe(false);
    expect(isDue({ ...base, cron_expr: 'nonsense' }, now)).toBe(false);
    expect(isDue({ ...base, last_run_at: new Date(now.getTime() - 60_000).toISOString() }, now)).toBe(false);
    expect(isDue({ ...base, last_run_at: new Date(now.getTime() - 6 * 60_000).toISOString() }, now)).toBe(true);
  });

  it('worker tick runs only due rules and writes one proposal each', async () => {
    const h = await fresh();
    await createAutomation(h.db, {
      ownerId: OWNER, name: 'Due', category: 'gsc_pipeline', trigger: 'schedule',
      instruction: 'check', cronExpr: 'every:5',
    });
    await createAutomation(h.db, {
      ownerId: OWNER, name: 'Manual', category: 'gsc_pipeline', trigger: 'manual',
      instruction: 'skip', cronExpr: 'every:5',
    });
    const first = await runDueAutomations(h.db, new Date());
    expect(first.due).toBe(1);
    expect(first.proposals).toBe(1);
    const second = await runDueAutomations(h.db, new Date()); // just ran -> not due
    expect(second.due).toBe(0);
    const pending = await listProposals(h.db, 'pending');
    expect(pending).toHaveLength(1);
  });
});

describe('B3 — event hooks', () => {
  it('fires only matching trigger + owner, and produces a proposal', async () => {
    const h = await fresh();
    await createAutomation(h.db, {
      ownerId: OWNER, name: 'Material', category: 'gsc_pipeline', trigger: 'on_material', instruction: 'classify',
    });
    await createAutomation(h.db, {
      ownerId: OWNER, name: 'Conflict', category: 'gsc_pipeline', trigger: 'on_conflict', instruction: 'sentinel',
    });
    const r = await fireAutomationHook(h.db, { trigger: 'on_material', ownerId: OWNER });
    expect(r.fired).toBe(1);
    expect(r.proposals).toBe(1);
    expect(await listProposals(h.db, 'pending')).toHaveLength(1);
    const other = await fireAutomationHook(h.db, { trigger: 'on_material', ownerId: 'usr_other' });
    expect(other.fired).toBe(0);
  });

  it('cluster-scoped hook ignores unrelated clusters', async () => {
    const h = await fresh();
    await createAutomation(h.db, {
      ownerId: OWNER, name: 'Scoped', category: 'gsc_pipeline', trigger: 'on_material',
      instruction: 'x', targetClusterId: 'clu_a',
    });
    expect((await fireAutomationHook(h.db, { trigger: 'on_material', ownerId: OWNER, clusterId: 'clu_b' })).fired).toBe(0);
    expect((await fireAutomationHook(h.db, { trigger: 'on_material', ownerId: OWNER, clusterId: 'clu_a' })).fired).toBe(1);
  });
});
