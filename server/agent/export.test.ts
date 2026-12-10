import { describe, expect, it } from 'vitest';
import { createDatabase } from '../persistence/client.ts';
import { migrationSql } from '../persistence/migrate.ts';
import { createItem } from '../repo/items.ts';
import { addClusterMember, createCluster } from '../repo/clusters.ts';
import { createRelation } from '../repo/relations.ts';
import { createProposal } from '../repo/proposals.ts';
import { buildProjectExport } from './export.ts';

/**
 * G10 M5：导出前的三项自检必须能真的失败。
 * 覆盖率按 answers 关系算（与项目页同源），溯源率不拿 origin 兜底。
 */
async function fixture(opts: { cqCount: number; materials: { withSource: boolean }[]; linkFirstN: number }) {
  const h = createDatabase();
  await h.exec(migrationSql());
  const cluster = await createCluster(h.db, { title: '导出验收项目', description: '一句话目标' });
  const cqs = [];
  for (let i = 0; i < opts.cqCount; i += 1) {
    const cq = await createItem(h.db, {
      type: 'object.competency_question',
      title: `能力问题 ${i + 1}`,
      domain: 'knowledge',
      origin: 'user',
      fields: { question: `问题 ${i + 1}？`, axis: 'info', done_looks_like: '能说清' },
    });
    await addClusterMember(h.db, cluster.id, cq.id);
    cqs.push(cq);
  }
  const materials = [];
  for (const [i, m] of opts.materials.entries()) {
    const item = await createItem(h.db, {
      type: 'raw.document',
      title: `材料 ${i + 1}`,
      domain: 'knowledge',
      origin: 'import',
      source_label: m.withSource ? `访谈-${i + 1}` : '',
      fields: { content_text: `正文 ${i + 1}` },
    });
    await addClusterMember(h.db, cluster.id, item.id);
    materials.push(item);
  }
  for (let i = 0; i < opts.linkFirstN && i < cqs.length; i += 1) {
    await createRelation(h.db, {
      kind: 'answers', from_id: cqs[i].id, to_id: materials[i % materials.length].id, created_by: 'user',
    });
  }
  return { h, cluster, cqs, materials };
}

describe('project export self-check (G10 M5)', () => {
  it('passes when coverage and attribution hold, and renders markdown', async () => {
    const { h, cluster } = await fixture({
      cqCount: 3,
      materials: [{ withSource: true }, { withSource: true }],
      linkFirstN: 2,
    });
    const exp = await buildProjectExport(h.db, cluster.id);
    expect(exp).toBeDefined();
    expect(exp!.self_check.find((c) => c.name === 'cq_coverage')?.ok).toBe(true);
    expect(exp!.self_check.find((c) => c.name === 'source_attribution')?.ok).toBe(true);
    expect(exp!.ready).toBe(true);
    expect(exp!.markdown).toContain('# 导出验收项目');
    expect(exp!.markdown).toContain('2/3 已答');
    expect(exp!.markdown).toContain('来源：访谈-1');
  });

  it('fails coverage when fewer than 60% of questions are answered', async () => {
    const { h, cluster } = await fixture({
      cqCount: 3,
      materials: [{ withSource: true }],
      linkFirstN: 1,
    });
    const exp = await buildProjectExport(h.db, cluster.id);
    const check = exp!.self_check.find((c) => c.name === 'cq_coverage');
    expect(check?.ok).toBe(false);
    expect(exp!.ready).toBe(false);
  });

  it('fails attribution when cited materials carry no source label', async () => {
    const { h, cluster } = await fixture({
      cqCount: 2,
      materials: [{ withSource: false }, { withSource: false }],
      linkFirstN: 2,
    });
    const exp = await buildProjectExport(h.db, cluster.id);
    const check = exp!.self_check.find((c) => c.name === 'source_attribution');
    expect(check?.ok).toBe(false);
    expect(check?.detail).toContain('0/2');
    expect(exp!.ready).toBe(false);
  });

  it('blocks export while a conflict proposal is pending', async () => {
    const { h, cluster, materials } = await fixture({
      cqCount: 2,
      materials: [{ withSource: true }, { withSource: true }],
      linkFirstN: 2,
    });
    await createProposal(h.db, {
      kind: 'association',
      target_id: materials[0].id,
      related_id: materials[1].id,
      proposed_value: 'challenges',
      rationale: '两条材料对同一问题给出相反结论',
      source: 'agent',
    });
    const exp = await buildProjectExport(h.db, cluster.id);
    expect(exp!.self_check.find((c) => c.name === 'no_unresolved_conflicts')?.ok).toBe(false);
    expect(exp!.ready).toBe(false);
  });

  it('treats "no competency questions" as not ready (nothing to hand over)', async () => {
    const { h, cluster } = await fixture({ cqCount: 0, materials: [{ withSource: true }], linkFirstN: 0 });
    const exp = await buildProjectExport(h.db, cluster.id);
    expect(exp!.ready).toBe(false);
    expect(exp!.self_check.find((c) => c.name === 'cq_coverage')?.ok).toBe(false);
  });
});

