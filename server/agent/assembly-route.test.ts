import { describe, expect, it } from 'vitest';
import { Readable } from 'node:stream';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { readConfig } from '../config.ts';
import { createApiRouter } from '../router.ts';
import { createDatabase } from '../persistence/client.ts';
import { migrationSql } from '../persistence/migrate.ts';
import { createApiToken } from '../storage/tokens.ts';

function fakeRes() {
  const headers: Record<string, string> = {};
  const res = {
    statusCode: 200,
    body: '',
    headers,
    setHeader(name: string, value: string) { headers[name] = String(value); },
    getHeader(name: string) { return headers[name]; },
    once() { return res; },
    end(chunk?: string) { res.body = chunk ?? ''; },
  };
  return res;
}

function fakeReq(method: string, url: string, body?: unknown, token?: string): IncomingMessage {
  const payload = body === undefined ? '' : JSON.stringify(body);
  const req = Readable.from([payload]) as IncomingMessage;
  req.method = method;
  req.url = url;
  if (token) req.headers = { authorization: `Bearer ${token}` };
  return req;
}

describe('context assemble route (RD-05-001)', () => {
  it('assembles over HTTP, respects visibility, and rejects an invalid body', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'gsc-asm-'));
    try {
      const handle = createDatabase();
      await handle.exec(migrationSql());
      const config = readConfig({ PGLITE_DIR: path.join(dir, 'pglite'), GSC_AUTH_REQUIRED: '1' });
      const router = createApiRouter(config, handle.db);
      const call = async (method: string, url: string, body?: unknown, token?: string) => {
        const res = fakeRes();
        await router(fakeReq(method, url, body, token) as IncomingMessage, res as unknown as ServerResponse, () => {});
        return { status: res.statusCode, json: JSON.parse(res.body || '{}') };
      };

      const tokenRoot = createApiToken(dir, 'root', 'rw');
      const userA = await call('POST', '/api/users', { name: 'Alice' }, tokenRoot.token);
      const userB = await call('POST', '/api/users', { name: 'Bob' }, tokenRoot.token);
      const tokenA = createApiToken(dir, 'alice', 'rw', userA.json.user.id);
      const tokenB = createApiToken(dir, 'bob', 'rw', userB.json.user.id);

      // Alice creates a matching item.
      const created = await call('POST', '/api/items', {
        type: 'object.concept', title: '概念 X', domain: 'knowledge', origin: 'user',
        fields: { definition: '定义的出处' },
      }, tokenA.token);
      expect(created.status).toBe(201);
      const itemId = created.json.item.id as string;

      // Bob assembles the same task: Alice's item must not leak into Bob's pack.
      const asm = await call('POST', '/api/context/assemble', { task: '概念 X 的定义 出处' }, tokenB.token);
      expect(asm.status).toBe(200);
      expect(asm.json.pack.format).toBe('gsc-context-pack');
      const ids = (asm.json.pack.members as Array<{ id: string }>).map((m) => m.id);
      expect(ids).not.toContain(itemId);

      // Invalid body → 400 contract error.
      const bad = await call('POST', '/api/context/assemble', { task: '' }, tokenB.token);
      expect(bad.status).toBe(400);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
