import { describe, expect, it } from 'vitest';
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
import { createConversation } from './repo/chat.ts';

function fakeRes() {
  const res = {
    statusCode: 200, body: '',
    setHeader() {},
    end(chunk?: string) { res.body = chunk ?? ''; },
  };
  return res;
}

function fakeReq(method: string, url: string, body?: unknown): IncomingMessage {
  const payload = body === undefined ? '' : JSON.stringify(body);
  const req = Readable.from([payload]) as IncomingMessage;
  req.method = method;
  req.url = url;
  return req;
}

describe('G7 API（Step 4）', () => {
  it('POST messages→201 骨架（回退默认管线）· GET messages 带块 · GET task 投影源', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'gsc-api-'));
    try {
      const handle: DatabaseHandle = createDatabase();
      await handle.exec(migrationSql());
      // LLM 未配置 → 计划回退默认管线（catch-all，不阻塞）
      const config = readConfig({ PGLITE_DIR: path.join(dir, 'pglite') });
      const router = createApiRouter(config, handle.db);
      const call = async (method: string, url: string, body?: unknown) => {
        const res = fakeRes();
        await router(fakeReq(method, url, body) as IncomingMessage, res as unknown as ServerResponse, () => {});
        return { status: res.statusCode, json: JSON.parse(res.body || '{}') };
      };
      const conv = await createConversation(handle.db, 'c1');

      const created = await call('POST', `/api/conversations/${conv.id}/messages`, { content: '整理数据B' });
      expect(created.status).toBe(201);
      expect(created.json.fallback).toBe(true);
      expect(created.json.stages.map((s: { kind: string }) => s.kind))
        .toEqual(['collect', 'synthesize', 'compose', 'confirm']);

      const msgs = await call('GET', `/api/conversations/${conv.id}/messages`);
      expect(msgs.status).toBe(200);
      expect(msgs.json.messages.length).toBeGreaterThanOrEqual(2); // user + run
      const allBlocks = msgs.json.messages.flatMap((m: { blocks: unknown[] }) => m.blocks);
      expect(allBlocks.some((b: { kind: string; content: string }) => b.kind === 'operation')).toBe(true); // 任务卡
      expect(allBlocks.some((b: { kind: string; content: string }) => b.kind === 'note' && b.content.includes('正在思考'))).toBe(true);

      const taskId = created.json.task.id;
      const t = await call('GET', `/api/tasks/${taskId}`);
      expect(t.status).toBe(200);
      expect(t.json.task.id).toBe(taskId);
      expect(t.json.stages.length).toBe(4);
      expect(Array.isArray(t.json.uiflows)).toBe(true);
      expect(Array.isArray(t.json.patches)).toBe(true);

      // 契约：空 content 拒
      expect((await call('POST', `/api/conversations/${conv.id}/messages`, { content: '' })).status).toBe(400);
      expect((await call('POST', '/api/conversations/cnv_none/messages', { content: 'x' })).status).toBe(404);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('PATCH 乐观锁 409 · 算子契约 400 · advance 422（完成段不可推进）', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'gsc-api2-'));
    try {
      const handle: DatabaseHandle = createDatabase();
      await handle.exec(migrationSql());
      const config = readConfig({ PGLITE_DIR: path.join(dir, 'pglite') });
      const router = createApiRouter(config, handle.db);
      const call = async (method: string, url: string, body?: unknown) => {
        const res = fakeRes();
        await router(fakeReq(method, url, body) as IncomingMessage, res as unknown as ServerResponse, () => {});
        return { status: res.statusCode, json: JSON.parse(res.body || '{}') };
      };
      const conv = await createConversation(handle.db, 'c1');
      const created = await call('POST', `/api/conversations/${conv.id}/messages`, { content: '整理数据C' });
      const taskId = created.json.task.id;
      const version = created.json.task.version;

      // 409：版本失配
      const p409 = await call('PATCH', `/api/tasks/${taskId}`, {
        version: version + 99,
        ops: [{ op: 'add_stage', kind: 'compose', name: '导出PDF' }],
      });
      expect(p409.status).toBe(409);

      // 400：非法算子
      const p400 = await call('PATCH', `/api/tasks/${taskId}`, {
        version, ops: [{ op: 'bogus_op' }],
      });
      expect(p400.status).toBe(400);

      // PATCH 纯增即时：合法批过 → applied
      const ok1 = await call('PATCH', `/api/tasks/${taskId}`, {
        version, ops: [{ op: 'add_stage', after: 4, kind: 'compose', name: '导出PDF' }],
      });
      expect(ok1.status).toBe(200);
      expect(ok1.json.applied).toHaveLength(1);
      expect(ok1.json.proposed).toHaveLength(0);

      // 422：advance 已 done 段
      const t = await call('GET', `/api/tasks/${taskId}`);
      const doneStage = t.json.stages.find((s: { status: string }) => s.status === 'done');
      const adv = await call('POST', `/api/tasks/${taskId}/advance`, {
        version: t.json.task.version, stage_id: doneStage?.id ?? 'none', input: 'x',
      });
      expect(adv.status).toBe(422);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('COMPOSER_AT AT-2：@ 引用 → reference 块（持久化+可点回跳）', () => {
  it('POST messages 带 references → 用户消息含 reference 块；刷新后仍在', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'gsc-api-at-'));
    try {
      const handle: DatabaseHandle = createDatabase();
      await handle.exec(migrationSql());
      const config = readConfig({ PGLITE_DIR: path.join(dir, 'pglite') });
      const router = createApiRouter(config, handle.db);
      const call = async (method: string, url: string, body?: unknown) => {
        const res = fakeRes();
        await router(fakeReq(method, url, body) as IncomingMessage, res as unknown as ServerResponse, () => {});
        return { status: res.statusCode, json: JSON.parse(res.body || '{}') };
      };
      const conv = await createConversation(handle.db, 'c-at');
      const created = await call('POST', `/api/conversations/${conv.id}/messages`, {
        content: '把 @GoatBed 智能床垫 的调研整理进 @Novbee 项目',
        references: [
          { id: 'clu_goatbed', title: 'GoatBed 智能床垫' },
          { id: 'clu_novbee', title: 'Novbee 项目' },
          { id: '', title: 'bad' }, // 非法 id 被过滤
        ],
      });
      expect(created.status).toBe(201);

      const msgs = await call('GET', `/api/conversations/${conv.id}/messages`);
      const userMsg = msgs.json.messages.find((m: { role: string }) => m.role === 'user');
      const refs = (userMsg.blocks as { kind: string; ref_id: string; content: string }[]).filter((b) => b.kind === 'reference');
      expect(refs.map((b) => b.ref_id)).toEqual(['clu_goatbed', 'clu_novbee']); // 持久化+顺序保持
      expect(refs[0].content).toBe('GoatBed 智能床垫'); // 标题随块存（点回跳渲染用）

      // 非法 references 形状 → contract 400
      const bad = await call('POST', `/api/conversations/${conv.id}/messages`, { content: 'x', references: 'oops' });
      expect(bad.status).toBe(400);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('COMPOSER_AT AT-3：@提案就地裁决', () => {
  it('references(kind=proposal) → proposal_ref 块；resolve 端点真落库', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'gsc-api-at3-'));
    try {
      const handle: DatabaseHandle = createDatabase();
      await handle.exec(migrationSql());
      const config = readConfig({ PGLITE_DIR: path.join(dir, 'pglite') });
      const router = createApiRouter(config, handle.db);
      const call = async (method: string, url: string, body?: unknown) => {
        const res = fakeRes();
        await router(fakeReq(method, url, body) as IncomingMessage, res as unknown as ServerResponse, () => {});
        return { status: res.statusCode, json: JSON.parse(res.body || '{}') };
      };
      const { createItem } = await import('./repo/items.ts');
      const { createProposal, listProposals } = await import('./repo/proposals.ts');
      const item = await createItem(handle.db, { type: 'raw.document', title: 'GoatBed 调研', domain: 'user', origin: 'user', fields: {} });
      const prop = await createProposal(handle.db, {
        kind: 'semantic_name', target_id: item.id, proposed_value: 'GoatBed 智能床垫项目',
        rationale: '更具体', source: 'agent',
      });
      const conv = await createConversation(handle.db, 'c-at3');

      const posted = await call('POST', `/api/conversations/${conv.id}/messages`, {
        content: '这个提案行不行？',
        references: [{ id: prop.id, title: '语义名 · GoatBed 智能床垫项目', kind: 'proposal' }],
      });
      expect(posted.status).toBe(201);
      const msgs = await call('GET', `/api/conversations/${conv.id}/messages`);
      const userMsg = msgs.json.messages.find((m: { role: string }) => m.role === 'user');
      const ref = (userMsg.blocks as { kind: string; ref_id: string }[]).find((b) => b.kind === 'proposal_ref');
      expect(ref?.ref_id).toBe(prop.id); // 提案引用块=裁决卡数据源

      // 就地裁决：resolve 端点真翻状态
      const resolved = await call('POST', `/api/proposals/${prop.id}/resolve`, { status: 'accepted' });
      expect([200, 201]).toContain(resolved.status);
      const accepted = await listProposals(handle.db, 'accepted');
      expect(accepted.some((p) => p.id === prop.id)).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
