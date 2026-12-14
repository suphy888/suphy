-- One global permission (全局管理); per-account point rules, rounds per day and rewards; two layers of hidden projects per account.
CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied INTEGER NOT NULL DEFAULT (unixepoch()));
UPDATE members SET permissions = CASE WHEN permissions LIKE '%"admin"%' THEN '["admin"]' ELSE '[]' END;
UPDATE api_tokens SET scopes = CASE
    WHEN scopes LIKE '%"manage"%' AND (scopes LIKE '%"admin"%' OR scopes LIKE '%"site"%') THEN '["manage","admin"]'
    WHEN scopes LIKE '%"manage"%' THEN '["manage"]'
    ELSE '["admin"]' END;
ALTER TABLE rewards ADD COLUMN member TEXT REFERENCES members(id);
INSERT INTO rewards(id,title,cost,active,member)
  SELECT lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)), 2) || '-a' || substr(hex(randomblob(2)), 2) || '-' || hex(randomblob(6))), r.title, r.cost, 1, m.id FROM rewards r CROSS JOIN members m WHERE r.member IS NULL AND r.active = 1;
DELETE FROM rewards WHERE member IS NULL;
CREATE INDEX rewards_member ON rewards(member, active);
ALTER TABLE member_point_rules ADD COLUMN daily_rounds INTEGER CHECK (daily_rounds IS NULL OR daily_rounds BETWEEN 1 AND 100);
CREATE TABLE member_hidden_projects (
  member TEXT NOT NULL REFERENCES members(id),
  project TEXT NOT NULL,
  layer TEXT NOT NULL CHECK (layer IN ('admin','self')),
  PRIMARY KEY (member, project, layer)
);
INSERT OR IGNORE INTO schema_migrations(version) VALUES (8);
