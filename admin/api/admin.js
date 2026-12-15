import { initProjects } from "./site-data.mjs";

const byId = id => document.getElementById(id);
const loginPanel = byId("login-panel");
const dashboard = byId("dashboard");
const signOut = byId("sign-out");
const theme = window.siteTheme;
const permissionNames = { admin: "全局管理" };
const scopeNames = { manage: "账号管理", admin: "全局管理" };
const auditNames = {
  "account.create": "创建账号", "account.register": "公开注册", "account.permissions": "修改权限",
  "password.reset": "重置密码", "password.change": "修改密码", "act.start": "开始代入", "act.stop": "结束代入",
  "act.checkin": "代入签到", "act.finish": "代入完成测验", "act.redeem": "代入兑换奖励",
  "points.adjust": "调整积分", "rules.set": "设置账号积分规则", "rules.inherit": "恢复默认积分规则",
  "reward.fulfill": "确认发放奖励", "token.create": "创建令牌", "token.revoke": "撤销令牌",
  "site.theme": "修改全局外观", "site.fonts": "修改全站字体", "site.registration": "修改注册开关", "reward.create": "上架奖励", "reward.retire": "下架奖励",
  "projects.admin": "设置账号栏目（全局）", "projects.self": "设置账号栏目（账号）",
  "site.createProject": "添加项目", "site.updateProject": "修改项目", "site.deleteProject": "删除项目"
};

let session = null;
let loginAttempt = 0;
let auditNext = null;
const sections = dashboard.querySelectorAll(".settings-nav button");
const projects = initProjects({ save: saveSettings });

function status(id, message, error = false) {
  const field = byId(id);
  field.textContent = message;
  field.dataset.error = String(error);
}
function node(tag, text = "", className = "") {
  const element = document.createElement(tag);
  element.textContent = text;
  if (className) element.className = className;
  return element;
}
const time = seconds => seconds ? new Date(seconds * 1000).toLocaleString("zh-CN", { dateStyle: "medium", timeStyle: "short" }) : "从未";
function setOptions(select, options) {
  const prior = select.value;
  select.replaceChildren(new Option("请选择账号", ""), ...options);
  select.value = options.some(option => option.value === prior) ? prior : "";
}
const checkedValues = form => Array.from(form.querySelectorAll("[name=permissions]:checked"), input => input.value);

async function api(method, body, path = "/api/settings", token = null) {
  const headers = { "X-Suphy": "1" };
  if (token) headers.Authorization = "Bearer " + token;
  if (body !== undefined) headers["Content-Type"] = body instanceof Blob ? body.type : "application/json";
  const response = await fetch(path, { method, headers, cache: "no-store", body: body instanceof Blob ? body : JSON.stringify(body) });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(data?.message || "请求未完成，请稍后重试。");
    error.status = response.status;
    throw error;
  }
  return data;
}

function selectSection(button) {
  if (!session || button.hidden) return;
  for (const item of sections) {
    const panel = byId(item.getAttribute("aria-controls"));
    panel.hidden = item !== button;
    if (panel.hidden) item.removeAttribute("aria-current");
    else item.setAttribute("aria-current", "true");
    if (!panel.hidden && panel.id === "view-hanzi-library") window.initHanziLibraryPage(panel, publishCharacter);
  }
}
for (const button of sections) button.addEventListener("click", () => selectSection(button));

function resetSession() {
  session = null;
  loginAttempt++;
  const editor = dashboard.querySelector("dialog");
  if (editor.open) editor.close();
  editor.querySelector("form").reset();
  dashboard.hidden = signOut.hidden = true;
  loginPanel.hidden = false;
  for (const id of ["admin-login", "new-account", "permission-form", "reset-password-form", "own-token-form", "account-projects-form"]) byId(id).reset();
  for (const id of ["member-list", "pending-list", "all-tokens", "audit-list", "account-projects"]) byId(id).replaceChildren();
  projects.reset();
  status("settings-status", "");
}

