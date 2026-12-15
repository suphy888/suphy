(function () {
  "use strict";

  var CARD_WIDTH = 112;
  var CARD_HEIGHT = 76;
  var TOGGLE_SIZE = 26;
  var EDGE_PADDING = 20;
  var SVG_NS = "http://www.w3.org/2000/svg";
  var ADDITION_KEY = "suphy.hanzi-tree.v1.parent.";
  var EDIT_KEY = "suphy.hanzi-tree.v2.edit.";

  function element(tag, className, label) {
    var el = document.createElement(tag);
    el.className = className;
    if (label !== undefined) el.textContent = label;
    return el;
  }

  function button(className, label) {
    var el = element("button", className, label);
    el.type = "button";
    return el;
  }

  window.createHanziTree = function (section, speak, catalog) {
    var library = catalog.entries;
    var ROOT = catalog.tree.root;
    var baseChildren = catalog.tree.children;
    var graph = section.querySelector(".hz-tree-graph");
    var growsDown = section.dataset.treeDirection === "down";
    var cardDepth = growsDown ? CARD_HEIGHT : CARD_WIDTH;
    var cardBreadth = growsDown ? CARD_WIDTH : CARD_HEIGHT;
    var levelGap = cardDepth + TOGGLE_SIZE + 32;
    var breadthStart = growsDown ? 100 : 60;
    var forward = growsDown ? " V" : " H";
    var sideways = growsDown ? " H" : " V";
    var scrollArea = section.querySelector(".hz-tree-wrap");
    var scrollNote = section.querySelector(".hz-tree-scroll-note");
    var details = section.querySelector(".hz-tree-cap");
    var contextMenu = section.querySelector(".hz-tree-context");
    var contextAdd = section.querySelector("[data-context-add]");
    var contextRemove = section.querySelector("[data-context-remove]");
    var contextPath;
    var contextControl;
    var feedback = section.querySelector(".hz-tree-feedback");
    var picker = section.querySelector(".hz-tree-picker");
    var pickerForm = picker.querySelector("form");
    var search = picker.querySelector('input[type="search"]');
    var parentLabel = picker.querySelector("[data-tree-parent]");
    var choices = picker.querySelector("select");
    var confirmAdd = picker.querySelector('[value="add"]');
    var pickerPath;
    var collapsed = new Set();
    var charactersInTree;
    var childrenByChar;
    var parentByChar;
    var levels;
    var savedParents = new Map();
    var savedEdits = new Map();
    var temporaryEdits = new Map();
    var latestEditTime = 0;
    var cards = new Map();
    var paths = new Map();
    var selected = ROOT;
    var selectionPath = [ROOT];
    var traditional = false;
    var supportsPopover = typeof contextMenu.showPopover === "function";
    if (supportsPopover) contextMenu.hidden = false;
    else contextMenu.removeAttribute("popover");
    graph.style.setProperty("--hz-card-width", CARD_WIDTH + "px");
    graph.style.setProperty("--hz-card-height", CARD_HEIGHT + "px");
    graph.style.setProperty("--hz-toggle-size", TOGGLE_SIZE + "px");

    function refreshTree() {
      try {
        var storage = window.localStorage;
        var parents = new Map();
        catalog.allEntries.forEach(function (info, ch) {
          var parent = storage.getItem(ADDITION_KEY + ch);
          if (parent) parents.set(ch, parent);
        });
        var edits = new Map();
        for (var i = 0; i < storage.length; i++) {
          var key = storage.key(i);
          if (!key || !key.startsWith(EDIT_KEY)) continue;
          try {
            edits.set(key, JSON.parse(storage.getItem(key)));
          } catch (error) { /* Skip an unreadable edit. */ }
        }
        savedParents = parents;
        savedEdits = edits;
      } catch (error) { /* Keep the last readable snapshot if storage is unavailable. */ }

      var additions = new Map();
      savedParents.forEach(function (parent, ch) {
        if (!additions.has(parent)) additions.set(parent, []);
        additions.get(parent).push(ch);
      });
      charactersInTree = new Set([ROOT, ...Object.values(baseChildren).flat()]);
      childrenByChar = new Map();
      parentByChar = new Map();
      // Visit parents first so additions can themselves become parents.
      function attachChildren(parent) {
        var kids = (baseChildren[parent] || []).slice();
        (additions.get(parent) || []).forEach(function (ch) {
          if (charactersInTree.has(ch)) return;
          charactersInTree.add(ch);
          kids.push(ch);
        });
        if (kids.length) childrenByChar.set(parent, kids);
        kids.forEach(function (ch) {
          parentByChar.set(ch, parent);
          attachChildren(ch);
        });
      }
      attachChildren(ROOT);
      var history = new Map([...savedEdits, ...temporaryEdits]);
      Array.from(history.keys()).sort().forEach(function (key) {
        var time = Number(key.slice(EDIT_KEY.length).split(".")[0]);
        if (Number.isSafeInteger(time)) latestEditTime = Math.max(latestEditTime, time);
        applyEdit(history.get(key));
      });
      // Archiving a library entry only affects the displayed tree. Restoring it restores its position.
      charactersInTree.forEach(function (ch) {
        if (!library.has(ch)) applyEdit({ type: "remove", ch: ch });
      });
      levels = new Map();
      function setLevel(ch, level) {
        levels.set(ch, level);
        childrenOf(ch).forEach(function (child) { setLevel(child, level + 1); });
      }
      setLevel(ROOT, 1);
      collapsed.forEach(function (ch) { if (!childrenByChar.has(ch)) collapsed.delete(ch); });
    }

    function applyEdit(edit) {
      if (!edit || !catalog.allEntries.has(edit.ch)) return;
      var ch = edit.ch;
      if (edit.type === "add" && charactersInTree.has(edit.parent) && !charactersInTree.has(ch)) {
        charactersInTree.add(ch);
        parentByChar.set(ch, edit.parent);
        childrenByChar.set(edit.parent, childrenOf(edit.parent).concat(ch));
      } else if (edit.type === "remove" && parentByChar.has(ch)) {
        var parent = parentByChar.get(ch);
        var siblings = childrenOf(parent);
        var children = childrenOf(ch);
        siblings.splice(siblings.indexOf(ch), 1, ...children);
        if (!siblings.length) childrenByChar.delete(parent);
        children.forEach(function (child) { parentByChar.set(child, parent); });
        childrenByChar.delete(ch);
        parentByChar.delete(ch);
        charactersInTree.delete(ch);
      }
    }

    function recordEdit(edit) {
      // Store each operation independently so adds and removals in other tabs are retained.
      latestEditTime = Math.max(Date.now(), latestEditTime + 1);
      var key = EDIT_KEY + String(latestEditTime).padStart(16, "0") + "." + Math.random().toString(36).slice(2);
      try {
        window.localStorage.setItem(key, JSON.stringify(edit));
        savedEdits.set(key, edit);
        return true;
      } catch (error) {
        temporaryEdits.set(key, edit);
        return false;
      }
    }

    function availableCharacters() {
      return Array.from(library.keys()).filter(function (ch) { return !charactersInTree.has(ch); });
    }

    function fillPicker() {
      var available = availableCharacters();
      var query = catalog.searchKey(search.value);
      var matches = available.filter(function (ch) {
        var info = library.get(ch);
        return catalog.searchKey([ch, info.trad, info.py, info.en].join(" ")).includes(query);
      });
      var previous = choices.value;
      var placeholder = element("option", "", !available.length ? "字库里的字都已加入 · All characters are in the tree"
        : !matches.length ? "没有匹配的字 · No matching characters"
        : "请选择 · Choose a character");
      placeholder.value = "";
      placeholder.disabled = true;
      choices.replaceChildren(placeholder);
      matches.forEach(function (ch) {
        var info = library.get(ch);
        var name = (traditional && info.trad) || ch;
        var option = element("option", "", name + " · " + info.py + " · " + info.en);
        option.value = ch;
        choices.appendChild(option);
      });
      choices.value = matches.includes(previous) ? previous : "";
      confirmAdd.disabled = !matches.length;
    }

    function childrenOf(ch) {
      return childrenByChar.get(ch) || [];
    }

    function point(depth, breadth) {
      return growsDown ? breadth + "," + depth : depth + "," + breadth;
    }

    function updateScrollNote() {
      scrollNote.classList.toggle("is-visible", scrollArea.scrollWidth > scrollArea.clientWidth);
    }

    /* Pinyin coloured by initial, medial and final, as on the big cards. */
    function setPinyin(target, py) {
      if (window.hzPinyinHtml) target.innerHTML = window.hzPinyinHtml(py);
      else target.textContent = py;
    }

    function displayed(ch) {
      return (traditional && library.get(ch).trad) || ch;
    }

    function describe(ch, ancestors) {
      var info = library.get(ch);
      var strokeCount = displayed(ch) === ch ? info.st : info.tradSt;
      var word = element("strong", "hz-tree-word", displayed(ch) + " ");
      var wordPinyin = element("span", "hz-tree-word-py");
      setPinyin(wordPinyin, info.py);
      word.appendChild(wordPinyin);
      details.replaceChildren(
        word,
        element("span", "hz-tree-meta", info.en + " · " + strokeCount + " 画 · " + strokeCount + (strokeCount === 1 ? " stroke" : " strokes")),
        element("span", "hz-tree-route", ancestors.map(displayed).join(" → "))
      );
    }

    function updateSelection(node) {
      var ancestors = node.ancestors().reverse().map(function (d) { return d.data; });
      selectionPath = ancestors.slice().reverse();
      var path = new Set(ancestors);
      cards.forEach(function (card, ch) {
        card.classList.toggle("on-path", path.has(ch));
        card.classList.toggle("is-selected", ch === node.data);
        card.firstElementChild.setAttribute("aria-pressed", String(ch === node.data));
      });
      paths.forEach(function (edge, ch) {
        var active = path.has(ch);
        edge.classList.toggle("on-path", active);
        edge.setAttribute("marker-end", active ? "url(#hz-arrow-active)" : "url(#hz-arrow)");
        if (active) edge.parentNode.appendChild(edge);
      });
      describe(node.data, ancestors);
    }

    function renderList() {
      function list(ch, ancestors) {
        var path = ancestors.concat(ch);
        var item = element("li", "hz-tree-list-item");
        var control = button("hz-tree-list-button", displayed(ch) + " " + library.get(ch).py);
        control.dataset.character = ch;
        control.addEventListener("click", function () {
          selected = ch;
          selectionPath = path.slice().reverse();
          describe(ch, path);
          speak(ch, feedback);
        });
        wireContextMenu(control, function () { return path.slice().reverse(); });
        item.appendChild(control);
        var children = childrenOf(ch);
        if (children.length) {
          var nested = element("ul", "hz-tree-list");
          children.forEach(function (child) { nested.appendChild(list(child, path)); });
          item.appendChild(nested);
        }
        if (ch === selected) {
          selectionPath = path.slice().reverse();
          describe(ch, path);
        }
        return item;
      }
      var rootList = element("ul", "hz-tree-list");
      rootList.appendChild(list(ROOT, []));
      graph.replaceChildren(rootList);
      updateScrollNote();
    }

    function render() {
      closeContextMenu();
      if (!window.d3 || !window.d3.tree) {
        selected = selectionPath.find(function (ch) { return charactersInTree.has(ch); }) || ROOT;
        renderList();
        return;
      }

      var focus = document.activeElement;
      var focusChar = graph.contains(focus) ? focus.dataset.character : undefined;
      var focusLevel = graph.contains(focus) ? focus.dataset.treeLevel : undefined;
      var wasToggle = focus.classList.contains("hz-hub");
      var root = d3.hierarchy(ROOT, function (ch) {
        return collapsed.has(ch) ? null : childrenOf(ch);
      });
      // D3 gives us breadth on x and depth on y, independent of screen orientation.
      d3.tree().nodeSize([cardBreadth + 14, levelGap]).separation(function (a, b) {
        return a.parent === b.parent ? 1 : 1.25;
      })(root);

      var nodes = [];
      root.eachBefore(function (node) { nodes.push(node); });
      var minBreadth = Math.min.apply(null, nodes.map(function (node) { return node.x; }));
      var maxBreadth = Math.max.apply(null, nodes.map(function (node) { return node.x; }));
      var maxLevel = Math.max(...levels.values());
      var depthSize = EDGE_PADDING * 2 + (maxLevel - 1) * levelGap + cardDepth + TOGGLE_SIZE;
      var breadthSize = breadthStart + maxBreadth - minBreadth + cardBreadth + EDGE_PADDING;
      var width = growsDown ? breadthSize : depthSize;
      var height = growsDown ? depthSize : breadthSize;
      graph.style.width = width + "px";
      graph.style.height = height + "px";

      var connections = document.createElementNS(SVG_NS, "svg");
      connections.setAttribute("class", "hz-tree-links");
      connections.setAttribute("viewBox", "0 0 " + width + " " + height);
      connections.setAttribute("aria-hidden", "true");
      connections.innerHTML =
        '<defs><marker id="hz-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L8 4L0 8Z"/></marker>' +
        '<marker id="hz-arrow-active" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L8 4L0 8Z"/></marker></defs>';
      paths.clear();
      root.links().forEach(function (link) {
        var start = EDGE_PADDING + link.source.y + cardDepth + TOGGLE_SIZE;
        var end = EDGE_PADDING + link.target.y - 4;
        var middle = (start + end) / 2;
        var from = breadthStart + link.source.x - minBreadth + cardBreadth / 2;
        var to = breadthStart + link.target.x - minBreadth + cardBreadth / 2;
        var path = "M" + point(start, from);
        if (from !== to) {
          var radius = Math.min(7, (end - start) / 2, Math.abs(to - from) / 2);
          var offset = Math.sign(to - from) * radius;
          path += forward + (middle - radius)
            + " Q" + point(middle, from) + " " + point(middle, from + offset)
            + sideways + (to - offset)
            + " Q" + point(middle, to) + " " + point(middle + radius, to);
        }
        var edge = document.createElementNS(SVG_NS, "path");
        edge.setAttribute("class", "hz-edge");
        edge.setAttribute("d", path + forward + end);
        paths.set(link.target.data, edge);
        connections.appendChild(edge);
      });

      var content = document.createDocumentFragment();
      content.appendChild(connections);
      for (var depth = 0; depth < maxLevel; depth++) {
        var level = element("div", "hz-level");
        var levelStart = EDGE_PADDING + depth * levelGap;
        if (growsDown) level.style.top = (levelStart + CARD_HEIGHT / 2) + "px";
        else level.style.left = levelStart + "px";
        var label = element("span", "hz-level-label");
        label.append(
          element("span", "", "第 " + (depth + 1) + " 层"),
          element("span", "en", "Level " + (depth + 1))
        );
        var expand = button("hz-level-expand", "+");
        expand.dataset.treeLevel = String(depth + 1);
        var actionLabel = "展开到第 " + (depth + 1) + " 层 · Expand through level " + (depth + 1);
        expand.setAttribute("aria-label", actionLabel);
        expand.title = actionLabel;
        level.append(label, expand);
        content.appendChild(level);
      }

      cards.clear();
      nodes.forEach(function (node) {
        var ch = node.data;
        var info = library.get(ch);
        var card = element("div", "hz-node");
        var control = button("hz-tree-character");
        var big = displayed(ch);
        card.dataset.ch = ch;
        var depthPosition = EDGE_PADDING + node.y;
        var breadthPosition = breadthStart + node.x - minBreadth;
        card.style.left = (growsDown ? breadthPosition : depthPosition) + "px";
        card.style.top = (growsDown ? depthPosition : breadthPosition) + "px";
        control.dataset.character = ch;
        control.setAttribute("aria-label", big + " " + info.py + " · " + info.en + " · 第 " + (node.depth + 1) + " 层 · 听发音 Listen");
        var meaning = element("span", "hz-node-en", info.en);
        meaning.lang = "en";
        var pinyin = element("span", "hz-node-py");
        setPinyin(pinyin, info.py);
        var glyph = element("span", "hz-node-ch", big);
        control.append(pinyin, glyph, meaning);
        if (window.hzDrawGlyph) window.hzDrawGlyph(glyph, big, 38);
        if (info.trad) {
          control.appendChild(element("span", "hz-node-trad", big === ch ? info.trad : ch));
        }
        control.addEventListener("click", function () {
          selected = ch;
          updateSelection(node);
          speak(ch, feedback);
        });
        wireContextMenu(control, function () {
          return node.ancestors().map(function (ancestor) { return ancestor.data; });
        });
        card.appendChild(control);

        if (childrenOf(ch).length) {
          var folded = collapsed.has(ch);
          var toggle = button("hz-hub");
          toggle.appendChild(element("span", "hz-hub-symbol", folded ? "+" : "−"));
          toggle.dataset.character = ch;
          toggle.dataset.hub = ch;
          toggle.setAttribute("aria-expanded", String(!folded));
          toggle.setAttribute("aria-label", (folded ? "展开 " : "收起 ") + big + " 的分支 · " + (folded ? "Expand" : "Collapse") + " the " + big + " branch");
          toggle.addEventListener("click", function () {
            if (collapsed.has(ch)) collapsed.delete(ch);
            else collapsed.add(ch);
            render();
          });
          card.appendChild(toggle);
        }
        cards.set(ch, card);
        content.appendChild(card);
      });

      var current = selectionPath.find(function (ch) { return cards.has(ch); });
      selected = current;
      graph.replaceChildren(content);
      updateSelection(nodes.find(function (node) { return node.data === current; }));
      updateScrollNote();
      if (focusLevel) graph.querySelector('[data-tree-level="' + focusLevel + '"]').focus({ preventScroll: true });

      if (focusChar && cards.has(focusChar)) {
        var next = cards.get(focusChar).querySelector(wasToggle ? ".hz-hub" : ".hz-tree-character");
        if (next) {
          next.focus({ preventScroll: true });
          var bounds = scrollArea.getBoundingClientRect();
          var target = next.getBoundingClientRect();
          if (target.left < bounds.left) scrollArea.scrollLeft += target.left - bounds.left - 8;
          if (target.right > bounds.right) scrollArea.scrollLeft += target.right - bounds.right + 8;
        }
      }
    }

    graph.addEventListener("click", function (event) {
      var expand = event.target.closest("[data-tree-level]");
      if (!expand) return;
      var targetLevel = Number(expand.dataset.treeLevel);
      collapsed = new Set(Array.from(childrenByChar.keys()).filter(function (ch) {
        return levels.get(ch) >= targetLevel;
      }));
      render();
    });
    function openPicker(path) {
      pickerPath = path;
      parentLabel.textContent = displayed(pickerPath[0]);
      search.value = "";
      choices.value = "";
      fillPicker();
      picker.showModal();
    }

    function removeCharacter(ch) {
      if (!parentByChar.has(ch)) return;
      var name = displayed(ch);
      var prompt = "从树中删除「" + name + "」？";
      var explanation = "Remove " + name + " from the tree?";
      if (childrenOf(ch).length) {
        prompt += " 它的子字会移到上一级。";
        explanation += " Its children will move up one level.";
      }
      if (!window.confirm(prompt + "\n" + explanation)) return;
      refreshTree();
      if (!parentByChar.has(ch)) { render(); return; }
      var saved = recordEdit({ type: "remove", ch: ch });
      refreshTree();
      render();
      feedback.textContent = saved
        ? "已从树中删除「" + name + "」。 · Removed from this tree."
        : "已暂时删除「" + name + "」，刷新后会恢复。 · Removed for this visit.";
      var next = graph.querySelector('[data-character="' + CSS.escape(selected) + '"]');
      if (next) next.focus();
    }

    function closeContextMenu() {
      if (supportsPopover && contextMenu.matches(":popover-open")) contextMenu.hidePopover();
      if (!supportsPopover) contextMenu.hidden = true;
    }

    function wireContextMenu(control, getPath) {
      control.setAttribute("aria-keyshortcuts", "Shift+F10");
      var pressTimer;
      var touchOrigin;
      var suppressClickUntil = 0;
      function showContextMenu(event, x, y) {
        var path = getPath();
        var canRemove = path[0] !== ROOT;
        var canAdd = availableCharacters().length > 0;
        if (!canRemove && !canAdd) return;
        event.preventDefault();
        closeContextMenu();
        contextPath = path;
        contextControl = control;
        contextAdd.disabled = !canAdd;
        contextRemove.disabled = !canRemove;
        control.focus({ preventScroll: true });
        contextMenu.style.left = "0px";
        contextMenu.style.top = "0px";
        if (supportsPopover) contextMenu.showPopover();
        else contextMenu.hidden = false;
        var box = contextMenu.getBoundingClientRect();
        contextMenu.style.left = Math.max(8, Math.min(x, window.innerWidth - box.width - 8)) + "px";
        contextMenu.style.top = Math.max(8, Math.min(y, window.innerHeight - box.height - 8)) + "px";
        (canAdd ? contextAdd : contextRemove).focus({ preventScroll: true });
      }
      function cancelPress() {
        clearTimeout(pressTimer);
        touchOrigin = null;
      }
      control.addEventListener("contextmenu", function (event) {
        if (touchOrigin) suppressClickUntil = Infinity;
        cancelPress();
        showContextMenu(event, event.clientX, event.clientY);
      });
      control.addEventListener("keydown", function (event) {
        if (event.key !== "ContextMenu" && !(event.key === "F10" && event.shiftKey)) return;
        var bounds = control.getBoundingClientRect();
        showContextMenu(event, bounds.left, bounds.bottom);
      });
      control.addEventListener("pointerdown", function (event) {
        if (event.pointerType !== "touch" || !event.isPrimary) return;
        touchOrigin = [event.clientX, event.clientY];
        pressTimer = setTimeout(function () {
          if (!control.isConnected) return;
          suppressClickUntil = Infinity;
          showContextMenu(event, event.clientX, event.clientY);
        }, 550);
      });
      control.addEventListener("pointermove", function (event) {
        if (touchOrigin && Math.hypot(event.clientX - touchOrigin[0], event.clientY - touchOrigin[1]) > 10) cancelPress();
      });
      function finishPress() {
        if (suppressClickUntil === Infinity) suppressClickUntil = performance.now() + 250;
        cancelPress();
      }
      control.addEventListener("pointerup", finishPress);
      control.addEventListener("pointercancel", finishPress);
      control.addEventListener("click", function (event) {
        if (performance.now() < suppressClickUntil) {
          event.preventDefault();
          event.stopImmediatePropagation();
        }
      }, true);
    }

    document.addEventListener("pointerdown", function (event) {
      if (!contextMenu.contains(event.target)) closeContextMenu();
    });
    contextMenu.addEventListener("keydown", function (event) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      closeContextMenu();
      if (contextControl && contextControl.isConnected) contextControl.focus({ preventScroll: true });
    });
    contextMenu.addEventListener("focusout", function (event) {
      if (event.relatedTarget && !contextMenu.contains(event.relatedTarget)) closeContextMenu();
    });
    contextAdd.addEventListener("click", function () {
      closeContextMenu();
      openPicker(contextPath);
    });
    contextRemove.addEventListener("click", function () {
      closeContextMenu();
      removeCharacter(contextPath[0]);
    });
    search.addEventListener("input", fillPicker);
    search.addEventListener("keydown", function (event) {
      if (event.key === "Enter" && !event.isComposing) event.preventDefault();
    });
    pickerForm.addEventListener("submit", function (event) {
      if (event.submitter && event.submitter.value === "cancel") return;
      event.preventDefault();
      var ch = choices.value;
      var parent = pickerPath[0];
      refreshTree();
      if (!charactersInTree.has(parent) || !library.has(ch) || charactersInTree.has(ch)) {
        picker.close();
        render();
        feedback.textContent = "树图已更新，请重新选择。 · The tree has changed. Please choose again.";
        return;
      }
      var saved = recordEdit({ type: "add", ch: ch, parent: parent });
      refreshTree();
      if (!charactersInTree.has(ch)) {
        picker.close();
        render();
        feedback.textContent = "父节点已移除，请选择其他节点。 · The parent was removed. Choose another node.";
        return;
      }
      collapsed.delete(parent);
      selectionPath = [ch].concat(pickerPath);
      picker.close();
      render();
      feedback.textContent = saved
        ? "已添加 " + ch + "，并保存到此浏览器。 · Added and saved in this browser."
        : "已添加 " + ch + "，浏览器存储不可用，刷新后会丢失。 · Added for this visit. Browser storage is unavailable.";
      var newControl = graph.querySelector('[data-character="' + CSS.escape(ch) + '"]');
      if (newControl) {
        newControl.focus({ preventScroll: true });
        newControl.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
    });
    window.addEventListener("storage", function (event) {
      if (event.key !== null && !event.key.startsWith(ADDITION_KEY) && !event.key.startsWith(EDIT_KEY)) return;
      refreshTree();
      render();
      if (picker.open) fillPicker();
    });
    window.addEventListener("hanzi-library-change", function () {
      refreshTree();
      render();
      if (picker.open) fillPicker();
    });
    refreshTree();
    render();
    if (window.ResizeObserver) new ResizeObserver(updateScrollNote).observe(scrollArea);
    return {
      setTraditional: function (value) {
        traditional = value;
        render();
      }
    };
  };
})();
