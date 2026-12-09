import { beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { createDatabase, setDatabase, type DatabaseHandle } from '../persistence/client.ts';
import { migrationSql } from '../persistence/migrate.ts';
import { events, items, proposals } from '../persistence/schema.ts';
import { createItem } from '../repo/items.ts';
import { createRelation } from '../repo/relations.ts';
import { addClusterMember, createCluster } from '../repo/clusters.ts';
import { addContextMember, createContext } from '../repo/contexts.ts';
import { assembleContext } from './assembly.ts';

let handle: DatabaseHandle;

beforeEach(async () => {
  handle = createDatabase();
  await handle.exec(migrationSql());
  setDatabase(handle);
});

const concept = (title: string, definition: string, sourceLabel = '', locator = '') =>
  createItem(handle.db, {
    type: 'object.concept', title, domain: 'knowledge', origin: 'user', source_label: sourceLabel,
    fields: { definition, ...(locator ? { locator } : {}) },
  });

async function countRows(table: typeof events | typeof proposals): Promise<number> {
  const rows = await handle.db.select().from(table);
  return rows.length;
}

describe('context assembly (RD-05-001)', () => {
  it('F1 lookup: explicit members delivered, missing coverage and stale are declared', async () => {
    const ctx = await createContext(handle.db, { title: '研究概念', subject: 'concept', scope: 'mvp', purpose: 'lookup' });
    const a = await concept('上下文概念 concept', '上下文是一个显式组织的信息集合', 'gsc:doc/1', 'p3');
    const b = await concept('检索概念 concept', '检索回答哪些条目命中关键词');
    const c = await concept('说明 concept 与定义', '概念的定义与出处需要来源标注', 'gsc:doc/2', 'p9');
    const noSource = await concept('无来源概念 concept', '这个概念的定义缺少 source_label 与 locator');
    const outdated = await concept('过时概念 concept', '旧的定义');
    await handle.db.update(items)
      .set({ status: 'outdated', updated_at: new Date('2020-01-01T00:00:00Z') })
      .where(eq(items.id, outdated.id));
    await createItem(handle.db, { type: 'raw.document', title: 'Unrelated doc', domain: 'work', origin: 'user', fields: { content_text: 'unrelated' } });
    for (const id of [a.id, b.id, c.id, noSource.id, outdated.id]) await addContextMember(handle.db, ctx.id, id);

    const pack = await assembleContext(handle.db, { task: '查一个概念的定义与出处', context_id: ctx.id, now: '2026-12-10T00:00:00Z' });
    expect(pack.members.length).toBeGreaterThan(0);
    for (const m of pack.members) {
      expect(m.reason.length).toBeGreaterThan(0);
      expect(m.reason_codes.length).toBeGreaterThanOrEqual(1);
      expect(m.score).toBeGreaterThanOrEqual(0);
      expect(m.score).toBeLessThanOrEqual(1);
      expect(m.ref).toContain('@');
    }
    expect(pack.excluded.length).toBeLessThanOrEqual(10);
    expect(pack.boundary.missing.some((s) => s.includes('来源'))).toBe(true);
    expect(pack.boundary.missing.some((s) => s.includes('零命中'))).toBe(true);
    expect(pack.boundary.stale.length).toBeGreaterThan(0);
    expect(pack.budget.used).toBeLessThanOrEqual(pack.budget.max);
  });

  it('F2 decide: cluster CQ gap declared and a challenges conflict surfaced', async () => {
    const cluster = await createCluster(handle.db, { title: '方案 A 决策' }, 'usr_local');
    const d1 = await createItem(handle.db, { type: 'object.decision', title: '采用方案 A', domain: 'work', origin: 'user', fields: { statement: '采用 A', reasoning: '成本更低' } });
    const d2 = await createItem(handle.db, { type: 'object.decision', title: '暂缓方案 A', domain: 'work', origin: 'user', fields: { statement: '暂缓 A', reasoning: '风险未知' } });
    const sup = await createItem(handle.db, { type: 'raw.evidence', title: 'Benchmark evidence', domain: 'work', origin: 'import', source_label: 'bench:1', fields: { content_text: 'A 更快', locator: 'r1' } });
    const chal = await createItem(handle.db, { type: 'raw.evidence', title: 'Risk evidence', domain: 'work', origin: 'import', fields: { content_text: 'A 有未知风险' } });
    const noSource = await createItem(handle.db, { type: 'object.concept', title: '无来源 material', domain: 'work', origin: 'user', fields: { definition: '缺少来源' } });
    for (const id of [d1.id, d2.id, sup.id, chal.id, noSource.id]) await addClusterMember(handle.db, cluster.id, id);
    await createRelation(handle.db, { kind: 'supports', from_id: sup.id, to_id: d1.id });
    await createRelation(handle.db, { kind: 'challenges', from_id: chal.id, to_id: d1.id });

    const pack = await assembleContext(handle.db, { task: '该不该采用方案 A', cluster_id: cluster.id, now: '2026-12-10T00:00:00Z' });
    expect(pack.boundary.missing.some((s) => s.includes('CQ'))).toBe(true);
    expect(pack.conflicts.length).toBeGreaterThanOrEqual(1);
  });

  it('F3 compare: a smaller budget truncates, delivers fewer, and changes the ref', async () => {
    const c1 = await createContext(handle.db, { title: 'Context One', subject: 'one', scope: 'mvp', purpose: 'compare' });
    const c2 = await createContext(handle.db, { title: 'Context Two', subject: 'two', scope: 'mvp', purpose: 'compare' });
    const shared = [];
    for (let i = 0; i < 4; i += 1) {
      const m = await createItem(handle.db, {
        type: 'raw.document', title: `Shared material ${i}`, domain: 'knowledge', origin: 'import', source_label: `src:${i}`,
        fields: { content_text: 'x'.repeat(400) + ` 差异 compare 材料 ${i}`, locator: `l${i}` },
      });
      shared.push(m.id);
      await addContextMember(handle.db, c1.id, m.id);
      await addContextMember(handle.db, c2.id, m.id);
    }
    const full = await assembleContext(handle.db, { task: '比较两个 Context 的差异', context_id: c1.id, now: '2026-12-10T00:00:00Z' });
    const small = await assembleContext(handle.db, { task: '比较两个 Context 的差异', context_id: c1.id, budget: { unit: 'chars', max: 200 }, now: '2026-12-10T00:00:00Z' });
    expect(full.budget.truncated).toBe(false);
    expect(small.budget.truncated).toBe(true);
    expect(small.members.length).toBeLessThan(full.members.length);
    expect(small.ref).not.toBe(full.ref);
  });

  it('is deterministic and read-only', async () => {
    const ctx = await createContext(handle.db, { title: 'Det', subject: 's', scope: 'sc', purpose: 'p' });
    const m = await concept('确定概念 concept', '定义内容');
    await addContextMember(handle.db, ctx.id, m.id);
    const req = { task: '概念的定义', context_id: ctx.id, now: '2026-12-10T00:00:00Z' } as const;
    const eventsBefore = await countRows(events);
    const proposalsBefore = await countRows(proposals);
    const first = await assembleContext(handle.db, req);
    const second = await assembleContext(handle.db, req);
    expect(second.ref).toBe(first.ref);
    expect(JSON.stringify(second.members.map((x) => x.id))).toBe(JSON.stringify(first.members.map((x) => x.id)));
    expect(await countRows(events)).toBe(eventsBefore);
    expect(await countRows(proposals)).toBe(proposalsBefore);
  });
});
