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
    var note = "此设备没有可用的中文语音 · Chinese speech is unavailable on this device.";
    if (status && status.classList.contains("hz-card")) hzSay(status, note);
    else if (status) status.textContent = note;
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

function hzStrokeText(ch) {
  var count = hzStrokeCount(ch);
  return count + " 画 · " + count + (count === 1 ? " stroke" : " strokes");
}

function hzStrokeCount(ch) {
  var info = HANZI_LIBRARY.entries.get(ch);
  return hzDisplayChar(ch) === ch ? info.st : info.tradSt;
}

function hzEscape(value) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/* Pinyin split into its parts for colouring: initial (声母, orange), medial
   (介母 i/u/ü, yellow) and final (韵母, green), e.g. shuang → sh · u · ang.
   As taught in school, y and w count as initials, and a medial is only split
   off in three-part syllables (ia, iao, ian, iang, iong, ua, uo, uai, uan,
   uang, üan), so ie, iu, ui, in, un… stay whole finals. */
var HZ_INITIALS = ["zh", "ch", "sh", "b", "p", "m", "f", "d", "t", "n", "l", "g", "k", "h", "j", "q", "x", "r", "z", "c", "s", "y", "w"];
var HZ_BASE = { "ā": "a", "á": "a", "ǎ": "a", "à": "a", "ē": "e", "é": "e", "ě": "e", "è": "e",
  "ī": "i", "í": "i", "ǐ": "i", "ì": "i", "ō": "o", "ó": "o", "ǒ": "o", "ò": "o",
  "ū": "u", "ú": "u", "ǔ": "u", "ù": "u", "ǖ": "ü", "ǘ": "ü", "ǚ": "ü", "ǜ": "ü", "v": "ü" };

function hzPinyinParts(syllable) {
  var plain = Array.from(syllable.toLowerCase(), function (c) { return HZ_BASE[c] || c; }).join("");
  if (!/^[a-zü]+$/.test(plain)) return null;
  var chars = Array.from(syllable);
  var initial = "";
  for (var i = 0; i < HZ_INITIALS.length; i++) {
    if (plain.indexOf(HZ_INITIALS[i]) === 0 && plain.length > HZ_INITIALS[i].length) { initial = HZ_INITIALS[i]; break; }
  }
  var rest = plain.slice(initial.length);
  var medial = initial !== "y" && initial !== "w" && /^[iuü](a|ao|an|ang|ong|o|ai)$/.test(rest) ? 1 : 0;
  if (medial && rest.charAt(0) === "i" && rest.slice(1) === "o") medial = 0;
  return {
    initial: chars.slice(0, initial.length).join(""),
    medial: chars.slice(initial.length, initial.length + medial).join(""),
    final: chars.slice(initial.length + medial).join("")
  };
}

function hzPinyinHtml(py) {
  return py.split(/(\s+|\/|·|')/).map(function (piece) {
    var parts = piece && hzPinyinParts(piece);
    if (!parts) return hzEscape(piece);
    return '<span class="hz-syl">' +
      (parts.initial ? '<span class="hz-py-i">' + hzEscape(parts.initial) + "</span>" : "") +
      (parts.medial ? '<span class="hz-py-m">' + hzEscape(parts.medial) + "</span>" : "") +
      (parts.final ? '<span class="hz-py-f">' + hzEscape(parts.final) + "</span>" : "") +
    "</span>";
  }).join("");
}

