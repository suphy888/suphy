/* Hanzi cards, chains, stroke order and tracing. Loaded by index.html in order; sections share globals. */
"use strict";

/* ================= Hanzi (Mandarin) ================= */
/* "Add a stroke, make a new character" chains. Each step's `add`
   is the label on the arrow before it: "+ 一横" adds a stroke,
   "+" joins two characters, "=" is the result. Tapping a step
   plays its pronunciation (same voice as the cards above).  */
var HANZI_CHAINS = [
  { zh: "人大天", en: "Person · Big · Sky", steps: [
    { ch: "人", add: "" },
    { ch: "大", add: "+ 一横" },
    { ch: "天", add: "+ 一横" }
  ] },
  { zh: "日月明", en: "Sun + Moon = Bright", steps: [
    { ch: "日", add: "" },
    { ch: "月", add: "+" },
    { ch: "明", add: "=" }
  ] },
  { zh: "口日目田由甲", en: "Mouth · Sun · Eye · Field · From · First", steps: [
    { ch: "口", add: "" },
    { ch: "日", add: "+ 一横" },
    { ch: "目", add: "+ 一横" },
    { ch: "田", add: "+ 一竖" },
    { ch: "由", add: "+ 一竖" },
    { ch: "甲", add: "+ 一横" }
  ] }
];

var hanziTree = null;
var hzWriters = {};
var hzWriterLibrary = null;
var hzCardsBuilt = false;
var hzCardGroup = document.getElementById("hz-catalog-group");
var hzPlayer = new Audio();
var hzQuizOn = {};       /* character -> true while its trace quiz is running */
var hzTradPrimary = false; /* false: simplified big, traditional in the corner */

var hzSpeaking = false;

function hzStopAudio() {
  hzPlayer.pause();
  if (hzSpeaking) {
    window.speechSynthesis.cancel();
    hzSpeaking = false;
  }
}

function hzHear(ch, status) {
  var info = HANZI_LIBRARY.entries.get(ch);
  hzStopAudio();
  if (info.audio) {
    hzPlayer.src = HANZI_LIBRARY.mediaBase + info.audio;
    hzPlayer.currentTime = 0;
    var playback = hzPlayer.play();
    if (playback) playback.catch(function () { /* Playback can be interrupted by another tap. */ });
    return;
  }
  var synthesis = window.speechSynthesis;
  var voices = synthesis ? synthesis.getVoices().filter(function (voice) {
    return /^zh(?:[-_]|$)/i.test(voice.lang);
  }) : [];
  if (!voices.length) {
    if (status) status.textContent = "此设备没有可用的中文语音 · Chinese speech is unavailable on this device.";
    return;
  }
  var locale = hzTradPrimary ? "zh-TW" : "zh-CN";
  var voice = voices.find(function (candidate) { return candidate.lang === locale; }) || voices[0];
  var utterance = new SpeechSynthesisUtterance(hzDisplayChar(ch));
  utterance.voice = voice;
  utterance.lang = voice.lang;
  hzSpeaking = true;
  synthesis.speak(utterance);
}

function hzDisplayChar(ch) {
  var info = HANZI_LIBRARY.entries.get(ch);
  return (hzTradPrimary && info.trad) || ch;
}

function hzCornerChar(ch) {
  var info = HANZI_LIBRARY.entries.get(ch);
  return info.trad ? (hzTradPrimary ? ch : info.trad) : "";
}

function hzAddCorner(stage, ch) {
  var corner = hzCornerChar(ch);
  if (!corner) return;
  var label = document.createElement("span");
  label.className = "hz-trad";
  label.textContent = corner;
  stage.appendChild(label);
}

function hzStrokeText(ch) {
  var info = HANZI_LIBRARY.entries.get(ch);
  var count = hzDisplayChar(ch) === ch ? info.st : info.tradSt;
  return count + " 画 · " + count + (count === 1 ? " stroke" : " strokes");
}

