CREATE TABLE IF NOT EXISTS api_agent_tokens (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  token_suffix TEXT NOT NULL,
  name TEXT NOT NULL,
  library_access TEXT NOT NULL CHECK (library_access IN ('none', 'read', 'write')),
  tree_access TEXT NOT NULL CHECK (tree_access IN ('none', 'read', 'write')),
  created_at TEXT NOT NULL,
  revoked_at TEXT,
  CHECK (library_access <> 'none' OR tree_access <> 'none')
);
