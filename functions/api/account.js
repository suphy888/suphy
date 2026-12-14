import { ensureSchema } from "../../lib/schema.mjs";
import { failure, json, readJsonBody } from "../../lib/maintenance-api.mjs";
import { audit, authorize, pointActor } from "../../lib/principal.mjs";
import {
  ACTING_LIFETIME, checkPassword, createAccount, LEARN, MANAGE, now, sameSite, sessionHash, setPassword, setSession, signIn
} from "../../lib/sessions.mjs";
import { checkIn, dayAt, finishPractice, history, profile, rules, startPractice, validId } from "../../lib/learning.mjs";
import { ADMIN_LAYER, hiddenLayers, PRACTICE_PROJECTS, projectVisible, SELF_LAYER, setHidden } from "../../lib/visibility.mjs";
import { selectProjects } from "../../lib/projects.mjs";

const number = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const ruleNames = ["per_correct", "completion", "checkin", "streak_bonus"];
const title = value => typeof value === "string" ? value.trim() : "";

async function userView(db, principal) {
  const account = await db.prepare("SELECT id,name,balance,streak,last_day FROM members WHERE id=?").bind(principal.account.id).first();
  if (!account) return null;
  return {
    ...account, mode: principal.mode, permissions: principal.permissions, canAct: principal.canAct,
    actor: principal.actor, token: principal.token, acting: principal.acting
  };
}

// Management of the account in use: its point rules, manual adjustments, rewards and visible projects.
async function manage(db, principal, body) {
  const { action, id, amount } = body;
  const member = principal.account.id;
  if (action === "rules") {
    if (body.inherit === true) {
      await db.batch([
        db.prepare("DELETE FROM member_point_rules WHERE member=?").bind(member),
        audit(db, principal, "rules.inherit", member)
      ]);
      return json({});
    }
    const values = ruleNames.map(name => body[name]);
    if (!values.every(value => number(value, 0, 1000)) || !number(body.daily_rounds, 1, 100)) {
      return failure(400, "rules", "每项积分须为 0–1000 的整数，每天计分轮数为 1–100。");
    }
    await db.batch([
      db.prepare(`INSERT INTO member_point_rules(member,per_correct,completion,checkin,streak_bonus,daily_rounds) VALUES (?,?,?,?,?,?)
        ON CONFLICT(member) DO UPDATE SET per_correct=excluded.per_correct,completion=excluded.completion,
        checkin=excluded.checkin,streak_bonus=excluded.streak_bonus,daily_rounds=excluded.daily_rounds`).bind(member, ...values, body.daily_rounds),
      audit(db, principal, "rules.set", member, { ...Object.fromEntries(ruleNames.map((name, i) => [name, values[i]])), daily_rounds: body.daily_rounds })
    ]);
    return json({});
  }
  if (action === "reward") {
    const label = title(body.label);
    if (!label || label.length > 60 || !number(amount, 1, 100000)) return failure(400, "reward", "请填写奖励名称（最多 60 字）和 1–100000 的积分。");
    const reward = crypto.randomUUID();
    await db.batch([
      db.prepare("INSERT INTO rewards(id,title,cost,member) VALUES (?,?,?,?)").bind(reward, label, amount, member),
      audit(db, principal, "reward.create", member, { reward, title: label, cost: amount })
    ]);
    return json({ id: reward }, 201);
  }
  if (action === "retire" && validId(id)) {
    const [retired] = await db.batch([
      db.prepare("UPDATE rewards SET active=0 WHERE id=? AND member=? AND active=1 RETURNING id").bind(id, member),
      db.prepare(`INSERT INTO audit_log(actor,token,subject,action,detail) SELECT ?,?,?,'reward.retire',? WHERE changes() > 0`)
        .bind(principal.actor.id, principal.token?.id ?? null, member, JSON.stringify({ reward: id }))
    ]);
    return retired.results.length ? json({}) : failure(404, "reward_missing", "奖励不存在或已下架。");
  }
  if (action === "projects") {
    if (!await setHidden(db, member, SELF_LAYER, body.hidden)) return failure(400, "projects", "请选择有效栏目。");
    await audit(db, principal, "projects.self", member, { hidden: body.hidden }).run();
    return json({});
  }
  if (action === "adjust") {
    const label = title(body.label);
    if (!validId(body.requestId) || !label || label.length > 80 || !amount || !number(amount, -100000, 100000)) {
      return failure(400, "adjust", "请填写原因（最多 80 字）和非零的调整积分。");
    }
    const [event] = await db.batch([
      db.prepare(`INSERT INTO point_events(member,event_key,kind,day,label,delta,actor,token)
        SELECT id,?,'adjust',?,?,?,?,? FROM members WHERE id=? AND balance+?>=0
        ON CONFLICT(member,event_key) DO NOTHING RETURNING id,delta`)
        .bind("adjust:" + body.requestId, dayAt(), label, amount, ...pointActor(principal), member, amount),
      // Recorded only when the adjustment was applied.
      db.prepare(`INSERT INTO audit_log(actor,token,subject,action,detail)
        SELECT ?,?,?,'points.adjust',? WHERE changes() > 0`)
        .bind(principal.actor.id, principal.token?.id ?? null, member, JSON.stringify({ amount, label }))
    ]);
    return event.results.length ? json(event.results[0]) : failure(409, "adjust", "余额不足或重复提交。");
  }
  if (action === "fulfill" && number(id, 1, Number.MAX_SAFE_INTEGER)) {
    const [event] = await db.batch([
      db.prepare("UPDATE point_events SET fulfilled=1 WHERE id=? AND member=? AND kind='redeem' AND fulfilled=0 RETURNING id")
        .bind(id, member),
      db.prepare(`INSERT INTO audit_log(actor,token,subject,action,detail) SELECT ?,?,?,'reward.fulfill',? WHERE changes() > 0`)
        .bind(principal.actor.id, principal.token?.id ?? null, member, JSON.stringify({ event: id }))
    ]);
    return event.results.length ? json({}) : failure(409, "fulfilled", "该兑换已处理或不存在。");
  }
  return null;
}

