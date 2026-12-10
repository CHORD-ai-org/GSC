import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDatabase } from '../server/persistence/client.ts';
import { migrationSql } from '../server/persistence/migrate.ts';
import { createItem } from '../server/repo/items.ts';
import { createRelation } from '../server/repo/relations.ts';
import { addClusterMember, createCluster } from '../server/repo/clusters.ts';
import { addContextMember, createContext } from '../server/repo/contexts.ts';
import { searchAll } from '../server/repo/search.ts';
import { searchItemsFts } from '../server/repo/searchFts.ts';
import { assembleContext, extractKeywords } from '../server/agent/assembly.ts';

type Material = {
  key: string;
  type: string;
  title: string;
  domain: string;
  origin: string;
  source_label?: string;
  fields: Record<string, string>;
};
type Fixture = {
  name: string;
  materials: Material[];
  relations: Array<{ kind: string; from: string; to: string }>;
  cluster: { key: string; title: string; members: string[] };
  context: { key: string; title: string; subject: string; scope: string; purpose: string; members: string[] };
  conflict: { a: string; b: string };
  tasks: Array<{ id: string; kind: string; task: string; required_facts: Array<{ terms: string[] }>; needs_citation?: boolean }>;
};

type Condition = 'none' | 'naive' | 'naive_fts' | 'naive_keyword' | 'assembled';
type CondScore = {
  coverage: number;
  omissions: number;
  chars: number;
  citation_rate: number | null;
  conflict_surfaced: boolean;
  boundary_declared: boolean;
};
type TaskRow = { id: string; kind: string; task: string; scores: Record<Condition, CondScore> };

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fixture = JSON.parse(
  readFileSync(path.join(root, 'research/rd/fixtures/RD-11-001/context-eval.json'), 'utf8'),
) as Fixture;

const handle = createDatabase();
await handle.exec(migrationSql());

const idByKey = new Map<string, string>();
for (const m of fixture.materials) {
  const created = await createItem(handle.db, {
    type: m.type as never,
    title: m.title,
    domain: m.domain as never,
    origin: m.origin as never,
    source_label: m.source_label ?? '',
    fields: m.fields,
  });
  idByKey.set(m.key, created.id);
}
for (const r of fixture.relations) {
  const res = await createRelation(handle.db, {
    kind: r.kind as never, from_id: idByKey.get(r.from)!, to_id: idByKey.get(r.to)!,
  });
  if (!res.ok) throw new Error(`relation ${r.kind} ${r.from}->${r.to} failed: ${res.reason}`);
}
const cluster = await createCluster(handle.db, { title: fixture.cluster.title });
for (const key of fixture.cluster.members) await addClusterMember(handle.db, cluster.id, idByKey.get(key)!);
const context = await createContext(handle.db, {
  title: fixture.context.title, subject: fixture.context.subject, scope: fixture.context.scope, purpose: fixture.context.purpose,
});
for (const key of fixture.context.members) await addContextMember(handle.db, context.id, idByKey.get(key)!);

const conflictTitles = [fixture.conflict.a, fixture.conflict.b].map((k) => fixture.materials.find((m) => m.key === k)!.title);

function coverage(text: string, facts: Array<{ terms: string[] }>): { covered: number; total: number } {
  const hay = text.toLowerCase();
  return { covered: facts.filter((f) => f.terms.every((t) => hay.includes(t.toLowerCase()))).length, total: facts.length };
}

function toScore(text: string, facts: Array<{ terms: string[] }>, chars: number, citationRate: number | null, conflict: boolean, boundary: boolean): CondScore {
  const cov = coverage(text, facts);
  return {
    coverage: cov.total > 0 ? Number((cov.covered / cov.total).toFixed(4)) : 0,
    omissions: cov.total - cov.covered,
    chars,
    citation_rate: citationRate,
    conflict_surfaced: conflict,
    boundary_declared: boundary,
  };
}

