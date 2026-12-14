import { initSiteData } from "./site-data.mjs";

const byId = (id) => document.getElementById(id);
const loginPanel = byId("login-panel");
const dashboard = byId("dashboard");
const loginForm = byId("login-form");
const createForm = byId("create-form");
const signOut = byId("sign-out");
const copyDialog = byId("copy-dialog");
const tokenValue = byId("agent-token");
const tokenList = byId("token-list");
const refresh = byId("refresh-list");
const accessLabels = { none: "无权限", read: "只读", write: "读写" };
const theme = window.siteTheme;

let session = null;
let loginAttempt = 0;
const sections = dashboard.querySelectorAll(".settings-nav button");
const accountsTab = dashboard.querySelector('[aria-controls="member-settings"]');
const pointsTab = dashboard.querySelector('[aria-controls="points-settings"]');
const tokensTab = dashboard.querySelector('[aria-controls="api-settings"]');
const siteData = initSiteData({
  save: saveSettings,
  getHistory(member, cursor) {
    const params = new URLSearchParams({ member });
    if (cursor !== null) params.set("before", cursor);
    return api(session, "GET", undefined, "/api/settings?" + params);
  },
  openPoints: () => selectSection(pointsTab)
});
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
for (const button of sections) {
  button.addEventListener("click", () => selectSection(button));
}


function status(id, message, error = false) {
  const field = byId(id);
  field.textContent = message;
  field.dataset.error = String(error);
}

async function api(active, method, body, path = "/api/tokens") {
  const headers = { "X-Suphy": "1" };
  if (active.adminToken) headers.Authorization = "Bearer " + active.adminToken;
  if (body !== undefined) headers["Content-Type"] = body instanceof Blob ? body.type : "application/json";
  const response = await fetch(path, {
    method,
    headers,
    cache: "no-store",
    body: body instanceof Blob ? body : JSON.stringify(body)
  });
  if (!response.ok) {
    const error = new Error("请求未完成，请稍后重试。");
    error.status = response.status;
    if (response.status === 401 || response.status === 403) error.message = "请重新登录管理员账号或使用站点管理员密钥。";
    if (response.status === 503) error.message = "令牌管理服务暂不可用，请检查部署配置。";
    if (response.status === 404 && path === "/api/tokens/copy") error.message = "此令牌已撤销或没有可复制的 Key。请刷新列表。";
    if (path === "/api/settings" || path.startsWith("/api/settings?") || path === "/api/hanzi" || path.startsWith("/api/media?")) {
      const data = await response.json().catch(() => null);
      if (data?.message) error.message = data.message;
    }
    throw error;
  }
  return response.json();
}

function hideSecret() {
  tokenValue.value = "";
  status("copy-status", "");
  if (copyDialog.open) copyDialog.close();
}

function resetSession() {
  session = null;
  loginAttempt++;
  loginForm.reset();
  loginForm.querySelector("button").disabled = false;
  const editor = dashboard.querySelector("dialog");
  if (editor.open) editor.close();
  editor.querySelector("form").reset();
  dashboard.hidden = true;
  signOut.hidden = true;
  loginPanel.hidden = false;
  createForm.reset();
  createForm.querySelector('button[type="submit"]').disabled = false;
  refresh.disabled = false;
  hideSecret();
  tokenList.replaceChildren();
  status("create-status", "");
  status("list-status", "");
  byId("admin-login").reset();
  byId("backup").open = false;
  for (const id of ["rules-form", "adjust-form", "reward-form"]) byId(id).reset();
  siteData.reset();
  byId("reward-list").replaceChildren();
  byId("pending-list").replaceChildren();
  status("settings-status", "");
}

function textElement(tag, text, className = "") {
  const element = document.createElement(tag);
  element.textContent = text;
  element.className = className;
  return element;
}

