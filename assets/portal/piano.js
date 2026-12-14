/* Piano lessons with Web Audio. Loaded by index.html in order; sections share globals. */
"use strict";

/* ================= Piano =================
   Songs use only the right-hand five-finger position (C D E F G).
   The one note outside it, A (la), is played by sliding the whole
   hand one key right and using the pinky — FINGER_FOR says so.   */
var NOTE_INFO = {
  60: { name: "C", sol: "do", jp: "1" }, 61: { name: "C♯", sol: "升do", jp: "♯1" },
  62: { name: "D", sol: "re", jp: "2" }, 63: { name: "D♯", sol: "升re", jp: "♯2" },
  64: { name: "E", sol: "mi", jp: "3" }, 65: { name: "F", sol: "fa", jp: "4" },
  66: { name: "F♯", sol: "升fa", jp: "♯4" }, 67: { name: "G", sol: "sol", jp: "5" },
  68: { name: "G♯", sol: "升sol", jp: "♯5" }, 69: { name: "A", sol: "la", jp: "6" },
  70: { name: "A♯", sol: "升la", jp: "♯6" }, 71: { name: "B", sol: "si", jp: "7" },
  72: { name: "C", sol: "do", jp: "1" }
};
/* midi -> [finger, hand position] ; hand position = white-key index under the thumb */
var FINGER_FOR = { 60: [1, 0], 62: [2, 0], 64: [3, 0], 65: [4, 0], 67: [5, 0], 69: [5, 1] };
var FINGER_ZH = { 1: "大拇指", 2: "食指", 3: "中指", 4: "无名指", 5: "小指" };
var FINGER_EN = { 1: "thumb", 2: "index finger", 3: "middle finger", 4: "ring finger", 5: "pinky" };

var SONGS = [
  { zh: "玛丽有只小羊羔", en: "Mary Had a Little Lamb", lyrics: null,
    notes: [[64,1],[62,1],[60,1],[62,1],[64,1],[64,1],[64,2],[62,1],[62,1],[62,2],
            [64,1],[67,1],[67,2],
            [64,1],[62,1],[60,1],[62,1],[64,1],[64,1],[64,1],[64,1],[62,1],[62,1],[64,1],[62,1],[60,2]] },
  { zh: "两只老虎", en: "Two Tigers", lyrics: "两只老虎两只老虎跑得快跑得快一只没有眼睛一只没有尾巴真奇怪真奇怪",
    notes: [[60,1],[62,1],[64,1],[60,1],[60,1],[62,1],[64,1],[60,1],[64,1],[65,1],[67,2],[64,1],[65,1],[67,2],
            [67,1],[69,1],[67,1],[65,1],[64,1],[60,1],[67,1],[69,1],[67,1],[65,1],[64,1],[60,1],
            [60,1],[67,1],[60,2],[60,1],[67,1],[60,2]] },
  { zh: "欢乐颂", en: "Ode to Joy", lyrics: null,
    notes: [[64,1],[64,1],[65,1],[67,1],[67,1],[65,1],[64,1],[62,1],[60,1],[60,1],[62,1],[64,1],[64,1],[62,1],[62,2],
            [64,1],[64,1],[65,1],[67,1],[67,1],[65,1],[64,1],[62,1],[60,1],[60,1],[62,1],[64,1],[62,1],[60,1],[60,2]] },
  { zh: "小蜜蜂", en: "Little Bee", lyrics: null,
    notes: [[67,1],[64,1],[64,2],[65,1],[62,1],[62,2],[60,1],[62,1],[64,1],[65,1],[67,1],[67,1],[67,2],
            [67,1],[64,1],[64,2],[65,1],[62,1],[62,2],[60,1],[64,1],[67,1],[67,1],[64,2]] },
  { zh: "小星星", en: "Twinkle Twinkle Little Star", lyrics: "一闪一闪亮晶晶满天都是小星星挂在天上放光明好像许多小眼睛一闪一闪亮晶晶满天都是小星星",
    notes: [[60,1],[60,1],[67,1],[67,1],[69,1],[69,1],[67,2],[65,1],[65,1],[64,1],[64,1],[62,1],[62,1],[60,2],
            [67,1],[67,1],[65,1],[65,1],[64,1],[64,1],[62,2],[67,1],[67,1],[65,1],[65,1],[64,1],[64,1],[62,2],
            [60,1],[60,1],[67,1],[67,1],[69,1],[69,1],[67,2],[65,1],[65,1],[64,1],[64,1],[62,1],[62,1],[60,2]] }
];

