import { now } from "./sessions.mjs";

export const dayAt = (offset = 0) => new Date(Date.now() + (8 + offset * 24) * 3600000).toISOString().slice(0, 10);
export const validId = id => typeof id === "string" && /^[a-f0-9-]{36}$/.test(id);
export const rules = (db, member = null) => db.prepare(`SELECT s.registration, COALESCE(p.daily_rounds,s.daily_rounds) AS daily_rounds,
  COALESCE(p.per_correct,s.per_correct) AS per_correct, COALESCE(p.completion,s.completion) AS completion,
  COALESCE(p.checkin,s.checkin) AS checkin, COALESCE(p.streak_bonus,s.streak_bonus) AS streak_bonus,
  s.accent, s.primary_color AS "primary", s.font_cjk, s.font_latin, s.font_card FROM site_settings s
  LEFT JOIN member_point_rules p ON p.member=? WHERE s.id=1`).bind(member).first();

// `who` is [actor, token]: the account or token that acted for the member, if not the member itself.
export async function checkIn(db, member, who = [null, null]) {
  const day = dayAt();
  return db.prepare(`INSERT INTO point_events(member,event_key,kind,day,label,delta,actor,token)
    SELECT ?,?,'checkin',?,'每日签到',COALESCE(p.checkin,s.checkin),?,? FROM site_settings s
    LEFT JOIN member_point_rules p ON p.member=? WHERE s.id=1
    ON CONFLICT(member,event_key) DO NOTHING RETURNING delta`).bind(member, "checkin:" + day, day, ...who, member).first();
}

// Point history with the names of whoever acted, newest first, 50 per page.
export async function history(db, member, before = null) {
  const { results } = await db.prepare(`SELECT e.id,e.day,e.kind,e.label,e.delta,e.fulfilled,e.actor,e.token,
    a.name AS actor_name,t.name AS token_name FROM point_events e
    LEFT JOIN members a ON a.id=e.actor LEFT JOIN api_tokens t ON t.id=e.token
    WHERE e.member=? AND e.id<? ORDER BY e.id DESC LIMIT 51`).bind(member, before ?? Number.MAX_SAFE_INTEGER).all();
  const entries = results.slice(0, 50);
  return { entries, next: results.length > 50 ? entries.at(-1).id : null };
}

export async function profile(db, user) {
  const today = dayAt();
  const [rewards, check, custom] = await db.batch([
    db.prepare("SELECT id,title,cost FROM rewards WHERE member=? AND active=1 ORDER BY cost,title").bind(user.id),
    db.prepare("SELECT 1 FROM point_events WHERE member=? AND event_key=?").bind(user.id, "checkin:" + today),
    db.prepare("SELECT 1 FROM member_point_rules WHERE member=?").bind(user.id)
  ]);
  const { entries, next } = await history(db, user.id);
  return { history: entries, next, rewards: rewards.results, checked: !!check.results.length,
    customRules: !!custom.results.length, streak: user.last_day >= dayAt(-1) ? user.streak : 0 };
}

function generate({ subject, mode, range, easy }) {
  const random = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
  if (subject === "add" && [10, 20, 100].includes(mode)) {
    return Array.from({ length: 10 }, () => {
      const min = mode === 100 ? 11 : mode === 20 ? 1 : 0;
      const a = random(mode === 20 ? 2 : min, mode - min);
      return [a, random(min, mode - a)];
    });
  }
  if (subject !== "multiply" || !["classic", "bigrows", "all"].includes(range)) return null;
  const low = range === "bigrows" ? 11 : 1;
  const high = range === "classic" ? (easy ? 5 : 9) : 19;
  const cols = range === "all" ? (easy ? 9 : 19) : (easy ? 5 : 9);
  const pairs = [];
  for (let a = low; a <= (range === "all" ? cols : high); a++) {
    for (let b = 1; b <= cols; b++) {
      if (a < b) continue;
      pairs.push(low === 1 && Math.random() < .5 ? [b, a] : [a, b]);
    }
  }
  for (let i = 0; i < 10; i++) {
    const j = random(i, pairs.length - 1);
    [pairs[i], pairs[j]] = [pairs[j], pairs[i]];
  }
  return pairs.slice(0, 10);
}

const LIFETIME = 7200;
// Ten questions cannot be honestly answered faster than this.
export const MINIMUM_SECONDS = 15;

export async function startPractice(db, member, body) {
  const questions = generate(body);
  if (!questions) return null;
  const id = crypto.randomUUID();
  await db.batch([
    db.prepare("DELETE FROM practice WHERE expires <= ?").bind(now()),
    db.prepare("INSERT INTO practice VALUES (?,?,?,?,?)").bind(id, member, body.subject, JSON.stringify(questions), now() + LIFETIME)
  ]);
  return { id, questions };
}

export async function finishPractice(db, member, { id, answers }, who = [null, null]) {
  if (!validId(id) || !Array.isArray(answers) || answers.length !== 10 ||
      !answers.every(a => a === null || Number.isSafeInteger(a))) return null;
  const round = await db.prepare("SELECT subject,questions,expires FROM practice WHERE id=? AND member=? AND expires>?")
    .bind(id, member, now()).first();
  if (!round) return null;
  const settled = await db.prepare("SELECT delta,label FROM point_events WHERE member=? AND event_key=?")
    .bind(member, "practice:" + id).first();
  if (settled) return settled;
  if (now() - (round.expires - LIFETIME) < MINIMUM_SECONDS) {
    return { delta: 0, scored: false, reason: "fast", message: "答得太快了，本轮不计分。请认真作答。" };
  }
  const add = round.subject === "add";
  const score = JSON.parse(round.questions).filter(([a,b], i) => answers[i] === (add ? a+b : a*b)).length;
  const day = dayAt();
  const label = (add ? "加法" : "乘法") + "测验 · " + score + "/10";
  // Calculate the first completion bonus and apply the balance in the same write.
  // Rounds beyond the daily limit are not recorded, so they neither pay nor count.
  const event = await db.prepare(`INSERT INTO point_events(member,event_key,kind,day,label,delta,actor,token)
    SELECT m.id, ?, ?, ?, ?, COALESCE(p.per_correct,s.per_correct) * ? + COALESCE(p.completion,s.completion) +
      CASE WHEN m.last_day = date(?, '-1 day') THEN COALESCE(p.streak_bonus,s.streak_bonus) ELSE 0 END, ?, ?
    FROM members m CROSS JOIN site_settings s LEFT JOIN member_point_rules p ON p.member=m.id
    WHERE m.id=? AND s.id=1 AND (SELECT COUNT(*) FROM point_events e
      WHERE e.member=m.id AND e.day=? AND e.kind IN ('add','multiply')) < COALESCE(p.daily_rounds,s.daily_rounds)
    ON CONFLICT(member,event_key) DO NOTHING RETURNING delta,label`)
    .bind("practice:" + id, round.subject, day, label, score, day, ...who, member, day).first();
  if (event) return event;
  const again = await db.prepare("SELECT delta,label FROM point_events WHERE member=? AND event_key=?")
    .bind(member, "practice:" + id).first();
  return again || { delta: 0, scored: false, reason: "limit", message: "今天的计分测验已达上限，明天再来吧。练习仍然有效！" };
}
