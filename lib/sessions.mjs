import { digestToken } from "./agent-tokens.mjs";
import { ensureSchema } from "./schema.mjs";
import { MANAGE } from "./member-permissions.mjs";

const cookieName = "__Host-suphy";
const lifetime = 7 * 86400;
const encode = value => new TextEncoder().encode(value);
const hex = bytes => Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)));
export const now = () => Math.floor(Date.now() / 1000);

export function sameSite(request) {
  const origin = request.headers.get("Origin");
  return request.headers.get("X-Suphy") === "1"
    && (!origin || origin === new URL(request.url).origin)
    && (request.headers.get("Sec-Fetch-Site") || "same-origin") === "same-origin";
}

async function sessionHash(request) {
  const value = request.headers.get("Cookie")?.split(/; */).find(c => c.startsWith(cookieName + "="))?.slice(cookieName.length + 1);
  return /^[a-f0-9]{64}$/.test(value || "") ? hex(await digestToken(value)) : "";
}

const ROLE = `CASE WHEN p.permissions LIKE '["manage"%' THEN 'admin' ELSE 'student' END AS role`;
const WINDOW = 300;

export async function currentMember(request, db) {
  const hash = await sessionHash(request);
  if (!hash || !db || !sameSite(request)) return null;
  await ensureSchema(db);
  const user = await db.prepare(`SELECT members.id,name,${ROLE},balance,streak,last_day,p.permissions FROM member_sessions s
    JOIN members ON members.id=s.member LEFT JOIN member_permissions p ON p.member=members.id
    WHERE s.hash=? AND s.expires>?`).bind(hash, now()).first();
  return user && { ...user, permissions: JSON.parse(user.permissions ?? "[]") };
}

export async function setSession(request, db, member) {
  const token = member ? random() : "";
  const statements = [
    db.prepare("DELETE FROM member_sessions WHERE hash = ? OR expires <= ?").bind(await sessionHash(request), now())
  ];
  if (member) statements.push(db.prepare("INSERT INTO member_sessions VALUES (?, ?, ?)")
    .bind(hex(await digestToken(token)), member, now() + lifetime));
  await db.batch(statements);
  return cookieName + "=" + token + "; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=" + (member ? lifetime : 0);
}

async function derive(password, salt) {
  const key = await crypto.subtle.importKey("raw", encode(password), "PBKDF2", false, ["deriveBits"]);
  // Workers supports up to 100,000 iterations per deriveBits call.
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: encode(salt), iterations: 100000 }, key, 256);
  return hex(new Uint8Array(bits));
}

function sameHash(given, expected) {
  let diff = given.length ^ expected.length;
  for (let i = 0; i < given.length; i++) diff |= given.charCodeAt(i) ^ expected.charCodeAt(i % expected.length);
  return diff === 0;
}

export const passwordMinimum = permissions => permissions.includes(MANAGE) ? 12 : 8;

export function validPassword(password, minimum) {
  return typeof password === "string" && password.length >= minimum && password.length <= 128;
}

// Counts an attempt in each bucket and reports whether any bucket is over its limit.
// Buckets expire WINDOW seconds after their first attempt.
async function overLimit(db, buckets) {
  const time = now();
  const results = await db.batch([
    db.prepare("DELETE FROM login_limits WHERE expires <= ?").bind(time),
    ...buckets.map(([bucket]) => db.prepare(`INSERT INTO login_limits VALUES (?, 1, ?) ON CONFLICT(bucket)
      DO UPDATE SET attempts = attempts + 1 RETURNING attempts`).bind(bucket, time + WINDOW))
  ]);
  return buckets.some(([, max], index) => results[index + 1].results[0].attempts > max);
}

const tooMany = { status: 429, message: "尝试次数过多，请 5 分钟后再试。" };

export async function authenticate(db, request, body, { create = false, registration = false, permissions = [] } = {}) {
  const minimum = create ? passwordMinimum(permissions) : 8;
  const name = typeof body.name === "string" ? body.name.trim().normalize("NFKC") : "";
  if (!/^[\p{L}\p{N}_-]{2,24}$/u.test(name) || !validPassword(body.password, minimum)) {
    return { status: 400, message: "账号限 2–24 个中英文字母、数字、下划线或短横线。密码至少 " + minimum + " 位，最多 128 位。" };
  }
  const ip = request.headers.get("CF-Connecting-IP") || "local";
  if (create) {
    // Accounts created by an administrator are already authenticated and are not rate limited.
    if (registration) {
      if (await overLimit(db, [["register:" + ip, 10]])) return tooMany;
      const settings = await db.prepare("SELECT registration FROM site_settings WHERE id=1").first();
      if (!settings?.registration) return { status: 403, message: "注册已关闭，请联系管理员创建账号。" };
    }
    const id = crypto.randomUUID();
    const salt = random();
    const passwordHash = await derive(body.password, salt);
    const [created] = await db.batch([
      db.prepare(`INSERT INTO members(id,name,salt,password_hash) VALUES (?,?,?,?)
        ON CONFLICT(name) DO NOTHING RETURNING id`).bind(id, name, salt, passwordHash),
      db.prepare("INSERT INTO member_permissions(member,permissions) SELECT id,? FROM members WHERE id=?")
        .bind(JSON.stringify(permissions), id)
    ]);
    return created.results[0] || { status: 409, message: "该账号名已被使用，请换一个。" };
  }
  // Limit guesses per account from one address, and all attempts from one address.
  const accountBucket = "login:" + ip + ":" + name.toLowerCase();
  if (await overLimit(db, [[accountBucket, 10], ["ip:" + ip, 60]])) return tooMany;
  const row = await db.prepare(`SELECT members.id,salt,password_hash,p.permissions FROM members
    LEFT JOIN member_permissions p ON p.member=members.id WHERE name=?`).bind(name).first();
  const hash = await derive(body.password, row?.salt || random());
  if (!row || !sameHash(hash, row.password_hash)) return { status: 401, message: "账号或密码有误。" };
  if (body.adminOnly && !JSON.parse(row.permissions ?? "[]").includes(MANAGE)) {
    return { status: 403, message: "只有管理员账号可以进入系统配置。" };
  }
  await db.prepare("DELETE FROM login_limits WHERE bucket=?").bind(accountBucket).run();
  return { id: row.id };
}

export async function checkPassword(db, member, password) {
  const row = await db.prepare("SELECT salt,password_hash FROM members WHERE id=?").bind(member).first();
  if (!row || typeof password !== "string" || password.length > 128) return false;
  return sameHash(await derive(password, row.salt), row.password_hash);
}

// Replaces the password and signs the account out everywhere. Returns false if the account is missing.
export async function setPassword(db, member, password) {
  const salt = random();
  const passwordHash = await derive(password, salt);
  const [updated] = await db.batch([
    db.prepare("UPDATE members SET salt=?,password_hash=? WHERE id=? RETURNING id").bind(salt, passwordHash, member),
    db.prepare("DELETE FROM member_sessions WHERE member=?").bind(member)
  ]);
  return updated.results.length > 0;
}
