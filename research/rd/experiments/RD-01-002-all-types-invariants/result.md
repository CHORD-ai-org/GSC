# RD-01-002 — Result

Status: `ANSWERED`
Run IDs: `local-2026-12-07-RD-01-002-01`（pre-fix） / `-02`（post-fix）
Date: `2026-12-07`
Branch: `experiment/RD-01-002-all-types-invariants`
Commits: `c1fe9e0`（test + READY card） · `c75d196`（field-policy fix） · `2d1d50e`（project-brief repair）
Environment: `Node v24.13.0; Vitest 5.1.1; PGlite`

## 1. Results

| Check | Pre-fix | Post-fix | Status |
|---|---|---|---|
| Raw immutability (4 types) | 4 failed | 4 passed | PASS after fix |
| Object identity/fields (6 types) | 6 passed | 6 passed | PASS |
| All-type test total | 4 failed / 6 passed | 10 passed | PASS |
| `npm run check` | — | `tsc --noEmit` | PASS |
| Full suite | — | 91 files passed / 1 failed import / 1 skipped; 403 tests passed | 1 pre-existing failure |

Committed post-fix run: 10/10 tests passed, 11.06s (test file 10.06s).

## 2. Observed

- Before the fix, all four Raw types accepted a `fields.content_text` patch and overwrote the
  original content with `MUTATED`; the object tests passed.
- Root cause: `updateItem` selected editable fields with `fieldKeysFor(current.type)` instead of
  `editableFieldsForUpdate(current.type)`. Raw now returns `[]`, so content fields are ignored.
- After the fix, all four Raw types kept their content while `title` / `source_label` / `status`
  changed to `archived`; all six object types kept id/type and updated `notes`.
- Full suite then exposed a second conflict: `project_brief` wrote the generated definition into a
  `raw.document` anchor. That violated Raw immutability. The anchor is now an `object.concept`;
  legacy raw anchors get a generated concept linked by `derived_from`, and the original raw text
  stays unchanged.

## 3. Inference

- The model's Raw-immutability invariant is now enforced in the update path and covered for all
  four Raw types, not just one object scenario.
- C1 remains `IN_PROGRESS` / **L3**: this is structural/regression evidence, not an L4 comparison
  against a baseline. It does not claim a quality improvement.
- The project-definition fix is a semantic improvement: generated definitions are Structured
  Objects, not edits to original source material.

## 4. Threats to validity

- PGlite only; PostgreSQL adapter not covered.
- The tests exercise repository functions, not every API route; route-level behavior is covered by
  the existing full suite.
- Invalid cross-type status transitions (Raw → `superseded`, Object → `archived`) are still not
  tested or enforced; that is a separate lifecycle-validation experiment.
- The full suite still has one unrelated import failure (`integrations/gsc-push.test.ts`), so a
  completely green suite is not claimed.

## 5. Decision

Promote the field-policy fix and keep C1 `IN_PROGRESS` at L3. Next lifecycle slice: invalid status
transitions, or a PostgreSQL adapter run.

## 6. Artifacts

- Test: `server/persistence/item-type-invariants.test.ts`
- Fix: `server/repo/items.ts` (`editableFieldsForUpdate`)
- Repair: `server/agent/project-brief.ts`, `server/repo/proposals.ts`, `server/project_brief.test.ts`
- Experiment: `research/rd/experiments/RD-01-002-all-types-invariants/experiment.md`
- Claim: `research/rd/paper/CLAIM_LEDGER.md` (C1)

## 7. Paper contribution

- **Claim ID:** C1
- **Paper section:** 3.2 / 6.1
- **What the paper can claim:** all 4 Raw types reject content-field mutation through the update
  path in the tested PGlite scenario; all 6 object types preserve identity/type and allow typed
  field updates.
- **What it cannot claim:** PostgreSQL behavior, invalid status-transition policy, or L4 effect.
- **Figure/table target:** Fig 1 / Appendix A
- **Evidence level:** L3