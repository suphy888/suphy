import { failure, json } from "../../lib/maintenance-api.mjs";
import { authorize } from "../../lib/principal.mjs";
import { ADMIN, SITE } from "../../lib/sessions.mjs";

// Describes who the credentials belong to and which resources they can use.
export async function onRequest({ request, env }) {
  if (request.method !== "GET") return failure(405, "method_not_allowed", "Use GET.", {}, { Allow: "GET" });
  const { principal, response } = await authorize(request, env);
  if (response) return response;
  if (!principal) return failure(401, "unauthorized", "A valid bearer token is required.", {}, { "WWW-Authenticate": "Bearer" });
  if (principal.kind === "bootstrap") {
    return json({ service: "suphy-maintenance", bootstrap: true, resources: [{ id: "accounts", path: "/api/settings", actions: ["createAccount"] }] });
  }
  const { permissions } = principal;
  const site = permissions.includes(SITE);
  return json({
    service: "suphy-maintenance",
    account: principal.actor, token: principal.token, permissions, mode: principal.mode,
    resources: [
      ...(principal.mode === "manage" ? [{ id: "account", path: "/api/account", actions: ["rules", "adjust", "fulfill"] }] : []),
      ...(permissions.length ? [{ id: "settings", path: "/api/settings", permissions }] : []),
      ...(permissions.includes(ADMIN) ? [{ id: "act-as", header: "X-Suphy-Act-As" }] : []),
      ...(site ? [
        { id: "hanzi", path: "/api/hanzi", methods: ["GET", "PATCH"] },
        { id: "media", path: "/api/media", methods: ["POST", "DELETE"] }
      ] : [])
    ]
  });
}
