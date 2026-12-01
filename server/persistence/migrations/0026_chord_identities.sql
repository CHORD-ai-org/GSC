-- G11 P2: CHORD subject -> local user mapping. GSC is a resource server only;
-- no credentials, no token minting. One subject maps to exactly one local user.
CREATE TABLE IF NOT EXISTS chord_identities (
  subject TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);