async function actAs(request, db, principal, body) {
  if (body.action === "stopActing") {
    const hash = await sessionHash(request);
    const ended = await db.prepare("SELECT acting_as FROM member_sessions WHERE hash=? AND acting_as IS NOT NULL").bind(hash).first();
    if (ended) {
      await db.batch([
        db.prepare("UPDATE member_sessions SET acting_as=NULL,acting_mode=NULL,acting_until=NULL WHERE hash=?").bind(hash),
        audit(db, principal, "act.stop", ended.acting_as)
      ]);
    }
    return json({});
  }
  if (!principal.canAct) return failure(403, "admin_required", "需要使用管理密码登录且拥有全局管理权限。");
  if (!validId(body.id) || ![LEARN, MANAGE].includes(body.mode) || body.id === principal.actor.id) {
    return failure(400, "act_as", "请选择其他账号和代入方式。");
  }
  const until = now() + ACTING_LIFETIME;
  const [started] = await db.batch([
    db.prepare(`UPDATE member_sessions SET acting_as=?,acting_mode=?,acting_until=MIN(?,expires)
      WHERE hash=? AND EXISTS (SELECT 1 FROM members WHERE id=?) RETURNING acting_until`)
      .bind(body.id, body.mode, until, await sessionHash(request), body.id),
    db.prepare(`INSERT INTO audit_log(actor,subject,action,detail) SELECT ?,?,'act.start',? WHERE changes() > 0`)
      .bind(principal.actor.id, body.id, JSON.stringify({ mode: body.mode }))
  ]);
  return started.results.length ? json({ until: started.results[0].acting_until }) : failure(404, "account_missing", "账号不存在。");
}

