/**
 * G10 生成器评估（E1/E2）。运行方式：
 *   node --env-file-if-exists=.env.local scripts/eval-generator.ts [--golden <path>] [--runs N]
 *
 * 设计原则：
 *  - **不碰真实数据**：每次在内存 PGlite 里重建项目与材料，评估可复现、可离线、零副作用。
 *  - **不测「能不能跑」，测「判断准不准」**：E1 看可判定率/议题覆盖/来源准确，
 *    E2 看实体抽取的精确率与召回率。覆盖率那类产出指标不在这里（见 export 自检）。
 *  - **LLM 有方差**：E1 默认跑 1 次，可用 --runs 3 看均值与区间；单次数字只能看量级。
 *  - 无 key 时 E1 落到模板草稿，报告里明确标 generated_by=template，不把模板结果算成模型能力。
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { createDatabase } from '../server/persistence/client.ts';
import { migrationSql } from '../server/persistence/migrate.ts';
import { createItem } from '../server/repo/items.ts';
import { addClusterMember, createCluster } from '../server/repo/clusters.ts';
import { readConfig } from '../server/config.ts';
import { proposeProjectBrief } from '../server/agent/project-brief.ts';
import { buildEntityMap } from '../server/agent/entities.ts';

type Golden = {
  id: string;
  title: string;
  materials: { title: string; source_label: string; text: string }[];
  expected_cqs: { question: string; keywords: string[]; relevant_materials: string[] }[];
  key_entities: { name: string; kind: string }[];
  known_conflicts: { a: string; b: string; on: string }[];
};

const argOf = (flag: string, fallback: string) => {
  const i = process.argv.indexOf(flag);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
const argGolden = argOf('--golden', 'research/golden/handover.json');
const runs = Math.max(1, Number(argOf('--runs', '1')) || 1);

const UNDECIDABLE = ['了解', '熟悉', '知道', '掌握', '背景', '学习'];

function isDecidable(q: string): boolean {
  const text = q.trim();
  if (!/[？?]/.test(text)) return false;
  return !UNDECIDABLE.some((w) => text.includes(w));
}

type Q = { question: string; source_ids?: string[] };

function scoreE1(questions: Q[], golden: Golden, titleById: Map<string, string>) {
  const decidable = questions.filter((q) => isDecidable(q.question));
  const covered = golden.expected_cqs.filter((e) =>
    e.keywords.some((k) => questions.some((q) => q.question.includes(k))),
  );
  let hits = 0;
  let total = 0;
  for (const q of questions) {
    for (const sid of q.source_ids ?? []) {
      total += 1;
      const t = titleById.get(sid) ?? '';
      const expected = golden.expected_cqs.find((e) => e.keywords.some((k) => q.question.includes(k)));
      if (!expected || expected.relevant_materials.includes(t)) hits += 1;
    }
  }
  return {
    count: questions.length,
    decidableRate: questions.length ? decidable.length / questions.length : 0,
    issueCoverage: golden.expected_cqs.length ? covered.length / golden.expected_cqs.length : 0,
    sourceAccuracy: total ? hits / total : 0,
    questions,
  };
}

async function main() {
  const golden = JSON.parse(readFileSync(argGolden, 'utf8')) as Golden;
  const config = readConfig(process.env);
  const llmMode = config.llmApiKey ? 'llm' : 'template (no key)';

  const h = createDatabase();
  await h.exec(migrationSql());
  const cluster = await createCluster(h.db, { title: golden.title, description: '' });

  const mats: { id: string; title: string }[] = [];
  for (const m of golden.materials) {
    const item = await createItem(h.db, {
      type: 'raw.document', title: m.title, domain: 'knowledge', origin: 'import',
      source_label: m.source_label, fields: { content_text: m.text },
    });
    await addClusterMember(h.db, cluster.id, item.id);
    mats.push({ id: item.id, title: item.title });
  }
  const titleById = new Map(mats.map((m) => [m.id, m.title]));

  /* ---------- E1：CQ 起草（可多跑，看方差） ---------- */
  const e1Runs = [];
  let generatedBy = 'none';
  for (let i = 0; i < runs; i += 1) {
    const brief = await proposeProjectBrief(config, h.db, cluster.id, golden.title);
    generatedBy = brief.ok ? brief.brief.generated_by : 'failed';
    const questions: Q[] = brief.ok ? brief.brief.questions : [];
    e1Runs.push(scoreE1(questions, golden, titleById));
  }
  const avg = (pick: (r: (typeof e1Runs)[number]) => number) =>
    e1Runs.reduce((n, r) => n + pick(r), 0) / e1Runs.length;
  const range = (pick: (r: (typeof e1Runs)[number]) => number) => {
    const vals = e1Runs.map(pick);
    return [Math.min(...vals), Math.max(...vals)] as const;
  };
  const e1 = {
    decidable: avg((r) => r.decidableRate),
    decidableRange: range((r) => r.decidableRate),
    coverage: avg((r) => r.issueCoverage),
    coverageRange: range((r) => r.issueCoverage),
    source: avg((r) => r.sourceAccuracy),
    sourceRange: range((r) => r.sourceAccuracy),
    count: e1Runs[0].count,
    lastQuestions: e1Runs[e1Runs.length - 1].questions,
  };

  /* ---------- E2：实体抽取（规则版，确定性） ---------- */
  const ent = await buildEntityMap(config, h.db, cluster.id, golden.title);
  const norm = (s: string) => s.trim().toLowerCase();
  const got = new Set((ent?.entities ?? []).map((e) => norm(e.name)));
  const want = new Set(golden.key_entities.map((e) => norm(e.name)));
  /* 措辞差异不该算漏抽：「关系种类最终化」与「关系种类与语义在 MVP 中定稿」是同一件事。
     互相包含即算命中；这对精确率与召回率都是宽松判定，单独看数字时要知道这一点。 */
  /* 中英文措辞差异（「留 phase」/「留到 phase」）不该判成漏抽：去空白与虚词后再比包含。 */
  const norm2 = (s: string) => s.replace(/\s+/g, '').replace(/[到的了在中]/g, '').toLowerCase();
  const match = (a: string, pool: Set<string>) =>
    [...pool].some((b) => {
      const x = norm2(a);
      const y = norm2(b);
      return x === y || x.includes(y) || y.includes(x);
    });
  const hitGot = [...got].filter((g) => match(g, want));
  const hitWant = [...want].filter((w) => match(w, got));
  const e2 = {
    generated_by: ent?.generated_by ?? 'none',
    extracted: got.size,
    precision: got.size ? hitGot.length / got.size : 0,
    recall: want.size ? hitWant.length / want.size : 0,
    missed: [...want].filter((w) => !match(w, got)),
    extra: [...got].filter((g) => !match(g, want)).slice(0, 12),
  };

  const pct = (n: number) => `${Math.round(n * 100)}%`;
  const span = (r: readonly [number, number]) => (r[0] === r[1] ? '' : `（${pct(r[0])}–${pct(r[1])}）`);
  const ok = (v: boolean) => (v ? '✅' : '⚠️');

  const report = [
    `# 生成器评估 · ${golden.title}`,
    '',
    `- 日期：${new Date().toISOString().slice(0, 10)}`,
    `- 模型：${llmMode} · generated_by=${generatedBy} · 跑了 ${runs} 次`,
    `- golden：\`${argGolden}\`（${golden.materials.length} 份材料 / ${golden.expected_cqs.length} 条期望 CQ / ${golden.key_entities.length} 个关键实体）`,
    golden.status === 'pending_review' ? '- ⚠️ golden 期望值为 Agent 起草，待创始人复核' : '',
    '',
    '## E1 · CQ 起草质量',
    '',
    '| 指标 | 值 | 通过线 | 判定 |',
    '|---|---|---|---|',
    `| 生成条数 | ${e1.count} | 3 | ${ok(e1.count === 3)} |`,
    `| 可判定率 | ${pct(e1.decidable)}${span(e1.decidableRange)} | ≥ 80% | ${ok(e1.decidable >= 0.8)} |`,
    `| 议题覆盖 | ${pct(e1.coverage)}${span(e1.coverageRange)} | ≥ 2/3 | ${ok(e1.coverage >= 2 / 3)} |`,
    `| 来源准确率 | ${pct(e1.source)}${span(e1.sourceRange)} | ≥ 70% | ${ok(e1.source >= 0.7)} |`,
    '',
    '最后一次生成的问题：',
    ...e1.lastQuestions.map((q, i) => `${i + 1}. ${q.question}`),
    '',
    '> 覆盖判定是关键词代理：通用词（如 “MVP”）共现会高估覆盖，复核时需逐条看上面的生成问题。',
    '',
    '## E2 · 实体抽取质量',
    '',
    '| 指标 | 值 | 通过线 | 判定 |',
    '|---|---|---|---|',
    `| 抽出实体数 | ${e2.extracted}（${e2.generated_by}） | — | — |`,
    `| 精确率 | ${pct(e2.precision)} | ≥ 70% | ${ok(e2.precision >= 0.7)} |`,
    `| 召回率 | ${pct(e2.recall)} | ≥ 60% | ${ok(e2.recall >= 0.6)} |`,
    '',
    e2.missed.length ? `漏抽：${e2.missed.join('、')}` : '漏抽：无',
    '',
    e2.extra.length ? `多抽（前 12）：${e2.extra.join('、')}` : '多抽：无',
    '',
    '## 结论',
    '',
    `- E1 ${e1.decidable >= 0.8 && e1.coverage >= 2 / 3 ? '达标' : '未达标'}；E2 ${e2.precision >= 0.7 && e2.recall >= 0.6 ? '达标' : '未达标'}`,
    '- E3（冲突检测）未跑：现有材料无人工确认的矛盾对，正样本待 M4 判定口径改完后另建。',
    '- 单次 E1 数字只代表量级；要看稳定性加 `--runs 3`。E2 是规则版，确定性。',
    '',
  ].filter(Boolean).join('\n');

  mkdirSync('research/eval-reports', { recursive: true });
  const out = path.join('research/eval-reports', `${new Date().toISOString().slice(0, 10)}-${golden.id}.md`);
  writeFileSync(out, report, 'utf8');
  process.stdout.write(`${report}\n\n报告已写入 ${out}\n`);
  await h.close();
}

await main();