var keyEls = {};
var fingerEls = {};
var handEl = document.getElementById("hand");
var demoBtn = document.getElementById("btn-demo");
var P = { song: 0, idx: 0, playing: false, finished: false, lock: false, timer: null };
var BEAT = 540;

/* ----- sound (Web Audio, created on first tap) ----- */
var actx = null, masterGain = null;
/* iOS: Web Audio defaults to the ringer/ambient channel, so the
   hardware silent switch mutes the piano even at full volume,
   while <audio> media keeps playing. Routing the page to the
   media (playback) channel makes the piano sound with the
   switch on. iOS 17+ has an official API for this; older iOS
   falls back to a short silent <audio> play inside the same
   tap, which promotes the session. */
var audioSessionSet = false;
function setPlaybackSession() {
  if (audioSessionSet) return;
  audioSessionSet = true;
  try {
    if (navigator.audioSession) { navigator.audioSession.type = "playback"; return; }
  } catch (e) { /* fall through to legacy unlock */ }
  try {
    var el = document.createElement("audio");
    el.src = "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";
    var p = el.play();
    if (p && p.catch) p.catch(function () {});
  } catch (e2) {}
}
/* Set it on the very first tap anywhere on the page, not only
   on a piano key: demo notes are scheduled from timers, which
   no longer count as a user gesture on iOS. */
document.addEventListener("pointerdown", setPlaybackSession, { capture: true });
document.addEventListener("click", setPlaybackSession, { capture: true });
function ensureAudio() {
  setPlaybackSession();
  if (!actx) {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    actx = new AC();
    masterGain = actx.createGain();
    masterGain.gain.value = .8;
    masterGain.connect(actx.destination);
  }
  if (actx.state === "suspended") actx.resume();
  return actx;
}
function tone(midi, durSec) {
  var ctx = ensureAudio();
  if (!ctx) return;
  var t = ctx.currentTime;
  var f = 440 * Math.pow(2, (midi - 69) / 12);
  var len = Math.max(.85, durSec || 1);
  var g = ctx.createGain();
  var o1 = ctx.createOscillator(); o1.type = "triangle"; o1.frequency.value = f;
  var o2 = ctx.createOscillator(); o2.type = "sine"; o2.frequency.value = f * 2;
  var g2 = ctx.createGain(); g2.gain.value = .16;
  o1.connect(g); o2.connect(g2); g2.connect(g); g.connect(masterGain);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(.5, t + .012);
  g.gain.exponentialRampToValueAtTime(.0008, t + len);
  o1.start(t); o2.start(t);
  o1.stop(t + len + .1); o2.stop(t + len + .1);
}

/* ----- key / finger visuals: a pressed key lights up, then restores ----- */
function keyDown(midi) { var el = keyEls[midi]; if (el) el.classList.add("active"); }
function keyUp(midi) { var el = keyEls[midi]; if (el) el.classList.remove("active"); }
function pressNoteVisual(midi, ms) {
  keyDown(midi);
  setTimeout(function () { keyUp(midi); }, ms);
}
function pressFinger(f) {
  var g = fingerEls[f];
  if (!g) return;
  g.classList.add("press");
  setTimeout(function () { g.classList.remove("press"); }, 240);
}
function setAim(f) {
  for (var k in fingerEls) fingerEls[k].classList.toggle("aim", +k === f);
  document.querySelectorAll("#fguide .fchip").forEach(function (c) {
    c.classList.toggle("on", +c.getAttribute("data-f") === f);
  });
}

