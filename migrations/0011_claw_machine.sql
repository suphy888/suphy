-- Add the Games section and its first playable activity.
CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied INTEGER NOT NULL DEFAULT (unixepoch()));
INSERT OR IGNORE INTO projects(id,icon,name_zh,name_en,description,description_en,parent_id) VALUES
  ('games', 'games', '游戏', 'Games', '玩小游戏，发现下一个想学的栏目。', 'Play a game and discover what to learn next.', NULL),
  ('claw-machine', 'claw', '抓娃娃机', 'Claw Machine', '瞄准毛绒动物，抓出一个学习栏目。', 'Aim for a plush animal and catch a learning section.', 'games');
INSERT OR IGNORE INTO schema_migrations(version) VALUES (11);
