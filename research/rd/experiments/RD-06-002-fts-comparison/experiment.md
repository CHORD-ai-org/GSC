# RD-06-002 — FTS vs Substring Retrieval

Status: `ANSWERED`
Domain: `06 — Context Retrieval`
Phase: `P02`
Track: `research experiment + measurement`
Owner: `GSC R&D`
Created: `2026-12-09`
Last updated: `2026-12-09`
Branch: `experiment/RD-06-002-fts-comparison`
Commit: `3387b98` (pre-run commit; result recorded in `result.md`)
Run command: `npm run rd:retrieval-fts`
Environment: `Node v24.13.0; PGlite (Postgres 16); default text search config english; k=5`

## 1. Question

On the **same 20-query fixture and golden ids** used by RD-06-001, does PostgreSQL full-text
search (`to_tsvector` / `plainto_tsquery`, ranked by `ts_rank`) retrieve better than the current
case-insensitive substring `searchAll`?

## 2. Hypothesis

FTS raises **recall@5 by ≥ 0.15 absolute** over the substring baseline (0.30 → ≥ 0.45) **without
lowering precision@5** (≥ 0.30), because FTS matches stemmed word tokens and ranks by relevance
instead of requiring the whole query to appear verbatim.

**Falsification:** FTS recall@5 < 0.45, or FTS precision@5 < the substring precision@5 on the same
run. A tie or a loss is a valid result.

## 3. Baseline

- RD-06-001 (frozen, L3): substring `searchAll` on this fixture = recall@5 0.30, precision@5 0.30,
  MRR 0.30, mean token estimate 5.9, latency ≈2.2 ms. Only verbatim-substring queries hit.
- Fixture: `research/rd/fixtures/RD-06-001/retrieval-baseline.json` (32 `raw.document` items,
  20 queries, hand-labelled golden ids). **Reused unchanged.**
- No PostgreSQL FTS path exists in the codebase yet.

## 4. Intervention

Add an FTS candidate and measure both methods on one seeded database, changing **only** the
retrieval method:

1. `server/repo/searchFts.ts` — `searchItemsFts(db, q, limit)`:
   `to_tsvector('english', title || ' ' || source_label || ' ' || content_text)` matched with
   `plainto_tsquery('english', q)`, ordered by `ts_rank ... desc`, `limit` k. Uses the Postgres
   **default** text search configuration (`english`); a Chinese-aware parser (zhparser/pg_jieba)
   is explicitly out of scope and noted as future work.
2. `scripts/rd-retrieval-fts.ts` (`npm run rd:retrieval-fts`) — seeds the RD-06-001 fixture exactly
   (same items, same deterministic `updated_at`), then runs **both** substring `searchAll` and FTS
   over the same rows, and prints per-query and mean metrics for each plus the delta.
3. Add the npm script. No change to `server/repo/search.ts`.

Scope note: the fixture has only items (no clusters/contexts/tags), so FTS is implemented over
items only; the other groups are absent and cannot affect the comparison.

## 5. Fixtures and data

| Fixture | Source | Size | License / consent | Version / hash |
|---|---|---|---|---|
| `RD-06-001/retrieval-baseline.json` | project docs, synthetic | 32 items / 20 queries | synthetic, no PII | reused; SHA256 `AD24379D…B208102` |

## 6. Metrics

| Type | Metric | Definition | Target / threshold |
|---|---|---|---|
| Primary | recall@5 | mean over queries | FTS ≥ 0.45 (baseline 0.30) |
| Primary | precision@5 | mean over queries | FTS ≥ 0.30 (baseline) |
| Primary | MRR | mean reciprocal rank of first relevant | report vs 0.30 |
| Guardrail | precision not traded for recall | `precision_fts ≥ precision_substring` | must hold |
| Cost | token estimate | `ceil(chars/4)` over returned title+snippet | report |
| Cost | latency | ms per query (FTS vs substring) | report |

## 7. Procedure

1. Commit FTS module + script + READY card on this branch.
2. Run `npm run rd:retrieval-fts`.
3. Validate: 20 queries both methods, substring metrics reproduce 0.30 (cross-check with RD-06-001).
4. Record observed metrics + delta in `result.md`; do not change the fixture or metric definitions
   after seeing the result.

