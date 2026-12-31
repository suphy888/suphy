import { statements as accountStatements } from "./account-schema.mjs";
import { siteDataStatements } from "./site-data-schema.mjs";
import { accountStatementsV7 } from "./account-schema-v7.mjs";
import { accountStatementsV8 } from "./account-schema-v8.mjs";

// The only migration runner. Each version mirrors migrations/<version>_*.sql
// (tests compare them), and Pages Functions apply pending versions on first use,
// so a deployment never needs SQL run by hand. From version 5 on, each version
// records itself, so running its SQL file by hand is also detected.
const TRACKING = "CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied INTEGER NOT NULL DEFAULT (unixepoch()))";
const record = version => `INSERT OR IGNORE INTO schema_migrations(version) VALUES (${version})`;

export const migrations = [
  {
    version: 1,
    statements: [`CREATE TABLE IF NOT EXISTS api_agent_tokens (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  token_suffix TEXT NOT NULL,
  name TEXT NOT NULL,
  library_access TEXT NOT NULL CHECK (library_access IN ('none', 'read', 'write')),
  tree_access TEXT NOT NULL CHECK (tree_access IN ('none', 'read', 'write')),
  created_at TEXT NOT NULL,
  revoked_at TEXT,
  CHECK (library_access <> 'none' OR tree_access <> 'none')
)`]
  },
  { version: 2, statements: ["ALTER TABLE api_agent_tokens ADD COLUMN encrypted_token TEXT"] },
  { version: 3, statements: accountStatements },
  { version: 4, statements: siteDataStatements },
  {
    version: 5,
    statements: [
      TRACKING,
      `CREATE TABLE IF NOT EXISTS hanzi_catalog (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  revision TEXT NOT NULL,
  data TEXT NOT NULL,
  actor TEXT,
  updated INTEGER NOT NULL DEFAULT (unixepoch())
)`,
      `CREATE TABLE IF NOT EXISTS hanzi_catalog_history (
  id INTEGER PRIMARY KEY,
  revision TEXT NOT NULL,
  data TEXT NOT NULL,
  actor TEXT,
  replaced INTEGER NOT NULL DEFAULT (unixepoch())
)`,
      record(5)
    ]
  },
  {
    version: 6,
    statements: [
      TRACKING,
      "ALTER TABLE site_settings ADD COLUMN daily_rounds INTEGER NOT NULL DEFAULT 10 CHECK (daily_rounds BETWEEN 1 AND 100)",
      "ALTER TABLE members DROP COLUMN role",
      "CREATE INDEX IF NOT EXISTS member_sessions_member ON member_sessions(member)",
      record(6)
    ]
  },
  { version: 7, statements: [TRACKING, ...accountStatementsV7, record(7)] },
  { version: 8, statements: [TRACKING, ...accountStatementsV8, record(8)] },
  {
    version: 9,
    statements: [
      TRACKING,
      "ALTER TABLE site_settings ADD COLUMN font_cjk TEXT",
      "ALTER TABLE site_settings ADD COLUMN font_latin TEXT",
      "ALTER TABLE site_settings ADD COLUMN font_card TEXT",
      record(9)
    ]
  },
  {
    version: 10,
    statements: [
      TRACKING,
      `INSERT OR IGNORE INTO projects(id,icon,name_zh,name_en,description,description_en,parent_id)
  SELECT 'pinyin', 'pinyin', '拼音', 'Pinyin', '声母、介母、韵母和音调，点一点听发音，再做个小测验。', 'Initials, medials, finals and tones — tap to listen, then take the quiz.', 'mandarin'
  WHERE EXISTS (SELECT 1 FROM projects WHERE id='mandarin')`,
      record(10)
    ]
  },
  {
    version: 11,
    statements: [
      TRACKING,
      `INSERT OR IGNORE INTO projects(id,icon,name_zh,name_en,description,description_en,parent_id) VALUES
  ('games', 'games', '游戏', 'Games', '玩小游戏，发现下一个想学的栏目。', 'Play a game and discover what to learn next.', NULL),
  ('claw-machine', 'claw', '抓娃娃机', 'Claw Machine', '瞄准毛绒动物，抓出一个学习栏目。', 'Aim for a plush animal and catch a learning section.', 'games')`,
      record(11)
    ]
  },
  {
    version: 12,
    statements: [
      TRACKING,
      "ALTER TABLE projects ADD COLUMN plush TEXT",
      `UPDATE projects SET plush = CASE id
  WHEN 'math' THEN 'bear' WHEN 'music' THEN 'rabbit' WHEN 'mandarin' THEN 'panda'
  WHEN 'buddies' THEN 'fox' WHEN 'cube' THEN 'frog' WHEN 'origami' THEN 'bird'
END WHERE id IN ('math','music','mandarin','buddies','cube','origami') AND plush IS NULL`,
      record(12)
    ]
  },
  {
    version: 13,
    statements: [
      TRACKING,
      `INSERT OR IGNORE INTO member_hidden_projects(member,project,layer)
  SELECT h.member, p.id, h.layer FROM member_hidden_projects h JOIN projects p ON p.parent_id='buddies' WHERE h.project='buddies'`,
      `UPDATE projects SET parent_id='games' WHERE parent_id='buddies' AND EXISTS (SELECT 1 FROM projects WHERE id='games')`,
      `DELETE FROM projects WHERE id='buddies' AND NOT EXISTS (SELECT 1 FROM projects WHERE parent_id='buddies')`,
      `UPDATE projects SET description='玩小游戏，认识喜欢的伙伴，发现下一个想学的栏目。', description_en='Play a game, meet your favourite buddies and discover what to learn next.'
  WHERE id='games' AND description='玩小游戏，发现下一个想学的栏目。' AND description_en='Play a game and discover what to learn next.'`,
      record(13)
    ]
  },
  {
    version: 14,
    statements: [
      TRACKING,
      `INSERT OR IGNORE INTO projects(id,icon,name_zh,name_en,description,description_en,parent_id) VALUES
  ('science', 'science', '科学', 'Science', '反直觉的物理问题，配上可以动手玩的 3D 演示。', 'Counter-intuitive physics questions with hands-on 3D demos.', NULL),
  ('frustum-drainage', 'droplets', '截锥排水', 'Frustum Drainage', '大端在上还是大端在下，哪种排空更快？', 'Wide end up or wide end down — which drains faster?', 'science'),
  ('spring-paradox', 'spring', '弹簧悖论', 'Spring Paradox', '剪断绳子，弹簧先收缩、重物不动，甚至反向上升。', 'Cut the string: the spring snaps shut, the weight stays — or rises.', 'science')`,
      "UPDATE projects SET plush='fox' WHERE id='science' AND plush IS NULL",
      record(14)
    ]
  },
  {
    version: 15,
    statements: [
      TRACKING,
      `INSERT OR IGNORE INTO projects(id,icon,name_zh,name_en,description,description_en,parent_id) VALUES
  ('sudoku', 'sudoku', '玩偶数独', 'Plush Sudoku', '九只毛绒娃娃代替数字 1–9，每行、每列、每个九宫格各出现一次。', 'Nine plushies stand in for digits 1-9 — each row, column and box holds them all once.', 'games')`,
      record(15)
    ]
  }
];

