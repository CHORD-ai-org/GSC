/**
 * D-168 / D12：项目卷宗质量基准（离线、内存、可脚本化模型）。
 * 把「像人话 + 可溯源」变成可回归的数字：
 *   structure 结构完整 · traceability 结论可溯源 · gap-clarity 缺口说清 ·
 *   no-buzzwords 无空词 · definition-used 用上项目定义 · entities-section 实体成节 ·
 *   narrative-grounded 模型成文有据（引用不虚） · narrative-fallback 无 key 可回退。
 */
import { createDatabase } from '../server/persistence/client.ts';
import { migrationSql } from '../server/persistence/migrate.ts';
import { readConfig } from '../server/config.ts';
import { createItem } from '../server/repo/items.ts';
import { createCluster, addClusterMember } from '../server/repo/clusters.ts';
import { createRelation } from '../server/repo/relations.ts';
import { buildProjectExport } from '../server/agent/export.ts';

const BUZZWORDS = ['赋能', '闭环', '抓手', '生态', '综上所述', '一站式', '全面提升'];
const REQUIRED_SECTIONS = [
  '## 项目概述',
  '## 这个项目要回答什么',
  '## 关键实体与决策',
  '## 缺口与下一步',
  '## 附录 · 材料与来源',
  '## 导出前自检',
];

function citationsIn(text: string): string[] {
  return [...text.matchAll(/《([^》]+)》/g)].map((m) => m[1].trim());
}

async function buildProject(h: ReturnType<typeof createDatabase>) {
  const c = await createCluster(h.db, { title: 'Lemma 上线', description: '' });
  await createItem(h.db, {
    type: 'raw.document', title: 'Lemma 上线 · 项目定义', domain: 'work', origin: 'agent',
    source_label: `project_def:${c.id}`,
    fields: { content_text: '把 Lemma 从散落的文档推进到新同事能直接接手的状态。\n不做：不替团队写产品路线\n不做：不承诺排期' },
  });
  const mkCq = async (q: string, axis: string, done: string) => {
    const it = await createItem(h.db, { type: 'object.competency_question', title: q.slice(0, 20), domain: 'knowledge', origin: 'user', fields: { question: q, axis, done_looks_like: done } });
    await addClusterMember(h.db, c.id, it.id);
    return it;
  };
  const c1 = await mkCq('Lemma 到底解决谁的什么问题？', 'info', '能用一两句人话说清');
  const c2 = await mkCq('MVP 边界外明确不做什么？', 'position', '能列出边界外的三件事');
  const m1 = await createItem(h.db, { type: 'raw.document', title: '用户访谈 · 三位设计师', domain: 'knowledge', origin: 'import', source_label: '访谈-2026-11', fields: { content_text: '三位设计师都说：笔记工具能记，但记完找不回来，素材散在十几个文件夹里。他们要的是需要时能立刻找回并看懂上下文。' } });
  await addClusterMember(h.db, c.id, m1.id);
  await createRelation(h.db, { kind: 'answers', from_id: c1.id, to_id: m1.id, created_by: 'user' });
  const e1 = await createItem(h.db, { type: 'object.concept', title: '找得回', domain: 'knowledge', origin: 'agent', fields: { definition: '素材记下之后，需要时能立刻找回并看懂它周围的语境', entity_kind: 'concept' } });
  await addClusterMember(h.db, c.id, e1.id);
  return { cluster: c, c1, c2, m1 };
}

export async function runDossierBench(): Promise<{ score: number; detail: string; checks: { id: string; ok: boolean }[] }> {
  const checks: { id: string; ok: boolean }[] = [];
  const h = createDatabase();
  await h.exec(migrationSql());
  try {
    const { cluster, c1 } = await buildProject(h);
    const noKey = readConfig({ ...process.env, PGLITE_DIR: './.data/_bench_dossier' });

    // 1) deterministic dossier
    const det = await buildProjectExport(h.db, cluster.id);
    const md = det!.markdown;
    checks.push({ id: 'structure', ok: REQUIRED_SECTIONS.every((s) => md.includes(s)) });
    const answeredBasis = [...md.matchAll(/`已答`/g)].length === 0 || /`已答`[\s\S]*?\*\*依据\*\*：《/.test(md);
    checks.push({ id: 'traceability', ok: answeredBasis && md.includes('**依据**：《用户访谈 · 三位设计师》') });
    checks.push({ id: 'gap-clarity', ok: md.includes('`未答`') && /还缺/.test(md) });
    checks.push({ id: 'no-buzzwords', ok: !BUZZWORDS.some((w) => md.includes(w)) });
    checks.push({ id: 'definition-used', ok: md.includes('把 Lemma 从散落的文档推进到新同事能直接接手的状态') });
    checks.push({ id: 'entities-section', ok: md.includes('**找得回**（概念）') });

    // 2) model narrative (scripted) — grounded + cited + banner
    const keyed = readConfig({ ...process.env, PGLITE_DIR: './.data/_bench_dossier', GSC_LLM_API_KEY: 'bench' });
    const scripted = (async () => new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify({
        overview: '这个项目把 Lemma 的散落材料收拢成一份能交接的卷宗；用户要的是找得回，不是记得多（《用户访谈 · 三位设计师》）。',
        conclusions: [{ id: c1.id, text: '解决的是「记完找不回来」的问题（《用户访谈 · 三位设计师》）。' }],
      }) } }],
    }), { status: 200, headers: { 'content-type': 'application/json' } })) as unknown as typeof fetch;
    const nar = await buildProjectExport(h.db, cluster.id, undefined, { config: keyed, narrative: true, fetchImpl: scripted });
    const nmd = nar!.markdown;
    const realTitles = new Set(['用户访谈 · 三位设计师', 'Lemma 上线']);
    const cites = [...citationsIn(nar!.narrative?.overview ?? ''), ...Object.values(nar!.narrative?.conclusions ?? {}).flatMap((t) => citationsIn(t))];
    const citesValid = cites.length > 0 && cites.every((t) => realTitles.has(t));
    checks.push({ id: 'narrative-grounded', ok: Boolean(nar!.narrative) && nmd.includes('正文由模型据材料撰写') && citesValid });

    // 3) fallback without a key
    const fb = await buildProjectExport(h.db, cluster.id, undefined, { config: noKey, narrative: true });
    checks.push({ id: 'narrative-fallback', ok: fb!.narrative === undefined && !fb!.markdown.includes('正文由模型据材料撰写') && REQUIRED_SECTIONS.every((s) => fb!.markdown.includes(s)) });
  } finally {
    await h.close?.();
  }
  const pass = checks.filter((x) => x.ok).length;
  return { score: +(pass / checks.length * 100).toFixed(1), detail: `${pass}/${checks.length} 卷宗质量检查通过`, checks };
}
