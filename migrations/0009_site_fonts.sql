-- Site-wide fonts: Chinese, Latin, and the Chinese character cards. NULL uses the built-in default.
CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied INTEGER NOT NULL DEFAULT (unixepoch()));
ALTER TABLE site_settings ADD COLUMN font_cjk TEXT;
ALTER TABLE site_settings ADD COLUMN font_latin TEXT;
ALTER TABLE site_settings ADD COLUMN font_card TEXT;
INSERT OR IGNORE INTO schema_migrations(version) VALUES (9);
