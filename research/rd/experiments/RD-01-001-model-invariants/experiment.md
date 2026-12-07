# RD-01-001 — Model invariants and cross-membership identity

Status: `ANSWERED`
Domain: `01 — Information Modeling`
Phase: `P01`
Track: `design + engineering test`
Owner: `GSC R&D`
Created: `2026-12-07`
Last updated: `2026-12-07`
Branch: `experiment/RD-01-001-model-invariants`
Commit: `2988582cbc6179689e2f01375d04196b03652089`
Run command: `npm test -- server/persistence/model-invariants.test.ts`
Environment: `Node v24.13.0; Vitest 5.1.1; PGlite`

## 1. Question

Does one Structured Object keep a single identity when it belongs to two Clusters, one Context,
and one `derived_from` relation — without copying the item or duplicating membership?

## 2. Hypothesis

If the model uses one `items` table, one `item_content` row per item, explicit membership rows,
and typed relation edges, then:

- adding one object to two Clusters and one Context keeps exactly **1 item row** and
  **1 content row** for that object;
- it creates **2 cluster membership rows** and **1 context membership row**;
- a duplicate membership add is rejected;
- the `derived_from` edge remains visible from both endpoints;
- a search returns the original object id, not a copy.

**Falsification:** any extra item/content row, a duplicate membership row, a lost relation,
or a search result with a different id.

## 3. Baseline

- `router.test.ts` already covers a Raw item in two Clusters.
- `roundtrip.test.ts` covers Context members, relation uniqueness, and separate item/content rows.
- No existing test combines **Structured Object + two Clusters + one Context + one `derived_from`**
  in a single scenario.
- No production code change is planned. The baseline is current repository behavior.

## 4. Intervention

1. Add `MODEL_DECISION_TABLE.md` with the 7-concept identity/type/content/provenance/relations/
   membership/lifecycle/evolution table and invariants I1–I9.
2. Add `server/persistence/model-invariants.test.ts` with the combined scenario above.
3. Only touch production code if the test exposes a real gap; otherwise this is a design +
   test-only slice.

## 5. Fixtures and data

| Fixture | Source | Size | License / consent | Version / hash |
|---|---|---|---|---|
| Synthetic raw document + concept + two clusters + one context | test code | 2 items | synthetic, no PII | test commit |

No external dataset, no user data, no secrets.

## 6. Metrics

| Type | Metric | Definition | Target / threshold |
|---|---|---|---|
| Primary | Combined invariant assertions | All assertions in the new test | 1/1 pass |
| Guardrail | Production behavior change | No unexpected production edits | 0 unless a gap is found |
| Guardrail | Duplicate membership | Second add to same cluster | rejected (`conflict`) |
| Cost | Test runtime | Vitest file runtime | < 5s local |

## 7. Procedure

1. Commit the design table and test.
2. Run `npm test -- server/persistence/model-invariants.test.ts`.
3. If it fails, read the failure, determine whether it is a test bug or a model gap.
4. Repair the test or the model once; record the cause.
5. If it passes, record the commit, run output, and result summary.

## 8. Stopping rule

- **Success:** the new test passes and all assertions hold; record `ANSWERED`, evidence L3.
- **Failure:** if the test exposes a real model gap, record it; fix only the smallest gap or
  mark `INCONCLUSIVE` / `BLOCKED`.
- **Repair cap:** two consecutive failures without a new answer → stop and ask.
- **Do not** change the hypothesis after seeing the result.

## 9. Risks / threats to validity

- The database constraints (primary keys, foreign keys) may make the test pass trivially; the test
  still proves the wiring and repository paths, not every semantic invariant.
- Context/Cluster membership changes do not currently emit events; this test does not claim they do.
- The test uses PGlite, not PostgreSQL; adapter differences are outside this slice.
- The test covers one object type (`object.concept`); other object types share the same tables but
  are not individually exercised.

## 10. Evidence

| Run ID | Commit | Log / result path | Status |
|---|---|---|---|
| `local-2026-12-07-RD-01-001-01` | `2988582` | `research/rd/experiments/RD-01-001-model-invariants/result.md` | `ANSWERED` |

Observed:

- 1 test passed (1); committed run duration 2.35s; test file 1.27s.
- One object item row, one content row, two cluster membership rows, one context membership row.
- Duplicate cluster add rejected with `conflict`; `derived_from` visible from both endpoints.

Inference:

- The combined identity/membership invariant holds in PGlite for `object.concept`.
- This is L3 structural evidence, not a controlled comparison; C1 stays `IN_PROGRESS`.

## 11. Decision

Promote the design table to review; keep C1 `IN_PROGRESS` at L3. Next evidence should add another
object type, a real task, or a PostgreSQL adapter run. No production code was changed.

## 12. Outputs

| Output | Type | Location | Status |
|---|---|---|---|
| Model decision table + invariants I1–I9 | design / contract | `MODEL_DECISION_TABLE.md` | `PROPOSED` |
| Combined identity/membership test | test | `server/persistence/model-invariants.test.ts` | final |
| Result summary | result | `research/rd/experiments/RD-01-001-model-invariants/result.md` | final |

## 13. Paper contribution

- **Claim ID:** C1
- **Paper section:** 3.2 / 6.1
- **Contribution:** system contract + invariant evidence
- **Evidence level:** L3 (structural invariant test)
- **Figure/table target:** Fig 1 (information model), Appendix A
- **Why it matters to the paper:** it establishes that stable identity and explicit multi-membership
  are not just prose; they survive a combined object/context/cluster scenario.
- **If NON-PAPER:** n/a

## 14. Seven-element task card (required before code)

1. **Purpose:** make the information model's identity/membership invariants explicit and testable.
2. **Scope:** 7 concepts, I1–I9, one combined object scenario; no new types.
3. **Interacts with:** `server/persistence/schema.ts`, `server/repo/items.ts`,
   `server/repo/clusters.ts`, `server/repo/contexts.ts`, `server/repo/relations.ts`,
   `server/persistence/model-invariants.test.ts`, `MODEL_DECISION_TABLE.md`.
4. **Does not own:** Context/Cluster lifecycle and inter-relations (domain 04), Meta Tag semantics
   (domain 04), migration compatibility (domain 02), permissions (domain 09).
5. **User flow:** create raw source + concept → link `derived_from` → add concept to two Clusters
   and one Context → reopen/search the concept → same id, no copy, memberships visible.
6. **Minimum implementation:** one design table + one combined test; production code unchanged
   unless a real gap appears.
7. **Test method:** `npm test -- server/persistence/model-invariants.test.ts`; expected 1 test pass.

## 15. Links

- Domain map: `docs/rd-map/01-information-foundation.md`
- Design: `MODEL_DECISION_TABLE.md`
- Claim: `research/rd/paper/CLAIM_LEDGER.md` (C1)
- Test: `server/persistence/model-invariants.test.ts`
- Related: `INFORMATION_MODEL.md`, `DOMAIN_MODEL.md`, `RELATIONSHIP_MODEL.md`