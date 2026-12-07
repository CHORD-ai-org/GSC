import { describe, expect, it } from 'vitest';
import { contextFreshness } from './contextFreshness.ts';

const TTL = 7 * 24 * 60 * 60 * 1000;
const UPDATED = '2026-12-01T00:00:00.000Z';

describe('contextFreshness', () => {
  it('returns fresh at age zero', () => {
    const result = contextFreshness({ updatedAt: UPDATED, asOf: UPDATED, staleAfterMs: TTL });
    expect(result).toMatchObject({ state: 'fresh', age_ms: 0, stale_after_ms: TTL });
    expect(result.as_of).toBe(UPDATED);
  });

  it('returns fresh exactly at the TTL boundary', () => {
    const result = contextFreshness({
      updatedAt: UPDATED,
      asOf: '2026-12-08T00:00:00.000Z',
      staleAfterMs: TTL,
    });
    expect(result.state).toBe('fresh');
    expect(result.age_ms).toBe(TTL);
  });

  it('returns stale one millisecond after the TTL', () => {
    const result = contextFreshness({
      updatedAt: UPDATED,
      asOf: '2026-12-08T00:00:00.001Z',
      staleAfterMs: TTL,
    });
    expect(result.state).toBe('stale');
    expect(result.age_ms).toBe(TTL + 1);
  });

  it('returns unknown for an invalid updatedAt', () => {
    const result = contextFreshness({ updatedAt: 'not-a-date', asOf: UPDATED, staleAfterMs: TTL });
    expect(result.state).toBe('unknown');
    expect(result.reason).toBe('invalid_date');
    expect(result.age_ms).toBeNull();
  });

  it('returns unknown for an invalid asOf', () => {
    const result = contextFreshness({ updatedAt: UPDATED, asOf: 'nope', staleAfterMs: TTL });
    expect(result.state).toBe('unknown');
    expect(result.reason).toBe('invalid_date');
    expect(result.as_of).toBeNull();
  });

  it('returns unknown for clock skew where asOf is before updatedAt', () => {
    const result = contextFreshness({
      updatedAt: UPDATED,
      asOf: '2026-11-30T23:59:59.999Z',
      staleAfterMs: TTL,
    });
    expect(result.state).toBe('unknown');
    expect(result.reason).toBe('clock_skew');
    expect(result.age_ms).toBeNull();
  });

  it('returns unknown for a negative TTL', () => {
    const result = contextFreshness({ updatedAt: UPDATED, asOf: UPDATED, staleAfterMs: -1 });
    expect(result.state).toBe('unknown');
    expect(result.reason).toBe('invalid_ttl');
  });
});