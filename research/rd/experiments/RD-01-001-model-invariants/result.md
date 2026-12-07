# RD-01-001 — Result

Status: `ANSWERED`
Run ID: `local-2026-12-07-RD-01-001-01`
Date: `2026-12-07`
Branch: `experiment/RD-01-001-model-invariants`
Commit: `2988582cbc6179689e2f01375d04196b03652089`
Command: `npm test -- server/persistence/model-invariants.test.ts`
Environment: `Node v24.13.0; Vitest 5.1.1; PGlite`

## 1. Result

| Check | Expected | Observed | Status |
|---|---|---|---|
| New invariant test | 1 test pass | 1 passed (1) | PASS |
| Object item rows | 1 | 1 | PASS |
| Object content rows | 1 | 1 | PASS |
| Total item rows (raw + object) | 2 | 2 | PASS |
| Cluster membership rows for object | 2 | 2 | PASS |
| Context membership rows for object | 1 | 1 | PASS |
| Duplicate cluster membership | rejected `conflict` | rejected `conflict` | PASS |
| `derived_from` visible from both endpoints | yes | yes | PASS |
| Search returns original object id | `concept.id` | `concept.id` | PASS |

Test runtime for the committed run: **2.35s** (Vitest duration; test file 1.27s).

## 2. Observed

- One Structured Object (`object.concept`) added to two Clusters and one Context retains
  exactly one `items` row and one `item_content` row.
- Membership lives only in `cluster_members` / `context_members`; no content duplication.
- A second add to the same Cluster returns `conflict`; no duplicate membership row.
- The `derived_from` edge to the Raw source is visible from both the object and the raw item.
- `listItems({ q: 'Stable concept' })` returns one item with the original id.

## 3. Inference

- The combined identity/membership invariant holds in PGlite for this scenario.
- This is **L3** evidence: a structural/invariant test, not a controlled comparison or real-task
  study. C1 remains `IN_PROGRESS`, not `SUPPORTED`.
- The test exercises one object type; other object types share the same tables but are not
  individually covered here.

## 4. Threats to validity

- PGlite, not PostgreSQL; adapter differences remain outside this slice.
- Database constraints make some assertions likely; the test proves wiring and repository paths,
  not every semantic rule in `MODEL_DECISION_TABLE.md`.
- Context/Cluster membership changes do not emit events; this result does not claim they do.
- The test uses synthetic items; no real-world provenance or unusual field combinations.

## 5. Decision

Promote the design table to review. Keep C1 `IN_PROGRESS` at L3; the next evidence should come from
another object type, a real task, or a PostgreSQL adapter run. No production code was changed.

## 6. Artifacts

- Design: `MODEL_DECISION_TABLE.md`
- Test: `server/persistence/model-invariants.test.ts`
- Experiment: `research/rd/experiments/RD-01-001-model-invariants/experiment.md`
- Claim: `research/rd/paper/CLAIM_LEDGER.md` (C1)

## 7. Paper contribution

- **Claim ID:** C1
- **Paper section:** 3.2 / 6.1
- **What the paper can claim:** the current model keeps one identity and explicit multi-membership
  across two Clusters and one Context in the tested PGlite scenario.
- **What it cannot claim:** general correctness across all object types, PostgreSQL, real tasks,
  or lifecycle/history semantics.
- **Figure/table target:** Fig 1 (information model), Appendix A
- **Evidence level:** L3