function hzDetailHtml(ch) {
  var d = HANZI_LIBRARY.entries.get(ch);
  var corner = hzCornerChar(ch);
  return '<div class="hz-pop-head">' +
      '<span class="hz-pop-ch">' + hzEscape(hzDisplayChar(ch)) + "</span>" +
      '<span class="hz-pop-meta">' +
        '<span class="hz-py">' + hzPinyinHtml(d.py) + "</span>" +
        '<span class="hz-pop-en en">' + hzEscape(d.en) + "</span>" +
        '<span class="hz-pop-st">' + hzStrokeText(ch) + (corner ? " · " + (hzTradPrimary ? "简体 " : "繁体 ") + hzEscape(corner) : "") + "</span>" +
      "</span>" +
    "</div>" +
    (d.example && (!d.words || !d.explain || d.editedExample) ? '<p class="hz-notes">' + hzEscape(d.example) + "</p>" : "") +
    (d.explain ? "<p>" + hzEscape(d.explain) + "</p>" : "") +
    (d.words ? d.words.map(function (w) {
      return '<p class="hz-w"><b>' + hzEscape(w[0]) + "</b> " + hzEscape(w[1]) + ' <span class="en">' + hzEscape(w[2]) + "</span></p>";
    }).join("") : "") +
    (d.sentence ? '<p class="hz-s">' + hzEscape(d.sentence[0]) + "<br>" + hzEscape(d.sentence[1]) + ' <span class="en">' + hzEscape(d.sentence[2]) + "</span></p>" : "");
}

/* ---- Character details: a separate panel on a layer above the cards. It
   opens beside the card that was tapped (right, left, below or above, the
   first that fits) so it never covers that card, only its neighbours. ---- */
var hzPop = null;
var hzPopCard = null;

function hzClosePop() {
  if (!hzPop || hzPop.hidden) return;
  hzPop.hidden = true;
  if (hzPopCard) hzPopCard.classList.remove("is-showing");
  hzPopCard = null;
}

function hzPlacePop() {
  if (!hzPop || hzPop.hidden || !hzPopCard) return;
  if (!hzPopCard.isConnected) { hzClosePop(); return; }
  var gap = 10, margin = 8;
  var vw = document.documentElement.clientWidth, vh = window.innerHeight;
  hzPop.style.left = "0px";
  hzPop.style.top = "0px";
  var card = hzPopCard.getBoundingClientRect();
  var w = hzPop.offsetWidth, h = hzPop.offsetHeight;
  var clampX = function (x) { return Math.max(margin, Math.min(x, vw - w - margin)); };
  var clampY = function (y) { return Math.max(margin, Math.min(y, vh - h - margin)); };
  /* Beside the card the panel fits the window; below it the page scrolls. */
  var x, y, side;
  if (card.right + gap + w + margin <= vw) { side = "right"; x = card.right + gap; y = clampY(card.top); }
  else if (card.left - gap - w - margin >= 0) { side = "left"; x = card.left - gap - w; y = clampY(card.top); }
  else {
    /* No room beside the card (narrow screens): open below it, over the next
       cards, and let the page scroll to it. */
    side = "below"; x = clampX(card.left + (card.width - w) / 2); y = card.bottom + gap;
  }
  hzPop.dataset.side = side;
  hzPop.style.left = Math.round(x + window.scrollX) + "px";
  hzPop.style.top = Math.round(y + window.scrollY) + "px";
}

function hzOpenPop(card) {
  var ch = card.dataset.ch;
  if (!hzPop) {
    hzPop = document.createElement("section");
    hzPop.className = "hz-pop";
    hzPop.setAttribute("role", "dialog");
    hzPop.setAttribute("aria-labelledby", "hz-pop-title");
    hzPop.hidden = true;
    hzPop.innerHTML = '<div class="hz-pop-tab"><span id="hz-pop-title">字的详细信息 <span class="en">Details</span></span>' +
      '<button class="hz-pop-x" type="button" aria-label="关闭 Close">×</button></div><div class="hz-pop-body"></div>';
    document.body.appendChild(hzPop);
    hzPop.querySelector(".hz-pop-x").addEventListener("click", function () {
      var from = hzPopCard;
      hzClosePop();
      if (from) from.querySelector(".hz-stage").focus();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && hzPop && !hzPop.hidden) {
        var from = hzPopCard;
        hzClosePop();
        if (from) from.querySelector(".hz-stage").focus();
      }
    });
    document.addEventListener("pointerdown", function (e) {
      if (!hzPop || hzPop.hidden) return;
      if (hzPop.contains(e.target) || (hzPopCard && hzPopCard.querySelector(".hz-stage").contains(e.target))) return;
      hzClosePop();
    });
    window.addEventListener("resize", hzPlacePop);
  }
  if (hzPopCard && hzPopCard !== card) hzPopCard.classList.remove("is-showing");
  hzPopCard = card;
  card.classList.add("is-showing");
  hzPop.querySelector(".hz-pop-body").innerHTML = hzDetailHtml(ch);
  hzPop.querySelector(".hz-pop-body").scrollTop = 0;
  hzDrawGlyph(hzPop.querySelector(".hz-pop-ch"), hzDisplayChar(ch), 52);
  hzPop.hidden = false;
  hzPlacePop();
  if (hzPop.dataset.side === "below") hzPop.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

