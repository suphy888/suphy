import { digest, now, random } from "./sessions.mjs";

// API tokens belong to an account and manage on its behalf, for example for an agent; they are
// never used for learning. Each token has scopes chosen from what its account can do, and at use
// time they are narrowed again to the account's current permissions. The token itself is kept
// encrypted with SUPHY_AGENT_TOKEN_ENCRYPTION_KEY so that its owner can copy it again later.
export const TOKEN_PATTERN = /^suphy_[a-f0-9]{64}$/;
export const SCOPES = ["manage", "admin", "site"];
const CIPHER_VERSION = "v1";
const encoder = new TextEncoder();

export function normalizeScopes(value, permissions) {
  const allowed = ["manage", ...permissions];
  if (!Array.isArray(value) || !value.length || value.some(scope => !allowed.includes(scope))) return null;
  return SCOPES.filter(scope => value.includes(scope));
}

export async function importTokenKey(secret) {
  const bytes = Uint8Array.from(atob(secret || ""), character => character.charCodeAt(0));
  if (bytes.length !== 32) throw new Error("Expected a 32-byte encryption key");
  return crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["encrypt", "decrypt"]);
}

const base64 = bytes => btoa(String.fromCharCode(...bytes));
const unbase64 = value => Uint8Array.from(atob(value), character => character.charCodeAt(0));

async function encrypt(key, id, token) {
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce, additionalData: encoder.encode(id) }, key, encoder.encode(token));
  return [CIPHER_VERSION, base64(nonce), base64(new Uint8Array(ciphertext))].join(".");
}

export async function createToken(db, key, member, name, scopes) {
  const token = "suphy_" + random();
  const entry = { id: crypto.randomUUID(), member, name, scopes, suffix: token.slice(-4), created: now(), lastUsed: null, revoked: null };
  await db.prepare("INSERT INTO api_tokens(id,member,name,token_hash,suffix,scopes,encrypted,created) VALUES (?,?,?,?,?,?,?,?)")
    .bind(entry.id, member, name, await digest(token), entry.suffix, JSON.stringify(scopes), await encrypt(key, entry.id, token), entry.created).run();
  return { token, entry };
}

// Decrypts an active token of `member`, or returns null.
export async function copyToken(db, key, id, member) {
  const row = await db.prepare("SELECT encrypted FROM api_tokens WHERE id=? AND member=? AND revoked IS NULL").bind(id, member).first();
  if (!row) return null;
  const [version, nonce, ciphertext] = row.encrypted.split(".");
  if (version !== CIPHER_VERSION) throw new Error("Unsupported ciphertext format");
  const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unbase64(nonce), additionalData: encoder.encode(id) }, key, unbase64(ciphertext));
  return new TextDecoder("utf-8", { fatal: true }).decode(plaintext);
}

// Lists one account's tokens, or every account's tokens when member is null.
export async function listTokens(db, member = null) {
  const { results } = await db.prepare(`SELECT id,member,name,suffix,scopes,created,last_used AS lastUsed,revoked
    FROM api_tokens WHERE ?1 IS NULL OR member=?1 ORDER BY revoked IS NOT NULL, created DESC`).bind(member).all();
  return results.map(row => ({ ...row, scopes: JSON.parse(row.scopes) }));
}

// Revokes a token, limited to one account's tokens unless member is null, and discards its
// recoverable copy. Returns { id, member, name } or null.
export function revokeToken(db, id, member = null) {
  return db.prepare(`UPDATE api_tokens SET revoked=COALESCE(revoked,?),encrypted='' WHERE id=? AND (? IS NULL OR member=?)
    RETURNING id,member,name`).bind(now(), id, member, member).first();
}

export async function findToken(db, token) {
  const row = await db.prepare(`SELECT t.id,t.name,t.scopes,t.last_used,m.id AS member,m.name AS member_name,m.permissions
    FROM api_tokens t JOIN members m ON m.id=t.member WHERE t.token_hash=? AND t.revoked IS NULL`).bind(await digest(token)).first();
  if (!row) return null;
  // Record use at most once a minute to keep reads cheap.
  if (!row.last_used || row.last_used < now() - 60) {
    await db.prepare("UPDATE api_tokens SET last_used=? WHERE id=?").bind(now(), row.id).run();
  }
  return { ...row, scopes: JSON.parse(row.scopes), permissions: JSON.parse(row.permissions) };
}
