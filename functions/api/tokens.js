import { failure, json, readJsonBody } from "../../lib/maintenance-api.mjs";
import { copyToken, createToken, importTokenKey, listTokens, normalizeScopes, revokeToken } from "../../lib/api-tokens.mjs";
import { audit, authorize } from "../../lib/principal.mjs";
import { ensureSchema } from "../../lib/schema.mjs";
import { MANAGE, sameSite } from "../../lib/sessions.mjs";

const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;

// An account's own API tokens. Only a person signed in with the management password, not acting
// as anyone else, can list, create, copy or revoke them; tokens cannot manage tokens.
// POST {name, scopes} creates a token, POST {copy: id} returns an existing one, DELETE {id} revokes.
export async function onRequest({ request, env }) {
  const methods = ["GET", "POST", "DELETE"];
  if (!methods.includes(request.method)) return failure(405, "method", "请使用 GET、POST 或 DELETE。", {}, { Allow: methods.join(", ") });
  if (request.headers.has("Authorization") || !sameSite(request)) return failure(403, "session_required", "请在网页上使用管理密码登录后管理 token。");
  const db = env.SUPHY_DB;
  if (!db) return failure(503, "unavailable", "尚未配置数据库。");
  try {
    await ensureSchema(db);
    const { principal, response } = await authorize(request, env);
    if (response) return response;
    if (!principal) return failure(401, "login", "请先登录。");
    if (principal.sessionMode !== MANAGE || principal.acting) {
      return failure(403, "manage_required", "请使用本人账号的管理密码登录后管理 token。");
    }
    const member = principal.actor.id;
    if (request.method === "GET") return json({ tokens: await listTokens(db, member) });
    const body = await readJsonBody(request, 4096);
    if (request.method === "DELETE") {
      if (!UUID.test(body?.id ?? "")) return failure(400, "token_id", "请选择要撤销的 token。");
      const revoked = await revokeToken(db, body.id, member);
      if (!revoked) return failure(404, "token_missing", "token 不存在。");
      await audit(db, principal, "token.revoke", member, { token: body.id }).run();
      return json({ id: body.id });
    }
    if (!env.SUPHY_AGENT_TOKEN_ENCRYPTION_KEY) return failure(503, "token_key", "尚未配置 token 加密密钥 SUPHY_AGENT_TOKEN_ENCRYPTION_KEY。");
    const key = await importTokenKey(env.SUPHY_AGENT_TOKEN_ENCRYPTION_KEY);
    if (body?.copy !== undefined) {
      const token = UUID.test(body.copy) ? await copyToken(db, key, body.copy, member) : null;
      return token ? json({ token }) : failure(404, "token_missing", "token 不存在或已撤销。");
    }
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const scopes = normalizeScopes(body?.scopes, principal.permissions);
    if (!name || name.length > 80 || !scopes) {
      return failure(400, "token", "请填写 1–80 字的名称，并从本账号拥有的权限中至少选择一项。");
    }
    const { token, entry } = await createToken(db, key, member, name, scopes);
    await audit(db, principal, "token.create", member, { token: entry.id, scopes }).run();
    return json({ token, entry }, 201);
  } catch (error) {
    console.error("Token storage", error.name);
    return failure(503, "unavailable", "token 服务暂不可用。");
  }
}
