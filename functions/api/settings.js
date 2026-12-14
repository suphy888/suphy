import { ensureSchema } from "../../lib/schema.mjs";
import { authorizeMaintenance, failure, json, readJsonBody } from "../../lib/maintenance-api.mjs";
import { authenticate, passwordMinimum, setPassword, validPassword } from "../../lib/sessions.mjs";
import { dayAt, rules, validId } from "../../lib/learning.mjs";
import { MANAGE, normalizeMemberPermissions, setMemberPermissions } from "../../lib/member-permissions.mjs";
import { changeProject, selectProjects } from "../../lib/projects.mjs";

const number = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const title = value => typeof value === "string" ? value.trim() : "";
const ruleNames = ["per_correct", "completion", "checkin", "streak_bonus"];

async function pointHistory(db, member, cursor) {
  if (!validId(member) || (cursor !== null && !number(Number(cursor), 1, Number.MAX_SAFE_INTEGER))) {
    return failure(400, "history_params", "请选择有效账号和流水页码。");
  }
  const before = cursor === null ? null : Number(cursor);
  const [account, history] = await db.batch([
    db.prepare("SELECT id,name,balance FROM members WHERE id=?").bind(member),
    db.prepare(`SELECT e.id,e.day,e.kind,e.label,e.delta,e.fulfilled,
      CASE WHEN e.actor='key' THEN '站点管理员密钥' ELSE a.name END AS actor
      FROM point_events e LEFT JOIN members a ON a.id=e.actor
      WHERE e.member=? AND e.id <= ? ORDER BY e.id DESC LIMIT 51`)
      .bind(member, before === null ? Number.MAX_SAFE_INTEGER : before - 1)
  ]);
  if (!account.results.length) return failure(404, "account_missing", "账号不存在。");
  const entries = history.results.slice(0, 50);
  return json({ account: account.results[0], entries, next: history.results.length > 50 ? entries.at(-1).id : null });
}

