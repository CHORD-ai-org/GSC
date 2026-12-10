import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ApiRequestError,
  getAccessToken,
  isRetryableKind,
  kindForStatus,
  request,
  setAccessToken,
} from './http.ts';

function stubFetch(status: number, body: unknown, headers: Record<string, string> = {}) {
  const spy = vi.fn(
    async (_input: RequestInfo | URL, _init?: RequestInit) =>
      new Response(body === undefined ? '' : JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json', ...headers },
      }),
  );
  vi.stubGlobal('fetch', spy);
  return spy;
}

afterEach(() => {
  vi.unstubAllGlobals();
  setAccessToken(null);
});

describe('kindForStatus', () => {
  it('maps documented statuses to contract kinds', () => {
    expect(kindForStatus(400)).toBe('contract');
    expect(kindForStatus(401)).toBe('unauthorized');
    expect(kindForStatus(403)).toBe('forbidden');
    expect(kindForStatus(404)).toBe('not_found');
    expect(kindForStatus(405)).toBe('method_not_allowed');
    expect(kindForStatus(409)).toBe('conflict');
    expect(kindForStatus(413)).toBe('payload_too_large');
    expect(kindForStatus(429)).toBe('rate_limited');
    expect(kindForStatus(502)).toBe('internal');
    expect(kindForStatus(503)).toBe('db_unavailable');
  });

  it('falls back to internal for unknown 5xx and contract otherwise', () => {
    expect(kindForStatus(500)).toBe('internal');
    expect(kindForStatus(418)).toBe('contract');
  });
});

describe('isRetryableKind', () => {
  it('marks only transient kinds retryable', () => {
    expect(isRetryableKind('rate_limited')).toBe(true);
    expect(isRetryableKind('db_unavailable')).toBe(true);
    expect(isRetryableKind('internal')).toBe(true);
    expect(isRetryableKind('not_found')).toBe(false);
    expect(isRetryableKind('contract')).toBe(false);
  });
});

describe('request', () => {
  it('returns the parsed body on success', async () => {
    stubFetch(200, { ok: true, items: [] });
    const res = await request<{ ok: true; items: unknown[] }>('/api/items');
    expect(res.ok).toBe(true);
    expect(res.items).toEqual([]);
  });

  it('throws ApiRequestError carrying the contract kind from the body', async () => {
    stubFetch(404, { ok: false, kind: 'not_found', message: 'no item', retryable: false });
    await expect(request('/api/items/nope')).rejects.toMatchObject({
      name: 'ApiRequestError',
      kind: 'not_found',
      retryable: false,
      status: 404,
    });
  });

  it('falls back to the status-derived kind when the body is not a contract error', async () => {
    stubFetch(503, '');
    const err = await request('/api/items').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiRequestError);
    expect((err as ApiRequestError).kind).toBe('db_unavailable');
    expect((err as ApiRequestError).retryable).toBe(true);
  });

  it('attaches a bearer token only when one is set', async () => {
    const spy = stubFetch(200, { ok: true });

    await request('/api/items');
    const first = spy.mock.calls[0][1]?.headers as unknown as Record<string, string>;
    expect(first.authorization).toBeUndefined();

    setAccessToken('tok_123');
    expect(getAccessToken()).toBe('tok_123');
    await request('/api/items');
    const second = spy.mock.calls[1][1]?.headers as unknown as Record<string, string>;
    expect(second.authorization).toBe('Bearer tok_123');
  });
});