function renderList() {
  tokenList.replaceChildren();
  byId("empty-list").hidden = session.tokens.length !== 0;
  for (const token of session.tokens) {
    const item = document.createElement("li");
    const heading = document.createElement("div");
    heading.className = "token-heading";
    heading.append(textElement("strong", token.name, "token-name"));
    if (token.revokedAt) {
      heading.append(textElement("span", "已撤销", "token-meta"));
    } else {
      const actions = document.createElement("div");
      actions.className = "token-actions";
      if (token.canCopy) {
        const copy = textElement("button", "复制 API Key", "secondary");
        copy.type = "button";
        copy.dataset.copy = token.id;
        copy.setAttribute("aria-label", "复制「" + token.name + "」的 API Key");
        actions.append(copy);
      }
      const revoke = textElement("button", "撤销", "danger");
      revoke.type = "button";
      revoke.dataset.revoke = token.id;
      revoke.setAttribute("aria-label", "撤销「" + token.name + "」");
      actions.append(revoke);
      heading.append(actions);
    }
    const date = new Date(token.createdAt).toLocaleString("zh-CN", { dateStyle: "medium", timeStyle: "short" });
    const legacy = !token.revokedAt && !token.canCopy ? " · 旧令牌，需重新创建才能复制" : "";
    const meta = textElement("p", "尾号 " + token.suffix + " · " + date + legacy, "token-meta");
    const grants = document.createElement("div");
    grants.className = "permissions";
    grants.append(
      textElement("span", "字库：" + accessLabels[token.permissions.library], "permission"),
      textElement("span", "演化树：" + accessLabels[token.permissions.tree], "permission")
    );
    item.append(heading, meta, grants);
    tokenList.append(item);
  }
}

function showError(active, id, error) {
  if (session !== active) return;
  if (error.status === 401 || error.status === 403) {
    resetSession();
    status("login-status", error.message, true);
    return;
  }
  status(id, error.message, true);
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const attempt = ++loginAttempt;
  const input = byId("admin-token");
  const active = { adminToken: input.value.trim(), siteKey: true, manageKeys: true, tokens: [], changeCount: 0 };
  const submit = loginForm.querySelector("button");
  submit.disabled = true;
  input.value = "";
  status("login-status", "");
  try {
    const { role } = await api(active, "GET", undefined, "/api");
    if (attempt !== loginAttempt) return;
    if (role !== "admin") throw new Error("请使用站点管理员令牌。");
    openDashboard(active);
  } catch (error) {
    status("login-status", error.message, true);
  } finally {
    submit.disabled = false;
  }
});

signOut.addEventListener("click", async () => {
  try {
    if (session && !session.adminToken) await learning.api({ action: "logout" });
    resetSession();
    status("login-status", "已退出管理。");
  } catch {
    status("settings-status", "未能退出，请检查连接后重试。", true);
  }
});
window.addEventListener("pagehide", resetSession);

createForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const active = session;
  const name = byId("agent-name").value.trim();
  const library = byId("library-access").value;
  const tree = byId("tree-access").value;
  if (!name || (library === "none" && tree === "none")) {
    status("create-status", "请输入名称并至少选择一项权限。", true);
    return;
  }
  const submit = createForm.querySelector("button");
  submit.disabled = true;
  status("create-status", "");
  try {
    const entry = await api(active, "POST", { name, permissions: { library, tree } });
    if (session !== active) return;
    active.changeCount++;
    active.tokens.unshift(entry);
    renderList();
    createForm.reset();
    status("create-status", "已创建，可从列表复制 API Key。");
  } catch (error) {
    showError(active, "create-status", error);
  } finally {
    if (session === active) submit.disabled = false;
  }
});

async function copyText(value) {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    return false;
  }
}

byId("copy-again").addEventListener("click", async () => {
  const value = tokenValue.value;
  const copied = value && await copyText(value);
  if (tokenValue.value !== value || !copyDialog.open) return;
  if (copied) {
    hideSecret();
    status("list-status", "已复制 API Key。");
  } else {
    tokenValue.select();
    status("copy-status", "已选中，可以手动复制。");
  }
});
byId("close-copy").addEventListener("click", hideSecret);
copyDialog.addEventListener("close", () => {
  tokenValue.value = "";
  status("copy-status", "");
});

