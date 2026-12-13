import { importAgentEncryptionKey, recoverAgentToken } from "../../../lib/agent-tokens.mjs";
import { authorizeMaintenance, failure, json, readJsonBody } from "../../../lib/maintenance-api.mjs";

const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;

export async function onRequest({ request, env }) {
  const { response } = await authorizeMaintenance(request, env, ["POST"], { adminOnly: true });
  if (response) return response;
  if (!env.SUPHY_DB || !env.SUPHY_AGENT_TOKEN_ENCRYPTION_KEY) {
    return failure(503, "token_encryption_unavailable", "The agent token database or encryption key is not configured.");
  }
  if (request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return failure(415, "unsupported_media_type", "Send application/json.");
  }
  const body = await readJsonBody(request, 4096);
  if (typeof body?.id !== "string" || !UUID.test(body.id)) {
    return failure(400, "invalid_token_id", "Send the ID of the token to copy.");
  }
  try {
    const key = await importAgentEncryptionKey(env.SUPHY_AGENT_TOKEN_ENCRYPTION_KEY);
    const token = await recoverAgentToken(env.SUPHY_DB, key, body.id);
    return token ? json({ token }) : failure(404, "token_not_copyable", "No copyable agent token was found.");
  } catch {
    return failure(503, "token_encryption_unavailable", "Could not decrypt the agent token.");
  }
}
