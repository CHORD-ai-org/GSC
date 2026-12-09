-- 0046: G2 (D-162 P0) — source<->schedule unification.
-- A schedule may bind a `source_id` (kind='source') so the worker drives an
-- adapter-backed source through the same tick as folder/web schedules.

ALTER TABLE schedules DROP CONSTRAINT IF EXISTS schedules_kind_check;
ALTER TABLE schedules ADD CONSTRAINT schedules_kind_check CHECK (kind IN ('folder', 'web', 'source'));
ALTER TABLE schedules ADD COLUMN IF NOT EXISTS source_id TEXT;
CREATE INDEX IF NOT EXISTS schedules_source_idx ON schedules (source_id);
