# RD-11-001 — Context Evaluation Harness v0

Status: `ANSWERED`
Domain: `11 — Context Evaluation`
Phase: `P02`
Track: `research experiment + measurement`
Owner: `GSC R&D`
Created: `2026-12-10`
Last updated: `2026-12-10`
Branch: `experiment/RD-11-001-eval-harness`
Commit: `94ee466` (pre-run commit; result recorded in `result.md`)
Run command: `npm run rd:eval-harness`
Environment: `Node v24.13.0; PGlite; zero LLM; substring naive retriever; rule-based assembler`

## 1. Question

Can a reproducible harness measure, for 5 tasks under three Context conditions (No Context /
Naive Retrieval / Assembled Context), how much of each task's required information the delivered
context actually contains, its cost, and whether conflicts / declared gaps surface?

## 2. Hypothesis

With one fixed corpus and one task set, and changing **only the Context condition**:

1. **No Context** covers ~0 required facts by construction;
2. **Naive Retrieval** (the product's substring `searchAll` top-k) covers few facts on
   natural-language tasks, because the task string rarely appears verbatim in a body;
3. **Assembled Context** (`assembleContext` over an explicit Context) covers **more** facts than
   Naive Retrieval when naive is applied to the whole task string (0 → full), surfaces the known
   conflict in every task, and carries a boundary;
4. versus a **fair keyword-union naive baseline**, Assembled matches coverage at much lower char
   cost and adds conflict surfacing + an explicit boundary;
5. the whole run is **deterministic** across 3 repeats.

**Falsification:** Assembled coverage < any naive baseline, or it costs *more* chars than a
coverage-equal baseline without adding conflict/boundary value, or the run is non-deterministic, or
No Context is not ~0.

## 3. Baseline

- No Context evaluation exists (domain 11 gap table in `docs/rd-map/05-research-validation.md` §11).
- Existing eval (`research/golden/handover.json`) targets the project generator, not Context.
- The three context sources exist: none; `searchAll` (substring, `RD-06-001/002`); `assembleContext`
  (`RD-05-001`).

## 4. Intervention

1. Fixture `research/rd/fixtures/RD-11-001/context-eval.json`: one corpus (~12 materials + relations +
   one Cluster + one Context), one known conflict, and 5 tasks (plan / decide / provenance / conflict
   / handover), each with golden **required facts** (term groups that must co-occur) and a
   `needs_citation` flag.
2. Runner `scripts/rd-eval-harness.ts` (`npm run rd:eval-harness`): seeds the corpus into in-memory
   PGlite, then for each task × condition builds the delivered context text and computes:
   `fact_coverage`, `omissions`, `citation_rate` (where applicable), `chars`, `conflict_surfaced`,
   `boundary_declared`. Conditions: No Context, Naive (whole-task substring `searchAll`), plus two
   **sensitivity baselines** — Naive-FTS (`searchItemsFts`) and Naive-keyword (keyword-union
   substring top-10) — and Assembled. Repeats the whole run 3× for determinism.
3. Writes `raw-output.json`; prints a summary. No LLM; metrics are objective and reproducible.

## 5. Fixtures and data

| Fixture | Source | Size | License / consent | Version / hash |
|---|---|---|---|---|
| `RD-11-001/context-eval.json` | synthetic, project-derived | ~12 materials / 5 tasks | synthetic, no PII | fixture commit |

## 6. Metrics

| Type | Metric | Definition | Target / threshold |
|---|---|---|---|
| Primary | fact coverage | covered required facts / total, per task, per condition | Assembled > whole-task naive (0); ≥ keyword naive |
| Primary | omissions | required facts absent | Assembled lowest |
| Guardrail | determinism | 3 repeats → identical metrics | identical |
| Guardrail | no-context floor | No Context coverage = 0 | 0 |
| Cost | chars | delivered context characters | Assembled < keyword naive at equal coverage |
| Secondary | conflict surfaced | known conflict present/flagged | Assembled 5/5 |
| Secondary | boundary declared | `boundary.missing` non-empty | Assembled 5/5 |

## 7. Procedure

1. Commit fixture + runner + READY card.
2. Run `npm run rd:eval-harness` (3 repeats inside).
3. Record observed per-condition metrics + per-task breakdown in `result.md`; do not edit the fixture
   or task set after seeing the result.

## 8. Stopping rule

- **Success:** 5 tasks × 3 conditions measured, deterministic across 3 repeats; record `ANSWERED`, L3.
- **Failure:** fixture/runner defect (missing materials, crash, non-determinism); repair and re-run.
- **Do not** add an LLM judge or an Agent in this experiment; that is the next slice.

## 9. Risks / threats to validity

- **Proxy metric:** fact coverage measures whether the delivered *context* contains the required
  facts, not whether an Agent completes the task. It is a necessary-condition proxy, not task
  quality; label it as such.
- The Assembled condition benefits from a **curated explicit Context** membership; the Naive
  baseline has no curation. This is by design (Context is a curated view) but must be stated.
- Naive = the product's substring `searchAll`; FTS (`searchFts.ts`) may differ and is not the baseline.
- 5 synthetic tasks, 1 corpus; not a benchmark.

## 10. Evidence

| Run ID | Commit | Log / result path | Status |
|---|---|---|---|
| `local-2026-12-10-RD-11-001-01` | `94ee466` | `research/rd/experiments/RD-11-001-eval-harness/result.md` | measured |

Observed:

- No Context / whole-task substring / whole-task FTS: **coverage 0.00** (0/14 facts).
- Naive-keyword (keyword-union top-10): **coverage 1.00**, **786 chars**, conflicts 3/5, boundary 0/5.
- Assembled Context: **coverage 1.00**, **222.6 chars**, citation 0.53, conflicts **5/5**, boundary **5/5**.
- 3 repeats → identical.

Inference:

- L3 harness + L4-shaped proxy comparison: assembly matches keyword coverage at ~3.5× lower cost and
  adds conflict + boundary; whole-task retrieval covers nothing. Coverage is a proxy, not task
  quality.

## 11. Decision

Promote the harness; record **C3 `IN_PROGRESS` / L3** (instrument + proxy baseline). Next slice
`RD-11-002`: Agent/LLM-judge run + wrong-decision metric for a task-quality L4; add
`Assembled + Boundary` as a 4th condition after the three are baselined.

## 12. Outputs

| Output | Type | Location | Status |
|---|---|---|---|
| Task set + corpus | fixture | `research/rd/fixtures/RD-11-001/context-eval.json` | done |
| Harness runner | code | `scripts/rd-eval-harness.ts` | done |
| Raw output | result | `research/rd/experiments/RD-11-001-eval-harness/raw-output.json` | done |
| Result summary | result | `research/rd/experiments/RD-11-001-eval-harness/result.md` | done |

## 13. Paper contribution

- **Claim ID:** C3（主 claim，仪器与代理基线）
- **Paper section:** 5.1–5.3 / 6.2
- **Contribution:** evaluation protocol + zero-LLM proxy baseline
- **Evidence level:** L3 target (harness); the quality comparison needs an Agent slice for L4
- **Figure/table target:** Table 1 / Fig 3
- **Why it matters to the paper:** C3 has no measurement without a task set and conditions; this is
  the instrument, and the proxy baseline exposes how much of the gap is retrieval vs assembly.
- **If NON-PAPER:** n/a

## 14. Seven-element task card

1. **Purpose:** build the reproducible 5-task × 3-condition Context evaluation harness.
2. **Scope:** fixture corpus + runner + objective metrics + determinism; no LLM, no Agent.
3. **Interacts with:** `server/repo/search.ts` (naive), `server/agent/assembly.ts` (assembled),
   `server/repo/{items,relations,clusters,contexts}.ts` (seeding).
4. **Does not own:** LLM judge, real Agent runs, rubric scoring, C3's quality conclusion.
5. **User flow:** run command → JSON with per-task × condition metrics + a 3-repeat determinism check.
6. **Minimum implementation:** one fixture + one runner + raw output.
7. **Test method:** `npm run rd:eval-harness`; expected JSON with 5×3 metrics and identical repeats.

## 15. Links

- Domain map: `docs/rd-map/05-research-validation.md` §11
- Depends on: `RD-05-001` (assembled), `RD-06-001/002` (naive retrieval)
- Claim: `research/rd/paper/CLAIM_LEDGER.md` (C3)
