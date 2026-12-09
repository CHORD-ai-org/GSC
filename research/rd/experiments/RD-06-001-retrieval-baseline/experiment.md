# RD-06-001 — Retrieval Baseline

Status: `RUNNING`
Domain: `06 — Context Retrieval`
Phase: `P02`
Track: `research experiment + measurement`
Owner: `GSC R&D`
Created: `2026-12-09`
Last updated: `2026-12-09`
Branch: `experiment/RD-06-001-retrieval-baseline`
Commit: `<pre-run sha>`
Run command: `npm run rd:retrieval-baseline`
Environment: `Node v24.13.0; PGlite; substring searchAll; k=5`

## 1. Question

What are the real recall@5 / precision@5 / MRR / token and latency numbers of the current
substring retrieval on a 20-query golden set?

## 2. Hypothesis

On the 20-query fixture, the current substring baseline has **recall@5 < 0.5** and
**precision@5 < 0.5**, because queries and item text often differ in language or wording
(Chinese query vs English field, or a concept named differently from the query).

**Falsification:** recall@5 or precision@5 ≥ 0.5, i.e. the substring baseline is already strong on
this set.

## 3. Baseline

- `server/repo/search.ts` `searchAll`: case-insensitive substring match. The item body predicate
  only scans `item_content.content_text` (plus `items.title` and `items.source_label`), then clusters,
  contexts and tag values. No PostgreSQL FTS, no semantic/vector retrieval, no ranking beyond
  recency order.
- **Corpus note:** structured `object.*` text lives in type-specific columns (`definition`, `claim`,
  …), which `searchAll` does not scan. To measure the substring method itself — not the
  object-field indexing gap — the fixture uses `raw.document` items whose text is in
  `content_text`. The object-field gap is recorded separately in `KNOWN_ISSUES.md`.
- No retrieval evaluation set or metrics existed before this experiment.

## 4. Intervention

1. Add a versioned fixture: 32 project-derived `raw.document` items + 20 queries with golden ids
   (`research/rd/fixtures/RD-06-001/retrieval-baseline.json`).
2. Add `scripts/rd-retrieval-baseline.ts`: seed in-memory PGlite, create items with deterministic
   `updated_at`, run each query through the real `searchAll`, compute recall@5, precision@5, MRR,
   token estimate and latency, print JSON.
3. Add `npm run rd:retrieval-baseline`.
4. No production retrieval code change.

## 5. Fixtures and data

| Fixture | Source | Size | License / consent | Version / hash |
|---|---|---|---|---|
| `retrieval-baseline.json` | project docs, synthetic | 32 items / 20 queries | synthetic, no PII | fixture commit |

## 6. Metrics

| Type | Metric | Definition | Target / threshold |
|---|---|---|---|
| Primary | recall@5 | mean over queries | expect < 0.5 |
| Primary | precision@5 | mean over queries | expect < 0.5 |
| Primary | MRR | mean reciprocal rank of first relevant | report |
| Cost | token estimate | `ceil(chars/4)` over returned title+snippet | report |
| Cost | latency | ms per query | report |

## 7. Procedure

1. Commit fixture + script + READY card.
2. Run `npm run rd:retrieval-baseline`.
3. Validate JSON: 20 queries, metrics computed, no empty fixture.
4. Record observed metrics in `result.md`; do not change the fixture or metric definitions after
   seeing the result.

## 8. Stopping rule

- **Success:** 20/20 queries measured and metrics recorded; record `ANSWERED`, L3.
- **Failure:** fixture/script defect (missing ids, empty results, crash); repair and re-run.
- **Do not** add FTS or vector retrieval in this experiment; those are separate experiments.
- **Do not** re-label golden ids after seeing the baseline.

## 9. Risks / threats to validity

- Fixture and golden labels are hand-authored, not from real user queries.
- Only 20 queries and 32 items; not a benchmark.
- Token estimate is a proxy, not a model tokenizer.
- Recency ordering is deterministic in the script but `searchAll` itself has no relevance ranking.
- PGlite only.

## 10. Evidence

| Run ID | Commit | Log / result path | Status |
|---|---|---|---|
| pending | pending | `research/rd/experiments/RD-06-001-retrieval-baseline/result.md` | pending |

Observed:

- pending.

Inference:

- pending.

## 11. Decision

Pending: record baseline; then compare FTS (RD-06-002) or stop if baseline is already strong.

## 12. Outputs

| Output | Type | Location | Status |
|---|---|---|---|
| Retrieval fixture | fixture | `research/rd/fixtures/RD-06-001/retrieval-baseline.json` | ready |
| Baseline measurement script | code | `scripts/rd-retrieval-baseline.ts` | ready |
| Baseline metrics result | result | `research/rd/experiments/RD-06-001-retrieval-baseline/result.md` | pending |

## 13. Paper contribution

- **Claim ID:** C11（新增）— current substring baseline is measurable on 20 queries
- **Paper section:** 5.4 / 6.3
- **Contribution:** baseline metrics
- **Evidence level:** L3 target
- **Figure/table target:** Table 2
- **Why it matters to the paper:** C4 (FTS improves over substring) has no meaning without this
  baseline.
- **If NON-PAPER:** n/a

## 14. Seven-element task card

1. **Purpose:** produce the first real retrieval numbers instead of pass/fail assertions.
2. **Scope:** 20-query substring baseline only; no FTS, no vector, no ranking changes.
3. **Interacts with:** `server/repo/search.ts`, `scripts/rd-retrieval-baseline.ts`,
   `research/rd/fixtures/RD-06-001/retrieval-baseline.json`.
4. **Does not own:** FTS, semantic retrieval, ranking, query understanding, real user queries.
5. **User flow:** run command → JSON with per-query results and mean metrics.
6. **Minimum implementation:** one fixture + one script + one result file.
7. **Test method:** `npm run rd:retrieval-baseline`; expected JSON with 20 rows and metrics.

## 15. Links

- Domain map: `docs/rd-map/02-context-engineering.md` §06
- Previous: `RD-04-003`
- Claim: `research/rd/paper/CLAIM_LEDGER.md` (C11；C4 的基线）