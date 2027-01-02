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
  var candidateHintsEl = document.querySelector("[data-sudoku-candidate-hints]");
  var statusEl = document.querySelector("[data-sudoku-status]");
  var timerEl = document.querySelector("[data-sudoku-timer]");
  var undoEl = document.querySelector("[data-sudoku-undo]");
  var restoreEl = document.querySelector("[data-sudoku-restore]");
  var markEl = document.querySelector("[data-sudoku-mark]");
  var helpEl = document.querySelector("[data-sudoku-help]");
  var level = "easy", solution = [], given = [], cells = [], highlighted = 0;
  var marks = [], moves = [], mode = "fill";
  var selectedEmpty = null, revealedIndex = null, contextIndex = null;
  var startedAt = 0, finishedAt = 0, timerId = null, winAnimationId = null, finished = false, mistakes = 0;

  // Keep the cell buttons mounted so they retain keyboard focus as the board updates.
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
  function usedAroundCell(index) {
    var rowStart = index - index % 9, col = index % 9;
    var used = new Set(boxCells(index).map(function (cell) { return cells[cell]; }));
    for (var i = 0; i < 9; i++) {
      used.add(cells[rowStart + i]);
      used.add(cells[i * 9 + col]);
    }
    return used;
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
      (active ? "，已高亮 Highlighted" : "") + (candidate ? "，可填入选中格 Candidate for the selected square" : "");
    var classes = "sudoku-pick" + (remaining === 0 ? " is-done" : "") +
      (active ? " is-highlighted" : "") + (candidate ? " is-candidate" : "");
    var pressed = inPalette ? ' aria-pressed="' + active + '"' : "";
    return '<button type="button" class="' + classes +
      '" data-sudoku-pick="' + value + '" aria-label="' + label + '"' + pressed + '>' +
      plushTile(value) + "</button>";
  }
  function closeContext() {
    contextEl.hidden = true;
    contextIndex = null;
  }
  function render() {
    var focused = document.activeElement;
    var contextCell = contextEl.contains(focused) ? boardEl.children[contextIndex] : null;
    var focusedPick = paletteEl.contains(focused) ? focused.dataset.sudokuPick : undefined;
    closeContext();
    undoEl.disabled = moves.length === 0;
    restoreEl.disabled = mistakes === 0;
    markEl.disabled = finished;
    helpEl.disabled = finished;
    markEl.setAttribute("aria-pressed", String(mode === "mark"));
    helpEl.setAttribute("aria-pressed", String(mode === "help"));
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
      var selected = i === selectedEmpty;
      var revealed = i === revealedIndex;
      var candidateKind = revealed ? undefined : candidateKinds.get(i);
      button.className = "sudoku-cell" + (given[i] ? " is-given" : "") +
        (selected ? " is-selected" : "") +
        (revealed ? " is-answer" : "") +
        (!revealed && v && v === highlighted ? " is-highlighted" : "") +
        (candidateKind ? " is-candidate" : "") +
        (candidateKind === "sole" ? " is-sole-candidate" : "") +
        (candidateKind === "line" ? " is-line-candidate" : "") +
        (!revealed && bad.has(i) ? " is-bad" : "") +
        (c % 3 === 2 && c < 8 ? " edge-r" : "") + (r % 3 === 2 && r < 8 ? " edge-b" : "");
      if (given[i] || finished || mode === "help") button.removeAttribute("aria-keyshortcuts");
      else button.setAttribute("aria-keyshortcuts", "Shift+F10");
      var emptyLabel = candidateKind ? "候选空格 Candidate square" : "空格 Empty";
      if (candidateKind === "sole") emptyLabel = "本九宫格唯一候选空格 Only candidate square in this box";
      else if (candidateKind === "line") emptyLabel = "本九宫格同行或同列候选空格 Candidate in this box’s only candidate row or column";
      if (selected) emptyLabel += "，已选中 Selected";
      var cellMarks = marks[i];
      if (cellMarks.size) emptyLabel += "，标记 Marks " + Array.from(cellMarks).sort().join(", ");
      var label = v ? plushLabel(v) : emptyLabel;
      if (revealed) label = "正确答案 Correct answer，" + plushLabel(solution[i]);
      if (button.getAttribute("aria-label") !== label) {
        button.setAttribute("aria-label", label);
        if (revealed) button.innerHTML = plushTile(solution[i]);
        else if (v) button.innerHTML = plushTile(v);
        else button.innerHTML = cellMarks.size ? markTiles(cellMarks) : "";
      }
    });
    var usedAroundSelection = candidateHintsEl.checked && selectedEmpty !== null ? usedAroundCell(selectedEmpty) : null;
    paletteEl.innerHTML = PLUSH.map(function (_, i) {
      var value = i + 1;
      var remaining = Math.max(0, 9 - (counts[value] || 0));
      var candidate = remaining > 0 && usedAroundSelection !== null && !usedAroundSelection.has(value);
      return '<div class="sudoku-palette-item">' + pickButton(value, remaining, candidate) +
        '<span class="sudoku-pick-remaining">' + remaining + '</span></div>';
    }).join("");
    if (contextCell) contextCell.focus({ preventScroll: true });
    else if (focusedPick !== undefined) paletteEl.querySelector('[data-sudoku-pick="' + focusedPick + '"]').focus({ preventScroll: true });
  }
  function toggleHighlight(value) {
    selectedEmpty = null;
    highlighted = highlighted === value ? 0 : value;
    render();
  }
  function openContext(button, x, y, aboveY = y) {
    var index = Number(button.dataset.sudokuCell);
    closeContext();
    contextIndex = index;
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
  function setStatus(zh, en) {
    statusEl.innerHTML = zh + ' <span lang="en">' + en + "</span>";
  }
  function showInstructions() {
    if (mode === "help") {
      setStatus("帮助已开启。点任意格查看答案，再点「帮助」退出。",
        "Help is on. Tap any square to see its answer. Tap Help again to exit.");
      return;
    }
    if (mode === "mark") {
      setStatus("标记已开启。可以先选空格再点底栏娃娃，也可以先高亮娃娃再点空格。再点同一格移除该数字。",
        "Mark is on. Select an empty square and pick a plushie below, or highlight a plushie first and then tap an empty square. Tap the same square again to remove its number.");
      return;
    }
    setStatus("可以先选空格再点底栏娃娃，也可以先高亮娃娃再点空格填入。点已高亮的自填娃娃清除它，再点底栏同种娃娃取消高亮。每行、每列、每个九宫格里，九只娃娃各出现一次。",
      "Select an empty square and pick a plushie below, or highlight a plushie first and then tap an empty square to place it. Tap a highlighted plushie you placed to erase it. Tap the same plushie in the tray to turn off its highlight. Each row, column and box holds all nine plushies once.");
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
    mode = "fill";
    selectedEmpty = null;
    revealedIndex = null;
    highlighted = 0; finished = false; mistakes = 0;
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
    if (mode === "help") {
      revealedIndex = index;
      render();
      var row = Math.floor(index / 9) + 1, col = index % 9 + 1;
      var value = solution[index], answer = PLUSH[value - 1];
      setStatus("第 " + row + " 行第 " + col + " 列的正确答案是 " + answer[1] + "（" + value + "）。",
        "The answer for row " + row + ", column " + col + " is " + answer[2] + " (" + value + ").");
    } else if (!cells[index]) {
      if (highlighted) {
        placePlush(index, highlighted);
      } else {
        selectedEmpty = index;
        render();
      }
    } else if (cells[index] === highlighted) {
      clearCell(index);
    } else {
      toggleHighlight(cells[index]);
    }
  });
  boardEl.addEventListener("contextmenu", function (e) {
    var btn = e.target.closest("[data-sudoku-cell]");
    if (!btn) return;
    if (e.pointerType === "touch" || e.sourceCapabilities?.firesTouchEvents ||
        (!e.pointerType && matchMedia("(any-hover: none)").matches)) {
      e.preventDefault();
      return;
    }
    if (finished || mode === "help" || given[Number(btn.dataset.sudokuCell)]) return;
    e.preventDefault();
    openContext(btn, e.clientX, e.clientY);
  });
  boardEl.addEventListener("keydown", function (e) {
    var btn = e.target.closest("[data-sudoku-cell]");
    if (!btn || e.altKey || e.ctrlKey || e.metaKey) return;
    var index = Number(btn.dataset.sudokuCell);
    var column = index % 9;
    var neighbor;
    if (e.key === "ArrowUp" && index >= 9) neighbor = index - 9;
    else if (e.key === "ArrowDown" && index < 72) neighbor = index + 9;
    else if (e.key === "ArrowLeft" && column > 0) neighbor = index - 1;
    else if (e.key === "ArrowRight" && column < 8) neighbor = index + 1;
    if (neighbor !== undefined) {
      e.preventDefault();
      boardEl.children[neighbor].focus({ preventScroll: true });
      return;
    }
    if (finished || mode === "help" || given[index]) return;
    if (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")) {
      e.preventDefault();
      openContextAtCell(btn);
    } else if (/^[1-9]$/.test(e.key) && !cells[index]) {
      e.preventDefault();
      placePlush(index, Number(e.key));
    } else if (e.key === "Backspace" || e.key === "Delete") {
      e.preventDefault();
      clearCell(index);
    }
  });
  function rememberMove(index) {
    var move = {
      index: index, value: cells[index], marks: new Set(marks[index]), removedMarks: [], mistakes: mistakes
    };
    moves.push(move);
    return move;
  }
  function changeCell(index, value) {
    var move = rememberMove(index);
    if (value && value !== solution[index]) {
      move.isMistake = true;
      mistakes++;
    }
    cells[index] = value;
    marks[index].clear();
    if (!value) return;
    boxCells(index).forEach(function (cell) {
      if (marks[cell].delete(value)) move.removedMarks.push({ index: cell, value: value });
    });
  }
  function rewindMoves(remaining) {
    while (moves.length > remaining) {
      var move = moves.pop();
      cells[move.index] = move.value;
      marks[move.index] = move.marks;
      move.removedMarks.forEach(function (mark) { marks[mark.index].add(mark.value); });
      if (selectedEmpty === move.index && move.value) selectedEmpty = null;
      mistakes = move.mistakes;
    }
    if (finished) {
      startedAt += Date.now() - finishedAt;
      finished = false;
      stopWinAnimation();
      tick();
      timerId = setInterval(tick, 1000);
    }
  }
  function undoMove() {
    var move = moves[moves.length - 1];
    if (!move) return;
    rewindMoves(moves.length - 1);
    var restoreFocus = !moves.length && document.activeElement === undoEl;
    render();
    if (restoreFocus) boardEl.children[move.index].focus({ preventScroll: true });
    setStatus("已撤销上一步。", "Undid the last move.");
  }
  function restoreBeforeMistake() {
    var firstMistake = moves.findIndex(function (move) { return move.isMistake; });
    if (firstMistake === -1) return;
    var index = moves[firstMistake].index;
    rewindMoves(firstMistake);
    mode = "fill";
    highlighted = 0;
    selectedEmpty = index;
    revealedIndex = null;
    render();
    boardEl.children[index].focus();
    var row = Math.floor(index / 9) + 1, col = index % 9 + 1;
    setStatus("已恢复到第一次填错前。可以从第 " + row + " 行第 " + col + " 列继续。",
      "Restored the board to before the first mistake. Continue at row " + row + ", column " + col + ".");
  }
  function placePlush(index, value) {
    if (mode !== "mark" || index === selectedEmpty) {
      selectedEmpty = null;
      highlighted = value;
    }
    if (mode === "mark") {
      rememberMove(index);
      var cellMarks = marks[index];
      if (cellMarks.has(value)) cellMarks.delete(value);
      else cellMarks.add(value);
      render();
      showInstructions();
      return;
    }
    changeCell(index, value);
    var won = checkWin();
    render();
    if (won) return;
    if (value !== solution[index]) {
      setStatus("这只娃娃好像不在这里。点「恢复到出错前」可回到第一次填错之前。",
        "That plushie may not belong there. Tap Restore to return to before the first mistake.");
    } else {
      showInstructions();
    }
  }
  function clearCell(index) {
    if (!cells[index] || given[index]) return;
    changeCell(index, 0);
    render();
    showInstructions();
  }
  paletteEl.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-sudoku-pick]");
    if (!btn || finished) return;
    var value = Number(btn.dataset.sudokuPick);
    if (selectedEmpty !== null) placePlush(selectedEmpty, value);
    else toggleHighlight(value);
  });
  contextPicksEl.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-sudoku-pick]");
    if (!btn || contextIndex === null) return;
    var value = Number(btn.dataset.sudokuPick);
    if (value) placePlush(contextIndex, value);
    else clearCell(contextIndex);
  });
  contextEl.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    e.preventDefault();
    var button = boardEl.children[contextIndex];
    closeContext();
    button?.focus({ preventScroll: true });
  });
  contextEl.addEventListener("focusout", function (e) {
    if (e.relatedTarget && !contextEl.contains(e.relatedTarget)) closeContext();
  });
  document.addEventListener("pointerdown", function (e) {
    if (!contextEl.hidden && !contextEl.contains(e.target)) closeContext();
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
  restoreEl.addEventListener("click", restoreBeforeMistake);
  function toggleMode(nextMode) {
    mode = mode === nextMode ? "fill" : nextMode;
    if (mode === "help") selectedEmpty = null;
    revealedIndex = null;
    render();
    showInstructions();
  }
  markEl.addEventListener("click", function () { toggleMode("mark"); });
  helpEl.addEventListener("click", function () { toggleMode("help"); });
  document.querySelector("[data-sudoku-new]").addEventListener("click", newGame);
  document.querySelector("[data-sudoku-restart]").addEventListener("click", restartGame);
  newGame();
})();
