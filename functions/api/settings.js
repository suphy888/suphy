import { ensureSchema } from "../../lib/schema.mjs";
import { failure, json, readJsonBody } from "../../lib/maintenance-api.mjs";
import { listTokens, revokeToken } from "../../lib/api-tokens.mjs";
import { audit, authorize } from "../../lib/principal.mjs";
import { ADMIN, createAccount, normalizePermissions, sameSite, setPassword } from "../../lib/sessions.mjs";
import { rules, validId } from "../../lib/learning.mjs";
import { changeProject, selectProjects } from "../../lib/projects.mjs";
import { ADMIN_LAYER, setHidden } from "../../lib/visibility.mjs";
import { validFonts } from "../../lib/fonts.mjs";

const number = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const title = value => typeof value === "string" ? value.trim() : "";
const projectActions = ["createProject", "updateProject", "deleteProject"];
// Everything here needs the global permission (全局管理): accounts, their permissions and visible
// projects, registration, the audit log, the appearance (colours and fonts) and the project tree. Point rules,
// adjustments and rewards belong to each account and are managed through /api/account.
const siteActions = ["theme", "fonts", ...projectActions];
const adminActions = ["createAccount", "setPermissions", "resetPassword", "revokeToken", "registration", "projects"];

// Audit entries with the current names of the IDs they record, newest first, 50 per page.
async function auditPage(db, before = null) {
  const { results } = await db.prepare(`SELECT l.id,l.created,l.action,l.detail,l.actor,l.token,l.subject,
    a.name AS actor_name,t.name AS token_name,s.name AS subject_name FROM audit_log l
    LEFT JOIN members a ON a.id=l.actor LEFT JOIN api_tokens t ON t.id=l.token LEFT JOIN members s ON s.id=l.subject
    WHERE l.id<? ORDER BY l.id DESC LIMIT 51`).bind(before ?? Number.MAX_SAFE_INTEGER).all();
  const entries = results.slice(0, 50).map(entry => ({ ...entry, detail: entry.detail && JSON.parse(entry.detail) }));
  return { entries, next: results.length > 50 ? entries.at(-1).id : null };
}

async function overview(db, permissions) {
  const data = { permissions, rules: await rules(db) };
  if (permissions.length) data.projects = (await selectProjects(db).all()).results;
  if (permissions.includes(ADMIN)) {
    const [members, pending, hidden] = await db.batch([
      db.prepare("SELECT id,name,permissions,balance,created FROM members ORDER BY name"),
      db.prepare(`SELECT e.id,e.member,m.name,e.label,e.day,-e.delta AS cost FROM point_events e JOIN members m ON m.id=e.member
        WHERE kind='redeem' AND fulfilled=0 ORDER BY e.id`),
      db.prepare("SELECT member,project FROM member_hidden_projects WHERE layer=?").bind(ADMIN_LAYER)
    ]);
    Object.assign(data, {
      members: members.results.map(member => ({
        ...member, permissions: JSON.parse(member.permissions),
        hiddenProjects: hidden.results.filter(row => row.member === member.id).map(row => row.project)
      })),
      pending: pending.results, tokens: await listTokens(db), audit: await auditPage(db)
    });
  }
  return data;
}

async function administer(db, request, principal, body) {
  const { action, id } = body;
  if (action === "createAccount") {
    const permissions = normalizePermissions(body.permissions ?? []);
    if (!permissions) return failure(400, "permissions", "请选择有效权限。");
    const created = await createAccount(db, request, body, { permissions });
    if (!created.id) return failure(created.status, "account", created.message);
    await audit(db, principal, "account.create", created.id, { permissions, bootstrap: principal.kind === "bootstrap" }).run();
    return json({ id: created.id }, 201);
  }
  if (action === "registration") {
    if (typeof body.registration !== "boolean") return null;
    await db.batch([
      db.prepare("UPDATE site_settings SET registration=? WHERE id=1").bind(Number(body.registration)),
      audit(db, principal, "site.registration", null, { registration: body.registration })
    ]);
    return json({});
  }
  if (!validId(id)) return failure(400, "account_id", "请选择有效账号或令牌。");
  if (action === "projects") {
    const exists = await db.prepare("SELECT 1 FROM members WHERE id=?").bind(id).first();
    if (!exists) return failure(404, "account_missing", "账号不存在。");
    if (!await setHidden(db, id, ADMIN_LAYER, body.hidden)) return failure(400, "projects", "请选择有效栏目。");
    await audit(db, principal, "projects.admin", id, { hidden: body.hidden }).run();
    return json({});
  }
  if (action === "setPermissions") {
    const permissions = normalizePermissions(body.permissions);
    if (!permissions) return failure(400, "permissions", "请选择有效权限。");
    if (id === principal.actor.id && !permissions.includes(ADMIN)) {
      return failure(409, "own_admin", "不能撤掉自己的全局管理权限。");
    }
    // Keep at least one administrator: the update applies only if another one remains.
    const [updated] = await db.batch([
      db.prepare(`UPDATE members SET permissions=?1 WHERE id=?2 AND (?3 OR EXISTS (
        SELECT 1 FROM members WHERE id<>?2 AND permissions LIKE '%"admin"%')) RETURNING id`)
        .bind(JSON.stringify(permissions), id, Number(permissions.includes(ADMIN))),
      db.prepare(`INSERT INTO audit_log(actor,token,subject,action,detail) SELECT ?,?,?,'account.permissions',? WHERE changes() > 0`)
        .bind(principal.actor.id, principal.token?.id ?? null, id, JSON.stringify({ permissions }))
    ]);
    if (updated.results.length) return json({});
    const exists = await db.prepare("SELECT 1 FROM members WHERE id=?").bind(id).first();
    return exists ? failure(409, "last_admin", "至少需要保留一个全局管理账号。") : failure(404, "account_missing", "账号不存在。");
  }
  if (action === "resetPassword") {
    const result = await setPassword(db, id, body.which, body.password);
    if (result === false) return failure(404, "account_missing", "账号不存在。");
    if (result !== true) return failure(400, "password", result);
    await audit(db, principal, "password.reset", id, { which: body.which }).run();
    return json({});
  }
  if (action === "revokeToken") {
    const revoked = await revokeToken(db, id);
    if (!revoked) return failure(404, "token_missing", "令牌不存在。");
    await audit(db, principal, "token.revoke", revoked.member, { token: id }).run();
    return json({});
  }
  return null;
}

