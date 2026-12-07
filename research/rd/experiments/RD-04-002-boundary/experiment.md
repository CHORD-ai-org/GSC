# RD-04-002 — Boundary declaration

Status: `PLANNED`
Domain: `04 — Context Organization`
Phase: `P01`
Track: `design + contract`
Owner: `GSC R&D`
Created: `2026-12-07`
Last updated: `2026-12-07`
Branch: `experiment/RD-04-002-boundary`
Commit: `TBD`
Run command: `TBD`
Environment: `TBD`

## 1. Question

How should a Context declare what it **does not** contain, so an Agent does not mistake a partial
view for a complete one?

## 2. Hypothesis

If Boundary is an explicit, structured field (`covers`, `missing`, `as_of`) rather than implicit in
scope prose, then a consumer can distinguish “complete for this task” from “partial / unknown”
without inspecting every member.

**Falsification:** a consumer cannot tell missing coverage from complete coverage, or Boundary
changes membership.

## 3. Baseline

- Current Context has `subject / scope / purpose` prose only; no structured Boundary.
- `CONTEXT_CONTRACT.md` marks Boundary as unimplemented.
- No test can assert “the Context declares what is missing.”

## 4. Intervention

1. Propose a Boundary shape (`covers[]`, `missing[]`, `as_of`, `confidence`) in the contract.
2. Decide whether it is a column, a child table, or a derived projection.
3. Add one fixture with a deliberately incomplete Context and a consumer assertion.
4. No membership/content copies.

## 6. Metrics

| Type | Metric | Definition | Target / threshold |
|---|---|---|---|
| Primary | Boundary readable | consumer can see `missing` | non-empty |
| Guardrail | Membership unchanged | adding Boundary does not change members | pass |
| Guardrail | No false complete | missing items cannot be silently empty | pass |
| Cost | Implementation size | smallest schema/API change | 1 field or 1 table |

## 8. Stopping rule

- **Success:** Boundary is explicit and a consumer can act on it; record L2/L3 depending on test.
- **Failure:** Boundary requires duplicating membership or a new graph/vector store; stop and
  redesign.
- **Do not** put Boundary only in UI copy.

## 10. Evidence

| Run ID | Commit | Log / result path | Status |
|---|---|---|---|
| pending | pending | `research/rd/experiments/RD-04-002-boundary/result.md` | planned |

## 11. Decision

Pending: design review → implement or defer.

## 12. Outputs

| Output | Type | Location | Status |
|---|---|---|---|
| Boundary contract | design | `CONTEXT_CONTRACT.md` update | planned |
| Boundary fixture/test | test | `TBD` | planned |

## 13. Paper contribution

- **Claim ID:** C2
- **Paper section:** 3.3 / 6.1
- **Contribution:** contract / boundary evidence
- **Evidence level:** L2 target
- **Figure/table target:** Fig 1 / Appendix A
- **Why it matters to the paper:** a Context that cannot state its missing coverage is not a
  trustworthy infrastructure primitive.
- **If NON-PAPER:** n/a