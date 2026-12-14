-- Store the published character catalog in D1 instead of committing it to GitHub.
CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied INTEGER NOT NULL DEFAULT (unixepoch()));
CREATE TABLE IF NOT EXISTS hanzi_catalog (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  revision TEXT NOT NULL,
  data TEXT NOT NULL,
  actor TEXT,
  updated INTEGER NOT NULL DEFAULT (unixepoch())
);
-- Each replaced version is kept for review and rollback.
CREATE TABLE IF NOT EXISTS hanzi_catalog_history (
  id INTEGER PRIMARY KEY,
  revision TEXT NOT NULL,
  data TEXT NOT NULL,
  actor TEXT,
  replaced INTEGER NOT NULL DEFAULT (unixepoch())
);
INSERT OR IGNORE INTO schema_migrations(version) VALUES (5);
