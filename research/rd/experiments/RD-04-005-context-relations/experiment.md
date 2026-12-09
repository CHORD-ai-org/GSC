# RD-04-005 — Context relations

Status: `ANSWERED`
Domain: `04 — Context Organization`
Phase: `P01`
Track: `design + typed edges`
Owner: `GSC R&D`
Created: `2026-12-07`
Last updated: `2026-12-10`
Branch: `experiment/RD-04-005-context-relations`
Commit: `f531af3` (pre-run commit; result recorded in `result.md`)
Run command: `npm test -- server/persistence/context-relations.test.ts`
Environment: `Node v24.13.0; Vitest 5.1.1; PGlite (Postgres 16)`

## 1. Question

How should Contexts relate to other Contexts (reference / derived / supersede / related) without
introducing a graph database?

## 2. Hypothesis

If Context relations are typed rows `(kind, from_context_id, to_context_id, note)` in a dedicated
table, then a Context can be derived from or superseded by another while both remain addressable
and **membership is not copied**; self-links and duplicate edges are rejected.

**Falsification:** relations require duplicating members, a graph engine, or transitive inference in
the MVP.

## 3. Baseline

- `relations` points item→item; it has no Context endpoints.
- Contexts have membership only; no Context-to-Context relation.
- `CONTEXT_CONTRACT.md` lists Relations as unimplemented.

## 4. Intervention

1. Add migration `0040_context_relations.sql` with a dedicated `context_relations` table
   (`id`, `kind`, `from_context_id`→`contexts`, `to_context_id`→`contexts`, `note`, `created_at`,
   `created_by`) and a unique index on `(kind, from_context_id, to_context_id)`.
2. `server/repo/contextRelations.ts`:
   - `CONTEXT_RELATION_KINDS = reference | derived_from | supersede | related`;
   - `relateContexts(db, { kind, from, to, note, by })` rejecting unknown kind, self-link, missing
     Context, and duplicate edge;
   - `listContextRelations(db, contextId)` returning outgoing + incoming typed edges.
3. One test: `derived_from A→B` visible; B members independent of A (no copy); self-link rejected;
   duplicate rejected; relating does not change membership.

No graph DB, no transitive traversal, no inference from titles.

## 5. Fixtures and data

| Fixture | Source | Size | License / consent | Version / hash |
|---|---|---|---|---|
| in-test 2 Contexts + 1 item | synthetic | 2 Contexts / 1 item | synthetic, no PII | test commit |

## 6. Metrics

| Type | Metric | Definition | Target / threshold |
|---|---|---|---|
| Primary | Typed edge | `derived_from` A→B readable from B | pass |
| Guardrail | No member copy | B members independent of A | pass |
| Guardrail | Self-link | rejected | pass |
| Guardrail | Duplicate edge | rejected | pass |
| Cost | Storage | one row per edge | 1 row |

## 7. Procedure

1. Add migration + schema + repo + test.
2. Commit; run `npm test -- server/persistence/context-relations.test.ts`.
3. Record in `result.md`; do not weaken assertions after seeing the result.

## 8. Stopping rule

- **Success:** typed Context edge works without a graph DB; record `ANSWERED`, L3.
- **Failure:** requires transitive traversal / a graph query for the MVP; defer and document.
- **Do not** infer relations from title similarity or copy members.

## 9. Risks / threats to validity

- Edges are declarations; no traversal, no cycle detection, no lifecycle enforcement (supersede does
  not hide the superseded Context).
- Membership independence is asserted; the edge itself carries no members.
- PGlite only; no API/UI wiring.

## 10. Evidence

| Run ID | Commit | Log / result path | Status |
|---|---|---|---|
| `local-2026-12-10-RD-04-005-01` | `f531af3` | `research/rd/experiments/RD-04-005-context-relations/result.md` | measured |

Observed:

- `derived_from A→B` created; B lists it as incoming, A as outgoing.
- Members independent (B `[]`, A `[item]`); self-link / duplicate / unknown-kind / missing-endpoint
  all rejected with explicit reasons; a second kind on the same pair is allowed. 1/1 pass.

Inference:

- Typed Context edges work without a graph DB and without copying members (invariant C9) at **L3**.
- Edges are declarations only: no lifecycle effect, no traversal (domain 10).

## 11. Decision

Promote: Context relations = typed edges in a dedicated table (MVP, no graph DB).
`CONTEXT_CONTRACT.md` Relations row marked implemented; lifecycle linkage left to domain 10.

## 12. Outputs

| Output | Type | Location | Status |
|---|---|---|---|
| Context relation contract | design | `CONTEXT_CONTRACT.md` update | done |
| Relation schema + repo | code | `server/persistence/migrations/0040_context_relations.sql`, `server/repo/contextRelations.ts` | done |
| Edge test | test | `server/persistence/context-relations.test.ts` | done |
| Relation result | result | `research/rd/experiments/RD-04-005-context-relations/result.md` | done |

## 13. Paper contribution

- **Claim ID:** C2
- **Paper section:** 3.3 / 6.1
- **Contribution:** relation contract + edge evidence
- **Evidence level:** L3 target
- **Figure/table target:** Fig 1 / Appendix A
- **Why it matters to the paper:** Context evolution needs traceable relations, not title matching.
- **If NON-PAPER:** n/a

## 14. Seven-element task card

1. **Purpose:** relate Contexts (reference/derived/supersede/related) with traceable typed edges.
2. **Scope:** one `context_relations` table + relate/list repo + one edge test.
3. **Interacts with:** `server/persistence/schema.ts`, `server/repo/contextRelations.ts`, migration `0040`.
4. **Does not own:** graph traversal, cycle detection, lifecycle, change semantics (domain 10), UI.
5. **User flow:** relate A→B (`derived_from`) → B lists the incoming edge; members stay independent.
6. **Minimum implementation:** one table + one repo + 1 test.
7. **Test method:** `npm test -- server/persistence/context-relations.test.ts`; expected all pass.

## 15. Links

- Domain map: `docs/rd-map/02-context-engineering.md` §04
- Contract: `CONTEXT_CONTRACT.md` (Relations row)
- Prev: `RD-04-004`
- Claim: `research/rd/paper/CLAIM_LEDGER.md` (C2)