/* ----- keyboard ----- */
(function buildKb() {
  var kb = document.getElementById("kb");
  [60, 62, 64, 65, 67, 69, 71, 72].forEach(function (m) {
    var inf = NOTE_INFO[m], ff = FINGER_FOR[m];
    var b = document.createElement("button");
    b.className = "wkey";
    b.setAttribute("data-midi", m);
    b.setAttribute("aria-label", inf.name + " " + inf.sol);
    b.innerHTML = '<span class="klabel">' +
      (ff ? '<span class="kfinger">' + ff[0] + "</span>" : "") +
      '<span class="kname">' + inf.name + '</span><span class="ksol">' + inf.sol + "</span></span>";
    kb.appendChild(b);
    keyEls[m] = b;
  });
  [[61, 0], [63, 1], [66, 3], [68, 4], [70, 5]].forEach(function (pair) {
    var m = pair[0];
    var b = document.createElement("button");
    b.className = "bkey";
    b.setAttribute("data-midi", m);
    b.style.left = "calc(" + (pair[1] + 1) * 12.5 + "% - 3.8%)";
    b.setAttribute("aria-label", NOTE_INFO[m].name);
    kb.appendChild(b);
    keyEls[m] = b;
  });
  kb.querySelectorAll("button").forEach(function (btn) {
    var m = +btn.getAttribute("data-midi");
    btn.addEventListener("pointerdown", function (e) {
      e.preventDefault();
      keyDown(m);
      onUserKey(m);
    });
    ["pointerup", "pointerleave", "pointercancel"].forEach(function (ev) {
      btn.addEventListener(ev, function () { keyUp(m); });
    });
    btn.addEventListener("click", function (e) {
      if (e.detail === 0) { /* keyboard activation */
        keyDown(m); onUserKey(m);
        setTimeout(function () { keyUp(m); }, 250);
      }
    });
  });
  window.addEventListener("pointerup", function () {
    for (var m in keyEls) keyEls[m].classList.remove("active");
  });
  document.querySelectorAll("#hand .finger").forEach(function (g) {
    fingerEls[g.getAttribute("data-f")] = g;
  });
})();

/* ----- finger guide chips ----- */
(function buildGuide() {
  var guide = document.getElementById("fguide");
  var rows = [
    [1, "C · do"], [2, "D · re"], [3, "E · mi"], [4, "F · fa"], [5, "G · sol"]
  ];
  rows.forEach(function (r) {
    var d = document.createElement("div");
    d.className = "fchip";
    d.setAttribute("data-f", r[0]);
    d.innerHTML = '<span class="fnum-c">' + r[0] + "</span>" + FINGER_ZH[r[0]] +
      ' <span class="en" style="font-size:.8rem;color:var(--ink-soft)">' + FINGER_EN[r[0]] + '</span><span class="fk">' + r[1] + "</span>";
    guide.appendChild(d);
  });
})();

/* ----- song picker ----- */
(function buildSongs() {
  var grid = document.getElementById("song-grid");
  SONGS.forEach(function (s, i) {
    var seen = {}, uniq = 0;
    s.notes.forEach(function (n) { if (!seen[n[0]]) { seen[n[0]] = true; uniq++; } });
    var b = document.createElement("button");
    b.className = "song-btn";
    b.innerHTML = "<h4>" + s.zh + '<span class="en">' + s.en + "</span></h4>" +
      "<p>" + s.notes.length + " 个音 · 只用 " + uniq + " 个键<br><span class=\"en\">" +
      s.notes.length + " notes · " + uniq + " keys</span></p>";
    b.addEventListener("click", function () { loadSong(i); });
    grid.appendChild(b);
  });
})();

