-- Learning Buddies is no longer a section: what was in it moves to Games.
-- An account that had the section hidden keeps its contents hidden.
CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied INTEGER NOT NULL DEFAULT (unixepoch()));
INSERT OR IGNORE INTO member_hidden_projects(member,project,layer)
  SELECT h.member, p.id, h.layer FROM member_hidden_projects h JOIN projects p ON p.parent_id='buddies' WHERE h.project='buddies';
UPDATE projects SET parent_id='games' WHERE parent_id='buddies' AND EXISTS (SELECT 1 FROM projects WHERE id='games');
DELETE FROM projects WHERE id='buddies' AND NOT EXISTS (SELECT 1 FROM projects WHERE parent_id='buddies');
UPDATE projects SET description='玩小游戏，认识喜欢的伙伴，发现下一个想学的栏目。', description_en='Play a game, meet your favourite buddies and discover what to learn next.'
  WHERE id='games' AND description='玩小游戏，发现下一个想学的栏目。' AND description_en='Play a game and discover what to learn next.';
INSERT OR IGNORE INTO schema_migrations(version) VALUES (13);