async function configure(db, principal, body) {
  const { action } = body;
  let response = null;
  if (projectActions.includes(action)) response = await changeProject(db, body);
  else if (action === "theme" && [body.accent, body.primary].every(c => c === null || (typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c)))) {
    await db.prepare("UPDATE site_settings SET accent=?,primary_color=? WHERE id=1").bind(body.accent, body.primary).run();
    response = json({});
  } else if (action === "fonts" && validFonts(body)) {
    await db.prepare("UPDATE site_settings SET font_cjk=?,font_latin=?,font_card=? WHERE id=1")
      .bind(body.font_cjk, body.font_latin, body.font_card).run();
    response = json({});
  }
  if (response?.ok) {
    const { action: _, ...detail } = body;
    await audit(db, principal, "site." + action, null, detail).run();
  }
  return response;
}

export async function onRequest({ request, env }) {
  const methods = ["GET", "POST"];
  if (!methods.includes(request.method)) return failure(405, "method", "请使用 GET 或 POST。", {}, { Allow: methods.join(", ") });
  if (!request.headers.has("Authorization") && !sameSite(request)) return failure(403, "origin", "请从本站操作。");
  const db = env.SUPHY_DB;
  if (!db) return failure(503, "unavailable", "尚未配置数据库。");
  try {
    await ensureSchema(db);
    const { principal, response } = await authorize(request, env);
    if (response) return response;
    if (!principal) return failure(401, "login", "请先登录。");
    const bootstrap = principal.kind === "bootstrap";
    const { permissions } = principal;
    if (request.method === "GET") {
      if (bootstrap) return json({ bootstrap: true, permissions: [] });
      if (!permissions.length) return failure(403, "permission_required", principal.acting
        ? "正在代入其他账号，请先退出代入。" : "需要使用管理密码登录且拥有全局管理权限。");
      const params = new URL(request.url).searchParams;
      if (params.has("audit")) {
        if (!permissions.includes(ADMIN)) return failure(403, "admin_required", "需要全局管理权限。");
        const before = params.get("before");
        if (before !== null && !number(Number(before), 1, Number.MAX_SAFE_INTEGER)) return failure(400, "audit", "页码无效。");
        return json(await auditPage(db, before === null ? null : Number(before)));
      }
      return json(await overview(db, permissions));
    }
    const body = await readJsonBody(request, 4096);
    const action = body?.action;
    // The bootstrap token can only create accounts, so that a first administrator can be set up.
    if (bootstrap && action !== "createAccount") return failure(403, "bootstrap_only", "管理令牌只能创建账号。");
    if (adminActions.includes(action)) {
      if (!bootstrap && !permissions.includes(ADMIN)) return failure(403, "admin_required", "需要全局管理权限。");
      return await administer(db, request, principal, body) || failure(400, "invalid", "请检查输入内容。");
    }
    if (siteActions.includes(action)) {
      if (!permissions.includes(ADMIN)) return failure(403, "admin_required", "需要全局管理权限。");
      return await configure(db, principal, body) || failure(400, "invalid", "请检查输入内容。");
    }
    return failure(400, "invalid", "请检查输入内容。");
  } catch (error) {
    console.error("Settings storage", error.name, error.message);
    return failure(503, "unavailable", "请检查 D1 绑定及账号数据库迁移。");
  }
}
