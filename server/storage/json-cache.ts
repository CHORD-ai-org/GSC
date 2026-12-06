/**
 * C2 — 小 JSON 配置文件（token 表、本地设置）的进程内缓存。
 *
 * 为什么要有它：`verifyApiToken` 与 `readLocalUserId` 在每个请求上各做一次
 * `readFileSync + JSON.parse`（router.ts 的请求主路径），是条与数据量无关的常数开销。
 * WAL/索引都救不了它，只能缓存。
 *
 * 语义边界（必须诚实）：
 * - 同进程写入者调用 `invalidateJsonCache` 立即失效（createApiToken / revoke 都调）。
 * - 跨进程改动（CLI 铸 token）最多延迟 `TTL_MS` 生效；运维面可接受，且已写进 KNOWN_ISSUES。
 * - mtime 变化即失效，所以「别处改了文件」不会被长期无视。
 */
import { readFileSync, statSync } from 'node:fs';

const TTL_MS = 1_000;

type Entry = { value: unknown; mtimeMs: number; loadedAt: number };

const entries = new Map<string, Entry>();

export function readJsonFileCached<T>(file: string, fallback: T): T {
  const now = Date.now();
  const hit = entries.get(file);
  if (hit && now - hit.loadedAt < TTL_MS) return hit.value as T;

  let mtimeMs = 0;
  try {
    mtimeMs = statSync(file).mtimeMs;
  } catch {
    entries.delete(file);
    return fallback;
  }
  if (hit && hit.mtimeMs === mtimeMs) {
    hit.loadedAt = now;
    return hit.value as T;
  }
  try {
    const value = JSON.parse(readFileSync(file, 'utf8')) as T;
    entries.set(file, { value, mtimeMs, loadedAt: now });
    return value;
  } catch {
    entries.delete(file);
    return fallback;
  }
}

export function invalidateJsonCache(file: string): void {
  entries.delete(file);
}
