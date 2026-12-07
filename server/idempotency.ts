/**
 * Idempotency-Key support (Phase 02, spec §4): a repeated write with the same
 * key replays the first response instead of executing again.
 *
 * C5 (2026-12-07) — 原实现是「先查、再执行、再插入」，三处会静默出错：
 *   ① 并发同键：两个请求都查不到 → 都执行 → 后插入撞 PRIMARY KEY → 500，
 *      但写已经发生两次（幂等失效，且客户端看到的是服务器错）。
 *   ② 键无 viewer 维度：A 与 B 用同一个 Key 会互相命中对方的响应。
 *   ③ 请求执行中途抛错时占位不清，同键后续请求永久卡住。
 *
 * 现在：先原子占位（INSERT ... ON CONFLICT DO NOTHING），只有抢到占位的那一个
 * 执行；没抢到但占位还没完成 → 409 让客户端重试；已完成 → 回放。
 * 键 = sha256(viewerId | key | endpoint)，避免跨租户互撞。
 */
import { createHash, randomUUID } from 'node:crypto';
import { and, eq, isNull, lt } from 'drizzle-orm';
import type { Database } from './persistence/client.ts';
import { idempotencyKeys } from './persistence/schema.ts';

export function requestHash(body: unknown): string {
  return createHash('sha256').update(JSON.stringify(body ?? null)).digest('hex');
}

/**
 * C5：幂等键的存储键 = hash(viewerId | 客户端 key | 端点)。
 * 客户端给的 Key 只在**它自己的授权面内**幂等，不能跨租户。
 */
export function idempotencyKeyFor(viewerId: string, key: string, endpoint: string): string {
  return createHash('sha256').update(`${viewerId}|${key}|${endpoint}`).digest('hex');
}

export type StoredResponse = { status: number; body: string };

export async function recallIdempotent(
  db: Database,
  storedKey: string,
  endpoint: string,
  hash: string,
): Promise<StoredResponse | 'mismatch' | 'in_progress' | undefined> {
  const [row] = await db.select().from(idempotencyKeys).where(eq(idempotencyKeys.stored_key, storedKey)).limit(1);
  if (!row) return undefined;
  if (row.source_endpoint !== endpoint) return undefined;
  if (row.request_hash !== hash) return 'mismatch';
  if (row.status === null || row.body === null) return 'in_progress';
  return { status: row.status, body: row.body };
}

/**
 * Wrap a write handler.
 *
 * 语义：
 *   - 同 (viewer, key, endpoint) 已完成后到 → 回放第一次的 2xx 响应，不重跑。
 *   - 同键不同 body → 409（这是客户端的错，不是服务器的）。
 *   - 并发抢同键：只有一个执行，其余 409 并说明「正在处理」——客户端用同一个 Key
 *     重试是安全的（那时大概率已经完成、会回放）。
 *   - 执行抛错：释放占位，让下一次能重新尝试（不能把键永久卡死）。
 */
export async function idempotentWrite(
  db: Database,
  viewerId: string,
  key: string | undefined,
  endpoint: string,
  body: unknown,
  exec: () => Promise<{ status: number; json: unknown }>,
): Promise<{ status: number; json: unknown }> {
  if (!key) return exec();
  const hash = requestHash(body);
  const storedKey = idempotencyKeyFor(viewerId, key, endpoint);

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const stored = await recallIdempotent(db, storedKey, endpoint, hash);
    if (stored === 'mismatch') {
      return {
        status: 409,
        json: { ok: false, kind: 'conflict', message: 'Idempotency-Key reused with a different body', retryable: false },
      };
    }
    if (stored === 'in_progress') {
      return {
        status: 409,
        json: { ok: false, kind: 'conflict', message: 'Idempotency-Key is being processed by another request', retryable: true },
      };
    }
    if (stored) return { status: stored.status, json: JSON.parse(stored.body) };

    if (attempt === 0) {
      // 原子占位：抢到的人才执行。
      const reserved = await db.insert(idempotencyKeys).values({
        stored_key: storedKey,
        source_endpoint: endpoint,
        request_hash: hash,
        status: null,
        body: null,
        created_at: new Date(),
      }).onConflictDoNothing({ target: idempotencyKeys.stored_key }).returning({ stored_key: idempotencyKeys.stored_key });
      if (reserved.length === 0) continue; // 输给了并发的那一位：回到循环开头看它有没有完成
    }

    try {
      const result = await exec();
      if (result.status < 400) {
        await db.update(idempotencyKeys).set({
          status: result.status,
          body: JSON.stringify(result.json),
        }).where(eq(idempotencyKeys.stored_key, storedKey));
      } else {
        // 4xx 不缓存：客户端的错不该被冻结成重放。
        await db.delete(idempotencyKeys).where(eq(idempotencyKeys.stored_key, storedKey));
      }
      return result;
    } catch (error) {
      // 执行中断：释放占位，避免这个键永久卡在 in_progress。
      await db.delete(idempotencyKeys).where(eq(idempotencyKeys.stored_key, storedKey));
      throw error;
    }
  }
  return {
    status: 409,
    json: { ok: false, kind: 'conflict', message: 'Idempotency-Key is being processed by another request', retryable: true },
  };
}

/**
 * C7(A-9)：清理「占位后进程就死了」的残留。
 *
 * `idempotentWrite` 只在执行抛错时释放占位。进程在 exec() 中途被 kill（部署、OOM、Ctrl-C）
 * 会让 stored_key 永远停在 status IS NULL → 同键请求永久 409。
 *
 * 启动调一次 + 定期调一次（见 index.ts）。1 小时是保守值：任何正常请求都不会跑这么久。
 */
export async function sweepStaleIdempotencyHolders(db: Database, olderThanMs = 3_600_000): Promise<number> {
  const cutoff = new Date(Date.now() - olderThanMs);
  const removed = await db.delete(idempotencyKeys)
    .where(and(isNull(idempotencyKeys.status), lt(idempotencyKeys.created_at, cutoff)))
    .returning({ stored_key: idempotencyKeys.stored_key });
  return removed.length;
}

export function newRequestId(): string {
  return `req_${randomUUID().slice(0, 12)}`;
}