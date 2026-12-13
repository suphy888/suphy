(function () {
  "use strict";
  var key = "suphy.theme.v1";
  var root = document.documentElement;
  var form;
  var colors = {};

  function luminance(hex) {
    var rgb = hex.slice(1).match(/../g).map(function (pair) {
      var c = parseInt(pair, 16) / 255;
      return c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4);
    });
    return .2126 * rgb[0] + .7152 * rgb[1] + .0722 * rgb[2];
  }

  function apply() {
    ["accent", "primary"].forEach(function (name) {
      var color = colors[name];
      root.toggleAttribute("data-" + name, Boolean(color));
      if (color) {
        root.style.setProperty("--" + name, color);
        root.style.setProperty("--" + name + "-text", luminance(color) > .179 ? "#000" : "#fff");
      } else {
        root.style.removeProperty("--" + name);
        root.style.removeProperty("--" + name + "-text");
      }
      if (form) {
        var input = form.elements[name];
        input.value = color || input.defaultValue;
      }
    });
  }

  function load() {
    colors = {};
    try {
      var data = JSON.parse(localStorage.getItem(key)) || {};
      ["accent", "primary"].forEach(function (name) {
        if (typeof data[name] === "string" && /^#[a-f0-9]{6}$/i.test(data[name])) colors[name] = data[name];
      });
    } catch (err) { /* Use the site's defaults. */ }
    apply();
  }

  function save() {
    apply();
    var status = form.querySelector('[role="status"]');
    try {
      localStorage.setItem(key, JSON.stringify(colors));
      status.textContent = "已保存 · Saved";
    } catch (err) {
      status.textContent = "无法保存配色，仅本页有效。";
    }
  }

  load();
  window.addEventListener("storage", function (event) {
    if (event.key === key || event.key === null) load();
  });
  document.addEventListener("DOMContentLoaded", function () {
    form = document.getElementById("theme-settings");
    if (!form) return;
    apply();
    form.oninput = function (event) {
      colors[event.target.name] = event.target.value;
      save();
    };
    form.onreset = function (event) {
      event.preventDefault();
      colors = {};
      save();
    };
  });
})();
