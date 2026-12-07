-- 0037 · C5 幂等键占位语义（idempotency_keys 重建为 stored_key 主键）
--
-- 原表主键 (key, endpoint)：key 是客户端原文，跨租户可撞；status/body NOT NULL，
-- 无法表达「已占位、仍在处理」这一态——并发同键的两个请求都查不到，都执行，
-- 后插入撞主键抛 500，而写入已经发生两次。
--
-- 新表：stored_key = sha256(viewerId|key|endpoint) 作主键；status/body 可空，
-- 空 = 占位未完成（第二轮请求看到 in_progress，回 409 retryable）。
-- 旧数据不迁移：旧行的 key 是明文，语义上无法反推 viewer，且幂等键是短期缓存性质。

DROP TABLE IF EXISTS idempotency_keys;

CREATE TABLE idempotency_keys (
  stored_key TEXT PRIMARY KEY,
  source_endpoint TEXT NOT NULL,
  request_hash TEXT NOT NULL,
  status INTEGER,
  body TEXT,
  created_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idempotency_keys_created_idx ON idempotency_keys (created_at);