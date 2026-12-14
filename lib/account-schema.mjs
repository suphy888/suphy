import { siteDataStatements } from "./site-data-schema.mjs";

// Bundle fixed statements for Pages Functions. Tests compare them to 0003_accounts.sql.
// D1 batch runs the migration as one transaction, including the trigger body.
export const statements = [
  `CREATE TABLE IF NOT EXISTS site_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  registration INTEGER NOT NULL DEFAULT 1,
  per_correct INTEGER NOT NULL DEFAULT 1,
  completion INTEGER NOT NULL DEFAULT 2,
  checkin INTEGER NOT NULL DEFAULT 2,
  streak_bonus INTEGER NOT NULL DEFAULT 3,
  accent TEXT,
  primary_color TEXT
)`,
  `INSERT OR IGNORE INTO site_settings (id) VALUES (1)`,
  `CREATE TABLE IF NOT EXISTS members (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  role TEXT NOT NULL CHECK (role IN ('admin','student')),
  salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  balance INTEGER NOT NULL DEFAULT 0 CHECK (balance >= 0),
  last_day TEXT,
  streak INTEGER NOT NULL DEFAULT 0
)`,
  `CREATE TABLE IF NOT EXISTS member_sessions (
  hash TEXT PRIMARY KEY,
  member TEXT NOT NULL REFERENCES members(id),
  expires INTEGER NOT NULL
)`,
  `CREATE INDEX IF NOT EXISTS session_expiry ON member_sessions(expires)`,
  `CREATE TABLE IF NOT EXISTS login_limits (bucket TEXT PRIMARY KEY, attempts INTEGER NOT NULL, expires INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS rewards (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  cost INTEGER NOT NULL CHECK (cost > 0),
  active INTEGER NOT NULL DEFAULT 1
)`,
  `CREATE TABLE IF NOT EXISTS practice (
  id TEXT PRIMARY KEY,
  member TEXT NOT NULL REFERENCES members(id),
  subject TEXT NOT NULL,
  questions TEXT NOT NULL,
  expires INTEGER NOT NULL
)`,
  `CREATE INDEX IF NOT EXISTS practice_expiry ON practice(expires)`,
  `CREATE TABLE IF NOT EXISTS point_events (
  id INTEGER PRIMARY KEY,
  member TEXT NOT NULL REFERENCES members(id),
  event_key TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('checkin','add','multiply','adjust','redeem')),
  day TEXT NOT NULL,
  label TEXT NOT NULL,
  delta INTEGER NOT NULL,
  actor TEXT,
  fulfilled INTEGER NOT NULL DEFAULT 0,
  created INTEGER NOT NULL DEFAULT (unixepoch()),
  UNIQUE (member, event_key)
)`,
  `CREATE INDEX IF NOT EXISTS pending_rewards ON point_events(kind, fulfilled, id)`,
  `CREATE INDEX IF NOT EXISTS member_history ON point_events(member, id)`,
  `CREATE TRIGGER IF NOT EXISTS apply_points AFTER INSERT ON point_events BEGIN
  UPDATE members SET balance = balance + NEW.delta WHERE id = NEW.member;
  UPDATE members SET
    streak = CASE WHEN last_day = date(NEW.day, '-1 day') THEN streak + 1 ELSE 1 END,
    last_day = NEW.day
  WHERE id = NEW.member AND NEW.kind IN ('add','multiply')
    AND (last_day IS NULL OR last_day < NEW.day);
END`
];

const initialized = new WeakMap();

async function initialize(db) {
  const versions = await db.prepare(`SELECT name FROM sqlite_master WHERE name IN ('apply_points','site_data_versions')`).all();
  const names = new Set(versions.results.map(row => row.name));
  if (names.has("site_data_versions") && await db.prepare("SELECT 1 FROM site_data_versions WHERE version=4").first()) return;
  const pending = names.has("apply_points") ? siteDataStatements : [...statements, ...siteDataStatements];
  await db.batch(pending.map(sql => db.prepare(sql)));
}

export function ensureAccounts(db) {
  if (!initialized.has(db)) {
    initialized.set(db, initialize(db).catch(error => {
      initialized.delete(db);
      throw error;
    }));
  }
  return initialized.get(db);
}
