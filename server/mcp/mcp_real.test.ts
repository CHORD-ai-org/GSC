import { describe, expect, it } from 'vitest';
import { Readable } from 'node:stream';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createDatabase } from '../persistence/client.ts';
import type { Database } from '../persistence/client.ts';
import { migrationSql } from '../persistence/migrate.ts';
import { readConfig } from '../config.ts';
import { createApiRouter } from '../router.ts';
import { createItem } from '../repo/items.ts';
import { createUser } from '../repo/users.ts';
import { listProposals } from '../repo/proposals.ts';
import { createMcpHandler } from './index.ts';

/** 真链适配器：fetchImpl 直接打进真实 createApiRouter（零 mock——v1 别名同步被真证）。 */
function routerFetch(cfg: ReturnType<typeof readConfig>, db: Database) {
  const router = createApiRouter(cfg, db);
  return async (url: unknown, init?: RequestInit): Promise<Response> => {
    const u = new URL(String(url));
    const res = {
      statusCode: 200, body: '', headers: {} as Record<string, string>,
      setHeader(k: string, v: string) { res.headers[k] = v; },
      end(c?: string) { res.body = c ?? ''; },
    };
    const req = Readable.from([String(init?.body ?? '')]) as IncomingMessage;
    req.method = (init?.method as string) ?? 'GET';
    req.url = u.pathname + u.search;
    req.headers = { 'content-type': 'application/json' };
    await router(req, res as unknown as ServerResponse, () => {});
    return new Response(res.body || '{}', { status: res.statusCode, headers: { 'content-type': 'application/json' } });
  };
}

describe('AGENTS_ACCESS MA-1：MCP 真链（×真实 router，v1 别名真证）', () => {
  it('gsc_list_chunks / gsc_search / gsc_get_user_profile 走真路由出真数据', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'gsc-mcp-real-'));
    try {
      const handle = createDatabase();
      await handle.exec(migrationSql());
      await createUser(handle.db, 'Ceaser');
      await createItem(handle.db, { type: 'raw.document', title: 'kubernetes 笔记', domain: 'user', origin: 'user', fields: { content_text: 'k8s 部署记录' } });
      const cfg = readConfig({ PGLITE_DIR: path.join(dir, 'p') });
      const call = createMcpHandler(routerFetch(cfg, handle.db) as unknown as typeof fetch, 'http://test', 'tok');

      const list = (await call({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'gsc_list_chunks', arguments: {} } })) as { result: { content: { text: string }[] } };
      const items = JSON.parse(list.result.content[0].text).items as { title: string }[];
      expect(items.some((i) => i.title === 'kubernetes 笔记')).toBe(true);

      const search = (await call({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'gsc_search', arguments: { q: 'kubernetes' } } })) as { result: { content: { text: string }[] } };
      expect(search.result.content[0].text).toContain('kubernetes 笔记');

      const prof = (await call({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'gsc_get_user_profile', arguments: {} } })) as { result: { content: { text: string }[] } };
      expect(JSON.parse(prof.result.content[0].text).ok).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('gsc_propose 真写 pending 提案（人裁决前不落库）', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'gsc-mcp-real2-'));
    try {
      const handle = createDatabase();
      await handle.exec(migrationSql());
      await createUser(handle.db, 'Ceaser');
      const item = await createItem(handle.db, { type: 'raw.document', title: '架构笔记', domain: 'user', origin: 'user', fields: {} });
      const cfg = readConfig({ PGLITE_DIR: path.join(dir, 'p') });
      const call = createMcpHandler(routerFetch(cfg, handle.db) as unknown as typeof fetch, 'http://test', 'tok');
      const res = (await call({
        jsonrpc: '2.0', id: 4, method: 'tools/call',
        params: { name: 'gsc_propose', arguments: { kind: 'semantic_name', target_id: item.id, proposed_value: '架构笔记 v2', rationale: '更具体' } },
      })) as { result: { content: { text: string }[] } };
      expect(JSON.parse(res.result.content[0].text).ok).toBe(true);
      const pending = await listProposals(handle.db, 'pending');
      expect(pending.some((p) => p.kind === 'semantic_name' && p.proposed_value === '架构笔记 v2')).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('MA-2：gsc_get_cluster 返回画像投影（四问+boundary 契约件）', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'gsc-mcp-real3-'));
    try {
      const handle = createDatabase();
      await handle.exec(migrationSql());
      await createUser(handle.db, 'Ceaser');
      const item = await createItem(handle.db, { type: 'raw.document', title: 'GoatBed 调研', domain: 'user', origin: 'user', fields: {} });
      const { createCluster, addClusterMember } = await import('../repo/clusters.ts');
      const cl = await createCluster(handle.db, { title: 'GoatBed 智能床垫', description: '产品线资料' });
      await addClusterMember(handle.db, cl.id, item.id);
      const cfg = readConfig({ PGLITE_DIR: path.join(dir, 'p') });
      const call = createMcpHandler(routerFetch(cfg, handle.db) as unknown as typeof fetch, 'http://test', 'tok');
      const res = (await call({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'gsc_get_cluster', arguments: { id: cl.id } } })) as { result: { content: { text: string }[] } };
      const profile = JSON.parse(res.result.content[0].text).profile;
      expect(profile.title).toBe('GoatBed 智能床垫');
      expect(profile.four_asks.info).toContain('产品线资料');
      expect(profile.four_asks.position.note).toBe('no_confirmed_tags'); // 仅 confirmed 可断言
      expect(profile.boundary.coverage.absent.length).toBeGreaterThan(0); // 答不了的如实标注
      expect(profile.boundary.freshness).toHaveProperty('stale');
      expect(profile.members.some((m: { title: string }) => m.title === 'GoatBed 调研')).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
