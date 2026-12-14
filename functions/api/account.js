import { ensureSchema } from "../../lib/schema.mjs";
import { failure, json, readJsonBody } from "../../lib/maintenance-api.mjs";
import { authenticate, checkPassword, currentMember, passwordMinimum, sameSite, setPassword, setSession, validPassword } from "../../lib/sessions.mjs";
import { checkIn, dayAt, finishPractice, profile, rules, startPractice, validId } from "../../lib/learning.mjs";

export async function onRequest({ request, env }) {
  const db = env.SUPHY_DB;
  if (!sameSite(request)) return failure(403, "origin", "请从本站操作。");
  if (!db) return failure(503, "unavailable", "尚未配置账号数据库。");
  try {
    await ensureSchema(db);
    if (request.method === "GET") {
      const user = await currentMember(request, db);
      const details = user && new URL(request.url).searchParams.has("profile") ? await profile(db, user) : {};
      return json({ user, rules: await rules(db, user?.id), ...details });
    }
    if (request.method !== "POST") return failure(405, "method", "请使用 GET 或 POST。");
    const body = await readJsonBody(request, 4096);
    if (!body?.action) return failure(400, "invalid", "请求无效。");
    const { action } = body;
    if (action === "logout") return json({}, 200, { "Set-Cookie": await setSession(request, db, null) });
    if (action === "login" || action === "register") {
      const result = await authenticate(db, request, body, action === "register" ? { create: true, registration: true } : undefined);
      if (!result.id) return failure(result.status, "account", result.message);
      return json({}, 200, { "Set-Cookie": await setSession(request, db, result.id) });
    }
    const user = await currentMember(request, db);
    if (!user) return failure(401, "login", "请先登录。");
    if (action === "changePassword") {
      const minimum = passwordMinimum(user.permissions);
      if (!validPassword(body.password, minimum)) return failure(400, "password", "新密码至少 " + minimum + " 位，最多 128 位。");
      if (!await checkPassword(db, user.id, body.current)) return failure(403, "password", "当前密码有误。");
      // Signs out every device, then starts a new session here.
      await setPassword(db, user.id, body.password);
      return json({}, 200, { "Set-Cookie": await setSession(request, db, user.id) });
    }
    if (action === "checkin") {
      const event = await checkIn(db, user.id);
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
