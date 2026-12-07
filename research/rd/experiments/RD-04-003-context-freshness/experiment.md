# RD-04-003 — Context freshness

Status: `ANSWERED`
Domain: `04 — Context Organization`
Phase: `P01`
Track: `research + unit test`
Owner: `GSC R&D`
Created: `2026-12-07`
Last updated: `2026-12-07`
Branch: `experiment/RD-04-003-context-freshness`
Commit: `22429cf`
Run command: `npm test -- src/lib/contextFreshness.test.ts`
Environment: `Node v24.13.0; Vitest 5.1.1; pure function`

## 1. Question

Can a Context report whether it is fresh, stale, or unknown from `updated_at`, `as_of`, and a
declared TTL, without guessing?

## 2. Hypothesis

A pure `contextFreshness(updatedAt, { asOf, staleAfterMs })` classifier can deterministically return:

- `fresh` when `0 <= age <= TTL`;
- `stale` when `age > TTL`;
- `unknown` for invalid dates or clock skew (`asOf < updatedAt`),
  with `as_of`, `age_ms`, and `stale_after_ms` exposed.

**Falsification:** ambiguous output, negative age treated as fresh, or invalid date silently
classified as fresh/stale.

## 3. Baseline

- Context has `created_at` / `updated_at`; no stale classification.
- `CONTEXT_CONTRACT.md` lists Freshness as unimplemented.
- No `as_of` / `stale` signal for Agent consumers.

## 4. Intervention

Add a pure helper `src/lib/contextFreshness.ts` + unit tests. No schema migration, no API change
yet; this is the classification core.

## 6. Metrics

| Type | Metric | Definition | Target / threshold |
|---|---|---|---|
| Primary | Fresh | age = 0 / age = TTL | `fresh` |
| Primary | Stale | age = TTL + 1ms | `stale` |
| Guardrail | Invalid date | malformed `updatedAt`/`asOf` | `unknown` |
| Guardrail | Clock skew | `asOf < updatedAt` | `unknown` |
| Cost | Purity | no DB/network/clock dependency | pass |

## 8. Stopping rule

- **Success:** all classification cases pass; record `ANSWERED`, L2.
- **Failure:** classification needs a mutable clock or DB read; stop and redesign as a projection.
- **Do not** hardcode a product TTL without a named default/decision.

## 10. Evidence

| Run ID | Commit | Log / result path | Status |
|---|---|---|---|
| `local-2026-12-07-RD-04-003-01` | `22429cf` | `research/rd/experiments/RD-04-003-context-freshness/result.md` | `ANSWERED` |

Observed:

- 7/7 tests pass: fresh at 0/TTL, stale at TTL+1ms, unknown for invalid dates, clock skew,
  negative TTL; `as_of` / `age_ms` / `stale_after_ms` exposed.
- 4ms runtime.

Inference:

- Pure freshness classification is feasible; this is L2, not an integrated consumer signal.
  C2 stays L3 from RD-04-001.

## 11. Decision

Promote the helper; next integrate `as_of` / `stale` into Context DTO/projection and add a consumer
test. C2 does not increase from this unit test alone.

## 12. Outputs

| Output | Type | Location | Status |
|---|---|---|---|
| Freshness helper | code | `src/lib/contextFreshness.ts` | final |
| Unit tests | test | `src/lib/contextFreshness.test.ts` | final |
| Result summary | result | `research/rd/experiments/RD-04-003-context-freshness/result.md` | final |

## 13. Paper contribution

- **Claim ID:** C2
- **Paper section:** 3.3 / 6.1
- **Contribution:** freshness contract + deterministic classifier
- **Evidence level:** L2
- **Figure/table target:** Fig 1 / Appendix A
- **Why it matters to the paper:** a persistent Context must tell consumers when it may be stale.
- **If NON-PAPER:** n/a