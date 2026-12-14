import { ensureSchema } from "../../lib/schema.mjs";
import { failure, json, readJsonBody } from "../../lib/maintenance-api.mjs";
import { listTokens, revokeToken } from "../../lib/api-tokens.mjs";
import { audit, authorize } from "../../lib/principal.mjs";
import { ADMIN, createAccount, normalizePermissions, sameSite, setPassword, SITE } from "../../lib/sessions.mjs";
import { rules, validId } from "../../lib/learning.mjs";
import { changeProject, selectProjects } from "../../lib/projects.mjs";

const number = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const title = value => typeof value === "string" ? value.trim() : "";
const ruleNames = ["per_correct", "completion", "checkin", "streak_bonus"];
const projectActions = ["createProject", "updateProject", "deleteProject"];
const siteActions = ["theme", "rules", "reward", "retire", ...projectActions];
const adminActions = ["createAccount", "setPermissions", "resetPassword", "revokeToken"];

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
  if (permissions.includes(SITE)) {
    const [projects, rewards] = await db.batch([
      selectProjects(db), db.prepare("SELECT id,title,cost FROM rewards WHERE active=1 ORDER BY cost,title")
    ]);
    Object.assign(data, { projects: projects.results, rewards: rewards.results });
  }
  if (permissions.includes(ADMIN)) {
    const [members, pending] = await db.batch([
      db.prepare("SELECT id,name,permissions,balance,created FROM members ORDER BY name"),
      db.prepare(`SELECT e.id,e.member,m.name,e.label,e.day,-e.delta AS cost FROM point_events e JOIN members m ON m.id=e.member
        WHERE kind='redeem' AND fulfilled=0 ORDER BY e.id`)
    ]);
    Object.assign(data, {
      members: members.results.map(member => ({ ...member, permissions: JSON.parse(member.permissions) })),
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
  if (!validId(id)) return failure(400, "account_id", "请选择有效账号或 token。");
  if (action === "setPermissions") {
    const permissions = normalizePermissions(body.permissions);
    if (!permissions) return failure(400, "permissions", "请选择有效权限。");
    if (id === principal.actor.id && !permissions.includes(ADMIN)) {
      return failure(409, "own_admin", "不能撤掉自己的管理员权限。");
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
    return exists ? failure(409, "last_admin", "至少需要保留一个管理员。") : failure(404, "account_missing", "账号不存在。");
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
    if (!revoked) return failure(404, "token_missing", "token 不存在。");
    await audit(db, principal, "token.revoke", revoked.member, { token: id }).run();
    return json({});
  }
  return null;
}

async function configure(db, principal, body) {
  const { action, id, amount } = body;
  let response = null;
  if (projectActions.includes(action)) response = await changeProject(db, body);
  else if (action === "theme" && [body.accent, body.primary].every(c => c === null || (typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c)))) {
    await db.prepare("UPDATE site_settings SET accent=?,primary_color=? WHERE id=1").bind(body.accent, body.primary).run();
    response = json({});
  } else if (action === "rules") {
    const values = ruleNames.map(name => body[name]);
    if (typeof body.registration === "boolean" && values.every(n => number(n, 0, 1000)) && number(body.daily_rounds, 1, 100)) {
      await db.prepare("UPDATE site_settings SET registration=?,per_correct=?,completion=?,checkin=?,streak_bonus=?,daily_rounds=? WHERE id=1")
        .bind(Number(body.registration), ...values, body.daily_rounds).run();
      response = json({});
    }
  } else if (action === "reward") {
    const label = title(body.label);
    if (label && label.length <= 60 && number(amount, 1, 100000)) {
      await db.prepare("INSERT INTO rewards(id,title,cost) VALUES (?,?,?)").bind(crypto.randomUUID(), label, amount).run();
      response = json({}, 201);
    }
  } else if (action === "retire" && validId(id)) {
    await db.prepare("UPDATE rewards SET active=0 WHERE id=?").bind(id).run();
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
        ? "正在代入其他账号，请先退出代入。" : "需要使用管理密码登录且拥有管理员或站点配置权限。");
      const params = new URL(request.url).searchParams;
      if (params.has("audit")) {
        if (!permissions.includes(ADMIN)) return failure(403, "admin_required", "需要管理员权限。");
        const before = params.get("before");
        if (before !== null && !number(Number(before), 1, Number.MAX_SAFE_INTEGER)) return failure(400, "audit", "页码无效。");
        return json(await auditPage(db, before === null ? null : Number(before)));
      }
      return json(await overview(db, permissions));
    }
    const body = await readJsonBody(request, 4096);
    const action = body?.action;
    // The bootstrap token can only create accounts, so that a first administrator can be set up.
    if (bootstrap && action !== "createAccount") return failure(403, "bootstrap_only", "管理 token 只能创建账号。");
    if (adminActions.includes(action)) {
      if (!bootstrap && !permissions.includes(ADMIN)) return failure(403, "admin_required", "需要管理员权限。");
      return await administer(db, request, principal, body) || failure(400, "invalid", "请检查输入内容。");
    }
    if (siteActions.includes(action)) {
      if (!permissions.includes(SITE)) return failure(403, "site_required", "需要站点配置权限。");
      return await configure(db, principal, body) || failure(400, "invalid", "请检查输入内容。");
    }
    return failure(400, "invalid", "请检查输入内容。");
  } catch (error) {
    console.error("Settings storage", error.name, error.message);
    return failure(503, "unavailable", "请检查 D1 绑定及账号数据库迁移。");
  }
}
