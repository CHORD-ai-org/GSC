-- 0042: G7 v3 V3.2 目录化界面 — CONVERSATION_SYSTEM_EXEC_PLAN.md Step 6（端口版）。
-- 规格版本化（spec_version/catalog_version）+ 界面操作回流（uiflow_events）。
-- 操作回流是「用户动作 → 结构化上下文」的证据链；提案仍是写入的唯一事实源。
-- 注：上游 0040_plan_graph.sql 已含 V3.1 计划图，此文件只补 V3.2。

ALTER TABLE uiflows ADD COLUMN IF NOT EXISTS spec_version TEXT NOT NULL DEFAULT 'ui-v1';
ALTER TABLE uiflows ADD COLUMN IF NOT EXISTS catalog_version TEXT NOT NULL DEFAULT 'cat-2026-12';

CREATE TABLE IF NOT EXISTS uiflow_events (
  id TEXT PRIMARY KEY,
  uiflow_id TEXT NOT NULL REFERENCES uiflows(id) ON DELETE CASCADE,
  node_key TEXT NOT NULL,
  event_kind TEXT NOT NULL CHECK (event_kind IN ('change', 'select', 'confirm', 'cancel')),
  value TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX IF NOT EXISTS uiflow_events_flow_idx ON uiflow_events (uiflow_id, created_at);
