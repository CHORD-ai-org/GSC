-- 0036 · C5 条目乐观锁（items.version）
--
-- 2026-12-06 评估：`updateItem` 是 getItem → 拼新值 → update，中间没有版本条件。
-- 两个并发 PATCH 后写覆盖先写，静默丢更新；正文与事件表还会不一致。
-- 会话任务那边已有同款乐观锁（task_patches/version），条目这边没有——同一个库里两套标准。

ALTER TABLE items ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1;