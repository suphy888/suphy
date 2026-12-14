export const MANAGE = "manage";
export const MANAGE_KEYS = "manage_keys";

export function normalizeMemberPermissions(value) {
  if (!Array.isArray(value) || value.some(permission => permission !== MANAGE && permission !== MANAGE_KEYS)) return null;
  if (value.includes(MANAGE)) return value.includes(MANAGE_KEYS) ? [MANAGE, MANAGE_KEYS] : [MANAGE];
  return value.length ? null : [];
}

export async function setMemberPermissions(db, id, permissions) {
  // Permissions are the single source of the account role.
  const updated = await db.prepare(`INSERT INTO member_permissions(member,permissions)
    SELECT id,? FROM members WHERE id=? ON CONFLICT(member) DO UPDATE SET permissions=excluded.permissions RETURNING member`)
    .bind(JSON.stringify(permissions), id).first();
  return Boolean(updated);
}
