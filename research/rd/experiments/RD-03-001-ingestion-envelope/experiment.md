# RD-03-001 — Ingestion Envelope and batch idempotency

Status: `ANSWERED`
Domain: `03 — Information Ingestion`
Phase: `P01`
Track: `design review + regression evidence`
Owner: `GSC R&D`
Created: `2026-12-07`
Last updated: `2026-12-07`
Branch: `experiment/RD-03-001-ingestion-envelope`
Commit: `6097afc`
Run command: `npm test -- server/ingest.test.ts`
Environment: `Node v24.13.0; Vitest 5.1.1; PGlite; auth on`

## 1. Question

Does the batch ingestion path have a coherent Ingestion Envelope — source anchor, source ref,
captured time, content hash, raw content, chunks, proposals — and does resubmitting the same batch
produce no duplicate raw items?

## 2. Hypothesis

If batch intake uses a stable source anchor plus `(external_id, content_hash)` snapshot idempotency,
then submitting the same batch twice will:

- first run: import 2 docs, skip 0, create a `src_*` source;
- second run: import 0, skip 2, reuse the same `source_id`;
- keep the group anchor visible as an `agent` source;
- leave proposal generation best-effort/pending (0 is acceptable without an LLM key).

**Falsification:** duplicate raw items, a new source anchor on the second run, or a different
idempotency result.

## 3. Baseline

- `server/ingest.test.ts` already asserts the batch idempotency behavior above.
- `server/repo/snapshots.ts` implements the `(external_id, content_hash)` key.
- `server/intel/batch.ts` builds the source anchor and calls `upsertSnapshot` / `processSnapshot`.
- No new production code is planned; the new output is the written envelope contract.

## 4. Intervention

1. Add `INGESTION_ENVELOPE.md` (`PROPOSED`) mapping each envelope field to current storage/code and
   listing gaps.
2. Re-run the existing `server/ingest.test.ts` as regression evidence.
3. If the test fails, record a real contract gap; do not weaken the contract to fit.

## 5. Fixtures and data

| Fixture | Source | Size | License / consent | Version / hash |
|---|---|---|---|---|
| Two synthetic batch docs | test code | 2 docs | synthetic, no PII | test commit |

## 6. Metrics

| Type | Metric | Definition | Target / threshold |
|---|---|---|---|
| Primary | First import | `imported` / `skipped` | 2 / 0 |
| Primary | Second import | `imported` / `skipped` / source id | 0 / 2 / same |
| Guardrail | Source anchor | `agent:<client>:<project>` exists | present |
| Guardrail | Proposal state | best-effort; no auto-confirm | pending or 0 |
| Cost | Test runtime | Vitest file runtime | < 30s local |

## 7. Procedure

1. Commit envelope doc + READY card.
2. Run `npm test -- server/ingest.test.ts`.
3. If it fails, inspect whether source anchor, snapshot key, or batch counting drifted.
4. Record result and gaps; no production change unless a real bug is found.

## 8. Stopping rule

- **Success:** batch idempotency assertions pass; record `ANSWERED`, L3.
- **Failure:** if duplicate raw items or a new source anchor appears, record a real ingestion bug
  and repair only that cause.
- **Do not** change `(external_id, content_hash)` semantics to make the test pass.

## 9. Risks / threats to validity

- PGlite / batch path only; URL/file/sync adapters are not all covered.
- The test does not assert chunk → raw or proposal → raw edges individually.
- Proposal generation is best-effort and can be 0 without an LLM key.
- No failed-snapshot / failure-state contract is tested.

## 10. Evidence

| Run ID | Commit | Log / result path | Status |
|---|---|---|---|
| `local-2026-12-07-RD-03-001-01` | `6097afc` | `research/rd/experiments/RD-03-001-ingestion-envelope/result.md` | `ANSWERED` |

Observed:

- First batch imported 2 / skipped 0; second identical batch imported 0 / skipped 2 / same source.
- Agent source anchor `agent:workbuddy:GSC` visible; contract guards 400; proposals pending/0.
- 3 tests passed, 3.38s.

Inference:

- Batch path satisfies the minimum envelope + idempotency contract in PGlite; C10 stays L3.

## 11. Decision

Promote the contract; keep C10 `IN_PROGRESS` at L3. Next: chunk/proposal traceability,
failure-state contract, or cross-adapter convergence.

## 12. Outputs

| Output | Type | Location | Status |
|---|---|---|---|
| Ingestion Envelope contract | design | `INGESTION_ENVELOPE.md` | `PROPOSED` |
| Batch idempotency regression | test evidence | `server/ingest.test.ts` | final |
| Result summary | result | `research/rd/experiments/RD-03-001-ingestion-envelope/result.md` | final |

## 13. Paper contribution

- **Claim ID:** C10
- **Paper section:** 3.1 / 6.1
- **Contribution:** ingestion contract + idempotency evidence
- **Evidence level:** L3
- **Figure/table target:** Table 7 / Appendix A
- **Why it matters to the paper:** a persistent context layer is only credible if repeated
  capture does not create duplicate raw items or new source anchors.
- **If NON-PAPER:** n/a

## 14. Seven-element task card

1. **Purpose:** fix the Ingestion Envelope and verify batch idempotency.
2. **Scope:** source anchor, source_ref, captured_at, content_hash, raw, chunks, proposals; batch path.
3. **Interacts with:** `server/intel/batch.ts`, `server/repo/snapshots.ts`,
   `server/ingest.test.ts`, `INGESTION_ENVELOPE.md`.
4. **Does not own:** new connectors, semantic chunking, failure-state schema, cross-adapter types.
5. **User flow:** submit a batch twice → second run skips both docs and reuses the source.
6. **Minimum implementation:** one contract + one reused regression test.
7. **Test method:** command above; expected 1 file pass with idempotency assertions.

## 15. Links

- Domain map: `docs/rd-map/01-information-foundation.md` §03
- Previous: `RD-02-001`
- Contract: `INGESTION_ENVELOPE.md`
- Claim: `research/rd/paper/CLAIM_LEDGER.md` (C10)