function hzEscape(value) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function buildHanziCards() {
  var host = document.getElementById("hanzi-groups");
  var group = HANZI_LIBRARY.groups[hzCardGroup.selectedIndex];
  var chars = HANZI_LIBRARY.charactersInGroup(group);
  if (!chars.length) {
    host.textContent = "此主题暂无字卡 · No flashcards in this topic";
    return;
  }
  var html = '<div class="hz-grid">';
  chars.forEach(function (ch) {
    var d = HANZI_LIBRARY.entries.get(ch);
    var disp = hzDisplayChar(ch);
    var corner = hzCornerChar(ch);
    var pic = HANZI_LIBRARY.picture(d);
    var picHtml = "";
    if (pic) {
      var imgs = "";
      for (var k = 0; k < pic[1]; k++) imgs += '<img src="' + hzEscape(pic[0]) + '" alt="">';
      picHtml = '<div class="hz-pic' + (pic[1] > 1 ? ' many' : '') + '" role="button" tabindex="0" aria-label="点一下，听 ' + ch + ' 的读音 Tap to hear ' + ch + '">' + imgs + "</div>";
    }
    var detail = "";
    if (d.explain || d.words || d.sentence || d.example) {
      detail = '<div class="hz-detail"><div class="hz-detail-in"><div>' +
        (d.example && (!d.words || !d.explain || d.editedExample) ? '<p class="hz-notes">' + hzEscape(d.example) + "</p>" : "") +
        (d.explain ? "<p>" + hzEscape(d.explain) + "</p>" : "") +
        (d.words ? d.words.map(function (w) {
          return '<p class="hz-w"><b>' + hzEscape(w[0]) + "</b> " + hzEscape(w[1]) + ' <span class="en">' + hzEscape(w[2]) + "</span></p>";
        }).join("") : "") +
        (d.sentence ? '<p class="hz-s">' + hzEscape(d.sentence[0]) + "<br>" + hzEscape(d.sentence[1]) + ' <span class="en">' + hzEscape(d.sentence[2]) + "</span></p>" : "") +
        "</div></div></div>";
    }
    html += '<div class="hz-card" data-ch="' + ch + '">' + picHtml +
      '<div class="hz-stage" role="button" tabindex="0" aria-label="点一下，听 ' + ch + ' 的读音 Tap to hear ' + ch + '">' +
        '<span class="hz-static">' + disp + "</span>" +
        (corner ? '<span class="hz-trad">' + corner + "</span>" : "") +
      "</div>" +
      '<div class="hz-py">' + hzEscape(d.py) + "</div>" +
      '<div class="hz-mean en">' + hzEscape(d.en) + "</div>" +
      '<div class="hz-strokes">' + hzStrokeText(ch) + "</div>" +
      '<div class="hz-btns">' +
        '<button class="btn rose hz-icobtn hz-play" title="笔顺 Strokes" aria-label="笔顺 Strokes">' + LUCIDE.play + '</button>' +
        '<button class="btn ghost hz-icobtn hz-quiz" title="跟着写 Trace" aria-label="跟着写 Trace">' + LUCIDE.pencil + '</button>' +
        (detail ? '<button class="btn ghost hz-icobtn hz-info" title="词组例句 Words" aria-label="词组例句 Words">' + LUCIDE.info + '</button>' : "") +
      "</div>" +
      detail +
      '<p class="hz-msg" aria-live="polite"></p>' +
    "</div>";
  });
  html += "</div>";
  host.innerHTML = html;
  host.querySelectorAll(".hz-card").forEach(function (card) {
    var ch = card.getAttribute("data-ch");
    var status = card.querySelector(".hz-msg");
    var stage = card.querySelector(".hz-stage");
    /* Tap the character itself to hear it — except while its
       trace quiz is running, when taps belong to tracing. */
    stage.addEventListener("click", function () { if (!hzQuizOn[ch]) hzHear(ch, status); });
    stage.addEventListener("keydown", function (e) {
      if ((e.key === "Enter" || e.key === " ") && !hzQuizOn[ch]) { e.preventDefault(); hzHear(ch, status); }
    });
    /* Tap the picture to hear the character too — except while
       its trace quiz is running, when taps belong to tracing. */
    var picEl = card.querySelector(".hz-pic");
    if (picEl) {
      picEl.addEventListener("click", function () { if (!hzQuizOn[ch]) hzHear(ch, status); });
      picEl.addEventListener("keydown", function (e) {
        if ((e.key === "Enter" || e.key === " ") && !hzQuizOn[ch]) { e.preventDefault(); hzHear(ch, status); }
      });
    }
    card.querySelector(".hz-play").addEventListener("click", function () { hzUseWriter(card, function (writer) { hzPlay(ch, writer); }); });
    card.querySelector(".hz-quiz").addEventListener("click", function () { hzUseWriter(card, function (writer) { hzQuiz(card, ch, writer); }); });
    var infoBtn = card.querySelector(".hz-info");
    if (infoBtn) infoBtn.addEventListener("click", function () { card.classList.toggle("open"); });
  });
}

