-- 0047: G2 (D-165) — per-run capture history for a real source health surface.
-- Explicit columns; written by the push (ingest batch) and pull (source sync)
-- paths. Retains recent runs so health is recorded, not merely derived.

CREATE TABLE IF NOT EXISTS source_runs (
  id TEXT PRIMARY KEY,
  source_id TEXT NOT NULL,
  trigger TEXT NOT NULL DEFAULT 'manual',
  ok BOOLEAN NOT NULL DEFAULT TRUE,
  imported INTEGER NOT NULL DEFAULT 0,
  skipped INTEGER NOT NULL DEFAULT 0,
  updated INTEGER NOT NULL DEFAULT 0,
  blocks INTEGER NOT NULL DEFAULT 0,
  error TEXT NOT NULL DEFAULT '',
  started_at TIMESTAMP WITH TIME ZONE NOT NULL,
  finished_at TIMESTAMP WITH TIME ZONE NOT NULL
);
CREATE INDEX IF NOT EXISTS source_runs_source_idx ON source_runs (source_id, started_at);
