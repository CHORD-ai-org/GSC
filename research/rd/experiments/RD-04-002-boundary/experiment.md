# RD-04-002 — Boundary declaration

Status: `ANSWERED`
Domain: `04 — Context Organization`
Phase: `P01`
Track: `design + contract`
Owner: `GSC R&D`
Created: `2026-12-07`
Last updated: `2026-12-10`
Branch: `experiment/RD-04-002-boundary`
Commit: `3c1f4b7` (pre-run commit; result recorded in `result.md`)
Run command: `npm test -- server/persistence/context-boundary.test.ts`
Environment: `Node v24.13.0; Vitest 5.1.1; PGlite (Postgres 16)`

## 1. Question

How should a Context declare what it **does not** contain, so an Agent does not mistake a partial
view for a complete one?

## 2. Hypothesis

If Boundary is an explicit, structured part of the Context (`covers[]`, `missing[]`, `as_of`) rather
than implicit in `scope` prose, then a consumer can distinguish “complete for this task” from
“partial / undeclared” **without inspecting every member**, and setting Boundary does not change
membership.

**Falsification:** a consumer cannot tell undeclared from complete coverage, or adding Boundary
changes `member_ids`, or Boundary needs duplicating membership / a graph or vector store.

## 3. Baseline

- `contexts` has `subject / scope / purpose` prose only; no structured Boundary.
- `CONTEXT_CONTRACT.md` lists Boundary as **未实现**; invariant C7 is `PROPOSED`.
- No test can assert “the Context declares what is missing.”

## 4. Intervention

1. Add three columns to `contexts`: `boundary_covers text[]`, `boundary_missing text[]`,
   `boundary_as_of timestamptz` (all nullable). Native arrays — **no JSONB** as system of record,
   no child table, no graph.
2. Expose a derived `boundary` object on the Context DTO:
   `{ covers, missing, as_of, declared }`, where `declared = covers !== null || missing !== null`.
   A Context with no Boundary is **explicitly `declared: false`**, never silently “complete”.
3. `setContextBoundary(db, id, { covers, missing, asOf })` writes only these columns; it never
   touches `context_members`.
4. One test asserts: declared Boundary is readable, membership is unchanged, and an undeclared
   Context reports `declared: false`.

## 5. Fixtures and data

| Fixture | Source | Size | License / consent | Version / hash |
|---|---|---|---|---|
| in-test Context + 2 items | synthetic | 1 Context / 2 items | synthetic, no PII | test commit |

## 6. Metrics

| Type | Metric | Definition | Target / threshold |
|---|---|---|---|
| Primary | Boundary readable | consumer sees non-empty `missing` | non-empty |
| Primary | Undeclared is explicit | Context without Boundary → `declared: false` | pass |
| Guardrail | Membership unchanged | `setContextBoundary` leaves `member_ids` identical | pass |
| Guardrail | No false complete | `declared` never true without a Boundary row | pass |
| Cost | Schema change | columns added | 3 columns |

## 7. Procedure

1. Add migration `0039_context_boundary.sql`, schema columns, DTO, repo function, test.
2. Commit; run `npm test -- server/persistence/context-boundary.test.ts`.
3. Record observed results in `result.md`; do not weaken the assertions after seeing the result.

## 8. Stopping rule

- **Success:** all Boundary assertions pass; record `ANSWERED`, L3 (real code + contract test).
- **Failure:** Boundary requires duplicating membership, a graph/vector store, or JSONB-blob
  storage; stop and redesign.
- **Do not** put Boundary only in UI copy or in `scope` prose.

## 9. Risks / threats to validity

- `covers` / `missing` are free-form labels, not typed references; enforcement is by test, not the DB.
- `declared` is derived, not a stored flag; a caller could still ignore it.
- PGlite only; no API/DTO wiring beyond the repo DTO, no UI.

## 10. Evidence

| Run ID | Commit | Log / result path | Status |
|---|---|---|---|
| `local-2026-12-10-RD-04-002-01` | `3c1f4b7` | `research/rd/experiments/RD-04-002-boundary/result.md` | measured |

Observed:

- Undeclared Context → `boundary.declared = false`, covers/missing/as_of null (explicit absence).
- Declared → `missing = ['领域 09 权限矩阵','生产部署与多租户']`, `as_of = 2026-12-10T00:00:00.000Z`.
- `member_ids` unchanged after declare and after clear; clearing → `declared = false`. 1/1 pass.

Inference:

- Boundary is an explicit, structured, membership-independent field (invariant C7) at **L3**.
- It is a declaration only; accuracy/completeness is not verified here.

## 11. Decision

Promote: Boundary implemented (C7). `CONTEXT_CONTRACT.md` Boundary row updated from 未实现; removed
from the "未建模" gap. No member/schema duplication needed.

## 12. Outputs

| Output | Type | Location | Status |
|---|---|---|---|
| Boundary contract | design | `CONTEXT_CONTRACT.md` update | done |
| Boundary schema + repo | code | `server/persistence/migrations/0039_context_boundary.sql`, `server/repo/contexts.ts` | done |
| Boundary contract test | test | `server/persistence/context-boundary.test.ts` | done |
| Boundary result | result | `research/rd/experiments/RD-04-002-boundary/result.md` | done |

## 13. Paper contribution

- **Claim ID:** C2
- **Paper section:** 3.3 / 6.1
- **Contribution:** contract / boundary evidence
- **Evidence level:** L3 target (contract test on real code)
- **Figure/table target:** Fig 1 / Appendix A
- **Why it matters to the paper:** a Context that cannot state its missing coverage is not a
  trustworthy infrastructure primitive.
- **If NON-PAPER:** n/a

## 14. Seven-element task card

1. **Purpose:** make “what this Context does not contain” explicit and machine-readable.
2. **Scope:** `covers[]` / `missing[]` / `as_of` on `contexts`, DTO, repo setter, one test.
3. **Interacts with:** `server/persistence/schema.ts`, `server/repo/contexts.ts`,
   `src/lib/contexts.ts`, migration `0039`.
4. **Does not own:** how missing entries are produced, enforcement/validation of coverage, UI,
   Freshness (RD-04-003), Access (RD-04-004), Relations (RD-04-005).
5. **User flow:** set Boundary on a Context → DTO exposes `boundary.missing` and `declared`.
6. **Minimum implementation:** 3 columns + derived DTO field + 1 test.
7. **Test method:** `npm test -- server/persistence/context-boundary.test.ts`; expected all pass.

## 15. Links

- Domain map: `docs/rd-map/02-context-engineering.md` §04
- Contract: `CONTEXT_CONTRACT.md` (invariant C7)
- Prev: `RD-04-001` · Next: `RD-04-004` / `RD-04-005`
- Claim: `research/rd/paper/CLAIM_LEDGER.md` (C2)
