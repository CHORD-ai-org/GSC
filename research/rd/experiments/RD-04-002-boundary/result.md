# RD-04-002 — Result

Status: `ANSWERED`
Run ID: `local-2026-12-10-RD-04-002-01`
Date: `2026-12-10`
Branch: `experiment/RD-04-002-boundary`
Commit: `3c1f4b7` (pre-run commit: migration + schema + repo + DTO + test + READY card)
Command: `npm test -- server/persistence/context-boundary.test.ts`
Environment: `Node v24.13.0; Vitest 5.1.1; PGlite (Postgres 16)`

## 1. Results

| Check | Expected | Observed | Status |
|---|---|---|---|
| Undeclared Boundary is explicit | `declared === false`, covers/missing/as_of null | `false` / null | PASS |
| Declared Boundary readable | `missing` non-empty | `['领域 09 权限矩阵','生产部署与多租户']` | PASS |
| `covers` readable | 2 entries | `['information model','context contract']` | PASS |
| `as_of` round-trips | ISO string | `2026-12-10T00:00:00.000Z` | PASS |
| Membership unchanged after declare | `[raw, concept]` | `[raw, concept]` | PASS |
| Second Context stays undeclared | `declared === false` | `false` | PASS |
| Clearing Boundary | `declared === false`, members intact | `false` / `[raw, concept]` | PASS |
| Test duration | < 5s | 1.3s | PASS |

1/1 test passed.

## 2. Observed

- Boundary is derived from three nullable columns on `contexts` (`boundary_covers text[]`,
  `boundary_missing text[]`, `boundary_as_of timestamptz`); the DTO exposes
  `boundary: { covers, missing, as_of, declared }`.
- A Context with no Boundary reports `declared: false` — absence is explicit, never "complete".
- `setContextBoundary` writes only the three Boundary columns; `member_ids` is byte-identical
  before, after declaring, and after clearing.
- Clearing all three (`null`) returns `declared` to `false` without touching members.

## 3. Inference

- **L3**: the Boundary contract is implemented and enforced by a real code test, not prose. A
  consumer can read `missing` / `declared` without iterating members, and Boundary is orthogonal to
  membership (invariant C7). No new table, no JSONB, no graph — 3 columns.
- Boundary is a *declaration* only: the test does not (and cannot) prove the declared coverage is
  accurate; that would need a task-level consumer experiment (domain 05/11).

## 4. Threats to validity

- `covers` / `missing` are free-form labels; nothing validates that `missing` is honest or complete.
- `declared` is derived in the repo DTO; a caller that bypasses the DTO could ignore it.
- No API route or UI wiring yet; only the repo seam is exercised.
- PGlite only.

## 5. Decision

Promote: Boundary is now implemented (contract invariant C7). Update `CONTEXT_CONTRACT.md` Boundary
row and remove it from the "未建模" gap. No membership or schema duplication was needed.

## 6. Artifacts

- Migration: `server/persistence/migrations/0039_context_boundary.sql`
- Schema: `server/persistence/schema.ts` (`contexts` +3 columns)
- Repo: `server/repo/contexts.ts` (`boundaryOf`, `setContextBoundary`)
- DTO/validation: `src/lib/contexts.ts`
- Test: `server/persistence/context-boundary.test.ts`
- Contract: `CONTEXT_CONTRACT.md`
- Claim: `research/rd/paper/CLAIM_LEDGER.md` (C2)

## 7. Paper contribution

- **Claim ID:** C2
- **Paper section:** 3.3 / 6.1
- **What the paper can claim:** a Context can carry an explicit, structured Boundary
  (`covers` / `missing` / `as_of`) whose absence is explicit (`declared=false`), and setting it does
  not change membership — without a graph or a JSONB blob.
- **What it cannot claim:** that the declared Boundary is accurate or complete, or that consumers
  actually use it to change behaviour.
- **Figure/table target:** Fig 1 / Appendix A
- **Evidence level:** L3
