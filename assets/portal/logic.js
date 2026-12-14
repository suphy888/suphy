/* Logic: fill the loops. Loaded by index.html in order; sections share globals. */
"use strict";

/* ================= Logic — Fill the Loops =================
   Six circles in 2 rows × 3 columns. The pink loop runs through
   the left pair plus the middle pair; the blue loop through the
   right pair plus the middle pair. Puzzles are generated at
   random (see lgGenPuzzle), so there is no fixed list. Difficulty
   is set by how many numbers are given: easy gives both middle
   numbers (TM, BM), medium gives only TM, hard gives none — all
   six circles start empty. Place each tile once so both loops
   sum to S. Judging is by the two loop sums only — any placement
   that makes both sums S is correct.                          */
function lgShuffle(arr) {
  for (var i = arr.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
  }
  return arr;
}

/* Build one random puzzle for a level. Pick K (5–12), then two
   disjoint pairs that each add up to K — those four numbers go
   on the two sides, one pair per side. Pick two more numbers,
   different from those four and from each other, for the middle
   (TM, BM); the target is S = K + TM + BM, re-rolled if S > 25.
   All six numbers are 1–9 and different, so a solution always
   exists. The level only decides how much of the middle is
   given: easy shows TM and BM, medium shows TM only, hard
   shows neither.                                             */
function lgGenPuzzle(level) {
  for (var attempt = 0; attempt < 300; attempt++) {
    var K = 5 + Math.floor(Math.random() * 8);
    var pairs = [];
    for (var a = 1; a < K; a++) {
      var b = K - a;
      if (b > a && b <= 9) pairs.push([a, b]);
    }
    lgShuffle(pairs);
    var side = null;
    for (var i = 0; i < pairs.length && !side; i++) {
      for (var j = i + 1; j < pairs.length; j++) {
        var p1 = pairs[i], p2 = pairs[j];
        if (p1[0] !== p2[0] && p1[0] !== p2[1] && p1[1] !== p2[0] && p1[1] !== p2[1]) {
          side = [p1[0], p1[1], p2[0], p2[1]];
          break;
        }
      }
    }
    if (!side) continue;
    var rest = [];
    for (var n = 1; n <= 9; n++) if (side.indexOf(n) === -1) rest.push(n);
    lgShuffle(rest);
    var tm = rest[0], bm = rest[1];
    var s = K + tm + bm;
    if (s > 25) continue;
    var tiles = side.slice();
    if (level !== "easy") tiles.push(bm);
    if (level === "hard") tiles.push(tm);
    lgShuffle(tiles);
    return {
      tm: level === "hard" ? null : tm,
      bm: level === "easy" ? bm : null,
      s: s,
      tiles: tiles,
      sig: tm + "," + bm + "," + side.slice().sort(function (x, y) { return x - y; }).join(",")
    };
  }
  /* fallback (never expected): one hand-checked combination —
     pairs (1,8) and (2,7) make K = 9, middle 4 and 3, S = 16 */
  return {
    tm: level === "hard" ? null : 4,
    bm: level === "easy" ? 3 : null,
    s: 16,
    tiles: level === "easy" ? [1, 8, 2, 7] : level === "medium" ? [1, 8, 2, 7, 3] : [1, 8, 2, 7, 4, 3],
    sig: "fallback"
  };
}
var LOGIC_LEVEL_NOTES = {
  easy: '简单：中间的两个数都告诉你了。已知数越少，题目越难哦！<span class="en">Easy: both middle numbers are given. The fewer numbers you are given, the harder the puzzle!</span>',
  medium: '中等：只告诉你中间上面一个数，中间下面也要自己填。已知数越少，题目越难哦！<span class="en">Medium: only the top middle number is given — you fill the bottom middle one too. The fewer numbers you are given, the harder the puzzle!</span>',
  hard: '困难：一个数也不告诉你，6 个圈全靠自己填！已知数越少，题目越难哦！<span class="en">Hard: no numbers are given at all — you fill all 6 circles yourself! The fewer numbers you are given, the harder the puzzle!</span>'
};
/* slot positions in the 360×240 board: [key, cx, cy] */
var LG_SLOTS = [
  ["tl", 62, 62], ["tm", 180, 62], ["tr", 298, 62],
  ["bl", 62, 178], ["bm", 180, 178], ["br", 298, 178]
];
var LG_KEYS = ["tl", "tm", "tr", "bl", "bm", "br"];
var lgLevel = "easy";
var lgCur = null;       /* current randomly generated puzzle */
var lgCount = 0;        /* how many puzzles this visit */
var lgPlaced = { tl: null, tm: null, tr: null, bl: null, bm: null, br: null };
var lgSel = null;       /* currently picked-up tile value */
var lgBuilt = false;

