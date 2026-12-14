/* Addition explorer and quiz. Loaded by index.html in order; sections share globals. */
"use strict";

/* ================= Addition explorer ================= */
var EN_WORDS = ["zero","one","two","three","four","five","six","seven","eight","nine","ten",
  "eleven","twelve","thirteen","fourteen","fifteen","sixteen","seventeen","eighteen","nineteen","twenty"];
var ZH_DIGITS = ["零","一","二","三","四","五","六","七","八","九"];
function zhNum(n) {
  if (n <= 10) return n === 10 ? "十" : ZH_DIGITS[n];
  if (n < 20) return "十" + ZH_DIGITS[n - 10];
  return "二十";
}
function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

var selA = 3, selB = 4;

function dotsHTML(n, cls) {
  if (n === 0) return '<span class="zero">0 个 · none</span>';
  var s = "";
  for (var i = 0; i < n; i++) s += '<span class="dot ' + cls + '"></span>';
  return s;
}

function renderEq() {
  var sum = selA + selB;
  document.getElementById("eq-a").textContent = selA;
  document.getElementById("eq-b").textContent = selB;
  document.getElementById("eq-sum").textContent = sum;
  document.getElementById("a-val").textContent = selA;
  document.getElementById("b-val").textContent = selB;
  document.getElementById("eq-words-zh").textContent =
    zhNum(selA) + "加" + zhNum(selB) + "等于" + zhNum(sum) + "（" + selA + " 加 " + selB + " 等于 " + sum + "）";
  document.getElementById("eq-words-en").textContent =
    cap(EN_WORDS[selA]) + " plus " + EN_WORDS[selB] + " equals " + EN_WORDS[sum];
  document.getElementById("eq-dots").innerHTML =
    '<span class="grp">' + dotsHTML(selA, "a") + '</span><span class="plus">+</span>' +
    '<span class="grp">' + dotsHTML(selB, "b") + "</span>";
  document.getElementById("a-minus").disabled = selA <= 0;
  document.getElementById("a-plus").disabled = selA >= 10;
  document.getElementById("b-minus").disabled = selB <= 0;
  document.getElementById("b-plus").disabled = selB >= 10;

  var mt = document.getElementById("maketen");
  if (selA > 0 && selA < 10 && selB > 10 - selA) {
    var need = 10 - selA, rest = selB - need;
    mt.innerHTML = "<b>凑十法：</b>" + selA + " 还差 " + need + " 就满十。先算 " + selA + " + " + need + " = 10，再算 10 + " + rest + " = " + sum + "。" +
      '<span class="en">Make a ten: ' + selA + " needs " + need + " more to make 10. First " + selA + " + " + need + " = 10, then 10 + " + rest + " = " + sum + ".</span>";
    mt.hidden = false;
  } else {
    mt.hidden = true;
  }

  /* table highlight */
  var tds = document.querySelectorAll("#atable td[data-a]");
  tds.forEach(function (td) {
    var a = +td.getAttribute("data-a"), b = +td.getAttribute("data-b");
    td.classList.toggle("sel", a === selA && b === selB);
    td.classList.toggle("cross", (a === selA || b === selB) && !(a === selA && b === selB));
  });
  document.querySelectorAll("#atable th[data-h]").forEach(function (th) {
    var v = +th.getAttribute("data-h"), kind = th.getAttribute("data-kind");
    th.classList.toggle("hl", (kind === "row" && v === selA) || (kind === "col" && v === selB));
  });
}

function setSel(a, b) {
  selA = Math.max(0, Math.min(10, a));
  selB = Math.max(0, Math.min(10, b));
  renderEq();
}

