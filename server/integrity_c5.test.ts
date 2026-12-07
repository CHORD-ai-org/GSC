/**
 * C5 — 数据完整性回归。三类 bug 都不会报警，只会让用户觉得「系统会吃数据」：
 *
 *   1. 并发 PATCH 丢更新（`updateItem` 原来没有版本条件）
 *   2. 并发同幂等键执行两次 + 后到者 500
 *   3. 支付 webhook 失败后重投被自己「已存在」短路，这笔钱永久丢失
 *
 * 每条都对着一个具体的失败场面，不是对着函数签名。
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
import { createUser } from './repo/users.ts';
import { users } from './persistence/schema.ts';
import { createItem, getItem, ItemVersionConflictError, updateItem } from './repo/items.ts';
import { idempotentWrite } from './idempotency.ts';
import { handleWebhookEvent } from './payments/handler.ts';
import { getWebhookEvent, markWebhookEvent } from './repo/payments.ts';

let dir = '';
let handle: DatabaseHandle;

function fakeRes() {
  const headers: Record<string, string> = {};
  const res = {
    statusCode: 200, body: '', headers,
    setHeader(n: string, v: string) { headers[n] = String(v); },
    getHeader(n: string) { return headers[n]; },
    once() { return res; }, on() { return res; }, emit() { return true; },
    end(c?: string) { res.body = c ?? ''; },
  };
  return res;
}

beforeAll(async () => {
  dir = mkdtempSync(path.join(tmpdir(), 'gsc-c5-'));
  handle = createDatabase();
  await handle.exec(migrationSql());
});

afterAll(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('C5-1 条目乐观锁', () => {
  it('带 expected_version 的并发写：一个成功，其余 409，最终内容等于胜者', async () => {
    const item = await createItem(handle.db, {
      type: 'raw.document', title: '并发目标', domain: 'knowledge', origin: 'user',
      fields: { content_text: 'v0' },
    });
    expect(item.version).toBe(1);

    // 5 个「客户端」都读到 version=1，然后同时提交
    const writers = Array.from({ length: 5 }, (_, i) =>
      updateItem(handle.db, item.id, { title: `写手 ${i}`, expected_version: 1 }).then(
        (r) => ({ ok: true as const, title: r?.title }),
        (e) => ({ ok: false as const, conflict: e instanceof ItemVersionConflictError }),
      ));
    const results = await Promise.all(writers);
    const winners = results.filter((r) => r.ok);
    const losers = results.filter((r) => !r.ok);
    expect(winners).toHaveLength(1);
    expect(losers).toHaveLength(4);
    expect(losers.every((r) => !r.ok && r.conflict)).toBe(true);

    const final = await getItem(handle.db, item.id);
    expect(final?.version).toBe(2);
    // 最终内容必须是胜者写的那个，而不是被后到者覆盖成别人
    expect(final?.title).toBe((winners[0] as { title?: string }).title);
  });

  it('不带 expected_version 时内部重试，最终仍是一致状态（不静默丢到旧值）', async () => {
    const item = await createItem(handle.db, {
      type: 'raw.document', title: '重试目标', domain: 'knowledge', origin: 'user',
      fields: { content_text: 'v0' },
    });
    await Promise.all(Array.from({ length: 4 }, (_, i) =>
      updateItem(handle.db, item.id, { title: `批量 ${i}` })));
    const final = await getItem(handle.db, item.id);
    // 版本推进次数 = 成功写入次数，说明没有两次写落在同一版本上
    expect(final!.version).toBe(5);
    // 仍有一条「批量 N」的标题在，而不是空白
    expect(final!.title.startsWith('批量 ')).toBe(true);
  });

  it('HTTP 层把冲突映射成 409，而不是 5xx', async () => {
    const config = readConfig({ PGLITE_DIR: path.join(dir, 'pglite'), GSC_AUTH_REQUIRED: '1' });
    const router = createApiRouter(config, handle.db);
    const user = await createUser(handle.db, 'C5 Owner');
    const { token } = createApiToken(dir, 'c5', 'rw', user.id);
    const call = async (method: string, url: string, body?: unknown) => {
      const req = Readable.from([body === undefined ? '' : JSON.stringify(body)]) as IncomingMessage;
      req.method = method; req.url = url; req.headers = { authorization: `Bearer ${token}` };
      const res = fakeRes();
      await router(req, res as unknown as ServerResponse, () => {});
      return { status: res.statusCode, json: JSON.parse(res.body || '{}') as { item?: { version: number } } };
    };
    const created = await call('POST', '/api/items', {
      type: 'raw.document', title: 'PATCH 目标', domain: 'knowledge', origin: 'user', fields: { content_text: 'x' },
    });
    const id = (created.json as unknown as { item: { id: string } }).item.id;
    const first = await call('PATCH', `/api/items/${id}`, { title: '第一次', expected_version: 1 });
    expect(first.status).toBe(200);
    const stale = await call('PATCH', `/api/items/${id}`, { title: '过期的', expected_version: 1 });
    expect(stale.status).toBe(409);
    expect((stale.json as { kind?: string }).kind).toBe('conflict');
  });
});

describe('C5-2 幂等键', () => {
  let calls = 0;
  const exec = async () => { calls += 1; await new Promise((r) => setTimeout(r, 20)); return { status: 201, json: { n: calls } }; };

  it('并发同键只执行一次，其余拿到 409 retryable 而不是 500', async () => {
    calls = 0;
    const results = await Promise.all(Array.from({ length: 6 }, () =>
      idempotentWrite(handle.db, 'usr_a', 'key-conc', 'POST /api/items', { a: 1 }, exec)));
    const created = results.filter((r) => r.status === 201);
    const conflicts = results.filter((r) => r.status === 409);
    expect(calls).toBe(1);            // 只执行了一次
    expect(created).toHaveLength(1);
    expect(conflicts).toHaveLength(5);
    expect((conflicts[0].json as { retryable?: boolean }).retryable).toBe(true);
  });

  it('不同租户用同一个 Key 不会互相命中', async () => {
    calls = 0;
    const a = await idempotentWrite(handle.db, 'usr_a', 'same-key', 'POST /api/items', { a: 1 }, exec);
    const b = await idempotentWrite(handle.db, 'usr_b', 'same-key', 'POST /api/items', { a: 1 }, exec);
    expect(a.status).toBe(201);
    expect(b.status).toBe(201);
    expect(calls).toBe(2);            // 两个租户各执行一次，没有串味
  });

  it('执行抛错会释放占位，同键可以重试', async () => {
    let attempts = 0;
    const flaky = async () => {
      attempts += 1;
      if (attempts === 1) throw new Error('boom');
      return { status: 201, json: { ok: true } };
    };
    await expect(idempotentWrite(handle.db, 'usr_c', 'retry-key', 'POST /api/x', {}, flaky)).rejects.toThrow('boom');
    const second = await idempotentWrite(handle.db, 'usr_c', 'retry-key', 'POST /api/x', {}, flaky);
    expect(second.status).toBe(201);
    expect(attempts).toBe(2);
  });
});

describe('C5-3 支付 webhook 重投', () => {
  const event = {
    id: 'WH-TEST-1',
    type: 'PAYMENT.CAPTURE.COMPLETED',
    resource: { purchase_units: [{ reference_id: 'sub:pro:usr_pay' }] },
  };

  it('失败后重投能真正处理，不会被「已存在」短路', async () => {
    /* entitlements.user_id 有外键——受益租户必须真实存在，且 id 必须与 reference_id 里的 usr_pay 一致 */
    await handle.db.insert(users).values({ id: 'usr_pay', name: 'Pay Beneficiary', created_at: new Date() });
    const { recordWebhookEvent } = await import('./repo/payments.ts');
    await recordWebhookEvent(handle.db, { channel: 'paypal', eventId: event.id, type: event.type, payloadHash: 'h1' });
    await markWebhookEvent(handle.db, 'paypal', event.id, 'failed');

    const outcome = await handleWebhookEvent(handle.db, { channel: 'paypal', event: event as never, payloadHash: 'h1' });
    expect(outcome.duplicated).toBe(false);
    expect(outcome.effect).toBe('entitlement_granted');
    expect(outcome.userId).toBe('usr_pay');
  });

  it('已经 processed 的事件再投才是真重复', async () => {
    const outcome = await handleWebhookEvent(handle.db, { channel: 'paypal', event: event as never, payloadHash: 'h1' });
    expect(outcome.duplicated).toBe(true);
    const row = await getWebhookEvent(handle.db, 'paypal', event.id);
    expect(row?.status).toBe('processed');
  });
});