describe('project dossier reads like a document (D-166)', () => {
  it('renders the definition, per-question evidence and entities as prose', async () => {
    const { h, cluster, cqs, materials } = await fixture({ cqCount: 2, materials: [{ withSource: true }, { withSource: true }], linkFirstN: 1 });
    // project definition card (written by brief accept)
    await createItem(h.db, {
      type: 'raw.document', title: '导出验收项目 · 项目定义', domain: 'work', origin: 'agent',
      source_label: `project_def:${cluster.id}`,
      fields: { content_text: '把散在材料里的东西收拢成一份能交给同事的项目卷宗\n不做：不编造材料里没有的事实\n不做：不定排期' },
    });
    // an entity so the entity section is populated
    const concept = await createItem(h.db, {
      type: 'object.concept', title: '能力问题', domain: 'knowledge', origin: 'agent',
      fields: { definition: '项目要能回答的具体问题', entity_kind: 'concept' },
    });
    await addClusterMember(h.db, cluster.id, concept.id);

    const exp = await buildProjectExport(h.db, cluster.id);
    const md = exp!.markdown;
    expect(exp!.definition.summary).toContain('收拢成一份');
    expect(exp!.entities.map((e) => e.name)).toContain('能力问题');
    expect(md).toContain('## 项目概述');
    expect(md).toContain('**这个项目不做什么**');
    expect(md).toContain('## 关键实体与决策');
    expect(md).toContain('**能力问题**（概念）');
    expect(md).toContain('## 缺口与下一步');
    // answered CQ shows a verbatim basis; unanswered shows a natural gap line
    expect(md).toContain('**依据**：');
    expect(md).toContain('还缺');
    void cqs; void materials;
  });
});

describe('project dossier narrative (D-166b)', () => {
  it('lets the model write the prose but keeps citations and structure', async () => {
    const { readConfig } = await import('../config.ts');
    const { h, cluster, cqs } = await fixture({ cqCount: 2, materials: [{ withSource: true }, { withSource: true }], linkFirstN: 1 });
    const cfg = readConfig({ PGLITE_DIR: './.data/_unused', GSC_LLM_API_KEY: 'k' });
    const fetchImpl = (async () => new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify({
        overview: '这个项目在把散落的材料收拢成一份能给新同事接手的卷宗。',
        conclusions: [{ id: cqs[0].id, text: '结论甲：用户要的是找得回，不是记得多（来源：《材料 1》）。' }],
      }) } }],
    }), { status: 200, headers: { 'content-type': 'application/json' } })) as unknown as typeof fetch;

    const exp = await buildProjectExport(h.db, cluster.id, undefined, { config: cfg, narrative: true, fetchImpl });
    expect(exp!.narrative?.generated).toBe(true);
    expect(exp!.markdown).toContain('这个项目在把散落的材料收拢成一份能给新同事接手的卷宗。');
    expect(exp!.markdown).toContain('结论甲：用户要的是找得回');
    expect(exp!.markdown).toContain('正文由模型据材料撰写');
    // deterministic structure/facts still present
    expect(exp!.markdown).toContain('## 这个项目要回答什么');
    expect(exp!.markdown).toContain('**依据**：');
  });

  it('falls back to deterministic prose when there is no key', async () => {
    const { readConfig } = await import('../config.ts');
    const { h, cluster } = await fixture({ cqCount: 1, materials: [{ withSource: true }], linkFirstN: 1 });
    const cfg = readConfig({ PGLITE_DIR: './.data/_unused' });
    const exp = await buildProjectExport(h.db, cluster.id, undefined, { config: cfg, narrative: true });
    expect(exp!.narrative).toBeUndefined();
    expect(exp!.markdown).not.toContain('正文由模型据材料撰写');
  });
});

describe('project export inlines visual assets (D-128 P5)', () => {
  it('embeds an image as a data URI so the markdown works off-machine', async () => {
    const { mkdtempSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const path = await import('node:path');
    const { makeStore } = await import('../storage/store.ts');
    const { readConfig } = await import('../config.ts');
    const { createDatabase } = await import('../persistence/client.ts');
    const { migrationSql } = await import('../persistence/migrate.ts');
    const { createItem } = await import('../repo/items.ts');
    const { addClusterMember, createCluster } = await import('../repo/clusters.ts');

    const dir = mkdtempSync(path.join(tmpdir(), 'gsc-export-img-'));
    const config = readConfig({ PGLITE_DIR: path.join(dir, 'db'), STORAGE_DIR: dir });
    const store = makeStore(config);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const blob = await store.put('raw_logo.png', png, 'image/png');

    const h = createDatabase();
    await h.exec(migrationSql());
    const cluster = await createCluster(h.db, { title: '带图项目', description: '' });
    const logo = await createItem(h.db, {
      type: 'raw.filecontent', title: 'logo.png', domain: 'knowledge', origin: 'import',
      source_label: 'logo.png',
      fields: { filename: 'logo.png', storage_ref: blob.ref, mime_type: 'image/png', file_size: String(png.length) },
    });
    await addClusterMember(h.db, cluster.id, logo.id);

    const exp = await buildProjectExport(h.db, cluster.id, store);
    expect(exp!.markdown).toContain('![logo.png](data:image/png;base64,');
  });
});
