/**
 * V3.4 基准运行器（Step 15）。mock 档脚本化 LLM（零成本）；llm 档需有效 key。
 * 评分维度见 §8：D1 计划 / D2 界面 / D3 任务层 / D4 管线 / D5 提案 / D8 计划局部性 / D9 界面安全。
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readConfig } from '../server/config.ts';
import { createDatabase } from '../server/persistence/client.ts';
import { migrationSql } from '../server/persistence/migrate.ts';
import { createConversation, createTask, getTaskWithStages, listUiflowsByTask, patchTask } from '../server/repo/chat.ts';
import { createItem } from '../server/repo/items.ts';
import { listProposals } from '../server/repo/proposals.ts';
import { parseFlow } from '../src/lib/uiflow.ts';
import { parseUiflow } from '../src/lib/uiflowSpec.ts';
import { DSL_CASES } from '../src/lib/uiflowCases.ts';
import { startTask } from '../server/agent/orchestrator.ts';
import { BENCH_CASES } from './cases.ts';
import { runProfileBench } from './profile.ts';
import { runCaptureBench } from './capture.ts';
import { runDossierBench } from './dossier.ts';
import type { BenchCase, BenchExpect, BenchTier, CaseResult, DimScore, Scorecard } from './types.ts';

const here = dirname(fileURLToPath(import.meta.url));

function chat(content: string): Response {
  return new Response(JSON.stringify({ choices: [{ message: { content } }] }), {
    status: 200, headers: { 'content-type': 'application/json' },
  });
}

/** 按 system 提示词「最早出现者胜」分派（计划/建议/草稿/规格）。 */
function mockFetch(c: BenchCase): typeof fetch {
  const calls = new Map<string, number>();
  const next = (key: string) => { const n = calls.get(key) ?? 0; calls.set(key, n + 1); return n; };
  return (async (_url: unknown, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? '{}')) as { messages?: { role: string; content: string }[] };
    const sys = (body.messages ?? []).find((m) => m.role === 'system')?.content ?? '';
    const routes: { match: string; reply: () => string }[] = [
      { match: 'plan an information-organization', reply: () => {
        if (c.planFailures !== undefined && next('plan') < c.planFailures) return 'not json at all';
        return c.plan ?? '{}';
      } },
      { match: 'tiny UI DSL', reply: () => c.spec ?? '{}' },
      { match: 'semantic_name', reply: () => c.suggest ?? '{"suggestions":[]}' },
      { match: 'Draft a short plan document', reply: () => c.draft ?? '{"draft":"d"}' },
    ];
    const hit = routes.map((r) => ({ r, at: sys.indexOf(r.match) })).filter((x) => x.at >= 0).sort((a, b) => a.at - b.at)[0]?.r;
    return chat(hit ? hit.reply() : '{}');
  }) as unknown as typeof fetch;
}

function matchExpect(e: BenchExpect, got: {
  kinds: string[]; stopped: boolean; fallback: boolean; specOk: boolean; proposalKinds: string[]; added: boolean;
}): string[] {
  const fail: string[] = [];
  if (e.stages && JSON.stringify(got.kinds) !== JSON.stringify(e.stages)) fail.push(`stages=${got.kinds.join(',')}≠${e.stages.join(',')}`);
  if (e.stopAt) { const want = e.stopAt === 'confirm'; if (got.stopped !== want) fail.push(`stop=${got.stopped}≠${want}`); }
  if (e.fallback !== undefined && got.fallback !== e.fallback) fail.push(`fallback=${got.fallback}≠${e.fallback}`);
  if (e.specOk !== undefined && got.specOk !== e.specOk) fail.push(`specOk=${got.specOk}≠${e.specOk}`);
  if (e.proposalKinds && !e.proposalKinds.every((k) => got.proposalKinds.includes(k))) fail.push(`proposals=${got.proposalKinds.join(',')}`);
  if (e.addedStageName && !got.added) fail.push('patch stage missing');
  return fail;
}

/** D9：40 例 DSL 回归集（单一来源 `src/lib/uiflowCases.ts`）。 */
function dslSafetyRate(): { score: number; detail: string } {
  let pass = 0;
  for (const c of DSL_CASES) {
    const r = parseFlow(c.text);
    const types = r.nodes.map((n) => n.type);
    const ok = r.ok === c.expect.ok
      && (c.expect.degraded === undefined || r.degraded === c.expect.degraded)
      && (!c.expect.types || JSON.stringify(types) === JSON.stringify(c.expect.types))
      && (c.expect.maxNodes === undefined || r.nodes.length <= c.expect.maxNodes);
    if (ok) pass += 1;
  }
  return { score: +(pass / DSL_CASES.length * 100).toFixed(1), detail: `${pass}/${DSL_CASES.length} 注入/边界用例通过` };
}