(function buildTable() {
  var t = document.getElementById("atable");
  var html = '<thead><tr><th class="corner">+</th>';
  for (var c = 0; c <= 10; c++) html += '<th data-kind="col" data-h="' + c + '">' + c + "</th>";
  html += "</tr></thead><tbody>";
  for (var r = 0; r <= 10; r++) {
    html += '<tr><th data-kind="row" data-h="' + r + '">' + r + "</th>";
    for (var cc = 0; cc <= 10; cc++) {
      html += '<td data-a="' + r + '" data-b="' + cc + '"><button aria-label="' + r + " 加 " + cc + '">' + (r + cc) + "</button></td>";
    }
    html += "</tr>";
  }
  html += "</tbody>";
  t.innerHTML = html;
  t.querySelectorAll("td[data-a]").forEach(function (td) {
    td.querySelector("button").addEventListener("click", function () {
      setSel(+td.getAttribute("data-a"), +td.getAttribute("data-b"));
      document.getElementById("view-addition").scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });
})();

document.getElementById("a-minus").addEventListener("click", function () { setSel(selA - 1, selB); });
document.getElementById("a-plus").addEventListener("click", function () { setSel(selA + 1, selB); });
document.getElementById("b-minus").addEventListener("click", function () { setSel(selA, selB - 1); });
document.getElementById("b-plus").addEventListener("click", function () { setSel(selA, selB + 1); });
renderEq();

/* ================= Addition quiz ================= */
var quiz = { mode: 10, n: 0, score: 0, streak: 0, a: 0, b: 0, answered: false };
var QUIZ_LEN = 10;

function randInt(lo, hi) { return lo + Math.floor(Math.random() * (hi - lo + 1)); }

function newQuestion() {
  quiz.answered = false;
  var m = quiz.mode, a, b;
  if (quiz.round.questions) { [a, b] = quiz.round.questions[quiz.n]; }
  else if (m === 10) { a = randInt(0, 10); b = randInt(0, 10 - a); }
  else if (m === 20) { a = randInt(2, 19); b = randInt(1, 20 - a); if (b < 0) b = 1; }
  else { a = randInt(11, 89); b = randInt(11, 99 - a); }
  quiz.a = a; quiz.b = b;
  var sum = a + b;
  var opts = {};
  opts[sum] = true;
  var deltas = [1, -1, 2, -2, 10, -10, 5, -5, 11, -11, 20, -20];
  var guard = 0;
  while (Object.keys(opts).length < 4 && guard++ < 200) {
    var d = deltas[randInt(0, deltas.length - 1)];
    var v = sum + d;
    if (v >= 0 && v !== sum) opts[v] = true;
  }
  var list = Object.keys(opts).map(Number);
  for (var i = list.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var tmp = list[i]; list[i] = list[j]; list[j] = tmp;
  }
  document.getElementById("q-num").textContent = quiz.n + 1;
  document.getElementById("q-score").textContent = quiz.score;
  document.getElementById("q-streak").textContent = quiz.streak;
  document.getElementById("q-text").textContent = a + " + " + b + " = ?";
  document.getElementById("q-fb").innerHTML = "";
  document.getElementById("q-next").hidden = true;
  var box = document.getElementById("q-opts");
  box.innerHTML = "";
  list.forEach(function (v) {
    var btn = document.createElement("button");
    btn.textContent = v;
    btn.addEventListener("click", function () { answer(btn, v); });
    box.appendChild(btn);
  });
}

function answer(btn, v) {
  if (quiz.answered) return;
  quiz.answered = true;
  quiz.answers.push(v);
  var sum = quiz.a + quiz.b;
  var fb = document.getElementById("q-fb");
  var btns = document.querySelectorAll("#q-opts button");
  btns.forEach(function (b) {
    b.disabled = true;
    if (+b.textContent === sum) b.classList.add("right");
  });
  var sentenceZh = quiz.a + " 加 " + quiz.b + " 等于 " + sum;
  var sentenceEn = quiz.a + " plus " + quiz.b + " equals " + sum;
  if (v === sum) {
    quiz.score++; quiz.streak++;
    fb.innerHTML = '<span class="ok">答对了！</span> ' + sentenceZh + '<span class="en">Correct! ' + sentenceEn + ".</span>";
  } else {
    btn.classList.add("wrong");
    quiz.streak = 0;
    fb.innerHTML = '<span class="no">再想想：</span>' + sentenceZh + '<span class="en">Not quite — ' + sentenceEn + ".</span>";
  }
  document.getElementById("q-score").textContent = quiz.score;
  document.getElementById("q-streak").textContent = quiz.streak;
  var next = document.getElementById("q-next");
  next.textContent = quiz.n + 1 >= QUIZ_LEN ? "看结果 See results ›" : "下一题 Next ›";
  next.hidden = false;
}

var roundNumber = 0;
async function startQuiz() {
  var current = ++roundNumber;
  quiz.loading = true;
  document.getElementById("quiz-loading").hidden = false;
  document.getElementById("quiz-live").hidden = true;
  document.getElementById("quiz-done").hidden = true;
  var round = await learning.start({ subject: "add", mode: quiz.mode });
  if (current !== roundNumber) return;
  quiz.loading = false;
  document.getElementById("quiz-loading").hidden = true;
  quiz.round = round;
  quiz.answers = [];
  quiz.n = 0; quiz.score = 0; quiz.streak = 0;
  document.getElementById("quiz-live").hidden = false;
  document.getElementById("quiz-done").hidden = true;
  newQuestion();
}

function finishQuiz() {
  learning.finish(quiz.round, quiz.answers, document.getElementById("add-points"));
  document.getElementById("quiz-live").hidden = true;
  document.getElementById("quiz-done").hidden = false;
  var stars = quiz.score >= 9 ? 3 : quiz.score >= 7 ? 2 : quiz.score >= 4 ? 1 : 0;
  var s = "";
  for (var i = 0; i < 3; i++) s += i < stars ? LUCIDE.starFill : '<span class="off">' + LUCIDE.star + '</span>';
  document.getElementById("q-stars").innerHTML = s;
  document.getElementById("q-done-text").innerHTML =
    "你答对了 " + quiz.score + " / " + QUIZ_LEN + " 题！" +
    '<span class="en">You got ' + quiz.score + " out of " + QUIZ_LEN + " right!</span>";
}

document.getElementById("q-next").addEventListener("click", function () {
  quiz.n++;
  if (quiz.n >= QUIZ_LEN) finishQuiz(); else newQuestion();
});
document.getElementById("q-again").addEventListener("click", startQuiz);
document.querySelectorAll("#quiz-modes button").forEach(function (b) {
  b.addEventListener("click", function () {
    document.querySelectorAll("#quiz-modes button").forEach(function (x) { x.classList.remove("active"); });
    b.classList.add("active");
    quiz.mode = +b.getAttribute("data-mode");
    startQuiz();
  });
});
