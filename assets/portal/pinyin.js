/* Pinyin page in the portal (view-pinyin): initials / medials / finals /
   tones / whole syllables as tappable charts (tap to hear the example
   character), plus a quiz — see a character, pick its pinyin.
   Colours match the hanzi cards: initial orange, medial yellow, final green.
   Pronunciation uses the device's Chinese voice, like hanzi cards without
   a recording. */
"use strict";

/* Each item: [symbol, example character, example pinyin, note?].
   The example character is what gets spoken, so the sound is always a real
   syllable. */
var PY_SECTIONS = [
  {
    id: "initials", kind: "initial", title: "声母", en: "Initials", count: "23 个",
    note: "音节开头的音，读呼读音，比如 b 读 bo。点一点听它本身的发音。",
    noteEn: "The sound a syllable starts with. Tap to hear the example.",
    rows: [
      ["双唇音", "Lips", [["b", "爸", "bà"], ["p", "坡", "pō"], ["m", "妈", "mā"]]],
      ["唇齿音", "Lip & teeth", [["f", "飞", "fēi"]]],
      ["舌尖中音", "Tongue tip", [["d", "大", "dà"], ["t", "天", "tiān"], ["n", "你", "nǐ"], ["l", "来", "lái"]]],
      ["舌根音", "Back of tongue", [["g", "哥", "gē"], ["k", "看", "kàn"], ["h", "花", "huā"]]],
      ["舌面音", "Tongue surface", [["j", "鸡", "jī"], ["q", "七", "qī"], ["x", "西", "xī"]]],
      ["翘舌音", "Curled tongue", [["zh", "猪", "zhū"], ["ch", "吃", "chī"], ["sh", "书", "shū"], ["r", "日", "rì"]]],
      ["平舌音", "Flat tongue", [["z", "字", "zì"], ["c", "菜", "cài"], ["s", "三", "sān"]]],
      ["半元音", "Semi-vowels", [["y", "衣", "yī"], ["w", "屋", "wū"]]]
    ]
  },
  {
    id: "medials", kind: "medial", title: "介母", en: "Medials", count: "3 个",
    note: "夹在声母和韵母中间的 i、u、ü。拼读时先滑过它，再读韵母。",
    noteEn: "The i, u or ü squeezed between the initial and the final.",
    rows: [
      ["介母", "Medials", [
        ["i", "家", "jiā", "j + i + a → jiā，介母是 i。"],
        ["u", "瓜", "guā", "g + u + a → guā，介母是 u。"],
        ["ü", "学", "xué", "x + ü + e → xué，介母是 ü；ü 跟 j、q、x 在一起时写成 u，读法不变。"]
      ]]
    ]
  },
  {
    id: "finals", kind: "final", title: "韵母", en: "Finals", count: "24 个",
    note: "音节里声母后面的部分。点一点听它本身的发音。",
    noteEn: "Everything after the initial. Tap to hear the example.",
    rows: [
      ["单韵母", "Single finals", [["a", "阿", "ā"], ["o", "哦", "ò"], ["e", "鹅", "é"], ["i", "衣", "yī"], ["u", "屋", "wū"], ["ü", "鱼", "yú"]]],
      ["复韵母", "Compound finals", [["ai", "爱", "ài"], ["ei", "飞", "fēi"], ["ui", "水", "shuǐ"], ["ao", "猫", "māo"], ["ou", "狗", "gǒu"], ["iu", "六", "liù"], ["ie", "叶", "yè"], ["üe", "月", "yuè"], ["er", "耳", "ěr"]]],
      ["前鼻音", "Front nasal -n", [["an", "山", "shān"], ["en", "门", "mén"], ["in", "心", "xīn"], ["un", "云", "yún"], ["ün", "群", "qún"]]],
      ["后鼻音", "Back nasal -ng", [["ang", "羊", "yáng"], ["eng", "风", "fēng"], ["ing", "星", "xīng"], ["ong", "红", "hóng"]]]
    ]
  },
  {
    id: "tones", kind: "tone", title: "音调", en: "Tones", count: "4 声 + 轻声",
    note: "同样的音，调子不一样，意思就不一样。声调标在韵母上：有 a 标 a，没 a 找 o、e，i、u 并列标在后。",
    noteEn: "Same sound, different tune, different meaning.",
    rows: [
      ["四声", "Four tones", [
        ["mā", "妈", "mā", "第一声（阴平）：高高的，平平的，像唱歌拉长音。"],
        ["má", "麻", "má", "第二声（阳平）：往上扬，像问问题「什么？」。"],
        ["mǎ", "马", "mǎ", "第三声（上声）：先下去再上来，拐个弯。"],
        ["mà", "骂", "mà", "第四声（去声）：从高处一下子落下来，短短的。"],
        ["ma", "吗", "ma", "轻声：轻轻的，短短的，不标调。"]
      ]]
    ]
  },
  {
    id: "whole", kind: "whole", title: "整体认读音节", en: "Whole Syllables", count: "16 个",
    note: "不用拼，直接认读的音节。",
    noteEn: "Read these as a whole — no sounding out.",
    rows: [
      ["整体认读", "Whole syllables", [
        ["zhi", "知", "zhī"], ["chi", "吃", "chī"], ["shi", "十", "shí"], ["ri", "日", "rì"],
        ["zi", "字", "zì"], ["ci", "词", "cí"], ["si", "四", "sì"], ["yi", "衣", "yī"],
        ["wu", "屋", "wū"], ["yu", "鱼", "yú"], ["ye", "叶", "yè"], ["yue", "月", "yuè"],
        ["yuan", "圆", "yuán"], ["yin", "音", "yīn"], ["yun", "云", "yún"], ["ying", "鹰", "yīng"]
      ]]
    ]
  }
];

