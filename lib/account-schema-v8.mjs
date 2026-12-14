// Migration 8, applied by lib/schema.mjs. Tests compare it to migrations/0008_account_scope.sql.
// Point rules (including scored rounds per day) and rewards become per account, and each account
// gets two layers of hidden projects: one set by a global administrator, one by the account's manager.
// The permission list becomes a single global switch, "admin" (全局管理).
const uuid = "lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)), 2) || '-a' || substr(hex(randomblob(2)), 2) || '-' || hex(randomblob(6)))";

export const accountStatementsV8 = [
  `UPDATE members SET permissions = CASE WHEN permissions LIKE '%"admin"%' THEN '["admin"]' ELSE '[]' END`,
  `UPDATE api_tokens SET scopes = CASE
    WHEN scopes LIKE '%"manage"%' AND (scopes LIKE '%"admin"%' OR scopes LIKE '%"site"%') THEN '["manage","admin"]'
    WHEN scopes LIKE '%"manage"%' THEN '["manage"]'
    ELSE '["admin"]' END`,
  "ALTER TABLE rewards ADD COLUMN member TEXT REFERENCES members(id)",
  // Each existing account gets its own copy of the site-wide rewards.
  `INSERT INTO rewards(id,title,cost,active,member)
  SELECT ${uuid}, r.title, r.cost, 1, m.id FROM rewards r CROSS JOIN members m WHERE r.member IS NULL AND r.active = 1`,
  "DELETE FROM rewards WHERE member IS NULL",
  "CREATE INDEX rewards_member ON rewards(member, active)",
  "ALTER TABLE member_point_rules ADD COLUMN daily_rounds INTEGER CHECK (daily_rounds IS NULL OR daily_rounds BETWEEN 1 AND 100)",
  `CREATE TABLE member_hidden_projects (
  member TEXT NOT NULL REFERENCES members(id),
  project TEXT NOT NULL,
  layer TEXT NOT NULL CHECK (layer IN ('admin','self')),
  PRIMARY KEY (member, project, layer)
)`
];
