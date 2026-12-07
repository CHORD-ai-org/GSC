-- 0034 · C1 采集任务归属（capture_tasks）
--
-- 2026-12-06 评估抓到的跨租户漏洞：capture_tasks 没有归属列，
-- GET /api/captures 与 GET /api/captures/:id 谁都能读任何人抓回来的正文。
-- 补 owner_id 并把历史行收编到默认租户（单机原型的历史数据都是本机的）。

CREATE TABLE IF NOT EXISTS capture_tasks (
  id TEXT PRIMARY KEY,
  owner_id TEXT,
  source_id TEXT,
  kind TEXT NOT NULL DEFAULT 'web',
  url TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  stage TEXT NOT NULL DEFAULT 'queued',
  retry_count INTEGER NOT NULL DEFAULT 0,
  last_error TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL,
  claimed_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ
);

-- PGlite 早版本的 CREATE TABLE IF NOT EXISTS 不会补列，这里显式兜底。
ALTER TABLE capture_tasks ADD COLUMN IF NOT EXISTS owner_id TEXT;

UPDATE capture_tasks SET owner_id = 'usr_local' WHERE owner_id IS NULL;

CREATE INDEX IF NOT EXISTS capture_tasks_owner_idx ON capture_tasks (owner_id, created_at DESC);