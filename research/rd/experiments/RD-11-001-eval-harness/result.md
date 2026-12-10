# RD-11-001 — Result

Status: `ANSWERED`
Run ID: `local-2026-12-10-RD-11-001-01`
Date: `2026-12-10`
Branch: `experiment/RD-11-001-eval-harness`
Commit: `94ee466` (pre-run commit: fixture + runner + card)
Command: `npm run rd:eval-harness`
Environment: `Node v24.13.0; PGlite; zero LLM; 1 corpus / 5 tasks; 3 repeats`

## 1. Results

| Condition | mean fact coverage | total omissions | mean chars | mean citation rate | conflicts surfaced | boundary declared |
|---|---|---|---|---|---|---|
| No Context | **0.00** | 14 | 0 | — | 0/5 | 0/5 |
| Naive (whole-task substring) | **0.00** | 14 | 0 | — | 0/5 | 0/5 |
| Naive-FTS (whole-task FTS) | **0.00** | 14 | 0 | — | 0/5 | 0/5 |
| Naive-keyword (keyword-union, top-10) | **1.00** | 0 | **786.0** | — | 3/5 | 0/5 |
| **Assembled Context** | **1.00** | 0 | **222.6** | 0.53 | **5/5** | **5/5** |

Determinism: 3 repeats → **identical** (`determinism.identical = true`).

## 2. Observed

- **Whole-task retrieval fails**: both the product default substring (`searchAll` on the raw task
  string) and PostgreSQL FTS (`searchItemsFts`) return **0 hits** for all 5 natural-language tasks —
  the task string is never a body substring (consistent with `RD-06-001`). No Context and both
  whole-task baselines cover **0 / 14** required facts.
- **A fair keyword baseline recovers coverage**: keyword-union substring retrieval (top-10) covers
  **14/14** facts — but costs **786 chars** on average.
- **Assembled Context matches coverage at ~3.5× lower cost**: 14/14 facts at **222.6 chars**
  (28% of the keyword baseline), carries citations on 53% of members, surfaces the known conflict in
  **5/5** tasks (keyword baseline: 3/5) and declares a boundary in **5/5** (keyword baseline: 0/5).
- All three repeats produced byte-identical metrics.

## 3. Inference

- **L3 (harness) + an L4-shaped proxy comparison.** The comparison holds the corpus, tasks and
  metric fixed and varies only the Context condition. The measured quantity is **fact coverage** —
  whether the delivered *context* contains the required facts — a **necessary-condition proxy** for
  task quality, not task quality itself.
- The result reframes C3: assembly's measured advantage over a *fair* keyword baseline is **not raw
  coverage** (both reach 14/14) but **cost** (3.5× cheaper), **conflict surfacing** and an
  **explicit boundary**. Against the product's own whole-task retrieval, assembly also wins on
  coverage (0 → full).
- This is the instrument C3 needed; a task-quality claim still requires an Agent / human run.

## 4. Threats to validity

- **Proxy metric**: coverage of required facts is not task completion. Key omissions and wrong
  decisions (design §11) are not yet measured; no LLM judge, no Agent.
- **Curation advantage**: the Assembled condition uses a curated explicit Context membership; the
  naive baselines have no curation. The advantage is partly the curation, not only the pipeline.
- The whole-task naive baselines are the product's literal behaviour; the keyword baseline is the
  fairer "naive top-k". Both are reported.
- 5 synthetic tasks, 1 corpus; not a benchmark. `chars` is a token proxy.

## 5. Decision

Promote the harness. Record **C3 `IN_PROGRESS` / L3** (instrument + proxy baseline). Next slice
(`RD-11-002`) adds an Agent/LLM-judge run and the "wrong decisions" metric to reach a task-quality
L4; `Assembled + Boundary` becomes the fourth condition once the three are baselined.

## 6. Artifacts

- Fixture (corpus + 5 tasks + golden facts): `research/rd/fixtures/RD-11-001/context-eval.json`
- Runner: `scripts/rd-eval-harness.ts` (`npm run rd:eval-harness`)
- Raw output: `research/rd/experiments/RD-11-001-eval-harness/raw-output.json`
- Uses: `server/repo/search.ts` (naive), `server/repo/searchFts.ts` (naive-FTS),
  `server/agent/assembly.ts` (assembled)
- Claim: `research/rd/paper/CLAIM_LEDGER.md` (C3)

## 7. Paper contribution

- **Claim ID:** C3
- **Paper section:** 5.1–5.3 / 6.2
- **What the paper can claim:** a reproducible 5-task × 3-condition harness shows that the product's
  whole-task retrieval covers none of a task's required facts, a fair keyword baseline covers all at
  3.5× the cost, and Assembled Context covers all facts cheaper while surfacing conflicts and
  declaring boundaries.
- **What it cannot claim:** that assembled context improves **task completion quality** — that is the
  Agent/LLM-judge slice. Coverage is a proxy.
- **Figure/table target:** Table 1 / Fig 3
- **Evidence level:** L3 (harness + proxy); task-quality L4 pending
