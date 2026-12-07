# RD-04-003 — Result

Status: `ANSWERED`
Run ID: `local-2026-12-07-RD-04-003-01`
Date: `2026-12-07`
Branch: `experiment/RD-04-003-context-freshness`
Commit: `22429cf`
Command: `npm test -- src/lib/contextFreshness.test.ts`
Environment: `Node v24.13.0; Vitest 5.1.1; pure function`

## 1. Results

| Check | Expected | Observed | Status |
|---|---|---|---|
| Age zero | `fresh` | `fresh` | PASS |
| Exactly TTL | `fresh` | `fresh` | PASS |
| TTL + 1ms | `stale` | `stale` | PASS |
| Invalid `updatedAt` | `unknown` / `invalid_date` | observed | PASS |
| Invalid `asOf` | `unknown` / `invalid_date` | observed | PASS |
| Clock skew (`asOf < updatedAt`) | `unknown` / `clock_skew` | observed | PASS |
| Negative TTL | `unknown` / `invalid_ttl` | observed | PASS |
| Test duration | < 5s | 4ms | PASS |

## 2. Observed

- `contextFreshness` returns canonical `as_of`, `age_ms`, `stale_after_ms`, and a `state` of
  `fresh` / `stale` / `unknown`.
- The TTL boundary is inclusive (`age === TTL` is fresh); 1ms later is stale.
- Invalid dates, clock skew, and negative TTL are `unknown` with explicit reasons; none is silently
  classified as fresh/stale.
- 7/7 tests passed.

## 3. Inference

- A deterministic freshness classifier is feasible without DB/network/clock dependencies.
- This is **L2** evidence: a unit-level classifier, not integrated into Context DTO/projection and
  not a real task result. C2 remains L3 from RD-04-001.

## 4. Threats to validity

- Not integrated into the API/Context projection yet.
- No product-level TTL default; callers must supply one.
- Test uses synthetic ISO dates; timezone/serialization behavior follows `Date.parse`/`toISOString`.
- No Agent consumer test; “fresh” is a classification, not proof of usefulness.

## 5. Decision

Promote the helper; next integrate `as_of` / `stale` into Context DTO/projection and add a consumer
test. C2 does not increase from this unit test alone.

## 6. Artifacts

- Helper: `src/lib/contextFreshness.ts`
- Tests: `src/lib/contextFreshness.test.ts`
- Experiment: `research/rd/experiments/RD-04-003-context-freshness/experiment.md`
- Claim: `research/rd/paper/CLAIM_LEDGER.md` (C2)

## 7. Paper contribution

- **Claim ID:** C2
- **Paper section:** 3.3 / 6.1
- **What the paper can claim:** freshness can be classified deterministically from `updated_at`,
  `as_of`, and TTL, with explicit unknown cases.
- **What it cannot claim:** that Context consumers actually use the signal, or that the TTL is
  product-valid.
- **Figure/table target:** Fig 1 / Appendix A
- **Evidence level:** L2