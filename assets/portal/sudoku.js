/* Plush Sudoku: the nine plush companions stand in for digits 1-9.
   Every row, column and 3x3 box must hold each plushie exactly once. */
"use strict";
(function () {
  var PLUSH = [
    ["bear", "小熊", "Bear"], ["rabbit", "兔子", "Rabbit"], ["panda", "熊猫", "Panda"],
    ["fox", "狐狸", "Fox"], ["frog", "青蛙", "Frog"], ["bird", "小鸟", "Bird"],
    ["cat", "小猫", "Cat"], ["koala", "考拉", "Koala"], ["duck", "小鸭", "Duck"]
  ];
  var LEVELS = { easy: 34, normal: 46, hard: 56 }; // cells removed
  var boardEl = document.querySelector("[data-sudoku-board]");
  if (!boardEl) return;
  var viewEl = boardEl.closest(".view");
  var paletteEl = document.querySelector("[data-sudoku-palette]");
  var contextEl = document.querySelector("[data-sudoku-context]");
  var contextPicksEl = document.querySelector("[data-sudoku-context-picks]");
  var eraseEl = contextPicksEl.querySelector(".sudoku-erase");
  var paletteEraseEl = eraseEl.cloneNode(true);
  paletteEraseEl.title = eraseEl.getAttribute("aria-label");
  var candidateHintsEl = document.querySelector("[data-sudoku-candidate-hints]");
  var statusEl = document.querySelector("[data-sudoku-status]");
  var timerEl = document.querySelector("[data-sudoku-timer]");
  var undoEl = document.querySelector("[data-sudoku-undo]");
  var markEl = document.querySelector("[data-sudoku-mark]");
  var level = "easy", solution = [], given = [], cells = [], selected = -1, highlighted = 0;
  var marks = [], moves = [], marking = false;
  var startedAt = 0, finishedAt = 0, timerId = null, winAnimationId = null, finished = false, mistakes = 0;
  var press = null, openedPressId = null;

  // Keep each button mounted so it receives the end of a touch while the menu is open.
  boardEl.innerHTML = Array.from({ length: 81 }, function (_, i) {
    return '<button type="button" data-sudoku-cell="' + i + '"></button>';
  }).join("");

  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function fullGrid() {
    // Pattern grid, then shuffle bands/stacks/rows/cols/digits: always valid.
    var base = [0, 1, 2, 3, 4, 5, 6, 7, 8];
    function permute() {
      var groups = shuffle([0, 1, 2]), out = [];
      groups.forEach(function (g) {
        shuffle([0, 1, 2]).forEach(function (r) { out.push(g * 3 + r); });
      });
      return out;
    }
    var rows = permute(), cols = permute(), digits = shuffle(base.slice());
    var grid = [];
    for (var r = 0; r < 9; r++) for (var c = 0; c < 9; c++) {
      var v = (rows[r] * 3 + Math.floor(rows[r] / 3) + cols[c]) % 9;
      grid.push(digits[v] + 1);
    }
    return grid;
  }
  function countSolutions(grid, cap) {
    var empty = grid.indexOf(0);
    if (empty === -1) return 1;
    var r = Math.floor(empty / 9), c = empty % 9, total = 0;
    for (var v = 1; v <= 9 && total < cap; v++) {
      var ok = true;
      for (var i = 0; i < 9 && ok; i++) {
        if (grid[r * 9 + i] === v || grid[i * 9 + c] === v) ok = false;
        var br = Math.floor(r / 3) * 3 + Math.floor(i / 3), bc = Math.floor(c / 3) * 3 + i % 3;
        if (grid[br * 9 + bc] === v) ok = false;
      }
      if (ok) { grid[empty] = v; total += countSolutions(grid, cap - total); grid[empty] = 0; }
    }
    return total;
  }
  function makePuzzle(removeCount) {
    solution = fullGrid();
    var puzzle = solution.slice();
    var order = shuffle(puzzle.map(function (_, i) { return i; }));
    var removed = 0;
    for (var k = 0; k < order.length && removed < removeCount; k++) {
      var idx = order[k], keep = puzzle[idx];
      puzzle[idx] = 0;
      if (countSolutions(puzzle.slice(), 2) !== 1) puzzle[idx] = keep;
      else removed++;
    }
    given = puzzle.map(function (v) { return v !== 0; });
  }
  function plushTile(value) {
    return '<img class="sudoku-plush" src="/assets/portal/plush/' + PLUSH[value - 1][0] + '.webp" alt="">' +
      '<span class="sudoku-num" aria-hidden="true">' + value + '</span>';
  }
  function markTiles(values) {
    return '<span class="sudoku-marks" aria-hidden="true">' + PLUSH.map(function (_, i) {
      return '<span>' + (values.has(i + 1) ? i + 1 : "") + '</span>';
    }).join("") + '</span>';
  }
  function plushLabel(value) {
    var p = PLUSH[value - 1];
    return p[1] + " " + p[2] + " " + value;
  }
  function boxCells(index) {
    var row = Math.floor(index / 9), col = index % 9;
    var top = row - row % 3, left = col - col % 3;
    return Array.from({ length: 9 }, function (_, i) {
      return (top + Math.floor(i / 3)) * 9 + left + i % 3;
    });
  }
  function conflicts() {
    var bad = new Set();
    function scan(idxs) {
      var seen = {};
      idxs.forEach(function (i) {
        if (!cells[i]) return;
        if (seen[cells[i]] !== undefined) { bad.add(i); bad.add(seen[cells[i]]); }
        else seen[cells[i]] = i;
      });
    }
    for (var r = 0; r < 9; r++) {
      scan([0,1,2,3,4,5,6,7,8].map(function (c) { return r * 9 + c; }));
      scan([0,1,2,3,4,5,6,7,8].map(function (c) { return c * 9 + r; }));
      scan(boxCells(Math.floor(r / 3) * 27 + (r % 3) * 3));
    }
    return bad;
  }
  function pickButton(value, remaining, candidate = false) {
    var inPalette = remaining !== undefined;
    var active = inPalette && value === highlighted;
    var label = plushLabel(value) + (inPalette ? "，剩余 " + remaining + " 格" : "") +
      (active ? "，已高亮 Highlighted" : "") + (candidate ? "，本九宫格未用 Unused in this box" : "");
    var classes = "sudoku-pick" + (remaining === 0 ? " is-done" : "") +
      (active ? " is-highlighted" : "") + (candidate ? " is-candidate" : "");
    return '<button type="button" class="' + classes +
      '" data-sudoku-pick="' + value + '" aria-label="' + label + '">' +
      plushTile(value) + "</button>";
  }
  function focusSelected() {
    boardEl.children[selected]?.focus({ preventScroll: true });
  }
  function cancelPress() {
    if (!press) return;
    clearTimeout(press.timer);
    press = null;
  }
  function closeContext() {
    cancelPress();
    contextEl.hidden = true;
  }
  function render() {
    var focused = document.activeElement;
    var restoreFocus = boardEl.contains(focused) || contextEl.contains(focused);
    var focusedPick = paletteEl.contains(focused) ? focused.dataset.sudokuPick : undefined;
    closeContext();
    undoEl.disabled = moves.length === 0;
    markEl.disabled = finished;
    markEl.setAttribute("aria-pressed", String(marking));
    var bad = conflicts();
    var showCandidates = candidateHintsEl.checked && highlighted > 0;
    var matchingRows = new Set(), matchingCols = new Set();
    var counts = {};
    cells.forEach(function (v, i) {
      if (v) counts[v] = (counts[v] || 0) + 1;
      if (showCandidates && v === highlighted) {
        matchingRows.add(Math.floor(i / 9));
        matchingCols.add(i % 9);
      }
    });
    var candidateKinds = new Map();
    if (showCandidates) {
      for (var box = 0; box < 9; box++) {
        var indices = boxCells(Math.floor(box / 3) * 27 + (box % 3) * 3);
        if (indices.some(function (index) { return cells[index] === highlighted; })) continue;
        var candidates = indices.filter(function (index) {
          return !cells[index] && !matchingRows.has(Math.floor(index / 9)) && !matchingCols.has(index % 9);
        });
        if (!candidates.length) continue;
        var first = candidates[0], last = candidates[candidates.length - 1];
        var kind = "regular";
        if (candidates.length === 1) kind = "sole";
        else if (Math.floor(first / 9) === Math.floor(last / 9) ||
          candidates.every(function (index) { return index % 9 === first % 9; })) {
          kind = "line";
        }
        candidates.forEach(function (index) { candidateKinds.set(index, kind); });
      }
    }
    cells.forEach(function (v, i) {
      var button = boardEl.children[i];
      var r = Math.floor(i / 9), c = i % 9;
      var candidateKind = candidateKinds.get(i);
      button.className = "sudoku-cell" + (given[i] ? " is-given" : "") +
        (i === selected && !given[i] ? " is-selected" : "") +
        (v && v === highlighted ? " is-highlighted" : "") +
        (candidateKind ? " is-candidate" : "") +
        (candidateKind === "sole" ? " is-sole-candidate" : "") +
        (candidateKind === "line" ? " is-line-candidate" : "") +
        (bad.has(i) ? " is-bad" : "") +
        (c % 3 === 2 && c < 8 ? " edge-r" : "") + (r % 3 === 2 && r < 8 ? " edge-b" : "");
      if (given[i]) button.removeAttribute("aria-keyshortcuts");
      else button.setAttribute("aria-keyshortcuts", "Shift+F10");
      var emptyLabel = candidateKind ? "候选空格 Candidate square" : "空格 Empty";
      if (candidateKind === "sole") emptyLabel = "本九宫格唯一候选空格 Only candidate square in this box";
      else if (candidateKind === "line") emptyLabel = "本九宫格同行或同列候选空格 Candidate in this box’s only candidate row or column";
      var cellMarks = marks[i];
      if (cellMarks.size) emptyLabel += "，标记 Marks " + Array.from(cellMarks).sort().join(", ");
      var label = v ? plushLabel(v) : emptyLabel;
      if (button.getAttribute("aria-label") !== label) {
        button.setAttribute("aria-label", label);
        if (v) button.innerHTML = plushTile(v);
        else button.innerHTML = cellMarks.size ? markTiles(cellMarks) : "";
      }
    });
    var usedInSelectedBox = candidateHintsEl.checked && cells[selected] === 0
      ? new Set(boxCells(selected).map(function (index) { return cells[index]; })) : null;
    paletteEl.innerHTML = PLUSH.map(function (_, i) {
      var value = i + 1;
      var remaining = Math.max(0, 9 - (counts[value] || 0));
      var candidate = usedInSelectedBox !== null && !usedInSelectedBox.has(value);
      return '<div class="sudoku-palette-item">' + pickButton(value, remaining, candidate) +
        '<span class="sudoku-pick-remaining">' + remaining + '</span></div>';
    }).join("");
    if (!finished && cells[selected] && !given[selected]) paletteEl.append(paletteEraseEl);
    if (restoreFocus || (focusedPick === "0" && !paletteEraseEl.isConnected)) focusSelected();
    else if (focusedPick !== undefined) paletteEl.querySelector('[data-sudoku-pick="' + focusedPick + '"]').focus({ preventScroll: true });
  }
  function selectCell(index) {
    selected = index;
    if (!marking && cells[index]) highlighted = cells[index];
    render();
  }
  function toggleHighlight(value) {
    highlighted = highlighted === value ? 0 : value;
    render();
  }
  function openContext(button, x, y, aboveY = y) {
    var index = Number(button.dataset.sudokuCell);
    if (finished || given[index]) return;
    selectCell(index);
    if (cells[index]) {
      contextPicksEl.replaceChildren(eraseEl);
    } else {
      var used = new Set(level === "hard" ? [] : boxCells(index).map(function (cell) { return cells[cell]; }));
      contextPicksEl.innerHTML = PLUSH.map(function (_, i) {
        return used.has(i + 1) ? "" : pickButton(i + 1);
      }).join("");
    }
    contextEl.hidden = false;
    var width = contextEl.offsetWidth, height = contextEl.offsetHeight;
    contextEl.style.left = Math.max(8, Math.min(x + 6, document.documentElement.clientWidth - width - 8)) + "px";
    var bottom = Math.min(window.innerHeight, paletteEl.getBoundingClientRect().top) - 8;
    var top = y + 6 + height <= bottom ? y + 6 : aboveY - height - 6;
    contextEl.style.top = Math.max(8, top) + "px";
    contextPicksEl.firstElementChild.focus({ preventScroll: true });
  }
  function openContextAtCell(button) {
    var bounds = button.getBoundingClientRect();
    openContext(button, bounds.left, bounds.bottom, bounds.top);
  }
  function isTouch(event) {
    return event.pointerType === "touch" || (!event.pointerType &&
      (event.sourceCapabilities?.firesTouchEvents || matchMedia("(hover: none)").matches));
  }
  function openPressedCell() {
    if (!press) return;
    openedPressId = press.id;
    openContextAtCell(press.button);
  }
  function setStatus(zh, en) {
    statusEl.innerHTML = zh + ' <span lang="en">' + en + "</span>";
  }
  function showInstructions() {
    if (marking) {
      setStatus("标记已开启。高亮玩偶后，点空格即可标记。也可以先选空格，再点下方或菜单里的玩偶。再次点击下方高亮的玩偶，可移除所选格里的对应标记。",
        "Marking is on. Highlight a plushie, then tap an empty square to add its mark. You can also select an empty square first and choose a plushie below the board or from the square’s menu. Tap the highlighted plushie below the board again to remove its mark from the selected square.");
      return;
    }
    setStatus("高亮玩偶后，点空格可直接填入。也可以先选空格，再点下方的玩偶填入。再次点击下方高亮的玩偶，可清除所选格里自己填入的同款玩偶。触屏上，未高亮时轻点空格，或长按自己填过的格子，都能打开菜单。鼠标可用右键。每行、每列、每个九宫格里，九只娃娃各出现一次。",
      "With a plushie highlighted, tap an empty square to place it. You can also select an empty square first and choose a plushie below the board. Tap the highlighted plushie below the board again to erase it from the selected square if you placed it there. On a touchscreen, tap an empty square with no plushie highlighted or hold a square you filled to open its menu. With a mouse, right-click. Each row, column and box holds all nine plushies once.");
  }
  function tick() {
    var s = Math.floor(((finished ? finishedAt : Date.now()) - startedAt) / 1000);
    timerEl.textContent = Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  }
  function stopWinAnimation() {
    clearTimeout(winAnimationId);
    boardEl.classList.remove("is-won");
  }
  function restartGame() {
    cells = solution.map(function (value, index) { return given[index] ? value : 0; });
    marks = cells.map(function () { return new Set(); });
    marking = false;
    selected = -1; highlighted = 0; finished = false; mistakes = 0;
    moves.length = 0;
    stopWinAnimation();
    startedAt = Date.now(); tick();
    clearInterval(timerId); timerId = setInterval(tick, 1000);
    showInstructions();
    render();
  }
  function newGame() {
    makePuzzle(LEVELS[level]);
    restartGame();
  }
  function checkWin() {
    if (cells.some(function (v, i) { return v !== solution[i]; })) return false;
    finished = true;
    finishedAt = Date.now();
    clearInterval(timerId);
    tick();
    paletteEraseEl.remove();
    markEl.disabled = true;
    setStatus("完成啦！九只娃娃都找到自己的位置了，用时 " + timerEl.textContent + "，放错 " + mistakes + " 次。",
      "Finished! Every plushie is home. Time " + timerEl.textContent + ", mistakes " + mistakes + ".");
    boardEl.classList.add("is-won");
    winAnimationId = setTimeout(stopWinAnimation, 2400);
    return true;
  }
  boardEl.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-sudoku-cell]");
    if (!btn || finished) return;
    var index = Number(btn.dataset.sudokuCell);
    if (cells[index]) {
      selected = index;
      toggleHighlight(cells[index]);
    } else if (highlighted) {
      selected = index;
      if (marking && marks[index].has(highlighted)) render();
      else choosePlush(highlighted);
    } else if (e.detail > 0 && isTouch(e)) {
      openContextAtCell(btn);
    } else {
      selectCell(index);
    }
  });
  boardEl.addEventListener("touchstart", function (e) {
    var btn = e.target.closest("[data-sudoku-cell]");
    if (!btn || finished || e.touches.length !== 1) return;
    var index = Number(btn.dataset.sudokuCell);
    if (given[index] || !cells[index]) return;
    var touch = e.changedTouches[0];
    press = { button: btn, id: touch.identifier, x: touch.clientX, y: touch.clientY, timer: setTimeout(openPressedCell, 450) };
  }, { passive: true });
  boardEl.addEventListener("touchmove", function (e) {
    if (!press) return;
    var touch = Array.from(e.changedTouches).find(function (item) { return item.identifier === press.id; });
    if (touch && Math.hypot(touch.clientX - press.x, touch.clientY - press.y) > 10) cancelPress();
  }, { passive: true });
  function endPress(e) {
    for (var touch of Array.from(e.changedTouches)) {
      if (touch.identifier === press?.id) cancelPress();
      if (touch.identifier !== openedPressId) continue;
      openedPressId = null;
      // Prevent the synthetic click from selecting a cell or moving focus out of the menu.
      if (e.type === "touchend" && e.cancelable) e.preventDefault();
    }
  }
  boardEl.addEventListener("touchend", endPress, { passive: false });
  boardEl.addEventListener("touchcancel", endPress, { passive: true });
  boardEl.addEventListener("contextmenu", function (e) {
    var btn = e.target.closest("[data-sudoku-cell]");
    if (!btn) return;
    if (isTouch(e) || press || openedPressId !== null) {
      e.preventDefault();
      return;
    }
    if (finished || given[Number(btn.dataset.sudokuCell)]) return;
    e.preventDefault();
    openContext(btn, e.clientX, e.clientY);
  });
  boardEl.addEventListener("keydown", function (e) {
    if (e.key !== "ContextMenu" && !(e.shiftKey && e.key === "F10")) return;
    var btn = e.target.closest("[data-sudoku-cell]");
    if (!btn || finished || given[Number(btn.dataset.sudokuCell)]) return;
    e.preventDefault();
    openContextAtCell(btn);
  });
  function rememberMove(index) {
    moves.push({ index: index, value: cells[index], marks: new Set(marks[index]), mistakes: mistakes });
  }
  function changeCell(index, value) {
    rememberMove(index);
    if (value && value !== solution[index]) mistakes++;
    cells[index] = value;
    marks[index].clear();
    selectCell(index);
  }
  function undoMove() {
    var move = moves.pop();
    if (!move) return;
    cells[move.index] = move.value;
    marks[move.index] = move.marks;
    mistakes = move.mistakes;
    if (finished) {
      startedAt += Date.now() - finishedAt;
      finished = false;
      stopWinAnimation();
      tick();
      timerId = setInterval(tick, 1000);
    }
    selectCell(move.index);
    if (undoEl.disabled) focusSelected();
    setStatus("已撤销上一步。", "Undid the last move.");
  }
  function toggleMark(value) {
    if (cells[selected] !== 0) {
      setStatus("请先选中一个空格，再添加标记。", "Select an empty square to add a mark.");
      return;
    }
    highlighted = value;
    rememberMove(selected);
    var cellMarks = marks[selected];
    if (cellMarks.has(value)) cellMarks.delete(value);
    else cellMarks.add(value);
    render();
    showInstructions();
  }
  function choosePlush(value) {
    if (marking) {
      toggleMark(value);
      return;
    }
    if (cells[selected] !== 0) {
      toggleHighlight(value);
      showInstructions();
      return;
    }
    changeCell(selected, value);
    if (checkWin()) return;
    if (value !== solution[selected]) {
      setStatus("这只娃娃好像不在这里，再看看行、列和九宫格。", "That plushie may not belong there — check its row, column and box.");
    } else {
      showInstructions();
    }
  }
  function clearSelected() {
    if (!cells[selected] || given[selected]) return;
    changeCell(selected, 0);
    showInstructions();
  }
  function choosePalettePlush(value) {
    if (value === highlighted) {
      if (marking && marks[selected]?.has(value)) {
        toggleMark(value);
        return;
      }
      if (!marking && cells[selected] === value && !given[selected]) {
        clearSelected();
        return;
      }
    } else if (cells[selected] === 0) {
      choosePlush(value);
      return;
    }
    toggleHighlight(value);
    showInstructions();
  }
  function applyPick(e) {
    var btn = e.target.closest("[data-sudoku-pick]");
    if (!btn || finished) return;
    var value = Number(btn.dataset.sudokuPick);
    if (!value) clearSelected();
    else if (e.currentTarget === paletteEl) choosePalettePlush(value);
    else choosePlush(value);
  }
  paletteEl.addEventListener("click", applyPick);
  contextPicksEl.addEventListener("click", applyPick);
  contextEl.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    e.preventDefault();
    closeContext();
    focusSelected();
  });
  contextEl.addEventListener("focusout", function (e) {
    if (e.relatedTarget && !contextEl.contains(e.relatedTarget)) closeContext();
  });
  function dismissOutsideContext(e) {
    cancelPress();
    if (!contextEl.hidden && !contextEl.contains(e.target)) closeContext();
  }
  document.addEventListener("touchstart", dismissOutsideContext, { capture: true, passive: true });
  document.addEventListener("pointerdown", function (e) {
    if (e.pointerType !== "touch") dismissOutsideContext(e);
  }, true);
  window.addEventListener("resize", closeContext);
  window.addEventListener("scroll", closeContext);
  window.addEventListener("suphy:nav", function () {
    if (!viewEl.classList.contains("on")) closeContext();
  });
  document.querySelectorAll("[data-sudoku-level]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var nextLevel = btn.dataset.sudokuLevel;
      if (nextLevel !== level) candidateHintsEl.checked = nextLevel === "easy";
      level = nextLevel;
      document.querySelectorAll("[data-sudoku-level]").forEach(function (b) {
        b.setAttribute("aria-pressed", String(b === btn));
      });
      newGame();
    });
  });
  candidateHintsEl.checked = candidateHintsEl.defaultChecked;
  candidateHintsEl.addEventListener("change", render);
  undoEl.addEventListener("click", undoMove);
  markEl.addEventListener("click", function () {
    marking = !marking;
    render();
    showInstructions();
  });
  document.querySelector("[data-sudoku-new]").addEventListener("click", newGame);
  document.querySelector("[data-sudoku-restart]").addEventListener("click", restartGame);
  document.querySelector("[data-sudoku-hint]").addEventListener("click", function () {
    if (finished) return;
    var empties = cells.map(function (v, i) { return v === 0 ? i : -1; }).filter(function (i) { return i >= 0; });
    if (!empties.length || (cells[selected] && cells[selected] !== solution[selected])) {
      setStatus("请先清除填错的娃娃，再使用帮助。", "Erase a misplaced plushie before using Help.");
      return;
    }
    var idx = cells[selected] === 0 ? selected : empties[Math.floor(Math.random() * empties.length)];
    changeCell(idx, solution[idx]);
    if (!checkWin()) showInstructions();
  });
  document.addEventListener("keydown", function (e) {
    if (e.defaultPrevented || finished || selected < 0 || !contextEl.hidden || !viewEl.classList.contains("on")) return;
    var r = Math.floor(selected / 9), c = selected % 9;
    if (e.key === "ArrowUp" && r > 0) selected -= 9;
    else if (e.key === "ArrowDown" && r < 8) selected += 9;
    else if (e.key === "ArrowLeft" && c > 0) selected -= 1;
    else if (e.key === "ArrowRight" && c < 8) selected += 1;
    else if (/^[1-9]$/.test(e.key) && !given[selected]) {
      e.preventDefault();
      choosePlush(Number(e.key));
      return;
    } else if ((e.key === "Backspace" || e.key === "Delete") && !given[selected]) {
      e.preventDefault();
      clearSelected();
      return;
    } else return;
    e.preventDefault(); selectCell(selected);
  });
  newGame();
})();
