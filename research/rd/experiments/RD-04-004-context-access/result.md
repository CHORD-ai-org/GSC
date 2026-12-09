# RD-04-004 — Result

Status: `ANSWERED`
Run ID: `local-2026-12-10-RD-04-004-01`
Date: `2026-12-10`
Branch: `experiment/RD-04-004-context-access`
Commit: `5539297` (pre-run commit: scope registration + authz + grant/revoke + test + READY card)
Command: `npm test -- server/persistence/context-access.test.ts`
Environment: `Node v24.13.0; Vitest 5.1.1; PGlite (Postgres 16); GSC_AUTH_REQUIRED=1`

## 1. Results

| Check | Expected | Observed | Status |
|---|---|---|---|
| Owner read | `canViewContext === true` | `true` | PASS |
| Non-owner read (no grant) | denied | `false` | PASS |
| Cluster share grants the item | `canViewItem === true` | `true` | PASS |
| Cluster share does NOT grant the Context | `canViewContext === false` | `false` | PASS |
| Explicit Context grant | `canViewContext === true` | `true` | PASS |
| Granted Context in `visibleContextIds()` | contains id | contains id | PASS |
| Revocation | immediate deny | `false` | PASS |
| Second revoke | no-op | `false` | PASS |
| Test duration | < 5s | 1.15s | PASS |

1/1 test passed.

## 2. Observed

- Context access is **separate and explicit**: owner, or a row in `shares(scope_type='context')`.
  `Authz.canViewContext` = unrestricted OR owner OR `shareFor('context')`.
- A Cluster share to the same user who can read the Context's member item grants the **item** but
  **not** the Context — `canViewContext` stayed `false` while `canViewItem` was `true`.
- Granting `context` `view` flips `canViewContext` to `true` and the Context appears in
  `visibleContextIds()`; revoking flips it back to `false` immediately, and a second revoke is a
  no-op.
- No new storage: `context` reuses the existing `shares` table; only a scope registration was added.

## 3. Inference

- **L3**: the Access decision is explicit (separate grant, not inherited) and enforced by a
  deny-first test through the real `createAuthz` seam. Invariant C8 holds: a coarser share (Cluster)
  does not silently widen Context access, and revocation is immediate.
- Read access only: Context write roles and a Context-grant audit trail are not decided here
  (domain 09/10).

## 4. Threats to validity

- Context grants are not audited (`cluster_share_events` is Cluster-scoped); a Context-grant audit
  trail is a separate gap.
- Tested at the `createAuthz` seam, not end-to-end over HTTP routes.
- Only `view`/read is exercised; `edit`/`manage` on a Context have no write path yet.
- PGlite only; single-owner model per Context.

## 5. Decision

Promote: Context Access = **separate explicit grant** (`context` scope), not inherited from Cluster.
Mark `CONTEXT_CONTRACT.md` C8 implemented; keep the full permission matrix and Context-grant audit
in domain 09/10.

## 6. Artifacts

- Scope registry: `server/scopes.ts` (`ScopeType: 'cluster' | 'context'`)
- Grant/revoke: `server/repo/users.ts` (`grantScopeShare`, `revokeScopeShare`)
- Decision point: `server/authz.ts` (`canViewContext`, `visibleContextIds`)
- Route guard: `server/router.ts` (`contextHidden`)
- Test: `server/persistence/context-access.test.ts`
- Contract: `CONTEXT_CONTRACT.md`
- Claim: `research/rd/paper/CLAIM_LEDGER.md` (C2)

## 7. Paper contribution

- **Claim ID:** C2
- **Paper section:** 3.3 / 6.4
- **What the paper can claim:** Context access can be an explicit, revocable grant that a coarser
  Cluster share does not silently widen — without a new permissions store.
- **What it cannot claim:** that Context write roles, full RBAC, or grant auditing are solved.
- **Figure/table target:** Fig 1 / Appendix A
- **Evidence level:** L3
