-- 0043: G7 v3 V3.3 恢复与主动 — CONVERSATION_SYSTEM_EXEC_PLAN.md Step 11（端口版）。
-- a) 检查点：每次 stage 状态迁移留一行（状态哈希 + 受控小快照），失败可从最近可逆检查点恢复。
-- b) 不可逆段：reversible=0 的段失败不自动重试，需人工确认（advance）才继续。
-- c) 授权闸门（opt-in）：requires_authorization=1 的任务先等用户「授权执行」。
-- d) check-in（默认关）：checkin_minutes>0 时才在静置后提醒；动作重置计时（last_checkin_at 防重复）。
-- 注：上游 0040_plan_graph.sql 已含 V3.1 计划图，此文件只补 V3.3。

ALTER TABLE task_stages ADD COLUMN IF NOT EXISTS reversible INTEGER NOT NULL DEFAULT 1;

CREATE TABLE IF NOT EXISTS task_checkpoints (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  stage_id TEXT NOT NULL,
  action TEXT NOT NULL DEFAULT '',
  state_hash TEXT NOT NULL,
  snapshot TEXT NOT NULL DEFAULT '',
  reversible INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL
);
CREATE INDEX IF NOT EXISTS task_checkpoints_task_idx ON task_checkpoints (task_id, created_at);

ALTER TABLE tasks ADD COLUMN IF NOT EXISTS requires_authorization INTEGER NOT NULL DEFAULT 0;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS authorized_at TIMESTAMP WITH TIME ZONE;

ALTER TABLE conversations ADD COLUMN IF NOT EXISTS checkin_minutes INTEGER NOT NULL DEFAULT 0;
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS last_checkin_at TIMESTAMP WITH TIME ZONE;
