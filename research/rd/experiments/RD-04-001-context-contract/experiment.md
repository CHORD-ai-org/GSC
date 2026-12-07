# RD-04-001 — Context Contract and multi-consumer membership

Status: `ANSWERED`
Domain: `04 — Context Organization`
Phase: `P01`
Track: `design + engineering test`
Owner: `GSC R&D`
Created: `2026-12-07`
Last updated: `2026-12-07`
Branch: `experiment/RD-04-001-context-contract`
Commit: `1b21cf0`
Run command: `npm test -- server/persistence/context-contract.test.ts`
Environment: `Node v24.13.0; Vitest 5.1.1; PGlite`

## 1. Question

Can one explicit Context serve two task consumers, and can a second Context reference the same
object, without copying items or losing membership when purpose changes?

## 2. Hypothesis

If Context membership is explicit and stored only in `context_members`, then:

- adding two items yields one ordered member list, visible identically to two consumers;
- duplicate membership is rejected;
- updating `purpose` changes the task-facing label but not members;
- a second Context can reference the same object while `items` / `item_content` remain one row each;
- removing from the first Context leaves the second Context intact;
- `owner_id` is preserved and queryable.

**Falsification:** duplicated item/content rows, a changed member list after purpose update,
duplicate membership accepted, or removal affecting another Context.

## 3. Baseline

- `contexts` / `context_members` exist; `addContextMember` rejects duplicates; `roundtrip.test.ts`
  covers a single Context.
- No test combines two consumers, purpose update, and two Context references in one scenario.
- `CONTEXT_CONTRACT.md` defines the 9 fields; only 5 are currently implemented.

## 4. Intervention

1. Add `CONTEXT_CONTRACT.md` (`PROPOSED`) with the 9 fields, invariants C1–C8, current evidence and
   gaps (Boundary/Freshness/Access/Relations).
2. Add `server/persistence/context-contract.test.ts` with two consumers, purpose update, second
   Context, and removal.
3. No production code change unless the test exposes a real gap.

## 5. Fixtures and data

| Fixture | Source | Size | License / consent | Version / hash |
|---|---|---|---|---|
| Synthetic raw + concept + two contexts | test code | 2 items / 2 contexts | synthetic, no PII | test commit |

## 6. Metrics

| Type | Metric | Definition | Target / threshold |
|---|---|---|---|
| Primary | Two-consumer membership | both `member_ids` identical | pass |
| Primary | Purpose update | members unchanged | pass |
| Guardrail | Multi-Context no copy | 1 item / 1 content / 2 membership | pass |
| Guardrail | Duplicate membership | rejected `duplicate` | pass |
| Guardrail | Remove isolation | other Context intact | pass |
| Cost | Test runtime | Vitest file runtime | < 10s local |

## 7. Procedure

1. Commit contract + test + READY card.
2. Run `npm test -- server/persistence/context-contract.test.ts`.
3. If it fails, determine whether it is test setup or a real Context gap.
4. Repair the smallest cause; re-run.
5. Record result and gaps.

## 8. Stopping rule

- **Success:** all contract assertions pass; record `ANSWERED`, L3.
- **Failure:** if members are copied, purpose update changes membership, or removal leaks across
  Contexts, record a real Context bug and repair only that cause.
- **Do not** add Boundary/Freshness/Access fields just to make the test pass; they are separate.

## 9. Risks / threats to validity

- PGlite only; PostgreSQL not covered.
- Two consumers are simulated by two reads, not real different tasks.
- Boundary/Freshness/Access/Relations are not implemented; the test does not claim them.
- Context-level shares/ACL and member events are not tested.
- Synthetic content only.

## 10. Evidence

| Run ID | Commit | Log / result path | Status |
|---|---|---|---|
| `local-2026-12-07-RD-04-001-01` | `1b21cf0` | `research/rd/experiments/RD-04-001-context-contract/result.md` | `ANSWERED` |

Observed:

- owner `usr_owner`; duplicate membership rejected; two consumers saw identical members.
- purpose update kept members; second Context referenced same concept with 1 item / 1 content;
  removal from first Context left second intact.
- 1 test passed; 1.09s.

Inference:

- Implemented five fields support explicit multi-consumer membership in PGlite; full 9-field
  contract (Boundary/Freshness/Access/Relations) remains open. C2 stays L3.

## 11. Decision

Promote the contract + membership test; keep C2 `IN_PROGRESS` at L3. Next: Boundary/Freshness/
Access/Relations, or domain 05 assembly.

## 12. Outputs

| Output | Type | Location | Status |
|---|---|---|---|
| Context Contract | design | `CONTEXT_CONTRACT.md` | `PROPOSED` |
| Multi-consumer membership test | test | `server/persistence/context-contract.test.ts` | final |
| Result summary | result | `research/rd/experiments/RD-04-001-context-contract/result.md` | final |

## 13. Paper contribution

- **Claim ID:** C2
- **Paper section:** 3.3 / 6.1
- **Contribution:** Context contract + membership evidence
- **Evidence level:** L3
- **Figure/table target:** Fig 1 / Appendix A
- **Why it matters to the paper:** Context is only a real abstraction if one explicit membership can
  serve multiple tasks without copying content.
- **If NON-PAPER:** n/a

## 14. Seven-element task card

1. **Purpose:** make Context membership explicit and task-consumer independent.
2. **Scope:** 9-field contract, two consumers, purpose update, second Context, removal isolation.
3. **Interacts with:** `server/persistence/schema.ts`, `server/repo/contexts.ts`,
   `server/persistence/context-contract.test.ts`, `CONTEXT_CONTRACT.md`.
4. **Does not own:** Boundary/Freshness/Access/Relations implementation, Context shares, lifecycle,
   member events, task modeling.
5. **User flow:** create Context → add raw + concept → two task consumers read same members →
   change purpose → second Context references concept → remove from first → second remains.
6. **Minimum implementation:** one contract + one test; production code unchanged.
7. **Test method:** command above; expected 1 test pass.

## 15. Links

- Domain map: `docs/rd-map/02-context-engineering.md` §04
- Previous: `RD-03-001`
- Contract: `CONTEXT_CONTRACT.md`
- Claim: `research/rd/paper/CLAIM_LEDGER.md` (C2)