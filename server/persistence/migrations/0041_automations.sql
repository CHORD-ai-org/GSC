-- B1 — automation engine. Additive only. Runs keep a pointer to the proposal
-- they produced; proposals stay the single source of truth for human review.
CREATE TABLE IF NOT EXISTS automations (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL DEFAULT 'usr_local',
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'gsc_pipeline'
    CHECK (category IN ('gsc_pipeline','news','research','productivity')),
  trigger TEXT NOT NULL DEFAULT 'schedule'
    CHECK (trigger IN ('schedule','on_material','on_conflict','manual')),
  cron_expr TEXT NOT NULL DEFAULT '',
  schedule_label TEXT NOT NULL DEFAULT '',
  target_cluster_id TEXT,
  instruction TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused')),
  last_run_at TIMESTAMP WITH TIME ZONE,
  proposal_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);
CREATE INDEX IF NOT EXISTS automations_owner_idx ON automations(owner_id, created_at);

CREATE TABLE IF NOT EXISTS automation_runs (
  id TEXT PRIMARY KEY,
  automation_id TEXT NOT NULL REFERENCES automations(id) ON DELETE CASCADE,
  owner_id TEXT NOT NULL DEFAULT 'usr_local',
  trigger TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running','completed','failed')),
  steps TEXT NOT NULL DEFAULT '[]',
  summary TEXT NOT NULL DEFAULT '',
  proposal_id TEXT,
  error TEXT NOT NULL DEFAULT '',
  started_at TIMESTAMP WITH TIME ZONE NOT NULL,
  finished_at TIMESTAMP WITH TIME ZONE
);
CREATE INDEX IF NOT EXISTS automation_runs_auto_idx ON automation_runs(automation_id, started_at);
