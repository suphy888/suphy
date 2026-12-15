-- Add the Pinyin page under 中文 (Mandarin). Skipped if 中文 was deleted; an existing pinyin project is kept.
CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied INTEGER NOT NULL DEFAULT (unixepoch()));
INSERT OR IGNORE INTO projects(id,icon,name_zh,name_en,description,description_en,parent_id)
  SELECT 'pinyin', 'pinyin', '拼音', 'Pinyin', '声母、韵母、整体认读、声调和拼读表，点一点就能听。', 'Initials, finals, whole syllables, tones and a syllable table — tap to hear them.', 'mandarin'
  WHERE EXISTS (SELECT 1 FROM projects WHERE id='mandarin');
INSERT OR IGNORE INTO schema_migrations(version) VALUES (10);