function buildHanziChains() {
  var host = document.getElementById("hanzi-chains");
  if (!host) return;
  var html = "";
  HANZI_CHAINS.forEach(function (cn) {
    if (cn.steps.some(function (step) { return !HANZI_LIBRARY.entries.has(step.ch); })) return;
    html += '<p class="hz-chain-lab">' + cn.zh + ' <span class="en">' + cn.en + "</span></p>" +
      '<div class="hz-chain-row">';
    cn.steps.forEach(function (s, i) {
      var info = HANZI_LIBRARY.entries.get(s.ch);
      if (i > 0) html += '<span class="hz-arrow">' + s.add + "</span>";
      html += '<div class="hz-step" data-ch="' + s.ch + '" role="button" tabindex="0" aria-label="点一下，听 ' + s.ch + ' 的读音 Tap to hear ' + s.ch + '">' +
        '<div class="hz-step-ch">' + hzDisplayChar(s.ch) + "</div>" +
        '<div class="hz-step-py">' + hzEscape(info.py) + "</div>" +
        '<div class="hz-step-en">' + hzEscape(info.en) + "</div>" +
        '<div class="hz-step-st">' + hzStrokeText(s.ch) + "</div>" +
      "</div>";
    });
    html += "</div>";
  });
  host.innerHTML = html;
  host.querySelectorAll(".hz-step").forEach(function (el) {
    var ch = el.getAttribute("data-ch");
    el.addEventListener("click", function () { hzHear(ch); });
    el.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); hzHear(ch); }
    });
  });
}

function hzSetupTradToggle() {
  var sw = document.getElementById("hz-trad-switch");
  sw.addEventListener("click", function () {
    hzTradPrimary = !hzTradPrimary;
    sw.setAttribute("aria-checked", String(hzTradPrimary));
    hzRebuildCards();
    buildHanziChains();
    if (hanziTree) hanziTree.setTraditional(hzTradPrimary);
  });
}

function hzRebuildCards() {
  stopHanzi();
  hzWriters = {};
  buildHanziCards();
}

function hzFallback(card) {
  if (!card.isConnected) return;
  var ch = card.dataset.ch;
  delete hzWriters[ch];
  card.classList.add("hz-fb");
  var stage = card.querySelector(".hz-stage");
  stage.innerHTML = '<span class="hz-static">' + hzDisplayChar(ch) + "</span>";
  hzAddCorner(stage, ch);
  card.querySelector(".hz-play").hidden = true;
  card.querySelector(".hz-quiz").hidden = true;
  card.querySelector(".hz-msg").textContent = "暂时无法加载这个字的笔顺 · Stroke order is unavailable right now";
}

function hzLoadWriterLibrary() {
  if (!hzWriterLibrary) {
    hzWriterLibrary = new Promise(function (resolve) {
      var script = document.createElement("script");
      script.src = "/assets/vendor/hanzi-writer-3.5.0.min.js";
      script.onload = function () { resolve(typeof HanziWriter !== "undefined"); };
      script.onerror = function () { resolve(false); };
      document.head.appendChild(script);
    });
  }
  return hzWriterLibrary;
}

