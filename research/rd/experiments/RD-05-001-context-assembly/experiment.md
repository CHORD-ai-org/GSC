# RD-05-001 — Context Pack v0 (rule-based assembly)

Status: `ANSWERED`
Domain: `05 — Context Construction & Assembly`
Phase: `P02`
Track: `research experiment + contract`
Owner: `GSC R&D`
Created: `2026-12-10`
Last updated: `2026-12-10`
Branch: `experiment/RD-05-001-context-assembly`
Commit: `fbdaf80` (pre-run commit; result recorded in `result.md`)
Run command: `npm test -- server/agent/assembly.test.ts server/agent/assembly-route.test.ts`
Environment: `Node v24.13.0; Vitest 5.1.1; PGlite; rule-based, zero LLM`

## 1. Question

Can a **rule-based, read-only** assembly pipeline turn a task into an explainable `ContextPack` —
every member with a `reason`, high-relevance rejects with a `why_not`, and an explicit `boundary` —
deterministically and without writing anything?

## 2. Hypothesis

If assembly is implemented as a pure function over existing repos (search + explicit members +
one-hop relations), then, for a fixed database snapshot / request / `now`:

1. the same task yields the same `ref`, member order and excluded order (deterministic);
2. every delivered member has ≥1 `reason_code` and a non-empty `reason`;
3. undeclared coverage is visible: `boundary.missing` states missing provenance / zero-hit
   keywords / a Cluster CQ gap, and `boundary.stale` lists outdated material;
4. the run writes nothing (events / proposals unchanged).

**Falsification:** the pack is non-deterministic, a member has no reason, `boundary` can be silently
empty, or assembly writes to the database.

## 3. Baseline

- No task-aware assembly exists (`CONTEXT_ASSEMBLY_DESIGN.md` §2 gap table).
- Today a consumer gets a static Cluster/Context projection or raw substring hits — no per-member
  reason, no `why_not`, no declared boundary.
- Retrieval baseline: `RD-06-001/002` (substring 0.30 → FTS 0.45) is the candidate source, unchanged.

## 4. Intervention

1. `server/agent/assembly.ts` — pure `assembleContext(db, request): Promise<ContextPack>` implementing
   the seven stages (intent → candidates → filter → rank → compress → package → deliver), per
   `CONTEXT_ASSEMBLY_DESIGN.md` (D-147): budget chars/8000; `outdated` kept + marked; `conflicts`
   separate; `tag_match` off; `visible_ids` default all-visible.
2. `server/agent/assembly.test.ts` — three fixtures (F1 lookup, F2 decide, F3 compare) + determinism
   and read-only assertions (design §6.2).
3. Delivery surface (D-147): `POST /api/v1/context/assemble` (read-only) + MCP tool
   `gsc_assemble_context`; `server/agent/assembly-route.test.ts` proves the endpoint, visibility
   respect (no cross-user leak), and 400 on invalid body.
4. No new tables, no LLM, no ACL inside the assembler.

## 5. Fixtures and data

| Fixture | Source | Size | License / consent | Version / hash |
|---|---|---|---|---|
| F1/F2/F3 in-test fixtures | synthetic | ~10 items / 1 cluster / 2 contexts | synthetic, no PII | test commit |

## 6. Metrics

| Type | Metric | Definition | Target / threshold |
|---|---|---|---|
| Primary | reason completeness | every member `reason_codes ≥ 1`, `reason` non-empty | 100% |
| Primary | determinism | two runs, same request/`now` → same `ref` + order | identical |
| Primary | boundary presence | `missing`/`stale`/`not_covered` always present; F1 missing non-empty | pass |
| Guardrail | read-only | events / proposals unchanged across a run | unchanged |
| Guardrail | no access leak | endpoint visibility filter excludes other users' items | pass |
| Cost | budget honesty | `budget.used ≤ max`; `truncated` reflects truncation | pass |

## 7. Procedure

1. Commit assembly module + tests + endpoint + MCP tool + card.
2. Run the two test files; run `npm run check`.
3. Record observed results in `result.md`; do not weaken assertions after seeing the result.

## 8. Stopping rule

