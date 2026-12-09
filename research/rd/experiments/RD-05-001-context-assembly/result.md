# RD-05-001 — Result

Status: `ANSWERED`
Run ID: `local-2026-12-10-RD-05-001-01`
Date: `2026-12-10`
Branch: `experiment/RD-05-001-context-assembly`
Commit: `fbdaf80` (pre-run commit: assembly module + tests + endpoint + MCP tool + READY card)
Command: `npm test -- server/agent/assembly.test.ts server/agent/assembly-route.test.ts`
Environment: `Node v24.13.0; Vitest 5.1.1; PGlite; rule-based, zero LLM`

## 1. Results

| Check | Expected | Observed | Status |
|---|---|---|---|
| F1 lookup: members delivered | > 0 | 5 concepts | PASS |
| F1: every member has reason + `reason_codes ≥ 1`, score ∈ [0,1] | all | all | PASS |
| F1: `boundary.missing` names missing provenance | present | `有成员缺少来源标注…` | PASS |
| F1: `boundary.missing` names zero-hit keywords | present | `任务关键词在结果中零命中…` | PASS |
| F1: `boundary.stale` lists outdated material | > 0 | present | PASS |
| F2 decide: Cluster CQ gap declared | present | `关联 Cluster 没有 CQ 答案` | PASS |
| F2: a `challenges` conflict surfaced | ≥ 1 | 1 | PASS |
| F3 compare: small budget truncates | `truncated === true` | true | PASS |
| F3: small budget delivers fewer | fewer than full | fewer | PASS |
| F3: small budget changes `ref` | different | different | PASS |
| Determinism: two runs → same `ref` + member order | identical | identical | PASS |
| Read-only: events / proposals unchanged | unchanged | unchanged | PASS |
| Route: HTTP assemble 200 + `format` | `gsc-context-pack` | ok | PASS |
| Route: visibility excludes another user's item | excluded | excluded | PASS |
| Route: invalid body → 400 | 400 | 400 | PASS |
| `excluded.length ≤ 10`; vocab codes | ≤ 10 | ≤ 10 | PASS |
| `budget.used ≤ max` | always | always | PASS |

5/5 tests passed (2 files); `npm run check` passes.

## 2. Observed

- A rule-based `assembleContext(db, request)` produces a `ContextPack` with members carrying
  `reason` + `reason_codes` + `ref` + `citation`, an `excluded` list with `why_not_code` from the
  closed vocabulary, `conflicts`, and a `boundary` with `missing` / `stale` / `not_covered`.
- The pack is **deterministic**: same request + `now` → identical `ref`, member order and excluded
  order. `ref` excludes `as_of`, so a re-run does not mint a new version.
- The pipeline is **read-only**: events and proposals counts are unchanged across a run.
- Delivery surface works: `POST /api/v1/context/assemble` returns the pack; in auth mode the handler
  passes `visibleItemIds()` so one user's private item cannot appear in another user's pack; an
  invalid body (empty task) returns **400**.
- MCP tool `gsc_assemble_context` is registered (structured output) and proxies to the endpoint.

## 3. Inference

- **L3**: the assembly contract and its invariants hold on real code with three fixtures, and the
  read-only/visibility guardrails hold at the HTTP seam. C12 holds: assembly is deterministic,
  explainable (every member reasoned, top rejects justified) and carries an explicit boundary.
- This is the **instrument** for C3, not the C3 result: it does not measure that assembled context
  improves task quality over naive retrieval — that needs the domain-11 three-condition comparison.

## 4. Threats to validity

- Intent classification and ranking are coarse rules; quality is not measured, only structure.
- Fixtures are synthetic; F3 forces truncation with a tiny budget.
- `tag_match` is off and `budget` is chars-only in this slice (per D-147).
- `visible_ids` default all-visible is safe only for the local single-user model; the endpoint
  computes visibility from `authz`, but the pure function performs no ACL itself.
- Candidate cap 200 / members cap 20; PGlite only.

## 5. Decision

Promote: the rule-based assembly pipeline is accepted as the C3 instrument. C12 recorded at L3.
Keep C3 `PLANNED` — the 3-condition comparison (no context / naive retrieval / assembled) belongs to
domain 11. Update `CONTEXT_ASSEMBLY_DESIGN.md` to `ACCEPTED` (D-147).

## 6. Artifacts

- Pipeline: `server/agent/assembly.ts`
- Contract tests: `server/agent/assembly.test.ts`
- Route test: `server/agent/assembly-route.test.ts`
- Endpoint: `server/router.ts` (`POST /api/v1/context/assemble`)
- MCP tool: `server/mcp/tools.ts`, `server/mcp/index.ts` (`gsc_assemble_context`)
- Design: `CONTEXT_ASSEMBLY_DESIGN.md` (ACCEPTED, D-147)
- Claim: `research/rd/paper/CLAIM_LEDGER.md` (C12)

## 7. Paper contribution

- **Claim ID:** C12 — a rule-based assembler produces a deterministic, explainable,
  boundary-carrying Context Pack.
- **Paper section:** 3.4 / 5.2 / 6.2
- **What the paper can claim:** task-aware assembly can be read-only, deterministic and explainable
  (per-member reason, top-reject why_not, explicit boundary) with fixed rules and no LLM.
- **What it cannot claim:** that assembled context improves task quality over naive retrieval —
  that is C3 and needs the domain-11 comparison.
- **Figure/table target:** Fig 2 / Table 1 (instrument)
- **Evidence level:** L3