function showError(active, error) {
  if (session !== active) return;
  if (error.status === 401 || error.status === 403) {
    resetSession();
    status("login-status", error.message, true);
    return;
  }
  status("settings-status", error.message, true);
}

async function openDashboard(user) {
  const active = { user };
  session = active;
  loginPanel.hidden = true;
  dashboard.hidden = signOut.hidden = false;
  status("login-status", "");
  for (const button of sections) button.hidden = !user.permissions.includes(button.dataset.permission);
  selectSection(Array.from(sections).find(button => !button.hidden));
  await loadSettings(active, true);
}

async function resumeAdmin(attempt) {
  const { user } = await learning.refresh();
  if (attempt !== loginAttempt) return;
  if (user?.acting) {
    status("login-status", "正在以「" + user.name + "」的身份操作。请先点页面顶部的「退出代入」。", true);
    return;
  }
  if (user?.mode === "manage" && user.permissions.length) await openDashboard(user);
  else if (user) status("login-status", user.mode === "learn" ? "当前为学习模式。请退出后用管理密码登录。" : "该账号没有全局管理权限。账号管理（积分规则、奖励、栏目等）请到个人中心。", true);
}

byId("admin-login").onsubmit = async event => {
  event.preventDefault();
  const attempt = ++loginAttempt;
  const button = event.submitter;
  button.disabled = true;
  status("login-status", "");
  try {
    const credentials = Object.fromEntries(new FormData(event.target));
    await learning.api({ ...credentials, action: "login", adminOnly: true });
    event.target.reset();
    await resumeAdmin(attempt);
  } catch (error) {
    if (attempt === loginAttempt) status("login-status", error.message, true);
  } finally {
    button.disabled = false;
  }
};

byId("bootstrap-form").onsubmit = async event => {
  event.preventDefault();
  const form = event.target;
  const { token, name, password, managePassword } = Object.fromEntries(new FormData(form));
  if (password === managePassword) return status("login-status", "学习密码和管理密码不能相同。", true);
  event.submitter.disabled = true;
  try {
    await api("POST", { action: "createAccount", name, password, managePassword, permissions: checkedValues(form) }, "/api/settings", token.trim());
    form.reset();
    byId("backup").open = false;
    byId("admin-login").elements.name.value = name;
    status("login-status", "已创建账号「" + name + "」，请用它的管理密码登录。");
  } catch (error) {
    form.elements.token.value = "";
    status("login-status", error.message, true);
  } finally {
    event.submitter.disabled = false;
  }
};

signOut.addEventListener("click", async () => {
  try {
    await learning.api({ action: "logout" });
    resetSession();
    status("login-status", "已退出管理。");
  } catch {
    status("settings-status", "未能退出，请检查连接后重试。", true);
  }
});
window.addEventListener("pageshow", () => {
  resumeAdmin(++loginAttempt).catch(() => status("login-status", "账号服务暂时不可用，请稍后重试。", true));
});

// Lucide book-open and user-cog: 「代学」 and 「代管」 as small icon buttons.
const ACT_ICONS = {
  learn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/></svg>',
  manage: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 15H6a4 4 0 0 0-4 4v2"/><path d="m14.305 16.53.923-.382"/><path d="m15.228 13.852-.923-.383"/><path d="m16.852 12.228-.383-.923"/><path d="m16.852 17.772-.383.924"/><path d="m19.148 12.228.383-.923"/><path d="m19.53 18.696-.382-.924"/><path d="m20.772 13.852.924-.383"/><path d="m20.772 16.148.924.383"/><circle cx="18" cy="15" r="3"/><circle cx="9" cy="7" r="4"/></svg>'
};
function actButtons(member) {
  const actions = node("div", "", "token-actions act-buttons");
  if (member.id === session.user.id) {
    actions.append(node("span", "当前登录", "token-meta"));
    return actions;
  }
  for (const [mode, tip, label, icon] of [["learn", "代学", "以 TA 身份学习", ACT_ICONS.learn], ["manage", "代管", "代为管理", ACT_ICONS.manage]]) {
    const button = node("button", "", "secondary icon-button");
    button.type = "button";
    button.innerHTML = icon;
    button.title = tip;
    button.setAttribute("aria-label", label + "：" + member.name);
    button.onclick = async () => {
      button.disabled = true;
      try {
        await learning.api({ action: "actAs", id: member.id, mode });
        location.assign(mode === "learn" ? "/" : "/account/");
      } catch (error) {
        status("settings-status", error.message, true);
        button.disabled = false;
      }
    };
    actions.append(button);
  }
  return actions;
}