- **Success:** F1/F2/F3 + determinism/read-only + route tests pass; record `ANSWERED`, L3.
- **Failure:** non-determinism, a member without reason, a silently empty boundary, an access leak,
  or any write; repair and re-run.
- **Do not** add the 3-condition comparison (domain 11) or an LLM judge in this experiment.

## 9. Risks / threats to validity

- Rule intent/rank is coarse; metrics are structural, not task-quality.
- Fixtures are synthetic; F3 uses a tiny budget to force truncation.
- `visible_ids` default all-visible is only safe for the local single-user model; the endpoint
  computes visibility from `authz` but the function itself does no ACL.
- In-memory PGlite only; candidate cap 200, members cap 20.

## 10. Evidence

| Run ID | Commit | Log / result path | Status |
|---|---|---|---|
| `local-2026-12-10-RD-05-001-01` | `fbdaf80` | `research/rd/experiments/RD-05-001-context-assembly/result.md` | measured |

Observed:

- F1/F2/F3 + determinism/read-only + route tests pass (5/5). Every member has a reason; missing
  provenance, zero-hit keywords, a Cluster CQ gap and stale material are all declared; determinism
  and read-only hold; the endpoint respects visibility and 400s an invalid body.

Inference:

- Assembly is deterministic, explainable and boundary-carrying at **L3** (C12); it is the C3
  instrument, not the C3 quality result.

## 11. Decision

Promote: accept the rule-based assembly pipeline as the C3 instrument; record C12 at L3; keep C3
`PLANNED` for the domain-11 comparison. `CONTEXT_ASSEMBLY_DESIGN.md` → `ACCEPTED` (D-147).

## 12. Outputs

| Output | Type | Location | Status |
|---|---|---|---|
| Assembly pipeline | code | `server/agent/assembly.ts` | done |
| Contract tests | test | `server/agent/assembly.test.ts` | done |
| Delivery surface | code | `server/router.ts` (`POST /api/context/assemble`), `server/mcp/tools.ts`, `server/mcp/index.ts` | done |
| Route test | test | `server/agent/assembly-route.test.ts` | done |
| Result | result | `research/rd/experiments/RD-05-001-context-assembly/result.md` | done |

## 13. Paper contribution

- **Claim ID:** C12（新增）— a rule-based assembler produces a deterministic, explainable,
  boundary-carrying Context Pack.
- **Paper section:** 3.4 / 5.2 / 6.2
- **Contribution:** assembly contract + instrument for C3
- **Evidence level:** L3 target
- **Figure/table target:** Fig 2 / Table 1 (instrument)
- **Why it matters to the paper:** C3 (assembled > naive retrieval) has no subject without an
  assembly pipeline; C12 proves the pipeline is explainable and deterministic before any quality
  claim.
- **If NON-PAPER:** n/a

## 14. Seven-element task card

1. **Purpose:** build the task-aware assembly pipeline that C3 will evaluate.
2. **Scope:** rule-based read-only `assembleContext` + tests + one read-only endpoint + one MCP tool.
3. **Interacts with:** `server/repo/{search,items,relations,clusters,contexts}.ts`,
   `server/router.ts`, `server/mcp/{tools,index}.ts`.
4. **Does not own:** permissions/ACL, retrieval algorithms, membership governance, the evaluation
   harness (domain 11), persistence, LLM/agents.
5. **User flow:** call `gsc_assemble_context`/endpoint with a task → get a Context Pack with members
   (`reason`), excluded (`why_not`), conflicts and boundary.
6. **Minimum implementation:** one pure function + three fixtures + one read-only surface.
7. **Test method:** `npm test -- server/agent/assembly.test.ts server/agent/assembly-route.test.ts`;
   expected all pass.

## 15. Links

- Design: `CONTEXT_ASSEMBLY_DESIGN.md` (ACCEPTED, D-147)
- Domain map: `docs/rd-map/02-context-engineering.md` §05
- Depends on: `RD-04-001..005` (Context), `RD-06-001/002` (retrieval candidates)
- Claim: `research/rd/paper/CLAIM_LEDGER.md` (C12；C3 的仪器)
