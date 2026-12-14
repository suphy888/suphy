import { findToken, TOKEN_PATTERN } from "./api-tokens.mjs";
import { failure } from "./maintenance-api.mjs";
import { ensureSchema } from "./schema.mjs";
import { ADMIN, digest, MANAGE, now, sessionOf } from "./sessions.mjs";

// Who is making a request:
//   kind        "session", "token" or "bootstrap" (the SUPHY_API_TOKEN, which can only create accounts)
//   actor       the account that signed in or owns the token: { id, name }
//   token       the API token used: { id, name } or null
//   account     the account being used for learning or managed: { id, name }, or null
//   mode        "learn" or "manage" on that account, or null when it cannot be used
//   permissions what the request may administer; empty while acting as another account
//   acting      { mode, until } while an administrator acts as another account
//   canAct      whether the actor may act as other accounts
const ACT_HEADER = "X-Suphy-Act-As";

function sameText(a, b) {
  let diff = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i % b.length);
  return diff === 0;
}

async function target(db, id) {
  return typeof id === "string" && /^[a-f0-9-]{36}$/.test(id)
    ? db.prepare("SELECT id,name FROM members WHERE id=?").bind(id).first() : null;
}

async function fromSession(request, db) {
  const row = await sessionOf(request, db);
  if (!row) return null;
  const actor = { id: row.id, name: row.name };
  const permissions = row.mode === MANAGE ? JSON.parse(row.permissions) : [];
  const principal = {
    kind: "session", actor, token: null, account: actor, mode: row.mode, permissions,
    acting: null, canAct: permissions.includes(ADMIN), sessionMode: row.mode
  };
  // Acting lasts while the actor is still an administrator, at most until acting_until.
  if (row.acting_as && row.acting_until > now() && principal.canAct) {
    const account = await target(db, row.acting_as);
    if (account) Object.assign(principal, {
      account, mode: row.acting_mode, permissions: [], acting: { mode: row.acting_mode, until: row.acting_until }
    });
  }
  return principal;
}

async function fromToken(request, db, token) {
  const row = await findToken(db, token);
  if (!row) return null;
  const actor = { id: row.member, name: row.member_name };
  const permissions = row.permissions.filter(permission => row.scopes.includes(permission));
  // Tokens manage on behalf of their account; they are never used for learning.
  const mode = row.scopes.includes(MANAGE) ? MANAGE : null;
  const principal = {
    kind: "token", actor, token: { id: row.id, name: row.name }, account: mode ? actor : null, mode, permissions,
    acting: null, canAct: permissions.includes(ADMIN), scopes: row.scopes
  };
  // A token with the admin scope manages another account per request.
  const actAs = request.headers.get(ACT_HEADER);
  if (actAs) {
    const actingMode = MANAGE;
    const account = principal.canAct ? await target(db, actAs) : null;
    if (!account) return { error: failure(403, "act_as", "无法以该账号身份操作。需要管理员权限和有效账号。") };
    Object.assign(principal, { account, mode: actingMode, permissions: [], acting: { mode: actingMode, until: null } });
  }
  return principal;
}

// Resolves the request to { principal } (null for a guest) or { response } for invalid credentials.
export async function authorize(request, env) {
  const db = env.SUPHY_DB;
  const header = request.headers.get("Authorization");
  try {
    if (!header) return { principal: db ? await fromSession(request, db) : null };
    const token = header.match(/^Bearer (\S+)$/i)?.[1] || "";
    if (token.length <= 1024 && env.SUPHY_API_TOKEN && sameText(await digest(token), await digest(env.SUPHY_API_TOKEN))) {
      return { principal: { kind: "bootstrap", actor: null, token: null, account: null, mode: null, permissions: [], acting: null } };
    }
    if (TOKEN_PATTERN.test(token) && db) {
      await ensureSchema(db);
      const principal = await fromToken(request, db, token);
      if (principal?.error) return { response: principal.error };
      if (principal) return { principal };
    }
  } catch (error) {
    console.error("Authorization", error.name);
    return { response: failure(503, "auth_unavailable", "无法验证登录状态或 token。") };
  }
  return { response: failure(401, "unauthorized", "token 无效或已撤销。", {}, { "WWW-Authenticate": "Bearer" }) };
}

// Names who made a change in stored records: immutable IDs only.
export function actorOf(principal) {
  if (principal.kind === "bootstrap") return "bootstrap";
  return "member:" + principal.actor.id + (principal.token ? "/token:" + principal.token.id : "");
}

// An audit_log insert for a change made by `principal`.
export function audit(db, principal, action, subject = null, detail = null) {
  return db.prepare("INSERT INTO audit_log(actor,token,subject,action,detail) VALUES (?,?,?,?,?)")
    .bind(principal.actor?.id ?? null, principal.token?.id ?? null, subject, action, detail === null ? null : JSON.stringify(detail));
}

// Fields recording who earned or changed points on an account: null when the account acted for itself.
export function pointActor(principal) {
  return [principal.actor && principal.actor.id !== principal.account.id ? principal.actor.id : null, principal.token?.id ?? null];
}
