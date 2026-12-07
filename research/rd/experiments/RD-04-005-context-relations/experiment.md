# RD-04-005 — Context relations

Status: `PLANNED`
Domain: `04 — Context Organization`
Phase: `P01`
Track: `design + typed edges`
Owner: `GSC R&D`
Created: `2026-12-07`
Last updated: `2026-12-07`
Branch: `experiment/RD-04-005-context-relations`
Commit: `TBD`
Run command: `TBD`
Environment: `TBD`

## 1. Question

How should Contexts relate to other Contexts (reference / derived / supersede / related) without
introducing a graph database?

## 2. Hypothesis

If Context relations are typed rows with `(kind, from_context, to_context, note)`, then a Context
can be derived from or superseded by another while both remain addressable and membership is not
copied.

**Falsification:** relations require duplicating members, a graph engine, or transitive inference
in the MVP.

## 3. Baseline

- `relations` table points item→item; it has no Context endpoints.
- Contexts have membership only; no Context-to-Context relation.
- `CONTEXT_CONTRACT.md` lists Relations as unimplemented.

## 4. Intervention

1. Design a Context relation shape (separate table vs generalized edge).
2. Add one fixture: Context B derived from A; B has its own members; A remains intact.
3. Test uniqueness, self-link rejection, and no membership copy.

## 6. Metrics

| Type | Metric | Definition | Target / threshold |
|---|---|---|---|
| Primary | Typed edge | `derived_from` A→B visible | pass |
| Guardrail | No member copy | B members independent | pass |
| Guardrail | Self-link | rejected | pass |
| Cost | Storage | one row per edge | 1 row |

## 8. Stopping rule

- **Success:** typed Context edge works without graph DB; record L2/L3.
- **Failure:** requires transitive traversal/graph query for the MVP; defer.
- **Do not** infer relations from title similarity.

## 10. Evidence

| Run ID | Commit | Log / result path | Status |
|---|---|---|---|
| pending | pending | `research/rd/experiments/RD-04-005-context-relations/result.md` | planned |

## 11. Decision

Pending: separate table vs generalized relation; implement minimal edge.

## 12. Outputs

| Output | Type | Location | Status |
|---|---|---|---|
| Context relation contract | design | `CONTEXT_CONTRACT.md` update | planned |
| Edge test | test | `TBD` | planned |

## 13. Paper contribution

- **Claim ID:** C2
- **Paper section:** 3.3 / 6.1
- **Contribution:** relation contract + edge evidence
- **Evidence level:** L2/L3 target
- **Figure/table target:** Fig 1 / Appendix A
- **Why it matters to the paper:** Context evolution needs traceable relations, not title matching.
- **If NON-PAPER:** n/a