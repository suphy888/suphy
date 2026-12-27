import { plushAnimals, projectIcons } from "../projects.mjs";

const byId = id => document.getElementById(id);
const projectName = project => project.name_zh + " · " + project.name_en;

function node(tag, text = "", className = "") {
  const element = document.createElement(tag);
  element.textContent = text;
  element.className = className;
  return element;
}

function setOptions(select, label, options) {
  const prior = select.value;
  select.replaceChildren(new Option(label, ""), ...options);
  select.value = options.some(option => option.value === prior) ? prior : "";
}

export function initProjects({ save }) {
  const projectForm = byId("project-form");
  const deleteProject = byId("delete-project");
  let projects = new Map();
  let branches = new Map();
  let editing = null;

  projectForm.elements.icon.replaceChildren(...Object.entries(projectIcons).map(([id, label]) => new Option(label, id)));
  projectForm.elements.plush.replaceChildren(new Option("不绑定 None", ""),
    ...Object.entries(plushAnimals).map(([id, label]) => new Option(label, id)));

  function parentOptions() {
    const options = [];
    function append(parent, depth) {
      for (const project of branches.get(parent) ?? []) {
        if (project.id === editing) continue;
        options.push(new Option("　".repeat(depth) + projectName(project), project.id));
        append(project.id, depth + 1);
      }
    }
    append(null, 0);
    setOptions(projectForm.elements.parent_id, "顶级项目", options);
  }

  function projectEditor(project) {
    editing = project?.id ?? null;
    projectForm.reset();
    const fields = projectForm.elements;
    fields.id.readOnly = !!project;
    parentOptions();
    if (project) {
      for (const name of ["id", "parent_id", "icon", "plush", "name_zh", "name_en", "description", "description_en"]) {
        fields[name].value = project[name] ?? "";
      }
    }
    byId("project-form-heading").textContent = project ? "编辑项目" : "添加项目";
    deleteProject.hidden = !project;
    deleteProject.disabled = branches.has(editing);
    byId("project-delete-note").hidden = !project || !deleteProject.disabled;
    for (const button of byId("project-tree").querySelectorAll("[data-project]")) {
      if (button.dataset.project === editing) button.setAttribute("aria-current", "true");
      else button.removeAttribute("aria-current");
    }
  }

  function projectList(parent) {
    const list = node("ul", "", "project-branch");
    for (const project of branches.get(parent) ?? []) {
      const entry = node("li");
      const button = node("button", projectName(project), "secondary project-item");
      button.type = "button";
      button.dataset.project = project.id;
      if (project.id === editing) button.setAttribute("aria-current", "true");
      const meta = node("small", project.id + " · " + projectIcons[project.icon]
        + (project.plush ? " · 娃娃 " + (plushAnimals[project.plush] ?? project.plush) : ""), "token-meta");
      button.append(meta);
      button.onclick = () => {
        projectEditor(project);
        projectForm.elements.name_zh.focus();
      };
      entry.append(button);
      if (branches.has(project.id)) entry.append(projectList(project.id));
      list.append(entry);
    }
    return list;
  }

  byId("new-project").onclick = () => {
    projectEditor();
    projectForm.elements.id.focus();
  };
  projectForm.onsubmit = async event => {
    event.preventDefault();
    const selected = editing;
    const fields = Object.fromEntries(new FormData(projectForm));
    const saved = await save(event.submitter, {
      ...fields, action: selected ? "updateProject" : "createProject",
      parent_id: fields.parent_id || null, plush: fields.plush || null
    }, "已保存项目。");
    if (saved && editing === selected) projectEditor(projects.get(fields.id));
  };
  deleteProject.onclick = async () => {
    const project = projects.get(editing);
    if (project && confirm("删除「" + projectName(project) + "」？")) {
      const saved = await save(deleteProject, { action: "deleteProject", id: project.id }, "已删除项目。");
      if (saved && editing === project.id) projectEditor();
    }
  };

  function render(data) {
    projects = new Map(data.projects.map(project => [project.id, project]));
    branches = new Map();
    for (const project of projects.values()) {
      if (!branches.has(project.parent_id)) branches.set(project.parent_id, []);
      branches.get(project.parent_id).push(project);
    }
    byId("project-tree").replaceChildren(projects.size ? projectList(null) : node("p", "还没有项目。", "token-meta"));
    if (editing && !projects.has(editing)) projectEditor();
    else {
      parentOptions();
      deleteProject.disabled = branches.has(editing);
      byId("project-delete-note").hidden = !editing || !deleteProject.disabled;
    }
  }

  function reset() {
    render({ projects: [] });
    projectEditor();
  }

  reset();
  return { render, reset };
}