async function measureOnce(): Promise<TaskRow[]> {
  const rows: TaskRow[] = [];
  for (const t of fixture.tasks) {
    const none = toScore('', t.required_facts, 0, null, false, false);

    // Naive retrieval A = product default substring searchAll on the whole task string.
    const hits = await searchAll(handle.db, t.task, 10);
    const naiveText = hits.map((h) => `${h.title} ${h.snippet}`).join(' ');
    const naive = toScore(naiveText, t.required_facts, naiveText.length, null,
      conflictTitles.every((title) => naiveText.toLowerCase().includes(title.toLowerCase())), false);

    // Naive retrieval B (sensitivity) = PostgreSQL FTS (the RD-06-002 winner).
    const ftsHits = await searchItemsFts(handle.db, t.task, 10);
    const ftsText = ftsHits.map((h) => `${h.title} ${h.snippet}`).join(' ');
    const naiveFts = toScore(ftsText, t.required_facts, ftsText.length, null,
      conflictTitles.every((title) => ftsText.toLowerCase().includes(title.toLowerCase())), false);

    // Naive retrieval C (sensitivity) = keyword-union substring retrieval (a fairer "naive top-k").
    const keywords = extractKeywords(t.task);
    const seen = new Set<string>();
    const kwParts: string[] = [];
    for (const kw of keywords) {
      for (const hit of await searchAll(handle.db, kw, 10)) {
        if (seen.has(hit.id)) continue;
        seen.add(hit.id);
        kwParts.push(`${hit.title} ${hit.snippet}`);
        if (seen.size >= 10) break;
      }
      if (seen.size >= 10) break;
    }
    const kwText = kwParts.join(' ');
    const naiveKeyword = toScore(kwText, t.required_facts, kwText.length, null,
      conflictTitles.every((title) => kwText.toLowerCase().includes(title.toLowerCase())), false);

    // Assembled Context (RD-05-001).
    const pack = await assembleContext(handle.db, { task: t.task, context_id: context.id });
    const asmText = pack.members.map((m) => `${m.title} ${m.excerpt}`).join(' ');
    const cited = pack.members.filter((m) => m.citation).length;
    const assembled = toScore(asmText, t.required_facts, pack.budget.used,
      pack.members.length > 0 ? Number((cited / pack.members.length).toFixed(4)) : null,
      pack.conflicts.length > 0, pack.boundary.missing.length > 0);

    rows.push({ id: t.id, kind: t.kind, task: t.task, scores: { none, naive, naive_fts: naiveFts, naive_keyword: naiveKeyword, assembled } });
  }
  return rows;
}

const repeats = [await measureOnce(), await measureOnce(), await measureOnce()];
const deterministic = JSON.stringify(repeats[0]) === JSON.stringify(repeats[1]) && JSON.stringify(repeats[1]) === JSON.stringify(repeats[2]);
const perTask = repeats[0];

const CONDITIONS: Condition[] = ['none', 'naive', 'naive_fts', 'naive_keyword', 'assembled'];
function aggregate(cond: Condition) {
  const scores = perTask.map((row) => row.scores[cond]);
  const mean = (f: (s: CondScore) => number) => Number((scores.reduce((a, s) => a + f(s), 0) / scores.length).toFixed(4));
  const sum = (f: (s: CondScore) => number) => scores.reduce((a, s) => a + f(s), 0);
  const cited = scores.map((s) => s.citation_rate).filter((v): v is number => v !== null);
  return {
    mean_fact_coverage: mean((s) => s.coverage),
    total_omissions: sum((s) => s.omissions),
    mean_chars: mean((s) => s.chars),
    mean_citation_rate: cited.length ? Number((cited.reduce((a, b) => a + b, 0) / cited.length).toFixed(4)) : null,
    conflicts_surfaced: sum((s) => (s.conflict_surfaced ? 1 : 0)),
    boundary_declared: sum((s) => (s.boundary_declared ? 1 : 0)),
  };
}

const conditions = Object.fromEntries(CONDITIONS.map((c) => [c, aggregate(c)])) as Record<Condition, ReturnType<typeof aggregate>>;
const result = {
  experiment: 'RD-11-001',
  fixture: fixture.name,
  tasks: fixture.tasks.length,
  conditions,
  determinism: { repeats: repeats.length, identical: deterministic },
  per_task: perTask,
};

const outPath = path.join(root, 'research/rd/experiments/RD-11-001-eval-harness/raw-output.json');
writeFileSync(outPath, JSON.stringify(result, null, 2) + '\n', 'utf8');
console.log(JSON.stringify(result, null, 2));
await handle.close();
