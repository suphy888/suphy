import { authorizeMaintenance, failure, json, readJsonBody } from "../../lib/maintenance-api.mjs";
import { createAgentToken, importAgentEncryptionKey, listAgentTokens, normalizePermissions, revokeAgentToken } from "../../lib/agent-tokens.mjs";

const METHODS = ["GET", "POST", "DELETE"];
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;

export async function onRequest({ request, env }) {
  const { response } = await authorizeMaintenance(request, env, METHODS, { adminOnly: true });
  if (response) return response;
  const db = env.SUPHY_DB;
  if (!db) return failure(503, "token_store_unavailable", "The agent token database is not configured.");

  try {
    if (request.method === "GET") return json({ tokens: await listAgentTokens(db) });
    if (request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
      return failure(415, "unsupported_media_type", "Send application/json.");
    }
    const body = await readJsonBody(request, 4096);
    if (request.method === "DELETE") {
      if (typeof body?.id !== "string" || !UUID.test(body.id)) {
        return failure(400, "invalid_token_id", "Send the ID of the token to revoke.");
      }
      const revokedAt = await revokeAgentToken(db, body.id);
      return revokedAt ? json({ id: body.id, revokedAt }) : failure(404, "token_not_found", "Agent token not found.");
    }

    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const permissions = normalizePermissions(body?.permissions);
    if (!name || name.length > 80 || !permissions) {
      return failure(400, "invalid_token", "Enter a name of 1–80 characters and at least one library or tree permission.");
    }
    if (!env.SUPHY_AGENT_TOKEN_ENCRYPTION_KEY) {
      return failure(503, "token_encryption_unavailable", "The agent token encryption key is not configured.");
    }
    const key = await importAgentEncryptionKey(env.SUPHY_AGENT_TOKEN_ENCRYPTION_KEY);
    return json(await createAgentToken(db, key, name, permissions), 201);
  } catch {
    return failure(503, "token_store_unavailable", "Could not complete the agent token operation.");
  }
}
