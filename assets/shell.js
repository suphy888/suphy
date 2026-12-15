/* The portal's sidebar on pages outside index.html (系统配置, 个人中心), so they sit inside the
   same frame. Load it with icons.js at the start of <body>, before the deferred account.js, which
   fills in the [data-account] button. Projects link back into the portal (/#project:<id>). */
"use strict";
(function () {
  var page = document.body.dataset.shell; // "settings" or "account"
  var ICON_HOME = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';
  var ICON_ACCOUNT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2"/></svg>';
  var ICON_SETTINGS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 5H3"/><path d="M12 19H3"/><path d="M14 3v4"/><path d="M16 17v4"/><path d="M21 12h-9"/><path d="M21 19h-5"/><path d="M21 5h-7"/><path d="M8 10v4"/><path d="M8 12H3"/></svg>';
  var ICON_TOGGLE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/><path d="m16 15-3-3 3-3"/></svg>';

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }
  function navLink(href, icon, zh, en, active) {
    var link = el("a");
    link.href = href;
    link.innerHTML = icon;
    link.append(el("span", "", zh), el("span", "en", en));
    link.title = zh + " " + en;
    if (active) { link.classList.add("active"); link.setAttribute("aria-current", "page"); }
    return link;
  }

  var sidebar = el("header", "sidebar");
  sidebar.id = "sidebar";
  var brand = el("a", "brand");
  brand.href = "/";
  brand.title = "首页 Home";
  brand.setAttribute("aria-label", "回到首页 Home");
  brand.innerHTML = ICON_HOME + '<span class="en brand-name">Super Sophie<span class="brand-slogan">Explore Beyond, Win Within</span></span>';
  var nav = el("nav", "topnav");
  nav.id = "topnav";
  nav.setAttribute("aria-label", "主导航 Main navigation");
  var account = navLink("/account/", ICON_ACCOUNT, "登录 / 注册", "My account", page === "account");
  account.dataset.account = "";
  var settings = navLink("/admin/api/", ICON_SETTINGS, "配置", "Settings", page === "settings");
  settings.title = "系统配置 Settings";
  nav.append(account, settings);
  var toggle = el("button", "nav-toggle");
  toggle.type = "button";
  toggle.setAttribute("aria-controls", "topnav");
  toggle.innerHTML = ICON_TOGGLE;
  toggle.append(el("span", "", "收起导航"));
  sidebar.append(brand, nav, toggle);
  document.body.prepend(sidebar);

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

  // Top-level projects, as in the portal; the account sees only the projects visible to it.
  var shown = "";
  function render(projects) {
    var roots = projects.filter(function (project) {
      return !projects.some(function (parent) { return parent.id === project.parent_id; });
    });
    var snapshot = JSON.stringify(roots);
    if (snapshot === shown) return;
    shown = snapshot;
    nav.querySelectorAll("[data-cat]").forEach(function (link) { link.remove(); });
    roots.forEach(function (project) {
      var icon = Object.hasOwn(ICONS, project.icon) ? ICONS[project.icon] : LUCIDE.square;
      var link = navLink("/#project:" + encodeURIComponent(project.id), icon, project.name_zh, project.name_en, false);
      link.dataset.cat = project.id;
      link.setAttribute("aria-label", link.title);
      nav.insertBefore(link, settings);
    });
  }
  function load() {
    return fetch("/api/projects", { headers: { "X-Suphy": "1" }, cache: "no-store" }).then(function (response) {
      if (response.ok) return response.json();
    }).then(function (data) {
      if (Array.isArray(data?.projects)) render(data.projects);
    }).catch(function () { /* Keep the built-in projects. */ });
  }
  import("/assets/projects.mjs").then(function (module) { render(module.defaultProjects); return load(); });

  // These pages reload when another tab signs in or out (account.js only refreshes when it finds the account button).
  window.addEventListener("storage", function (event) {
    if (event.key === "suphy.login-changed") location.reload();
  });
})();
