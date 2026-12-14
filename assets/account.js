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
    if (["register", "login", "logout"].includes(body?.action)) notifySessionChange();
    return data;
  }

  function notifySessionChange() {
    try { localStorage.setItem("suphy.login-changed", crypto.randomUUID()); } catch {}
  }
  window.addEventListener("storage", event => {
    if (event.key !== "suphy.login-changed") return;
    if (link) refresh().catch(() => {});
    else location.reload();
  });
  const link = document.querySelector("[data-account]");
  const profile = !!document.getElementById("member-center");
  async function refresh() {
    const data = await api(null, profile);
    window.siteTheme?.set(data.rules);
    if (link) {
      const label = data.user ? data.user.name + " · " + data.user.balance + " 分" : "登录 / 注册";
      link.querySelector("span").textContent = label;
      link.title = link.ariaLabel = label + " · 个人中心";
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
  if (link) {
    link.onclick = () => location.assign("/account/");
    window.addEventListener("pageshow", () => refresh().catch(() => {}));
    window.addEventListener("focus", () => refresh().catch(() => {}));
  }
})();
