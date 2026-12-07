# RD-03-001 — Result

Status: `ANSWERED`
Run ID: `local-2026-12-07-RD-03-001-01`
Date: `2026-12-07`
Branch: `experiment/RD-03-001-ingestion-envelope`
Commit: `6097afc`
Command: `npm test -- server/ingest.test.ts`
Environment: `Node v24.13.0; Vitest 5.1.1; PGlite; auth on`

## 1. Results

| Check | Expected | Observed | Status |
|---|---|---|---|
| First batch | imported 2 / skipped 0 | 2 / 0 | PASS |
| Second identical batch | imported 0 / skipped 2 | 0 / 2 | PASS |
| Source anchor reuse | same `source_id` | same | PASS |
| Agent source visible | `agent:workbuddy:GSC` present | present | PASS |
| Contract guards | bad client / empty docs → 400 | 400 | PASS |
| Proposal state | best-effort, pending/0 without key | pending/0 | PASS |
| Test file | 3 tests pass | 3 passed | PASS |

## 2. Observed

- The batch path creates/reuses a source anchor keyed by `client × project`.
- `external_id` is `agent:<client>:<project>:<session>:<doc-index>`; `content_hash` is the raw
  content hash.
- `upsertSnapshot` uses `(external_id, content_hash)`; the second identical batch is skipped and
  reuses the same source.
- Block assignment proposals are best-effort and do not auto-confirm.

## 3. Inference

- The minimum Ingestion Envelope + idempotency loop holds for the batch path in PGlite.
- This is L3 regression evidence; it does not prove chunk → raw / proposal → raw traceability,
  failure-state handling, or the URL/file/sync adapters.

## 4. Threats to validity

- Batch path only; URL/file/Drive/Dropbox adapters are not all covered.
- No per-chunk `derived_from` assertion; no proposal `source_ref` assertion.
- No failed-snapshot/failure contract.
- Proposal generation is 0 without an LLM key; that is expected, not a dedupe result.
- PGlite only.

## 5. Decision

Promote the envelope contract; keep C10 `IN_PROGRESS` at L3. Next: chunk/proposal traceability and
failure-state contract, or cross-adapter convergence.

## 6. Artifacts

- Contract: `INGESTION_ENVELOPE.md`
- Regression test: `server/ingest.test.ts`
- Experiment: `research/rd/experiments/RD-03-001-ingestion-envelope/experiment.md`
- Claim: `research/rd/paper/CLAIM_LEDGER.md` (C10)

## 7. Paper contribution

- **Claim ID:** C10
- **Paper section:** 3.1 / 6.1
- **What the paper can claim:** the tested batch path reuses a source anchor and skips duplicate
  raw items on `(external_id, content_hash)`.
- **What it cannot claim:** cross-adapter uniformity, chunk/proposal traceability, failure-state
  handling, or PostgreSQL behavior.
- **Figure/table target:** Table 7 / Appendix A
- **Evidence level:** L3