## 8. Stopping rule

- **Success:** both methods measured on 20/20 queries, delta recorded; record `ANSWERED`.
- **Failure:** seeding or SQL defect (missing rows, crash, substring ≠ 0.30); repair and re-run.
- **Do not** tune the FTS config or query per query to make it win; one config, chosen before the run.
- **Do not** add a Chinese-aware parser or vector search in this experiment; those are separate.

## 9. Risks / threats to validity

- The `english` config stems/stops English and leaves CJK runs as single tokens; CJK queries that
  rely on sub-token overlap can regress. This is a property of the chosen default config, documented.
- Hand-authored fixture, 20 queries / 32 items; not a benchmark.
- Token estimate is a proxy; latency is single-machine.
- PGlite only; no index (`GIN`) is created, so this measures correctness, not indexed throughput.

## 10. Evidence

| Run ID | Commit | Log / result path | Status |
|---|---|---|---|
| `local-2026-12-09-RD-06-002-01` | `3387b98` | `research/rd/experiments/RD-06-002-fts-comparison/result.md` | measured |

Observed:

- Substring reproduces RD-06-001: recall@5 = precision@5 = MRR = 0.30, tokens 5.9.
- FTS: recall@5 = precision@5 = MRR = **0.45**, tokens 11.55, latency ≈1.4 ms. Delta = **+0.15**.
- FTS gains Q09/Q12/Q17/Q18; loses Q10 (`多归属`, CJK run → single token). 9/20 FTS vs 6/20 substring.
- Deterministic across re-runs; full JSON at `raw-output.json`.

Inference:

- FTS dominates substring on this fixture on quality (recall/precision/MRR all +0.15) and speed.
- L4: same task, same fixture, only the retrieval method changed. Guardrail (precision ≥ baseline) holds.

## 11. Decision

**Promote FTS over substring**; record C4 at L4 (`SUPPORTED`). Keep "semantic retrieval only if FTS
is still insufficient" `OPEN`: FTS = 0.45 is still weak. A CJK-aware tokenizer is the next candidate.

## 12. Outputs

| Output | Type | Location | Status |
|---|---|---|---|
| FTS candidate | code | `server/repo/searchFts.ts` | done |
| Comparison runner | code | `scripts/rd-retrieval-fts.ts` | done |
| Comparison result | result | `research/rd/experiments/RD-06-002-fts-comparison/result.md` | done |
| Machine-readable run output | result | `research/rd/experiments/RD-06-002-fts-comparison/raw-output.json` | done |

## 13. Paper contribution

- **Claim ID:** C4 — PostgreSQL FTS improves over substring on the 20-query baseline.
- **Paper section:** 5.4 / 6.3
- **Contribution:** primary comparison result (Table 2 row).
- **Evidence level:** L4 target (same task, same fixture, one variable: retrieval method).
- **Figure/table target:** Table 2 (FTS row vs baseline row)
- **Why it matters to the paper:** C4 is the retrieval result; it decides whether the vector
  question is even opened.
- **If NON-PAPER:** n/a

## 14. Seven-element task card

1. **Purpose:** test whether FTS, not substring, should be the retrieval method.
2. **Scope:** one FTS config (english default), same fixture, same golden, k=5, items only.
3. **Interacts with:** `server/repo/searchFts.ts`, `scripts/rd-retrieval-fts.ts`,
   `research/rd/fixtures/RD-06-001/retrieval-baseline.json`, `server/repo/search.ts` (baseline only).
4. **Does not own:** ranking beyond `ts_rank`, Chinese tokenization, GIN indexing, vector search,
   query understanding, production rollout.
5. **User flow:** run command → JSON with substring vs FTS per-query and mean metrics + delta.
6. **Minimum implementation:** one FTS module + one comparison script + one result file.
7. **Test method:** `npm run rd:retrieval-fts`; expected JSON with 20 rows × 2 methods and a delta.

## 15. Links

- Domain map: `docs/rd-map/02-context-engineering.md` §06
- Baseline: `RD-06-001` (`research/rd/experiments/RD-06-001-retrieval-baseline/result.md`)
- Claim: `research/rd/paper/CLAIM_LEDGER.md` (C4; baseline C11)