function curSong() { return SONGS[P.song]; }
function noteAt(i) {
  var s = curSong(), raw = s.notes[i];
  var inf = NOTE_INFO[raw[0]];
  var ff = FINGER_FOR[raw[0]] || [0, 0];
  return { m: raw[0], b: raw[1], inf: inf, f: ff[0], hp: ff[1],
           label: s.lyrics ? s.lyrics.charAt(i) : inf.sol };
}

function buildStrip() {
  var strip = document.getElementById("p-strip");
  strip.innerHTML = "";
  curSong().notes.forEach(function (raw, i) {
    var n = noteAt(i);
    var c = document.createElement("button");
    c.className = "chip";
    c.style.flexGrow = raw[1];
    c.setAttribute("aria-label", "第 " + (i + 1) + " 个音 " + n.inf.name);
    c.innerHTML = '<span class="cj">' + n.inf.jp + '</span><span class="ct">' + n.label + "</span>";
    c.addEventListener("click", function () {
      stopDemo(false);
      P.finished = false;
      P.idx = i;
      renderNote(i);
    });
    strip.appendChild(c);
  });
}

function renderNote(i) {
  var s = curSong(), n = noteAt(i);
  document.getElementById("p-song").innerHTML = "《" + s.zh + "》" + '<span class="en">' + s.en + "</span>";
  document.getElementById("p-prog").textContent = "第 " + (i + 1) + " / " + s.notes.length + " 个音 · Note " + (i + 1) + " of " + s.notes.length;
  document.getElementById("p-bar").style.width = (i / s.notes.length * 100) + "%";
  handEl.style.left = (n.hp * 12.5) + "%";
  setAim(n.f);
  var lyr = document.getElementById("nn-lyric");
  if (s.lyrics) { lyr.hidden = false; lyr.textContent = n.label; } else { lyr.hidden = true; }
  document.getElementById("nn-jp").textContent = n.inf.jp;
  document.getElementById("nn-name").textContent = n.inf.sol + " · " + n.inf.name + " 键";
  document.getElementById("nn-finger").textContent = n.f + " 指 · " + FINGER_ZH[n.f] + " " + FINGER_EN[n.f];
  document.querySelectorAll("#p-strip .chip").forEach(function (c, ci) {
    c.classList.toggle("done", ci < i);
    c.classList.toggle("cur", ci === i);
  });
  for (var m in keyEls) keyEls[m].classList.remove("target");
  if (!P.playing) keyEls[n.m].classList.add("target");
  var hint = document.getElementById("p-hint");
  if (n.hp === 1) {
    hint.innerHTML = "这个音是 la：把小手向右移一格，用小指（5 指）弹。<span class=\"en\">For la, slide your hand one key to the right and use your pinky.</span>";
  } else {
    hint.innerHTML = "跟着小手弹：点一点发亮的琴键。<span class=\"en\">Follow the hand — tap the glowing key.</span>";
  }
}

function renderFinish() {
  var s = curSong();
  document.getElementById("p-prog").textContent = "全部弹完 · All done";
  document.getElementById("p-bar").style.width = "100%";
  handEl.style.left = "0%";
  setAim(0);
  for (var m in keyEls) keyEls[m].classList.remove("target");
  document.querySelectorAll("#p-strip .chip").forEach(function (c) {
    c.classList.remove("cur");
    c.classList.add("done");
  });
  var lyr = document.getElementById("nn-lyric");
  lyr.hidden = false;
  lyr.innerHTML = LUCIDE.starFill;
  document.getElementById("nn-jp").innerHTML = LUCIDE.starFill;
  document.getElementById("nn-name").textContent = "弹完啦，真棒！";
  document.getElementById("nn-finger").textContent = "你弹完了《" + s.zh + "》· You finished the song!";
  document.getElementById("p-hint").innerHTML = "想再弹一遍就点「从头来」，也可以换一首歌试试。<span class=\"en\">Tap Restart to play it again, or pick another song.</span>";
}

