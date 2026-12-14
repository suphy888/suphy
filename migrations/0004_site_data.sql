-- Add projects, account permissions and account-specific point rules.
CREATE TABLE IF NOT EXISTS site_data_versions (version INTEGER PRIMARY KEY);

CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY NOT NULL,
  icon TEXT NOT NULL,
  name_zh TEXT NOT NULL,
  name_en TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  description_en TEXT NOT NULL DEFAULT '',
  parent_id TEXT REFERENCES projects(id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS projects_parent ON projects(parent_id);

CREATE TRIGGER IF NOT EXISTS project_insert_cycle AFTER INSERT ON projects
WHEN NEW.parent_id IS NOT NULL AND EXISTS (
  WITH RECURSIVE ancestors(id) AS (
    SELECT NEW.parent_id
    UNION
    SELECT p.parent_id FROM projects p JOIN ancestors a ON p.id=a.id WHERE p.parent_id IS NOT NULL
  )
  SELECT 1 FROM ancestors WHERE id=NEW.id
) BEGIN
  SELECT RAISE(ABORT, 'project_cycle');
END;

CREATE TRIGGER IF NOT EXISTS project_update_cycle AFTER UPDATE OF parent_id ON projects
WHEN NEW.parent_id IS NOT NULL AND EXISTS (
  WITH RECURSIVE ancestors(id) AS (
    SELECT NEW.parent_id
    UNION
    SELECT p.parent_id FROM projects p JOIN ancestors a ON p.id=a.id WHERE p.parent_id IS NOT NULL
  )
  SELECT 1 FROM ancestors WHERE id=NEW.id
) BEGIN
  SELECT RAISE(ABORT, 'project_cycle');
END;

CREATE TABLE IF NOT EXISTS member_permissions (
  member TEXT PRIMARY KEY NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  permissions TEXT NOT NULL CHECK (permissions IN ('[]','["manage"]','["manage","manage_keys"]'))
);

CREATE TABLE IF NOT EXISTS member_point_rules (
  member TEXT PRIMARY KEY NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  per_correct INTEGER NOT NULL CHECK (per_correct BETWEEN 0 AND 1000),
  completion INTEGER NOT NULL CHECK (completion BETWEEN 0 AND 1000),
  checkin INTEGER NOT NULL CHECK (checkin BETWEEN 0 AND 1000),
  streak_bonus INTEGER NOT NULL CHECK (streak_bonus BETWEEN 0 AND 1000)
);

INSERT OR IGNORE INTO member_permissions(member,permissions)
  SELECT id, CASE role WHEN 'admin' THEN '["manage","manage_keys"]' ELSE '[]' END
  FROM members WHERE NOT EXISTS (SELECT 1 FROM site_data_versions WHERE version=4);

INSERT OR IGNORE INTO projects(id,icon,name_zh,name_en,description,description_en,parent_id)
  SELECT 'math', 'math', '数学', 'Math', '乘法、加法，还有更多计算练习。', 'Multiplication, addition and more number practice.', NULL WHERE NOT EXISTS (SELECT 1 FROM site_data_versions WHERE version=4);

INSERT OR IGNORE INTO projects(id,icon,name_zh,name_en,description,description_en,parent_id)
  SELECT 'multiplication', 'times', '乘法', 'Multiplication', '乘法表、背口诀、3D 筹码塔和小测验。', 'Times tables, chants, a 3D chip tower and quizzes.', 'math' WHERE NOT EXISTS (SELECT 1 FROM site_data_versions WHERE version=4);

INSERT OR IGNORE INTO projects(id,icon,name_zh,name_en,description,description_en,parent_id)
  SELECT 'addition', 'plus', '加法', 'Addition', '加法表、凑十法和小测验。', 'Addition table, make-a-ten tricks and a quiz.', 'math' WHERE NOT EXISTS (SELECT 1 FROM site_data_versions WHERE version=4);

INSERT OR IGNORE INTO projects(id,icon,name_zh,name_en,description,description_en,parent_id)
  SELECT 'logic', 'logic', '逻辑', 'Logic', '填圈圈：让两个彩环上的数字加起来一样多。', 'Fill the loops: make both coloured loops add up to the target.', 'math' WHERE NOT EXISTS (SELECT 1 FROM site_data_versions WHERE version=4);

INSERT OR IGNORE INTO projects(id,icon,name_zh,name_en,description,description_en,parent_id)
  SELECT 'music', 'music', '音乐', 'Music', '钢琴入门，跟着小手弹第一首歌。', 'First piano steps — follow the little hand and play your first song.', NULL WHERE NOT EXISTS (SELECT 1 FROM site_data_versions WHERE version=4);

INSERT OR IGNORE INTO projects(id,icon,name_zh,name_en,description,description_en,parent_id)
  SELECT 'piano', 'piano', '钢琴', 'Piano', '最简单的练习曲，动态示范指法，带发音跟着弹。', 'The easiest first songs, a moving hand shows the fingers, with sound.', 'music' WHERE NOT EXISTS (SELECT 1 FROM site_data_versions WHERE version=4);

INSERT OR IGNORE INTO projects(id,icon,name_zh,name_en,description,description_en,parent_id)
  SELECT 'mandarin', 'mandarin', '中文', 'Mandarin', '认识汉字，跟着笔画一笔一笔写。', 'Meet Chinese characters — follow the strokes, one by one.', NULL WHERE NOT EXISTS (SELECT 1 FROM site_data_versions WHERE version=4);

INSERT OR IGNORE INTO projects(id,icon,name_zh,name_en,description,description_en,parent_id)
  SELECT 'hanzi', 'pencil', '汉字', 'Characters', '按主题学常用汉字，听发音、看笔顺，还可以在汉字树里从字库添加新字。', 'Learn common characters by topic, practise stroke order, and add characters to the tree.', 'mandarin' WHERE NOT EXISTS (SELECT 1 FROM site_data_versions WHERE version=4);

INSERT OR IGNORE INTO projects(id,icon,name_zh,name_en,description,description_en,parent_id)
  SELECT 'buddies', 'buddies', '学习伙伴', 'Learning Buddies', '和喜欢的伙伴一起学，学什么都更有劲。', 'Learn together with your favourite buddies.', NULL WHERE NOT EXISTS (SELECT 1 FROM site_data_versions WHERE version=4);

INSERT OR IGNORE INTO projects(id,icon,name_zh,name_en,description,description_en,parent_id)
  SELECT 'pokemon', 'pokeball', '宝可梦', 'Pokémon', '最初的伙伴图鉴：9 个地区、27 只最初的伙伴，还有电属性伙伴。', 'The first partners field guide — 27 partners from 9 regions, plus Electric friends.', 'buddies' WHERE NOT EXISTS (SELECT 1 FROM site_data_versions WHERE version=4);

INSERT OR IGNORE INTO projects(id,icon,name_zh,name_en,description,description_en,parent_id)
  SELECT 'cube', 'cube', '魔方', 'Rubik''s Cube', '', '', NULL WHERE NOT EXISTS (SELECT 1 FROM site_data_versions WHERE version=4);

INSERT OR IGNORE INTO projects(id,icon,name_zh,name_en,description,description_en,parent_id)
  SELECT 'origami', 'origami', '折纸', 'Origami', '', '', NULL WHERE NOT EXISTS (SELECT 1 FROM site_data_versions WHERE version=4);

INSERT OR IGNORE INTO site_data_versions(version) VALUES (4);