var PY_SPEAK_ICON = '<svg class="lucide lucide-volume-2" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"> <path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z" /> <path d="M16 9a5 5 0 0 1 0 6" /> <path d="M19.364 18.364a9 9 0 0 0 0-12.728" /> </svg>';

var pyBuilt = false;
var pySelected = null;
var pyPlayer = new Audio();

/* Element recordings live in the shared R2 bucket, served same-domain under
   /media/. They are human syllable recordings from Audio-CMN (Chen Wang,
   CC BY-SA 4.0; attribution on the pinyin page), mapped element -> syllable:
   initials by their 呼读 syllable (b = bo1), medials/finals by the syllable
   that carries the sound (ang = ang1, ü = yu1, ong = weng1), tones ma1-ma4
   and whole syllables as spelled; neutral ma is cedict-tts (CC0). Tapping a
   cell plays the element's own standard sound; the example character is
   only the spelled-out result. The earlier MiniMax TTS takes were replaced
   2026-12-15 for being largely non-standard. */
function pyAudioName(section, item) {
  var sym = item[0].replace(/ü/g, "v");
  if (section.id === "tones") return "py-tone-" + (["mā", "má", "mǎ", "mà", "ma"].indexOf(item[0]) + 1) + ".mp3";
  return "py-" + section.kind + "-" + sym + ".mp3";
}

function pyPlayElement(section, item) {
  if (window.speechSynthesis) window.speechSynthesis.cancel();
  pyPlayer.src = "/media/" + pyAudioName(section, item) + "?v=3";
  pyPlayer.currentTime = 0;
  var playback = pyPlayer.play();
  if (playback) playback.catch(function () { pySpeak(item[1]); });
}

function pySpeak(text) {
  var synthesis = window.speechSynthesis;
  if (!synthesis) return;
  var voices = synthesis.getVoices().filter(function (voice) {
    return /^zh(?:[-_]|$)/i.test(voice.lang);
  });
  synthesis.cancel();
  var utterance = new SpeechSynthesisUtterance(text);
  var voice = voices.find(function (candidate) { return candidate.lang === "zh-CN"; }) || voices[0];
  if (voice) { utterance.voice = voice; utterance.lang = voice.lang; }
  else utterance.lang = "zh-CN";
  utterance.rate = 0.85;
  synthesis.speak(utterance);
}

