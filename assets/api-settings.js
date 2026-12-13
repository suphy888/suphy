(function () {
  "use strict";

  var key = "suphy.api-key.v1";
  var form = document.getElementById("api-settings");
  var input = form.querySelector("#api-key");
  var save = form.querySelector('[type="submit"]');
  var clear = form.querySelector('[type="button"]');
  var status = form.querySelector('[role="status"]');

  function render(configured, message) {
    input.value = "";
    input.placeholder = configured ? "输入新密钥以替换当前密钥" : "输入密钥";
    clear.disabled = !configured;
    save.textContent = configured ? "替换密钥" : "保存密钥";
    status.textContent = message || (configured ? "已配置 · 当前会话有效" : "未配置");
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var value = input.value.trim();
    if (!value || /\s/.test(value)) {
      status.textContent = "请输入有效的密钥，密钥中不能含有空白字符。";
      input.focus();
      return;
    }
    try {
      sessionStorage.setItem(key, value);
      render(true, "已保存 · 当前会话有效");
    } catch (err) {
      status.textContent = "保存失败，请检查浏览器的会话存储权限和可用空间。";
    }
  });

  clear.addEventListener("click", function () {
    if (!window.confirm("清除当前会话中的 API 密钥？此操作不会撤销服务商的密钥。")) return;
    try {
      sessionStorage.removeItem(key);
      render(false, "已清除 · 未配置");
    } catch (err) {
      status.textContent = "清除失败，请检查浏览器的会话存储权限。";
    }
  });

  try {
    render(Boolean(sessionStorage.getItem(key)));
  } catch (err) {
    input.disabled = save.disabled = true;
    status.textContent = "浏览器已禁用会话存储，无法维护密钥。";
  }
})();
