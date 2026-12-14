import { ensureAccounts } from "../../lib/account-schema.mjs";
import { failure, json } from "../../lib/maintenance-api.mjs";
import { selectProjects } from "../../lib/projects.mjs";

export async function onRequest({ request, env }) {
  if (request.method !== "GET") return failure(405, "method", "请使用 GET。", {}, { Allow: "GET" });
  const db = env.SUPHY_DB;
  if (db) {
    try {
      await ensureAccounts(db);
      return json({ projects: (await selectProjects(db).all()).results });
    } catch (error) {
      console.error("Project storage", error.name);
    }
  }
  return failure(503, "project_storage", "项目资料暂时不可用。");
}
