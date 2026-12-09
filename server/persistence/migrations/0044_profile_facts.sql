-- 0044: G8 user-profile pipeline optimization (D-156 P1).
-- Trait-level profile facts with evidence back-references, plus a rejection memory.
-- Explicit columns; the proposal remains the gate (no direct writes).

CREATE TABLE IF NOT EXISTS profile_facts (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  dimension TEXT NOT NULL,
  statement TEXT NOT NULL,
  confidence TEXT NOT NULL DEFAULT 'medium',
  source TEXT NOT NULL DEFAULT 'agent',
  evidence_item_id TEXT,
  evidence_quote TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'confirmed'
    CHECK (status IN ('confirmed', 'stale', 'superseded')),
  superseded_by TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL
);
CREATE INDEX IF NOT EXISTS profile_facts_owner_idx ON profile_facts (owner_id, dimension);
CREATE INDEX IF NOT EXISTS profile_facts_evidence_idx ON profile_facts (evidence_item_id);

CREATE TABLE IF NOT EXISTS profile_rejections (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  dimension TEXT NOT NULL,
  statement TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL
);
CREATE INDEX IF NOT EXISTS profile_rejections_owner_idx ON profile_rejections (owner_id, dimension);