export const LATEST = migrations.at(-1).version;

// Versions 1–4 predate schema_migrations: they were applied by hand or by the
// earlier runtime initializer. Detect each of them from the objects it creates.
async function legacyVersions(db) {
  const found = await db.prepare(`SELECT
    EXISTS (SELECT 1 FROM sqlite_master WHERE type='table' AND name='api_agent_tokens') AS v1,
    EXISTS (SELECT 1 FROM sqlite_master WHERE type='table' AND name='api_agent_tokens' AND sql LIKE '%encrypted_token%') AS v2,
    EXISTS (SELECT 1 FROM sqlite_master WHERE type='trigger' AND name='apply_points') AS v3,
    EXISTS (SELECT 1 FROM sqlite_master WHERE type='table' AND name='site_data_versions') AS v4`).first();
  const versions = [1, 2, 3].filter(version => found["v" + version]);
  if (found.v4 && await db.prepare("SELECT 1 FROM site_data_versions WHERE version=4").first()) versions.push(4);
  return versions;
}

async function appliedVersions(db) {
  await db.prepare(TRACKING).run();
  const recorded = new Set((await db.prepare("SELECT version FROM schema_migrations").all()).results.map(row => row.version));
  const legacy = (await legacyVersions(db)).filter(version => !recorded.has(version));
  if (legacy.length) await db.batch(legacy.map(version => db.prepare(record(version))));
  return new Set([...recorded, ...legacy]);
}

async function isCurrent(db) {
  try {
    return Boolean(await db.prepare("SELECT 1 FROM schema_migrations WHERE version=?").bind(LATEST).first());
  } catch {
    return false; // schema_migrations does not exist yet.
  }
}

async function migrate(db) {
  const applied = await appliedVersions(db);
  for (const { version, statements } of migrations) {
    if (applied.has(version)) continue;
    // D1 runs a batch as one transaction: a version and its record commit together.
    await db.batch([...statements, TRACKING, record(version)].map(sql => db.prepare(sql)));
  }
}

const initialized = new WeakMap();

async function initialize(db) {
  if (await isCurrent(db)) return;
  try {
    await migrate(db);
  } catch (error) {
    // Another isolate may have applied the same version concurrently.
    if (!await isCurrent(db)) throw error;
  }
}

export function ensureSchema(db) {
  if (!initialized.has(db)) {
    initialized.set(db, initialize(db).catch(error => {
      initialized.delete(db);
      throw error;
    }));
  }
  return initialized.get(db);
}