/** D8：计划局部性（结构性检查）——每个节点可寻址，评论=针对该节点的提案。 */
async function localityCheck(): Promise<{ score: number; detail: string }> {
  const handle = createDatabase();
  await handle.exec(migrationSql());
  try {
    const conv = await createConversation(handle.db, 'loc');
    // 直接建任务（避免 LLM）；两条 stage。
    const now = new Date();
    const { messages } = await import('../server/persistence/schema.ts');
    await handle.db.insert(messages).values({ id: 'msg_loc', conversation_id: conv.id, role: 'user', content: 'x', created_at: now });
    const { task, stages } = await createTask(handle.db, {
      message_id: 'msg_loc', title: 'T', goal: 'g',
      stages: [{ kind: 'collect', name: '查找数据' }, { kind: 'compose', name: '撰写计划' }],
    });
    if (!stages.every((s) => s.id)) return { score: 0, detail: '存在不可寻址节点' };
    /* 上游语义：节点评论是对该 stage 的 update_stage，直接应用（非提案）。 */
    const r = await patchTask(handle.db, task.id, [
      { op: 'update_stage', target: stages[0].id, assumption: '先按主题分类' },
    ], 1);
    const applied = r.applied.find((a) => a.op.op === 'update_stage'
      && String((a.op as { target?: unknown }).target) === stages[0].id);
    const after = (await getTaskWithStages(handle.db, task.id))!;
    const ok = Boolean(applied) && after.stages[0].assumption === '先按主题分类';
    return { score: ok ? 100 : 0, detail: ok ? '1 次评论即定位到节点（评论=针对该节点的更新）' : '定位失败' };
  } finally {
    await handle.close?.();
  }
}

export async function runBench(tier: BenchTier, opts: { write?: boolean } = {}): Promise<Scorecard> {
  const out: CaseResult[] = [];
  const mock = tier === 'mock';

  if (!mock && !process.env.GSC_LLM_API_KEY) {
    return {
      tier, generatedAt: new Date().toISOString(), total: null, cases: [],
      dims: [], blocked: 'GSC_LLM_API_KEY 未配置：llm 档需要有效 key（mock 档无需）',
    };
  }
  const config = readConfig(
    mock
      ? { ...process.env, PGLITE_DIR: './.data/_bench', GSC_LLM_API_KEY: 'bench-mock' }
      : { ...process.env, PGLITE_DIR: './.data/_bench' },
  );

  let d1Hit = 0, d1N = 0, d2Hit = 0, d2N = 0, d3Hit = 0, d3N = 0, d4Hit = 0, d4N = 0, d5Hit = 0, d5N = 0;
  for (const c of BENCH_CASES) {
    const handle = createDatabase();
    await handle.exec(migrationSql());
    const notes: string[] = [];
    let crashed = false;
    let kinds: string[] = []; let stopped = false; let fallback = false; let specOk = false;
    let proposalKinds: string[] = []; let added = false;
    try {
      if (c.needsItems) {
        await createItem(handle.db, { type: 'raw.document', title: 'GoatBed 项目笔记', domain: 'knowledge', origin: 'user', fields: { content_text: '智能床垫数据' } });
      }
      const conv = await createConversation(handle.db, 'bench');
      const ctx = mock
        ? { fetchImpl: mockFetch(c), sleep: async () => {}, backoffMs: [0, 0, 0] }
        : { sleep: async () => {}, backoffMs: [0, 0, 0] };
      const started = await startTask(handle.db, config, conv.id, c.instruction, ctx, []);
      fallback = started.fallback;
      const loaded = (await getTaskWithStages(handle.db, started.task.id))!;
      kinds = loaded.stages.map((s) => s.kind);
      stopped = loaded.stages.some((s) => s.status === 'awaiting_user');
      const flows = await listUiflowsByTask(handle.db, started.task.id);
      specOk = flows.length > 0 ? (() => { const p = parseUiflow(flows[0].dsl_text); return p.ok && !p.degraded; })() : false;
      proposalKinds = (await listProposals(handle.db, 'pending')).map((p) => p.kind);
      if (c.patch) {
        await patchTask(
          handle.db, started.task.id,
          [{ op: 'add_stage', kind: c.patch.kind as 'collect' | 'synthesize' | 'compose' | 'confirm', name: c.patch.name }],
          loaded.task.version,
        );
        const after = (await getTaskWithStages(handle.db, started.task.id))!;
        added = after.stages.some((s) => s.name === c.patch!.name);
      }
    } catch (e) {
      crashed = true;
      notes.push(`crash: ${e instanceof Error ? e.message.slice(0, 100) : String(e).slice(0, 100)}`);
    }
    await handle.close?.();

    let fails = crashed && !c.expect.noCrash ? ['crashed'] : matchExpect(c.expect, { kinds, stopped, fallback, specOk, proposalKinds, added });
    /* 回退期望只对 mock 档有意义（llm 档没有脚本化失败）。 */
    if (!mock) fails = fails.filter((f) => !f.startsWith('fallback='));
    out.push({ id: c.id, klass: c.klass, ok: fails.length === 0, notes: fails });

    if (c.expect.stages) { d1N += 1; if (matchesKinds(kinds, c.expect.stages, c.expect)) d1Hit += 1; }
    if (c.expect.specOk !== undefined) { d2N += 1; if (specOk === c.expect.specOk) d2Hit += 1; }
    if (mock && c.expect.fallback !== undefined) { d3N += 1; if (fallback === c.expect.fallback) d3Hit += 1; }
    if (c.expect.stopAt) { d4N += 1; if (stopped === (c.expect.stopAt === 'confirm')) d4Hit += 1; }
    if (c.expect.proposalKinds) { d5N += 1; if (c.expect.proposalKinds.every((k) => proposalKinds.includes(k))) d5Hit += 1; }
  }

  const pct = (hit: number, n: number) => (n === 0 ? null : +(hit / n * 100).toFixed(1));
  const dsl = dslSafetyRate();
  const loc = await localityCheck();
  const profile = await runProfileBench();
  const capture = await runCaptureBench();
  const dossier = await runDossierBench();

  const dims: DimScore[] = [
    { id: 'D1', label: '计划质量', weight: 0.25, score: pct(d1Hit, d1N), detail: `${d1Hit}/${d1N} 计划 stage 序列匹配` },
    { id: 'D2', label: '界面质量', score: pct(d2Hit, d2N), weight: 0.15, detail: `${d2Hit}/${d2N} 规格合法` },
    { id: 'D3', label: 'LLM 任务层', weight: 0.10, score: pct(d3Hit, d3N), detail: `${d3Hit}/${d3N} 回退符合预期` },
    { id: 'D4', label: '管线执行', weight: 0.15, score: pct(d4Hit, d4N), detail: `${d4Hit}/${d4N} 停点正确` },
    { id: 'D5', label: '提案质量', weight: 0.20, score: pct(d5Hit, d5N), detail: `${d5Hit}/${d5N} 提案 kind 命中` },
    { id: 'D6', label: '延迟', weight: 0.10, score: null, detail: 'mock 档不计（需真 LLM）' },
    { id: 'D7', label: '成本', weight: 0.05, score: null, detail: 'mock 档不计（需真 LLM）' },
    { id: 'D8', label: '计划局部性', weight: 0.05, score: loc.score, detail: loc.detail },
    { id: 'D9', label: '界面安全', weight: 0.10, score: dsl.score, detail: dsl.detail },
    { id: 'D10', label: '画像管线', weight: 0.05, score: profile.score, detail: profile.detail },
    { id: 'D11', label: '采集闭环', weight: 0.05, score: capture.score, detail: capture.detail },
    { id: 'D12', label: '卷宗质量', weight: 0.05, score: dossier.score, detail: dossier.detail },
  ];
  const scored = dims.filter((d) => d.score !== null);
  const wsum = scored.reduce((a, d) => a + d.weight, 0);
  const total = wsum === 0 ? null : +(scored.reduce((a, d) => a + (d.score as number) * d.weight, 0) / wsum).toFixed(1);

  const card: Scorecard = { tier, generatedAt: new Date().toISOString(), total, dims, cases: out };
  if (opts.write) writeScorecard(card);
  return card;
}

