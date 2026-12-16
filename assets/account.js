(function () {
  "use strict";
  async function api(body, profile = false) {
    const response = await fetch("/api/account" + (profile ? "?profile" : ""), {
      method: body ? "POST" : "GET",
      headers: { "X-Suphy": "1", "Content-Type": "application/json" },
      cache: "no-store", signal: AbortSignal.timeout?.(10000),
      body: body && JSON.stringify(body)
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || "账号服务暂时不可用。");
    if (["register", "login", "logout", "actAs", "stopActing"].includes(body?.action)) notifySessionChange();
    return data;
  }

  function notifySessionChange() {
    try { localStorage.setItem("suphy.login-changed", crypto.randomUUID()); } catch {}
  }
  window.addEventListener("storage", event => {
    if (event.key !== "suphy.login-changed") return;
    if (portal) {
      refresh().catch(() => {});
      window.dispatchEvent(new Event("suphy:session"));
    } else location.reload();
  });
  // The portal's account button lives in the Vue shell (frontend/src/Shell.vue), which reads the label from here.
  const link = document.querySelector("[data-account]");
  const portal = !!link || !!document.getElementById("app-shell");
  const profile = !!document.getElementById("member-center");
  // While an administrator acts as another account, every page says so and offers a way out.
  function actingBanner(user) {
    let banner = document.getElementById("acting-banner");
    if (!user?.acting) {
      banner?.remove();
      return;
    }
    if (!banner) {
      banner = document.createElement("div");
      banner.id = "acting-banner";
      banner.className = "acting-banner";
      banner.setAttribute("role", "status");
      banner.append(document.createElement("span"), document.createElement("button"));
      banner.querySelector("button").textContent = "退出代入";
      banner.querySelector("button").onclick = async () => {
        await api({ action: "stopActing" }).catch(() => {});
        notifySessionChange();
        location.reload();
      };
      document.body.append(banner);
    }
    banner.querySelector("span").textContent = user.actor.name + " 正在以「" + user.name + "」的身份" +
      (user.acting.mode === "manage" ? "代为管理" : "学习") + "，积分记录会注明代操作。";
  }

  async function refresh() {
    const data = await api(null, profile);
    window.siteTheme?.set(data.rules);
    actingBanner(data.user);
    if (portal) {
      const label = data.user ? (data.user.acting ? "代入 " : "") + data.user.name + " · " + data.user.balance + " 分" : "登录 / 注册";
      if (link) {
        link.querySelector("span").textContent = label;
        link.title = link.ariaLabel = label + " · 个人中心";
      }
      window.suphyAccount = label;
      window.dispatchEvent(new Event("suphy:account"));
    }
    return data;
  }
  async function start(options) {
    try {
      const { user } = await refresh();
      if (!user) return { guest: true };
      return await api({ action: "start", ...options });
    } catch {
      return { offline: true };
    }
  }
  async function finish(round, answers, el) {
    const marker = el.dataset.round = round.id || "";
    if (!round.id) {
      el.textContent = round.guest ? "登录后开始下一轮，即可累计积分。" : "本轮为离线练习，未累计积分。";
      return;
    }
    el.textContent = "正在结算积分…";
    try {
      const result = await api({ action: "finish", id: round.id, answers });
      if (marker === el.dataset.round) el.textContent = result.scored === false ? result.message : "本轮获得 " + result.delta + " 积分";
      refresh().catch(() => {});
    } catch {
      if (marker !== el.dataset.round) return;
      el.textContent = "未能确认积分，请核对登录账号。";
      const retry = document.createElement("button");
      retry.className = "btn";
      retry.textContent = "重试";
      retry.onclick = () => finish(round, answers, el);
      el.append(retry);
    }
  }
  window.learning = { api, refresh, start, finish };
  if (link) link.onclick = () => location.assign("/account/");
  if (portal) {
    window.addEventListener("pageshow", () => refresh().catch(() => {}));
    window.addEventListener("focus", () => refresh().catch(() => {}));
  }
})();
