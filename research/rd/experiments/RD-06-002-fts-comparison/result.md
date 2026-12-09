# RD-06-002 — Result

Status: `ANSWERED`
Run ID: `local-2026-12-09-RD-06-002-01`
Date: `2026-12-09`
Branch: `experiment/RD-06-002-fts-comparison`
Commit: `3387b98` (pre-run commit: FTS module + comparison runner + READY card)
Command: `npm run rd:retrieval-fts`
Environment: `Node v24.13.0; PGlite (Postgres 16); to_tsvector('english') / plainto_tsquery / ts_rank; k=5; 32 items / 20 queries`

## 1. Results

| Metric | Substring (baseline) | FTS (english) | Delta | Threshold | Status |
|---|---|---|---|---|---|
| recall@5 | 0.30 | **0.45** | +0.15 | FTS ≥ 0.45 | SUPPORTED |
| precision@5 | 0.30 | **0.45** | +0.15 | FTS ≥ 0.30 (guardrail) | PASS |
| MRR | 0.30 | **0.45** | +0.15 | report vs 0.30 | improved |
| mean token estimate | 5.9 | 11.55 | +5.65 | report | recorded |
| mean latency | 2.15 ms | ≈1.4 ms | −0.75 ms | report | recorded |

Determinism: substring metrics reproduce RD-06-001 exactly (recall/precision/MRR = 0.30, tokens 5.9)
across re-runs; FTS metrics are identical across re-runs (only latency varies). 20/20 queries measured
for both methods on the identical seeded database.

## 2. Observed

- **FTS gained 4 queries** the substring method missed: Q09 `Raw content update` → raw-immutability
  (English stemming: `updat`), Q12 `backup restore` → backup-restore (token match across "Backup and
  restore"), Q17 `boundary missing` → boundary (token match, phrase order irrelevant), Q18
  `时效性 stale` → freshness (mixed token match).
- **FTS lost 1 query** the substring method got: Q10 `多归属` → cross-membership. The document token
  is `多归属不复制` (one CJK run), so the query token `多归属` no longer matches as a token, whereas
  substring matched it as a sub-run.
- Net hits: substring 6/20 (Q01, Q05, Q06, Q08, Q10, Q15); FTS 9/20 (adds Q09, Q12, Q17, Q18,
  drops Q10). Every hit is the single relevant item ranked first, so precision = recall = MRR.
- **Both methods still fail all 11 remaining queries**: Q02, Q03, Q04, Q07, Q11, Q13, Q14, Q16,
  Q19, Q20 (plus the FTS-only loss Q10). These need paraphrase/synonym matching (e.g. `向量库` vs
  `向量检索`), CJK sub-word tokenization, or cross-language matching — none of which either method does.
- Token cost: FTS returns more hits (9 vs 6), so mean tokens rise 5.9 → 11.55; per-hit snippet width
  is the same.
- No wrong-item hits from either method; all errors are misses.

## 3. Inference

- On this fixture, FTS raises recall@5 and precision@5 by **+0.15 absolute** over substring and is
  **faster** (no full-content `LIKE` scan), i.e. it dominates substring on quality and cost — this is
  **L4** evidence (same task, same fixture, only the retrieval method changed).
- FTS is still weak (0.45): it only improves *token* overlap, and the tokenizer treats a CJK run as a
  single token, so CJK sub-word queries regress. FTS does **not** by itself justify closing the
  retrieval question; the "is semantic/hybrid retrieval worth it" question stays open.
- The substring baseline (C11) was the necessary floor; without it this +0.15 would be uninterpretable.

## 4. Threats to validity

- 20 hand-authored queries / 32 items; not a benchmark. The +0.15 is 3 net queries (4 gained, 1 lost).
- One FTS configuration (`english`, the Postgres default). A different config or a CJK parser
  (zhparser / pg_jieba) could change the CJK queries. Config was fixed before the run, not tuned.
- No GIN index is created; this measures retrieval correctness/ranking, not indexed throughput.
- Token estimate is `ceil(chars/4)`, a proxy. Latency is single-machine.
- PGlite only; no multi-tenant scope/visibility predicate exercised.

## 5. Decision

**Promote FTS as the retrieval method** over substring. Record C4 at L4 (`SUPPORTED` for the
"FTS improves over substring" part). Keep the "semantic retrieval only if FTS still insufficient"
clause `OPEN`: FTS at 0.45 is clearly insufficient, so a future experiment may test a CJK-aware
tokenizer first, and only then semantic retrieval.

## 6. Artifacts

- FTS candidate: `server/repo/searchFts.ts` (`searchItemsFts`)
- Comparison runner: `scripts/rd-retrieval-fts.ts` (`npm run rd:retrieval-fts`)
- Raw output: `research/rd/experiments/RD-06-002-fts-comparison/raw-output.json`
- Fixture (reused, unchanged): `research/rd/fixtures/RD-06-001/retrieval-baseline.json`
- Experiment: `research/rd/experiments/RD-06-002-fts-comparison/experiment.md`
- Claim: `research/rd/paper/CLAIM_LEDGER.md` (C4; baseline C11)

## 7. Paper contribution

- **Claim ID:** C4
- **Paper section:** 5.4 (Retrieval) / 6.3 (Results)
- **What the paper can claim:** on the frozen 20-query baseline, PostgreSQL FTS (default `english`
  config, `ts_rank`) lifts recall@5 / precision@5 / MRR from 0.30 to 0.45 and is faster than
  substring, at roughly double the returned-token volume because it returns more hits.
- **What it cannot claim:** that FTS is good enough (0.45 is still low), that FTS generalises beyond
  this fixture, or that semantic retrieval is unnecessary — that needs its own experiment. CJK
  tokenization is a documented limitation, not solved here.
- **Figure/table target:** Table 2 (FTS row vs baseline row)
- **Evidence level:** L4
