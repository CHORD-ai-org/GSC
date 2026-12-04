-- PLAN-11 M2：文件夹增量同步的游标。
-- Drive 用 startPageToken，Dropbox 用 cursor —— 都存这一个字段（字符串，语义由 source.kind 决定）。
ALTER TABLE sources ADD COLUMN IF NOT EXISTS cursor TEXT NOT NULL DEFAULT '';
ALTER TABLE sources ADD COLUMN IF NOT EXISTS cursor_at TIMESTAMP WITH TIME ZONE;
