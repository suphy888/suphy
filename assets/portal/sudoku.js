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
  var paletteEl = document.querySelector("[data-sudoku-palette]");
  var statusEl = document.querySelector("[data-sudoku-status]");
  var timerEl = document.querySelector("[data-sudoku-timer]");
  var level = "easy", solution = [], given = [], cells = [], selected = -1;
  var startedAt = 0, timerId = null, finished = false, mistakes = 0;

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
    cells = puzzle.slice();
  }
  function img(value, cls) {
    var p = PLUSH[value - 1];
    return '<img class="' + cls + '" src="/assets/portal/plush/' + p[0] + '.webp" alt="' + p[1] + ' ' + p[2] + '">';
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
      var br = Math.floor(r / 3) * 3, bc = (r % 3) * 3, box = [];
      for (var i = 0; i < 9; i++) box.push((br + Math.floor(i / 3)) * 9 + bc + i % 3);
      scan(box);
    }
    return bad;
  }
  function render() {
    var bad = conflicts();
    var selVal = selected >= 0 ? cells[selected] : 0;
    boardEl.innerHTML = cells.map(function (v, i) {
      var r = Math.floor(i / 9), c = i % 9;
      var cls = "sudoku-cell" + (given[i] ? " is-given" : "") +
        (i === selected ? " is-selected" : "") +
        (selVal && v === selVal && i !== selected ? " is-same" : "") +
        (bad.has(i) ? " is-bad" : "") +
        (c % 3 === 2 && c < 8 ? " edge-r" : "") + (r % 3 === 2 && r < 8 ? " edge-b" : "");
      return '<button type="button" class="' + cls + '" data-sudoku-cell="' + i + '" aria-label="' +
        (v ? PLUSH[v - 1][1] + " " + PLUSH[v - 1][2] : "空格 Empty") + '">' +
        (v ? img(v, "sudoku-plush") + '<span class="sudoku-num">' + v + "</span>" : "") + "</button>";
    }).join("");
    var remaining = {};
    cells.forEach(function (v) { if (v) remaining[v] = (remaining[v] || 0) + 1; });
    paletteEl.innerHTML = PLUSH.map(function (p, i) {
      var left = 9 - (remaining[i + 1] || 0);
      return '<button type="button" class="sudoku-pick' + (left <= 0 ? " is-done" : "") +
        '" data-sudoku-pick="' + (i + 1) + '" aria-label="' + p[1] + " " + p[2] + '">' +
        img(i + 1, "sudoku-pick-img") + '<span class="sudoku-pick-name">' + p[1] +
        '</span><span class="sudoku-pick-left">×' + left + "</span></button>";
    }).join("") +
      '<button type="button" class="sudoku-pick sudoku-erase" data-sudoku-pick="0" aria-label="擦掉 Erase">' +
      '<span class="sudoku-erase-mark">⌫</span><span class="sudoku-pick-name">擦掉</span></button>';
  }
  function setStatus(zh, en) {
    statusEl.innerHTML = zh + ' <span lang="en">' + en + "</span>";
  }
  function tick() {
    var s = Math.floor((Date.now() - startedAt) / 1000);
    timerEl.textContent = Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  }
  function newGame() {
    makePuzzle(LEVELS[level]);
    selected = -1; finished = false; mistakes = 0;
    startedAt = Date.now(); tick();
    clearInterval(timerId); timerId = setInterval(tick, 1000);
    setStatus("点一个空格，再点下面的娃娃放进去。每行、每列、每个九宫格里，九只娃娃各出现一次。",
      "Tap an empty square, then tap a plushie. Each row, column and box holds all nine plushies once.");
    render();
  }
  function checkWin() {
    if (cells.some(function (v, i) { return v !== solution[i]; })) return false;
    finished = true; clearInterval(timerId);
    setStatus("完成啦！九只娃娃都找到自己的位置了，用时 " + timerEl.textContent + "，放错 " + mistakes + " 次。",
      "Finished! Every plushie is home. Time " + timerEl.textContent + ", mistakes " + mistakes + ".");
    boardEl.classList.add("is-won");
    setTimeout(function () { boardEl.classList.remove("is-won"); }, 2400);
    return true;
  }
  boardEl.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-sudoku-cell]");
    if (!btn || finished) return;
    selected = Number(btn.dataset.sudokuCell);
    render();
  });
  paletteEl.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-sudoku-pick]");
    if (!btn || finished) return;
    if (selected < 0) { setStatus("先点棋盘上的一个空格。", "Tap a square on the board first."); return; }
    if (given[selected]) { setStatus("这一格是题目给的，不能改。", "That square is part of the puzzle."); return; }
    var v = Number(btn.dataset.sudokuPick);
    if (v && v !== solution[selected] && cells[selected] !== v) mistakes++;
    cells[selected] = v;
    render();
    if (!checkWin() && v && v !== solution[selected]) {
      setStatus("这只娃娃好像不在这里，再看看行、列和九宫格。", "That plushie may not belong there — check its row, column and box.");
    }
  });
  document.querySelectorAll("[data-sudoku-level]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      level = btn.dataset.sudokuLevel;
      document.querySelectorAll("[data-sudoku-level]").forEach(function (b) {
        b.setAttribute("aria-pressed", String(b === btn));
      });
      newGame();
    });
  });
  document.querySelector("[data-sudoku-new]").addEventListener("click", newGame);
  document.querySelector("[data-sudoku-hint]").addEventListener("click", function () {
    if (finished) return;
    var empties = cells.map(function (v, i) { return v !== solution[i] ? i : -1; }).filter(function (i) { return i >= 0; });
    if (!empties.length) return;
    var idx = selected >= 0 && cells[selected] !== solution[selected] && !given[selected]
      ? selected : empties[Math.floor(Math.random() * empties.length)];
    cells[idx] = solution[idx]; selected = idx;
    render(); checkWin();
  });
  document.addEventListener("keydown", function (e) {
    if (finished || selected < 0) return;
    if (!document.querySelector("#view-sudoku").classList.contains("on")) return;
    var r = Math.floor(selected / 9), c = selected % 9;
    if (e.key === "ArrowUp" && r > 0) selected -= 9;
    else if (e.key === "ArrowDown" && r < 8) selected += 9;
    else if (e.key === "ArrowLeft" && c > 0) selected -= 1;
    else if (e.key === "ArrowRight" && c < 8) selected += 1;
    else if (/^[1-9]$/.test(e.key) && !given[selected]) {
      var v = Number(e.key);
      if (v !== solution[selected] && cells[selected] !== v) mistakes++;
      cells[selected] = v; render(); checkWin(); return;
    } else if ((e.key === "Backspace" || e.key === "Delete") && !given[selected]) cells[selected] = 0;
    else return;
    e.preventDefault(); render();
  });
  newGame();
})();