function lgPuzzle() { return lgCur; }
function lgGiven(key) {
  var p = lgPuzzle();
  if (key === "tm") return p.tm;
  if (key === "bm") return p.bm;
  return null;
}
function lgVal(key) {
  var g = lgGiven(key);
  return g !== null ? g : lgPlaced[key];
}
function lgUsed(v) {
  for (var i = 0; i < LG_KEYS.length; i++) if (lgPlaced[LG_KEYS[i]] === v) return true;
  return false;
}
function lgSums() {
  var pink = (lgVal("tl") || 0) + (lgVal("tm") || 0) + (lgVal("bl") || 0) + (lgVal("bm") || 0);
  var blue = (lgVal("tm") || 0) + (lgVal("tr") || 0) + (lgVal("bm") || 0) + (lgVal("br") || 0);
  return { pink: pink, blue: blue };
}
function lgAllPlaced() {
  for (var i = 0; i < LG_KEYS.length; i++) {
    var k = LG_KEYS[i];
    if (lgGiven(k) === null && lgPlaced[k] === null) return false;
  }
  return true;
}

function lgRender() {
  var p = lgPuzzle();
  document.getElementById("lg-qno").textContent = lgCount;
  document.getElementById("lg-target").textContent = p.s;
  /* board */
  var svg = '<svg viewBox="0 0 360 240" aria-hidden="true">' +
    '<ellipse class="lg-loop-pink" cx="121" cy="120" rx="102" ry="94"/>' +
    '<ellipse class="lg-loop-blue" cx="239" cy="120" rx="102" ry="94"/>';
  LG_SLOTS.forEach(function (sl) {
    var key = sl[0], cx = sl[1], cy = sl[2];
    var given = lgGiven(key) !== null;
    var val = lgVal(key);
    var cls = "lg-slot" + (given ? " given" : "") + (!given && val !== null ? " filled" : "") +
              (!given && val === null && lgSel !== null ? " armed" : "");
    var label = given ? "已给出的数字 " + val
              : val !== null ? "已填 " + val + "，点一下取回"
              : "空圈" + (lgSel !== null ? "，点一下放入 " + lgSel : "");
    svg += '<g class="' + cls + '" data-slot="' + key + '" role="button" tabindex="' + (given ? "-1" : "0") + '" aria-label="' + label + '">' +
      '<circle class="lg-circ" cx="' + cx + '" cy="' + cy + '" r="37"/>' +
      (val !== null ? '<text class="lg-num" x="' + cx + '" y="' + (cy + 1) + '">' + val + "</text>" : "") +
      "</g>";
  });
  svg += "</svg>";
  var board = document.getElementById("lg-board");
  board.innerHTML = svg;
  board.querySelectorAll(".lg-slot").forEach(function (g) {
    var key = g.getAttribute("data-slot");
    if (lgGiven(key) !== null) return;
    g.addEventListener("click", function () { lgTapSlot(key); });
    g.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); lgTapSlot(key); }
    });
  });
  /* tiles */
  var tiles = document.getElementById("lg-tiles");
  tiles.innerHTML = "";
  p.tiles.forEach(function (v) {
    var b = document.createElement("button");
    b.className = "lg-tile" + (lgSel === v ? " sel" : "");
    b.textContent = v;
    b.disabled = lgUsed(v);
    b.setAttribute("aria-label", "数字牌 " + v + (lgUsed(v) ? "，已用" : ""));
    b.setAttribute("aria-pressed", lgSel === v ? "true" : "false");
    b.addEventListener("click", function () {
      lgSel = lgSel === v ? null : v;
      document.getElementById("lg-fb").innerHTML = "";
      lgRender();
    });
    tiles.appendChild(b);
  });
  /* live sums */
  var sums = lgSums();
  document.getElementById("lg-pink-now").textContent = sums.pink;
  document.getElementById("lg-blue-now").textContent = sums.blue;
  document.getElementById("lg-pink-goal").textContent = p.s;
  document.getElementById("lg-blue-goal").textContent = p.s;
  var pinkOk = sums.pink === p.s, blueOk = sums.blue === p.s;
  document.getElementById("lg-sum-pink").classList.toggle("ok", pinkOk);
  document.getElementById("lg-sum-blue").classList.toggle("ok", blueOk);
  document.getElementById("lg-pink-st").innerHTML = pinkOk ? LUCIDE.check + " 刚刚好" : "";
  document.getElementById("lg-blue-st").innerHTML = blueOk ? LUCIDE.check + " 刚刚好" : "";
}

