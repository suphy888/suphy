// Projects (栏目) an account can see. Two layers hide projects: an administrator's choice for the
// account ("admin") and, within what that allows, the account manager's own choice ("self").
// Everything is visible by default, and hiding a project also hides the projects under it.
export const ADMIN_LAYER = "admin";
export const SELF_LAYER = "self";
// Scored practice belongs to these projects.
export const PRACTICE_PROJECTS = { add: "addition", multiply: "multiplication" };

export async function hiddenLayers(db, member) {
  const { results } = await db.prepare("SELECT project,layer FROM member_hidden_projects WHERE member=?").bind(member).all();
  const layers = { [ADMIN_LAYER]: [], [SELF_LAYER]: [] };
  for (const row of results) layers[row.layer].push(row.project);
  return layers;
}

// Filters a project list to what is visible when `hidden` projects and their descendants are hidden.
export function visibleProjects(projects, hidden) {
  const parents = new Map(projects.map(project => [project.id, project.parent_id]));
  const blocked = new Set(hidden);
  const isVisible = id => {
    for (let node = id, depth = 0; node && depth <= projects.length; node = parents.get(node), depth++) {
      if (blocked.has(node)) return false;
    }
    return true;
  };
  return projects.filter(project => isVisible(project.id));
}

export async function visibleTo(db, member, projects) {
  const layers = await hiddenLayers(db, member);
  return visibleProjects(projects, [...layers[ADMIN_LAYER], ...layers[SELF_LAYER]]);
}

export async function projectVisible(db, member, project) {
  const { results } = await db.prepare("SELECT id,parent_id FROM projects").all();
  if (!results.some(row => row.id === project)) return true;
  return (await visibleTo(db, member, results)).some(row => row.id === project);
}

// Replaces one layer of hidden projects. Returns false when the list names an unknown project.
export async function setHidden(db, member, layer, hidden) {
  if (!Array.isArray(hidden) || hidden.length > 200 || hidden.some(id => typeof id !== "string")) return false;
  const ids = [...new Set(hidden)];
  const { results } = await db.prepare("SELECT id FROM projects").all();
  const known = new Set(results.map(row => row.id));
  if (ids.some(id => !known.has(id))) return false;
  await db.batch([
    db.prepare("DELETE FROM member_hidden_projects WHERE member=? AND layer=?").bind(member, layer),
    ...ids.map(id => db.prepare("INSERT INTO member_hidden_projects(member,project,layer) VALUES (?,?,?)").bind(member, id, layer))
  ]);
  return true;
}
