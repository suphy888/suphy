"use strict";
const $ = id => document.getElementById(id);
let register = false;
function notice(text, error = false) {
  $("notice").textContent = text;
  $("notice").dataset.error = String(error);
}
function row(title, detail, action) {
  const item = document.createElement("li");
  item.className = "list-heading";
  const desc = document.createElement("div");
  desc.textContent = title;
  const small = document.createElement("span");
  small.textContent = detail;
  desc.append(small);
  item.append(desc, action);
  return item;
}
function render({ user, rules, streak, checked, rewards, history }) {
  const managing = user?.permissions?.includes("manage");
  $("welcome").hidden = !!user;
  $("profile").hidden = $("logout").hidden = !user;
  $("settings").hidden = !managing;
  $("switch").hidden = !rules.registration;
  $("history").replaceChildren();
  $("rewards").replaceChildren();
  if (!user) return;
  $("greeting").textContent = user.name + (managing ? " · 管理员" : "");
  $("balance").textContent = user.balance;
  $("streak").textContent = "连续学习 " + streak + " 天";
  $("checkin").disabled = checked;
  $("checkin").textContent = checked ? "今日已签到" : "每日签到 +" + rules.checkin;
  $("rules").textContent = "每答对一题 +" + rules.per_correct + " 分，完成一轮 +" + rules.completion +
    " 分。连续学习从第 2 天起，每天首次完成额外 +" + rules.streak_bonus + " 分。每天前 " + rules.daily_rounds + " 轮测验计分。";
  if (!rewards.length) $("rewards").textContent = "家长添加奖励后，这里就能兑换了。";
  for (const reward of rewards) {
    const button = document.createElement("button");
    button.disabled = user.balance < reward.cost;
    button.textContent = button.disabled ? "还差 " + (reward.cost - user.balance) + " 分" : "兑换";
    button.onclick = () => {
      if (confirm("使用 " + reward.cost + " 积分兑换「" + reward.title + "」？")) {
        submit(button, { action: "redeem", id: reward.id, requestId: crypto.randomUUID() }, "兑换成功，等待家长发放。");
      }
    };
    $("rewards").append(row(reward.title, reward.cost + " 积分", button));
  }
  if (!history.length) $("history").textContent = "完成第一次签到或测验，记录就会出现在这里。";
  for (const event of history) {
    const delta = document.createElement("b");
    delta.textContent = (event.delta > 0 ? "+" : "") + event.delta;
    const state = event.kind === "redeem" ? (event.fulfilled ? " · 已发放" : " · 待发放") : "";
    $("history").append(row(event.label, event.day + state, delta));
  }
}
async function load(message = "") {
  try {
    render(await learning.refresh());
    notice(message);
  } catch {
    notice("账号服务暂时不可用，请刷新重试或返回首页继续练习。", true);
  }
}
async function submit(button, body, message) {
  button.disabled = true;
  try {
    await learning.api(body);
    $("auth").reset();
    $("password-form").reset();
    await load(message);
  } catch (error) {
    notice(error.message, true);
  } finally {
    if (button !== $("checkin") || button.textContent !== "今日已签到") button.disabled = false;
  }
}
$("switch").onclick = () => {
  register = !register;
  $("auth-title").textContent = register ? "注册学习账号 · Sign up" : "账号登录 · Sign in";
  $("auth").querySelector("button").textContent = register ? "注册并登录" : "登录";
  $("auth").elements.password.autocomplete = register ? "new-password" : "current-password";
  $("switch").textContent = register ? "已有账号，去登录" : "注册学习账号";
  notice("");
};
$("auth").onsubmit = event => {
  event.preventDefault();
  submit(event.submitter, { action: register ? "register" : "login", ...Object.fromEntries(new FormData(event.target)) }, "登录成功");
};
$("logout").onclick = async () => {
  if (register) $("switch").click();
  await submit($("logout"), { action: "logout" }, "已退出登录。");
};
$("password-form").onsubmit = event => {
  event.preventDefault();
  submit(event.submitter, { action: "changePassword", ...Object.fromEntries(new FormData(event.target)) }, "密码已修改。");
};
$("checkin").onclick = () => submit($("checkin"), { action: "checkin" }, "签到成功！");
window.addEventListener("pageshow", () => load());
