import { plushAnimals, projectIcons } from "../assets/projects.mjs";
import { failure, json } from "./maintenance-api.mjs";

export const selectProjects = db => db.prepare(`SELECT id,icon,name_zh,name_en,description,description_en,parent_id,plush
  FROM projects ORDER BY rowid`);

const validProjectId = id => typeof id === "string" && /^[a-z0-9][a-z0-9-]{0,47}$/.test(id);
const text = value => typeof value === "string" ? value.trim() : null;

export async function changeProject(db, body) {
  const { action, id, icon, parent_id: parent = null } = body;
  if (!validProjectId(id)) return failure(400, "project_id", "项目 ID 限 1–48 个小写字母、数字和短横线。");
  if (action === "deleteProject") {
    const removed = await db.prepare(`DELETE FROM projects WHERE id=?
      AND NOT EXISTS (SELECT 1 FROM projects WHERE parent_id=?) RETURNING id`).bind(id, id).first();
    return removed ? json({}) : failure(409, "project_delete", "项目已不存在，或仍有子项目。请先移动或删除子项目。");
  }

  const nameZh = text(body.name_zh);
  const nameEn = text(body.name_en);
  const description = text(body.description ?? "");
  const descriptionEn = text(body.description_en ?? "");
  if (typeof icon !== "string" || !Object.hasOwn(projectIcons, icon) || (parent !== null && !validProjectId(parent)) ||
      !nameZh || nameZh.length > 80 || !nameEn || nameEn.length > 80 ||
      description === null || description.length > 300 || descriptionEn === null || descriptionEn.length > 300) {
    return failure(400, "project_fields", "请选择有效图标和上级项目，填写中英文名称（每项最多 80 字）及说明（每项最多 300 字）。");
  }

  const plush = body.plush || null;
  if (plush !== null && !Object.hasOwn(plushAnimals, plush)) {
    return failure(400, "project_plush", "请选择有效的绑定娃娃，或不绑定。");
  }
  const fields = [icon, nameZh, nameEn, description, descriptionEn, parent, plush];
  try {
    if (action === "createProject") {
      const created = await db.prepare(`INSERT INTO projects(id,icon,name_zh,name_en,description,description_en,parent_id,plush)
        VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING RETURNING id`).bind(id, ...fields).first();
      return created ? json(created, 201) : failure(409, "project_exists", "项目 ID 已存在。");
    }
    const updated = await db.prepare(`UPDATE projects SET icon=?,name_zh=?,name_en=?,description=?,description_en=?,parent_id=?,plush=?
      WHERE id=? RETURNING id`).bind(...fields, id).first();
    return updated ? json(updated) : failure(404, "project_missing", "项目已不存在。");
  } catch (error) {
    const message = error.message + " " + error.cause?.message;
    if (message.includes("project_cycle")) return failure(409, "project_cycle", "上级项目不能是项目本身或它的子项目。");
    if (message.includes("FOREIGN KEY constraint failed")) return failure(409, "project_parent", "上级项目已不存在，请重新选择。");
    throw error;
  }
}
