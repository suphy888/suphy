import { now } from "./sessions.mjs";

export const dayAt = (offset = 0) => new Date(Date.now() + (8 + offset * 24) * 3600000).toISOString().slice(0, 10);
export const validId = id => typeof id === "string" && /^[a-f0-9-]{36}$/.test(id);
export const rules = (db, member = null) => db.prepare(`SELECT s.registration,
  COALESCE(p.per_correct,s.per_correct) AS per_correct, COALESCE(p.completion,s.completion) AS completion,
  COALESCE(p.checkin,s.checkin) AS checkin, COALESCE(p.streak_bonus,s.streak_bonus) AS streak_bonus,
  s.accent, s.primary_color AS "primary" FROM site_settings s
  LEFT JOIN member_point_rules p ON p.member=? WHERE s.id=1`).bind(member).first();

export async function checkIn(db, member) {
  const day = dayAt();
  return db.prepare(`INSERT INTO point_events(member,event_key,kind,day,label,delta)
    SELECT ?,?,'checkin',?,'每日签到',COALESCE(p.checkin,s.checkin) FROM site_settings s
    LEFT JOIN member_point_rules p ON p.member=? WHERE s.id=1
    ON CONFLICT(member,event_key) DO NOTHING RETURNING delta`).bind(member, "checkin:" + day, day, member).first();
}

export async function profile(db, user) {
  const today = dayAt();
  const [history, rewards, check] = await db.batch([
    db.prepare("SELECT day, label, delta, kind, fulfilled FROM point_events WHERE member=? ORDER BY id DESC LIMIT 50").bind(user.id),
    db.prepare("SELECT id,title,cost FROM rewards WHERE active=1 ORDER BY cost,title"),
    db.prepare("SELECT 1 FROM point_events WHERE member=? AND event_key=?").bind(user.id, "checkin:" + today)
  ]);
  return { history: history.results, rewards: rewards.results, checked: !!check.results.length,
    streak: user.last_day >= dayAt(-1) ? user.streak : 0 };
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

export async function startPractice(db, member, body) {
  const questions = generate(body);
  if (!questions) return null;
  const id = crypto.randomUUID();
  await db.batch([
    db.prepare("DELETE FROM practice WHERE expires <= ?").bind(now()),
    db.prepare("INSERT INTO practice VALUES (?,?,?,?,?)").bind(id, member, body.subject, JSON.stringify(questions), now() + 7200)
  ]);
  return { id, questions };
}

export async function finishPractice(db, member, { id, answers }) {
  if (!validId(id) || !Array.isArray(answers) || answers.length !== 10 ||
      !answers.every(a => a === null || Number.isSafeInteger(a))) return null;
  const round = await db.prepare("SELECT subject,questions FROM practice WHERE id=? AND member=? AND expires>?")
    .bind(id, member, now()).first();
  if (!round) return null;
  const add = round.subject === "add";
  const score = JSON.parse(round.questions).filter(([a,b], i) => answers[i] === (add ? a+b : a*b)).length;
  const day = dayAt();
  const label = (add ? "加法" : "乘法") + "测验 · " + score + "/10";
  // Calculate the first completion bonus and apply the balance in the same write.
  const event = await db.prepare(`INSERT INTO point_events(member,event_key,kind,day,label,delta)
    SELECT m.id, ?, ?, ?, ?, COALESCE(p.per_correct,s.per_correct) * ? + COALESCE(p.completion,s.completion) +
      CASE WHEN m.last_day = date(?, '-1 day') THEN COALESCE(p.streak_bonus,s.streak_bonus) ELSE 0 END
    FROM members m CROSS JOIN site_settings s LEFT JOIN member_point_rules p ON p.member=m.id
    WHERE m.id=? AND s.id=1
    ON CONFLICT(member,event_key) DO NOTHING RETURNING delta`)
    .bind("practice:" + id, round.subject, day, label, score, day, member).first();
  return event || db.prepare("SELECT delta FROM point_events WHERE member=? AND event_key=?").bind(member,"practice:" + id).first();
}
