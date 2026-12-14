import { ensureAccounts } from "../../lib/account-schema.mjs";
import { authorizeMaintenance, failure, json, readJsonBody } from "../../lib/maintenance-api.mjs";
import { authenticate } from "../../lib/sessions.mjs";
import { dayAt, rules, validId } from "../../lib/learning.mjs";

const number = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const title = value => typeof value === "string" ? value.trim() : "";

export async function onRequest({ request, env }) {
  const { response, principal } = await authorizeMaintenance(request, env, ["GET","POST"], { adminOnly: true });
  if (response) return response;
  const db = env.SUPHY_DB;
  if (!db) return failure(503,"unavailable","尚未配置数据库。");
  try {
    await ensureAccounts(db);
    if (request.method === "GET") {
      const [members, rewards, pending] = await db.batch([
        db.prepare("SELECT id,name,role,balance FROM members ORDER BY name"),
        db.prepare("SELECT id,title,cost FROM rewards WHERE active=1 ORDER BY cost,title"),
        db.prepare(`SELECT e.id,m.name,e.label,e.day,-e.delta AS cost FROM point_events e JOIN members m ON m.id=e.member
          WHERE kind='redeem' AND fulfilled=0 ORDER BY e.id`)
      ]);
      return json({ members: members.results, rewards: rewards.results, pending: pending.results, rules: await rules(db) });
    }
    const body = await readJsonBody(request, 4096);
    const { action, id, amount } = body || {};
    if (action === "createAdmin") {
      const result = await authenticate(db, request, body, "admin");
      return result.id ? json({},201) : failure(result.status, "account", result.message);
    }
    if (action === "theme" && [body.accent, body.primary].every(c => c === null || (typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c)))) {
      await db.prepare("UPDATE site_settings SET accent=?,primary_color=? WHERE id=1").bind(body.accent, body.primary).run();
      return json({});
    }
    if (action === "rules") {
      const values = [body.per_correct, body.completion, body.checkin, body.streak_bonus];
      if (typeof body.registration === "boolean" && values.every(n => number(n,0,1000))) {
        await db.prepare("UPDATE site_settings SET registration=?,per_correct=?,completion=?,checkin=?,streak_bonus=? WHERE id=1")
          .bind(Number(body.registration), ...values).run();
        return json({});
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
