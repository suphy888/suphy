-- Plush Sudoku under Games: nine plush companions stand in for digits 1-9.
CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied INTEGER NOT NULL DEFAULT (unixepoch()));
INSERT OR IGNORE INTO projects(id,icon,name_zh,name_en,description,description_en,parent_id) VALUES
  ('sudoku', 'sudoku', '玩偶数独', 'Plush Sudoku', '九只毛绒娃娃代替数字 1–9，每行、每列、每个九宫格各出现一次。', 'Nine plushies stand in for digits 1-9 — each row, column and box holds them all once.', 'games');
INSERT OR IGNORE INTO schema_migrations(version) VALUES (15);