function pyEl(tag, className, text) {
  var element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

function pySelect(section, rowLabel, item, cell) {
  if (pySelected) pySelected.classList.remove("selected");
  pySelected = cell;
  cell.classList.add("selected");
  var detail = document.getElementById("py-detail");
  detail.replaceChildren();
  var kind = pyEl("span", "kind", section.title + " · " + rowLabel);
  var big = pyEl("div", "big-sym k-" + section.kind, item[0]);
  var exRow = pyEl("div", "ex-row");
  var exCh = pyEl("span", "ex-ch", item[1]);
  var exPy = pyEl("span", "ex-py");
  exPy.innerHTML = typeof hzPinyinHtml === "function" ? hzPinyinHtml(item[2]) : item[2];
  exRow.append(exCh, exPy);
  detail.append(kind, big, exRow);
  if (item[3]) detail.append(pyEl("p", "note", item[3]));
  var speak = pyEl("button", "speak-btn");
  speak.type = "button";
  speak.innerHTML = PY_SPEAK_ICON + "听元素发音";
  speak.addEventListener("click", function () { pyPlayElement(section, item); });
  var speakEx = pyEl("button", "speak-btn ghost");
  speakEx.type = "button";
  speakEx.innerHTML = PY_SPEAK_ICON + "听例字「" + item[1] + "」";
  speakEx.addEventListener("click", function () { pyPlayer.pause(); pySpeak(item[1]); });
  detail.append(speak, speakEx);
}

function pyBuildCharts() {
  var host = document.getElementById("py-charts");
  var firstCell = null, firstArgs = null;
  PY_SECTIONS.forEach(function (section) {
    var head = pyEl("div", "sec-head");
    var h2 = pyEl("h2", "", section.title);
    h2.append(pyEl("span", "en", section.en), pyEl("span", "count", section.count));
    var note = pyEl("p", "", section.note + " ");
    note.append(pyEl("span", "en", section.noteEn));
    head.append(h2, note);
    var card = pyEl("div", "grid-card");
    section.rows.forEach(function (row) {
      var label = pyEl("div", "row-label", row[0]);
      label.append(pyEl("span", "en", row[1]));
      var grid = pyEl("div", "py-grid");
      row[2].forEach(function (item) {
        var cell = pyEl("button", "cell k-" + section.kind);
        cell.type = "button";
        cell.append(pyEl("span", "sym", item[0]), pyEl("span", "ex", item[1] + " " + item[2]));
        cell.setAttribute("aria-label", section.title + " " + item[0] + "，例字" + item[1] + " " + item[2]);
        cell.addEventListener("click", function () {
          pySelect(section, row[0], item, cell);
          pyPlayElement(section, item);
        });
        grid.append(cell);
        if (!firstCell) { firstCell = cell; firstArgs = [section, row[0], item, cell]; }
      });
      card.append(label, grid);
    });
    host.append(head, card);
  });
  if (firstArgs) pySelect.apply(null, firstArgs);
}

/* ---------- quiz: see a character, pick its pinyin ---------- */
var pyQuiz = null; // {list, idx, score, phase, wrongs, locked}

function pyShuffle(list) {
  for (var i = list.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var t = list[i]; list[i] = list[j]; list[j] = t;
  }
  return list;
}

function pyQuizPool() {
  var pool = [];
  if (window.HANZI_LIBRARY && HANZI_LIBRARY.entries) {
    HANZI_LIBRARY.entries.forEach(function (info, ch) {
      if (info.py) pool.push({ ch: ch, py: info.py });
    });
  }
  return pool;
}

function pyStripTone(py) {
  return Array.from(py.toLowerCase(), function (c) { return (typeof HZ_BASE !== "undefined" && HZ_BASE[c]) || c; }).join("");
}

function pyOptions(entry, pool) {
  var base = pyStripTone(entry.py);
  var sameBase = [], sameInitial = [], rest = [];
  pool.forEach(function (other) {
    if (other.py === entry.py) return;
    if (pyStripTone(other.py) === base) sameBase.push(other.py);
    else if (pyStripTone(other.py).charAt(0) === base.charAt(0)) sameInitial.push(other.py);
    else rest.push(other.py);
  });
  var picked = [];
  [sameBase, sameInitial, rest].forEach(function (group) {
    pyShuffle(group);
    group.forEach(function (py) {
      if (picked.length < 3 && picked.indexOf(py) === -1) picked.push(py);
    });
  });
  return pyShuffle(picked.concat([entry.py]));
}

function pyQuizStart() {
  var pool = pyQuizPool();
  if (pool.length < 10) return;
  pyQuiz = { list: pyShuffle(pool.slice()).slice(0, 10), idx: 0, score: 0, phase: 1, wrongs: [], locked: false };
  pyQuizShow();
}

function pyQuizShow() {
  var host = document.getElementById("py-quiz");
  host.replaceChildren();
  var entry = pyQuiz.list[pyQuiz.idx];
  var card = pyEl("div", "quiz-card");
  var meta = pyEl("div", "quiz-meta");
  var scoreEl = pyEl("span", "", "答对 " + pyQuiz.score + " 题");
  meta.append(
    pyEl("span", "", (pyQuiz.phase === 1 ? "第 " : "复习 ") + (pyQuiz.idx + 1) + " / " + pyQuiz.list.length + " 题"),
    scoreEl
  );
  var ch = pyEl("div", "quiz-ch", entry.ch);
  var ask = pyEl("p", "quiz-ask", "这个字读什么？选出它的拼音。");
  var hear = pyEl("button", "speak-btn ghost");
  hear.type = "button";
  hear.innerHTML = PY_SPEAK_ICON + "先听一听";
  hear.addEventListener("click", function () { pySpeak(entry.ch); });
  var opts = pyEl("div", "quiz-opts");
  var feedback = pyEl("div", "quiz-feedback");
  feedback.setAttribute("aria-live", "polite");
  pyOptions(entry, pyQuizPool()).forEach(function (py) {
    var btn = pyEl("button", "opt-btn");
    btn.type = "button";
    btn.innerHTML = typeof hzPinyinHtml === "function" ? hzPinyinHtml(py) : py;
    btn.addEventListener("click", function () {
      if (pyQuiz.locked) return;
      pyQuiz.locked = true;
      var right = py === entry.py;
      btn.classList.add(right ? "right" : "wrong");
      opts.querySelectorAll(".opt-btn").forEach(function (other) {
        other.disabled = true;
        if (other.textContent === entry.py) other.classList.add("right");
      });
      if (right && pyQuiz.phase === 1) { pyQuiz.score++; scoreEl.textContent = "答对 " + pyQuiz.score + " 题"; }
      if (!right) pyQuiz.wrongs.push(entry);
      feedback.textContent = right ? "答对了！" : "不对哦，「" + entry.ch + "」读 " + entry.py + "。";
      pySpeak(entry.ch);
      var next = pyEl("button", "big-btn", pyQuiz.idx + 1 < pyQuiz.list.length ? "下一题 ›" : "看结果 ›");
      next.type = "button";
      next.addEventListener("click", function () {
        pyQuiz.idx++;
        pyQuiz.locked = false;
        if (pyQuiz.idx < pyQuiz.list.length) pyQuizShow();
        else pyQuizFinish();
      });
      card.append(next);
      next.focus();
    });
    opts.append(btn);
  });
  card.append(meta, ch, ask, hear, opts, feedback);
  host.append(card);
}

function pyQuizFinish() {
  var host = document.getElementById("py-quiz");
  host.replaceChildren();
  var card = pyEl("div", "quiz-card");
  if (pyQuiz.wrongs.length) {
    card.append(
      pyEl("div", "quiz-ch", "↻"),
      pyEl("p", "quiz-ask", "还有 " + pyQuiz.wrongs.length + " 个字没答对，再复习一遍吧。")
    );
    var again = pyEl("button", "big-btn", "复习错题 ›");
    again.type = "button";
    again.addEventListener("click", function () {
      pyQuiz = { list: pyShuffle(pyQuiz.wrongs.slice()), idx: 0, score: pyQuiz.score, phase: pyQuiz.phase + 1, wrongs: [], locked: false };
      pyQuizShow();
    });
    card.append(again);
  } else {
    var stars = pyQuiz.score >= 10 ? "★★★" : pyQuiz.score >= 8 ? "★★☆" : pyQuiz.score >= 6 ? "★☆☆" : "☆☆☆";
    card.append(
      pyEl("div", "quiz-stars", stars),
      pyEl("p", "quiz-ask", "做完了！第一轮答对 " + pyQuiz.score + " / 10 题。")
    );
    var restart = pyEl("button", "big-btn", "再来一轮 ›");
    restart.type = "button";
    restart.addEventListener("click", pyQuizStart);
    card.append(restart);
  }
  host.append(card);
}

function initPinyin() {
  if (pyBuilt) return;
  pyBuilt = true;
  pyBuildCharts();
  var tabs = document.querySelectorAll("#view-pinyin .tab-btn");
  tabs.forEach(function (tab) {
    tab.addEventListener("click", function () {
      tabs.forEach(function (other) { other.setAttribute("aria-selected", String(other === tab)); });
      document.querySelectorAll("#view-pinyin .py-panel").forEach(function (panel) {
        panel.classList.toggle("active", panel.id === "py-panel-" + tab.dataset.tab);
      });
      if (tab.dataset.tab === "quiz" && !pyQuiz) pyQuizStart();
    });
  });
}
