-- RD-04-005: typed Context-to-Context relations (no graph database, no transitive traversal).
CREATE TABLE IF NOT EXISTS context_relations (
  id text PRIMARY KEY,
  kind text NOT NULL,
  from_context_id text NOT NULL REFERENCES contexts(id) ON DELETE CASCADE,
  to_context_id text NOT NULL REFERENCES contexts(id) ON DELETE CASCADE,
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL,
  created_by text NOT NULL DEFAULT 'user'
);

CREATE UNIQUE INDEX IF NOT EXISTS context_relations_edge_unique
  ON context_relations (kind, from_context_id, to_context_id);
