import { ensureAccounts } from "../../lib/account-schema.mjs";
import { failure, json, readJsonBody } from "../../lib/maintenance-api.mjs";
import { authenticate, currentMember, sameSite, setSession } from "../../lib/sessions.mjs";
import { dayAt, finishPractice, profile, rules, startPractice, validId } from "../../lib/learning.mjs";

export async function onRequest({ request, env }) {
  const db = env.SUPHY_DB;
  if (!sameSite(request)) return failure(403, "origin", "请从本站操作。");
  if (!db) return failure(503, "unavailable", "尚未配置账号数据库。");
  try {
    await ensureAccounts(db);
    if (request.method === "GET") {
      const user = await currentMember(request, db);
      const details = user && new URL(request.url).searchParams.has("profile") ? await profile(db, user) : {};
      return json({ user, rules: await rules(db), ...details });
    }
    if (request.method !== "POST") return failure(405, "method", "请使用 GET 或 POST。");
    const body = await readJsonBody(request, 4096);
    if (!body?.action) return failure(400, "invalid", "请求无效。");
    const { action } = body;
    if (action === "logout") return json({}, 200, { "Set-Cookie": await setSession(request, db, null) });
    if (action === "login" || action === "register") {
      const result = await authenticate(db, request, body, action === "register" ? "student" : null);
      if (!result.id) return failure(result.status, "account", result.message);
      return json({}, 200, { "Set-Cookie": await setSession(request, db, result.id) });
    }
    const user = await currentMember(request, db);
    if (!user) return failure(401, "login", "请先登录。");
    if (action === "checkin") {
      const day = dayAt();
      const event = await db.prepare(`INSERT INTO point_events(member,event_key,kind,day,label,delta)
        SELECT ?,?,'checkin',?,'每日签到',checkin FROM site_settings WHERE id=1
        ON CONFLICT(member,event_key) DO NOTHING RETURNING delta`).bind(user.id,"checkin:" + day,day).first();
      return event ? json(event) : failure(409,"duplicate","今天已经签到。");
    }
    if (action === "start") {
      const round = await startPractice(db, user.id, body);
      if (round) return json(round);
    }
    if (action === "finish") {
      const result = await finishPractice(db, user.id, body);
      return result ? json(result) : failure(409, "round", "测验无效、已过期或账号已切换。");
    }
    if (action === "redeem" && validId(body.id) && validId(body.requestId)) {
      const event = await db.prepare(`INSERT INTO point_events(member,event_key,kind,day,label,delta)
        SELECT members.id,?,'redeem',?,title,-cost FROM rewards,members
        WHERE rewards.id=? AND active=1 AND members.id=? AND balance>=cost
        ON CONFLICT(member,event_key) DO NOTHING RETURNING delta`)
        .bind("redeem:" + body.requestId,dayAt(),body.id,user.id).first();
      return event ? json(event) : failure(409,"unavailable","积分不足、重复提交或奖励已下架。");
    }
    return failure(400, "invalid", "请求无效。");
  } catch (error) {
    console.error("Account storage", error.name);
    return failure(503, "unavailable", "账号服务暂不可用，请检查 D1 绑定及数据库迁移。");
  }
}
