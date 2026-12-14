import { digestToken } from "./agent-tokens.mjs";
import { ensureAccounts } from "./account-schema.mjs";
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

export async function currentMember(request, db) {
  const hash = await sessionHash(request);
  if (!hash || !db || !sameSite(request)) return null;
  await ensureAccounts(db);
  const user = await db.prepare(`SELECT members.id,name,role,balance,streak,last_day,p.permissions FROM member_sessions s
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

export async function authenticate(db, request, body, { create = false, registration = false, permissions = [] } = {}) {
  const role = permissions.includes(MANAGE) ? "admin" : "student";
  const minimum = create && role === "admin" ? 12 : 8;
  const name = typeof body.name === "string" ? body.name.trim().normalize("NFKC") : "";
  if (!/^[\p{L}\p{N}_-]{2,24}$/u.test(name) || typeof body.password !== "string" ||
      body.password.length < minimum || body.password.length > 128) {
    return { status: 400, message: "账号限 2–24 个中英文字母、数字、下划线或短横线。密码至少 " + minimum + " 位，最多 128 位。" };
  }
  const time = now();
  const bucket = request.headers.get("CF-Connecting-IP") || "local";
  const [, limit] = await db.batch([
    db.prepare("DELETE FROM login_limits WHERE expires <= ?").bind(time),
    db.prepare(`INSERT INTO login_limits VALUES (?, 1, ?) ON CONFLICT(bucket)
      DO UPDATE SET attempts = attempts + 1 RETURNING attempts`).bind(bucket, time + 300)
  ]);
  if (limit.results[0].attempts > 30) return { status: 429, message: "尝试次数过多，请 5 分钟后再试。" };
  if (create) {
    const id = crypto.randomUUID();
    const salt = random();
    const passwordHash = await derive(body.password, salt);
    const [created] = await db.batch([
      db.prepare(`INSERT INTO members(id,name,role,salt,password_hash)
        SELECT ?,?,?,?,? FROM site_settings WHERE registration=1 OR ?=0
        ON CONFLICT(name) DO NOTHING RETURNING id`).bind(id, name, role, salt, passwordHash, Number(registration)),
      db.prepare("INSERT INTO member_permissions(member,permissions) SELECT id,? FROM members WHERE id=?")
        .bind(JSON.stringify(permissions), id)
    ]);
    return created.results[0] || { status: 409, message: "该账号已存在或注册已关闭。" };
  }
  const row = await db.prepare(`SELECT members.id,salt,password_hash,p.permissions FROM members
    LEFT JOIN member_permissions p ON p.member=members.id WHERE name=?`).bind(name).first();
  const hash = await derive(body.password, row?.salt || random());
  let diff = 0;
  for (let i = 0; i < hash.length; i++) diff |= hash.charCodeAt(i) ^ (row?.password_hash || hash).charCodeAt(i);
  if (!row || diff) return { status: 401, message: "账号或密码有误。" };
  if (body.adminOnly && !JSON.parse(row.permissions ?? "[]").includes(MANAGE)) {
    return { status: 403, message: "只有管理员账号可以进入系统配置。" };
  }
  return { id: row.id };
}
