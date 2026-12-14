"use strict";
// Renders the project tree as checkboxes: checked means visible. Projects in `locked` are hidden
// by the global layer; they are shown unchecked and cannot be changed here. Unchecking a project
// hides the projects under it, so their boxes are disabled while it is unchecked.
window.projectChecklist = function (container, projects, hidden, locked = []) {
  const branches = new Map();
  for (const project of projects) {
    if (!branches.has(project.parent_id)) branches.set(project.parent_id, []);
    branches.get(project.parent_id).push(project);
  }
  const hiddenSet = new Set(hidden);
  const lockedSet = new Set(locked);
  function list(parent, blocked) {
    const ul = document.createElement("ul");
    ul.className = "project-checklist";
    for (const project of branches.get(parent) ?? []) {
      const li = document.createElement("li");
      const label = document.createElement("label");
      label.className = "check";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.value = project.id;
      const isLocked = lockedSet.has(project.id);
      input.checked = !isLocked && !hiddenSet.has(project.id);
      input.disabled = isLocked || blocked;
      label.append(input, " " + project.name_zh + " · " + project.name_en + (isLocked ? "（全局管理已隐藏）" : ""));
      li.append(label);
      if (branches.has(project.id)) li.append(list(project.id, blocked || isLocked || !input.checked));
      ul.append(li);
    }
    return ul;
  }
  function render() {
    container.replaceChildren(list(null, false));
  }
  container.onchange = event => {
    const input = event.target;
    if (input.type !== "checkbox") return;
    if (input.checked) hiddenSet.delete(input.value);
    else hiddenSet.add(input.value);
    render();
  };
  render();
  // The hidden projects this list sets, without those the global layer already hides.
  return { hidden: () => [...hiddenSet].filter(id => !lockedSet.has(id) && projects.some(project => project.id === id)) };
};
