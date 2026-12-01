/**
 * G11 P2 — Streamable HTTP transport for MCP (single endpoint, POST JSON-RPC).
 * Responses are JSON (SSE is optional and not required by our tool set).
 * GSC is a resource server: Bearer may be a local PAT or a CHORD JWT.
 * The caller's token is forwarded to the internal /api/v1 fetch so authz keeps
 * one identity per request — never a shared service token.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { readJson, sendJson } from '../http.ts';
import type { Config } from '../config.ts';
import type { Database } from '../persistence/client.ts';
import { DEFAULT_USER_ID, verifyApiToken } from '../storage/tokens.ts';
import { getUser } from '../repo/users.ts';
import { createChordVerifier, hasScope, resolveChordUser } from '../auth/chord.ts';
import { createMcpHandler } from './index.ts';

export type HttpMcpDeps = {
  config: Config;
  db: Database;
  secretsDir: string;
  /** Tests inject a verifier without a live CHORD. */
  chordVerifier?: ReturnType<typeof createChordVerifier>;
  /** Tests inject the internal fetch used by the MCP handler. */
  fetchImpl?: typeof fetch;
  baseUrl?: string;
};

/* Test seam: inject JWKS fetch without a live CHORD. Production never sets it. */
let chordFetchOverride: typeof fetch | undefined;
export function setChordFetchForTests(fetchImpl?: typeof fetch): void { chordFetchOverride = fetchImpl; }

export async function handleHttpMcp(req: IncomingMessage, res: ServerResponse, deps: HttpMcpDeps): Promise<boolean> {
  const url = (req.url ?? '').split('?')[0];
  if (url === '/api/mcp') {
    if (req.method !== 'POST') {
      res.setHeader('allow', 'POST');
      sendJson(res, 405, { ok: false, kind: 'method_not_allowed', message: 'POST required' });
      return true;
    }
    let msg: { jsonrpc?: string; id?: number | string | null; method?: string; params?: Record<string, unknown> };
    try {
      msg = await readJson(req) as typeof msg;
    } catch {
      sendJson(res, 400, { ok: false, kind: 'contract', message: 'Invalid JSON-RPC body' });
      return true;
    }
    if (!msg || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
      sendJson(res, 400, { ok: false, kind: 'contract', message: 'Invalid JSON-RPC envelope' });
      return true;
    }

    const presented = String(req.headers.authorization ?? '').startsWith('Bearer ')
      ? String(req.headers.authorization).slice(7) : '';
    const needsWrite = msg.method === 'tools/call' && String(msg.params?.name ?? '') === 'gsc_propose';
    let token = presented;
    let viewerId = DEFAULT_USER_ID;

    if (presented.startsWith('gsc_')) {
      const record = verifyApiToken(deps.secretsDir, presented);
      if (!record) {
        sendJson(res, 401, { ok: false, kind: 'unauthorized', message: 'Invalid PAT' });
        return true;
      }
      if (needsWrite && record.scope !== 'rw') {
        sendJson(res, 403, { ok: false, kind: 'forbidden', message: 'read-only token cannot propose' });
        return true;
      }
      viewerId = record.userId;
    } else if (presented) {
      const verifier = deps.chordVerifier ?? createChordVerifier({
      issuer: deps.config.chordIssuer, jwksUrl: deps.config.chordJwksUrl,
      audience: deps.config.chordAudience,
      ...(chordFetchOverride ? { fetchImpl: chordFetchOverride } : {}),
    });
      if (!verifier) {
        sendJson(res, 401, { ok: false, kind: 'unauthorized', message: 'CHORD bearer is not configured' });
        return true;
      }
      const claims = await verifier.verify(presented);
      if (!claims || !hasScope(claims, needsWrite ? 'propose' : 'read')) {
        sendJson(res, 403, { ok: false, kind: 'forbidden', message: 'Invalid CHORD token or scope' });
        return true;
      }
      viewerId = await resolveChordUser(deps.db, claims);
      if (!(await getUser(deps.db, viewerId))) {
        sendJson(res, 401, { ok: false, kind: 'unauthorized', message: 'CHORD subject could not be mapped' });
        return true;
      }
    } else if (deps.config.authRequired) {
      sendJson(res, 401, { ok: false, kind: 'unauthorized', message: 'Bearer token required' });
      return true;
    }

    // Forward the same bearer to internal API calls; viewer identity stays one.
    const base = deps.baseUrl ?? `http://127.0.0.1:${deps.config.port}`;
    const forward: typeof fetch = deps.fetchImpl ?? ((u, init) => fetch(u, {
      ...init,
      headers: { ...(init?.headers as Record<string, string> ?? {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
    }));
    const handler = createMcpHandler(forward, base, token);
    const result = await handler(msg as Parameters<ReturnType<typeof createMcpHandler>>[0]);
    sendJson(res, 200, result ?? { jsonrpc: '2.0', id: msg.id ?? null, result: null });
    return true;
  }

  /* RFC 9728 — resource metadata. Points to CHORD, never claims to be the AS. */
  if (url === '/.well-known/oauth-protected-resource') {
    if (req.method !== 'GET') {
      sendJson(res, 405, { ok: false, kind: 'method_not_allowed', message: 'GET required' });
      return true;
    }
    const resource = deps.baseUrl ?? `http://127.0.0.1:${deps.config.port}`;
    sendJson(res, 200, {
      resource,
      authorization_servers: deps.config.chordIssuer ? [deps.config.chordIssuer] : [],
      scopes_supported: ['gsc.read', 'gsc.propose'],
      bearer_methods_supported: ['header'],
    });
    return true;
  }
  return false;
}
