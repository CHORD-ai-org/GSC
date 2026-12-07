-- V3.1 plan graph (CONVERSATION_SYSTEM_DESIGN v3 §10). Additive only:
-- plan_version=1 means the legacy flat four-stage plan, so old data renders
-- unchanged. phase/assumption/acceptance default empty -> legacy behavior.
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS plan_version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE task_stages ADD COLUMN IF NOT EXISTS phase TEXT NOT NULL DEFAULT '';
ALTER TABLE task_stages ADD COLUMN IF NOT EXISTS assumption TEXT NOT NULL DEFAULT '';
ALTER TABLE task_stages ADD COLUMN IF NOT EXISTS acceptance TEXT NOT NULL DEFAULT '';
