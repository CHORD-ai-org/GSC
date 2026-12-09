import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { eq } from 'drizzle-orm';
import { createDatabase } from '../server/persistence/client.ts';
import { migrationSql } from '../server/persistence/migrate.ts';
import { createItem } from '../server/repo/items.ts';
import { searchAll } from '../server/repo/search.ts';
import { searchItemsFts } from '../server/repo/searchFts.ts';
import { items } from '../server/persistence/schema.ts';

type FixtureItem = { key: string; type: string; title: string; text: string };
type FixtureQuery = { id: string; query: string; relevant: string[] };
type Fixture = { name: string; items: FixtureItem[]; queries: FixtureQuery[] };

type MethodScore = {
  retrieved: string[];
  matched: string[];
  recall: number;
  precision: number;
  reciprocal_rank: number;
  token_estimate: number;
  latency_ms: number;
};

const K = 5;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fixture = JSON.parse(
  readFileSync(path.join(root, 'research/rd/fixtures/RD-06-001/retrieval-baseline.json'), 'utf8'),
) as Fixture;

// Same token proxy as RD-06-001: documented, not a model tokenizer.
function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

function score(retrieved: string[], relevant: string[], tokens: number, latencyMs: number): MethodScore {
  const matched = relevant.filter((key) => retrieved.includes(key));
  const recall = relevant.length > 0 ? matched.length / relevant.length : 0;
  const precision = retrieved.length > 0 ? matched.length / retrieved.length : 0;
  const firstIndex = retrieved.findIndex((key) => relevant.includes(key));
  const reciprocalRank = firstIndex >= 0 ? 1 / (firstIndex + 1) : 0;
  return {
    retrieved,
    matched,
    recall,
    precision,
    reciprocal_rank: reciprocalRank,
    token_estimate: tokens,
    latency_ms: latencyMs,
  };
}

const handle = createDatabase();
await handle.exec(migrationSql());

const keyById = new Map<string, string>();
const idByKey = new Map<string, string>();
const base = Date.now();

// Identical seeding to RD-06-001 (same items, same deterministic recency order).
for (const [index, item] of fixture.items.entries()) {
  const created = await createItem(handle.db, {
    type: 'raw.document',
    title: item.title,
    domain: 'knowledge',
    origin: 'user',
    fields: { content_text: item.text },
  });
  keyById.set(created.id, item.key);
  idByKey.set(item.key, created.id);
  await handle.db.update(items)
    .set({ updated_at: new Date(base - index * 1000) })
    .where(eq(items.id, created.id));
}

const perQuery = [];
for (const q of fixture.queries) {
  const relevant = q.relevant.filter((key) => idByKey.has(key));

  const subStart = Date.now();
  const subHits = await searchAll(handle.db, q.query, K);
  const subLatency = Date.now() - subStart;
  const subKeys = subHits.map((hit) => keyById.get(hit.id)).filter((key): key is string => Boolean(key));
  const subTokens = subHits.reduce((sum, hit) => sum + estimateTokens(`${hit.title} ${hit.snippet}`), 0);

  const ftsStart = Date.now();
  const ftsHits = await searchItemsFts(handle.db, q.query, K);
  const ftsLatency = Date.now() - ftsStart;
  const ftsKeys = ftsHits.map((hit) => keyById.get(hit.id)).filter((key): key is string => Boolean(key));
  const ftsTokens = ftsHits.reduce((sum, hit) => sum + estimateTokens(`${hit.title} ${hit.snippet}`), 0);

  perQuery.push({
    id: q.id,
    query: q.query,
    relevant,
    substring: score(subKeys, relevant, subTokens, subLatency),
    fts: score(ftsKeys, relevant, ftsTokens, ftsLatency),
  });
}

const mean = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0);
function aggregate(method: 'substring' | 'fts') {
  return {
    recall_at_k: mean(perQuery.map((row) => row[method].recall)),
    precision_at_k: mean(perQuery.map((row) => row[method].precision)),
    mrr: mean(perQuery.map((row) => row[method].reciprocal_rank)),
    mean_token_estimate: mean(perQuery.map((row) => row[method].token_estimate)),
    mean_latency_ms: mean(perQuery.map((row) => row[method].latency_ms)),
  };
}

const substring = aggregate('substring');
const fts = aggregate('fts');
const metrics = {
  k: K,
  queries: perQuery.length,
  items: fixture.items.length,
  substring,
  fts,
  delta: {
    recall_at_k: fts.recall_at_k - substring.recall_at_k,
    precision_at_k: fts.precision_at_k - substring.precision_at_k,
    mrr: fts.mrr - substring.mrr,
  },
};

const result = { experiment: 'RD-06-002', fixture: fixture.name, metrics, per_query: perQuery };
const outPath = path.join(root, 'research/rd/experiments/RD-06-002-fts-comparison/raw-output.json');
writeFileSync(outPath, JSON.stringify(result, null, 2) + '\n', 'utf8');
console.log(JSON.stringify(result, null, 2));
await handle.close();
