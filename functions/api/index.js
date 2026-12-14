import { authorizeMaintenance, json } from "../../lib/maintenance-api.mjs";

export async function onRequest({ request, env }) {
  const { principal, response } = await authorizeMaintenance(request, env, ["GET"]);
  if (response) return response;
  const { permissions } = principal;
  return json({
    service: "suphy-maintenance",
    role: principal.admin ? "admin" : "agent",
    ...(principal.manageKeys ? { tokenManagement: { path: "/api/tokens", page: "/admin/api/" } } : {}),
    resources: [
      {
        id: "hanzi", path: "/api/hanzi", permissions,
        methods: permissions.library === "write" || permissions.tree === "write" ? ["GET", "PATCH"] : ["GET"]
      },
      ...(permissions.library === "write"
        ? [{ id: "media", path: "/api/media", permissions: { library: "write" }, methods: ["POST", "DELETE"] }]
        : [])
    ]
  });
}
