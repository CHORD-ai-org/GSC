import { describe, expect, it } from 'vitest';
import { Readable } from 'node:stream';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { readConfig } from './config.ts';
import { createApiRouter } from './router.ts';
import { createDatabase } from './persistence/client.ts';
import { migrationSql } from './persistence/migrate.ts';
import { createApiToken } from './storage/tokens.ts';
import { normalizeShareRole } from './repo/users.ts';
import { createAuthz } from './authz.ts';
import { createUser } from './repo/users.ts';
import { shares } from './persistence/schema.ts';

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

describe('share roles (G9 T0)', () => {
  it('normalizes the legacy add role to edit (0021 migration, read side)', () => {
    expect(normalizeShareRole('add')).toBe('edit');
    expect(normalizeShareRole('edit')).toBe('edit');
    expect(normalizeShareRole('manage')).toBe('manage');
    expect(normalizeShareRole('view')).toBe('view');
    /* 未知值保守降级为只读，绝不因为脏数据拿到写权限。 */
    expect(normalizeShareRole('owner-ish')).toBe('view');
  });


  /* G9 验收：加一个新类别不需要碰权限代码——存储与判定都和 scope_type 无关。 */
  it('permissions are scope-agnostic (a new category needs no authz change)', async () => {
    const handle = createDatabase();
    await handle.exec(migrationSql());
    const config = readConfig({ PGLITE_DIR: './.data/_unused', GSC_AUTH_REQUIRED: '1' });
    const alice = await createUser(handle.db, 'Alice');
    const bob = await createUser(handle.db, 'Bob');

    /* 模拟未来类别 `collection`（主题库）：只往统一共享表写一行。 */
    await handle.db.insert(shares).values({
      scope_type: 'collection', scope_id: 'col_1', user_id: bob.id, role: 'edit', created_at: new Date(),
    });

    const authzBob = createAuthz(config, handle.db, bob.id);
    const authzAlice = createAuthz(config, handle.db, alice.id);
    /* ScopeType 目前只声明了 cluster；这里刻意越过类型，证明判定逻辑本身不分类别。 */
    const asScope = 'collection' as unknown as Parameters<typeof authzBob.scopeRole>[0];
    expect(await authzBob.scopeRole(asScope, 'col_1')).toBe('edit');
    expect(await authzAlice.scopeRole(asScope, 'col_1')).toBeNull();
  });
});
