# RD-01-003 — Result

Status: `ANSWERED`
Run IDs: `local-2026-12-07-RD-01-003-01`（pre-fix） / `-02`（post-fix）
Date: `2026-12-07`
Branch: `experiment/RD-01-003-status-transitions`
Commits: `bef45f9`（tests + READY card） · `cd030a9`（status guard + route 400）
Environment: `Node v24.13.0; Vitest 5.1.1; PGlite`

## 1. Results

| Check | Pre-fix | Post-fix | Status |
|---|---|---|---|
| Raw `superseded` rejected | failed | passed | PASS |
| Object `archived` rejected | failed | passed | PASS |
| Valid transitions + events | passed | passed | PASS |
| PATCH invalid status → 400 `contract` | failed | passed | PASS |
| `npm run check` | — | `tsc --noEmit` | PASS |
| Full suite | — | 92 files passed / 1 failed import / 1 skipped; 407 tests passed | 1 pre-existing failure |

Post-fix targeted run: 22/22 tests passed, 19.97s.

## 2. Observed

- Before the fix, `updateItem` accepted `raw.document → superseded` and
  `object.concept → archived`, and PATCH returned 200.
- After adding `statusesFor(current.type)` plus `InvalidStatusError`, invalid statuses throw before
  any write; `hItemPatch` maps the error to a 400 `contract` response.
- Valid transitions remain: Raw `active → archived`; Object `draft → active → superseded`, with
  `status_changed` events.
- Full suite has only the pre-existing `integrations/gsc-push.test.ts` import failure.

## 3. Inference

- Lifecycle vocabulary is now typed by item kind at the repository and HTTP boundary, in the tested
  PGlite scenario.
- C1 remains `IN_PROGRESS` / L3; this is structural contract evidence, not an L4 effect result.

## 4. Threats to validity

- PGlite only; PostgreSQL not covered.
- The audit covers `updateItem` and PATCH; proposal-apply/import write paths are not exhaustively
  audited here.
- `outdated` is allowed for objects, but a full transition graph is not specified/tested.
- UI behavior is not covered.

## 5. Decision

Promote the status guard; keep C1 `IN_PROGRESS` at L3. Next evidence should be domain 02/03 or a
PostgreSQL adapter run.

## 6. Artifacts

- Test: `server/persistence/status-transition-invariants.test.ts`
- Route test: `server/router.test.ts`
- Fix: `server/repo/items.ts`, `server/router.ts`
- Experiment: `research/rd/experiments/RD-01-003-status-transitions/experiment.md`
- Claim: `research/rd/paper/CLAIM_LEDGER.md` (C1)

## 7. Paper contribution

- **Claim ID:** C1
- **Paper section:** 3.2 / 6.1
- **What the paper can claim:** Raw and Structured Object lifecycle vocabularies are enforced at
  the update boundary; invalid statuses are rejected without changing the item.
- **What it cannot claim:** PostgreSQL behavior, full transition graph, or UI behavior.
- **Figure/table target:** Fig 1 / Appendix A
- **Evidence level:** L3