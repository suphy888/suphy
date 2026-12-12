(function () {
  "use strict";

  var catalog = window.HANZI_LIBRARY;
  var baseEntries = new Map(catalog.entries);
  var allEntries = new Map();
  var archived = new Set();
  var stored = new Map();
  var temporary = new Map();
  var PREFIX = "suphy.hanzi-library.v1.";
  var CHANGE = "hanzi-library-change";
  var ROOT = catalog.tree.root;
  var CUSTOM = "custom";
  var PAGE_SIZE = 20;

  catalog.groups.push({ id: CUSTOM, zh: "自定义字", en: "Custom characters" });
  catalog.allEntries = allEntries;
  catalog.searchKey = function (value) {
    return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  };
  catalog.charactersInGroup = function (group, includeArchived) {
    var chars = group.id === CUSTOM
      ? Array.from(allEntries.keys()).filter(function (ch) { return !baseEntries.has(ch); })
      : Array.from(group.chars);
    return includeArchived ? chars : chars.filter(function (ch) { return catalog.entries.has(ch); });
  };

  function isCharacter(value) {
    return typeof value === "string" && /^(?:\p{Unified_Ideograph}|〇)$/u.test(value);
  }

  function validStrokes(value) {
    return Number.isInteger(value) && value >= 1 && value <= 64;
  }

  function validRecord(info) {
    return info && typeof info.py === "string" && info.py.trim() && info.py.length <= 40
      && typeof info.en === "string" && info.en.trim() && info.en.length <= 100
      && typeof info.example === "string" && info.example.length <= 60
      && validStrokes(info.st)
      && (info.trad === "" || (isCharacter(info.trad) && validStrokes(info.tradSt)));
  }

  function readStorage() {
    try {
      var storage = window.localStorage;
      var records = new Map();
      for (var i = 0; i < storage.length; i++) {
        var key = storage.key(i);
        if (!key || !key.startsWith(PREFIX)) continue;
        var ch = key.slice(PREFIX.length);
        if (!isCharacter(ch)) continue;
        try {
          var record = JSON.parse(storage.getItem(key));
          if (record) records.set(ch, record);
        } catch (error) { /* Skip an unreadable record. */ }
      }
      stored = records;
    } catch (error) { /* Preserve the last readable snapshot. */ }
  }

  function rebuild() {
    allEntries.clear();
    archived.clear();
    baseEntries.forEach(function (info, ch) { allEntries.set(ch, info); });
    new Map([...stored, ...temporary]).forEach(function (record, ch) {
      if (validRecord(record.info)) {
        var info = record.info;
        allEntries.set(ch, Object.assign({}, baseEntries.get(ch), {
          py: info.py, en: info.en, st: info.st, example: info.example, trad: info.trad, tradSt: info.tradSt
        }));
      }
      if (ch !== ROOT && record.archived === true && allEntries.has(ch)) archived.add(ch);
    });
    catalog.entries.clear();
    allEntries.forEach(function (info, ch) {
      if (!archived.has(ch)) catalog.entries.set(ch, info);
    });
  }

  function save(ch, record) {
    var saved = true;
    try {
      window.localStorage.setItem(PREFIX + ch, JSON.stringify(record));
      stored.set(ch, record);
      temporary.delete(ch);
    } catch (error) {
      temporary.set(ch, record);
      saved = false;
    }
    rebuild();
    window.dispatchEvent(new Event(CHANGE));
    return saved;
  }

  window.addEventListener("storage", function (event) {
    if (event.key !== null && !event.key.startsWith(PREFIX)) return;
    readStorage();
    rebuild();
    window.dispatchEvent(new Event(CHANGE));
  });
  readStorage();
  rebuild();

  window.initHanziLibraryPage = function (section) {
    if (section.dataset.ready) return;
    section.dataset.ready = "true";
    var search = section.querySelector("[data-library-search]");
    var topic = section.querySelector("[data-library-topic]");
    var filter = section.querySelector("[data-library-state]");
    var tableBody = section.querySelector("tbody");
    var count = section.querySelector("[data-library-count]");
    var status = section.querySelector(".hz-library-status");
    var previous = section.querySelector("[data-library-prev]");
    var next = section.querySelector("[data-library-next]");
    var dialog = section.querySelector("[data-library-dialog]");
    var form = dialog.querySelector("form");
    var fields = form.elements;
    var error = form.querySelector(".hz-library-error");
    var title = form.querySelector("h3");
    var page = 0;
    var editing = null;

    catalog.groups.forEach(function (group) {
      topic.add(new Option(group.zh + " · " + group.en, group.id));
    });

    function action(label, type, ch) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "hz-tree-action";
      button.textContent = label;
      button.dataset.action = type;
      button.dataset.character = ch;
      return button;
    }

    function render() {
      var group = catalog.groups.find(function (item) { return item.id === topic.value; });
      var topicChars = group ? new Set(catalog.charactersInGroup(group, true)) : null;
      var query = catalog.searchKey(search.value);
      var rows = Array.from(allEntries).filter(function (entry) {
        var [ch, info] = entry;
        return archived.has(ch) === (filter.value === "archived")
          && (!topicChars || topicChars.has(ch))
          && catalog.searchKey([ch, info.trad, info.py, info.en, info.example].join(" ")).includes(query);
      });
      var pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
      page = Math.min(page, pages - 1);
      var visible = rows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
      tableBody.replaceChildren();
      visible.forEach(function (entry) {
        var [ch, info] = entry;
        var row = tableBody.insertRow();
        var character = document.createElement("th");
        character.scope = "row";
        character.textContent = info.trad ? ch + "／" + info.trad : ch;
        row.appendChild(character);
        row.insertCell().textContent = info.py;
        row.insertCell().textContent = info.en;
        row.insertCell().textContent = info.trad ? info.st + "／" + info.tradSt : info.st;
        row.insertCell().textContent = info.example || "—";
        var actions = row.insertCell();
        if (archived.has(ch)) {
          actions.appendChild(action("恢复 Restore", "restore", ch));
        } else {
          actions.appendChild(action("编辑 Edit", "edit", ch));
          var remove = action("移除 Remove", "remove", ch);
          remove.disabled = ch === ROOT;
          if (remove.disabled) remove.title = "「" + ROOT + "」是演化树的根节点 · Root of the character tree";
          actions.appendChild(remove);
        }
      });
      if (!visible.length) {
        var empty = tableBody.insertRow().insertCell();
        empty.colSpan = 6;
        empty.textContent = "没有符合条件的字 · No matching characters";
      }
      previous.disabled = page === 0;
      next.disabled = page + 1 === pages;
      count.textContent = rows.length + " 字 · " + pageLabel(page + 1, pages);
    }

    function pageLabel(current, pages) {
      return "第 " + current + " / " + pages + " 页 · Page " + current + " of " + pages;
    }

    function openEditor(ch) {
      editing = ch;
      form.reset();
      fields.character.readOnly = Boolean(ch);
      error.textContent = "";
      title.textContent = ch ? "编辑「" + ch + "」 · Edit character" : "添加字 · Add character";
      if (ch) {
        var info = allEntries.get(ch);
        fields.character.value = ch;
        ["py", "en", "st", "example", "trad", "tradSt"].forEach(function (name) {
          fields[name].value = info[name] || "";
        });
      }
      dialog.showModal();
      if (ch) fields.py.focus();
    }

    function statusMessage(message, saved) {
      status.textContent = message + (saved ? "" : " · 浏览器无法保存，当前访问有效 · Changes are temporary");
    }

    section.querySelector("[data-library-add]").addEventListener("click", function () { openEditor(null); });
    [search, topic, filter].forEach(function (field) {
      field.addEventListener(field === search ? "input" : "change", function () { page = 0; render(); });
    });
    previous.addEventListener("click", function () { page--; render(); });
    next.addEventListener("click", function () { page++; render(); });
    tableBody.addEventListener("click", function (event) {
      var button = event.target.closest("[data-action]");
      if (!button) return;
      var ch = button.dataset.character;
      var type = button.dataset.action;
      if (type === "edit") {
        openEditor(ch);
        return;
      }
      var removing = type === "remove";
      if (removing && (ch === ROOT || !window.confirm("从字库移除「" + ch + "」？该字会从字卡和演化树中隐藏，可在「已移除」中恢复。\nRemove this character from the library? You can restore it later."))) return;
      var record = temporary.get(ch) || stored.get(ch) || {};
      var saved = save(ch, Object.assign({}, record, { archived: removing }));
      statusMessage(removing ? "已移除「" + ch + "」 · Removed" : "已恢复「" + ch + "」 · Restored", saved);
      filter.focus();
    });
    form.addEventListener("submit", function (event) {
      if (event.submitter && event.submitter.value === "cancel") return;
      event.preventDefault();
      var ch = fields.character.value.trim();
      var info = { py: fields.py.value.trim(), en: fields.en.value.trim(), st: Number(fields.st.value),
        example: fields.example.value.trim(), trad: fields.trad.value.trim(), tradSt: Number(fields.tradSt.value) };
      if (!isCharacter(ch) || !validRecord(info) || info.trad === ch) {
        error.textContent = "请输入一个汉字并填写读音、释义和笔画。不同的繁体字形也需要填写笔画数。 · Enter a character and its details, including strokes for a distinct traditional form.";
        return;
      }
      if (!editing && allEntries.has(ch)) {
        error.textContent = "此字已有记录，请编辑或恢复。 · This character already exists. Edit or restore its entry.";
        return;
      }
      if (!editing) {
        topic.value = CUSTOM;
        filter.value = "active";
        search.value = "";
        page = Math.floor(catalog.charactersInGroup({ id: CUSTOM }).length / PAGE_SIZE);
      }
      var saved = save(ch, { info: info, archived: Boolean(editing && archived.has(ch)) });
      dialog.close();
      statusMessage("已保存「" + ch + "」 · Saved", saved);
    });
    window.addEventListener(CHANGE, render);
    render();
  };
})();