/* ---- Messages float over the card (never in its layout), and a finished
   trace is celebrated on a layer above the whole page. ---- */
function hzSay(card, text) {
  var msg = card.querySelector(".hz-msg");
  msg.textContent = text || "";
  msg.classList.toggle("show", Boolean(text));
}

function hzCelebrate(card) {
  var layer = document.getElementById("hz-fx");
  if (!layer) {
    layer = document.createElement("div");
    layer.id = "hz-fx";
    layer.setAttribute("aria-live", "polite");
    document.body.appendChild(layer);
  }
  var box = card.querySelector(".hz-stage").getBoundingClientRect();
  var party = document.createElement("div");
  party.className = "hz-party";
  party.style.left = Math.round(box.left + box.width / 2) + "px";
  party.style.top = Math.round(box.top + box.height / 2) + "px";
  var bits = "";
  for (var i = 0; i < 12; i++) {
    bits += '<i style="--a:' + (i * 30) + 'deg;--d:' + (70 + (i % 3) * 18) + 'px"></i>';
  }
  party.innerHTML = bits + '<b>写对啦！太棒了 <span class="en">You did it!</span></b>';
  layer.appendChild(party);
  setTimeout(function () { party.remove(); }, 2400);
}

function hzCardHtml(ch) {
  var d = HANZI_LIBRARY.entries.get(ch);
  var corner = hzCornerChar(ch);
  var pic = HANZI_LIBRARY.picture(d);
  var picHtml = "";
  if (pic) {
    var imgs = "";
    for (var k = 0; k < pic[1]; k++) imgs += '<img src="' + hzEscape(pic[0]) + '" alt="">';
    picHtml = '<div class="hz-pic' + (pic[1] > 1 ? ' many' : '') + '" role="button" tabindex="0" aria-label="点一下，听 ' + ch + ' 的读音 Tap to hear ' + ch + '">' + imgs + "</div>";
  }
  var count = hzStrokeCount(ch);
  return '<div class="hz-card" data-ch="' + ch + '">' + picHtml +
    '<div class="hz-py" lang="zh-Latn-pinyin">' + hzPinyinHtml(d.py) + "</div>" +
    '<div class="hz-stage" role="button" tabindex="0" aria-haspopup="dialog" aria-label="' + hzDisplayChar(ch) + '：点一下，听读音并看详细信息 Tap to hear it and see details">' +
      '<div class="hz-glyph" aria-hidden="true"></div>' +
      (corner ? '<span class="hz-trad">' + corner + "</span>" : "") +
    "</div>" +
    '<div class="hz-mean en">' + hzEscape(d.en) + "</div>" +
    '<div class="hz-pill">' +
      '<button class="hz-pill-btn hz-play" type="button" data-tip="笔顺 Stroke order" aria-label="笔顺 Stroke order">' + LUCIDE.play + "</button>" +
      '<span class="hz-pill-count" title="' + hzStrokeText(ch) + '" aria-label="' + hzStrokeText(ch) + '">' + count + '<small> 画</small></span>' +
      '<button class="hz-pill-btn hz-quiz" type="button" data-tip="跟着写 Trace it" aria-label="跟着写 Trace it">' + LUCIDE.pencil + "</button>" +
    "</div>" +
    '<p class="hz-msg" aria-live="polite"></p>' +
  "</div>";
}

