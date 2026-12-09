# RD-04-005 — Result

Status: `ANSWERED`
Run ID: `local-2026-12-10-RD-04-005-01`
Date: `2026-12-10`
Branch: `experiment/RD-04-005-context-relations`
Commit: `f531af3` (pre-run commit: migration + schema + repo + test + READY card)
Command: `npm test -- server/persistence/context-relations.test.ts`
Environment: `Node v24.13.0; Vitest 5.1.1; PGlite (Postgres 16)`

## 1. Results

| Check | Expected | Observed | Status |
|---|---|---|---|
| `derived_from A→B` created | `ok: true` | `derived_from` | PASS |
| B lists incoming edge | kind `derived_from`, from A | present | PASS |
| A lists outgoing edge | to B | present | PASS |
| No member copy | B `[]`, A `[item]` | `[]` / `[item]` | PASS |
| Self-link rejected | reason `self_link` | `self_link` | PASS |
| Duplicate edge rejected | reason `duplicate` | `duplicate` | PASS |
| Unknown kind rejected | reason `unknown_kind` | `unknown_kind` | PASS |
| Missing Context rejected | reason `not_found` | `not_found` | PASS |
| Second kind on same pair allowed | `ok: true` | `supersede B→A` ok | PASS |
| Test duration | < 5s | 1.13s | PASS |

1/1 test passed.

## 2. Observed

- Context relations are a dedicated table `context_relations` with typed rows
  `(kind, from_context_id, to_context_id, note)`, a unique index on `(kind, from, to)`, and FKs to
  `contexts`.
- `boundary`/`access` work is untouched: a `derived_from A→B` edge leaves A's and B's members
  exactly as they were (B empty, A with its one member). The edge carries no members.
- Rejected with explicit reasons: unknown kind, self-link (`A→A`), duplicate `(kind, from, to)`, and
  a missing endpoint (`not_found`).
- Two different kinds between the same pair are allowed (typed edges: `derived_from A→B` and
  `supersede B→A` coexist).

## 3. Inference

- **L3**: Context-to-Context relations work as explicit typed edges with no graph database, no
  transitive traversal, and no member duplication. A derived/superseded Context remains independently
  addressable.
- Edges are declarations only — `supersede` does not hide or archive the other Context, and there is
  no cycle detection or traversal. Those are lifecycle/evolution concerns (domain 10).

## 4. Threats to validity

- No lifecycle effect: a `supersede` edge does not change visibility or status of the superseded
  Context.
- No cycle detection; the unique index only prevents exact duplicate edges.
- Relations are not exposed over the API/UI; only the repo seam is tested.
- PGlite only; no traversal performance measured (none implemented).

## 5. Decision

Promote: Context relations are **typed edges in a dedicated table** (MVP), no graph DB. Mark
`CONTEXT_CONTRACT.md` Relations implemented (invariant C9); leave lifecycle/evolution linkage to
domain 10.

## 6. Artifacts

- Migration: `server/persistence/migrations/0040_context_relations.sql`
- Schema: `server/persistence/schema.ts` (`contextRelations`)
- Repo: `server/repo/contextRelations.ts` (`relateContexts`, `listContextRelations`)
- Test: `server/persistence/context-relations.test.ts`
- Contract: `CONTEXT_CONTRACT.md`
- Claim: `research/rd/paper/CLAIM_LEDGER.md` (C2)

## 7. Paper contribution

- **Claim ID:** C2
- **Paper section:** 3.3 / 6.1
- **What the paper can claim:** Contexts can be related by explicit typed edges (reference /
  derived_from / supersede / related) that keep both Contexts addressable and copy no members —
  without a graph engine.
- **What it cannot claim:** that relations drive lifecycle (supersede hiding), traversal, or conflict
  resolution — those are not implemented.
- **Figure/table target:** Fig 1 / Appendix A
- **Evidence level:** L3