function renderAccounts(data) {
  const members = new Map(data.members.map(member => [member.id, member]));
  session.members = members;
  const list = byId("member-list");
  list.replaceChildren();
  for (const member of members.values()) {
    const item = node("li", "", "list-heading member-row");
    const info = node("div", "", "member-info");
    const permissions = member.permissions.map(permission => permissionNames[permission]).join("、") || "无权限";
    const title = node("p", "", "member-title");
    title.append(node("strong", member.name), node("span", permissions + " · " + member.balance + " 分", "token-meta"));
    const id = node("p", "ID " + member.id, "token-meta account-id");
    id.title = member.id;
    info.append(title, id);
    item.append(info, actButtons(member));
    list.append(item);
  }
  const pending = byId("pending-list");
  pending.replaceChildren();
  if (!data.pending.length) pending.textContent = "暂无待发放的奖励。";
  for (const entry of data.pending) {
    const item = node("li", "", "list-heading member-row");
    item.append(node("span", entry.day + " · " + entry.name + " · " + entry.label + " · " + entry.cost + " 分"), actButtons(members.get(entry.member)));
    pending.append(item);
  }
  session.projects = data.projects;
  byId("registration-form").elements.registration.checked = !!data.rules.registration;
  for (const form of [byId("permission-form"), byId("reset-password-form"), byId("account-projects-form")]) {
    setOptions(form.elements.id, Array.from(members.values(), member => new Option(member.name, member.id)));
  }
  fillPermissions();
  fillAccountProjects();
}

let accountProjects = null;
function fillAccountProjects() {
  const form = byId("account-projects-form");
  const member = session?.members?.get(form.elements.id.value);
  form.querySelector("[type=submit]").disabled = !member;
  if (!member) {
    byId("account-projects").replaceChildren();
    accountProjects = null;
    return;
  }
  accountProjects = window.projectChecklist(byId("account-projects"), session.projects, member.hiddenProjects);
}
byId("account-projects-form").elements.id.onchange = fillAccountProjects;
byId("account-projects-form").onsubmit = event => {
  event.preventDefault();
  if (!accountProjects) return;
  saveSettings(event.submitter, { action: "projects", id: event.target.elements.id.value, hidden: accountProjects.hidden() }, "已保存账号栏目。");
};
byId("registration-form").onsubmit = event => {
  event.preventDefault();
  saveSettings(event.submitter, { action: "registration", registration: event.target.elements.registration.checked }, "已保存注册开关。");
};

function fillPermissions() {
  const form = byId("permission-form");
  const member = session?.members?.get(form.elements.id.value);
  for (const input of form.querySelectorAll("[name=permissions]")) input.checked = !!member?.permissions.includes(input.value);
  form.querySelector("[type=submit]").disabled = !member;
}
byId("permission-form").elements.id.onchange = fillPermissions;
byId("permission-form").onsubmit = event => {
  event.preventDefault();
  saveSettings(event.submitter, { action: "setPermissions", id: event.target.elements.id.value, permissions: checkedValues(event.target) }, "已保存账号权限。");
};
byId("new-account").onsubmit = async event => {
  event.preventDefault();
  const form = event.target;
  const { name, password, managePassword } = Object.fromEntries(new FormData(form));
  if (password === managePassword) return status("settings-status", "学习密码和管理密码不能相同。", true);
  if (await saveSettings(event.submitter, { action: "createAccount", name, password, managePassword, permissions: checkedValues(form) }, "已创建账号。")) {
    form.reset();
  }
};
const resetForm = byId("reset-password-form");
resetForm.elements.which.onchange = () => { resetForm.elements.password.minLength = resetForm.elements.which.value === "manage" ? 12 : 8; };
resetForm.onsubmit = async event => {
  event.preventDefault();
  const fields = Object.fromEntries(new FormData(resetForm));
  if (await saveSettings(event.submitter, { action: "resetPassword", ...fields }, "已重置密码。")) resetForm.reset();
};

