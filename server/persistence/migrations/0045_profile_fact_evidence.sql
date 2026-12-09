-- 0045: G8 profile facts — multiple evidence back-references per fact (D-159).
-- Explicit child table; `profile_facts.evidence_item_id/quote` stay as the primary
-- (first) evidence for compatibility. The proposal remains the write gate.

CREATE TABLE IF NOT EXISTS profile_fact_evidence (
  id TEXT PRIMARY KEY,
  fact_id TEXT NOT NULL,
  item_id TEXT,
  quote TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL
);
CREATE INDEX IF NOT EXISTS profile_fact_evidence_fact_idx ON profile_fact_evidence (fact_id);
CREATE INDEX IF NOT EXISTS profile_fact_evidence_item_idx ON profile_fact_evidence (item_id);
