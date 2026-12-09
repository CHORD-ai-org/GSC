-- RD-04-002: structured Context Boundary (what a Context explicitly does not cover).
-- Three nullable columns on contexts; no JSONB, no child table, no graph.
ALTER TABLE contexts ADD COLUMN IF NOT EXISTS boundary_covers text[];
ALTER TABLE contexts ADD COLUMN IF NOT EXISTS boundary_missing text[];
ALTER TABLE contexts ADD COLUMN IF NOT EXISTS boundary_as_of timestamptz;
