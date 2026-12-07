# RD-01-003 — Lifecycle status transitions by item type

Status: `ANSWERED`
Domain: `01 — Information Modeling`
Phase: `P01`
Track: `engineering test + repair`
Owner: `GSC R&D`
Created: `2026-12-07`
Last updated: `2026-12-07`
Branch: `experiment/RD-01-003-status-transitions`
Commit: `cd030a9`（fix; tests commit `bef45f9`）
Run command: `npm test -- server/persistence/status-transition-invariants.test.ts server/router.test.ts`
Environment: `Node v24.13.0; Vitest 5.1.1; PGlite`

## 1. Question

Does `updateItem` enforce the lifecycle vocabulary per item type, instead of accepting every status
in the global union?

## 2. Hypothesis

If status validation uses `statusesFor(current.type)`, then:

- Raw accepts only `active` / `archived`; `superseded` is rejected without changing the item;
- Structured Object accepts only `draft` / `active` / `superseded` / `outdated`; `archived` is
  rejected without changing the item;
- valid transitions (`active → archived`, `draft → active → superseded`) still work and emit
  `status_changed` events;
- the HTTP PATCH route returns a contract error (400), not 404, for an invalid status.

**Falsification:** an invalid status is stored, an item changes status after rejection, or a valid
transition no longer emits `status_changed`.

## 3. Baseline

- `RD-01-001` / `RD-01-002` covered identity, Raw immutability, and valid lifecycle updates.
- `updateItem` currently casts `body.status` to `Status` without checking `statusesFor(type)`.
- `validateUpdateItemBody` accepts the global union because it does not know the item's type.
- Expectation: the two invalid-status tests fail before the fix.

## 4. Intervention

1. Add a status guard in `updateItem` using `statusesFor(current.type)`.
2. Throw a typed `InvalidStatusError`; catch it in `hItemPatch` and return `contract` 400.
3. Add repository + route tests for invalid and valid transitions.
4. No schema change, no new status value, no broad refactor.

## 5. Fixtures and data

| Fixture | Source | Size | License / consent | Version / hash |
|---|---|---|---|---|
| Synthetic raw + concept | test code | 2 items | synthetic, no PII | test commit |

## 6. Metrics

| Type | Metric | Definition | Target / threshold |
|---|---|---|---|
| Primary | Raw invalid status | `superseded` rejected, status unchanged | pass |
| Primary | Object invalid status | `archived` rejected, status unchanged | pass |
| Guardrail | Valid transitions | accepted + `status_changed` events | pass |
| Guardrail | HTTP contract | PATCH invalid status → 400 `contract` | pass |
| Cost | Test runtime | targeted files | < 30s local |

## 7. Procedure

1. Commit test + READY card.
2. Run targeted tests; record pre-fix failures.
3. Add `InvalidStatusError` + `statusesFor` guard; catch in route.
4. Commit fix; re-run from clean worktree.
5. Run `npm run check` and the relevant full suite.

## 8. Stopping rule

- **Success:** invalid statuses rejected, valid transitions pass, route returns 400; record
  `ANSWERED`, L3.
- **Failure:** if the route or other callers rely on permissive statuses, record and repair the
  smallest compatible surface or split a child experiment.
- **Do not** widen the status vocabulary to make a test pass.

## 9. Risks / threats to validity

- PGlite only; PostgreSQL not covered.
- The route test covers PATCH; other write paths (proposal apply, imports) are not audited here.
- `outdated` is allowed for objects but its transition semantics are not fully specified; this
  experiment treats it as an allowed state, not a transition graph.
- No UI behavior is tested.

## 10. Evidence

| Run ID | Commit | Log / result path | Status |
|---|---|---|---|
| `local-2026-12-07-RD-01-003-01` | `bef45f9` | `result.md` §1–2 (pre-fix) | 3 failed / 19 passed |
| `local-2026-12-07-RD-01-003-02` | `cd030a9` | `result.md` | 22/22 passed |

Observed:

- Pre-fix: invalid Raw/Object statuses stored, PATCH returned 200.
- Post-fix: invalid statuses rejected before write; PATCH 400 `contract`; valid transitions and
  `status_changed` events preserved.
- Full suite 92 files / 407 tests passed, 1 skipped; one pre-existing `gsc-push` import failure.

Inference:

- Lifecycle vocabulary is typed at repository and HTTP boundaries in PGlite; C1 stays L3.

## 11. Decision

Promote the status guard; keep C1 `IN_PROGRESS` at L3. Next: domain 02/03 or PostgreSQL adapter.

## 12. Outputs

| Output | Type | Location | Status |
|---|---|---|---|
| Status-transition test | test | `server/persistence/status-transition-invariants.test.ts` | final |
| Route contract test | test | `server/router.test.ts` | final |
| Status guard + typed error | code | `server/repo/items.ts`, `server/router.ts` | final |
| Result summary | result | `research/rd/experiments/RD-01-003-status-transitions/result.md` | final |

## 13. Paper contribution

- **Claim ID:** C1
- **Paper section:** 3.2 / 6.1
- **Contribution:** lifecycle contract + regression test
- **Evidence level:** L3
- **Figure/table target:** Fig 1 / Appendix A
- **Why it matters to the paper:** it shows lifecycle is typed, not a global mutable string.
- **If NON-PAPER:** n/a

## 14. Seven-element task card

1. **Purpose:** enforce Raw/Object lifecycle vocabularies at the update boundary.
2. **Scope:** status guard, typed error, PATCH 400, valid transition tests.
3. **Interacts with:** `server/repo/items.ts`, `src/lib/items.ts`, `server/router.ts`,
   `status-transition-invariants.test.ts`, `router.test.ts`.
4. **Does not own:** transition graph beyond allowed states, UI, proposal/import status writes.
5. **User flow:** edit a Raw item → choose `superseded` → 400; choose `archived` → 200.
6. **Minimum implementation:** guard + error catch + two tests.
7. **Test method:** targeted command above; expected 4 repository tests + route test pass.

## 15. Links

- Domain map: `docs/rd-map/01-information-foundation.md`
- Previous: `RD-01-002`
- Design: `MODEL_DECISION_TABLE.md`
- Claim: `research/rd/paper/CLAIM_LEDGER.md` (C1)