/**
 * C7-0 — 跨租户回归（真实 router，两个租户）。
 *
 * 每一条对应 `BACKEND_EVAL_2026-12-07.md` §6 里的一行复现命令。
 * 这些断言在 C7-0 之前是红的（200/201），现在必须是 403/404。
 * 它们只守「已经知道的具体路径」，不替代 C7-3 的路由矩阵。
 */
import { describe, expect, it, beforeAll, afterAll } from 'vitest';
import { Readable } from 'node:stream';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { readConfig } from './config.ts';
import { createApiRouter } from './router.ts';
import { createDatabase, type DatabaseHandle } from './persistence/client.ts';
import { migrationSql } from './persistence/migrate.ts';
import { createApiToken } from './storage/tokens.ts';
import { setAdmin } from './repo/users.ts';

let dir = '';
let handle: DatabaseHandle;
let router: ReturnType<typeof createApiRouter>;
let rootToken = '';

function fakeRes() {
  const h: Record<string, string> = {};
  const r: any = {
    statusCode: 200, body: '', headers: h,
    setHeader(n: string, v: string) { h[n.toLowerCase()] = String(v); },
    getHeader(n: string) { return h[n.toLowerCase()]; },
    once() { return r; }, on() { return r; }, emit() { return true; },
    end(c?: string) { r.body = c ?? ''; },
  };
  return r;
}
function fakeReq(m: string, u: string, b?: unknown, t?: string): IncomingMessage {
  const r = Readable.from([b === undefined ? '' : JSON.stringify(b)]) as IncomingMessage;
  r.method = m; r.url = u;
  r.headers = t ? { authorization: `Bearer ${t}` } : {};
  return r;
}
async function call(m: string, u: string, b?: unknown, t?: string) {
  const res = fakeRes();
  await router(fakeReq(m, u, b, t) as IncomingMessage, res as unknown as ServerResponse, () => {});
  let json: any = {};
  try { json = JSON.parse(res.body || '{}'); } catch { json = { raw: res.body }; }
  return { status: res.statusCode as number, json };
}

let A = '', B = '', tA = '', tB = '';

beforeAll(async () => {
  dir = mkdtempSync(path.join(tmpdir(), 'gsc-c7-'));
  handle = createDatabase();
  await handle.exec(migrationSql());
  router = createApiRouter(readConfig({ PGLITE_DIR: path.join(dir, 'pglite'), GSC_AUTH_REQUIRED: '1' }), handle.db);
  rootToken = createApiToken(dir, 'root', 'rw', 'usr_local').token;
  /* 迁移已经种下 usr_local；这里只需把它标成管理员。 */
  await setAdmin(handle.db, 'usr_local', true);

  A = (await call('POST', '/api/users', { name: 'A' }, rootToken)).json.user.id;
  B = (await call('POST', '/api/users', { name: 'B' }, rootToken)).json.user.id;
  tA = createApiToken(dir, 'a', 'rw', A).token;
  tB = createApiToken(dir, 'b', 'rw', B).token;
});

afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('C7-0 跨租户：B 碰不到 A 的东西', () => {
  it('A-1 普通用户不能删除别的用户', async () => {
    const r = await call('DELETE', `/api/users/${A}`, undefined, tB);
    expect([403, 404]).toContain(r.status);
    // A 仍在（运维面能看见）
    const list = await call('GET', '/api/users', undefined, rootToken);
    expect((list.json.users as { id: string }[]).some((u) => u.id === A)).toBe(true);
  });

  it('A-1 管理员也不能删自己（否则把自己的运维面一起删掉）', async () => {
    const r = await call('DELETE', '/api/users/usr_local', undefined, rootToken);
    expect(r.status).toBe(403);
  });

  it('A-2 用户列表：普通身份看不到别人（C7-2 后为 404，比「只返回自己」更严）', async () => {
    /* C7-2：`/api/users` 声明为 ops 面，非管理员直接 404（不可见即不存在），
       连「只返回自己」的表面都不给——减少一条信息泄露。 */
    const r = await call('GET', '/api/users', undefined, tB);
    expect(r.status).toBe(404);
    const all = await call('GET', '/api/users', undefined, rootToken);
    expect(all.status).toBe(200);
    expect((all.json.users as { id: string }[]).some((u) => u.id === A)).toBe(true);
  });

  it('A-2 token 列表：普通身份只看到自己的', async () => {
    const r = await call('GET', '/api/tokens', undefined, tB);
    expect(r.status).toBe(200);
    const owners = new Set((r.json.tokens as { userId: string }[]).map((t) => t.userId));
    expect([...owners]).toEqual([B]);
  });

  it('A-3 回收站只属于自己', async () => {
    const mk = await call('POST', '/api/items', {
      type: 'raw.document', title: 'A 的私密条目', domain: 'knowledge', origin: 'user',
      fields: { content_text: 'SECRET' },
    }, tA);
    const id = mk.json.item.id;
    await call('DELETE', `/api/items/${id}`, undefined, tA);
    const trash = await call('GET', '/api/trash', undefined, tB);
    expect((trash.json.items as { id: string }[]).some((i) => i.id === id)).toBe(false);
    const own = await call('GET', '/api/trash', undefined, tA);
    expect((own.json.items as { id: string }[]).some((i) => i.id === id)).toBe(true);
  });

  it('A-4 分组不能塞入别人的条目（否则 export 能读出全文）', async () => {
    const item = await call('POST', '/api/items', {
      type: 'raw.document', title: 'A 机密', domain: 'knowledge', origin: 'user',
      fields: { content_text: 'TOP SECRET PAYLOAD A' },
    }, tA);
    const aId = item.json.item.id;
    const cl = await call('POST', '/api/clusters', { title: 'B 的项目', name: 'B 的项目', description: '' }, tB);
    const clId = cl.json.cluster.id;
    const add = await call('POST', `/api/clusters/${clId}/members`, { item_id: aId }, tB);
    expect([403, 404]).toContain(add.status);
    const exp = await call('GET', `/api/clusters/${clId}/export`, undefined, tB);
    const text = JSON.stringify(exp.json);
    expect(text.includes('TOP SECRET PAYLOAD A')).toBe(false);
  });

  it('A-5 标签值不能写到别人的条目上', async () => {
    const item = await call('POST', '/api/items', {
      type: 'raw.document', title: 'A 条目', domain: 'knowledge', origin: 'user',
      fields: { content_text: 'x' },
    }, tA);
    const aId = item.json.item.id;
    const defs = await call('GET', '/api/tags/definitions', undefined, tB);
    const defId = defs.json.definitions[0].id;
    const w = await call('POST', '/api/tags/values', { definition_id: defId, item_id: aId, value: 'INJECTED', scope: 'global' }, tB);
    expect([403, 404]).toContain(w.status);
    const vals = await call('GET', `/api/tags/values?item_id=${aId}`, undefined, tA);
    expect((vals.json.values as { value: string }[]).map((v) => v.value)).not.toContain('INJECTED');
  });

  it('A-7 不能给别人的条目建关系', async () => {
    const aItem = await call('POST', '/api/items', { type: 'raw.document', title: 'A', domain: 'knowledge', origin: 'user', fields: { content_text: 'a' } }, tA);
    const bItem = await call('POST', '/api/items', { type: 'raw.document', title: 'B', domain: 'knowledge', origin: 'user', fields: { content_text: 'b' } }, tB);
    const r = await call('POST', '/api/relations', { kind: 'references', from_id: bItem.json.item.id, to_id: aItem.json.item.id }, tB);
    expect([403, 404]).toContain(r.status);
  });

  it('A-6 不能删除别人创建的关系边', async () => {
    const aItem = await call('POST', '/api/items', { type: 'raw.document', title: 'A2', domain: 'knowledge', origin: 'user', fields: { content_text: 'a2' } }, tA);
    const bItem1 = await call('POST', '/api/items', { type: 'raw.document', title: 'B2', domain: 'knowledge', origin: 'user', fields: { content_text: 'b2' } }, tB);
    const bItem2 = await call('POST', '/api/items', { type: 'raw.document', title: 'B3', domain: 'knowledge', origin: 'user', fields: { content_text: 'b3' } }, tB);
    // B 自己在自己两个条目之间建边（合法）
    const rel = await call('POST', '/api/relations', { kind: 'references', from_id: bItem1.json.item.id, to_id: bItem2.json.item.id }, tB);
    expect(rel.status).toBe(201);
    const relId = rel.json.relation.id;
    // A 无法删掉它
    const del = await call('DELETE', `/api/relations/${relId}`, undefined, tA);
    expect([403, 404]).toContain(del.status);
    // B 自己能删
    const own = await call('DELETE', `/api/relations/${relId}`, undefined, tB);
    expect(own.status).toBe(200);
    void aItem;
  });

  it('A-8 不能给别人的条目创建提案', async () => {
    const item = await call('POST', '/api/items', { type: 'raw.document', title: 'A3', domain: 'knowledge', origin: 'user', fields: { content_text: 'a3' } }, tA);
    const aId = item.json.item.id;
    const r = await call('POST', '/api/proposals', { kind: 'metadata', target_id: aId, proposed_value: 'poison', source: 'agent' }, tB);
    expect([403, 404]).toContain(r.status);
  });

  it('A-9 残留的幂等占位会被清理，不再永久 409', async () => {
    const { sweepStaleIdempotencyHolders } = await import('./idempotency.ts');
    const { idempotencyKeys } = await import('./persistence/schema.ts');
    // 人为造一条「2 小时前就死了」的占位
    await handle.db.insert(idempotencyKeys).values({
      stored_key: 'stale-key', source_endpoint: 'POST /api/items', request_hash: 'h',
      status: null, body: null, created_at: new Date(Date.now() - 2 * 3_600_000),
    });
    const removed = await sweepStaleIdempotencyHolders(handle.db);
    expect(removed).toBeGreaterThanOrEqual(1);
    const left = await handle.db.select().from(idempotencyKeys);
    expect((left as { stored_key: string }[]).some((r) => r.stored_key === 'stale-key')).toBe(false);
  });
});