-- Pinyin section under Mandarin. The page itself is static; this only adds
-- its entry to the project tree (version 4 seeded the original tree).
CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied INTEGER NOT NULL DEFAULT (unixepoch()));
INSERT OR IGNORE INTO projects(id,icon,name_zh,name_en,description,description_en,parent_id)
  SELECT 'pinyin', 'pinyin', '拼音', 'Pinyin', '声母、介母、韵母和音调，点一点听发音，再做个小测验。', 'Initials, medials, finals and tones — tap to listen, then take the quiz.', 'mandarin'
  WHERE EXISTS (SELECT 1 FROM projects WHERE id='mandarin');
INSERT OR IGNORE INTO schema_migrations(version) VALUES (10);