function advance(delay) {
  if (P.lock) return;
  P.lock = true;
  setTimeout(function () {
    P.lock = false;
    P.idx++;
    if (P.idx >= curSong().notes.length) { P.finished = true; renderFinish(); }
    else renderNote(P.idx);
  }, delay);
}

function onUserKey(midi) {
  tone(midi, 1);
  if (P.playing || P.finished || P.lock) return;
  var n = noteAt(P.idx);
  if (midi === n.m) {
    pressFinger(n.f);
    keyEls[midi].classList.remove("target");
    advance(300);
  } else {
    var got = NOTE_INFO[midi];
    document.getElementById("p-hint").innerHTML =
      "这是 " + got.name + "（" + got.sol + "）～ 我们要找的是 " + n.inf.name + "（" + n.inf.sol + "），再试试发亮的键。" +
      "<span class=\"en\">That's " + got.name + " — we're looking for " + n.inf.name + ". Try the glowing key.</span>";
  }
}

/* ----- demo playback ----- */
function setDemoBtn() {
  demoBtn.innerHTML = P.playing ? LUCIDE.square + " 停止示范 <span class=\"en\">Stop</span>" : LUCIDE.play + " 播放示范 <span class=\"en\">Play demo</span>";
}
function stopDemo(done) {
  if (P.timer) { clearTimeout(P.timer); P.timer = null; }
  if (!P.playing) return;
  P.playing = false;
  setDemoBtn();
  if (done) { P.finished = true; renderFinish(); }
  else if (!P.finished) {
    if (P.idx >= curSong().notes.length) P.idx = curSong().notes.length - 1;
    renderNote(P.idx);
  }
}
function demoStep() {
  if (!P.playing) return;
  if (P.idx >= curSong().notes.length) { stopDemo(true); return; }
  renderNote(P.idx);
  var n = noteAt(P.idx);
  var idxNow = P.idx;
  P.timer = setTimeout(function () {
    if (!P.playing) return;
    pressFinger(n.f);
    pressNoteVisual(n.m, Math.min(520, n.b * BEAT * .92));
    tone(n.m, n.b * BEAT / 1000 + .4);
    P.idx = idxNow + 1;
    P.timer = setTimeout(demoStep, n.b * BEAT);
  }, 200);
}
function startDemo() {
  ensureAudio();
  if (P.finished || P.idx >= curSong().notes.length) { P.idx = 0; P.finished = false; }
  P.playing = true;
  setDemoBtn();
  for (var m in keyEls) keyEls[m].classList.remove("target");
  demoStep();
}
demoBtn.addEventListener("click", function () {
  if (P.playing) stopDemo(false); else startDemo();
});

document.getElementById("btn-next").addEventListener("click", function () {
  stopDemo(false);
  if (P.finished) { P.finished = false; P.idx = 0; renderNote(0); return; }
  var n = noteAt(P.idx);
  renderNote(P.idx);
  pressFinger(n.f);
  pressNoteVisual(n.m, 430);
  tone(n.m, 1);
  advance(450);
});
document.getElementById("btn-prev").addEventListener("click", function () {
  stopDemo(false);
  P.finished = false;
  if (P.idx > 0) P.idx--;
  renderNote(P.idx);
});
document.getElementById("btn-restart").addEventListener("click", function () {
  stopDemo(false);
  P.finished = false;
  P.idx = 0;
  renderNote(0);
});

function loadSong(i) {
  stopDemo(false);
  P.song = i;
  P.idx = 0;
  P.finished = false;
  document.querySelectorAll("#song-grid .song-btn").forEach(function (b, bi) {
    b.classList.toggle("active", bi === i);
  });
  buildStrip();
  renderNote(0);
}
loadSong(0);