async function hzUseWriter(card, action) {
  var ch = card.dataset.ch;
  var status = card.querySelector(".hz-msg");
  if (hzWriters[ch]) {
    action(hzWriters[ch]);
    return;
  }
  var controls = card.querySelectorAll(".hz-play, .hz-quiz");
  controls.forEach(function (control) { control.disabled = true; });
  status.textContent = "正在加载笔顺 · Loading stroke order…";
  var libraryReady = await hzLoadWriterLibrary();
  if (!card.isConnected) return;
  if (!libraryReady) { hzFallback(card); return; }
  var stage = card.querySelector(".hz-stage");
  var dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  try {
    // Fetch the strokes only when the learner opens this character.
    var data = await HanziWriter.loadCharacterData(hzDisplayChar(ch));
    if (!card.isConnected) return;
    stage.innerHTML = "";
    hzAddCorner(stage, ch);
    var writer = HanziWriter.create(stage, hzDisplayChar(ch), {
      width: 150, height: 150, padding: 5, showOutline: true,
      strokeColor: dark ? "#fb7185" : "#be123c",
      outlineColor: dark ? "#6b5560" : "#d8c3c9",
      highlightColor: dark ? "#fda4af" : "#e11d48",
      charDataLoader: function (character, complete) { complete(data); }
    });
    hzWriters[ch] = writer;
    controls.forEach(function (control) { control.disabled = false; });
    status.textContent = "";
    if (document.getElementById("view-hanzi").classList.contains("on")) action(writer);
  } catch (error) {
    hzFallback(card);
  }
}

function hzFillTopics() {
  var current = hzCardGroup.value;
  hzCardGroup.replaceChildren();
  HANZI_LIBRARY.groups.forEach(function (group) {
    var option = new Option(group.zh + " · " + group.en + " (" + HANZI_LIBRARY.charactersInGroup(group).length + ")", group.id);
    hzCardGroup.appendChild(option);
  });
  if (current) hzCardGroup.value = current;
}

function initHanzi() {
  if (hzCardsBuilt) return;
  hzFillTopics();
  hzCardGroup.addEventListener("change", hzRebuildCards);
  buildHanziCards();
  buildHanziChains();
  if (window.createHanziTree) {
    hanziTree = window.createHanziTree(document.getElementById("hanzi-evolution"), hzHear, HANZI_LIBRARY);
  }
  window.addEventListener("hanzi-library-change", function () {
    hzFillTopics();
    hzRebuildCards();
    buildHanziChains();
  });
  hzSetupTradToggle();
  hzCardsBuilt = true;
  hzLoadWriterLibrary();
}

function hzPlay(ch, w) {
  hzQuizOn[ch] = false;
  if (w.cancelQuiz) w.cancelQuiz();
  w.showCharacter();
  w.animateCharacter();
}

function hzQuiz(card, ch, w) {
  hzQuizOn[ch] = true;
  var msg = card.querySelector(".hz-msg");
  msg.textContent = "照着淡淡的轮廓，一笔一笔写。Follow the outline, one stroke at a time.";
  w.hideCharacter();
  w.quiz({
    showHintAfterMisses: 1,
    highlightOnComplete: true,
    onMistake: function () {
      msg.textContent = "这一笔再试试，慢慢来。Try that stroke again — nice and slow.";
    },
    onCorrectStroke: function () {
      msg.textContent = "对啦，继续下一笔！That's it — next stroke!";
    },
    onComplete: function () {
      hzQuizOn[ch] = false;
      w.showCharacter();
      msg.textContent = "写对啦！太棒了 · You did it!";
    }
  });
}

function stopHanzi() {
  hzStopAudio();
  hzQuizOn = {};
  for (var ch in hzWriters) {
    try {
      if (hzWriters[ch].cancelQuiz) hzWriters[ch].cancelQuiz();
      hzWriters[ch].showCharacter();
    } catch (e) { /* writer not ready yet */ }
  }
}
