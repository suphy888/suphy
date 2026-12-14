import { initProjects } from "./site-data.mjs";

const byId = id => document.getElementById(id);
const loginPanel = byId("login-panel");
const dashboard = byId("dashboard");
const signOut = byId("sign-out");
const theme = window.siteTheme;
const ruleFields = ["per_correct", "completion", "checkin", "streak_bonus", "daily_rounds"];
const permissionNames = { admin: "管理员", site: "站点配置" };
const scopeNames = { manage: "管理本账号", admin: "管理员", site: "站点配置" };
const auditNames = {
  "account.create": "创建账号", "account.register": "公开注册", "account.permissions": "修改权限",
  "password.reset": "重置密码", "password.change": "修改密码", "act.start": "开始代入", "act.stop": "结束代入",
  "act.checkin": "代入签到", "act.finish": "代入完成测验", "act.redeem": "代入兑换奖励",
  "points.adjust": "调整积分", "rules.set": "设置账号积分规则", "rules.inherit": "恢复默认积分规则",
  "reward.fulfill": "确认发放奖励", "token.create": "创建 token", "token.revoke": "撤销 token",
  "site.theme": "修改全局外观", "site.rules": "修改默认积分规则", "site.reward": "上架奖励", "site.retire": "下架奖励",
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
  for (const id of ["admin-login", "rules-form", "reward-form", "new-account", "permission-form", "reset-password-form"]) byId(id).reset();
  for (const id of ["reward-list", "member-list", "pending-list", "all-tokens", "audit-list"]) byId(id).replaceChildren();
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
  else if (user) status("login-status", user.mode === "learn" ? "当前为学习模式。请退出后用管理密码登录。" : "该账号没有管理员或站点配置权限。", true);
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

function renderRewards(entries) {
  const list = byId("reward-list");
  list.replaceChildren();
  if (!entries.length) list.textContent = "暂无可兑换奖励。";
  for (const entry of entries) {
    const item = node("li", "", "list-heading");
    const button = node("button", "下架", "secondary");
    button.onclick = () => {
      if (confirm("下架「" + entry.title + "」？")) saveSettings(button, { action: "retire", id: entry.id }, "已下架奖励。");
    };
    item.append(node("span", entry.title + " · " + entry.cost + " 分"), button);
    list.append(item);
  }
}

function actButtons(member) {
  const actions = node("div", "", "token-actions");
  if (member.id === session.user.id) {
    actions.append(node("span", "当前登录", "token-meta"));
    return actions;
  }
  for (const [mode, label] of [["learn", "以 TA 身份学习"], ["manage", "代为管理"]]) {
    const button = node("button", label, "secondary");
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
    const item = node("li", "", "list-heading");
    const info = node("div");
    const permissions = member.permissions.map(permission => permissionNames[permission]).join("、") || "无权限";
    info.append(node("strong", member.name), node("p", permissions + " · " + member.balance + " 分", "token-meta"),
      node("p", "ID " + member.id, "token-meta account-id"));
    item.append(info, actButtons(member));
    list.append(item);
  }
  const pending = byId("pending-list");
  pending.replaceChildren();
  if (!data.pending.length) pending.textContent = "暂无待发放的奖励。";
  for (const entry of data.pending) {
    const item = node("li", "", "list-heading");
    item.append(node("span", entry.day + " · " + entry.name + " · " + entry.label + " · " + entry.cost + " 分"), actButtons(members.get(entry.member)));
    pending.append(item);
  }
  for (const form of [byId("permission-form"), byId("reset-password-form")]) {
    setOptions(form.elements.id, Array.from(members.values(), member => new Option(member.name, member.id)));
  }
  fillPermissions();
}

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
  if (!tokens.length) list.textContent = "还没有 token。";
  for (const token of tokens) {
    const item = node("li");
    const heading = node("div", "", "token-heading");
    const owner = session.members.get(token.member)?.name ?? token.member;
    heading.append(node("strong", owner + " / " + token.name, "token-name"));
    if (token.revoked) heading.append(node("span", "已撤销", "token-meta"));
    else {
      const revoke = node("button", "撤销", "danger");
      revoke.onclick = () => {
        if (confirm("撤销「" + owner + " / " + token.name + "」？")) saveSettings(revoke, { action: "revokeToken", id: token.id }, "已撤销 token。");
      };
      heading.append(revoke);
    }
    const scopes = node("div", "", "permissions");
    for (const scope of token.scopes) scopes.append(node("span", scopeNames[scope], "permission"));
    item.append(heading, node("p", "尾号 " + token.suffix + " · 创建于 " + time(token.created) + " · 最近使用 " + time(token.lastUsed), "token-meta"), scopes);
    list.append(item);
  }
}
byId("reload-tokens").onclick = () => loadSettings(session);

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

async function loadSettings(active, initial = false, refreshRules = false) {
  if (!active || active !== session) return;
  const attempt = (active.load || 0) + 1;
  active.load = attempt;
  try {
    const data = await api("GET");
    if (active !== session || attempt !== active.load) return;
    if (initial) theme?.set(data.rules);
    if (data.permissions.includes("site")) {
      projects.render(data);
      renderRewards(data.rewards);
      if (initial || refreshRules) {
        const fields = byId("rules-form").elements;
        fields.registration.checked = !!data.rules.registration;
        for (const key of ruleFields) fields[key].value = data.rules[key];
      }
    }
    if (data.permissions.includes("admin")) {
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
  if (body.action === "theme") theme.set(body);
  if (body.action === "reward") button.form.reset();
  status("settings-status", message);
  await loadSettings(active, false, body.action === "rules");
  return true;
}

for (const [id, action, message] of [
  ["theme-settings", "theme", "已保存全站配色。"],
  ["rules-form", "rules", "已保存默认积分规则与注册设置。"],
  ["reward-form", "reward", "已上架奖励。"]
]) {
  const form = byId(id);
  if (action === "theme" && !theme) {
    for (const field of form.elements) field.disabled = true;
    form.querySelector('[role="status"]').textContent = "外观设置暂不可用，请刷新页面后重试。";
  }
  form.onsubmit = event => {
    event.preventDefault();
    if (action === "theme" && !theme) return;
    const body = { action, ...Object.fromEntries(new FormData(form)) };
    if (action === "theme") Object.assign(body, theme.get());
    if (action === "rules") {
      body.registration = form.elements.registration.checked;
      for (const key of ruleFields) body[key] = Number(body[key]);
    }
    if (action === "reward") body.amount = Number(body.amount);
    saveSettings(event.submitter, body, message);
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
