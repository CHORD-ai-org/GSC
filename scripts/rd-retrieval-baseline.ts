import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { eq } from 'drizzle-orm';
import { createDatabase } from '../server/persistence/client.ts';
import { migrationSql } from '../server/persistence/migrate.ts';
import { createItem } from '../server/repo/items.ts';
import { searchAll } from '../server/repo/search.ts';
import { items } from '../server/persistence/schema.ts';

type FixtureItem = { key: string; type: string; title: string; text: string };
type FixtureQuery = { id: string; query: string; relevant: string[] };
type Fixture = { name: string; items: FixtureItem[]; queries: FixtureQuery[] };

type PerQueryRow = {
  id: string;
  query: string;
  relevant: string[];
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

// Rough token proxy for a mixed Chinese/English corpus. Documented, not a model tokenizer.
function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

const handle = createDatabase();
await handle.exec(migrationSql());

const keyById = new Map<string, string>();
const idByKey = new Map<string, string>();
const base = Date.now();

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
  // Deterministic recency ordering for the substring scan: first fixture item is newest.
  await handle.db.update(items)
    .set({ updated_at: new Date(base - index * 1000) })
    .where(eq(items.id, created.id));
}

const perQuery: PerQueryRow[] = [];
for (const q of fixture.queries) {
  const started = Date.now();
  const resolved = await searchAll(handle.db, q.query, K);
  const latencyMs = Date.now() - started;
  const retrieved = resolved.map((hit) => keyById.get(hit.id)).filter((key): key is string => Boolean(key));
  const relevant = q.relevant.filter((key) => idByKey.has(key));
  const matched = relevant.filter((key) => retrieved.includes(key));
  const recall = relevant.length > 0 ? matched.length / relevant.length : 0;
  const precision = retrieved.length > 0 ? matched.length / retrieved.length : 0;
  const firstIndex = retrieved.findIndex((key) => relevant.includes(key));
  const reciprocalRank = firstIndex >= 0 ? 1 / (firstIndex + 1) : 0;
  const tokens = resolved.reduce((sum, hit) => sum + estimateTokens(`${hit.title} ${hit.snippet}`), 0);
  perQuery.push({
    id: q.id,
    query: q.query,
    relevant,
    retrieved,
    matched,
    recall,
    precision,
    reciprocal_rank: reciprocalRank,
    token_estimate: tokens,
    latency_ms: latencyMs,
  });
}

const mean = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0);
const metrics = {
  k: K,
  queries: perQuery.length,
  items: fixture.items.length,
  recall_at_k: mean(perQuery.map((row) => row.recall)),
  precision_at_k: mean(perQuery.map((row) => row.precision)),
  mrr: mean(perQuery.map((row) => row.reciprocal_rank)),
  mean_token_estimate: mean(perQuery.map((row) => row.token_estimate)),
  mean_latency_ms: mean(perQuery.map((row) => row.latency_ms)),
};

const result = { experiment: 'RD-06-001', fixture: fixture.name, metrics, per_query: perQuery };
const outPath = path.join(root, 'research/rd/experiments/RD-06-001-retrieval-baseline/raw-output.json');
writeFileSync(outPath, JSON.stringify(result, null, 2) + '\n', 'utf8');
console.log(JSON.stringify(result, null, 2));
await handle.close();