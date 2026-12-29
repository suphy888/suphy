-- Science section: frustum drainage and spring paradox article pages with
-- embedded 3D demos (assets/science/). Fox, unbound since Learning Buddies
-- merged into Games, becomes the science companion.
CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied INTEGER NOT NULL DEFAULT (unixepoch()));
INSERT OR IGNORE INTO projects(id,icon,name_zh,name_en,description,description_en,parent_id) VALUES
  ('science', 'science', '科学', 'Science', '反直觉的物理问题，配上可以动手玩的 3D 演示。', 'Counter-intuitive physics questions with hands-on 3D demos.', NULL),
  ('frustum-drainage', 'droplets', '截锥排水', 'Frustum Drainage', '大端在上还是大端在下，哪种排空更快？', 'Wide end up or wide end down — which drains faster?', 'science'),
  ('spring-paradox', 'spring', '弹簧悖论', 'Spring Paradox', '剪断绳子，弹簧先收缩、重物不动，甚至反向上升。', 'Cut the string: the spring snaps shut, the weight stays — or rises.', 'science');
UPDATE projects SET plush='fox' WHERE id='science' AND plush IS NULL;
INSERT OR IGNORE INTO schema_migrations(version) VALUES (14);
