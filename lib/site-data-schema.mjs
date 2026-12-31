import { defaultProjects } from "../assets/projects.mjs";

const sqlLiteral = value => value === null ? "NULL" : "'" + value.replaceAll("'", "''") + "'";
// Keep the version 4 seed identical to its shipped SQL. Later migrations insert
// pinyin (10), the games branch (11) and the science branch (14), and move pokemon there from buddies (13).
const laterProjects = new Set(["pinyin", "games", "claw-machine", "pokemon", "science", "frustum-drainage", "spring-paradox", "sudoku"]);
const seedProjects = defaultProjects.filter(project => !laterProjects.has(project.id));
seedProjects.splice(seedProjects.findIndex(project => project.id === "cube"), 0,
  { id: "buddies", icon: "buddies", name_zh: "学习伙伴", name_en: "Learning Buddies",
    description: "和喜欢的伙伴一起学，学什么都更有劲。", description_en: "Learn together with your favourite buddies.", parent_id: null },
  { ...defaultProjects.find(project => project.id === "pokemon"), parent_id: "buddies" });
const notInitialized = "NOT EXISTS (SELECT 1 FROM site_data_versions WHERE version=4)";
const cycleTrigger = (name, operation) => `CREATE TRIGGER IF NOT EXISTS ${name} AFTER ${operation} ON projects
WHEN NEW.parent_id IS NOT NULL AND EXISTS (
  WITH RECURSIVE ancestors(id) AS (
    SELECT NEW.parent_id
    UNION
    SELECT p.parent_id FROM projects p JOIN ancestors a ON p.id=a.id WHERE p.parent_id IS NOT NULL
  )
  SELECT 1 FROM ancestors WHERE id=NEW.id
) BEGIN
  SELECT RAISE(ABORT, 'project_cycle');
END`;

export const siteDataStatements = [
  `CREATE TABLE IF NOT EXISTS site_data_versions (version INTEGER PRIMARY KEY)`,
  `CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY NOT NULL,
  icon TEXT NOT NULL,
  name_zh TEXT NOT NULL,
  name_en TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  description_en TEXT NOT NULL DEFAULT '',
  parent_id TEXT REFERENCES projects(id) ON DELETE RESTRICT
)`,
  `CREATE INDEX IF NOT EXISTS projects_parent ON projects(parent_id)`,
  cycleTrigger("project_insert_cycle", "INSERT"),
  cycleTrigger("project_update_cycle", "UPDATE OF parent_id"),
  `CREATE TABLE IF NOT EXISTS member_permissions (
  member TEXT PRIMARY KEY NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  permissions TEXT NOT NULL CHECK (permissions IN ('[]','["manage"]','["manage","manage_keys"]'))
)`,
  `CREATE TABLE IF NOT EXISTS member_point_rules (
  member TEXT PRIMARY KEY NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  per_correct INTEGER NOT NULL CHECK (per_correct BETWEEN 0 AND 1000),
  completion INTEGER NOT NULL CHECK (completion BETWEEN 0 AND 1000),
  checkin INTEGER NOT NULL CHECK (checkin BETWEEN 0 AND 1000),
  streak_bonus INTEGER NOT NULL CHECK (streak_bonus BETWEEN 0 AND 1000)
)`,
  `INSERT OR IGNORE INTO member_permissions(member,permissions)
  SELECT id, CASE role WHEN 'admin' THEN '["manage","manage_keys"]' ELSE '[]' END
  FROM members WHERE ${notInitialized}`,
  ...seedProjects.map(project => `INSERT OR IGNORE INTO projects(id,icon,name_zh,name_en,description,description_en,parent_id)
  SELECT ${Object.values(project).map(sqlLiteral).join(", ")} WHERE ${notInitialized}`),
  `INSERT OR IGNORE INTO site_data_versions(version) VALUES (4)`
];
