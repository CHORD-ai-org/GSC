# RD-04-001 — Result

Status: `ANSWERED`
Run ID: `local-2026-12-07-RD-04-001-01`
Date: `2026-12-07`
Branch: `experiment/RD-04-001-context-contract`
Commit: `1b21cf0`
Command: `npm test -- server/persistence/context-contract.test.ts`
Environment: `Node v24.13.0; Vitest 5.1.1; PGlite`

## 1. Results

| Check | Expected | Observed | Status |
|---|---|---|---|
| Owner preserved | `usr_owner` | `usr_owner` | PASS |
| First membership add | ok | ok | PASS |
| Duplicate membership | rejected `duplicate` | rejected | PASS |
| Two consumers see same members | identical | identical | PASS |
| Purpose update keeps members | unchanged | unchanged | PASS |
| Second Context references same object | 1 item / 1 content / 2 links | observed | PASS |
| Remove from first Context | first loses, second keeps | observed | PASS |
| Test duration | < 10s | 1.09s | PASS |

## 2. Observed

- One Context with explicit members (`raw.document` + `object.concept`) was read by two consumers
  with identical member lists.
- Updating `purpose` from `写方案` to `做决策` changed only the task-facing label; members and
  item/content rows stayed the same.
- A second Context referenced the same concept; `items` and `item_content` still had one row each.
- Removing the concept from the first Context left the second Context unchanged.
- `owner_id` is preserved and queryable.

## 3. Inference

- The implemented five fields (Subject / Scope / Purpose / Owner / Members) support explicit
  multi-consumer membership without copying content in PGlite.
- C2 remains `IN_PROGRESS` / L3: Boundary / Freshness / Access / Relations are still unimplemented,
  so the full 9-field Context Contract is not proven.

## 4. Threats to validity

- The two consumers are simulated by two reads, not real different tasks.
- PGlite only; PostgreSQL not covered.
- Boundary / Freshness / Access / Relations, Context shares, lifecycle, and member events are not
  tested.
- Synthetic items only.

## 5. Decision

Promote the contract and membership test; keep C2 `IN_PROGRESS` at L3. Next: implement or design
Boundary / Freshness / Access / Relations, or move to domain 05 assembly.

## 6. Artifacts

- Contract: `CONTEXT_CONTRACT.md`
- Test: `server/persistence/context-contract.test.ts`
- Experiment: `research/rd/experiments/RD-04-001-context-contract/experiment.md`
- Claim: `research/rd/paper/CLAIM_LEDGER.md` (C2)

## 7. Paper contribution

- **Claim ID:** C2
- **Paper section:** 3.3 / 6.1
- **What the paper can claim:** one explicit Context membership can serve two consumers and a second
  Context can reference the same object without copying content in the tested scenario.
- **What it cannot claim:** the full 9-field contract, Boundary/Freshness/Access/Relations, real
  different tasks, or PostgreSQL behavior.
- **Figure/table target:** Fig 1 / Appendix A
- **Evidence level:** L3