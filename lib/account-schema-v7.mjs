// Migration 7, applied by lib/schema.mjs. Tests compare it to migrations/0007_accounts_v2.sql.
// Replaces the account model: two passwords per account, a permission list, per-account API
// tokens and an audit log. Earlier accounts, sessions, points and agent tokens are discarded;
// site settings, rewards, projects and the character catalog are kept.
export const accountStatementsV7 = [
  "DROP TRIGGER IF EXISTS apply_points",
  "DROP TABLE IF EXISTS point_events",
  "DROP TABLE IF EXISTS practice",
  "DROP TABLE IF EXISTS member_sessions",
  "DROP TABLE IF EXISTS member_point_rules",
  "DROP TABLE IF EXISTS member_permissions",
  "DROP TABLE IF EXISTS api_agent_tokens",
  "DROP TABLE IF EXISTS members",
  "DELETE FROM login_limits",
  `CREATE TABLE members (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  learn_salt TEXT NOT NULL,
  learn_hash TEXT NOT NULL,
  manage_salt TEXT NOT NULL,
  manage_hash TEXT NOT NULL,
  permissions TEXT NOT NULL DEFAULT '[]' CHECK (permissions IN ('[]','["admin"]','["site"]','["admin","site"]')),
  balance INTEGER NOT NULL DEFAULT 0 CHECK (balance >= 0),
  last_day TEXT,
  streak INTEGER NOT NULL DEFAULT 0,
  created INTEGER NOT NULL DEFAULT (unixepoch())
)`,
  `CREATE TABLE member_sessions (
  hash TEXT PRIMARY KEY,
  member TEXT NOT NULL REFERENCES members(id),
  mode TEXT NOT NULL CHECK (mode IN ('learn','manage')),
  expires INTEGER NOT NULL,
  acting_as TEXT REFERENCES members(id),
  acting_mode TEXT CHECK (acting_mode IN ('learn','manage')),
  acting_until INTEGER
)`,
  "CREATE INDEX member_sessions_expiry ON member_sessions(expires)",
  "CREATE INDEX member_sessions_member ON member_sessions(member)",
  `CREATE TABLE api_tokens (
  id TEXT PRIMARY KEY,
  member TEXT NOT NULL REFERENCES members(id),
  name TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  suffix TEXT NOT NULL,
  scopes TEXT NOT NULL,
  encrypted TEXT NOT NULL,
  created INTEGER NOT NULL DEFAULT (unixepoch()),
  last_used INTEGER,
  revoked INTEGER
)`,
  "CREATE INDEX api_tokens_member ON api_tokens(member)",
  `CREATE TABLE member_point_rules (
  member TEXT PRIMARY KEY NOT NULL REFERENCES members(id),
  per_correct INTEGER NOT NULL CHECK (per_correct BETWEEN 0 AND 1000),
  completion INTEGER NOT NULL CHECK (completion BETWEEN 0 AND 1000),
  checkin INTEGER NOT NULL CHECK (checkin BETWEEN 0 AND 1000),
  streak_bonus INTEGER NOT NULL CHECK (streak_bonus BETWEEN 0 AND 1000)
)`,
  `CREATE TABLE practice (
  id TEXT PRIMARY KEY,
  member TEXT NOT NULL REFERENCES members(id),
  subject TEXT NOT NULL,
  questions TEXT NOT NULL,
  expires INTEGER NOT NULL
)`,
  "CREATE INDEX practice_expiry ON practice(expires)",
  `CREATE TABLE point_events (
  id INTEGER PRIMARY KEY,
  member TEXT NOT NULL REFERENCES members(id),
  event_key TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('checkin','add','multiply','adjust','redeem')),
  day TEXT NOT NULL,
  label TEXT NOT NULL,
  delta INTEGER NOT NULL,
  actor TEXT,
  token TEXT,
  fulfilled INTEGER NOT NULL DEFAULT 0,
  created INTEGER NOT NULL DEFAULT (unixepoch()),
  UNIQUE (member, event_key)
)`,
  "CREATE INDEX pending_rewards ON point_events(kind, fulfilled, id)",
  "CREATE INDEX member_history ON point_events(member, id)",
  `CREATE TRIGGER apply_points AFTER INSERT ON point_events BEGIN
  UPDATE members SET balance = balance + NEW.delta WHERE id = NEW.member;
  UPDATE members SET
    streak = CASE WHEN last_day = date(NEW.day, '-1 day') THEN streak + 1 ELSE 1 END,
    last_day = NEW.day
  WHERE id = NEW.member AND NEW.kind IN ('add','multiply')
    AND (last_day IS NULL OR last_day < NEW.day);
END`,
  `CREATE TABLE audit_log (
  id INTEGER PRIMARY KEY,
  created INTEGER NOT NULL DEFAULT (unixepoch()),
  actor TEXT,
  token TEXT,
  subject TEXT,
  action TEXT NOT NULL,
  detail TEXT
)`,
  "CREATE INDEX audit_subject ON audit_log(subject, id)"
];
