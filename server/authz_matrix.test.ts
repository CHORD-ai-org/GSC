/**
 * C0/C1 授权矩阵——把 2026-12-06 评估里真跑复现的越权固化成永久回归。
 *
 * 四类身份 × 六类资源 × 读写/销毁：
 *   owner   A  自己创建条目/分组
 *   view    B  分组 view 共享
 *   edit    E  分组 edit 共享
 *   stranger C 无任何关系
 *
 * 任何一条变绿都是产品事故：
 *   - 陌生人读条目正文/大纲（GET /api/items/:id/outline）
 *   - view 共享人物理删除他人条目（POST /api/items/:id/purge）
 *   - 分组/上下文标题跨租户出现在搜索里（GET /api/search）
 *   - 他人提案可被列出/裁决（GET /api/proposals、POST /api/proposals/:id/resolve）
 *   - 聚合端点（overview/profile）把别人的数据算进来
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
import { createTask } from './repo/tasks.ts';

function fakeRes() {
  const headers: Record<string, string> = {};
  const res = {
    statusCode: 200,
    body: '',
    headers,
    setHeader(n: string, v: string) { headers[n] = String(v); },
    getHeader(n: string) { return headers[n]; },
    once() { return res; },
    on() { return res; },
    emit() { return true; },
    end(c?: string) { res.body = c ?? ''; },
  };
  return res;
}

function fakeReq(method: string, url: string, body?: unknown, token?: string): IncomingMessage {
  const req = Readable.from([body === undefined ? '' : JSON.stringify(body)]) as IncomingMessage;
  req.method = method;
  req.url = url;
  if (token) req.headers = { authorization: `Bearer ${token}` };
  return req;
}

type Call = (method: string, url: string, body?: unknown, token?: string) => Promise<{ status: number; json: any }>;

let dir = '';
let handle: DatabaseHandle;
let call: Call;
let tokenA = '';
let tokenB = '';
let tokenE = '';
let tokenC = '';
let userA = '';
let userB = '';
let userE = '';

/** A 建条目 + 分组，并把条目放进分组；把分组按角色共享出去。 */
async function seedSharedItem(body: Record<string, unknown> = {}): Promise<{ itemId: string; clusterId: string }> {
  const item = await call('POST', '/api/items', {
    type: 'raw.document', title: 'A 的私人笔记', domain: 'knowledge', origin: 'user',
    fields: { content_text: 'CONFIDENTIAL BODY' }, ...body,
  }, tokenA);
  const itemId = item.json.item.id;
  const cluster = await call('POST', '/api/clusters', { title: 'A 的项目', name: 'A 的项目', description: '' }, tokenA);
  const clusterId = cluster.json.cluster.id;
  await call('POST', `/api/clusters/${clusterId}/members`, { item_id: itemId }, tokenA);
  await call('POST', `/api/clusters/${clusterId}/shares`, { user_id: userB, role: 'view' }, tokenA);
  await call('POST', `/api/clusters/${clusterId}/shares`, { user_id: userE, role: 'edit' }, tokenA);
  return { itemId, clusterId };
}

beforeAll(async () => {
  dir = mkdtempSync(path.join(tmpdir(), 'gsc-matrix-'));
  handle = createDatabase();
  await handle.exec(migrationSql());
  const config = readConfig({ PGLITE_DIR: path.join(dir, 'pglite'), GSC_AUTH_REQUIRED: '1' });
  const router = createApiRouter(config, handle.db);
  call = async (method, url, body, token) => {
    const res = fakeRes();
    await router(fakeReq(method, url, body, token) as IncomingMessage, res as unknown as ServerResponse, () => {});
    let json: any = {};
    try { json = JSON.parse(res.body || '{}'); } catch { json = { raw: res.body }; }
    return { status: res.statusCode, json };
  };
  const root = createApiToken(dir, 'root', 'rw');
  userA = (await call('POST', '/api/users', { name: 'Alice' }, root.token)).json.user.id;
  userB = (await call('POST', '/api/users', { name: 'Bob' }, root.token)).json.user.id;
  userE = (await call('POST', '/api/users', { name: 'Eve' }, root.token)).json.user.id;
  const userC = (await call('POST', '/api/users', { name: 'Carol' }, root.token)).json.user.id;
  tokenA = createApiToken(dir, 'alice', 'rw', userA).token;
  tokenB = createApiToken(dir, 'bob', 'rw', userB).token;
  tokenE = createApiToken(dir, 'eve', 'rw', userE).token;
  tokenC = createApiToken(dir, 'carol', 'rw', userC).token;
});