function renderTokens(tokens) {
  const list = byId("all-tokens");
  list.replaceChildren();
  if (!tokens.length) list.textContent = "还没有令牌。";
  for (const token of tokens) {
    const item = node("li");
    const heading = node("div", "", "token-heading");
    const owner = session.members.get(token.member)?.name ?? token.member;
    heading.append(node("strong", owner + " / " + token.name, "token-name"));
    if (token.revoked) heading.append(node("span", "已撤销", "token-meta"));
    else {
      const actions = node("div", "", "token-actions");
      if (token.member === session.user.id) {
        const copy = node("button", "复制", "secondary");
        copy.onclick = () => copyToken(copy, token, item);
        actions.append(copy);
      }
      const revoke = node("button", "撤销", "danger");
      revoke.onclick = () => {
        if (confirm("撤销「" + owner + " / " + token.name + "」？")) saveSettings(revoke, { action: "revokeToken", id: token.id }, "已撤销令牌。");
      };
      actions.append(revoke);
      heading.append(actions);
    }
    const scopes = node("div", "", "permissions");
    for (const scope of token.scopes) scopes.append(node("span", scopeNames[scope], "permission"));
    item.append(heading, node("p", "尾号 " + token.suffix + " · 创建于 " + time(token.created) + " · 最近使用 " + time(token.lastUsed), "token-meta"), scopes);
    list.append(item);
  }
}
byId("reload-tokens").onclick = () => loadSettings(session);

async function copyToken(button, entry, item) {
  button.disabled = true;
  try {
    const { token } = await api("POST", { copy: entry.id }, "/api/tokens");
    try {
      await navigator.clipboard.writeText(token);
      status("settings-status", "已复制「" + entry.name + "」。");
    } catch {
      // Clipboard access can be refused; show the token so it can be copied by hand.
      let field = item.querySelector("input.token-value");
      if (!field) {
        field = document.createElement("input");
        field.className = "token-value";
        field.readOnly = true;
        item.append(field);
      }
      field.value = token;
      field.select();
      status("settings-status", "浏览器未允许直接复制，已选中令牌，请手动复制。");
    }
  } catch (error) {
    status("settings-status", error.message, true);
  } finally {
    button.disabled = false;
  }
}

byId("own-token-form").onsubmit = async event => {
  event.preventDefault();
  const form = event.target;
  const active = session;
  const scopes = Array.from(form.querySelectorAll("[name=scopes]:checked"), input => input.value);
  if (!scopes.length) return status("settings-status", "请至少选择一项权限。", true);
  event.submitter.disabled = true;
  try {
    await api("POST", { name: form.elements.name.value, scopes }, "/api/tokens");
    form.reset();
    status("settings-status", "已创建令牌，可在列表中复制。");
    await loadSettings(active);
  } catch (error) {
    showError(active, error);
  } finally {
    event.submitter.disabled = false;
  }
};

