import { beforeAll, describe, expect, it } from 'vitest';
import { generateKeyPairSync, createSign } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { Readable } from 'node:stream';
import { readConfig } from '../config.ts';
import { createApiRouter } from '../router.ts';
import { setChordFetchForTests } from './http.ts';
import { createDatabase, type DatabaseHandle } from '../persistence/client.ts';
import { migrationSql } from '../persistence/migrate.ts';
import { createApiToken } from '../storage/tokens.ts';
import { chordIdentities, users } from '../persistence/schema.ts';
import { eq } from 'drizzle-orm';

let handle: DatabaseHandle;
let secretsDir: string;

function fakeReq(method: string, url: string, body?: unknown, auth?: string): IncomingMessage {
  const req = Readable.from(body ? [JSON.stringify(body)] : []) as IncomingMessage;
  Object.assign(req, { method, url, headers: { ...(auth ? { authorization: `Bearer ${auth}` } : {}) } });
  return req;
}
function fakeRes(): ServerResponse & { body: string; headers: Record<string, string> } {
  const res = {
    statusCode: 200, body: '', headers: {} as Record<string, string>,
    setHeader(this: { headers: Record<string, string> }, k: string, v: string) { this.headers[k] = String(v); },
    end(this: { body: string }, c?: string) { this.body = c ?? ''; },
  } as unknown as ServerResponse & { body: string; headers: Record<string, string> };
  return res;
}

const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = publicKey.export({ format: 'jwk' }) as { kty: string; n: string; e: string };
function chordJwt(scopes: string[], subject = 'chord-user-1') {
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const header = b64({ alg: 'RS256', kid: 'k1', typ: 'JWT' });
  const claims = b64({
    iss: 'https://chord.example', aud: 'gsc', sub: subject,
    scope: scopes.join(' '), email: `${subject}@example.com`,
    exp: Math.floor(Date.now() / 1000) + 3600,
  });
  const sign = createSign('RSA-SHA256');
  sign.update(`${header}.${claims}`);
  return `${header}.${claims}.${sign.sign(privateKey).toString('base64url')}`;
}

beforeAll(async () => {
  handle = createDatabase();
  await handle.exec(migrationSql());
  secretsDir = '.data/mcp-http-test'; // config resolves PGLITE_DIR then dirname() for secrets
  const { token } = createApiToken(secretsDir, 'http-test', 'rw');
  (globalThis as { __gscHttpToken?: string }).__gscHttpToken = token;
});

describe('G11 P2 — Streamable HTTP MCP', () => {
  const config = () => readConfig({
    PGLITE_DIR: `${secretsDir}/db`,
    GSC_CHORD_ISSUER: 'https://chord.example', GSC_CHORD_JWKS_URL: 'https://chord.example/jwks',
  });
  const router = () => createApiRouter(config(), handle.db);

  it('serves RFC 9728 discovery pointing at CHORD', async () => {
    const res = fakeRes();
    await router()(fakeReq('GET', '/.well-known/oauth-protected-resource'), res, () => {});
    const body = JSON.parse(res.body);
    expect(body.authorization_servers).toEqual(['https://chord.example']);
    expect(body.scopes_supported).toEqual(['gsc.read', 'gsc.propose']);
  });

  it('accepts a PAT bearer and runs tools over HTTP', async () => {
    const token = (globalThis as { __gscHttpToken?: string }).__gscHttpToken!;
    const res = fakeRes();
    await router()(fakeReq('POST', '/api/mcp', {
      jsonrpc: '2.0', id: 1, method: 'tools/list',
    }, token), res, () => {});
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body).result.tools.length).toBeGreaterThan(0);
  });

  it('rejects a missing bearer when auth is required', async () => {
    const strict = createApiRouter(readConfig({ GSC_AUTH_REQUIRED: '1', PGLITE_DIR: secretsDir }), handle.db);
    const res = fakeRes();
    await strict(fakeReq('POST', '/api/mcp', { jsonrpc: '2.0', id: 2, method: 'tools/list' }), res, () => {});
    expect(res.statusCode).toBe(401);
  });

  it('maps a CHORD subject to a local user and enforces scopes', async () => {
    const fetchImpl = (async (url: string) => new Response(JSON.stringify({ keys: [{ ...jwk, kid: 'k1', alg: 'RS256' }] }), {
      status: 200, headers: { 'content-type': 'application/json' },
    })) as typeof fetch;
    const chordToken = chordJwt(['gsc.read']);
    const res = fakeRes();
    const r = createApiRouter(config(), handle.db);
    // inject verifier through the module-level deps hook used by tests
    setChordFetchForTests(fetchImpl);
    await r(fakeReq('POST', '/api/mcp', { jsonrpc: '2.0', id: 3, method: 'tools/list' }, chordToken), res, () => {});
    expect(res.statusCode).toBe(200);
    const rows = await handle.db.select().from(chordIdentities).where(eq(chordIdentities.subject, 'chord-user-1'));
    expect(rows).toHaveLength(1);
    const user = await handle.db.select().from(users).where(eq(users.id, rows[0].user_id));
    expect(user).toHaveLength(1);

    const bad = fakeRes();
    await r(fakeReq('POST', '/api/mcp', {
      jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'gsc_propose', arguments: {} },
    }, chordToken), bad, () => {});
    expect(bad.statusCode).toBe(403);
  });
});
