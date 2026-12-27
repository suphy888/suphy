-- Bind a plush companion to a subject: shown beside it in the main menu and
-- used as its toy in the claw machine. NULL means no companion.
CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied INTEGER NOT NULL DEFAULT (unixepoch()));
ALTER TABLE projects ADD COLUMN plush TEXT;
UPDATE projects SET plush = CASE id
  WHEN 'math' THEN 'bear' WHEN 'music' THEN 'rabbit' WHEN 'mandarin' THEN 'panda'
  WHEN 'buddies' THEN 'fox' WHEN 'cube' THEN 'frog' WHEN 'origami' THEN 'bird'
END WHERE id IN ('math','music','mandarin','buddies','cube','origami') AND plush IS NULL;
INSERT OR IGNORE INTO schema_migrations(version) VALUES (12);
