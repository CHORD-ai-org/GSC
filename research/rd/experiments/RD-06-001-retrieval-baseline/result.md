# RD-06-001 — Result

Status: `ANSWERED`
Run ID: `local-2026-12-09-RD-06-001-01`
Date: `2026-12-09`
Branch: `experiment/RD-06-001-retrieval-baseline`
Commit: `708490a` (pre-run commit: fixture + script + card)
Command: `npm run rd:retrieval-baseline`
Environment: `Node v24.13.0; PGlite (in-memory); substring searchAll; k=5; 32 items / 20 queries`

## 1. Results

| Metric | Definition | Observed | Threshold in hypothesis | Status |
|---|---|---|---|---|
| recall@5 | mean over 20 queries of matched relevant / relevant | **0.30** | < 0.50 | SUPPORTED |
| precision@5 | mean over 20 queries of matched relevant / retrieved | **0.30** | < 0.50 | SUPPORTED |
| MRR | mean reciprocal rank of first relevant | **0.30** | report | recorded |
| mean token estimate | `ceil(chars/4)` over returned title+snippet | **5.9** | report | recorded |
| mean latency | ms per query | **2.15** (run 1) / 2.20 (run 2) | report | recorded |

Coverage: 20/20 queries measured, 32/32 items seeded. Metrics are deterministic across
re-runs (only latency varies).

## 2. Observed

- Six queries hit their single relevant item with recall = precision = RR = 1: Q01 `上下文组装`,
  Q05 `子串检索`, Q06 `tsvector`, Q08 `原文不可变`, Q10 `多归属`, Q15 `source_ref`. In every case the
  query string is a **verbatim substring** of the item text.
- Fourteen queries returned zero hits: Q02, Q03, Q04, Q07, Q09, Q11–Q14, Q16–Q20. These are
  paraphrases, cross-language pairs, or multi-word queries, e.g.:
  - Q04 `20 条真实查询` vs text `20 real queries, golden results…` — only the token `20` overlaps.
  - Q07 `向量库` vs text `…向量检索.` — synonym, not substring.
  - Q12 `backup restore` vs text `Backup and restore drill…` — different word sequence.
  - Q17 `boundary missing` vs text `…declare what is missing…` — words present, phrase absent.
- No query retrieved a wrong item: all 6 hits were correct, so false positives were zero. The loss
  is entirely **recall** (misses), not precision.
- Mean token estimate 5.9 reflects that misses return nothing; only the 6 hits contribute tokens
  (18+14+26+16+16+28 = 118, / 20 = 5.9).

## 3. Inference

- On this fixture the current substring `searchAll` recovers relevant items **only under verbatim
  substring overlap**. It is near-useless for paraphrased, cross-language, or reordered queries.
- This is **L3** evidence: measured on a fixed 20-query golden set through the real production
  search path, not a synthetic assertion. It is a retrieval-quality baseline, not a task-outcome
  result.
- The result establishes the floor that any future ranking method (PostgreSQL FTS, then possibly
  vector) must beat on the same corpus. Without it, a later "FTS improves retrieval" claim would
  have no baseline.

## 4. Threats to validity

- Golden labels and queries are hand-authored and project-derived, not real user sessions, so the
  absolute numbers are not a benchmark; only the qualitative conclusion is safe.
- 32 items / 20 queries is small; a single-fixture result can overfit the conclusion.
- Token estimate is `ceil(chars/4)`, a proxy, not a model tokenizer; snippet width is 90 chars.
- Corpus is `raw.document` so text is in `content_text`. `searchAll` does **not** scan type-specific
  object columns (`definition`, `claim`, …); that object-field indexing gap is a separate issue and
  is not measured here (see `KNOWN_ISSUES.md`).
- PGlite only; no PostgreSQL FTS and no ranking are exercised.
- Latency is single-machine and process-local.

## 5. Decision

Record the baseline as the retrieval floor (**recall@5 = 0.30, precision@5 = 0.30, MRR = 0.30**).
Next experiment `RD-06-002` should implement PostgreSQL `tsvector`/`tsquery` over the same fixture
and compare against these numbers. Do not re-label golden ids or edit the fixture before that
comparison.

## 6. Artifacts

- Fixture: `research/rd/fixtures/RD-06-001/retrieval-baseline.json`
  (SHA256 `AD24379D31D20493139B3F78BCA4148D757B1659A19B63161B966F886B208102`)
- Runner: `scripts/rd-retrieval-baseline.ts` (`npm run rd:retrieval-baseline`)
- Raw output: `research/rd/experiments/RD-06-001-retrieval-baseline/raw-output.json`
- Experiment: `research/rd/experiments/RD-06-001-retrieval-baseline/experiment.md`
- Claim: `research/rd/paper/CLAIM_LEDGER.md` (C11; baseline for C4)

## 7. Paper contribution

- **Claim ID:** C11 — the current substring baseline is measurable and weak on a 20-query set.
- **Paper section:** 5.4 (Retrieval) / 6.3 (Retrieval results)
- **What the paper can claim:** on a fixed 20-query project-derived corpus, the current substring
  search reaches recall@5 = 0.30 / precision@5 = 0.30 / MRR = 0.30, hitting only verbatim-substring
  queries.
- **What it cannot claim:** that these numbers generalize to real user queries, or that FTS/vector
  will improve them — that requires RD-06-002.
- **Figure/table target:** Table 2 (retrieval baseline row)
- **Evidence level:** L3