export async function onRequest({ request, env }) {
  const { response, principal } = await authorizeMaintenance(request, env, ["GET","POST"], { adminOnly: true });
  if (response) return response;
  const db = env.SUPHY_DB;
  if (!db) return failure(503,"unavailable","尚未配置数据库。");
  try {
    await ensureSchema(db);
    if (request.method === "GET") {
      const params = new URL(request.url).searchParams;
      if (params.has("member")) return await pointHistory(db, params.get("member"), params.get("before"));
      const [members, rewards, pending, projects, memberRules] = await db.batch([
        db.prepare(`SELECT m.id,m.name,CASE WHEN p.permissions LIKE '["manage"%' THEN 'admin' ELSE 'student' END AS role,
          m.balance,p.permissions FROM members m
          LEFT JOIN member_permissions p ON p.member=m.id ORDER BY m.name`),
        db.prepare("SELECT id,title,cost FROM rewards WHERE active=1 ORDER BY cost,title"),
        db.prepare(`SELECT e.id,m.name,e.label,e.day,-e.delta AS cost FROM point_events e JOIN members m ON m.id=e.member
          WHERE kind='redeem' AND fulfilled=0 ORDER BY e.id`),
        selectProjects(db),
        db.prepare("SELECT member,per_correct,completion,checkin,streak_bonus FROM member_point_rules")
      ]);
      return json({
        members: members.results.map(member => ({ ...member, permissions: JSON.parse(member.permissions ?? "[]") })),
        rewards: rewards.results, pending: pending.results, projects: projects.results,
        memberRules: memberRules.results, rules: await rules(db)
      });
    }
    const body = await readJsonBody(request, 4096);
    const { action, id, amount } = body || {};
    if (action === "createAdmin" || action === "createAccount" || action === "accountPermissions") {
      const permissions = normalizeMemberPermissions(body.permissions === undefined && action !== "accountPermissions"
        ? (action === "createAdmin" ? [MANAGE] : []) : body.permissions);
      if (!permissions || (action === "createAdmin" && !permissions.includes(MANAGE))) {
        return failure(400, "invalid_permissions", "请提供有效权限。密钥管理权限需要同时授予管理权限。");
      }
      if (!principal.siteKey && (action === "accountPermissions" || permissions.length)) {
        return failure(403, "site_key_required", "请使用站点管理员密钥创建管理账号或修改账号权限。");
      }
      if (action === "accountPermissions") {
        if (!validId(id)) return failure(400, "account_id", "请选择有效账号。");
        return await setMemberPermissions(db, id, permissions) ? json({}) : failure(404, "account_missing", "账号不存在。");
      }
      const result = await authenticate(db, request, body, { create: true, permissions });
      return result.id ? json({ id: result.id }, 201) : failure(result.status, "account", result.message);
    }
    if (["createProject", "updateProject", "deleteProject"].includes(action)) return await changeProject(db, body);
    if (action === "theme" && [body.accent, body.primary].every(c => c === null || (typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c)))) {
      await db.prepare("UPDATE site_settings SET accent=?,primary_color=? WHERE id=1").bind(body.accent, body.primary).run();
      return json({});
    }
    if (action === "rules") {
      const values = ruleNames.map(name => body[name]);
      if (typeof body.registration === "boolean" && values.every(n => number(n,0,1000)) && number(body.daily_rounds,1,100)) {
        await db.prepare("UPDATE site_settings SET registration=?,per_correct=?,completion=?,checkin=?,streak_bonus=?,daily_rounds=? WHERE id=1")
          .bind(Number(body.registration), ...values, body.daily_rounds).run();
        return json({});
      }
    }
    if (action === "resetPassword") {
      if (!validId(id)) return failure(400, "account_id", "请选择有效账号。");
      const target = await db.prepare("SELECT permissions FROM member_permissions WHERE member=?").bind(id).first();
      if (!target) return failure(404, "account_missing", "账号不存在。");
      const permissions = JSON.parse(target.permissions);
      // Resetting another administrator's password would hand over their permissions.
      if (permissions.includes(MANAGE) && !principal.siteKey) {
        return failure(403, "site_key_required", "重置管理员密码需要使用站点管理员密钥。");
      }
      const minimum = passwordMinimum(permissions);
      if (!validPassword(body.password, minimum)) {
        return failure(400, "password", "新密码至少 " + minimum + " 位，最多 128 位。");
      }
      return await setPassword(db, id, body.password) ? json({}) : failure(404, "account_missing", "账号不存在。");
    }
    if (action === "memberRules" && validId(id)) {
      if (body.inherit === true) {
        await db.prepare("DELETE FROM member_point_rules WHERE member=?").bind(id).run();
        return json({});
      }
      const values = ruleNames.map(name => body[name]);
      if (values.every(value => number(value, 0, 1000))) {
        const saved = await db.prepare(`INSERT INTO member_point_rules(member,per_correct,completion,checkin,streak_bonus)
          SELECT id,?,?,?,? FROM members WHERE id=?
          ON CONFLICT(member) DO UPDATE SET per_correct=excluded.per_correct,completion=excluded.completion,
          checkin=excluded.checkin,streak_bonus=excluded.streak_bonus RETURNING member`).bind(...values, id).first();
        return saved ? json({}) : failure(404, "account_missing", "账号不存在。");
      }
    }
    const label = title(body.label);
    if (action === "adjust" && validId(id) && validId(body.requestId) && label && label.length <= 80 && amount && number(amount,-100000,100000)) {
      const event = await db.prepare(`INSERT INTO point_events(member,event_key,kind,day,label,delta,actor)
        SELECT id,?,'adjust',?,?,?,? FROM members WHERE id=? AND balance+?>=0
        ON CONFLICT(member,event_key) DO NOTHING RETURNING delta`)
        .bind("adjust:" + body.requestId,dayAt(),label,amount,principal.member || "key",id,amount).first();
      return event ? json(event) : failure(409,"adjust","余额不足、重复提交或账号不存在。");
    }
    if (action === "reward" && label && label.length <= 60 && number(amount,1,100000)) {
      await db.prepare("INSERT INTO rewards(id,title,cost) VALUES (?,?,?)").bind(crypto.randomUUID(),label,amount).run();
      return json({},201);
    }
    if (action === "retire" && validId(id)) {
      await db.prepare("UPDATE rewards SET active=0 WHERE id=?").bind(id).run();
      return json({});
    }
    if (action === "fulfill" && number(id,1,Number.MAX_SAFE_INTEGER)) {
      const event = await db.prepare("UPDATE point_events SET fulfilled=1 WHERE id=? AND kind='redeem' AND fulfilled=0 RETURNING id").bind(id).first();
      return event ? json({}) : failure(409,"fulfilled","该兑换已处理或不存在。");
    }
    return failure(400,"invalid","请检查输入内容。");
  } catch (error) {
    console.error("Settings storage", error.name);
    return failure(503,"unavailable","请检查 D1 绑定及账号数据库迁移。");
  }
}