function lgTapSlot(key) {
  var fb = document.getElementById("lg-fb");
  if (lgPlaced[key] !== null) {
    lgPlaced[key] = null;
    fb.innerHTML = "";
    lgRender();
    return;
  }
  if (lgSel === null) {
    fb.innerHTML = '<span class="no">先点一个数字牌，再点空圈。</span><span class="en">Tap a number tile first, then tap an empty circle.</span>';
    return;
  }
  lgPlaced[key] = lgSel;
  lgSel = null;
  fb.innerHTML = "";
  lgRender();
}

function lgNewPuzzle() {
  var p = lgGenPuzzle(lgLevel);
  var guard = 0;
  /* never serve the same combination twice in a row */
  while (lgCur && p.sig === lgCur.sig && guard < 20) { p = lgGenPuzzle(lgLevel); guard++; }
  lgCur = p;
  lgCount++;
  lgPlaced = { tl: null, tm: null, tr: null, bl: null, bm: null, br: null };
  lgSel = null;
  document.getElementById("lg-hint").hidden = true;
  document.getElementById("lg-fb").innerHTML = "";
  lgRender();
}

function lgSetLevel(level) {
  lgLevel = level;
  document.querySelectorAll("#lg-levels button").forEach(function (b) {
    b.classList.toggle("active", b.getAttribute("data-level") === level);
  });
  document.getElementById("lg-level-note").innerHTML = LOGIC_LEVEL_NOTES[level];
  lgNewPuzzle();
}

function lgHintHTML() {
  var p = lgPuzzle();
  if (lgLevel === "easy") {
    var need = p.s - p.tm - p.bm;
    return "先算一算：中间两个数是 " + p.tm + " 和 " + p.bm + "，加起来是 " + (p.tm + p.bm) +
      "。每个环要凑到 " + p.s + "，所以每一边上下两个空圈加起来要等于 <b>" + need + "</b>。" +
      "再看看 4 个数字里，哪两个加起来是 " + need + "，哪两个也是 " + need + "。" +
      '<span class="en">The middle numbers ' + p.tm + " and " + p.bm + " add up to " + (p.tm + p.bm) +
      ". Each loop needs " + p.s + ", so the two empty circles on each side must add up to <b>" + need +
      "</b>. Which two tiles make " + need + ", and which other two make " + need + " too?</span>";
  }
  if (lgLevel === "medium") {
    return "中间上面是 " + p.tm + "，中间下面还没填。先想一想中间下面填哪个数最好：" +
      "填好它以后，剩下的 4 个数要正好能配成两对，每一对加起来一样多，一对放左边，一对放右边。" +
      "把数字牌一个一个试一试，哪个数放进中间下面，剩下的 4 个正好能配成两对？" +
      '<span class="en">The top middle number is ' + p.tm + ', but the bottom middle circle is still empty. ' +
      "First choose which number goes in the bottom middle: once it is in, the 4 numbers left must split into two pairs " +
      "with the same sum — one pair for the left, one pair for the right. Try each tile and see which one lets the other 4 pair up evenly.</span>";
  }
  var total = p.tiles.reduce(function (a, b) { return a + b; }, 0);
  var mid = 2 * p.s - total;
  var side = p.s - mid;
  return "6 个圈全是空的，先定中间两个数！中间的两个数会被粉环和蓝环都数到，所以它们加起来要等于 <b>" + mid + "</b>：" +
    "两个环一共要 " + p.s + " + " + p.s + " = " + (2 * p.s) + "，可是 6 个数全加起来只有 " + total +
    "，多出来的 " + (2 * p.s) + " − " + total + " = " + mid + "，就是中间两个数被多数的那一次。" +
    "先找两个加起来是 " + mid + " 的数放进中间，剩下的 4 个数再配成两对，每对加起来是 " + side + "，一对放左边，一对放右边。" +
    '<span class="en">All 6 circles are empty, so start with the two middle circles! They are counted in both loops, ' +
    "so together they must make <b>" + mid + "</b>: the two loops need " + p.s + " + " + p.s + " = " + (2 * p.s) +
    " altogether, but all 6 numbers only add up to " + total + ". The extra " + (2 * p.s) + " − " + total + " = " + mid +
    " is the middle pair, counted one extra time. Put two numbers that make " + mid + " in the middle, " +
    "then split the last 4 into two pairs that each make " + side + " — one pair on the left, one on the right.</span>";
}

