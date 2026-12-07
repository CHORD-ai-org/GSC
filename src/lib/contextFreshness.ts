/**
 * Context freshness is a pure classification step: given the Context's last update, the consumer's
 * "as of" time, and a declared TTL, say fresh/stale/unknown. It deliberately does not read a clock,
 * database, or network; callers pass `asOf` so results are reproducible.
 */
export type FreshnessState = 'fresh' | 'stale' | 'unknown';
export type FreshnessReason = 'invalid_date' | 'clock_skew' | 'invalid_ttl';

export type FreshnessInput = {
  updatedAt: string;
  asOf: string;
  staleAfterMs: number;
};

export type FreshnessResult = {
  state: FreshnessState;
  as_of: string | null;
  age_ms: number | null;
  stale_after_ms: number;
  reason?: FreshnessReason;
};

export function contextFreshness(input: FreshnessInput): FreshnessResult {
  const { updatedAt, asOf, staleAfterMs } = input;
  const updated = Date.parse(updatedAt);
  const now = Date.parse(asOf);

  if (!Number.isFinite(updated) || !Number.isFinite(now)) {
    return {
      state: 'unknown',
      as_of: Number.isFinite(now) ? new Date(now).toISOString() : null,
      age_ms: null,
      stale_after_ms: staleAfterMs,
      reason: 'invalid_date',
    };
  }
  if (!Number.isFinite(staleAfterMs) || staleAfterMs < 0) {
    return {
      state: 'unknown',
      as_of: new Date(now).toISOString(),
      age_ms: null,
      stale_after_ms: staleAfterMs,
      reason: 'invalid_ttl',
    };
  }

  const age = now - updated;
  if (age < 0) {
    return {
      state: 'unknown',
      as_of: new Date(now).toISOString(),
      age_ms: null,
      stale_after_ms: staleAfterMs,
      reason: 'clock_skew',
    };
  }

  return {
    state: age <= staleAfterMs ? 'fresh' : 'stale',
    as_of: new Date(now).toISOString(),
    age_ms: age,
    stale_after_ms: staleAfterMs,
  };
}