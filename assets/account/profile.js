// 「个人中心」 in the portal. Loaded by assets/portal/core.js when the view is first opened.
const $ = id => document.getElementById(id);
const ruleFields = ["per_correct", "completion", "checkin", "streak_bonus", "daily_rounds"];
const scopeNames = {
  manage: "账号管理（积分规则、加减积分、奖励、栏目）",
  admin: "全局管理（账号、权限、账号栏目、外观、项目、字库等）"
};
const permissionNames = { admin: "全局管理" };
let projectChoice = null;
let register = false;
let current = null;
let historyNext = null;

function notice(text, error = false) {
  $("notice").textContent = text;
  $("notice").dataset.error = String(error);
}
function node(tag, text = "", className = "") {
  const element = document.createElement(tag);
  element.textContent = text;
  if (className) element.className = className;
  return element;
}
function row(title, detail, action) {
  const item = node("li", "", "list-heading");
  const desc = node("div", title);
  desc.append(node("span", detail));
  item.append(desc, action);
  return item;
}
const time = seconds => seconds ? new Date(seconds * 1000).toLocaleString("zh-CN", { dateStyle: "medium", timeStyle: "short" }) : "从未";

async function tokenApi(method, body) {
  const response = await fetch("/api/tokens", {
    method, cache: "no-store", headers: { "X-Suphy": "1", "Content-Type": "application/json" },
    body: body && JSON.stringify(body)
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "令牌服务暂时不可用。");
  return data;
}

function historyRow(event) {
  const managing = current?.user.mode === "manage";
  const state = event.kind === "redeem" ? (event.fulfilled ? "已发放" : "待发放") : "";
  const by = event.actor_name || event.token_name
    ? "由 " + [event.actor_name, event.token_name && "令牌「" + event.token_name + "」"].filter(Boolean).join(" / ") + " 操作" : "";
  const amount = node("b", (event.delta > 0 ? "+" : "") + event.delta);
  if (managing && event.kind === "redeem" && !event.fulfilled) {
    const wrap = node("div", "", "token-actions");
    const button = node("button", "确认发放", "secondary");
    button.onclick = () => submit(button, { action: "fulfill", id: event.id }, "已确认发放。");
    wrap.append(amount, button);
    return row(event.label, [event.day, state, by].filter(Boolean).join(" · "), wrap);
  }
  return row(event.label, [event.day, state, by].filter(Boolean).join(" · "), amount);
}

function renderHistory(entries, append = false) {
  if (!append) $("history").replaceChildren();
  if (!entries.length && !append) $("history").textContent = "完成第一次签到或测验，记录就会出现在这里。";
  for (const event of entries) $("history").append(historyRow(event));
  $("history-more").hidden = !historyNext || current?.user.mode !== "manage";
}

function renderScopes(permissions) {
  const box = $("token-scopes");
  box.querySelectorAll("label").forEach(label => label.remove());
  for (const scope of ["manage", ...permissions]) {
    const label = node("label", "", "check");
    const input = document.createElement("input");
    input.type = "checkbox";
    input.name = "scopes";
    input.value = scope;
    input.checked = scope === "manage";
    label.append(input, " " + scopeNames[scope]);
    box.append(label);
  }
}

async function renderTokens() {
  const list = $("tokens");
  try {
    const { tokens } = await tokenApi("GET");
    list.replaceChildren();
    if (!tokens.length) list.textContent = "还没有令牌。";
    for (const token of tokens) {
      const item = node("li");
      const heading = node("div", "", "token-heading");
      heading.append(node("strong", token.name, "token-name"));
      if (token.revoked) heading.append(node("span", "已撤销", "token-meta"));
      else {
        const actions = node("div", "", "token-actions");
        const copy = node("button", "复制", "secondary");
        copy.onclick = () => copyToken(copy, token, item);
        const revoke = node("button", "撤销", "danger");
        revoke.onclick = async () => {
          if (!confirm("撤销「" + token.name + "」？使用它的 Agent 将无法继续操作。")) return;
          revoke.disabled = true;
          try {
            await tokenApi("DELETE", { id: token.id });
            notice("已撤销「" + token.name + "」。");
            renderTokens();
          } catch (error) {
            notice(error.message, true);
            revoke.disabled = false;
          }
        };
        actions.append(copy, revoke);
        heading.append(actions);
      }
      const scopes = node("div", "", "permissions");
      for (const scope of token.scopes) scopes.append(node("span", scopeNames[scope].split("（")[0], "permission"));
      item.append(heading, node("p", "尾号 " + token.suffix + " · 创建于 " + time(token.created) + " · 最近使用 " + time(token.lastUsed), "token-meta"), scopes);
      list.append(item);
    }
  } catch (error) {
    list.textContent = error.message;
  }
}

async function copyToken(button, entry, item) {
  button.disabled = true;
  try {
    const { token } = await tokenApi("POST", { copy: entry.id });
    try {
      await navigator.clipboard.writeText(token);
      notice("已复制令牌「" + entry.name + "」。");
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
      notice("浏览器未允许直接复制，已选中令牌，请手动复制。");
    }
  } catch (error) {
    notice(error.message, true);
  } finally {
    button.disabled = false;
  }
}

function render(data) {
  current = data;
  const { user, rules } = data;
  const managing = user?.mode === "manage";
  const own = user && !user.acting;
  $("welcome").hidden = !!user;
  $("profile").hidden = $("logout").hidden = !user;
  $("open-settings").hidden = !(own && user.permissions.length);
  $("switch").hidden = !rules.registration;
  $("rewards").replaceChildren();
  if (!user) return;
  $("greeting").textContent = user.name + (user.permissions.length ? " · " + user.permissions.map(p => permissionNames[p]).join("、") : "");
  $("mode").textContent = (managing ? "账号管理模式：可以设置积分规则、奖励和栏目，加减积分、确认发放。" : "学习模式") +
    (user.acting ? " · 由 " + user.actor.name + " 代入" : "");
  $("balance").textContent = user.balance;
  $("streak").textContent = "连续学习 " + data.streak + " 天";
  $("checkin").disabled = data.checked;
  $("checkin").textContent = data.checked ? "今日已签到" : "每日签到 +" + rules.checkin;
  $("rules").textContent = "每答对一题 +" + rules.per_correct + " 分，完成一轮 +" + rules.completion +
    " 分。连续学习从第 2 天起，每天首次完成额外 +" + rules.streak_bonus + " 分。每天前 " + rules.daily_rounds + " 轮测验计分。";
  if (!data.rewards.length) $("rewards").textContent = "家长添加奖励后，这里就能兑换了。";
  for (const reward of data.rewards) {
    const button = node("button");
    button.disabled = user.balance < reward.cost;
    button.textContent = button.disabled ? "还差 " + (reward.cost - user.balance) + " 分" : "兑换";
    button.onclick = () => {
      if (confirm("使用 " + reward.cost + " 积分兑换「" + reward.title + "」？")) {
        submit(button, { action: "redeem", id: reward.id, requestId: crypto.randomUUID() }, "兑换成功，等待家长发放。");
      }
    };
    $("rewards").append(row(reward.title, reward.cost + " 积分", button));
  }
  historyNext = data.next;
  renderHistory(data.history);

  document.querySelector(".manage-only").hidden = !managing;
  if (managing) {
    for (const field of ruleFields) $("rules-form").elements[field].value = rules[field];
    $("rules-note").textContent = data.customRules ? "当前使用专属规则。" : "当前使用全站默认规则，保存后改用专属规则。";
    $("inherit-rules").disabled = !data.customRules;
    const list = $("manage-rewards");
    list.replaceChildren();
    if (!data.rewards.length) list.textContent = "还没有奖励。";
    for (const reward of data.rewards) {
      const button = node("button", "下架", "secondary");
      button.onclick = () => {
        if (confirm("下架「" + reward.title + "」？")) submit(button, { action: "retire", id: reward.id }, "已下架奖励。");
      };
      list.append(row(reward.title, reward.cost + " 积分", button));
    }
    projectChoice = window.projectChecklist($("own-projects"), data.projects, data.selfHidden, data.adminHidden);
  }
  document.querySelector(".own-only").hidden = !own;
  $("which-field").hidden = !managing;
  $("current-label").textContent = managing ? "当前管理密码" : "当前学习密码";
  const tokens = document.querySelector(".token-only");
  tokens.hidden = !(own && managing);
  if (!tokens.hidden) {
    renderScopes(user.permissions);
    renderTokens();
  }
}

async function load(message = "") {
  try {
    render(await learning.refresh(true));
    notice(message);
  } catch {
    notice("账号服务暂时不可用，请刷新重试，或先从导航进入其他栏目练习。", true);
  }
}
async function submit(button, body, message) {
  button.disabled = true;
  try {
    await learning.api(body);
    // The navigation and 配置 depend on who is signed in and which projects they see.
    if (["register", "login", "logout", "projects"].includes(body.action)) {
      window.dispatchEvent(new CustomEvent("suphy:session", { detail: "account" }));
    }
    for (const id of ["auth", "password-form", "adjust-form", "reward-form"]) $(id).reset();
    await load(message);
    return true;
  } catch (error) {
    notice(error.message, true);
    return false;
  } finally {
    if (button !== $("checkin") || button.textContent !== "今日已签到") button.disabled = false;
  }
}
$("switch").onclick = () => {
  register = !register;
  const form = $("auth");
  $("auth-title").textContent = register ? "注册账号 · Sign up" : "账号登录 · Sign in";
  $("auth-hint").textContent = register
    ? "每个账号有两个密码：学习密码给孩子日常登录；管理密码由家长保管，用来设置积分规则和加减积分。"
    : "输入学习密码进入学习模式；输入管理密码进入管理模式，可以设置积分规则和加减积分。";
  $("password-label").textContent = register ? "学习密码" : "密码";
  form.elements.password.placeholder = register ? "至少 8 位" : "学习密码或管理密码";
  form.elements.password.autocomplete = register ? "new-password" : "current-password";
  $("manage-field").hidden = !register;
  form.elements.managePassword.disabled = !register;
  form.elements.managePassword.required = register;
  form.querySelector("button").textContent = register ? "注册并登录" : "登录";
  $("switch").textContent = register ? "已有账号，去登录" : "注册账号";
  notice("");
};
$("auth").onsubmit = event => {
  event.preventDefault();
  const fields = Object.fromEntries(new FormData(event.target));
  if (register && fields.password === fields.managePassword) return notice("学习密码和管理密码不能相同。", true);
  submit(event.submitter, { action: register ? "register" : "login", ...fields }, register ? "注册成功，已进入学习模式。" : "登录成功");
};
$("logout").onclick = async () => {
  if (register) $("switch").click();
  await submit($("logout"), { action: "logout" }, "已退出登录。");
};
$("password-form").onsubmit = event => {
  event.preventDefault();
  const fields = Object.fromEntries(new FormData(event.target));
  submit(event.submitter, { action: "changePassword", which: fields.which || "learn", ...fields }, "密码已修改。");
};
$("password-form").elements.which.onchange = event => {
  $("password-form").elements.password.minLength = event.target.value === "manage" ? 12 : 8;
};
$("rules-form").onsubmit = event => {
  event.preventDefault();
  const values = Object.fromEntries(ruleFields.map(field => [field, event.target.elements[field].valueAsNumber]));
  submit(event.submitter, { action: "rules", ...values }, "已保存积分规则。");
};
$("inherit-rules").onclick = event => submit(event.currentTarget, { action: "rules", inherit: true }, "已恢复默认积分规则。");
$("reward-form").onsubmit = event => {
  event.preventDefault();
  const { label, amount } = Object.fromEntries(new FormData(event.target));
  submit(event.submitter, { action: "reward", label, amount: Number(amount) }, "已上架奖励。");
};
$("projects-form").onsubmit = event => {
  event.preventDefault();
  if (projectChoice) submit(event.submitter, { action: "projects", hidden: projectChoice.hidden() }, "已保存栏目。");
};
$("adjust-form").onsubmit = event => {
  event.preventDefault();
  const { amount, label } = Object.fromEntries(new FormData(event.target));
  if (!Number(amount)) return notice("调整积分不能为零。", true);
  submit(event.submitter, { action: "adjust", amount: Number(amount), label, requestId: crypto.randomUUID() }, "已调整积分。");
};
$("history-more").onclick = async event => {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    const response = await fetch("/api/account?history&before=" + historyNext, { headers: { "X-Suphy": "1" }, cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message);
    historyNext = data.next;
    renderHistory(data.entries, true);
  } catch (error) {
    notice(error.message || "未能读取更早记录。", true);
  } finally {
    button.disabled = false;
  }
};
$("token-form").onsubmit = async event => {
  event.preventDefault();
  const form = event.target;
  const scopes = Array.from(form.querySelectorAll("[name=scopes]:checked"), input => input.value);
  if (!scopes.length) return notice("请至少选择一项权限。", true);
  event.submitter.disabled = true;
  try {
    await tokenApi("POST", { name: form.elements.name.value, scopes });
    form.reset();
    renderScopes(current.user.permissions);
    notice("已创建令牌，可在列表中复制。");
    renderTokens();
  } catch (error) {
    notice(error.message, true);
  } finally {
    event.submitter.disabled = false;
  }
};
$("checkin").onclick = () => submit($("checkin"), { action: "checkin" }, "签到成功！");

// Called each time the view opens.
export function openView() {
  $("welcome").hidden = $("profile").hidden = true;
  notice("正在加载…");
  return load();
}
// Another tab signed in or out, or the page came back from the browser's cache: load the account again.
function recheckAccount() {
  if (location.hash === "#account") openView();
}
window.addEventListener("suphy:session", event => { if (event.detail !== "account") recheckAccount(); });
window.addEventListener("pageshow", event => { if (event.persisted) recheckAccount(); });
