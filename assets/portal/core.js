/* Portal shell: project tree and navigation. Icons come from icons.js, loaded first by index.html; sections share globals. */
"use strict";

/* ================= Projects and navigation ================= */
var projectPages = new Set(["addition", "multiplication", "logic", "piano", "hanzi", "pokemon"]);
var projectColors = new Map([["math", "teal"], ["music", "amber"], ["mandarin", "rose"],
  ["buddies", "poke"], ["cube", "coral"], ["origami", "leaf"]]);
var projectsById = new Map();
var projectSnapshot = "";
var currentProject = null;
var currentView = "home";
var views = { home: "view-home", category: "view-category", addition: "view-addition", multiplication: "view-multiplication", logic: "view-logic", piano: "view-piano", hanzi: "view-hanzi", pokemon: "view-pokemon" };

function projectElement(tag, className, text) {
  var element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

function projectPath(project) {
  var path = [];
  for (var node = project; node; node = projectsById.get(node.parent_id)) path.push(node);
  return path.reverse();
}

function renderProjectCrumbs(container, path) {
  var home = projectElement("button", "", "首页 Home");
  home.dataset.go = "home";
  container.replaceChildren(home);
  path.forEach(function (project, index) {
    container.append(projectElement("span", "sep", "›"));
    var label = project.name_zh + " " + project.name_en;
    if (index === path.length - 1) {
      container.append(projectElement("span", "here", label));
    } else {
      var button = projectElement("button", "", label);
      button.dataset.go = "project:" + project.id;
      container.append(button);
    }
  });
}

function updateProjectNavigation() {
  var project = currentView === "category" ? projectsById.get(currentProject) : projectsById.get(currentView);
  var path = projectPath(project);
  var root = path[0];
  document.querySelectorAll("#sidebar button:not(.nav-toggle)").forEach(function (button) {
    var active = root ? button.dataset.cat === root.id : button.dataset.go === currentView;
    button.classList.toggle("active", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  if (project) renderProjectCrumbs(document.querySelector("#" + views[currentView] + " .crumbs"), path);
}

function show(viewName) {
  currentView = viewName;
  for (var k in views) document.getElementById(views[k]).classList.toggle("on", k === viewName);
  updateProjectNavigation();
  if (typeof stopDemo === "function") stopDemo(false);
  if (typeof stopHanzi === "function") stopHanzi();
  if (typeof stopMultiplication === "function") stopMultiplication();
  if (viewName === "addition" && !quiz.round && !quiz.loading) startQuiz();
  if (viewName === "multiplication" && typeof initMultiplication === "function") initMultiplication();
  if (viewName === "logic" && typeof initLogic === "function") initLogic();
  if (viewName === "hanzi" && typeof initHanzi === "function") initHanzi();
  if (viewName === "pokemon" && typeof initPokemon === "function") initPokemon();
  window.scrollTo(0, 0);
}

function projectIcon(project) {
  return Object.hasOwn(ICONS, project.icon) ? ICONS[project.icon] : LUCIDE.square;
}

function projectDescription(project) {
  var details = projectElement("p", "", project.description);
  if (project.description && project.description_en) details.append(document.createElement("br"));
  if (project.description_en) details.append(projectElement("span", "en", project.description_en));
  return details;
}

function projectControl(project, className, openActivity) {
  var control = projectElement("button", className);
  if (openActivity && projectPages.has(project.id)) {
    control.dataset.page = project.id;
  } else {
    control.dataset.go = "project:" + project.id;
  }
  return control;
}

function projectCard(project, color) {
  var activity = !project.children.length && projectPages.has(project.id);
  var card = projectControl(project, "card", activity);
  var icon = projectElement("span", "ic " + color);
  icon.innerHTML = projectIcon(project);
  var heading = projectElement("h3", "", project.name_zh);
  heading.append(projectElement("span", "en", project.name_en));
  card.append(icon, heading);
  if (project.description || project.description_en) card.append(projectDescription(project));
  // The whole card is the button, so it carries no separate link text.
  if (project.children.length) {
    var foot = projectElement("span", "foot");
    foot.append(projectElement("span", "tag", project.children.length + " 个栏目"));
    card.append(foot);
  }
  return card;
}

function renderProject(project) {
  currentProject = project.id;
  document.getElementById("cat-title").textContent = project.name_zh;
  document.getElementById("cat-sub").textContent = project.name_en;
  var description = document.getElementById("cat-description");
  description.replaceChildren(projectDescription(project));
  description.hidden = !project.description && !project.description_en;
  var body = document.getElementById("cat-body");
  body.replaceChildren();
  if (projectPages.has(project.id)) {
    var start = projectControl(project, "btn project-start", true);
    start.textContent = "开始学习 Start ›";
    body.append(start);
  }
  if (project.children.length) {
    var grid = projectElement("div", "grid");
    var color = projectColors.get(projectPath(project)[0].id) || "teal";
    project.children.forEach(function (child) { grid.append(projectCard(child, color)); });
    body.append(grid);
  } else if (!body.childElementCount && description.hidden) {
    var soon = projectElement("div", "soon-panel");
    soon.append(projectElement("h2", "", "内容正在准备中"), projectElement("p", "en", "Coming soon."));
    body.append(soon);
  }
}

function renderPortalProjects(projects) {
  var snapshot = JSON.stringify(projects);
  if (snapshot === projectSnapshot) return;
  projectSnapshot = snapshot;
  projectsById = new Map(projects.map(function (project) { return [project.id, { ...project, children: [] }]; }));
  var roots = [];
  projectsById.forEach(function (project) {
    var parent = projectsById.get(project.parent_id);
    if (parent) parent.children.push(project);
    else roots.push(project);
  });
  var nav = document.getElementById("topnav");
  var manage = document.getElementById("open-settings");
  nav.querySelectorAll("[data-cat]").forEach(function (button) { button.remove(); });
  var grid = document.getElementById("home-grid");
  grid.replaceChildren();
  document.getElementById("home-empty").hidden = roots.length > 0;
  roots.forEach(function (project) {
    var button = projectElement("button", "");
    button.dataset.cat = project.id;
    button.dataset.go = "project:" + project.id;
    button.innerHTML = projectIcon(project);
    button.append(projectElement("span", "", project.name_zh), projectElement("span", "en", project.name_en));
    button.title = project.name_zh + " " + project.name_en;
    button.setAttribute("aria-label", button.title);
    nav.insertBefore(button, manage);
    grid.append(projectCard(project, projectColors.get(project.id) || "teal"));
  });
  if (pendingProject && projectsById.has(pendingProject)) {
    renderProject(projectsById.get(pendingProject));
    pendingProject = null;
    show("category");
  } else if (currentView === "category") {
    var project = projectsById.get(currentProject);
    if (!project) { show("home"); return; }
    renderProject(project);
  }
  updateProjectNavigation();
}

(function setupNavigation() {
  var manage = document.getElementById("open-settings");
  manage.addEventListener("click", function () { window.location.assign("/admin/api/"); });
  var sidebar = document.getElementById("sidebar");
  var toggle = sidebar.querySelector(".nav-toggle");
  function setCompact(compact) {
    sidebar.classList.toggle("compact", compact);
    toggle.setAttribute("aria-expanded", String(!compact));
    toggle.title = compact ? "展开导航" : "收起导航";
    toggle.setAttribute("aria-label", toggle.title);
  }
  var medium = window.matchMedia("(max-width: 1000px)");
  setCompact(medium.matches);
  medium.addEventListener("change", function () { setCompact(medium.matches); });
  toggle.addEventListener("click", function () { setCompact(!sidebar.classList.contains("compact")); });
})();

document.addEventListener("click", function (event) {
  var go = event.target.closest("[data-go]");
  if (go?.dataset.go === "home") { show("home"); return; }
  if (go?.dataset.go.startsWith("project:")) {
    var project = projectsById.get(go.dataset.go.slice(8));
    if (project) { renderProject(project); show("category"); }
    return;
  }
  var page = event.target.closest("[data-page]");
  if (page) show(page.dataset.page);
});

// A signed-in account receives only the projects visible to it.
function loadPortalProjects() {
  return fetch("/api/projects", { headers: { "X-Suphy": "1" }, cache: "no-store", signal: AbortSignal.timeout?.(10000) }).then(function (response) {
    if (response.ok) return response.json();
  }).then(function (data) {
    if (Array.isArray(data?.projects)) renderPortalProjects(data.projects);
  }).catch(function () { /* Keep the projects shown when the service is unavailable. */ });
}
import("/assets/projects.mjs").then(function (module) {
  renderPortalProjects(module.defaultProjects);
  return loadPortalProjects();
});
window.addEventListener("suphy:session", loadPortalProjects);
window.addEventListener("pageshow", function (event) { if (event.persisted) loadPortalProjects(); });

// Section scripts load after this one; open the home view once they have all run.
// A page id in the address (e.g. /#multiplication, where the old standalone page now points) opens that page;
// /#project:<id> (the sidebar on 系统配置 and 个人中心) opens that project once the project tree has loaded.
var pendingProject = null;
document.addEventListener("DOMContentLoaded", function () {
  var page = decodeURIComponent(location.hash.slice(1));
  if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  if (projectPages.has(page)) {
    show(page);
  } else if (page.startsWith("project:")) {
    var project = projectsById.get(page.slice(8));
    show("home");
    if (project) { renderProject(project); show("category"); }
    else pendingProject = page.slice(8);
  } else {
    show("home");
  }
});