function initLogic() {
  if (!lgBuilt) {
    lgBuilt = true;
    document.querySelectorAll("#lg-levels button").forEach(function (b) {
      b.addEventListener("click", function () {
        var lvl = b.getAttribute("data-level");
        if (lvl !== lgLevel && LOGIC_LEVEL_NOTES[lvl]) lgSetLevel(lvl);
      });
    });
  document.getElementById("lg-btn-hint").addEventListener("click", function () {
    var hint = document.getElementById("lg-hint");
    hint.innerHTML = lgHintHTML();
    hint.hidden = false;
  });
  document.getElementById("lg-btn-check").addEventListener("click", function () {
    var p = lgPuzzle();
    var fb = document.getElementById("lg-fb");
    if (!lgAllPlaced()) {
      fb.innerHTML = '<span class="no">还有空圈没填完哦。</span>' + p.tiles.length + ' 个数字都要用上，再检查一次。<span class="en">Some circles are still empty — use all ' + p.tiles.length + ' numbers, then check again.</span>';
      return;
    }
    var sums = lgSums();
    var pinkOk = sums.pink === p.s, blueOk = sums.blue === p.s;
    if (pinkOk && blueOk) {
      fb.innerHTML = '<span class="ok">全对啦！</span>粉环和蓝环都是 ' + p.s + '，太厉害了！<span class="en">All correct! Both loops add up to ' + p.s + ". Amazing!</span>";
    } else if (!pinkOk && blueOk) {
      fb.innerHTML = '<span class="no">蓝环对了，粉环还差一点。</span>粉环现在是 ' + sums.pink + '，目标是 ' + p.s + '，换一换左边的数字试试。<span class="en">The blue loop is right, but the pink loop is ' + sums.pink + ", not " + p.s + ". Try swapping the numbers on the left.</span>";
    } else if (pinkOk && !blueOk) {
      fb.innerHTML = '<span class="no">粉环对了，蓝环还差一点。</span>蓝环现在是 ' + sums.blue + '，目标是 ' + p.s + '，换一换右边的数字试试。<span class="en">The pink loop is right, but the blue loop is ' + sums.blue + ", not " + p.s + ". Try swapping the numbers on the right.</span>";
    } else {
      fb.innerHTML = '<span class="no">两个环都还差一点，再想想。</span>粉环现在是 ' + sums.pink + '，蓝环现在是 ' + sums.blue + '，目标都是 ' + p.s + '。<span class="en">Not yet — the pink loop is ' + sums.pink + " and the blue loop is " + sums.blue + ", and both should be " + p.s + ".</span>";
    }
  });
    document.getElementById("lg-btn-next").addEventListener("click", function () {
      lgNewPuzzle();
    });
  }
  /* every visit to the logic page deals a fresh random puzzle */
  lgNewPuzzle();
}