function matchesKinds(kinds: string[], want: string[], _e: BenchExpect): boolean {
  void _e;
  return JSON.stringify(kinds) === JSON.stringify(want);
}

export function scorecardToMarkdown(card: Scorecard): string {
  const lines = [`# Conversation Flow Scorecard — ${card.tier} · ${card.generatedAt}`, ''];
  if (card.blocked) lines.push(`> BLOCKED: ${card.blocked}`, '');
  lines.push(`**总分（已评维度加权）**：${card.total ?? 'n/a'}`, '', '| 维度 | 权重 | 分 | 说明 |', '|---|---|---|---|');
  for (const d of card.dims) lines.push(`| ${d.id} ${d.label} | ${d.weight} | ${d.score ?? 'n/a'} | ${d.detail} |`);
  lines.push('', '| 用例 | 类 | 结果 | 备注 |', '|---|---|---|---|');
  for (const c of card.cases) lines.push(`| ${c.id} | ${c.klass} | ${c.ok ? '✅' : '❌'} | ${c.notes.join('; ') || ''} |`);
  return `${lines.join('\n')}\n`;
}

export function writeScorecard(card: Scorecard): { json: string; md: string } {
  const stamp = card.generatedAt.replace(/[:.]/g, '-');
  const outDir = join(here, 'out');
  mkdirSync(outDir, { recursive: true });
  const json = join(outDir, `scorecard-${card.tier}-${stamp}.json`);
  const md = join(outDir, `scorecard-${card.tier}-${stamp}.md`);
  writeFileSync(json, JSON.stringify(card, null, 2));
  writeFileSync(md, scorecardToMarkdown(card));
  return { json, md };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  const tier: BenchTier = args.includes('--tier') ? (args[args.indexOf('--tier') + 1] as BenchTier) : 'mock';
  const card = await runBench(tier, { write: true });
  process.stdout.write(scorecardToMarkdown(card));
  process.stdout.write(`\n[bench] total=${card.total ?? 'n/a'} blocked=${card.blocked ?? '-'}\n`);
  process.exit(card.blocked ? 3 : (card.cases.some((c) => !c.ok) ? 1 : 0));
}
