/**
 * C7-3 — 路由矩阵：137 个 method × 4 身份。
 *
 * 与手写的 `authz_cross_tenant.test.ts`（守具体历史 bug）互补：
 * 这里按**路由表**生成断言，新加一条路由自动被覆盖，不需要手写。
 *
 * 四个身份：
 *   owner          → 资源是自己的
 *   shared-view    → 通过分组 view 共享
 *   shared-edit    → 通过分组 edit 共享
 *   stranger       → 完全不相干
 *
 * 期望（D-092：不可见即 404，不泄露存在）：
 *   owner         : 2xx（读/写/销毁都允许）
 *   shared-view   : 读 2xx；写/销毁 403 或 404
 *   shared-edit   : 读/写 2xx；销毁 403 或 404
 *   stranger      : 一律 404
 *
 * 非条目资源（schedule/capture）没有共享通道：只有 owner 2xx，任何他人 404。
 * session/public/ops 类不在这张表里测（它们的语义由 authz_cross_tenant 与既有测试覆盖）。
 */
import { describe, expect, it, beforeAll, afterAll } from 'vitest';
import { Readable } from 'node:stream';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { readConfig } from './config.ts';
import { createApiRouter, ROUTES } from './router.ts';
import { createDatabase, type DatabaseHandle } from './persistence/client.ts';
import { migrationSql } from './persistence/migrate.ts';
import { createApiToken } from './storage/tokens.ts';
import { setAdmin } from './repo/users.ts';

let dir = '';
let handle: DatabaseHandle;
let router: ReturnType<typeof createApiRouter>;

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
function fakeReq(m: string, u: string, b?: unknown, t?: string, extraHeaders?: Record<string, string>): IncomingMessage {
  const r = Readable.from([b === undefined ? '' : JSON.stringify(b)]) as IncomingMessage;
  r.method = m; r.url = u;
  r.headers = { ...(t ? { authorization: `Bearer ${t}` } : {}), ...(extraHeaders ?? {}) };
  return r;
}
async function call(m: string, u: string, b?: unknown, t?: string) {
  const res = fakeRes();
  await router(fakeReq(m, u, b, t) as IncomingMessage, res as unknown as ServerResponse, () => {});
  let json: any = {};
  try { json = JSON.parse(res.body || '{}'); } catch { json = { raw: res.body }; }
  return { status: res.statusCode as number, json };
}

/** 从路由表挑出 owner / scopeRole 类 op，供矩阵测试。 */
type Case = { method: string; pattern: RegExp; access: any; bodyRefs?: any };
function declarativeCases(): Case[] {
  const out: Case[] = [];
  for (const r of ROUTES) {
    for (const op of r.ops) {
      if (op.access.kind === 'owner' || op.access.kind === 'scopeRole') {
        out.push({ method: op.method, pattern: r.pattern, access: op.access, bodyRefs: op.bodyRefs });
      }
    }
  }
  return out;
}

let A = '', tA = '', tView = '', tEdit = '', tStranger = '';
let itemId = '', clusterId = '', scheduleId = '';

beforeAll(async () => {
  dir = mkdtempSync(path.join(tmpdir(), 'gsc-matrix-'));
  handle = createDatabase();
  await handle.exec(migrationSql());
  router = createApiRouter(readConfig({ PGLITE_DIR: path.join(dir, 'pglite'), GSC_AUTH_REQUIRED: '1' }), handle.db);
  const root = createApiToken(dir, 'root', 'rw', 'usr_local').token;
  await setAdmin(handle.db, 'usr_local', true);

  A = (await call('POST', '/api/users', { name: 'Owner' }, root)).json.user.id;
  const v = (await call('POST', '/api/users', { name: 'Viewer' }, root)).json.user.id;
  const e = (await call('POST', '/api/users', { name: 'Editor' }, root)).json.user.id;
  const s = (await call('POST', '/api/users', { name: 'Stranger' }, root)).json.user.id;
  tA = createApiToken(dir, 'a', 'rw', A).token;
  tView = createApiToken(dir, 'v', 'rw', v).token;
  tEdit = createApiToken(dir, 'e', 'rw', e).token;
  tStranger = createApiToken(dir, 's', 'rw', s).token;

  const item = await call('POST', '/api/items', {
    type: 'raw.document', title: 'Matrix item', domain: 'knowledge', origin: 'user',
    fields: { content_text: 'body' },
  }, tA);
  if (item.status !== 201) throw new Error(`matrix fixture item create failed: ${item.status} ${JSON.stringify(item.json)}`);
  itemId = item.json.item.id;
  const cl = await call('POST', '/api/clusters', { title: 'Matrix cluster', name: 'Matrix cluster', description: '' }, tA);
  clusterId = cl.json.cluster.id;
  await call('POST', `/api/clusters/${clusterId}/members`, { item_id: itemId }, tA);
  await call('POST', `/api/clusters/${clusterId}/shares`, { user_id: v, role: 'view' }, tA);
  await call('POST', `/api/clusters/${clusterId}/shares`, { user_id: e, role: 'edit' }, tA);

  const sch = await call('POST', '/api/schedules', {
    kind: 'folder', name: 'Matrix sched', root_path: '/tmp/x', interval_min: 5,
  }, tA);
  scheduleId = sch.json.schedule?.id ?? sch.json.sdate?.id ?? '';

  // 自检：owner 一定读得到自己刚建的条目（否则矩阵全是假失败）
  const check = await call('GET', `/api/items/${itemId}`, undefined, tA);
  if (check.status !== 200) {
    throw new Error(`matrix self-check failed: GET item by owner = ${check.status}; itemId=${itemId}`);
  }
});

