(function () {
  "use strict";
  var key = "suphy.theme.v2";
  var root = document.documentElement;
  // Light or dark, chosen with the switch in the portal's top bar; light by default.
  // Set here, before the page paints.
  var modeKey = "suphy.color-mode";
  function readMode() { try { return localStorage.getItem(modeKey) === "dark" ? "dark" : "light"; } catch (e) { return "light"; } }
  root.dataset.theme = readMode();
  window.siteColorMode = {
    get: function () { return root.dataset.theme; },
    set: function (mode) {
      root.dataset.theme = mode === "light" ? "light" : "dark";
      try { localStorage.setItem(modeKey, root.dataset.theme); } catch (e) {}
      window.dispatchEvent(new Event("suphy:color-mode"));
    }
  };
  window.addEventListener("storage", function (event) {
    if (event.key === modeKey && root.dataset.theme !== readMode()) {
      root.dataset.theme = readMode();
      window.dispatchEvent(new Event("suphy:color-mode"));
    }
  });
  var forms = {};
  // `saved` is the site's setting; `state` is what the page shows, which differs from it only while a
  // group's form in 「配置 → 全局外观」 holds an unsaved preview (listed in `previewing`).
  var saved = {};
  var state = {};
  var previewing = {};
  var groups = { theme: ["accent", "primary"], fonts: ["font_cjk", "font_latin"] };
  var fields = groups.theme.concat(groups.fonts);

  // Self-hosted fonts (assets/fonts/v2/<id>.css, sliced by unicode-range so a page only
  // downloads the characters it shows). Keep the ids in step with lib/fonts.mjs.
  var families = {
    "noto-sans-sc": '"Noto Sans SC"', "noto-serif-sc": '"Noto Serif SC"', "sarasa-ui-sc": '"Sarasa UI SC"',
    "lxgw-wenkai": '"LXGW WenKai"', "lxgw-wenkai-tc": '"LXGW WenKai TC"', "ma-shan-zheng": '"Ma Shan Zheng"',
    "inter": '"Inter"', "ubuntu-mono": '"Ubuntu Mono"', "ibm-plex-mono": '"IBM Plex Mono"', "dm-sans": '"DM Sans"',
    "source-serif-4": '"Source Serif 4"', "jetbrains-mono": '"JetBrains Mono"'
  };
  // 跟随系统: the device's own fonts. Latin names only for the Latin slot, so that Chinese
  // text still uses the Chinese font.
  var system = {
    font_cjk: '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei"',
    font_latin: '"Segoe UI", Roboto, "Helvetica Neue", Arial'
  };
  var defaults = { font_cjk: "sarasa-ui-sc", font_latin: "ubuntu-mono" };
  var choices = {
    font_cjk: ["system", "noto-sans-sc", "noto-serif-sc", "sarasa-ui-sc", "lxgw-wenkai", "lxgw-wenkai-tc", "ma-shan-zheng"],
    font_latin: ["system", "inter", "ubuntu-mono", "ibm-plex-mono", "dm-sans", "source-serif-4", "jetbrains-mono"]
  };
  // LXGW WenKai lacks some traditional characters; LXGW WenKai TC fills them in.
  var companions = { "lxgw-wenkai": "lxgw-wenkai-tc" };
  var loaded = {};

  function valid(name, value) {
    if (typeof value !== "string") return false;
    return choices[name] ? choices[name].indexOf(value) >= 0 : /^#[a-f0-9]{6}$/i.test(value);
  }

  function luminance(hex) {
    var rgb = hex.slice(1).match(/../g).map(function (pair) {
      var c = parseInt(pair, 16) / 255;
      return c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4);
    });
    return .2126 * rgb[0] + .7152 * rgb[1] + .0722 * rgb[2];
  }

  function loadFont(id) {
    if (!families[id] || loaded[id]) return;
    loaded[id] = true;
    if (companions[id]) loadFont(companions[id]);
    var link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "/assets/fonts/v2/" + id + ".css";
    document.head.appendChild(link);
  }

  function apply() {
    root.toggleAttribute("data-custom-font", Boolean(state.font_cjk || state.font_latin));
    groups.theme.forEach(function (name) {
      var color = state[name];
      root.toggleAttribute("data-" + name, Boolean(color));
      if (color) {
        root.style.setProperty("--" + name, color);
        root.style.setProperty("--" + name + "-text", luminance(color) > .179 ? "#000" : "#fff");
      } else {
        root.style.removeProperty("--" + name);
        root.style.removeProperty("--" + name + "-text");
      }
    });
    groups.fonts.forEach(function (name) {
      var id = state[name] || defaults[name];
      var value = id === "system" ? system[name]
        : families[id] + (companions[id] ? ", " + families[companions[id]] : "");
      root.style.setProperty("--" + name.replace("_", "-"), value);
      loadFont(id);
    });
    Object.keys(forms).forEach(function (group) {
      groups[group].forEach(function (name) {
        var input = forms[group].elements[name];
        input.value = state[name] || (group === "fonts" ? defaults[name] : input.defaultValue);
      });
    });
  }

  function groupOf(name) { return groups.theme.indexOf(name) >= 0 ? "theme" : "fonts"; }

  // Shows the saved settings, except in a group being previewed.
  function showSaved() {
    fields.forEach(function (name) {
      if (previewing[groupOf(name)]) return;
      if (saved[name]) state[name] = saved[name];
      else delete state[name];
    });
    apply();
  }

  function load() {
    saved = {};
    try {
      var data = JSON.parse(localStorage.getItem(key)) || {};
      fields.forEach(function (name) {
        if (valid(name, data[name])) saved[name] = data[name];
      });
    } catch (err) { /* Use the site's defaults. */ }
    showSaved();
  }

  function save() {
    try { localStorage.setItem(key, JSON.stringify(saved)); } catch (err) { /* Applies to this page only. */ }
  }

  window.siteTheme = {
    // With a group ("theme" or "fonts"), only that group's settings; null means the default.
    get: function (group) {
      var out = {};
      (groups[group] || fields).forEach(function (name) { out[name] = state[name] || null; });
      return out;
    },
    // Settings missing from `rules` are left as they are.
    set: function (rules) {
      fields.forEach(function (name) {
        if (!rules || !(name in rules)) return;
        if (valid(name, rules[name])) saved[name] = rules[name];
        else delete saved[name];
      });
      showSaved();
      save();
    },
    // Ends the preview of a group, or of both, and shows the saved settings again.
    endPreview: function (group) {
      if (group) delete previewing[group];
      else previewing = {};
      showSaved();
    },
    defaults: defaults
  };
  load();
  window.addEventListener("storage", function (event) {
    if (event.key === key || event.key === null) load();
  });
  document.addEventListener("DOMContentLoaded", function () {
    [["theme", "theme-settings"], ["fonts", "font-settings"]].forEach(function (pair) {
      var form = document.getElementById(pair[1]);
      if (!form) return;
      forms[pair[0]] = form;
      form.oninput = function (event) {
        if (groups[pair[0]].indexOf(event.target.name) < 0) return;
        previewing[pair[0]] = true;
        state[event.target.name] = event.target.value;
        apply();
      };
      form.onreset = function (event) {
        event.preventDefault();
        previewing[pair[0]] = true;
        groups[pair[0]].forEach(function (name) { delete state[name]; });
        apply();
      };
    });
    apply();
  });
})();
