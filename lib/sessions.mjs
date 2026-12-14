import { ensureSchema } from "./schema.mjs";

// Accounts have a learning password and a management password. Signing in with either one
// starts a session in that mode; the global permission applies only in management mode.
export const LEARN = "learn";
export const MANAGE = "manage";
export const ADMIN = "admin";
// The one global permission, 全局管理. Managing an account needs no permission: signing in with
// that account's management password is enough.
export const PERMISSIONS = [ADMIN];
export const LEARN_MINIMUM = 8;
export const MANAGE_MINIMUM = 12;

const cookieName = "__Host-suphy";
const LIFETIME = { [LEARN]: 30 * 86400, [MANAGE]: 12 * 3600 };
export const ACTING_LIFETIME = 2 * 3600;
const encode = value => new TextEncoder().encode(value);
export const hex = bytes => Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
export const random = () => hex(crypto.getRandomValues(new Uint8Array(32)));
export const now = () => Math.floor(Date.now() / 1000);
export const digest = async value => hex(new Uint8Array(await crypto.subtle.digest("SHA-256", encode(value))));

// Returns the permissions in canonical order, or null when the list is invalid.
export function normalizePermissions(value) {
  if (!Array.isArray(value) || value.some(permission => !PERMISSIONS.includes(permission))) return null;
  return PERMISSIONS.filter(permission => value.includes(permission));
}

export function sameSite(request) {
  const origin = request.headers.get("Origin");
  return request.headers.get("X-Suphy") === "1"
    && (!origin || origin === new URL(request.url).origin)
    && (request.headers.get("Sec-Fetch-Site") || "same-origin") === "same-origin";
}

export async function sessionHash(request) {
  const value = request.headers.get("Cookie")?.split(/; */).find(c => c.startsWith(cookieName + "="))?.slice(cookieName.length + 1);
  return /^[a-f0-9]{64}$/.test(value || "") ? digest(value) : "";
}