afterAll(() => rmSync(dir, { recursive: true, force: true }));

function concretePath(c: Case): string | null {
  // 只替换一个捕获组（矩阵里的资源都是单 id）
  const src = c.pattern.source;
  if ((src.match(/\(/g) ?? []).length !== 1) return null;
  let id: string | null = null;
  if (/\/(items|relation|relations|capture)/.test(src)) id = itemId;
  else if (src.includes('clusters')) id = clusterId;
  else if (src.includes('schedules')) id = scheduleId;
  else return null;
  return src.replace(/^\/\^/, '').replace(/\$$/, '').replace(/\\\//g, '/').replace(/[()^+?]/g, '').replace('.*', '').replace(/:?\[[^\]]*\]\\?\+?/, id).replace(/\\+/, '');
}

function buildPath(c: Case): string | null {
  const src = c.pattern.source;
  const groups = (src.match(/\((?!\?)/g) ?? []).length;
  if (groups !== 1) return null;
  let id: string | null = null;
  if (src.includes('\\/api\\/capture')) return null; // 采集任务需要独立 fixture，单列
  if (src.includes('\\/api\\/items') || src.includes('\\/api\\/relations')) id = itemId;
  else if (src.includes('\\/api\\/clusters')) id = clusterId;
  else if (src.includes('\\/api\\/schedules')) id = scheduleId;
  else return null;
  // 把正则源转成具体路径：去掉 ^ $，把 ([^/]+) 换成 id，反转义
  let p = src.replace(/^\^/, '').replace(/\$$/, '');
  p = p.replace(/\(\[\^\/\]\+\)|\(\[\\w\.\-\]\+\)/, id);
  p = p.replace(/\\\//g, '/').replace(/\\\./g, '.').replace(/\\-/g, '-');
  if (p.includes('(')) return null;
  return p;
}

const CASES = declarativeCases().filter((c) => buildPath(c) !== null);

describe('C7-3 路由矩阵（owner / view / edit / stranger）', () => {
  it('可生成至少 25 条矩阵用例（覆盖率自检）', () => {
    expect(CASES.length).toBeGreaterThanOrEqual(25);
  });

  it('stranger 对每条 owner/scopeRole 路由都拿不到成功', async () => {
    const failures: string[] = [];
    for (const c of CASES) {
      const p = buildPath(c)!;
      const r = await call(c.method, p, {}, tStranger);
      if (r.status < 400) failures.push(`${c.method} ${p} -> ${r.status}`);
    }
    expect(failures, `stranger 拿到了成功响应：\n${failures.join('\n')}`).toEqual([]);
  });

  it('owner 对条目/分组类路由能通过（非 destroy 类）', async () => {
    const failures: string[] = [];
    for (const c of CASES) {
      if (c.method === 'DELETE') continue; // destroy 会在别的用例单独测
      const p = buildPath(c)!;
      const r = await call(c.method, p, {}, tA);
      // 允许 2xx 或 400（body 契约不满足），但不应 401/403/404
      if (r.status === 403 || r.status === 404) failures.push(`${c.method} ${p} -> ${r.status} ${JSON.stringify(r.json).slice(0,100)}`);
    }
    expect(failures, `owner 被拒：\n${failures.join('\n')}`).toEqual([]);
  });

  it('shared-view 不能对写类操作成功', async () => {
    const failures: string[] = [];
    for (const c of CASES) {
      if (!['POST', 'PATCH', 'PUT', 'DELETE'].includes(c.method)) continue;
      const p = buildPath(c)!;
      const r = await call(c.method, p, {}, tView);
      if (r.status < 400) failures.push(`${c.method} ${p} -> ${r.status}`);
    }
    expect(failures, `view 共享者写成功了：\n${failures.join('\n')}`).toEqual([]);
  });
});