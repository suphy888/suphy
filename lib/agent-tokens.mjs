const encoder = new TextEncoder();
const accessLevels = new Set(["none", "read", "write"]);
const CIPHER_VERSION = "v1";

export const AGENT_TOKEN_PATTERN = /^suphy_agent_[a-f0-9]{64}$/;

export function normalizePermissions(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)
      || Object.keys(value).some((key) => key !== "library" && key !== "tree")) return null;
  const library = value.library === undefined ? "none" : value.library;
  const tree = value.tree === undefined ? "none" : value.tree;
  if (!accessLevels.has(library) || !accessLevels.has(tree) || (library === "none" && tree === "none")) return null;
  return { library, tree };
}

function hex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function digestToken(token) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(token)));
}

export async function importAgentEncryptionKey(secret) {
  const bytes = Uint8Array.from(atob(secret), (character) => character.charCodeAt(0));
  if (bytes.length !== 32) throw new Error("Expected a 32-byte encryption key");
  return crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["encrypt", "decrypt"]);
}

function base64(bytes) {
  return btoa(String.fromCharCode(...bytes));
}

async function encryptToken(key, id, token) {
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: nonce, additionalData: encoder.encode(id) }, key, encoder.encode(token)
  );
  return [CIPHER_VERSION, base64(nonce), base64(new Uint8Array(ciphertext))].join(".");
}

export async function recoverAgentToken(db, key, id) {
  const row = await db.prepare(
    "SELECT encrypted_token FROM api_agent_tokens WHERE id = ? AND revoked_at IS NULL"
  ).bind(id).first();
  if (!row?.encrypted_token) return null;
  const [version, nonce, ciphertext] = row.encrypted_token.split(".");
  if (version !== CIPHER_VERSION) throw new Error("Unsupported ciphertext format");
  const decode = (value) => Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: decode(nonce), additionalData: encoder.encode(id) }, key, decode(ciphertext)
  );
  return new TextDecoder("utf-8", { fatal: true }).decode(plaintext);
}

export async function agentToken(db, digest) {
  const row = await db.prepare(
    "SELECT id, library_access AS library, tree_access AS tree FROM api_agent_tokens WHERE token_hash = ? AND revoked_at IS NULL"
  ).bind(hex(digest)).first();
  return row ? { id: row.id, permissions: { library: row.library, tree: row.tree } } : null;
}

export async function createAgentToken(db, key, name, permissions) {
  const token = "suphy_agent_" + hex(crypto.getRandomValues(new Uint8Array(32)));
  const entry = {
    id: crypto.randomUUID(),
    name,
    permissions,
    suffix: token.slice(-4),
    createdAt: new Date().toISOString(),
    revokedAt: null,
    canCopy: true
  };
  const encrypted = await encryptToken(key, entry.id, token);
  const result = await db.prepare(
    "INSERT INTO api_agent_tokens (id, token_hash, token_suffix, name, library_access, tree_access, created_at, encrypted_token) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
  ).bind(entry.id, hex(await digestToken(token)), entry.suffix, name,
    permissions.library, permissions.tree, entry.createdAt, encrypted).run();
  if (!result.success) throw new Error("Could not create agent token");
  return entry;
}

export async function listAgentTokens(db) {
  const { results } = await db.prepare(
    "SELECT id, name, token_suffix AS suffix, library_access, tree_access, created_at AS createdAt, revoked_at AS revokedAt, "
    + "(encrypted_token IS NOT NULL AND revoked_at IS NULL) AS can_copy "
    + "FROM api_agent_tokens ORDER BY created_at DESC, id DESC"
  ).all();
  return results.map(({ library_access, tree_access, can_copy, ...row }) => ({
    ...row,
    canCopy: Boolean(can_copy),
    permissions: { library: library_access, tree: tree_access }
  }));
}

export async function revokeAgentToken(db, id) {
  const row = await db.prepare(
    "UPDATE api_agent_tokens SET revoked_at = COALESCE(revoked_at, ?), encrypted_token = NULL WHERE id = ? RETURNING revoked_at AS revokedAt"
  ).bind(new Date().toISOString(), id).first();
  return row?.revokedAt ?? null;
}