async function copyAgentKey(active, entry) {
  const tokenRequest = api(active, "POST", { id: entry.id }, "/api/tokens/copy").then(({ token }) => {
    if (session !== active) throw new Error("管理会话已结束。");
    return token;
  });
  let clipboardWrite;
  if (window.ClipboardItem && navigator.clipboard?.write) {
    // Safari requires starting the clipboard write during the original click.
    const blob = tokenRequest.then((token) => new Blob([token], { type: "text/plain" }));
    blob.catch(() => {});
    try {
      clipboardWrite = navigator.clipboard.write([new ClipboardItem({ "text/plain": blob })]).then(() => true, () => false);
    } catch { /* Try writeText or offer manual copy below. */ }
  }
  const token = await tokenRequest;
  const copied = clipboardWrite ? await clipboardWrite : await copyText(token);
  if (session !== active) return;
  if (copied) {
    status("list-status", "已复制「" + entry.name + "」的 API Key。");
  } else {
    tokenValue.value = token;
    copyDialog.showModal();
    tokenValue.focus();
    tokenValue.select();
  }
}

refresh.addEventListener("click", async () => {
  const active = session;
  const changeCount = active.changeCount;
  refresh.disabled = true;
  status("list-status", "");
  try {
    const { tokens } = await api(active, "GET");
    if (session !== active || active.changeCount !== changeCount) return;
    active.tokens = tokens;
    renderList();
  } catch (error) {
    showError(active, "list-status", error);
  } finally {
    if (session === active) refresh.disabled = false;
  }
});

tokenList.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-copy], [data-revoke]");
  if (!button) return;
  const active = session;
  const entry = active.tokens.find((token) => token.id === (button.dataset.copy || button.dataset.revoke));
  if (!entry) return;
  if (button.dataset.copy) {
    button.disabled = true;
    status("list-status", "");
    try {
      await copyAgentKey(active, entry);
    } catch (error) {
      showError(active, "list-status", error);
    } finally {
      button.disabled = false;
    }
    return;
  }
  if (!entry || !window.confirm("撤销「" + entry.name + "」？该令牌将无法发起新的请求。")) return;
  button.disabled = true;
  status("list-status", "");
  try {
    const { revokedAt } = await api(active, "DELETE", { id: entry.id });
    if (session !== active) return;
    active.changeCount++;
    const row = active.tokens.find((token) => token.id === entry.id);
    if (row) {
      row.revokedAt = revokedAt;
      row.canCopy = false;
    }
    renderList();
    status("list-status", "已撤销「" + entry.name + "」。");
  } catch (error) {
    showError(active, "list-status", error);
    button.disabled = false;
  }
});

async function openDashboard(active) {
  session = active;
  loginPanel.hidden = true;
  dashboard.hidden = false;
  signOut.hidden = false;
  status("login-status", "");
  tokensTab.hidden = !active.manageKeys;
  renderList();
  selectSection(sections[0]);
  loadSettings(active);
  if (!active.manageKeys) return;
  try {
    const { tokens } = await api(active, "GET");
    if (session !== active || active.changeCount) return;
    active.tokens = tokens;
    renderList();
  } catch (error) {
    showError(active, "list-status", error);
  }
}