var hzObserver = null;

function buildHanziCards() {
  var host = document.getElementById("hanzi-groups");
  var group = HANZI_LIBRARY.groups[hzCardGroup.selectedIndex];
  var chars = HANZI_LIBRARY.charactersInGroup(group);
  hzClosePop();
  if (hzObserver) hzObserver.disconnect();
  if (!chars.length) {
    host.textContent = "此主题暂无字卡 · No flashcards in this topic";
    return;
  }
  host.innerHTML = '<div class="hz-grid">' + chars.map(hzCardHtml).join("") + "</div>";
  /* Each card draws its character with Hanzi Writer as it scrolls into view. */
  hzObserver = "IntersectionObserver" in window ? new IntersectionObserver(function (seen) {
    seen.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      hzObserver.unobserve(entry.target);
      hzUseWriter(entry.target);
    });
  }, { rootMargin: "200px" }) : null;
  host.querySelectorAll(".hz-card").forEach(function (card) {
    var ch = card.getAttribute("data-ch");
    var stage = card.querySelector(".hz-stage");
    if (hzObserver) hzObserver.observe(card); else hzUseWriter(card);
    /* Tap the character to hear it and open its details — except while its
       trace quiz is running, when taps belong to tracing. */
    var open = function () {
      if (hzQuizOn[ch]) return;
      hzHear(ch, card);
      if (hzPopCard === card && hzPop && !hzPop.hidden) hzClosePop(); else hzOpenPop(card);
    };
    stage.addEventListener("click", open);
    stage.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); }
    });
    /* Tap the picture to hear the character too. */
    var picEl = card.querySelector(".hz-pic");
    if (picEl) {
      var hear = function () { if (!hzQuizOn[ch]) hzHear(ch, card); };
      picEl.addEventListener("click", hear);
      picEl.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); hear(); }
      });
    }
    card.querySelector(".hz-play").addEventListener("click", function () { hzUseWriter(card, function (writer) { hzPlay(card, ch, writer); }); });
    card.querySelector(".hz-quiz").addEventListener("click", function () {
      if (hzPopCard === card) hzClosePop();
      hzUseWriter(card, function (writer) { hzQuiz(card, ch, writer); });
    });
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
        '<div class="hz-step-py">' + hzPinyinHtml(info.py) + "</div>" +
        '<div class="hz-step-en">' + hzEscape(info.en) + "</div>" +
        '<div class="hz-step-st">' + hzStrokeText(s.ch) + "</div>" +
      "</div>";
    });
    html += "</div>";
  });
  host.innerHTML = html;
  host.querySelectorAll(".hz-step").forEach(function (el) {
    var ch = el.getAttribute("data-ch");
    hzDrawGlyph(el.querySelector(".hz-step-ch"), hzDisplayChar(ch), 44);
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
  delete hzPending[ch];
  card.classList.add("hz-fb");
  var glyph = card.querySelector(".hz-glyph");
  glyph.innerHTML = '<span class="hz-static">' + hzDisplayChar(ch) + "</span>";
  card.querySelector(".hz-play").disabled = true;
  card.querySelector(".hz-quiz").disabled = true;
  hzSay(card, "暂时无法加载这个字的笔顺 · Stroke order is unavailable right now");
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

var hzPending = {};
var hzGlyphCache = {};

/* Draws `char` into `el` with Hanzi Writer's own glyph (the same Kai strokes
   as the big cards), in the element's text colour. Until the strokes arrive,
   or if they cannot load, the element keeps the character as text. Used by
   the evolution tree. */
function hzDrawGlyph(el, char, size) {
  el.textContent = char;
  el.classList.add("hz-glyph-wait");
  if (!hzGlyphCache[char]) {
    hzGlyphCache[char] = hzLoadWriterLibrary().then(function (ready) {
      if (!ready) throw new Error("Hanzi Writer unavailable");
      return HanziWriter.loadCharacterData(char);
    });
    hzGlyphCache[char].catch(function () { delete hzGlyphCache[char]; });
  }
  hzGlyphCache[char].then(function (data) {
    if (!el.isConnected || el.textContent !== char) return;
    el.classList.remove("hz-glyph-wait");
    var color = getComputedStyle(el).color;
    el.textContent = "";
    el.setAttribute("aria-hidden", "true");
    HanziWriter.create(el, char, {
      width: size, height: size, padding: 0, showOutline: false,
      strokeColor: color, renderer: "svg",
      charDataLoader: function (character, complete) { complete(data); }
    });
    el.classList.add("hz-glyph-svg");
  }, function () { el.classList.remove("hz-glyph-wait"); });
}

/* The card's character is always Hanzi Writer's own glyph (its stroke data),
   never a font. `action` (optional) runs once the writer is ready. */
async function hzUseWriter(card, action) {
  var ch = card.dataset.ch;
  if (hzWriters[ch]) {
    if (action) action(hzWriters[ch]);
    return;
  }
  if (action) hzPending[ch] = action;
  if (card.dataset.loading) return;
  card.dataset.loading = "1";
  var libraryReady = await hzLoadWriterLibrary();
  if (!card.isConnected) return;
  if (!libraryReady) { hzFallback(card); return; }
  var glyph = card.querySelector(".hz-glyph");
  var dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  try {
    var data = await HanziWriter.loadCharacterData(hzDisplayChar(ch));
    if (!card.isConnected) return;
    glyph.innerHTML = "";
    var writer = HanziWriter.create(glyph, hzDisplayChar(ch), {
      width: 150, height: 150, padding: 5, showOutline: true,
      strokeColor: dark ? "#e8f0ee" : "#1c2b28",
      radicalColor: null,
      outlineColor: dark ? "#3a4a46" : "#dde6e2",
      highlightColor: dark ? "#fda4af" : "#e11d48",
      drawingColor: dark ? "#fb7185" : "#be123c",
      charDataLoader: function (character, complete) { complete(data); }
    });
    hzWriters[ch] = writer;
    card.classList.add("hz-ready");
    var next = hzPending[ch];
    delete hzPending[ch];
    if (next && document.getElementById("view-hanzi").classList.contains("on")) next(writer);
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

function hzPlay(card, ch, w) {
  hzQuizOn[ch] = false;
  card.classList.remove("is-tracing");
  hzSay(card, "");
  if (w.cancelQuiz) w.cancelQuiz();
  w.showCharacter();
  w.animateCharacter();
}

/* Tracing has no text hints: the faint outline and Hanzi Writer's own stroke
   hints guide the learner, and a finished character is celebrated above the page. */
function hzQuiz(card, ch, w) {
  hzQuizOn[ch] = true;
  card.classList.add("is-tracing");
  hzSay(card, "");
  w.hideCharacter();
  w.quiz({
    showHintAfterMisses: 1,
    highlightOnComplete: true,
    onComplete: function () {
      hzQuizOn[ch] = false;
      card.classList.remove("is-tracing");
      w.showCharacter();
      hzCelebrate(card);
    }
  });
}

function stopHanzi() {
  hzStopAudio();
  hzClosePop();
  hzQuizOn = {};
  hzPending = {};
  document.querySelectorAll(".hz-card").forEach(function (card) {
    card.classList.remove("is-tracing");
    hzSay(card, "");
  });
  for (var ch in hzWriters) {
    try {
      if (hzWriters[ch].cancelQuiz) hzWriters[ch].cancelQuiz();
      hzWriters[ch].showCharacter();
    } catch (e) { /* writer not ready yet */ }
  }
}
