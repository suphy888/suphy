/* Multiplication page in the portal (view-multiplication): tables, chants, 3D chip tower and quizzes.
   Loaded by index.html after core.js; queries stay inside the view so they never touch other pages. */
(function(){
  "use strict";
  var view = document.getElementById("view-multiplication");

  /* Lucide icons (inline SVG, no CDN) used by the script below. */
  var LUCIDE = {
    play: '<svg class="lucide lucide-play" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z" /> </svg>',
    pause: '<svg class="lucide lucide-pause" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <rect x="14" y="3" width="5" height="18" rx="1" /> <rect x="5" y="3" width="5" height="18" rx="1" /> </svg>',
    eye: '<svg class="lucide lucide-eye" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" /> <circle cx="12" cy="12" r="3" /> </svg>',
    eyeOff: '<svg class="lucide lucide-eye-off" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.8 10.8 0 0 1-1.444 2.49" /> <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" /> <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" /> <path d="m2 2 20 20" /> </svg>',
    layers: '<svg class="lucide lucide-layers" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z" /> <path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12" /> <path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17" /> </svg>',
    volumeX: '<svg class="lucide lucide-volume-x" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="M11 4.702a.7.7 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.7.7 0 0 0 11 19.298z" /> <path d="m16.5 14.5 5-5" /> <path d="m16.5 9.5 5 5" /> </svg>',
    repeat: '<svg class="lucide lucide-repeat" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="m17 2 4 4-4 4" /> <path d="M3 11v-1a4 4 0 0 1 4-4h14" /> <path d="m7 22-4-4 4-4" /> <path d="M21 13v1a4 4 0 0 1-4 4H3" /> </svg>',
    loaderCircle: '<svg class="lucide lucide-loader-circle" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="M21 12a9 9 0 1 1-6.219-8.56" /> </svg>',
    partyPopper: '<svg class="lucide lucide-party-popper" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="M10 2.015a3 3 0 0 1 .836 3.216" /> <path d="M14.53 8.849c0-.798.37-1.596 1.755-1.596 1.126 0 1.855-.515 1.855-1.684C18.153 2.948 20.6 2 22 2" /> <path d="M15 2h.01" /> <path d="M21 16h.01" /> <path d="M22 11.764a3 3 0 0 0-4.246.247" /> <path d="M22 7h.01" /> <path d="M3.828 15.828 8.13 20.13" /> <path d="m5.46 11.462 7.001 7" /> <path d="M6 3h.01" /> <path d="M6.591 8.465a1 1 0 0 1 1.585-.249l7.595 7.454a1 1 0 0 1-.341 1.646l-12.134 4.68A1 1 0 0 1 2 20.713L6.54 8.579z" /> </svg>',
    timer: '<svg class="lucide lucide-timer" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <line x1="10" x2="14" y1="2" y2="2" /> <line x1="12" x2="15" y1="14" y2="11" /> <circle cx="12" cy="14" r="8" /> </svg>',
    trophy: '<svg class="lucide lucide-trophy" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="M10 14.66V17a1 1 0 0 1-1 1 2 2 0 0 0-2 2v2" /> <path d="M14 14.66V17a1 1 0 0 0 1 1 2 2 0 0 1 2 2v2" /> <path d="M17.916 10H19.5A2.5 2.5 0 0 0 22 7.5V5a1 1 0 0 0-1-1h-3" /> <path d="M4 22h16" /> <path d="M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z" /> <path d="M6.084 10H4.5A2.5 2.5 0 0 1 2 7.5V5a1 1 0 0 1 1-1h3" /> </svg>',
    star: '<svg class="lucide lucide-star" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z" /> </svg>',
    starFill: '<svg class="lucide lucide-star" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z" /> </svg>'
  };

  /* Canvas text uses the site font chosen in 「全局外观」 (assets/theme.css). */
  function uiFont(){
    return getComputedStyle(document.documentElement).getPropertyValue("--font-ui").trim() || "sans-serif";
  }

  /* ---------- number words ---------- */
  var CN_DIGIT = ["零","一","二","三","四","五","六","七","八","九"];
  var EN_SMALL = ["zero","one","two","three","four","five","six","seven","eight","nine","ten","eleven","twelve","thirteen","fourteen","fifteen","sixteen","seventeen","eighteen","nineteen"];
  var EN_TENS = ["","","twenty","thirty","forty","fifty","sixty","seventy","eighty","ninety"];

  function cnNum(n){
    if(n < 10) return CN_DIGIT[n];
    if(n === 10) return "十";
    if(n < 20) return "十" + CN_DIGIT[n - 10];
    if(n < 100){
      var t = Math.floor(n / 10), r = n % 10;
      return CN_DIGIT[t] + "十" + (r ? CN_DIGIT[r] : "");
    }
    var h = Math.floor(n / 100), rem = n % 100;
    var s = CN_DIGIT[h] + "百";
    if(rem === 0) return s;
    if(rem < 10) return s + "零" + CN_DIGIT[rem];
    if(rem < 20) return s + "一" + cnNum(rem);
    return s + cnNum(rem);
  }
  function enNum(n){
    if(n < 20) return EN_SMALL[n];
    if(n < 100){
      var t = Math.floor(n / 10), r = n % 10;
      return EN_TENS[t] + (r ? "-" + EN_SMALL[r] : "");
    }
    var h = Math.floor(n / 100), rem = n % 100;
    return EN_SMALL[h] + " hundred" + (rem ? " " + enNum(rem) : "");
  }
  function cap(s){ return s.charAt(0).toUpperCase() + s.slice(1); }

  /* Traditional short chant, e.g. 三四十二 / 二三得六 */
  function chant(a, b){
    var p = a * b, head = CN_DIGIT[a] + CN_DIGIT[b];
    if(p < 10) return head + "得" + CN_DIGIT[p];
    if(p === 10) return head + "一十";
    return head + cnNum(p);
  }
  function fullCN(a, b){
    return cnNum(a) + "乘" + cnNum(b) + "等于" + cnNum(a * b);
  }
  var EN_PLURAL = {one:"ones", two:"twos", three:"threes", four:"fours", five:"fives", six:"sixes", seven:"sevens", eight:"eights", nine:"nines",
    ten:"tens", eleven:"elevens", twelve:"twelves", thirteen:"thirteens", fourteen:"fourteens", fifteen:"fifteens", sixteen:"sixteens", seventeen:"seventeens", eighteen:"eighteens", nineteen:"nineteens"};
  /* Display chant: traditional short form inside 9x9; combos involving
     10-19 have no traditional short chant, so use the full sentence. */
  function chantText(a, b){
    if(a <= 9 && b <= 9) return chant(a, b);
    return fullCN(a, b);
  }
  /* Pre-recorded chant and English audio covers every combo up to 19x19.
     The Chinese full-sentence recording only exists within 9x9; for combos
     involving 10-19 the chant text IS the full sentence, so the detail page
     plays the chant file instead of a separate full file. */
  function hasAudio(a, b){ return true; }
  function hasFullCN(a, b){ return a <= 9 && b <= 9; }
  /* Short chant form, e.g. "Three fours are twelve" (singular: "One four is four") */
  function fullEN(a, b){
    if(a === 1) return cap(enNum(a)) + " " + enNum(b) + " is " + enNum(a * b);
    return cap(enNum(a)) + " " + EN_PLURAL[enNum(b)] + " are " + enNum(a * b);
  }
  function questionEN(a, b){
    if(a === 1) return cap(enNum(a)) + " " + enNum(b) + " is ?";
    return cap(enNum(a)) + " " + EN_PLURAL[enNum(b)] + " are ?";
  }

  /* ---------- speech ---------- */
  /* Both languages ship as pre-recorded audio files. The read-aloud text is
     fixed, and device speechSynthesis is unreliable here: many phones and
     tablets have no matching voice installed (or block it in an in-app
     webview), so the utterance plays silence. One recording plays at a time. */
  var cnAudio = null;
  var songFile = null, songBtn = null;
  function resetSongBtn(){
    if(songBtn) songBtn.innerHTML = SPEAK_ICON + " 播放音频 · Play";
    songFile = null; songBtn = null;
  }
  function playAudio(file, onEnded){
    try{
      resetSongBtn();
      if(cnAudio){ cnAudio.pause(); cnAudio.onended = null; }
      cnAudio = new Audio("/media/" + file);
      if(onEnded) cnAudio.onended = onEnded;
      var p = cnAudio.play();
      if(p && p.catch) p.catch(function(){ if(onEnded) onEnded(); });
    }catch(e){ if(onEnded) onEnded(); }
  }
  function playCN(kind, a, b, onEnded){
    playAudio(kind + "-" + a + "-" + b + ".mp3", onEnded);
  }
  function playEN(a, b, onEnded){
    playAudio("en-" + a + "-" + b + ".mp3", onEnded);
  }
  var SPEAK_ICON = '<svg class="lucide lucide-volume-2" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"> <path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z" /> <path d="M16 9a5 5 0 0 1 0 6" /> <path d="M19.364 18.364a9 9 0 0 0 0-12.728" /> </svg>';

  /* Sing Along cards: each song card's play button streams that episode's
     audio from R2 through the same single-player path as the chants, so
     starting a song stops whatever was playing before. Tapping the same
     song again pauses it (tap once more to resume where it left off);
     starting another song, or a chant, stops it and resets its button. */
  view.querySelectorAll("[data-song]").forEach(function(btn){
    btn.addEventListener("click", function(){
      var file = btn.getAttribute("data-song");
      if(songFile === file && cnAudio && !cnAudio.paused && !cnAudio.ended){
        cnAudio.pause();
        btn.innerHTML = SPEAK_ICON + " " + LUCIDE.play + " 继续播放 · Resume";
        return;
      }
      if(songFile === file && cnAudio && cnAudio.paused && !cnAudio.ended){
        cnAudio.play();
        btn.innerHTML = SPEAK_ICON + " " + LUCIDE.pause + " 暂停 · Pause";
        return;
      }
      playAudio(file, function(){ resetSongBtn(); });
      songFile = file; songBtn = btn;
      btn.innerHTML = SPEAK_ICON + " " + LUCIDE.pause + " 暂停 · Pause";
    });
  });

  /* ---------- tabs ---------- */
  var tabBtns = view.querySelectorAll(".tab-btn");
  function showTab(name){
    tabBtns.forEach(function(b){ b.setAttribute("aria-selected", b.dataset.tab === name ? "true" : "false"); });
    view.querySelectorAll("section.mul-panel").forEach(function(p){ p.classList.toggle("active", p.id === "panel-" + name); });
    window.scrollTo({top: 0, behavior: "smooth"});
    if(name === "towers") ensureTowers();
  }
  tabBtns.forEach(function(b){ b.addEventListener("click", function(){ showTab(b.dataset.tab); }); });

  /* ---------- practice ranges ----------
     One entry per button in the range switch at the top. Rows are the
     first factor (down the left side of the table, and the chant
     picker); columns are the second factor. The table, chants, quiz
     and 3D towers all follow the selected range. To add a range —
     e.g. 11-19 x 11-19 — add one entry here; nothing else changes. */
  var RANGES = [
    { id: "classic", label: "9 × 9", sub: "九九表 · Classic",
      rows: [1, 9], cols: [1, 9], learnDefault: 7,
      easyRows: [1, 5], easyCols: [1, 5],
      quizEasy: "1 – 5 的乘法 · Tables 1–5",
      quizFull: "1 – 9 的乘法 · Tables 1–9",
      quizHard: "1 – 9 + 计时 · Tables 1–9, timed!" },
    { id: "bigrows", label: "11–19 × 1–9", sub: "两位数 × 一位数 · 2-digit × 1-digit",
      rows: [11, 19], cols: [1, 9], learnDefault: 12,
      easyRows: [11, 19], easyCols: [1, 5],
      quizEasy: "11–19 × 1–5 · Rows 11–19, ×1–5",
      quizFull: "11–19 × 1–9 · Rows 11–19, ×1–9",
      quizHard: "11–19 × 1–9 + 计时 · Rows 11–19, ×1–9, timed!" },
    { id: "all", label: "19 × 19", sub: "大汇总 · Everything",
      rows: [1, 19], cols: [1, 19], learnDefault: 7,
      easyRows: [1, 9], easyCols: [1, 9],
      quizEasy: "1 – 9 的乘法 · Tables 1–9",
      quizFull: "1 – 19 的乘法 · Tables 1–19",
      quizHard: "1 – 19 + 计时 · Tables 1–19, timed!" }
  ];
  var range = RANGES[0];
  function seq(lo, hi){ var out = []; for(var i = lo; i <= hi; i++) out.push(i); return out; }
  var rowsArr = seq(range.rows[0], range.rows[1]);
  var colsArr = seq(range.cols[0], range.cols[1]);

  /* ---------- 3D chip towers ---------- */
  /* The flat table becomes a platform; every cell holds a stack of chip
     cylinders and the stack height IS the product, so the growth of the
     numbers is visible as towers rising towards the far corner. All chips
     live in one InstancedMesh (2,025 chips at 9x9, 36,100 at 19x19).
     Three.js (same-origin copy) loads the first time the towers tab opens;
     if it fails, the panel shows a fallback note instead of breaking the page. */
  var REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var towerState = {
    built: false, failed: false,
    renderer: null, scene: null, camera: null, group: null,
    chips: null, ring: null, pickA: [], pickB: [],
    theta: -0.7, phi: 0.92, radius: 24,
    tTheta: -0.7, tPhi: 0.92, tRadius: 24, defRadius: 24,
    autoRotate: !REDUCED_MOTION, dragging: false,
    growStart: 0, _w: 0, _h: 0, dim: 9
  };
  var towerWrap = document.getElementById("towerWrap");
  var towerReadout = document.getElementById("towerReadout");
  var rotToggle = document.getElementById("rotToggle");
  rotToggle.setAttribute("aria-pressed", towerState.autoRotate ? "true" : "false");
  rotToggle.addEventListener("click", function(){
    towerState.autoRotate = !towerState.autoRotate;
    rotToggle.setAttribute("aria-pressed", towerState.autoRotate ? "true" : "false");
  });
  document.getElementById("viewReset").addEventListener("click", function(){
    towerState.tTheta = -0.7;
    towerState.tPhi = 0.92;
    towerState.tRadius = towerState.defRadius;
  });

  function cellX(b){ return -colsArr.length / 2 + colsArr.indexOf(b) + 0.5; }
  function cellZ(a){ return -rowsArr.length / 2 + rowsArr.indexOf(a) + 0.5; }
  function clampRadius(r){
    var d = towerState.dim || 9;
    return Math.max(d * 0.85, Math.min(d * 3.6 + 10, r));
  }

  /* Chip colour by product size: teal -> green -> sun -> orange -> coral */
  var TOWER_PALETTE = [[14,149,148],[47,180,87],[255,183,3],[255,138,61],[255,107,74]];
  function towerColor(t){
    var x = Math.max(0, Math.min(1, t)) * (TOWER_PALETTE.length - 1);
    var i = Math.min(TOWER_PALETTE.length - 2, Math.floor(x)), f = x - i;
    var c1 = TOWER_PALETTE[i], c2 = TOWER_PALETTE[i + 1];
    return new THREE.Color(
      (c1[0] + (c2[0] - c1[0]) * f) / 255,
      (c1[1] + (c2[1] - c1[1]) * f) / 255,
      (c1[2] + (c2[2] - c1[2]) * f) / 255);
  }

  function makeNumSprite(n, dark){
    var c = document.createElement("canvas");
    c.width = c.height = 128;
    var g = c.getContext("2d");
    g.beginPath(); g.arc(64, 64, 54, 0, Math.PI * 2);
    g.fillStyle = dark ? "#173d3c" : "#d9f2f1"; g.fill();
    g.lineWidth = 6; g.strokeStyle = dark ? "#2ec4c3" : "#0e9594"; g.stroke();
    g.fillStyle = dark ? "#eef7f4" : "#0a7372";
    g.font = "700 60px " + uiFont();
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(String(n), 64, 68);
    var tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    var sp = new THREE.Sprite(new THREE.SpriteMaterial({map: tex, transparent: true}));
    sp.scale.set(0.95, 0.95, 1);
    return sp;
  }

  var threeLoading = null;
  function loadThree(){
    if(window.THREE) return Promise.resolve();
    if(!threeLoading) threeLoading = new Promise(function(resolve, reject){
      var script = document.createElement("script");
      script.src = "/assets/vendor/three-0.128.0.min.js";
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
    return threeLoading;
  }
  function ensureTowers(){
    if(towerState.failed) return;
    if(towerState.built){ resizeTower(); return; }
    if(!window.THREE){
      loadThree().then(function(){
        if(!window.THREE) throw new Error("three.js did not load");
        ensureTowers();
      }).catch(function(){
        towerState.failed = true;
        document.getElementById("towerFallback").classList.remove("hidden");
      });
      return;
    }
    try{
      initTowers();
      towerState.built = true;
      buildTowers();
      resizeTower();
    }catch(e){
      towerState.failed = true;
      document.getElementById("towerFallback").classList.remove("hidden");
    }
  }

  // The platform colour follows light/dark, so rebuild the towers after a switch.
  window.addEventListener("suphy:color-mode", function(){ if(towerState.built) buildTowers(); });

  function initTowers(){
    var renderer = new THREE.WebGLRenderer({antialias: true, alpha: true});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.domElement.setAttribute("aria-label", "3D 乘法筹码塔：拖动可以旋转视角 · 3D chip towers: drag to spin the view");
    towerWrap.appendChild(renderer.domElement);
    towerState.renderer = renderer;
    towerState.scene = new THREE.Scene();
    towerState.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 600);
    towerState.scene.add(new THREE.HemisphereLight(0xffffff, 0x9db8ad, 0.95));
    var sun = new THREE.DirectionalLight(0xffffff, 0.75);
    sun.position.set(18, 30, 12);
    towerState.scene.add(sun);
    var fill = new THREE.DirectionalLight(0xffffff, 0.25);
    fill.position.set(-14, 10, -16);
    towerState.scene.add(fill);
    var ring = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.58, 40),
      new THREE.MeshBasicMaterial({color: 0xff6b4a, side: THREE.DoubleSide, transparent: true, opacity: 0.95})
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    ring.visible = false;
    towerState.ring = ring;
    towerState.scene.add(ring);
    wireTowerControls(renderer.domElement);
    requestAnimationFrame(towerLoop);
  }

  function buildTowers(){
    var scene = towerState.scene;
    if(towerState.group){
      scene.remove(towerState.group);
      towerState.group.traverse(function(o){
        if(o.geometry) o.geometry.dispose();
        if(o.material){
          (Array.isArray(o.material) ? o.material : [o.material]).forEach(function(mt){
            if(mt.map) mt.map.dispose();
            mt.dispose();
          });
        }
      });
    }
    var group = new THREE.Group();
    towerState.group = group;
    scene.add(group);
    var dark = document.documentElement.dataset.theme === "dark";
    var nR = rowsArr.length, nC = colsArr.length;
    var dim = Math.max(nR, nC);
    var maxP = range.rows[1] * range.cols[1]; /* biggest row value × biggest column value */
    towerState.dim = dim;

    /* platform block */
    var plat = new THREE.Mesh(
      new THREE.BoxGeometry(nC + 0.7, 0.7, nR + 0.7),
      new THREE.MeshStandardMaterial({color: dark ? 0x0d4f4e : 0x0e9594, roughness: 0.85})
    );
    plat.position.y = -0.36;
    group.add(plat);

    /* platform top: grid lines and product numbers on a canvas texture */
    var cv = document.createElement("canvas");
    cv.width = cv.height = 2048;
    var g = cv.getContext("2d");
    g.fillStyle = dark ? "#203632" : "#f7faf9";
    g.fillRect(0, 0, 2048, 2048);
    var innerW = 2048 * nC / (nC + 0.7), innerH = 2048 * nR / (nR + 0.7);
    var offX = (2048 - innerW) / 2, offY = (2048 - innerH) / 2;
    var cellW = innerW / nC, cellH = innerH / nR;
    var ri, ci, i;
    g.fillStyle = dark ? "rgba(255,197,61,.16)" : "rgba(255,183,3,.16)";
    for(ri = 0; ri < nR; ri++) for(ci = 0; ci < nC; ci++){
      if(rowsArr[ri] === colsArr[ci]) g.fillRect(offX + ci * cellW, offY + ri * cellH, cellW, cellH);
    }
    g.strokeStyle = dark ? "#2d4741" : "#d9e6e1";
    g.lineWidth = 3;
    for(i = 0; i <= nC; i++){
      g.beginPath(); g.moveTo(offX + i * cellW, offY); g.lineTo(offX + i * cellW, offY + innerH); g.stroke();
    }
    for(i = 0; i <= nR; i++){
      g.beginPath(); g.moveTo(offX, offY + i * cellH); g.lineTo(offX + innerW, offY + i * cellH); g.stroke();
    }
    g.fillStyle = dark ? "#87a29b" : "#7d968f";
    g.font = "700 " + Math.round(Math.min(cellW, cellH) * 0.42) + "px " + uiFont();
    g.textAlign = "center"; g.textBaseline = "middle";
    for(ri = 0; ri < nR; ri++) for(ci = 0; ci < nC; ci++){
      g.fillText(String(rowsArr[ri] * colsArr[ci]), offX + (ci + 0.5) * cellW, offY + (ri + 0.5) * cellH);
    }
    var topTex = new THREE.CanvasTexture(cv);
    topTex.encoding = THREE.sRGBEncoding;
    topTex.anisotropy = 4;
    var top = new THREE.Mesh(
      new THREE.PlaneGeometry(nC + 0.7, nR + 0.7),
      new THREE.MeshStandardMaterial({map: topTex, roughness: 0.9})
    );
    top.rotation.x = -Math.PI / 2;
    top.position.y = 0.002;
    group.add(top);

    /* factor numbers floating along the front (columns) and left (rows) edges */
    colsArr.forEach(function(v){
      var sFront = makeNumSprite(v, dark);
      sFront.position.set(cellX(v), 0.1, nR / 2 + 1.15);
      group.add(sFront);
    });
    rowsArr.forEach(function(v){
      var sLeft = makeNumSprite(v, dark);
      sLeft.position.set(-nC / 2 - 1.15, 0.1, cellZ(v));
      group.add(sLeft);
    });

    /* the chips: one instanced cylinder per chip, stack height = product */
    var sumR = 0, sumC = 0;
    rowsArr.forEach(function(v){ sumR += v; });
    colsArr.forEach(function(v){ sumC += v; });
    var total = sumR * sumC;
    var chipH = (dim * 0.92) / maxP; /* tallest tower ≈ platform size */
    var geo = new THREE.CylinderGeometry(0.37, 0.37, 1, 20);
    var mat = new THREE.MeshStandardMaterial({roughness: 0.5, metalness: 0.05});
    var chips = new THREE.InstancedMesh(geo, mat, total);
    var m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(),
        pv = new THREE.Vector3(), sv = new THREE.Vector3();
    var pickA = [], pickB = [], idx = 0;
    rowsArr.forEach(function(a){
      colsArr.forEach(function(b){
        var p = a * b, col = towerColor(p / maxP);
        for(var l = 0; l < p; l++){
          pv.set(cellX(b), chipH * (l + 0.5), cellZ(a));
          sv.set(1, chipH * 0.78, 1);
          m4.compose(pv, qt, sv);
          chips.setMatrixAt(idx, m4);
          chips.setColorAt(idx, col);
          pickA[idx] = a; pickB[idx] = b; idx++;
        }
      });
    });
    chips.instanceMatrix.needsUpdate = true;
    if(chips.instanceColor) chips.instanceColor.needsUpdate = true;
    towerState.chips = chips;
    towerState.pickA = pickA;
    towerState.pickB = pickB;
    group.add(chips);

    towerState.defRadius = dim * 1.55 + 7;
    towerState.tRadius = towerState.defRadius;
    towerState.radius = towerState.defRadius * 1.15;
    document.getElementById("legendMax").textContent = maxP;
    document.getElementById("towerTotal").textContent =
      "一共 " + total.toLocaleString("en-US") + " 个筹码 · " + total.toLocaleString("en-US") + " chips in all";
    towerState.growStart = REDUCED_MOTION ? -100000 : performance.now();
    syncTowerSelection();
  }

  function syncTowerSelection(){
    if(!towerState.built) return;
    var a = selA, b = selB, p = a * b;
    if(towerState.ring){
      towerState.ring.visible = true;
      towerState.ring.position.x = cellX(b);
      towerState.ring.position.z = cellZ(a);
    }
    var showFullCN = hasFullCN(a, b);
    towerReadout.innerHTML =
      '<div class="big-eq">' + a + ' × ' + b + ' = <span class="ans">' + p + '</span></div>'
      + '<div class="chant">' + chantText(a, b) + '</div>'
      + '<div class="full-en">' + fullEN(a, b) + '</div>'
      + '<div class="chip-note">' + LUCIDE.layers + ' 这一摞有 ' + p + ' 个筹码 · This stack has ' + p + ' chips</div>'
      + '<div class="speak-row">'
      + '<button type="button" class="speak-btn cn" id="tspCN">' + SPEAK_ICON + ' 听中文</button>'
      + '<button type="button" class="speak-btn en" id="tspEN">' + SPEAK_ICON + ' Hear English</button>'
      + '</div>';
    document.getElementById("tspCN").addEventListener("click", function(){ playCN(showFullCN ? "full" : "chant", a, b); });
    document.getElementById("tspEN").addEventListener("click", function(){ playEN(a, b); });
  }

  function resizeTower(){
    if(!towerState.renderer) return;
    var w = towerWrap.clientWidth, h = towerWrap.clientHeight;
    if(!w || !h || (towerState._w === w && towerState._h === h)) return;
    towerState._w = w; towerState._h = h;
    towerState.renderer.setSize(w, h, false);
    towerState.camera.aspect = w / h;
    towerState.camera.updateProjectionMatrix();
  }

  function wireTowerControls(el){
    var pointers = new Map();
    var downT = 0, moved = 0, lastPinch = 0;
    el.addEventListener("pointerdown", function(e){
      try{ el.setPointerCapture(e.pointerId); }catch(err){}
      pointers.set(e.pointerId, {x: e.clientX, y: e.clientY});
      if(pointers.size === 1){ downT = performance.now(); moved = 0; }
      towerState.dragging = true;
      if(towerState.autoRotate){
        towerState.autoRotate = false;
        rotToggle.setAttribute("aria-pressed", "false");
      }
    });
    el.addEventListener("pointermove", function(e){
      if(!pointers.has(e.pointerId)) return;
      var prev = pointers.get(e.pointerId);
      var dx = e.clientX - prev.x, dy = e.clientY - prev.y;
      pointers.set(e.pointerId, {x: e.clientX, y: e.clientY});
      if(pointers.size === 1){
        moved += Math.abs(dx) + Math.abs(dy);
        towerState.tTheta -= dx * 0.008;
        towerState.tPhi = Math.max(0.18, Math.min(1.35, towerState.tPhi - dy * 0.008));
      } else if(pointers.size === 2){
        var pts = Array.from(pointers.values());
        var d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if(lastPinch > 0 && d > 0) towerState.tRadius = clampRadius(towerState.tRadius * lastPinch / d);
        lastPinch = d;
      }
    });
    function endPointer(e){
      var wasTap = pointers.size === 1 && moved < 8 && performance.now() - downT < 500;
      pointers.delete(e.pointerId);
      if(pointers.size < 2) lastPinch = 0;
      if(pointers.size === 0){
        towerState.dragging = false;
        if(wasTap) pickTower(e);
      }
    }
    el.addEventListener("pointerup", endPointer);
    el.addEventListener("pointercancel", endPointer);
    el.addEventListener("wheel", function(e){
      e.preventDefault();
      towerState.tRadius = clampRadius(towerState.tRadius * (e.deltaY > 0 ? 1.12 : 0.89));
    }, {passive: false});
  }

  function pickTower(e){
    if(!towerState.chips || !towerState.renderer) return;
    var rect = towerState.renderer.domElement.getBoundingClientRect();
    if(!rect.width || !rect.height) return;
    var nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    var ny = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    var ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(nx, ny), towerState.camera);
    var hits = ray.intersectObject(towerState.chips);
    if(hits.length && hits[0].instanceId !== undefined && towerState.pickA[hits[0].instanceId]){
      selectCell(towerState.pickA[hits[0].instanceId], towerState.pickB[hits[0].instanceId]);
    }
  }

  function towerLoop(now){
    requestAnimationFrame(towerLoop);
    if(!towerState.built) return;
    if(!view.classList.contains("on") || !document.getElementById("panel-towers").classList.contains("active")) return;
    resizeTower();
    var st = towerState;
    if(st.autoRotate && !st.dragging) st.tTheta += 0.0032;
    st.theta += (st.tTheta - st.theta) * 0.14;
    st.phi += (st.tPhi - st.phi) * 0.14;
    st.radius += (st.tRadius - st.radius) * 0.14;
    var ty = (towerState.dim || 9) * 0.22;
    st.camera.position.set(
      st.radius * Math.sin(st.phi) * Math.sin(st.theta),
      ty + st.radius * Math.cos(st.phi),
      st.radius * Math.sin(st.phi) * Math.cos(st.theta)
    );
    st.camera.lookAt(0, ty, 0);
    if(st.chips){
      var gp = Math.min(1, (now - st.growStart) / 900);
      st.chips.scale.y = Math.max(1 - Math.pow(1 - gp, 3), 0.0001);
    }
    if(st.ring && st.ring.visible){
      var s = 1 + 0.07 * Math.sin(now * 0.005);
      st.ring.scale.set(s, s, 1);
    }
    st.renderer.render(st.scene, st.camera);
  }

  /* ---------- interactive table ---------- */
  var mtable = document.getElementById("mtable");
  var detail = document.getElementById("detail");
  var hideAnswers = false;
  var selA = 3, selB = 4;
  var cells = {}; // "a,b" -> element

  /* Digits of n, right-aligned so the last one lands in column endCol of row. */
  function vertDigits(n, endCol, row, cls){
    var s = String(n), out = "";
    for(var i = 0; i < s.length; i++){
      out += '<span class="vd' + (cls ? " " + cls : "") + '" style="grid-area:' + row + "/" + (endCol - s.length + 1 + i) + '">' + s[i] + "</span>";
    }
    return out;
  }

  function buildTable(){
    cells = {};
    var big = rowsArr.length > 9 || colsArr.length > 9;
    /* 11-19 x 1-9 cells show the trick as a column sum on a 6-column grid
       (columns 4-6 are hundreds, tens, ones), e.g. 17 x 9:
                   9        10 x 9: the 9 sits in the tens column
         7 x 9 =   6 3      u x b = p1
                 1 5        9 + 6 = s2, its ones digit in the tens column
                 -----
                 1 5 3      the answer
       The digits that build the answer are coral: the ones digit of p1
       (all of p1 when it is under 10), every digit of s2 and the answer. */
    var stepsMode = range.id === "bigrows";
    mtable.classList.toggle("big", big);
    mtable.classList.toggle("steps", stepsMode);
    mtable.closest(".table-layout").classList.toggle("steps-layout", stepsMode);
    mtable.style.gridTemplateColumns = stepsMode
      ? "repeat(" + (colsArr.length + 1) + ", minmax(88px, 1fr))"
      : big
      ? "repeat(" + (colsArr.length + 1) + ", minmax(31px, 1fr))"
      : "repeat(" + (colsArr.length + 1) + ", 1fr)";
    /* the pale 10 cross only where 10 splits both axes (the 19x19 grand table) */
    var cross = big && rowsArr.indexOf(10) >= 0 && colsArr.indexOf(10) >= 0;
    var html = "";
    html += '<div class="cell head corner" aria-hidden="true">×</div>';
    colsArr.forEach(function(c){ html += '<div class="cell head' + (cross && c === 10 ? " cross" : "") + '" data-hcol="' + c + '" aria-hidden="true">' + c + '</div>'; });
    rowsArr.forEach(function(a){
      html += '<div class="cell head' + (cross && a === 10 ? " cross" : "") + '" data-hrow="' + a + '" aria-hidden="true">' + a + '</div>';
      colsArr.forEach(function(b){
        var inner, ariaExtra = "";
        if(stepsMode){
          var u = a - 10;
          var p1 = u * b;
          var carry = Math.floor(p1 / 10);
          var ones = p1 % 10;
          var s2 = b + carry;
          inner = '<span class="vert" aria-hidden="true">'
            + vertDigits(b, 5, 1)
            + vertDigits(u, 1, 2) + vertDigits("×", 2, 2) + vertDigits(b, 3, 2) + vertDigits("=", 4, 2)
            + (p1 >= 10 ? vertDigits(carry, 5, 2) : "") + vertDigits(ones, 6, 2, "cd")
            + vertDigits(s2, 5, 3, "cd")
            + '<span class="rule"></span>'
            + '<span class="prod">' + vertDigits(a * b, 6, 4) + '</span>'
            + '<span class="vq">?</span>'
            + '</span>';
          ariaExtra = '。' + u + ' 乘 ' + b + ' 等于 ' + p1 + '；' + b + ' 加 ' + carry + ' 等于 ' + s2;
        } else {
          inner = '<span class="prod">' + (a*b) + '</span>'
            + '<span class="fac">' + a + '×' + b + '</span>';
        }
        html += '<button type="button" class="cell' + (a === b ? " diag" : "") + (cross && (a === 10 || b === 10) ? " cross" : "") + (hideAnswers ? " hidden-answer" : "") + '" data-a="' + a + '" data-b="' + b + '" role="gridcell" aria-label="' + a + ' 乘 ' + b + ' 等于 ' + (a*b) + '，' + fullEN(a,b) + ariaExtra + '">'
          + inner
          + '</button>';
      });
    });
    mtable.innerHTML = html;
    mtable.querySelectorAll(".cell[data-a]").forEach(function(el){
      cells[el.dataset.a + "," + el.dataset.b] = el;
      el.addEventListener("click", function(){
        var a = +el.dataset.a, b = +el.dataset.b;
        if(hideAnswers && !el.classList.contains("revealed")){
          el.classList.add("revealed");
        }
        selectCell(a, b);
      });
      el.addEventListener("mouseenter", function(){ highlight(+el.dataset.a, +el.dataset.b, true); });
      el.addEventListener("mouseleave", function(){ highlight(selA, selB, true); });
    });
  }

  function highlight(a, b, on){
    Object.keys(cells).forEach(function(k){
      var parts = k.split(","), x = +parts[0], y = +parts[1];
      cells[k].classList.toggle("hl-row", on && x === a && y !== b);
      cells[k].classList.toggle("hl-col", on && y === b && x !== a);
    });
    /* the row header (a) and column header (b) turn orange too */
    mtable.querySelectorAll(".cell.head").forEach(function(h){
      var hr = h.dataset.hrow, hc = h.dataset.hcol;
      h.classList.toggle("head-hl", !!on && ((hr !== undefined && +hr === a) || (hc !== undefined && +hc === b)));
    });
  }

  /* 11 x (11-19): split the other factor into 10 + n, so
     11 x m = 110 + 11 x n; the addition is shown as a column
     (vertical) addition. Returns "" for any other combo. */
  function elevenTrick(a, b){
    var m = null;
    if(a === 11 && b >= 11 && b <= 19) m = b;
    else if(b === 11 && a >= 11 && a <= 19) m = a;
    if(m === null) return "";
    var n = m - 10;
    var part = 11 * n;
    var p = a * b;
    return '<div class="trick11">'
      + '<div class="trick11-title">11 的规律 · The 11s Trick</div>'
      + '<div class="trick11-eq">' + a + ' × ' + b + ' = 11 × ' + n + ' + 110</div>'
      + '<div class="add-vert" aria-label="' + part + ' 加 110 等于 ' + p + '">'
      + '<div class="av-row"><span class="av-num">' + part + '</span></div>'
      + '<div class="av-row"><span class="av-op">+</span><span class="av-num">110</span></div>'
      + '<div class="av-row av-ans"><span class="av-num">' + p + '</span></div>'
      + '</div></div>';
  }

  function renderDetail(a, b){
    var p = a * b;
    /* The full-cn sentence line stays hidden for 10-19 combos: there the
       chant line already shows the same full sentence, so showing both
       would repeat it. Audio is available for every combo. */
    var showFullCN = hasFullCN(a, b);
    /* The detail panel keeps just the equation, chant, readings and
       audio buttons — no dot array and no swap note, in every range. */
    detail.innerHTML =
      '<div class="big-eq">' + a + ' × ' + b + ' = <span class="ans">' + p + '</span></div>'
      + '<div class="chant">' + chantText(a, b) + '</div>'
      + (showFullCN ? '<div class="full-cn">' + fullCN(a, b) + '</div>' : '')
      + '<div class="full-en">' + fullEN(a, b) + '</div>'
      + elevenTrick(a, b)
      + '<div class="speak-row">'
      + '<button type="button" class="speak-btn cn" id="spCN">' + SPEAK_ICON + ' 听中文</button>'
      + '<button type="button" class="speak-btn en" id="spEN">' + SPEAK_ICON + ' Hear English</button>'
      + '</div>';
    /* 1-9 plays the full-sentence recording; 10-19 plays the chant
       recording, whose text is the same full sentence. */
    document.getElementById("spCN").addEventListener("click", function(){ playCN(showFullCN ? "full" : "chant", a, b); });
    document.getElementById("spEN").addEventListener("click", function(){ playEN(a, b); });
  }

  function selectCell(a, b){
    selA = a; selB = b;
    Object.keys(cells).forEach(function(k){ cells[k].classList.toggle("selected", k === a + "," + b); });
    highlight(a, b, true);
    renderDetail(a, b);
    syncTowerSelection();
  }

  buildTable();
  selectCell(3, 4);

  var hideToggle = document.getElementById("hideToggle");
  hideToggle.addEventListener("click", function(){
    hideAnswers = !hideAnswers;
    hideToggle.setAttribute("aria-pressed", hideAnswers ? "true" : "false");
    hideToggle.innerHTML = hideAnswers ? LUCIDE.eye + " 显示答案 · Show Answers" : LUCIDE.eyeOff + " 藏起答案 · Hide Answers";
    Object.keys(cells).forEach(function(k){
      cells[k].classList.toggle("hidden-answer", hideAnswers);
      cells[k].classList.remove("revealed");
    });
  });

  /* ---------- learn / chants ---------- */
  var picker = document.getElementById("numPicker");
  var chantList = document.getElementById("chantList");
  var learnN = 7;
  function buildPicker(){
    picker.innerHTML = "";
    rowsArr.forEach(function(n){
        var btn = document.createElement("button");
        btn.type = "button"; btn.className = "num-btn";
        btn.setAttribute("aria-pressed", n === learnN ? "true" : "false");
        btn.innerHTML = n + "<small>" + cnNum(n) + "</small>";
        btn.setAttribute("aria-label", n + " 的乘法 · Table of " + n);
        btn.addEventListener("click", function(){
          learnN = n;
          picker.querySelectorAll(".num-btn").forEach(function(x){ x.setAttribute("aria-pressed", "false"); });
          btn.setAttribute("aria-pressed", "true");
          renderChants();
        });
        picker.appendChild(btn);
    });
  }
  function renderChants(){
    chantList.innerHTML = "";
    colsArr.forEach(function(b){
        var a = learnN, p = a * b;
        var audio = hasAudio(a, b);
        var card = document.createElement(audio ? "button" : "div");
        if(audio) card.type = "button";
        card.className = "chant-card" + (audio ? "" : " no-audio");
        card.setAttribute("aria-label", fullCN(a,b) + "，" + fullEN(a,b) + (audio ? "。点按听发音 Tap to listen" : ""));
        card.innerHTML = '<span class="cc-eq">' + a + '×' + b + '=<b>' + p + '</b></span>'
          + '<span class="cc-txt"><span class="cc-chant">' + chantText(a,b) + '</span><br>'
          + '<span class="cc-en">' + fullEN(a,b) + '</span>'
          + (audio ? '' : '<br><span class="cc-note">' + LUCIDE.volumeX + ' 录音待补 · Audio coming soon</span>')
          + '</span>';
        if(audio){
          card.addEventListener("click", function(){
            chantList.querySelectorAll(".chant-card").forEach(function(x){ x.classList.remove("playing"); });
            card.classList.add("playing");
            playCN("chant", a, b, function(){ card.classList.remove("playing"); });
            setTimeout(function(){ card.classList.remove("playing"); }, 4000);
          });
        }
        chantList.appendChild(card);
    });
  }
  buildPicker();
  renderChants();

  /* ---------- quiz ---------- */
  var TOTAL = 10, TIME_PER_Q = 15;
  var difficulty = "easy";
  var quiz = null; // {list, idx, score, streak, best, phase, round, firstWrongs, roundWrongs, pendingReview, locked, timerId, timeLeft}
  var setupEl = document.getElementById("quizSetup"),
      playEl = document.getElementById("quizPlay"),
      resultEl = document.getElementById("quizResult");

  document.getElementById("diffRow").querySelectorAll(".diff-btn").forEach(function(b){
    b.addEventListener("click", function(){
      difficulty = b.dataset.diff;
      view.querySelectorAll(".diff-btn").forEach(function(x){ x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
    });
  });

  function randInt(lo, hi){ return lo + Math.floor(Math.random() * (hi - lo + 1)); }
  function shuffle(arr){
    for(var i = arr.length - 1; i > 0; i--){
      var j = Math.floor(Math.random() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }
  function makeQuestions(pairs){
    /* factors are drawn from the current range; Easy narrows it using
       the range's own easyRows/easyCols from the RANGES config */
    var rLo = difficulty === "easy" ? range.easyRows[0] : range.rows[0];
    var rHi = difficulty === "easy" ? range.easyRows[1] : range.rows[1];
    var cLo = difficulty === "easy" ? range.easyCols[0] : range.cols[0];
    var cHi = difficulty === "easy" ? range.easyCols[1] : range.cols[1];
    var seen = {}, list = [], guard = 0;
    while(list.length < TOTAL && guard++ < 500){
      var a = randInt(Math.max(2, rLo), rHi), b = randInt(cLo, cHi);
      if(Math.random() < 0.15) a = randInt(rLo, rHi);
      if (pairs) [a,b] = pairs[list.length];
      var key = Math.min(a,b) + "x" + Math.max(a,b);
      if(seen[key]) continue;
      seen[key] = true;
      var p = a * b;
      var opts = { };
      opts[p] = true;
      var tries = 0;
      while(Object.keys(opts).length < 4 && tries++ < 60){
        var d = [p + a, p - a, p + b, p - b, p + 1, p - 1, p + 10, p - 10, (a+1)*b, a*(b+1)][randInt(0,9)];
        if(d > 0 && d !== p) opts[d] = true;
      }
      var arr = shuffle(Object.keys(opts).map(Number));
      list.push({a:a, b:b, p:p, opts:arr});
    }
    return list;
  }

  var PRAISE = [
    ["太棒了！","Amazing!"], ["答对啦！","You got it!"], ["好厉害！","Brilliant!"],
    ["完全正确！","Exactly right!"], ["你真聪明！","Super smart!"]
  ];

  function stopTimer(){
    if(quiz && quiz.timerId){ clearInterval(quiz.timerId); quiz.timerId = null; }
  }
  function startTimer(){
    stopTimer();
    var track = document.getElementById("timerTrack"), bar = document.getElementById("timerBar");
    if(difficulty !== "hard"){ track.classList.remove("on"); return; }
    track.classList.add("on");
    quiz.timeLeft = TIME_PER_Q;
    bar.style.width = "100%";
    quiz.timerId = setInterval(function(){
      quiz.timeLeft -= 0.1;
      bar.style.width = Math.max(0, quiz.timeLeft / TIME_PER_Q * 100) + "%";
      if(quiz.timeLeft <= 0){ stopTimer(); timeOut(); }
    }, 100);
  }

  function showQuestion(){
    var q = quiz.list[quiz.idx];
    quiz.locked = false;
    var total = quiz.list.length;
    document.getElementById("qCount").textContent = quiz.phase === "review"
      ? LUCIDE.repeat + " 错题复习第 " + (quiz.round - 1) + " 轮 · 第 " + (quiz.idx+1) + " / " + total + " 题 · Review round " + (quiz.round - 1) + " · Q " + (quiz.idx+1) + " of " + total
      : "第 " + (quiz.idx+1) + " / " + total + " 题 · Q " + (quiz.idx+1) + " of " + total;
    document.getElementById("qScore").textContent = quiz.score;
    document.getElementById("qStreak").textContent = quiz.streak;
    document.getElementById("qProgress").style.width = (quiz.idx / total * 100) + "%";
    document.getElementById("qEq").innerHTML = q.a + " × " + q.b + ' = <span class="qm">?</span>';
    document.getElementById("qRead").innerHTML = cnNum(q.a) + "乘" + cnNum(q.b) + "等于几？ <span class=\"en\">· " + questionEN(q.a, q.b) + "</span>";
    document.getElementById("qFeedback").innerHTML = "";
    document.getElementById("nextBtn").classList.add("hidden");
    var optsEl = document.getElementById("qOpts");
    optsEl.innerHTML = "";
    q.opts.forEach(function(v){
      var btn = document.createElement("button");
      btn.type = "button"; btn.className = "opt-btn"; btn.textContent = v;
      btn.addEventListener("click", function(){ answer(v, btn); });
      optsEl.appendChild(btn);
    });
    startTimer();
  }

  function lockOptions(chosenVal){
    var q = quiz.list[quiz.idx];
    document.querySelectorAll("#qOpts .opt-btn").forEach(function(b){
      var v = +b.textContent;
      b.disabled = true;
      if(v === q.p) b.classList.add("correct");
      else if(v === chosenVal) b.classList.add("wrong");
      else b.classList.add("dim");
    });
    var nb = document.getElementById("nextBtn");
    if(quiz.idx === quiz.list.length - 1){
      nb.textContent = quiz.roundWrongs.length ? "完成这一轮 · Finish Round" : "看结果 · See Results";
    } else {
      nb.textContent = "下一题 · Next";
    }
    nb.classList.remove("hidden");
  }

  /* Announce the correct answer out loud — Chinese chant first, then the
     English reading — after EVERY answer, right or wrong (and on timeout),
     so the child always hears the correct version at the moment it matters. */
  function playCorrectBoth(a, b){
    playCN("chant", a, b, function(){ playEN(a, b); });
  }
  function feedbackHtml(mainCls, mainTxt, q, extra){
    return '<div class="fb-main ' + mainCls + '">' + mainTxt + '</div>'
      + '<div class="fb-sub">' + q.a + ' × ' + q.b + ' = ' + q.p + ' · ' + chantText(q.a,q.b) + ' · ' + fullEN(q.a,q.b) + (extra || '') + '</div>'
      + '<div style="margin-top:8px"><button type="button" class="speak-btn cn" id="qReplay">' + SPEAK_ICON + ' 再听一遍 · Listen again</button></div>';
  }
  function wireReplay(q){
    var rb = document.getElementById("qReplay");
    if(rb) rb.addEventListener("click", function(){ playCorrectBoth(q.a, q.b); });
  }

  function answer(v, btn){
    if(!quiz || quiz.locked) return;
    quiz.locked = true; stopTimer();
    var q = quiz.list[quiz.idx];
    var fb = document.getElementById("qFeedback");
    if(quiz.phase === "main") quiz.answers.push(v);
    if(v === q.p){
      if(quiz.phase === "main") quiz.score++;
      quiz.streak++;
      quiz.best = Math.max(quiz.best, quiz.streak);
      var pr = PRAISE[randInt(0, PRAISE.length - 1)];
      fb.innerHTML = feedbackHtml("good", LUCIDE.partyPopper + ' ' + pr[0] + ' ' + pr[1], q);
    } else {
      quiz.streak = 0;
      quiz.roundWrongs.push(q);
      if(quiz.phase === "main") quiz.firstWrongs.push(q);
      fb.innerHTML = feedbackHtml("bad", '就差一点！Not quite!', q, '，记住它！');
    }
    wireReplay(q);
    playCorrectBoth(q.a, q.b);
    document.getElementById("qScore").textContent = quiz.score;
    document.getElementById("qStreak").textContent = quiz.streak;
    lockOptions(v);
  }

  function timeOut(){
    if(!quiz || quiz.locked) return;
    quiz.locked = true;
    var q = quiz.list[quiz.idx];
    if(quiz.phase === "main") quiz.answers.push(null);
    quiz.streak = 0;
    quiz.roundWrongs.push(q);
    if(quiz.phase === "main") quiz.firstWrongs.push(q);
    document.getElementById("qStreak").textContent = 0;
    document.getElementById("qFeedback").innerHTML = feedbackHtml("bad", LUCIDE.timer + " 时间到！Time's up!", q);
    wireReplay(q);
    playCorrectBoth(q.a, q.b);
    lockOptions(null);
  }

  function showResult(){
    learning.finish(quiz.practice, quiz.answers, document.getElementById("multiply-points"));
    stopTimer();
    playEl.classList.add("hidden");
    resultEl.classList.remove("hidden");
    var s = quiz.score;
    var starCount = s >= 9 ? 3 : (s >= 7 ? 2 : (s >= 4 ? 1 : 0));
    var starsHtml = "";
    for(var i = 0; i < 3; i++) starsHtml += '<span class="' + (i < starCount ? "on" : "off") + '">' + (i < starCount ? LUCIDE.starFill : LUCIDE.star) + '</span>';
    document.getElementById("resultStars").innerHTML = starsHtml;
    document.getElementById("resultScore").textContent = s + " / " + TOTAL + " 分 · points";
    var msg;
    if(s === 10) msg = "满分！你就是乘法小达人！" + LUCIDE.trophy + " Perfect score — you are a Multiplication Master!";
    else if(s >= 7) msg = "非常出色！再练一练错题就满分啦！Great job! Practise the missed ones and you'll ace it!";
    else if(s >= 4) msg = "不错的开始！回乘法表多念几遍口诀，再来挑战！Good start! Chant the table a few more times and try again!";
    else msg = "没关系，学习就是一步一步来。先去背口诀区念一念，再回来玩！That's okay — learning takes steps. Visit the chants first, then come back!";
    if(quiz.best >= 5) msg += " 最高连对 " + quiz.best + " 题！Best streak: " + quiz.best + "!";
    if(quiz.firstWrongs.length) msg += " 错题复习完成：第一轮错过的题目已经全部答对啦！Review complete — every question you missed is now right!";
    document.getElementById("resultMsg").innerHTML = msg;
    var wl = document.getElementById("wrongList"), ul = document.getElementById("wrongUl");
    if(quiz.firstWrongs.length){
      document.getElementById("wrongListTitle").textContent = "第一轮错过、后来全部练对的题 · Missed at first — now all correct";
      wl.classList.remove("hidden");
      ul.innerHTML = "";
      quiz.firstWrongs.forEach(function(q){
        var li = document.createElement("li");
        li.innerHTML = "<span>" + q.a + " × " + q.b + " = " + q.p + "</span><span class='wl-chant'>" + chantText(q.a,q.b) + "</span>";
        ul.appendChild(li);
      });
    } else {
      wl.classList.add("hidden");
    }
  }

  document.getElementById("startQuiz").addEventListener("click", async function(){
    var chosen = range, level = difficulty;
    this.disabled = true;
    var practice = await learning.start({ subject: "multiply", range: chosen.id, easy: level === "easy" });
    this.disabled = false;
    if (chosen !== range || level !== difficulty) return;
    quiz = { practice: practice, answers: [], list: makeQuestions(practice.questions), idx: 0, score: 0, streak: 0, best: 0, phase: "main", round: 1, firstWrongs: [], roundWrongs: [], pendingReview: false, locked: false, timerId: null, timeLeft: 0 };
    setupEl.classList.add("hidden");
    resultEl.classList.add("hidden");
    playEl.classList.remove("hidden");
    showQuestion();
  });
  /* A round just ended. Any missed questions loop back in a fresh review
     round, shuffled into a random order; questions missed again stay in
     the pile for yet another round. Only a round with no misses at all
     finishes the quiz and shows the result. */
  function endRound(){
    document.getElementById("qProgress").style.width = "100%";
    document.getElementById("timerTrack").classList.remove("on");
    if(!quiz.roundWrongs.length){ showResult(); return; }
    quiz.pendingReview = true;
    var n = quiz.roundWrongs.length;
    document.getElementById("qCount").textContent = quiz.phase === "main" ? "第一轮完成 · Round 1 done" : "这一轮完成 · Round done";
    document.getElementById("qEq").innerHTML = LUCIDE.loaderCircle;
    document.getElementById("qRead").innerHTML = "";
    document.getElementById("qOpts").innerHTML = "";
    document.getElementById("qFeedback").innerHTML =
      '<div class="fb-main">还剩 ' + n + ' 道错题 · ' + n + ' missed</div>'
      + '<div class="fb-sub">把答错的题目打乱顺序，再过一遍！这一轮再答错的，还会继续留下来练，直到全部答对。<br>The missed questions are shuffled and asked again — any you miss stay in the pile until every one is right!</div>';
    var nb = document.getElementById("nextBtn");
    nb.textContent = "开始错题复习 · Start Review";
    nb.classList.remove("hidden");
  }
  function startReviewRound(){
    quiz.phase = "review";
    quiz.round++;
    quiz.list = shuffle(quiz.roundWrongs.slice()).map(function(q){
      return {a: q.a, b: q.b, p: q.p, opts: shuffle(q.opts.slice())};
    });
    quiz.roundWrongs = [];
    quiz.idx = 0;
    showQuestion();
  }
  document.getElementById("nextBtn").addEventListener("click", function(){
    if(!quiz) return;
    if(quiz.pendingReview){ quiz.pendingReview = false; startReviewRound(); return; }
    quiz.idx++;
    if(quiz.idx >= quiz.list.length) endRound();
    else showQuestion();
  });
  document.getElementById("againBtn").addEventListener("click", function(){
    resultEl.classList.add("hidden");
    setupEl.classList.remove("hidden");
  });
  document.getElementById("backTableBtn").addEventListener("click", function(){
    resultEl.classList.add("hidden");
    setupEl.classList.remove("hidden");
    showTab("table");
  });

  /* ---------- 9 fingers trick demo ---------- */
  /* Controllable step demo for the 9s finger trick, built on the 10
     real frames split from the user's GIF: frame N shows finger N bent
     down (counting from the left: left thumb = 1, left pinky = 5,
     right pinky = 6, right thumb = 10). Bending finger N leaves N-1
     fingers before it (the tens digit of 9xN) and 10-N after it (the
     ones digit). Steps: 0 ready, 1 find, 2 bent, 3 count left,
     4 count right + answer. Play auto-advances on a timer; prev/next,
     the step dots, the slider, the speed buttons and tapping a finger
     zone on the picture all steer the same state. A number badge on
     the bent finger's fingernail and the number strip under the
     picture carry the per-finger highlight colours the photo itself
     cannot change. */
  function fingerFrameSrc(n){
    return "/assets/portal/multiplication/finger-frame-" + (n < 10 ? "0" + n : "" + n) + ".png";
  }
  var framesLoaded = false;
  function preloadFingerFrames(){
    if(framesLoaded) return;
    framesLoaded = true;
    for(var fp = 1; fp <= 10; fp++){ var pre = new Image(); pre.src = fingerFrameSrc(fp); }
  }
  /* Fingernail centre of the bent finger in each frame, in % of the
     picture, measured on the nail itself in every frame; the badge is
     sized to the nail (about 4-5% of the picture wide), so its centre
     must sit exactly on the nail's centre. Thumbs (1 and 10) fold
     across the palm, so their nails sit lower and further in. */
  var FINGER_POS = [
    {x:27.4,y:51.9},{x:20.7,y:46.8},{x:28.1,y:47.9},{x:33.1,y:46.9},{x:39.4,y:48},
    {x:60.6,y:48},{x:67,y:46.8},{x:72.2,y:47.9},{x:79.4,y:46.7},{x:72.8,y:51.7}
  ];
  /* Invisible tap zones over each upright finger, left % + width %. */
  var FINGER_ZONES = [
    {l:2,w:9.5},{l:11.5,w:9.5},{l:21,w:9},{l:30,w:9},{l:39,w:11},
    {l:50,w:11},{l:61,w:8},{l:69,w:9},{l:78,w:10.5},{l:88.5,w:9.5}
  ];
  var fingerN = 4, fingerStep = 0, fingerSpeed = 1500, fingerTimer = null, fingerPlaying = false;
  var fingerNumEls = [];
  var fingerPicker = document.getElementById("fingerPicker");
  var frameZones = document.getElementById("frameZones");
  var frameNums = document.getElementById("frameNums");

  for(var fn = 1; fn <= 10; fn++){
    (function(n){
      var b = document.createElement("button");
      b.type = "button"; b.className = "fp-btn"; b.textContent = n;
      b.setAttribute("aria-pressed", n === fingerN ? "true" : "false");
      b.setAttribute("aria-label", "9 乘 " + n + " · 9 times " + n);
      b.addEventListener("click", function(){ setFingerN(n); });
      fingerPicker.appendChild(b);
    })(fn);
  }
  for(var fz = 1; fz <= 10; fz++){
    (function(n){
      var z = document.createElement("button");
      z.type = "button"; z.className = "frame-zone";
      z.style.left = FINGER_ZONES[n-1].l + "%";
      z.style.width = FINGER_ZONES[n-1].w + "%";
      z.setAttribute("aria-label", "第 " + n + " 根手指，算 9 乘 " + n + " · Finger " + n + ", for 9 times " + n);
      z.innerHTML = '<span class="fz-num">' + n + "</span>";
      z.addEventListener("click", function(){ setFingerN(n); });
      frameZones.appendChild(z);
      var chip = document.createElement("span");
      chip.className = "frame-num"; chip.textContent = n;
      frameNums.appendChild(chip);
      fingerNumEls[n] = chip;
    })(fz);
  }
  var fingerDots = document.getElementById("fingerDots");
  for(var fd = 0; fd <= 4; fd++){
    (function(s){
      var d = document.createElement("button");
      d.type = "button"; d.className = "finger-dot"; d.textContent = s;
      d.setAttribute("aria-label", "跳到第 " + s + " 步 · Go to step " + s);
      d.addEventListener("click", function(){ stopFingerPlay(); setFingerStep(s); });
      fingerDots.appendChild(d);
    })(fd);
  }

  function fingerStepInfo(){
    var L = fingerN - 1, R = 10 - fingerN, P = 9 * fingerN;
    return [
      {t: "准备 · Get Ready", x: "伸出双手，从左往右数：第 1 根是左手大拇指，第 10 根是右手大拇指。图里已经有一根手指弯下了，跟着步骤一起数一数。Hold up both hands and count from the left: finger 1 is your left thumb, finger 10 is your right thumb. One finger in the picture is already bent — let's count along step by step."},
      {t: "找到第 " + fingerN + " 根手指 · Find Finger " + fingerN, x: "我们要算 9 × " + fingerN + "，就找第 " + fingerN + " 根手指——看，它的指甲上写着数字 " + fingerN + "！For 9 × " + fingerN + ", find finger number " + fingerN + " — look, the number " + fingerN + " is written on its fingernail!"},
      {t: "弯下第 " + fingerN + " 根 · Bend It Down", x: "把第 " + fingerN + " 根手指弯下去。弯下的手指休息一下，不参加数数。Bend finger " + fingerN + " down — it sits this count out."},
      {t: "数左边 · Count the Left", x: L === 0
        ? "弯下手指的左边一根手指也没有 → 十位的数字是 0。No fingers on the left → the tens digit is 0."
        : "弯下手指的左边有 " + L + " 根手指 → 答案的十位是 " + L + "。There are " + L + " fingers on the left → the tens digit is " + L + "."},
      {t: "数右边，看答案！· Count the Right", x: (R === 0
        ? "右边一根手指也没有 → 个位是 0。"
        : "右边有 " + R + " 根手指 → 个位是 " + R + "。") + "把十位和个位拼起来：9 × " + fingerN + " = " + P + "！" + (L === 0 ? "十位是 0，所以答案就是个位的 " + R + "。" : "") + " The right side gives the ones digit " + R + " — so 9 × " + fingerN + " = " + P + "!"}
    ];
  }

  function renderFingerDemo(){
    var L = fingerN - 1, R = 10 - fingerN, P = 9 * fingerN;
    var eq = document.getElementById("fingerEq");
    if(fingerStep < 3){
      eq.innerHTML = "9 × " + fingerN + ' = <span class="ans">?</span>';
    } else if(fingerStep === 3){
      eq.innerHTML = "9 × " + fingerN + ' = <span class="tens">' + L + '</span><span class="ans">?</span>';
    } else {
      eq.innerHTML = "9 × " + fingerN + ' = <span class="tens"' + (L === 0 ? ' style="opacity:.4"' : "") + ">" + L + '</span><span class="ones">' + R + "</span>";
    }
    var frame = document.getElementById("fingerFrame");
    var src = fingerFrameSrc(fingerN);
    if(frame.getAttribute("src") !== src) frame.setAttribute("src", src);
    frame.setAttribute("alt", "手指法双手图：第 " + fingerN + " 根手指弯下，表示 9 × " + fingerN + " · Finger-trick hands: finger " + fingerN + " bent down, for 9 × " + fingerN);
    var pos = FINGER_POS[fingerN - 1];
    var nail = document.getElementById("frameNail");
    nail.style.left = pos.x + "%";
    nail.style.top = pos.y + "%";
    nail.textContent = fingerN;
    nail.classList.toggle("show", fingerStep >= 1);
    nail.classList.toggle("bent", fingerStep >= 2);
    nail.classList.toggle("wide", fingerN === 10);
    for(var n = 1; n <= 10; n++){
      var el = fingerNumEls[n];
      el.classList.toggle("is-target", fingerStep === 1 && n === fingerN);
      el.classList.toggle("is-bent", fingerStep >= 2 && n === fingerN);
      el.classList.toggle("is-left", n < fingerN);
      el.classList.toggle("is-right", n > fingerN);
    }
    document.getElementById("frameCaption").innerHTML = "图中的第 <b>" + fingerN + "</b> 根手指弯下 · In the picture, finger <b>" + fingerN + "</b> is bent down — 9 × " + fingerN;
    var cl = document.getElementById("countLeft"), cr = document.getElementById("countRight");
    cl.classList.toggle("on", fingerStep >= 3);
    cr.classList.toggle("on", fingerStep >= 4);
    document.getElementById("countLeftNum").textContent = fingerStep >= 3 ? L : "–";
    document.getElementById("countRightNum").textContent = fingerStep >= 4 ? R : "–";
    var mid = document.getElementById("countMid");
    if(fingerStep >= 4){
      mid.classList.add("revealed");
      mid.innerHTML = L + " 个十 + " + R + " 个一 = " + P + "<br>" + L + " tens + " + R + " ones = " + P;
    } else {
      mid.classList.remove("revealed");
      mid.innerHTML = "弯下的手指不数<br>The bent finger doesn't count";
    }
    var info = fingerStepInfo()[fingerStep];
    document.getElementById("fingerStepTitle").innerHTML = '<span class="step-no">第 ' + fingerStep + " 步 · Step " + fingerStep + "</span> — " + info.t;
    document.getElementById("fingerStepText").textContent = info.x;
    document.getElementById("fingerRange").value = fingerStep;
    fingerDots.querySelectorAll(".finger-dot").forEach(function(d, i){
      if(i === fingerStep) d.setAttribute("aria-current", "step"); else d.removeAttribute("aria-current");
    });
    fingerPicker.querySelectorAll(".fp-btn").forEach(function(b, i){
      b.setAttribute("aria-pressed", i + 1 === fingerN ? "true" : "false");
    });
    document.getElementById("fingerPrev").disabled = fingerStep === 0;
    document.getElementById("fingerNext").disabled = fingerStep === 4;
    document.getElementById("fingerPlay").innerHTML = fingerPlaying ? LUCIDE.pause + " 暂停 Pause" : (fingerStep === 4 ? LUCIDE.play + " 再播一次 Play Again" : (fingerStep === 0 ? LUCIDE.play + " 播放 Play" : LUCIDE.play + " 继续播放 Continue"));
  }
  function setFingerStep(s){
    fingerStep = Math.max(0, Math.min(4, s));
    renderFingerDemo();
  }
  function setFingerN(n){
    stopFingerPlay();
    fingerN = n;
    setFingerStep(1);
  }
  function stopFingerPlay(){
    fingerPlaying = false;
    if(fingerTimer){ clearInterval(fingerTimer); fingerTimer = null; }
    renderFingerDemo();
  }
  function startFingerPlay(){
    if(fingerStep >= 4) setFingerStep(0);
    fingerPlaying = true;
    renderFingerDemo();
    if(fingerTimer) clearInterval(fingerTimer);
    fingerTimer = setInterval(function(){
      if(fingerStep >= 4){ stopFingerPlay(); return; }
      setFingerStep(fingerStep + 1);
      if(fingerStep >= 4) stopFingerPlay();
    }, fingerSpeed);
  }
  document.getElementById("fingerPlay").addEventListener("click", function(){
    if(fingerPlaying) stopFingerPlay(); else startFingerPlay();
  });
  document.getElementById("fingerPrev").addEventListener("click", function(){ stopFingerPlay(); setFingerStep(fingerStep - 1); });
  document.getElementById("fingerNext").addEventListener("click", function(){ stopFingerPlay(); setFingerStep(fingerStep + 1); });
  document.getElementById("fingerReplay").addEventListener("click", function(){ setFingerStep(0); startFingerPlay(); });
  document.getElementById("fingerRange").addEventListener("input", function(){ stopFingerPlay(); setFingerStep(+this.value); });
  view.querySelectorAll(".finger-speed button").forEach(function(b){
    b.addEventListener("click", function(){
      fingerSpeed = +b.dataset.speed;
      view.querySelectorAll(".finger-speed button").forEach(function(x){ x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      if(fingerPlaying) startFingerPlay();
    });
  });
  renderFingerDemo();

  /* ---------- range switch wiring ---------- */
  function updateDiffLabels(){
    document.getElementById("diffNoteEasy").textContent = range.quizEasy;
    document.getElementById("diffNoteMedium").textContent = range.quizFull;
    document.getElementById("diffNoteHard").textContent = range.quizHard;
  }
  function setRange(id){
    var next = null;
    RANGES.forEach(function(r){ if(r.id === id) next = r; });
    if(!next || next === range) return;
    range = next;
    rowsArr = seq(range.rows[0], range.rows[1]);
    colsArr = seq(range.cols[0], range.cols[1]);
    view.querySelectorAll(".mode-btn").forEach(function(b){ b.setAttribute("aria-pressed", b.dataset.range === id ? "true" : "false"); });
    /* keep the current selection where it exists in the new range;
       otherwise fall back to a cell / chant number inside the range */
    if(rowsArr.indexOf(selA) < 0) selA = rowsArr[Math.min(2, rowsArr.length - 1)];
    if(colsArr.indexOf(selB) < 0) selB = colsArr[Math.min(3, colsArr.length - 1)];
    if(rowsArr.indexOf(learnN) < 0) learnN = range.learnDefault;
    buildTable();
    selectCell(selA, selB);
    if(towerState.built) buildTowers();
    buildPicker();
    renderChants();
    updateDiffLabels();
    stopTimer();
    quiz = null;
    playEl.classList.add("hidden");
    resultEl.classList.add("hidden");
    setupEl.classList.remove("hidden");
  }
  /* the range buttons themselves are built from the RANGES config */
  var modeSwitch = document.getElementById("modeSwitch");
  RANGES.forEach(function(r){
    var b = document.createElement("button");
    b.type = "button"; b.className = "mode-btn"; b.dataset.range = r.id;
    b.setAttribute("aria-pressed", r === range ? "true" : "false");
    b.innerHTML = r.label + "<small>" + r.sub + "</small>";
    b.addEventListener("click", function(){ setRange(r.id); });
    modeSwitch.appendChild(b);
  });

  /* ---------- portal hooks ----------
     core.js calls these when the view opens and when another view replaces it. */
  window.initMultiplication = function(){
    preloadFingerFrames();
    if(document.getElementById("panel-towers").classList.contains("active")) ensureTowers();
  };
  window.stopMultiplication = function(){
    if(cnAudio){ cnAudio.pause(); cnAudio.onended = null; }
    resetSongBtn();
    if(fingerPlaying) stopFingerPlay();
  };
})();
