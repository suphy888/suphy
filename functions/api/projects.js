import { ensureSchema } from "../../lib/schema.mjs";
import { failure, json } from "../../lib/maintenance-api.mjs";
import { selectProjects } from "../../lib/projects.mjs";
import { authorize } from "../../lib/principal.mjs";
import { visibleTo } from "../../lib/visibility.mjs";

// Public project tree. A signed-in request receives only the projects visible to its account,
// or to the account it is acting as.
export async function onRequest({ request, env }) {
  if (request.method !== "GET") return failure(405, "method", "请使用 GET。", {}, { Allow: "GET" });
  const db = env.SUPHY_DB;
  if (db) {
    try {
      await ensureSchema(db);
      let projects = (await selectProjects(db).all()).results;
      const { principal } = await authorize(request, env);
      if (principal?.account) projects = await visibleTo(db, principal.account.id, projects);
      return json({ projects });
    } catch (error) {
      console.error("Project storage", error.name);
    }
  }
  return failure(503, "project_storage", "项目资料暂时不可用。");
}
