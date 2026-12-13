"use strict";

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

let session = null;
let loginAttempt = 0;
const sections = dashboard.querySelectorAll(".settings-nav button");
function selectSection(button) {
  if (!session) return;
  for (const item of sections) {
    const panel = byId(item.getAttribute("aria-controls"));
    panel.hidden = item !== button;
    if (panel.hidden) item.removeAttribute("aria-current");
    else item.setAttribute("aria-current", "true");
    if (!panel.hidden && panel.id === "view-hanzi-library") window.initHanziLibraryPage(panel);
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
  const headers = { Authorization: "Bearer " + active.adminToken };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetch(path, {
    method,
    headers,
    cache: "no-store",
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  if (!response.ok) {
    const error = new Error("请求未完成，请稍后重试。");
    error.status = response.status;
    if (response.status === 401 || response.status === 403) error.message = "请使用站点管理员令牌。";
    if (response.status === 503) error.message = "令牌管理服务暂不可用，请检查部署配置。";
    if (response.status === 404 && path === "/api/tokens/copy") error.message = "此令牌已撤销或没有可复制的 Key。请刷新列表。";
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
  byId("admin-token").focus();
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
  const active = { adminToken: input.value.trim(), tokens: [], changeCount: 0 };
  const submit = loginForm.querySelector("button");
  submit.disabled = true;
  input.value = "";
  status("login-status", "");
  try {
    active.tokens = (await api(active, "GET")).tokens;
    if (attempt !== loginAttempt) return;
    if (!Array.isArray(active.tokens)) throw new Error("管理服务返回异常。");
    session = active;
    loginPanel.hidden = true;
    dashboard.hidden = false;
    signOut.hidden = false;
    renderList();
    selectSection(sections[0]);
    sections[0].focus();
  } catch (error) {
    status("login-status", error.message, true);
  } finally {
    submit.disabled = false;
  }
});

signOut.addEventListener("click", resetSession);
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
