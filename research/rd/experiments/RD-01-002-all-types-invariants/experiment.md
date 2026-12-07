# RD-01-002 — Raw immutability and all item-type invariants

Status: `READY`
Domain: `01 — Information Modeling`
Phase: `P01`
Track: `engineering test + repair`
Owner: `GSC R&D`
Created: `2026-12-07`
Last updated: `2026-12-07`
Branch: `experiment/RD-01-002-all-types-invariants`
Commit: `<sha before run>`
Run command: `npm test -- server/persistence/item-type-invariants.test.ts`
Environment: `Node v24.13.0; Vitest 5.1.1; PGlite`

## 1. Question

Do all item types keep stable identity/type and correct lifecycle behavior, and does the update path
really prevent Raw content from being overwritten?

## 2. Hypothesis

If the update path uses the type's editable-field policy, then:

- all 4 Raw types keep `content_text` / `author` / `locator` / `filename` / `storage_ref` /
  `mime_type` unchanged even when a PATCH body attempts to change them;
- all 6 Structured Object types keep id/type and allow their type fields + `notes` to update;
- Raw `active` → `archived` and Object `draft` → `active` are accepted and recorded as
  `status_changed` events.

**Falsification:** any Raw content field changes through `updateItem`, an id/type changes,
an object field update is ignored, or the status event is missing.

## 3. Baseline

- `RD-01-001` covered one object type (`object.concept`) and a combined membership scenario.
- `roundtrip.test.ts` checks that updating title/source_label does not change Raw content, but it
  does **not** send a `fields.content_text` patch.
- Reading the code found `updateItem` uses `fieldKeysFor(current.type)` instead of
  `editableFieldsForUpdate(current.type)`. That likely allows Raw content mutation. This experiment
  tests that gap; it may produce a pre-fix failure.

## 4. Intervention

1. Add a parameterized test for all 4 Raw types and all 6 Object types.
2. If the Raw immutability assertion fails, change only the field policy used by `updateItem`
   (`editableFieldsForUpdate`) and re-run the same test.
3. No schema change, no new type, no unrelated refactor.

## 5. Fixtures and data

| Fixture | Source | Size | License / consent | Version / hash |
|---|---|---|---|---|
| Synthetic items for 10 types | test code | 10 items | synthetic, no PII | test commit |

## 6. Metrics

| Type | Metric | Definition | Target / threshold |
|---|---|---|---|
| Primary | Raw immutability | All attempted Raw field mutations ignored | 4/4 raw types pass |
| Primary | Object identity/fields | id/type stable; notes updated | 6/6 object types pass |
| Guardrail | Lifecycle event | `status_changed` present | every case |
| Cost | Test runtime | Vitest file runtime | < 10s local |

## 7. Procedure

1. Commit the test + experiment card.
2. Run `npm test -- server/persistence/item-type-invariants.test.ts`; record pre-fix result.
3. If Raw immutability fails, apply the minimal `updateItem` fix.
4. Commit the fix; re-run the same test from a clean worktree.
5. Record final result and decision.

## 8. Stopping rule

- **Success:** all 10 type cases pass after the fix; record `ANSWERED`, evidence L3.
- **Failure:** if the test exposes a broader lifecycle/type-policy gap, record it; repair only the
  smallest cause or split a child experiment.
- **Repair cap:** two consecutive failures without a new answer → stop and ask.
- **Do not** change the hypothesis or the immutability rule after seeing the result.

## 9. Risks / threats to validity

- PGlite only; PostgreSQL adapter not covered.
- The test checks allowed/blocked field patches, not every API/route path.
- It does not test invalid status transitions (Raw → `superseded` or Object → `archived`); that is a
  separate lifecycle-validation question.
- Synthetic data only; no real-world provenance combinations.

## 10. Evidence

| Run ID | Commit | Log / result path | Status |
|---|---|---|---|
| pending | pending | `research/rd/experiments/RD-01-002-all-types-invariants/result.md` | pending |

Observed:

- pending.

Inference:

- pending. Do not conclude before both pre-fix and post-fix runs are recorded.

## 11. Decision

Pending: promote (all types pass), repair (fix field policy), or split lifecycle validation.

## 12. Outputs

| Output | Type | Location | Status |
|---|---|---|---|
| All-type invariant test | test | `server/persistence/item-type-invariants.test.ts` | ready |
| Minimal update-path fix (if pre-fix fails) | code | `server/repo/items.ts` | pending |
| Result summary | result | `research/rd/experiments/RD-01-002-all-types-invariants/result.md` | pending |

## 13. Paper contribution

- **Claim ID:** C1
- **Paper section:** 3.2 / 6.1
- **Contribution:** invariant evidence + bug fix
- **Evidence level:** target L3
- **Figure/table target:** Fig 1 / Appendix A
- **Why it matters to the paper:** it turns the Raw-immutability claim from prose into a tested
  boundary across all item types.
- **If NON-PAPER:** n/a

## 14. Seven-element task card (required before code)

1. **Purpose:** close the Raw-immunity gap left by the single-type RD-01-001 test.
2. **Scope:** 10 item types, Raw field mutation attempts, object field updates, valid lifecycle events.
3. **Interacts with:** `server/repo/items.ts`, `src/lib/items.ts`,
   `server/persistence/item-type-invariants.test.ts`, `MODEL_DECISION_TABLE.md`.
4. **Does not own:** invalid status transition policy, PostgreSQL adapter, Context/Cluster lifecycle.
5. **User flow:** edit a Raw item → title/source/status change, body stays byte-identical;
   edit an object → notes/type fields change, id/type stay stable.
6. **Minimum implementation:** parameterized test; one-line policy fix if needed.
7. **Test method:** `npm test -- server/persistence/item-type-invariants.test.ts`; expected 10 cases.

## 15. Links

- Domain map: `docs/rd-map/01-information-foundation.md`
- Previous experiment: `RD-01-001`
- Design: `MODEL_DECISION_TABLE.md`
- Claim: `research/rd/paper/CLAIM_LEDGER.md` (C1)