/* Portal shell: icons, project tree and navigation. Loaded by index.html in order; sections share globals. */
"use strict";

/* Lucide icons (inline SVG, no CDN) used by the script below. */
var LUCIDE = {
  play: '<svg class="lucide lucide-play" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z" /> </svg>',
  square: '<svg class="lucide lucide-square" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <rect width="18" height="18" x="3" y="3" rx="2" /> </svg>',
  pencil: '<svg class="lucide lucide-pencil" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" /> <path d="m15 5 4 4" /> </svg>',
  info: '<svg class="lucide lucide-info" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <circle cx="12" cy="12" r="10" /> <path d="M12 16v-4" /> <path d="M12 8h.01" /> </svg>',
  star: '<svg class="lucide lucide-star" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z" /> </svg>',
  starFill: '<svg class="lucide lucide-star" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z" /> </svg>',
  check: '<svg class="lucide lucide-check" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="M20 6 9 17l-5-5" /> </svg>',
  calculator: '<svg class="lucide lucide-calculator" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <rect width="16" height="20" x="4" y="2" rx="2" /> <line x1="8" x2="16" y1="6" y2="6" /> <line x1="16" x2="16" y1="14" y2="18" /> <path d="M16 10h.01" /> <path d="M12 10h.01" /> <path d="M8 10h.01" /> <path d="M12 14h.01" /> <path d="M8 14h.01" /> <path d="M12 18h.01" /> <path d="M8 18h.01" /> </svg>',
  grid3x3: '<svg class="lucide lucide-grid-3x3" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <rect width="18" height="18" x="3" y="3" rx="2" /> <path d="M3 9h18" /> <path d="M3 15h18" /> <path d="M9 3v18" /> <path d="M15 3v18" /> </svg>',
  plus: '<svg class="lucide lucide-plus" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="M5 12h14" /> <path d="M12 5v14" /> </svg>',
  puzzle: '<svg class="lucide lucide-puzzle" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="M15.39 4.39a1 1 0 0 0 1.68-.474 2.5 2.5 0 1 1 3.014 3.015 1 1 0 0 0-.474 1.68l1.683 1.682a2.414 2.414 0 0 1 0 3.414L19.61 15.39a1 1 0 0 1-1.68-.474 2.5 2.5 0 1 0-3.014 3.015 1 1 0 0 1 .474 1.68l-1.683 1.682a2.414 2.414 0 0 1-3.414 0L8.61 19.61a1 1 0 0 0-1.68.474 2.5 2.5 0 1 1-3.014-3.015 1 1 0 0 0 .474-1.68l-1.683-1.682a2.414 2.414 0 0 1 0-3.414L4.39 8.61a1 1 0 0 1 1.68.474 2.5 2.5 0 1 0 3.014-3.015 1 1 0 0 1-.474-1.68l1.683-1.682a2.414 2.414 0 0 1 3.414 0z" /> </svg>',
  music: '<svg class="lucide lucide-music" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="M21 16V3a1 1 0 0 0-1.28-.96l-10 2.917a1 1 0 0 0-.72.96V19" /> <circle cx="18" cy="16" r="3" /> <circle cx="6" cy="19" r="3" /> </svg>',
  piano: '<svg class="lucide lucide-piano" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="M10 13v4" /> <path d="M14 13v4" /> <path d="M18 13v4" /> <path d="M2 13h20" /> <path d="M22 11.5A3.5 3.5 0 0 0 18.5 8a3.52 3.52 0 0 1-3.173-2A7 7 0 0 0 2 9v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2z" /> <path d="M6 13v4" /> </svg>',
  users: '<svg class="lucide lucide-users" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /> <path d="M16 3.128a4 4 0 0 1 0 7.744" /> <path d="M22 21v-2a4 4 0 0 0-3-3.87" /> <circle cx="9" cy="7" r="4" /> </svg>',
  box: '<svg class="lucide lucide-box" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" /> <path d="m3.3 7 8.7 5 8.7-5" /> <path d="M12 22V12" /> </svg>'
};

/* ================= Projects and navigation ================= */
var ICONS = {
  math: LUCIDE.calculator,
  music: LUCIDE.music,
  cube: LUCIDE.box,
  origami: '<svg class="lucide lucide-origami" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"> <path d="M12 12V4a1 1 0 0 1 1-1h6.297a1 1 0 0 1 .651 1.759l-4.696 4.025" /> <path d="m12 21-7.414-7.414A2 2 0 0 1 4 12.172V6.415a1.002 1.002 0 0 1 1.707-.707L20 20.009" /> <path d="m12.214 3.381 8.414 14.966a1 1 0 0 1-.167 1.199l-1.168 1.163a1 1 0 0 1-.706.291H6.351a1 1 0 0 1-.625-.219L3.25 18.8a1 1 0 0 1 .631-1.781l4.165.027" /> </svg>',
  times: LUCIDE.grid3x3,
  plus: LUCIDE.plus,
  piano: LUCIDE.piano,
  mandarin: '<svg class="lucide lucide-square-letter-z" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"> <path d="M9 8h5.501a.5.5 0 0 1 .37.836L9.13 15.164A.5.5 0 0 0 9.5 16H15" /> <rect width="18" height="18" x="3" y="3" rx="2" /> </svg>',
  pencil: LUCIDE.pencil,
  logic: LUCIDE.puzzle,
  pokeball: '<svg class="lucide lucide-circle-dot" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"> <circle cx="12" cy="12" r="1" /> <circle cx="12" cy="12" r="10" /> </svg>',
  pinyin: '<svg class="lucide lucide-volume-2" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"> <path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z" /> <path d="M16 9a5 5 0 0 1 0 6" /> <path d="M19.364 18.364a9 9 0 0 0 0-12.728" /> </svg>',
  buddies: LUCIDE.users
};

var projectPages = new Set(["addition", "multiplication", "logic", "piano", "hanzi", "pinyin", "pokemon"]);
var projectColors = new Map([["math", "teal"], ["music", "amber"], ["mandarin", "rose"],
  ["buddies", "poke"], ["cube", "coral"], ["origami", "leaf"]]);
var projectsById = new Map();
var projectSnapshot = "";
var currentProject = null;
var currentView = "home";
var views = { home: "view-home", category: "view-category", addition: "view-addition", multiplication: "view-multiplication", logic: "view-logic", piano: "view-piano", hanzi: "view-hanzi", pinyin: "view-pinyin", pokemon: "view-pokemon" };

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
  if (viewName === "pinyin" && typeof initPinyin === "function") initPinyin();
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
  if (currentView === "category") {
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
// A page id in the address (e.g. /#multiplication, where the old standalone page now points) opens that page.
document.addEventListener("DOMContentLoaded", function () {
  var page = decodeURIComponent(location.hash.slice(1));
  if (projectPages.has(page)) {
    history.replaceState(null, "", location.pathname + location.search);
    show(page);
  } else {
    show("home");
  }
});
