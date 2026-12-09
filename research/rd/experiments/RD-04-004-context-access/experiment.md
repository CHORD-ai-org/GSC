# RD-04-004 — Context access boundary

Status: `ANSWERED`
Domain: `04 — Context Organization`
Phase: `P01`
Track: `design + deny tests`
Owner: `GSC R&D`
Created: `2026-12-07`
Last updated: `2026-12-10`
Branch: `experiment/RD-04-004-context-access`
Commit: `5539297` (pre-run commit; result recorded in `result.md`)
Run command: `npm test -- server/persistence/context-access.test.ts`
Environment: `Node v24.13.0; Vitest 5.1.1; PGlite (Postgres 16)`

## 1. Question

Does Context access inherit Cluster shares, require a separate Context grant, or remain owner-only
in the MVP?

## 2. Hypothesis

If Context Access is **separate and explicit** (owner, or an explicit `shares(scope_type='context')`
grant), then a user who can read a Cluster through a share **cannot** automatically read a Context
whose members come from that Cluster, unless a Context grant exists; and revoking the grant denies
access immediately.

**Falsification:** a Cluster share silently widens Context access, or a Context grant cannot be
tested without a full enterprise ACL.

## 3. Baseline

- `contexts.owner_id` exists; Context-level shares are not implemented.
- `shares.scope_type` registers `cluster` only (`server/scopes.ts`); `contextHidden` is owner-only.
- `CONTEXT_CONTRACT.md` lists Access as unimplemented; domain 09 owns the full permission matrix.

## 4. Intervention

1. Register `context` as a shareable scope category in `server/scopes.ts`
   (`shareable: true`, `roles: view/edit/manage`, `carriesItems: false`).
2. Add generic `grantScopeShare` / `revokeScopeShare` in `server/repo/users.ts` (reuse the `shares`
   table; no new storage).
3. Add `Authz.canViewContext(contextId)` = unrestricted OR owner OR
   `shareFor(scopeType='context')`. Use it in the router's `contextHidden` (owner-only → owner or
   explicit grant). Extend `visibleContextIds()` to include granted Contexts.
4. Deny-first test: owner reads; non-owner denied; **Cluster share alone does not grant Context**;
   Context grant allows; revoke denies immediately.

Cluster CLUSTER shares still behave as before; only Context access gains a channel.

## 5. Fixtures and data

| Fixture | Source | Size | License / consent | Version / hash |
|---|---|---|---|---|
| in-test user + Cluster + Context + token | synthetic | 2 users / 1 Cluster / 1 Context | synthetic, no PII | test commit |

## 6. Metrics

| Type | Metric | Definition | Target / threshold |
|---|---|---|---|
| Primary | Owner read | owner sees Context | `canViewContext === true` |
| Primary | Non-owner read | without grant | `false` |
| Guardrail | Cluster share leak | Cluster share alone | Context access stays `false` |
| Guardrail | Revocation | revoke Context grant → immediate deny | `false` |
| Cost | New storage | reuse `shares` | 0 new tables |

## 7. Procedure

1. Extend scopes/authz/users + router; add deny-first test.
2. Commit; run `npm test -- server/persistence/context-access.test.ts`.
3. Record in `result.md`; do not weaken deny assertions after seeing the result.

## 8. Stopping rule

- **Success:** Access decision explicit, deny cases pass; record `ANSWERED`, L3.
- **Failure:** requires an enterprise ACL/RBAC to test one Context; defer to domain 09.
- **Do not** let "Global" mean universal access; do not make Cluster share imply Context share.

## 9. Risks / threats to validity

- Context grants reuse the general `shares` table but are **not audited** (`cluster_share_events`
  is Cluster-scoped); a Context-grant audit trail is a separate gap (domain 09/10).
- Only `canViewContext` (read) is decided here; write/role semantics for Contexts are out of scope.
- PGlite only; no route-level end-to-end HTTP test (the seam is `createAuthz`).

## 10. Evidence

| Run ID | Commit | Log / result path | Status |
|---|---|---|---|
| `local-2026-12-10-RD-04-004-01` | `5539297` | `research/rd/experiments/RD-04-004-context-access/result.md` | measured |

Observed:

- Owner read `true`; non-owner `false`.
- Cluster share grants the item (`canViewItem true`) but not the Context (`canViewContext false`).
- Explicit Context grant → `true` and appears in `visibleContextIds()`; revoke → `false` immediately.
- 1/1 pass.

Inference:

- Context Access is a separate, explicit, revocable grant (invariant C8) at **L3**; Cluster share
  does not leak. Read-only; Context write roles and grant audit remain domain 09/10.

## 11. Decision

Promote: Context Access = separate explicit grant (`context` scope). `CONTEXT_CONTRACT.md` C8 marked
implemented; full permission matrix and Context-grant audit stay in domain 09/10.

## 12. Outputs

| Output | Type | Location | Status |
|---|---|---|---|
| Access decision | design | `CONTEXT_CONTRACT.md` update | done |
| Access seam | code | `server/scopes.ts`, `server/repo/users.ts`, `server/authz.ts`, `server/router.ts` | done |
| Deny-first test | test | `server/persistence/context-access.test.ts` | done |
| Access result | result | `research/rd/experiments/RD-04-004-context-access/result.md` | done |

## 13. Paper contribution

- **Claim ID:** C2
- **Paper section:** 3.3 / 6.4
- **Contribution:** access boundary + deny evidence
- **Evidence level:** L3 target
- **Figure/table target:** Fig 1 / Appendix A
- **Why it matters to the paper:** Context sharing is only credible if access is explicit and
  revocable, and if a coarser share (Cluster) does not silently widen it.
- **If NON-PAPER:** n/a

## 14. Seven-element task card

1. **Purpose:** decide whether Context access is inherited, separate, or owner-only; make it explicit.
2. **Scope:** `context` scope category + `canViewContext` + grant/revoke + one deny-first test.
3. **Interacts with:** `server/scopes.ts`, `server/repo/users.ts`, `server/authz.ts`, `server/router.ts`.
4. **Does not own:** the full permission matrix, write roles on Contexts, Cluster-share behaviour,
   audit of Context grants (domain 09), UI.
5. **User flow:** create Context → non-owner cannot read it even via Cluster share → grant Context →
   readable → revoke → denied.
6. **Minimum implementation:** one scope registration + one predicate + grant/revoke + 1 test.
7. **Test method:** `npm test -- server/persistence/context-access.test.ts`; expected all pass.

## 15. Links

- Domain map: `docs/rd-map/02-context-engineering.md` §04
- Contract: `CONTEXT_CONTRACT.md` (invariant C8)
- Prev: `RD-04-002` · Next: `RD-04-005`
- Claim: `research/rd/paper/CLAIM_LEDGER.md` (C2)