async function resumeAdmin(attempt) {
  const { user } = await learning.refresh();
  if (attempt !== loginAttempt || !user?.permissions?.includes("manage")) return;
  await openDashboard({ manageKeys: user.permissions.includes("manage_keys"), tokens: [], changeCount: 0 });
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
window.addEventListener("pageshow", () => {
  resumeAdmin(++loginAttempt).catch(() => {
    status("login-status", "账号服务不可用，可尝试使用管理员密钥。", true);
  });
});

function renderRewards(list, entries, pending) {
  list.replaceChildren();
  if (!entries.length) list.textContent = pending ? "暂无待发放的奖励。" : "暂无可兑换奖励。";
  for (const entry of entries) {
    const item = textElement("li", "", "list-heading");
    const label = pending ? entry.day + " · " + entry.name + " · " + entry.label : entry.title;
    const button = textElement("button", pending ? "确认发放" : "下架", "secondary");
    button.onclick = () => {
      if (confirm(button.textContent + "「" + label + "」？")) {
        saveSettings(button, { action: pending ? "fulfill" : "retire", id: entry.id }, "已更新奖励。");
      }
    };
    item.append(textElement("span", label + " · " + entry.cost + " 分"), button);
    list.append(item);
  }
}

async function loadSettings(active, refreshRules = false) {
  if (!active || active !== session) return;
  const attempt = (active.settingsLoad || 0) + 1;
  active.settingsLoad = attempt;
  try {
    const data = await api(active, "GET", undefined, "/api/settings");
    if (active !== session || attempt !== active.settingsLoad) return;
    const initial = !active.settingsLoaded;
    siteData.render(data, Boolean(active.siteKey));
    if (initial) {
      theme?.set(data.rules);
      if (active.siteKey && !data.members.some(member => member.permissions.includes("manage"))) {
        selectSection(accountsTab);
        status("settings-status", "请创建首个管理账号，以后即可使用账号密码登录。");
      }
    }
    if (initial || refreshRules) {
      const fields = byId("rules-form").elements;
      fields.registration.checked = !!data.rules.registration;
      for (const key of ["per_correct","completion","checkin","streak_bonus","daily_rounds"]) fields[key].value = data.rules[key];
    }
    renderRewards(byId("reward-list"), data.rewards, false);
    renderRewards(byId("pending-list"), data.pending, true);
    active.settingsLoaded = true;
  } catch (error) {
    if (attempt === active.settingsLoad) showError(active, "settings-status", error);
  }
}
byId("reload-settings").onclick = () => loadSettings(session);

async function saveSettings(button, body, message) {
  const active = session;
  if (!active) return;
  button.disabled = true;
  status("settings-status", "正在保存…");
  try {
    await api(active, "POST", body, "/api/settings");
  } catch (error) {
    showError(active, "settings-status", error);
    return false;
  } finally {
    button.disabled = false;
  }
  if (active !== session) return false;
  if (body.action === "theme") theme.set(body);
  if (body.action === "reward") button.form.reset();
  if (body.action === "adjust") {
    button.form.reset();
    button.form.elements.id.value = body.id;
  }
  status("settings-status", message);
  await loadSettings(active, body.action === "rules");
  if (active !== session) return false;
  if (body.action === "adjust") siteData.showHistory(body.id);
  return true;
}

for (const [id, action, message] of [
  ["theme-settings","theme","已保存全站配色。"],
  ["rules-form","rules","已保存默认积分规则与注册设置。"],
  ["adjust-form","adjust","已调整积分。"],
  ["reward-form","reward","已上架奖励。"]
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
      for (const key of ["per_correct","completion","checkin","streak_bonus","daily_rounds"]) body[key] = Number(body[key]);
    }
    if (action === "reward" || action === "adjust") body.amount = Number(body.amount);
    if (action === "adjust") {
      if (!body.amount) return status("settings-status", "调整积分不能为零。", true);
      body.requestId = crypto.randomUUID();
    }
    saveSettings(event.submitter, body, message);
  };
}

async function publishCharacter(character, info, original) {
  const active = session;
  const { revision, dataset } = await api(active, "GET", undefined, "/api/hanzi");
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
    await api(active, "POST", file, "/api/media?name=" + name);
    uploaded = name;
    fields.pic = [name, 1];
  }
  try {
    if (active !== session) throw new Error("请重新登录。");
    const result = await api(active, "PATCH", { revision, operations: [{ type: "character.upsert", character, fields }] }, "/api/hanzi");
    return result.committed ? result.characters[character] : remote;
  } catch (error) {
    // Remove the image uploaded for this attempt; the server keeps any image still in use.
    if (uploaded) await api(active, "DELETE", undefined, "/api/media?name=" + uploaded).catch(() => {});
    throw error;
  }
}