export async function onRequest({ request, env }) {
  const db = env.SUPHY_DB;
  const browser = !request.headers.has("Authorization");
  if (browser && !sameSite(request)) return failure(403, "origin", "请从本站操作。");
  if (!db) return failure(503, "unavailable", "尚未配置账号数据库。");
  try {
    await ensureSchema(db);
    const { principal, response } = await authorize(request, env);
    if (response) return response;
    const usable = principal?.account && principal.mode;
    if (request.method === "GET") {
      const params = new URL(request.url).searchParams;
      if (params.has("history")) {
        if (principal?.mode !== MANAGE) return failure(403, "manage_required", "需要管理模式。");
        const before = params.get("before");
        if (before !== null && !number(Number(before), 1, Number.MAX_SAFE_INTEGER)) return failure(400, "history", "页码无效。");
        return json(await history(db, principal.account.id, before === null ? null : Number(before)));
      }
      const user = usable ? await userView(db, principal) : null;
      const details = user && params.has("profile") ? await profile(db, user) : {};
      if (user && params.has("profile") && principal.mode === MANAGE) {
        const layers = await hiddenLayers(db, user.id);
        Object.assign(details, {
          projects: (await selectProjects(db).all()).results, adminHidden: layers[ADMIN_LAYER], selfHidden: layers[SELF_LAYER]
        });
      }
      return json({ user, rules: await rules(db, user?.id ?? null), ...details });
    }
    if (request.method !== "POST") return failure(405, "method", "请使用 GET 或 POST。");
    const body = await readJsonBody(request, 4096);
    if (!body?.action) return failure(400, "invalid", "请求无效。");
    const { action } = body;
    if (["login", "register", "logout"].includes(action) && !browser) return failure(400, "browser_only", "请在网页上登录。");
    if (action === "logout") return json({}, 200, { "Set-Cookie": await setSession(request, db) });
    if (action === "login") {
      const result = await signIn(db, request, body);
      if (!result.id) return failure(result.status, "account", result.message);
      if (body.adminOnly && (result.mode !== MANAGE || !result.permissions.length)) {
        return failure(403, "admin_required", "请使用管理密码登录拥有全局管理权限的账号。");
      }
      return json({ mode: result.mode }, 200, { "Set-Cookie": await setSession(request, db, result.id, result.mode) });
    }
    if (action === "register") {
      const result = await createAccount(db, request, body, { registration: true });
      if (!result.id) return failure(result.status, "account", result.message);
      await audit(db, { actor: result, token: null }, "account.register", result.id).run();
      return json({ mode: LEARN }, 200, { "Set-Cookie": await setSession(request, db, result.id, LEARN) });
    }
    if (!principal) return failure(401, "login", "请先登录。");
    if (action === "actAs" || action === "stopActing") {
      if (principal.kind !== "session") return failure(400, "act_as", "令牌请使用 X-Suphy-Act-As 请求头代为管理其他账号。");
      return await actAs(request, db, principal, body);
    }
    if (!usable) return failure(403, "account_scope", "此令牌没有管理本账号的权限。");
    if (action === "changePassword") {
      if (principal.kind !== "session" || principal.acting) return failure(403, "password", "请登录本人账号后修改密码。");
      const which = body.which === MANAGE ? MANAGE : LEARN;
      if (which === MANAGE && principal.mode !== MANAGE) return failure(403, "manage_required", "修改管理密码需要使用管理密码登录。");
      if (!await checkPassword(db, principal.actor.id, principal.mode, body.current)) return failure(403, "password", "当前密码有误。");
      const result = await setPassword(db, principal.actor.id, which, body.password);
      if (result !== true) return failure(400, "password", typeof result === "string" ? result : "账号不存在。");
      await audit(db, principal, "password.change", principal.actor.id, { which }).run();
      // Signs out every device, then starts a new session here.
      return json({}, 200, { "Set-Cookie": await setSession(request, db, principal.actor.id, principal.mode) });
    }
    const member = principal.account.id;
    const managing = ["rules", "adjust", "fulfill", "reward", "retire", "projects"];
    if (principal.kind === "token" && !managing.includes(action)) {
      return failure(403, "token_learning", "令牌只能代替账号做管理，不能用于学习。");
    }
    const who = pointActor(principal);
    let result = null;
    if (action === "checkin") {
      const event = await checkIn(db, member, who);
      result = event ? json(event) : failure(409, "duplicate", "今天已经签到。");
    } else if (action === "start") {
      const project = PRACTICE_PROJECTS[body.subject];
      if (project && !await projectVisible(db, member, project)) return failure(403, "project_hidden", "这个栏目对当前账号不可见。");
      const round = await startPractice(db, member, body);
      result = round ? json(round) : failure(400, "invalid", "请求无效。");
    } else if (action === "finish") {
      const outcome = await finishPractice(db, member, body, who);
      result = outcome ? json(outcome) : failure(409, "round", "测验无效、已过期或账号已切换。");
    } else if (action === "redeem" && validId(body.id) && validId(body.requestId)) {
      const event = await db.prepare(`INSERT INTO point_events(member,event_key,kind,day,label,delta,actor,token)
        SELECT members.id,?,'redeem',?,title,-cost,?,? FROM rewards,members
        WHERE rewards.id=? AND active=1 AND rewards.member=members.id AND members.id=? AND balance>=cost
        ON CONFLICT(member,event_key) DO NOTHING RETURNING delta`)
        .bind("redeem:" + body.requestId, dayAt(), ...who, body.id, member).first();
      result = event ? json(event) : failure(409, "unavailable", "积分不足、重复提交或奖励已下架。");
    } else if (managing.includes(action)) {
      if (principal.mode !== MANAGE) return failure(403, "manage_required", "需要使用管理密码登录。");
      return await manage(db, principal, body) || failure(400, "invalid", "请求无效。");
    }
    if (!result) return failure(400, "invalid", "请求无效。");
    // Learning done while acting as another account is audited; the point events also name the actor.
    if (principal.acting && result.ok && action !== "start") {
      await audit(db, principal, "act." + action, member, await result.clone().json()).run();
    }
    return result;
  } catch (error) {
    console.error("Account storage", error.name, error.message);
    return failure(503, "unavailable", "账号服务暂不可用，请检查 D1 绑定及数据库迁移。");
  }
}