// Ends the current session and, with a member, starts a new one in `mode`.
export async function setSession(request, db, member = null, mode = LEARN) {
  const token = member ? random() : "";
  const statements = [
    db.prepare("DELETE FROM member_sessions WHERE hash = ? OR expires <= ?").bind(await sessionHash(request), now())
  ];
  if (member) statements.push(db.prepare("INSERT INTO member_sessions(hash,member,mode,expires) VALUES (?,?,?,?)")
    .bind(await digest(token), member, mode, now() + LIFETIME[mode]));
  await db.batch(statements);
  return cookieName + "=" + token + "; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=" + (member ? LIFETIME[mode] : 0);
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

const validPassword = (password, minimum) => typeof password === "string" && password.length >= minimum && password.length <= 128;
const minimumFor = which => which === MANAGE ? MANAGE_MINIMUM : LEARN_MINIMUM;
const passwordRule = "学习密码至少 " + LEARN_MINIMUM + " 位，管理密码至少 " + MANAGE_MINIMUM + " 位，最多 128 位，且两者不能相同。";
export const passwordMessage = which => (which === MANAGE ? "管理" : "学习") + "密码至少 " + minimumFor(which) + " 位，最多 128 位，且不能与另一个密码相同。";

const WINDOW = 300;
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
const clientAddress = request => request.headers.get("CF-Connecting-IP") || "local";
const cleanName = value => typeof value === "string" ? value.trim().normalize("NFKC") : "";
const validName = name => /^[\p{L}\p{N}_-]{2,24}$/u.test(name);

// Creates an account. `registration` applies the public sign-up switch and rate limit.
// Returns { id } or { status, message }.
export async function createAccount(db, request, body, { registration = false, permissions = [] } = {}) {
  const name = cleanName(body.name);
  if (!validName(name)) return { status: 400, message: "账号名限 2–24 个中英文字母、数字、下划线或短横线。" };
  const { password, managePassword } = body;
  if (!validPassword(password, LEARN_MINIMUM) || !validPassword(managePassword, MANAGE_MINIMUM) || password === managePassword) {
    return { status: 400, message: passwordRule };
  }
  if (registration) {
    if (await overLimit(db, [["register:" + clientAddress(request), 10]])) return tooMany;
    const settings = await db.prepare("SELECT registration FROM site_settings WHERE id=1").first();
    if (!settings?.registration) return { status: 403, message: "注册已关闭，请联系管理员创建账号。" };
  }
  const id = crypto.randomUUID();
  const [learnSalt, manageSalt] = [random(), random()];
  const [learnHash, manageHash] = await Promise.all([derive(password, learnSalt), derive(managePassword, manageSalt)]);
  const created = await db.prepare(`INSERT INTO members(id,name,learn_salt,learn_hash,manage_salt,manage_hash,permissions)
    VALUES (?,?,?,?,?,?,?) ON CONFLICT(name) DO NOTHING RETURNING id,name`)
    .bind(id, name, learnSalt, learnHash, manageSalt, manageHash, JSON.stringify(permissions)).first();
  return created || { status: 409, message: "该账号名已被使用，请换一个。" };
}

// Checks a password against both of the account's passwords. Returns { id, mode, permissions } or { status, message }.
export async function signIn(db, request, body) {
  const name = cleanName(body.name);
  if (!validName(name) || typeof body.password !== "string" || body.password.length > 128) {
    return { status: 400, message: "请输入账号和密码。" };
  }
  // Limit guesses per account from one address, and all attempts from one address.
  const ip = clientAddress(request);
  const accountBucket = "login:" + ip + ":" + name.toLowerCase();
  if (await overLimit(db, [[accountBucket, 10], ["ip:" + ip, 60]])) return tooMany;
  const row = await db.prepare("SELECT id,learn_salt,learn_hash,manage_salt,manage_hash,permissions FROM members WHERE name=?")
    .bind(name).first();
  // Derive both hashes even when the account is missing, so timing does not reveal which passwords exist.
  const [learn, manage] = await Promise.all([
    derive(body.password, row?.learn_salt || random()), derive(body.password, row?.manage_salt || random())
  ]);
  const mode = !row ? null : sameHash(manage, row.manage_hash) ? MANAGE : sameHash(learn, row.learn_hash) ? LEARN : null;
  if (!mode) return { status: 401, message: "账号或密码有误。" };
  await db.prepare("DELETE FROM login_limits WHERE bucket=?").bind(accountBucket).run();
  return { id: row.id, mode, permissions: JSON.parse(row.permissions) };
}

export async function checkPassword(db, member, which, password) {
  const row = await db.prepare("SELECT learn_salt,learn_hash,manage_salt,manage_hash FROM members WHERE id=?").bind(member).first();
  if (!row || typeof password !== "string" || password.length > 128) return false;
  return sameHash(await derive(password, row[which + "_salt"]), row[which + "_hash"]);
}

// Replaces one password and signs the account out on every device.
// Returns true, false when the account is missing, or a message when the password is not acceptable.
export async function setPassword(db, member, which, password) {
  if (which !== LEARN && which !== MANAGE) return passwordMessage(LEARN);
  if (!validPassword(password, minimumFor(which))) return passwordMessage(which);
  const other = which === MANAGE ? LEARN : MANAGE;
  if (await checkPassword(db, member, other, password)) return passwordMessage(which);
  const salt = random();
  const hash = await derive(password, salt);
  const [updated] = await db.batch([
    db.prepare(`UPDATE members SET ${which}_salt=?,${which}_hash=? WHERE id=? RETURNING id`).bind(salt, hash, member),
    db.prepare("DELETE FROM member_sessions WHERE member=?").bind(member)
  ]);
  return updated.results.length > 0;
}

// The session row for this request, with its account and any account it is acting as.
export async function sessionOf(request, db) {
  const hash = await sessionHash(request);
  if (!hash || !db || !sameSite(request)) return null;
  await ensureSchema(db);
  return db.prepare(`SELECT s.mode,s.acting_as,s.acting_mode,s.acting_until,m.id,m.name,m.permissions
    FROM member_sessions s JOIN members m ON m.id=s.member WHERE s.hash=? AND s.expires>?`).bind(hash, now()).first();
}
