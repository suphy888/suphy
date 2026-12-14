export const MANAGE = "manage";
export const MANAGE_KEYS = "manage_keys";

export function normalizeMemberPermissions(value) {
  if (!Array.isArray(value) || value.some(permission => permission !== MANAGE && permission !== MANAGE_KEYS)) return null;
  if (value.includes(MANAGE)) return value.includes(MANAGE_KEYS) ? [MANAGE, MANAGE_KEYS] : [MANAGE];
  return value.length ? null : [];
}

export async function setMemberPermissions(db, id, permissions) {
  const [updated] = await db.batch([
    db.prepare("UPDATE members SET role=? WHERE id=? RETURNING id")
      .bind(permissions.includes(MANAGE) ? "admin" : "student", id),
    db.prepare(`INSERT INTO member_permissions(member,permissions)
      SELECT id,? FROM members WHERE id=? ON CONFLICT(member) DO UPDATE SET permissions=excluded.permissions`)
      .bind(JSON.stringify(permissions), id)
  ]);
  return updated.results.length > 0;
}
