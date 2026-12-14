import { currentMember } from "./sessions.mjs";
import { agentPermissions, AGENT_TOKEN_PATTERN, digestToken } from "./agent-tokens.mjs";
import { MANAGE, MANAGE_KEYS } from "./member-permissions.mjs";

const encoder = new TextEncoder();
const revisionPattern = /^[a-f0-9]{40}$/;

export const REPOSITORY_FILE_LIMIT = 1_000_000;

export class RevisionConflict extends Error {}

export function isRevision(value) {
  return typeof value === "string" && revisionPattern.test(value);
}

export function json(body, status = 200, headers = {}) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...headers }
  });
}

export function failure(status, error, message, details = {}, headers = {}) {
  return json({ error, message, ...details }, status, headers);
}

function sameDigest(given, expected) {
  let difference = 0;
  for (let i = 0; i < expected.length; i++) difference |= given[i] ^ expected[i];
  return difference === 0;
}

export async function authorizeMaintenance(request, env, methods, { adminOnly = false, keysOnly = false } = {}) {
  if (!methods.includes(request.method)) {
    return { response: failure(405, "method_not_allowed", "Use " + methods.join(" or ") + ".", {}, { Allow: methods.join(", ") }) };
  }
  // Explicit credentials always take precedence over a browser session.
  if (!request.headers.has("Authorization")) {
    try {
      const member = await currentMember(request, env.SUPHY_DB);
      if (member?.permissions.includes(MANAGE)) {
        const manageKeys = member.permissions.includes(MANAGE_KEYS);
        if (keysOnly && !manageKeys) return { response: failure(403, "key_management_required", "需要密钥管理权限。") };
        return { principal: { admin: true, member: member.id, manageKeys, permissions: { library: "write", tree: "write" } } };
      }
      if (member) return { response: failure(403, "admin_required", "需要管理员权限。") };
    } catch {
      return { response: failure(503, "session_unavailable", "无法验证登录状态。") };
    }
  }
  if (!env.SUPHY_API_TOKEN) {
    return { response: failure(503, "not_configured", "The Suphy maintenance API is not configured.") };
  }
  const token = request.headers.get("Authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  if (token && token.length <= 1024) {
    const [given, expected] = await Promise.all([digestToken(token), digestToken(env.SUPHY_API_TOKEN)]);
    if (sameDigest(given, expected)) return { principal: { admin: true, siteKey: true, manageKeys: true, permissions: { library: "write", tree: "write" } } };
    if (AGENT_TOKEN_PATTERN.test(token)) {
      try {
        const permissions = env.SUPHY_DB ? await agentPermissions(env.SUPHY_DB, given) : null;
        if (permissions && !adminOnly && !keysOnly) return { principal: { admin: false, permissions } };
        if (permissions) return { response: failure(403, "admin_required", "An administrator token is required.") };
      } catch {
        return { response: failure(503, "token_store_unavailable", "Could not verify the agent token.") };
      }
    }
  }
  return { response: failure(401, "unauthorized", "A valid bearer token is required.", {}, { "WWW-Authenticate": "Bearer" }) };
}

export async function readJsonBody(request, limit) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let text = "";
  try {
    for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
      size += chunk.value.byteLength;
      if (size > limit) {
        await reader.cancel();
        return null;
      }
      text += decoder.decode(chunk.value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export function repositoryFile(env, path) {
  const repository = env.SUPHY_GITHUB_REPOSITORY || "suphy888/suphy";
  const branch = env.SUPHY_GITHUB_BRANCH || "main";
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository)) throw new Error("Invalid repository configuration");
  const endpoint = "https://api.github.com/repos/" + repository + "/contents/" + path;
  const headers = {
    Authorization: "Bearer " + env.SUPHY_GITHUB_TOKEN,
    Accept: "application/vnd.github+json",
    "User-Agent": "Suphy-Maintenance"
  };
  return {
    async read() {
      const url = new URL(endpoint);
      url.searchParams.set("ref", branch);
      const response = await fetch(url, { headers });
      if (!response.ok) throw new Error("GitHub file read failed");
      const file = await response.json();
      if (file.encoding !== "base64" || !isRevision(file.sha) || typeof file.content !== "string") {
        throw new Error("Unexpected GitHub file format");
      }
      const bytes = Uint8Array.from(atob(file.content), (character) => character.charCodeAt(0));
      return { revision: file.sha, source: new TextDecoder("utf-8", { fatal: true }).decode(bytes) };
    },
    async write({ revision, source, message }) {
      const bytes = encoder.encode(source);
      let binary = "";
      for (let index = 0; index < bytes.length; index += 8192) {
        binary += String.fromCharCode(...bytes.subarray(index, index + 8192));
      }
      const response = await fetch(endpoint, {
        method: "PUT",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ branch, sha: revision, message, content: btoa(binary) })
      });
      if (response.status === 409) throw new RevisionConflict();
      if (!response.ok) throw new Error("GitHub file write failed");
      const result = await response.json();
      if (!isRevision(result.content?.sha) || !isRevision(result.commit?.sha)) {
        throw new Error("Unexpected GitHub write response");
      }
      return { revision: result.content.sha, commit: result.commit.sha };
    }
  };
}
