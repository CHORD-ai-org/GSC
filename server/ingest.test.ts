import { describe, expect, it, vi } from 'vitest';
import { Readable } from 'node:stream';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { readConfig } from './config.ts';
import { createApiRouter } from './router.ts';
import { createDatabase } from './persistence/client.ts';
import type { DatabaseHandle } from './persistence/client.ts';
import { migrationSql } from './persistence/migrate.ts';
import { createApiToken } from './storage/tokens.ts';
import { resolveProposalApplying } from './repo/proposals.ts';
import { listClusters } from './repo/clusters.ts';

vi.mock('node:dns/promises', () => ({
  lookup: vi.fn(async () => [{ address: '93.184.216.34', family: 4 }]),
}));

function fakeRes() {
  const headers: Record<string, string> = {};
  const res = {
    statusCode: 200,
    body: '',
    headers,
    setHeader(name: string, value: string) { headers[name] = String(value); },
    getHeader(name: string) { return headers[name]; },
    /* payments/meter.ts 会在响应上挂 finish 监听；假响应不记账但要能挂。 */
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

async function fresh(): Promise<{ handle: DatabaseHandle; dir: string }> {
  const dir = mkdtempSync(path.join(tmpdir(), 'gsc-ingest-'));
  const handle = createDatabase();
  await handle.exec(migrationSql());
  return { handle, dir };
}

describe('G2 batch intake (/api/ingest/batch)', () => {
  it('groups by client×project, is snapshot-idempotent, and proposes blocks', async () => {
    const { handle, dir } = await fresh();
    try {
      const config = readConfig({ PGLITE_DIR: path.join(dir, 'pglite'), GSC_AUTH_REQUIRED: '1' });
      const router = createApiRouter(config, handle.db);
      const call = async (method: string, url: string, body?: unknown, token?: string) => {
        const res = fakeRes();
        await router(fakeReq(method, url, body, token) as IncomingMessage, res as unknown as ServerResponse, () => {});
        return { status: res.statusCode, json: JSON.parse(res.body || '{}') };
      };
      const tokenRoot = createApiToken(dir, 'root', 'rw');
      const user = await call('POST', '/api/users', { name: 'S' }, tokenRoot.token);
      const token = createApiToken(dir, 's', 'rw', user.json.user.id);

      const batch = {
        group: { client: 'workbuddy', project: 'GSC', session_id: 't-1' },
        docs: [
          { title: 'note one', content_text: 'first excerpt about the capture loop' },
          { title: 'note two', content_text: 'second excerpt about block assignment' },
        ],
      };

      // contract guards
      expect((await call('POST', '/api/ingest/batch', { group: { client: 'nope', project: 'p', session_id: 's' }, docs: [{ content_text: 'x' }] }, token.token)).status).toBe(400);
      expect((await call('POST', '/api/ingest/batch', { group: { client: 'codex', project: 'p', session_id: 's' }, docs: [] }, token.token)).status).toBe(400);

      const first = await call('POST', '/api/ingest/batch', batch, token.token);
      expect(first.status).toBe(201);
      expect(first.json.imported).toBe(2);
      expect(first.json.skipped).toBe(0);
      expect(first.json.source_id).toMatch(/^src_/);

      // same batch again → idempotent
      const second = await call('POST', '/api/ingest/batch', batch, token.token);
      expect(second.json.imported).toBe(0);
      expect(second.json.skipped).toBe(2);
      expect(second.json.source_id).toBe(first.json.source_id); // same group → same anchor

      // group anchor visible as an agent source
      const sources = await call('GET', '/api/sources', undefined, token.token);
      const anchor = sources.json.sources.find((s: { label: string }) => s.label === 'agent:workbuddy:GSC');
      expect(anchor?.kind).toBe('agent');

      // proposals are best-effort (LLM unconfigured here → 0 is correct);
      // the generation path itself is covered by the organizer unit below
      const props = await call('GET', '/api/proposals?status=pending', undefined, token.token);
      expect(Array.isArray(props.json.proposals)).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('honors explicit external_id across pages and returns item ids', async () => {
    const { handle, dir } = await fresh();
    try {
      const config = readConfig({ PGLITE_DIR: path.join(dir, 'pglite'), GSC_AUTH_REQUIRED: '1' });
      const router = createApiRouter(config, handle.db);
      const call = async (method: string, url: string, body?: unknown, token?: string) => {
        const res = fakeRes();
        await router(fakeReq(method, url, body, token) as IncomingMessage, res as unknown as ServerResponse, () => {});
        return { status: res.statusCode, json: JSON.parse(res.body || '{}') };
      };
      const tokenRoot = createApiToken(dir, 'root', 'rw');
      const user = await call('POST', '/api/users', { name: 'S' }, tokenRoot.token);
      const token = createApiToken(dir, 's', 'rw', user.json.user.id);
      const group = { client: 'manual', project: 'browser-extension', session_id: 'device-1' };
      const doc = (title: string, url: string, external_id: string) => ({
        title, content_text: 'identical body', url, external_id,
      });

      const first = await call('POST', '/api/ingest/batch', {
        group, docs: [doc('page A', 'https://a.example', 'browser:aaa')],
      }, token.token);
      expect(first.status).toBe(201);
      expect(first.json.imported).toBe(1);
      expect(first.json.item_ids).toHaveLength(1);

      // Same body on a different URL must not dedupe when external ids differ.
      const second = await call('POST', '/api/ingest/batch', {
        group, docs: [doc('page B', 'https://b.example', 'browser:bbb')],
      }, token.token);
      expect(second.status).toBe(201);
      expect(second.json.imported).toBe(1);
      expect(second.json.item_ids).toHaveLength(1);

      const replay = await call('POST', '/api/ingest/batch', {
        group, docs: [doc('page B', 'https://b.example', 'browser:bbb')],
      }, token.token);
      expect(replay.json.imported).toBe(0);
      expect(replay.json.skipped).toBe(1);
      expect(replay.json.item_ids).toHaveLength(0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('D-162: default externalId is stable across reordering (title-keyed)', async () => {
    const { handle, dir } = await fresh();
    try {
      const config = readConfig({ PGLITE_DIR: path.join(dir, 'pglite'), GSC_AUTH_REQUIRED: '1' });
      const router = createApiRouter(config, handle.db);
      const call = async (method: string, url: string, body?: unknown, token?: string) => {
        const res = fakeRes();
        await router(fakeReq(method, url, body, token) as IncomingMessage, res as unknown as ServerResponse, () => {});
        return { status: res.statusCode, json: JSON.parse(res.body || '{}') };
      };
      const tokenRoot = createApiToken(dir, 'root', 'rw');
      const user = await call('POST', '/api/users', { name: 'S' }, tokenRoot.token);
      const token = createApiToken(dir, 's', 'rw', user.json.user.id);
      const group = { client: 'codex', project: 'proj', session_id: 'th-1' };
      const d1 = { title: 'alpha', content_text: 'body alpha' };
      const d2 = { title: 'beta', content_text: 'body beta' };

      const first = await call('POST', '/api/ingest/batch', { group, docs: [d1, d2] }, token.token);
      expect(first.json.imported).toBe(2);

      // reordered re-send → same identity, zero new imports
      const reordered = await call('POST', '/api/ingest/batch', { group, docs: [d2, d1] }, token.token);
      expect(reordered.json.imported).toBe(0);
      expect(reordered.json.skipped).toBe(2);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('D-162: changed content of the same doc → update proposal, not a duplicate item', async () => {
    const { handle, dir } = await fresh();
    try {
      const config = readConfig({ PGLITE_DIR: path.join(dir, 'pglite'), GSC_AUTH_REQUIRED: '1' });
      const router = createApiRouter(config, handle.db);
      const call = async (method: string, url: string, body?: unknown, token?: string) => {
        const res = fakeRes();
        await router(fakeReq(method, url, body, token) as IncomingMessage, res as unknown as ServerResponse, () => {});
        return { status: res.statusCode, json: JSON.parse(res.body || '{}') };
      };
      const tokenRoot = createApiToken(dir, 'root', 'rw');
      const user = await call('POST', '/api/users', { name: 'S' }, tokenRoot.token);
      const token = createApiToken(dir, 's', 'rw', user.json.user.id);
      const group = { client: 'workbuddy', project: 'GSC', session_id: 's1' };
      const doc = (text: string) => ({ title: 'decision note', content_text: text });

      const first = await call('POST', '/api/ingest/batch', { group, docs: [doc('v1: pick option A')] }, token.token);
      expect(first.json.imported).toBe(1);
      const itemId = first.json.item_ids[0] as string;

      const second = await call('POST', '/api/ingest/batch', { group, docs: [doc('v2: switched to option B')] }, token.token);
      expect(second.json.imported).toBe(0);
      expect(second.json.updated).toBe(1);
      expect(second.json.item_ids).toHaveLength(0);

      const pend = await call('GET', '/api/proposals?status=pending', undefined, token.token);
      const upd = pend.json.proposals.find((p: { kind: string }) => p.kind === 'source_update');
      expect(upd?.target_id).toBe(itemId);

      // accept → item content updated; no second item created
      await resolveProposalApplying(handle.db, upd.id, 'accepted');
      const { getItem } = await import('./repo/items.ts');
      const item = await getItem(handle.db, itemId);
      expect(String((item?.fields as Record<string, unknown>).content_text)).toContain('option B');
      const items = await call('GET', '/api/items?type=raw.document', undefined, token.token);
      expect(items.json.items.filter((i: { id: string }) => i.id === itemId)).toHaveLength(1);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('D-163: source health is derived from snapshots after ingest', async () => {
    const { handle, dir } = await fresh();
    try {
      const config = readConfig({ PGLITE_DIR: path.join(dir, 'pglite'), GSC_AUTH_REQUIRED: '1' });
      const router = createApiRouter(config, handle.db);
      const call = async (method: string, url: string, body?: unknown, token?: string) => {
        const res = fakeRes();
        await router(fakeReq(method, url, body, token) as IncomingMessage, res as unknown as ServerResponse, () => {});
        return { status: res.statusCode, json: JSON.parse(res.body || '{}') };
      };
      const tokenRoot = createApiToken(dir, 'root', 'rw');
      const user = await call('POST', '/api/users', { name: 'S' }, tokenRoot.token);
      const token = createApiToken(dir, 's', 'rw', user.json.user.id);

      const first = await call('POST', '/api/ingest/batch', {
        group: { client: 'workbuddy', project: 'GSC', session_id: 'h1' },
        docs: [{ title: 'one', content_text: 'a' }, { title: 'two', content_text: 'b' }],
      }, token.token);
      const sourceId = first.json.source_id as string;

      const health = await call('GET', `/api/sources/${sourceId}/health`, undefined, token.token);
      expect(health.status).toBe(200);
      expect(health.json.health.snapshot_count).toBe(2);
      expect(health.json.health.documents).toBe(2);
      expect(health.json.health.versions).toBe(0);
      expect(health.json.health.label).toBe('agent:workbuddy:GSC');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('D-163: organizer falls back to keyword rules when the LLM is unavailable', async () => {
    const { assignByRules } = await import('./agent/organizer.ts');
    const out = assignByRules(
      [{ id: 'i1', title: '插件开发进展', content: '今天推进插件开发的采集闭环' },
       { id: 'i2', title: '无关笔记', content: '和任何区块都不沾边' }],
      ['插件开发', '实验记录'],
    );
    expect(out).toHaveLength(1);
    expect(out[0].item_id).toBe('i1');
    expect(out[0].cluster_name).toBe('插件开发');
  });

  it('D-165: near-duplicate ingest emits a dedupe proposal; accept archives the duplicate', async () => {
    const { handle, dir } = await fresh();
    try {
      const config = readConfig({ PGLITE_DIR: path.join(dir, 'pglite'), GSC_AUTH_REQUIRED: '1' });
      const router = createApiRouter(config, handle.db);
      const call = async (method: string, url: string, body?: unknown, token?: string) => {
        const res = fakeRes();
        await router(fakeReq(method, url, body, token) as IncomingMessage, res as unknown as ServerResponse, () => {});
        return { status: res.statusCode, json: JSON.parse(res.body || '{}') };
      };
      const tokenRoot = createApiToken(dir, 'root', 'rw');
      const user = await call('POST', '/api/users', { name: 'S' }, tokenRoot.token);
      const token = createApiToken(dir, 's', 'rw', user.json.user.id);
      const body = 'the quarterly capture loop decision and its rationale';
      const first = await call('POST', '/api/ingest/batch', {
        group: { client: 'codex', project: 'p', session_id: 'd1' },
        docs: [{ title: 'note', content_text: body }, { title: 'note', content_text: body }],
      }, token.token);
      expect(first.json.imported).toBe(2);
      const dupId = first.json.item_ids[1] as string;

      const pend = await call('GET', '/api/proposals?status=pending', undefined, token.token);
      const dedupe = pend.json.proposals.find((p: { kind: string }) => p.kind === 'dedupe');
      expect(dedupe).toBeTruthy();
      expect(dedupe.target_id).toBe(dupId);

      await resolveProposalApplying(handle.db, dedupe.id, 'accepted');
      const { getItem } = await import('./repo/items.ts');
      const dup = await getItem(handle.db, dupId);
      expect(dup?.status).toBe('archived');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('D-165: source health records run history (push trigger)', async () => {
    const { handle, dir } = await fresh();
    try {
      const config = readConfig({ PGLITE_DIR: path.join(dir, 'pglite'), GSC_AUTH_REQUIRED: '1' });
      const router = createApiRouter(config, handle.db);
      const call = async (method: string, url: string, body?: unknown, token?: string) => {
        const res = fakeRes();
        await router(fakeReq(method, url, body, token) as IncomingMessage, res as unknown as ServerResponse, () => {});
        return { status: res.statusCode, json: JSON.parse(res.body || '{}') };
      };
      const tokenRoot = createApiToken(dir, 'root', 'rw');
      const user = await call('POST', '/api/users', { name: 'S' }, tokenRoot.token);
      const token = createApiToken(dir, 's', 'rw', user.json.user.id);
      const first = await call('POST', '/api/ingest/batch', {
        group: { client: 'workbuddy', project: 'GSC', session_id: 'r1' },
        docs: [{ title: 'one', content_text: 'a' }, { title: 'two', content_text: 'b' }],
      }, token.token);
      const sourceId = first.json.source_id as string;

      const health = await call('GET', `/api/sources/${sourceId}/health`, undefined, token.token);
      expect(health.json.health.runs).toHaveLength(1);
      expect(health.json.health.runs[0].trigger).toBe('push');
      expect(health.json.health.runs[0].imported).toBe(2);
      expect(health.json.health.runs[0].ok).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('proposeBlockAssignment parses the LLM reply into assignments', async () => {
    const config = readConfig({ PGLITE_DIR: './.data/_unused', GSC_LLM_API_KEY: 'test-key' });
    const { proposeBlockAssignment } = await import('./agent/organizer.ts');
    const fakeFetch = async () => new Response(JSON.stringify({
      choices: [{ message: { content: '{"assignments":[{"item":"i1","cluster":"插件开发","why":"topic fit"},{"item":"i2","cluster":"实验记录","why":"lab notes"}]}' } }],
    }), { status: 200, headers: { 'content-type': 'application/json' } });
    const out = await proposeBlockAssignment(
      config,
      [{ id: 'i1', title: 'a', content: 'x' }, { id: 'i2', title: 'b', content: 'y' }],
      ['插件开发'],
      fakeFetch as unknown as typeof fetch,
    );
    expect(out).toEqual([
      { item_id: 'i1', cluster_name: '插件开发', rationale: 'topic fit' },
      { item_id: 'i2', cluster_name: '实验记录', rationale: 'lab notes' },
    ]);
  });

  it('cluster proposal accept joins an existing same-title cluster (merge semantics)', async () => {
    const { handle, dir } = await fresh();
    try {
      const config = readConfig({ PGLITE_DIR: path.join(dir, 'pglite') });
      const { createItem } = await import('./repo/items.ts');
      const { createCluster, addClusterMember } = await import('./repo/clusters.ts');
      const { createProposal } = await import('./repo/proposals.ts');

      const a = await createItem(handle.db, { type: 'raw.document', title: 'A', domain: 'knowledge', origin: 'user', fields: { content_text: 'a' } });
      const b = await createItem(handle.db, { type: 'raw.document', title: 'B', domain: 'knowledge', origin: 'user', fields: { content_text: 'b' } });
      const existing = await createCluster(handle.db, { title: '插件开发', description: 'seed' });
      await addClusterMember(handle.db, existing.id, a.id);

      const p = await createProposal(handle.db, {
        kind: 'cluster', target_id: b.id, proposed_value: '插件开发', rationale: 'same block', source: 'agent',
      });
      const resolved = await resolveProposalApplying(handle.db, p.id, 'accepted');
      expect(resolved?.status).toBe('accepted');

      const clusters = await listClusters(handle.db);
      const sameTitle = clusters.filter((c) => c.title === '插件开发');
      expect(sameTitle).toHaveLength(1); // merged, not duplicated
      expect([...sameTitle[0].member_ids].sort()).toEqual([a.id, b.id].sort());
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