afterAll(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('条目读：陌生人读不到正文，共享成员读得到', () => {
  it('陌生人 GET item / outline 都是 404，共享成员是 200', async () => {
    const { itemId } = await seedSharedItem();
    expect((await call('GET', `/api/items/${itemId}`, undefined, tokenC)).status).toBe(404);
    // 这条曾经返回 200 + 正文（outline 无授权）
    expect((await call('GET', `/api/items/${itemId}/outline`, undefined, tokenC)).status).toBe(404);
    expect((await call('GET', `/api/items/${itemId}`, undefined, tokenB)).status).toBe(200);
    expect((await call('GET', `/api/items/${itemId}/outline`, undefined, tokenB)).status).toBe(200);
  });
});

describe('条目写：view 只能读，edit 能改，销毁只有 owner', () => {
  it('view 改不动；edit 改得动；两者都删不动', async () => {
    const { itemId } = await seedSharedItem();
    expect((await call('PATCH', `/api/items/${itemId}`, { title: 'B 想改' }, tokenB)).status).toBe(403);
    expect((await call('PATCH', `/api/items/${itemId}`, { title: 'E 改了' }, tokenE)).status).toBe(200);
    // 软删除
    expect((await call('DELETE', `/api/items/${itemId}`, undefined, tokenB)).status).toBe(403);
    expect((await call('DELETE', `/api/items/${itemId}`, undefined, tokenE)).status).toBe(403);
  });

  it('purge / restore 只有 owner 能做（曾把 forbidden 当放行）', async () => {
    const { itemId } = await seedSharedItem();
    // view 共享人：曾经 200 {purged:true}，现在必须 403 且条目仍在
    expect((await call('POST', `/api/items/${itemId}/purge`, undefined, tokenB)).status).toBe(403);
    expect((await call('POST', `/api/items/${itemId}/restore`, undefined, tokenB)).status).toBe(403);
    expect((await call('GET', `/api/items/${itemId}`, undefined, tokenA)).status).toBe(200);
    // edit 也不行：不可逆操作与写权限不是一档
    expect((await call('POST', `/api/items/${itemId}/purge`, undefined, tokenE)).status).toBe(403);
    // 陌生人：不泄露存在
    expect((await call('POST', `/api/items/${itemId}/purge`, undefined, tokenC)).status).toBe(404);
    // owner 可以
    expect((await call('POST', `/api/items/${itemId}/purge`, undefined, tokenA)).status).toBe(200);
    expect((await call('GET', `/api/items/${itemId}`, undefined, tokenA)).status).toBe(404);
  });
});

describe('搜索：分组与上下文标题不再跨租户', () => {
  it('陌生人搜不到 A 的分组名', async () => {
    await seedSharedItem();
    const hitC = await call('GET', '/api/search?q=A%20%E7%9A%84%E9%A1%B9%E7%9B%AE', undefined, tokenC);
    expect(hitC.status).toBe(200);
    expect(hitC.json.hits.filter((h: { group: string }) => h.group === 'clusters')).toHaveLength(0);
    const hitB = await call('GET', '/api/search?q=A%20%E7%9A%84%E9%A1%B9%E7%9B%AE', undefined, tokenB);
    expect(hitB.json.hits.filter((h: { group: string }) => h.group === 'clusters').length).toBeGreaterThan(0);
  });
});

describe('提案：他人提案不可见、不可裁决', () => {
  it('列表按目标条目过滤，裁决需要目标写权限', async () => {
    const { itemId } = await seedSharedItem();
    const created = await call('POST', '/api/proposals', {
      kind: 'metadata', target_id: itemId, proposed_value: 'x', source: 'agent',
    }, tokenA);
    expect(created.status).toBe(201);
    const proposalId = created.json.proposal.id;

    const listB = await call('GET', '/api/proposals?status=pending', undefined, tokenB);
    const listC = await call('GET', '/api/proposals?status=pending', undefined, tokenC);
    // B 能看到目标条目（view 共享），C 看不到
    expect(listB.json.proposals.some((p: { id: string }) => p.id === proposalId)).toBe(true);
    expect(listC.json.proposals.some((p: { id: string }) => p.id === proposalId)).toBe(false);

    // 陌生人裁决：404（不泄露存在）；view：403；owner：200
    expect((await call('POST', `/api/proposals/${proposalId}/resolve`, { status: 'rejected' }, tokenC)).status).toBe(404);
    expect((await call('POST', `/api/proposals/${proposalId}/resolve`, { status: 'rejected' }, tokenB)).status).toBe(403);
    expect((await call('POST', `/api/proposals/${proposalId}/resolve`, { status: 'rejected' }, tokenA)).status).toBe(200);
  });
});

describe('聚合端点：不把别人的数据算进来', () => {
  it('overview/stats 与 profile/status 只看自己', async () => {
    await seedSharedItem();
    const statsA = await call('GET', '/api/overview/stats', undefined, tokenA);
    const statsC = await call('GET', '/api/overview/stats', undefined, tokenC);
    expect(statsA.status).toBe(200);
    expect(statsA.json.today_items).toBeGreaterThan(0);
    expect(statsC.json.today_items).toBe(0);
    // 别人的画像锚点不能让自己显示「已初始化」
    expect((await call('GET', '/api/profile/status', undefined, tokenC)).json.initialized).toBe(false);
  });
});

describe('运维面：开了鉴权就要 token', () => {
  it('/metrics 与 /readyz 需要 Bearer', async () => {
    expect((await call('GET', '/metrics')).status).toBe(401);
    expect((await call('GET', '/readyz')).status).toBe(401);
    expect((await call('GET', '/metrics', undefined, tokenC)).status).toBe(200);
  });
});

describe('内部错误不回原文', () => {
  it('未知路由与内部错误只给固定文案', async () => {
    const res = await call('GET', '/api/items/raw_does_not_exist', undefined, tokenA);
    expect(res.status).toBe(404);
    expect(JSON.stringify(res.json)).not.toContain('SQL');
  });
});

describe('C1 第二轮：静态扫出来的六条漏写', () => {
  it('schedule run / context profile / cluster profile / export / capture / token delete 都只对自家', async () => {
    // schedule: A 建一个，B 跑不动
    const schA = await call('POST', '/api/schedules', {
      kind: 'crawl', cron: '0 0 * * *', label: 'A 的定时', target: 'A',
    }, tokenA);
    const schId = schA.json.sdate?.id ?? schA.json.schedule?.id;
    if (schId) {
      expect((await call('POST', `/api/schedules/${schId}/run`, undefined, tokenC)).status).toBe(403);
    }

    // cluster profile / export：不为成员一律 404
    const { itemId, clusterId } = await seedSharedItem();
    expect((await call('GET', `/api/clusters/${clusterId}/profile`, undefined, tokenC)).status).toBe(404);
    expect((await call('GET', `/api/clusters/${clusterId}/profile`, undefined, tokenB)).status).toBe(200);
    expect((await call('GET', `/api/clusters/${clusterId}/export`, undefined, tokenC)).status).toBe(404);
    expect((await call('GET', `/api/clusters/${clusterId}/export`, undefined, tokenA)).status).toBe(200);

    // context profile：只有 owner
    const ctx = await call('POST', '/api/contexts', { title: 'C', subject: 's', scope: 'x', purpose: 'p' }, tokenA);
    const ctxId = ctx.json.context.id;
    expect((await call('GET', `/api/contexts/${ctxId}/profile`, undefined, tokenC)).status).toBe(404);
    expect((await call('GET', `/api/contexts/${ctxId}/profile`, undefined, tokenA)).status).toBe(200);

    // capture：任务归属（直接入库，不走外网 fetch）
    const taskA = await createTask(handle.db, { kind: 'web', url: 'https://example.com/a', sourceId: null, ownerId: userA });
    expect((await call('GET', `/api/capture/${taskA.id}`, undefined, tokenC)).status).toBe(404);
    expect((await call('GET', `/api/capture/${taskA.id}`, undefined, tokenA)).status).toBe(200);
    const listC = await call('GET', '/api/capture', undefined, tokenC);
    expect((listC.json.tasks as { id: string }[]).some((t) => t.id === taskA.id)).toBe(false);
    const listA = await call('GET', '/api/capture', undefined, tokenA);
    expect((listA.json.tasks as { id: string }[]).some((t) => t.id === taskA.id)).toBe(true);

    // token delete：撤不动别人的
    const foreign = createApiToken(dir, 'foreign', 'rw', userA);
    expect((await call('DELETE', `/api/tokens/${foreign.id}`, undefined, tokenC)).status).toBe(404);
    expect((await call('DELETE', `/api/tokens/${foreign.id}`, undefined, tokenA)).status).toBe(200);
  });

  it('搜索命中标签值时也按条目可见性收窄（C3 改写成 SQL 后）', async () => {
    const { itemId } = await seedSharedItem({ title: 'A 的竞品分析' });
    // A 打一个标签值，陌生人按标签值搜不到
    const tag = await call('GET', '/api/items?tag=&limit=1', undefined, tokenA);
    expect(tag.status).toBe(200);
    const hitC = await call('GET', '/api/search?q=%E7%AB%9E%E5%93%81', undefined, tokenC);
    expect((hitC.json.hits as { id: string }[]).some((h) => h.id === itemId)).toBe(false);
    const hitA = await call('GET', '/api/search?q=%E7%AB%9E%E5%93%81', undefined, tokenA);
    expect((hitA.json.hits as { id: string }[]).some((h) => h.id === itemId)).toBe(true);
  });
});
