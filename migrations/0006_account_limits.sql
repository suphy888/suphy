-- Cap scored practice rounds per day, derive the role from permissions, and index sessions by member.
CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied INTEGER NOT NULL DEFAULT (unixepoch()));
ALTER TABLE site_settings ADD COLUMN daily_rounds INTEGER NOT NULL DEFAULT 10 CHECK (daily_rounds BETWEEN 1 AND 100);
ALTER TABLE members DROP COLUMN role;
CREATE INDEX IF NOT EXISTS member_sessions_member ON member_sessions(member);
INSERT OR IGNORE INTO schema_migrations(version) VALUES (6);