function renderAudit({ entries, next }, append = false) {
  const list = byId("audit-list");
  if (!append) list.replaceChildren();
  if (!entries.length && !append) list.textContent = "暂无记录。";
  for (const entry of entries) {
    const item = node("li");
    const who = entry.actor ? (entry.actor_name ?? entry.actor) : "管理 token";
    const via = entry.token ? " / token「" + (entry.token_name ?? entry.token) + "」" : "";
    const subject = entry.subject ? " → " + (entry.subject_name ?? entry.subject) : "";
    item.append(node("strong", (auditNames[entry.action] || entry.action) + subject),
      node("p", time(entry.created) + " · " + who + via, "token-meta"));
    if (entry.detail) item.append(node("p", JSON.stringify(entry.detail), "audit-detail"));
    list.append(item);
  }
  auditNext = next;
  byId("audit-more").hidden = !next;
}
byId("audit-more").onclick = async event => {
  const active = session;
  event.currentTarget.disabled = true;
  try {
    renderAudit(await api("GET", undefined, "/api/settings?audit&before=" + auditNext), true);
  } catch (error) {
    showError(active, error);
  } finally {
    event.currentTarget.disabled = false;
  }
};

async function loadSettings(active, initial = false) {
  if (!active || active !== session) return;
  const attempt = (active.load || 0) + 1;
  active.load = attempt;
  try {
    const data = await api("GET");
    if (active !== session || attempt !== active.load) return;
    if (initial) theme?.set(data.rules);
    if (data.permissions.includes("admin")) {
      projects.render(data);
      renderAccounts(data);
      renderTokens(data.tokens);
      renderAudit(data.audit);
    }
  } catch (error) {
    if (attempt === active.load) showError(active, error);
  }
}

async function saveSettings(button, body, message) {
  const active = session;
  if (!active) return false;
  button.disabled = true;
  status("settings-status", "正在保存…");
  try {
    await api("POST", body);
  } catch (error) {
    showError(active, error);
    return false;
  } finally {
    button.disabled = false;
  }
  if (active !== session) return false;
  if (body.action === "theme" || body.action === "fonts") theme.set(body);
  status("settings-status", message);
  await loadSettings(active);
  return true;
}

for (const [id, action, message] of [["theme-settings", "theme", "已保存全站配色。"], ["font-settings", "fonts", "已保存全站字体。"]]) {
  const form = byId(id);
  if (!theme) {
    for (const field of form.elements) field.disabled = true;
    form.querySelector('[role="status"]').textContent = "外观设置暂不可用，请刷新页面后重试。";
  }
  form.onsubmit = event => {
    event.preventDefault();
    if (!theme) return;
    saveSettings(event.submitter, { action, ...theme.get(action) }, message);
  };
}

async function publishCharacter(character, info, original) {
  const active = session;
  const { revision, dataset } = await api("GET", undefined, "/api/hanzi");
  const remote = new Map(dataset.entries).get(character);
  if (JSON.stringify(remote) !== JSON.stringify(original)) {
    throw new Error("线上字库已有更新，请先保存本地草稿，刷新页面后核对。");
  }
  const fields = {
    py: info.py, en: info.en, st: info.st, example: info.example || null,
    explain: null, trad: info.trad || null, tradSt: info.trad ? info.tradSt : null
  };
  if (original && [original.example, original.explain].filter(Boolean).join("\n") === info.example) {
    delete fields.example;
    delete fields.explain;
  }
  if (info.image === "") fields.pic = null;
  let uploaded = null;
  if (info.image && active === session) {
    const [type, data] = info.image.split(",");
    const ext = type.includes("webp") ? "webp" : "png";
    const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0));
    const file = new Blob([bytes], { type: "image/" + ext });
    const name = "hz-" + crypto.randomUUID() + "." + ext;
    await api("POST", file, "/api/media?name=" + name);
    uploaded = name;
    fields.pic = [name, 1];
  }
  try {
    if (active !== session) throw new Error("请重新登录。");
    const result = await api("PATCH", { revision, operations: [{ type: "character.upsert", character, fields }] }, "/api/hanzi");
    return result.committed ? result.characters[character] : remote;
  } catch (error) {
    // Remove the image uploaded for this attempt; the server keeps any image still in use.
    if (uploaded) await api("DELETE", undefined, "/api/media?name=" + uploaded).catch(() => {});
    throw error;
  }
}
