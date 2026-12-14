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

  // Missing image uses the bundled artwork. An empty string explicitly hides it.
  catalog.picture = function (info) {
    if (info.image !== undefined) return info.image ? [info.image, 1] : null;
    return info.pic ? [catalog.mediaBase + info.pic[0], info.pic[1]] : null;
  };

  function notes(info) {
    return [info.example, info.explain].filter(Boolean).join("\n");
  }

  async function thumbnail(file) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 10485760) {
      throw new Error("请选择 10 MB 以内的 JPG、PNG 或 WebP 图片。");
    }
    var bitmap = await createImageBitmap(file);
    var canvas = document.createElement("canvas");
    var scale = Math.min(1, 384 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return canvas.toDataURL("image/webp", 0.82);
  }

  function isCharacter(value) {
    return typeof value === "string" && /^(?:\p{Unified_Ideograph}|〇)$/u.test(value);
  }

  function validStrokes(value) {
    return Number.isInteger(value) && value >= 1 && value <= 64;
  }

  function validRecord(info) {
    return info && typeof info.py === "string" && info.py.trim() && info.py.length <= 40
      && typeof info.en === "string" && info.en.trim() && info.en.length <= 100
      && typeof info.example === "string" && info.example.length <= 10000
      && (info.image === undefined || info.image === "" ||
        (typeof info.image === "string" && /^data:image\/(webp|png);base64,[a-zA-Z0-9+/]+=*$/.test(info.image)))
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
          image: info.image, editedExample: true,
          explain: info.includesExplanation ? "" : (baseEntries.get(ch) || {}).explain,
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

  // Makes a published record the baseline and drops the local draft it replaces.
  function adopt(ch, info) {
    if (!info) return;
    var isNew = !baseEntries.has(ch);
    baseEntries.set(ch, info);
    if (isNew) {
      var additional = catalog.groups.find(function (group) { return group.id === "additional"; });
      if (additional && !additional.chars.includes(ch)) additional.chars += ch;
    }
    try { window.localStorage.removeItem(PREFIX + ch); } catch (error) { /* Storage unavailable. */ }
    stored.delete(ch);
    temporary.delete(ch);
    rebuild();
    window.dispatchEvent(new Event(CHANGE));
  }

  window.addEventListener("storage", function (event) {
    if (event.key !== null && !event.key.startsWith(PREFIX)) return;
    readStorage();
    rebuild();
    window.dispatchEvent(new Event(CHANGE));
  });
  readStorage();
  rebuild();

  window.initHanziLibraryPage = function (section, publish) {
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

    // lucide-static v1.89.0 (assets/vendor/lucide.LICENSE)
    var actionIcons = {
      edit: '<svg class="lucide lucide-pencil" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"> <path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" /> <path d="m15 5 4 4" /> </svg>',
      remove: '<svg class="lucide lucide-trash-2" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"> <path d="M10 11v6" /> <path d="M14 11v6" /> <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" /> <path d="M3 6h18" /> <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /> </svg>',
      restore: '<svg class="lucide lucide-undo-2" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"> <path d="M9 14 4 9l5-5" /> <path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5 5.5 5.5 0 0 1-5.5 5.5H11" /> </svg>'
    };

    function action(label, type, ch) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "hz-tree-action hz-icobtn";
      button.title = label;
      button.setAttribute("aria-label", label + "「" + ch + "」");
      button.innerHTML = actionIcons[type];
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
          && catalog.searchKey([ch, info.trad, info.py, info.en, notes(info)].join(" ")).includes(query);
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
        var description = document.createElement("div");
        description.className = "hz-notes";
        description.textContent = notes(info) || "—";
        row.insertCell().appendChild(description);
        var cell = row.insertCell();
        var picture = catalog.picture(info);
        if (picture) {
          var img = new Image(52, 52);
          img.alt = ch + "的示意图";
          img.loading = "lazy";
          img.src = picture[0];
          cell.appendChild(img);
        } else cell.textContent = "—";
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

    var preview = form.querySelector("[data-preview]");
    var clearImage = form.querySelector("[data-clear-image]");
    var defaultImage = form.querySelector("[data-default-image]");
    var submit = form.querySelector('[value="save"]');
    var publishing = false;
    dialog.addEventListener("cancel", function (event) {
      if (publishing) event.preventDefault();
    });
    var image;
    var revision = 0;

    function setImage(value) {
      revision++;
      image = value;
      var original = baseEntries.get(editing);
      var pic = catalog.picture({ image: image, pic: original && original.pic });
      preview.hidden = !pic;
      if (pic) preview.src = pic[0];
      else preview.removeAttribute("src");
      clearImage.disabled = !pic;
      defaultImage.disabled = !original || !original.pic || value === undefined;
      fields.illustration.value = "";
      submit.disabled = false;
      error.textContent = "";
    }

    clearImage.onclick = function () { setImage(""); };
    defaultImage.onclick = function () { setImage(undefined); };
    fields.illustration.onchange = async function () {
      var file = this.files[0];
      if (!file) return;
      var request = ++revision;
      submit.disabled = true;
      try {
        var value = await thumbnail(file);
        if (request === revision) setImage(value);
      } catch (err) {
        if (request !== revision) return;
        setImage(image);
        error.textContent = err.name === "Error" ? err.message : "无法读取图片，请重新选择。";
      }
    };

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
      if (ch) fields.example.value = notes(info);
      setImage(ch ? info.image : undefined);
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
    form.addEventListener("submit", async function (event) {
      if (event.submitter && event.submitter.value === "cancel") return;
      event.preventDefault();
      if (submit.disabled) return;
      var ch = fields.character.value.trim();
      var info = { py: fields.py.value.trim(), en: fields.en.value.trim(), st: Number(fields.st.value),
        image: image, includesExplanation: true,
        example: fields.example.value.trim(), trad: fields.trad.value.trim(), tradSt: Number(fields.tradSt.value) };
      if (!isCharacter(ch) || !validRecord(info) || info.trad === ch) {
        error.textContent = "请输入一个汉字并填写读音、释义和笔画。不同的繁体字形也需要填写笔画数。 · Enter a character and its details, including strokes for a distinct traditional form.";
        return;
      }
      if (!editing && allEntries.has(ch)) {
        error.textContent = "此字已有记录，请编辑或恢复。 · This character already exists. Edit or restore its entry.";
        return;
      }
      var published = event.submitter?.value === "publish";
      var record;
      if (published) {
        if (!window.confirm("将「" + ch + "」的内容和所选图片发布给所有用户？发布后立即生效。")) return;
        publishing = true;
        const controls = Array.from(fields).filter(field => !field.disabled);
        controls.forEach(field => { field.disabled = true; });
        error.textContent = "正在发布…";
        try {
          record = await publish(ch, info, baseEntries.get(ch));
          if (!dialog.open) return;
        } catch (failure) {
          error.textContent = failure.message;
          return;
        } finally {
          publishing = false;
          controls.forEach(field => { field.disabled = false; });
        }
      }
      if (!editing) {
        topic.value = CUSTOM;
        filter.value = "active";
        search.value = "";
        page = Math.floor(catalog.charactersInGroup({ id: CUSTOM }).length / PAGE_SIZE);
      }
      if (published) {
        adopt(ch, record);
        dialog.close();
        status.textContent = "已发布「" + ch + "」，全站已生效。 · Published";
        return;
      }
      var saved = save(ch, { info: info, archived: Boolean(editing && archived.has(ch)) });
      dialog.close();
      statusMessage("已保存到本机「" + ch + "」 · Saved", saved);
    });
    window.addEventListener(CHANGE, render);
    render();
  };
})();
