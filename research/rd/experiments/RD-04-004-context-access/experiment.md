# RD-04-004 — Context access boundary

Status: `PLANNED`
Domain: `04 — Context Organization`
Phase: `P01`
Track: `design + deny tests`
Owner: `GSC R&D`
Created: `2026-12-07`
Last updated: `2026-12-07`
Branch: `experiment/RD-04-004-context-access`
Commit: `TBD`
Run command: `TBD`
Environment: `TBD`

## 1. Question

Does Context access inherit Cluster shares, require a separate Context grant, or remain owner-only
in the MVP?

## 2. Hypothesis

If Context Access is explicit (owner + optional Context-level grant), then a user who can read a
Cluster through a share cannot automatically read a Context built from that Cluster unless a
Context grant exists.

**Falsification:** Cluster share silently widens Context access, or Context access cannot be tested
without a full ACL.

## 3. Baseline

- `contexts.owner_id` exists; Context-level shares are not implemented.
- `shares.scope_type` currently registers `cluster` only.
- `CONTEXT_CONTRACT.md` lists Access as unimplemented; domain 09 owns the full permission matrix.

## 4. Intervention

1. Write the Access decision: inherit / separate / owner-only MVP.
2. Add deny-first cases: owner reads, non-owner denied, Cluster share does not leak Context.
3. Reuse `authz` seams; no enterprise ACL.

## 6. Metrics

| Type | Metric | Definition | Target / threshold |
|---|---|---|---|
| Primary | Owner read | owner sees Context | pass |
| Primary | Non-owner read | without grant | denied |
| Guardrail | Cluster share leak | Cluster share alone | no Context access |
| Guardrail | Revocation | revoke grant → immediate deny | pass |

## 8. Stopping rule

- **Success:** Access decision is explicit and deny cases pass; record L2/L3.
- **Failure:** requires enterprise ACL/RBAC to test one Context; defer to domain 09.
- **Do not** let “Global” mean universal access.

## 10. Evidence

| Run ID | Commit | Log / result path | Status |
|---|---|---|---|
| pending | pending | `research/rd/experiments/RD-04-004-context-access/result.md` | planned |

## 11. Decision

Pending: decide inherit vs separate; implement minimal owner-only or defer.

## 12. Outputs

| Output | Type | Location | Status |
|---|---|---|---|
| Access decision | design | `CONTEXT_CONTRACT.md` update | planned |
| Deny-first tests | test | `TBD` | planned |

## 13. Paper contribution

- **Claim ID:** C2
- **Paper section:** 3.3 / 6.4
- **Contribution:** access boundary + deny evidence
- **Evidence level:** L2/L3 target
- **Figure/table target:** Fig 1 / Appendix A
- **Why it matters to the paper:** Context sharing is only credible if access is explicit and
  revocable.
- **If NON-PAPER:** n/a