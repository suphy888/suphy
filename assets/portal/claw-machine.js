/* The portal supplies the same visible project tree used for its navigation.
   claw-rules.js decides how plushies and the claw move and what a grab catches,
   claw-effects.js draws the bursts when it shuts; this file draws the rest. */
"use strict";

const clawMachine = (() => {
  const view = document.getElementById("view-claw-machine");
  const glass = view.querySelector("[data-claw-glass]");
  const tray = view.querySelector("[data-claw-toys]");
  const assembly = view.querySelector(".claw-assembly");
  const aim = view.querySelector(".claw-aim");
  const mark = view.querySelector(".claw-mark");
  const wall = view.querySelector("[data-claw-prizes]");
  const status = view.querySelector("[data-claw-status]");
  const toast = view.querySelector("[data-claw-toast]");
  const count = view.querySelector("[data-claw-count]");
  const hud = view.querySelector("[data-claw-hud]");
  const timeLeft = view.querySelector("[data-claw-time]");
  const caughtNow = view.querySelector("[data-claw-caught]");
  const combo = view.querySelector("[data-claw-combo]");
  const menu = view.querySelector("[data-claw-menu]");
  const result = view.querySelector("[data-claw-result]");
  const resultTitle = view.querySelector("[data-claw-result-title]");
  const resultNote = view.querySelector("[data-claw-result-note]");
  const resultToys = view.querySelector("[data-claw-result-toys]");
  const levelButtons = [...view.querySelectorAll("[data-claw-level]")];
  const grabButton = view.querySelector("[data-claw-grab]");
  const cabinet = view.querySelector("[data-claw-cabinet]");
  const levelButton = view.querySelector("[data-claw-change]");
  const motionButton = view.querySelector("[data-claw-motion]");
  const soundButton = view.querySelector("[data-claw-sound]");
  const moveButtons = [...view.querySelectorAll("[data-claw-move]")];
  const customizeButton = view.querySelector("[data-claw-customize]");
  const dialog = view.querySelector("[data-claw-dialog]");
  const form = view.querySelector("[data-claw-form]");
  const animalSelect = form.elements.animal;
  const preview = form.querySelector("[data-claw-preview]");
  const removeButton = form.querySelector("[data-claw-remove]");
  const editorStatus = form.querySelector("[data-claw-custom-status]");

  // Subject → plush binding comes from the project row (settings 项目 form);
  // unbound subjects fall back to the defaults, then cycle the catalogue.
  const animals = ["bear", "rabbit", "panda", "fox", "frog", "bird", "cat", "koala", "duck"];
  const boundAnimal = (project, index) => {
    const bound = project.plush || window.suphyDefaultPlush?.[project.id];
    return animals.includes(bound) ? bound : animals[index % animals.length];
  };
  const customAnimals = ["cat", "koala", "duck"];
  const customFields = ["name_zh", "name_en", "meaning_zh", "meaning_en"];
  const storageKey = "suphy.claw.plushies.v1";
  const recordKey = "suphy.claw.record.v1";
  const levelNames = { easy: ["轻松", "Easy"], normal: ["普通", "Normal"], hard: ["高手", "Expert"] };
  const levelIds = Object.keys(clawRules.levels);
  const moods = { sleep: "Zzz", alert: "!", hug: "♥", look: "?" };
  const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
  let custom = readCustom();
  const record = readRecord();
  let dolls = [];
  let signature = "";
  let phase = "menu";
  let mode = "challenge";
  let active = false;
  let paused = false;
  let toys = [];
  let claw = clawRules.createClaw();
  let clock = 0;
  let tasks = [];
  let remaining = 0;
  let golden = false;
  let streak = 0;
  let misses = 0;
  let feverUntil = 0;
  let haul = [];
  let earned = new Set();
  let frame;
  let lastFrame;
  let shownSecond;
  let pressed = null;
  let charging = null;
  // The pointer is held down in the window and the claw is still on its way to it.
  let aiming = false;
  let body = { width: 20, height: 24 };
  const effects = createClawEffects(glass, {
    canvas: glass.querySelector("[data-claw-effects]"),
    dim: glass.querySelector("[data-claw-dim]"),
    beams: glass.querySelector("[data-claw-beams]")
  });
  // Catches take turns between the two bursts.
  let nextBurst = "sparks";

  function readCustom() {
    try {
      const entries = JSON.parse(localStorage.getItem(storageKey));
      return Object.fromEntries(customAnimals.flatMap(animal => {
        const entry = entries?.[animal];
        if (!entry || !customFields.every(field => typeof entry[field] === "string" && entry[field].trim())) return [];
        return [[animal, Object.fromEntries(customFields.map(field => [
          field, entry[field].trim().slice(0, field.startsWith("name") ? 30 : 120)
        ]))]];
      }));
    } catch {
      return {};
    }
  }

  function readRecord() {
    let saved;
    try { saved = JSON.parse(localStorage.getItem(recordKey)); } catch { /* Start a new record. */ }
    const whole = value => Number.isSafeInteger(value) && value > 0 ? value : 0;
    const tally = (source, keys) => Object.fromEntries(keys.map(key => [key, whole(source?.[key])]));
    return {
      level: levelNames[saved?.level] ? saved.level : "easy",
      muted: saved?.muted === true,
      best: tally(saved?.best, levelIds),
      dolls: Object.fromEntries(Object.entries(saved?.dolls ?? {}).map(([id, entry]) => [id, tally(entry, [...levelIds, "gold"])]))
    };
  }

  // The game still works when the browser refuses to store the record.
  function saveRecord() {
    try { localStorage.setItem(recordKey, JSON.stringify(record)); } catch { /* Kept until the page closes. */ }
  }

  function translated(tag, className, text) {
    const node = projectElement(tag, className, text);
    node.lang = "en";
    return node;
  }

  function say(container, zh, en) {
    container.replaceChildren(projectElement("span", "", zh), translated("span", "en", en));
    container.hidden = false;
  }

  // Sound effects are synthesized, like the piano. They start with the first press of a game button.
  let audio;
  function listen() {
    if (record.muted) return false;
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return false;
    if (!audio) {
      setPlaybackSession();
      audio = new Context();
    }
    if (audio.state === "suspended") audio.resume();
    return true;
  }
  function play(...notes) {
    if (!listen()) return;
    return notes.map(([pitch, at, length, type = "triangle", volume = .13, end = pitch]) => {
      const from = audio.currentTime + at;
      const tone = audio.createOscillator();
      const gain = audio.createGain();
      tone.type = type;
      tone.frequency.setValueAtTime(pitch, from);
      tone.frequency.exponentialRampToValueAtTime(end, from + length);
      gain.gain.setValueAtTime(volume, from);
      gain.gain.exponentialRampToValueAtTime(.001, from + length);
      tone.connect(gain).connect(audio.destination);
      tone.start(from);
      tone.stop(from + length);
      return tone;
    });
  }
  // A rush of filtered noise: the bang of the sparks, the shimmer of the stars.
  function rush(length, volume, pitch, end) {
    if (!listen()) return;
    const from = audio.currentTime;
    const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * length), audio.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let index = 0; index < samples.length; index++) samples[index] = Math.random() * 2 - 1;
    const source = audio.createBufferSource();
    const filter = audio.createBiquadFilter();
    const gain = audio.createGain();
    source.buffer = buffer;
    filter.type = "bandpass";
    filter.Q.value = .8;
    filter.frequency.setValueAtTime(pitch, from);
    filter.frequency.exponentialRampToValueAtTime(end, from + length);
    gain.gain.setValueAtTime(volume, from);
    gain.gain.exponentialRampToValueAtTime(.001, from + length);
    source.connect(filter).connect(gain).connect(audio.destination);
    source.start(from);
  }
  const sounds = {
    start: () => play([523, 0, .12], [659, .12, .12], [784, .24, .25]),
    charge: () => play([170, 0, clawRules.MAX_HOLD, "triangle", .1, 760]),
    drop: length => play([420, 0, Math.max(.1, length), "sine", .08, 150]),
    grip: () => play([180, 0, .07, "square", .05], [260, .07, .08, "square", .05]),
    sparks: () => {
      rush(.3, .4, 3500, 500);
      play([150, 0, .22, "sine", .4, 45], [784, .1, .3, "triangle", .1], [988, .17, .3, "triangle", .1], [1319, .24, .3, "triangle", .1]);
    },
    magic: () => {
      rush(.6, .05, 5000, 9000);
      play(...[659, 831, 988, 1319, 1661].map((pitch, index) => [pitch, index * .055, .7, "sine", .08]));
    },
    // Added to either burst.
    perfect: () => play([1568, .34, .4, "triangle", .08]),
    gold: () => play([1568, .34, .4, "triangle", .08], [2093, .42, .4, "triangle", .08], [2637, .5, .5, "triangle", .08]),
    bubbles: () => play(...[420, 560, 700, 880].map((pitch, index) => [pitch, index * .09, .1, "sine", .12, pitch * 1.7])),
    show: () => play([523, 0, .14], [659, .13, .14], [784, .26, .14], [1047, .39, .5], [784, .39, .5, "triangle", .07]),
    toss: () => play([320, 0, .09, "square", .04, 480], [380, .1, .45, "sine", .1, 1100]),
    delivered: () => play([1319, 0, .12, "triangle", .09], [1760, .1, .4, "triangle", .09]),
    open: () => play([320, 0, .09, "square", .04, 480]),
    slip: () => play([600, 0, .4, "sine", .1, 140]),
    fever: () => play([523, 0, .09], [659, .08, .09], [784, .16, .09], [1047, .24, .09], [1319, .32, .35]),
    tick: () => play([1000, 0, .05, "square", .035]),
    end: () => play([784, 0, .16], [659, .16, .16], [1047, .32, .45])
  };

  function sprite(animal) {
    return "/assets/portal/plush/" + animal + ".webp";
  }

  function plush(doll) {
    const image = projectElement("img");
    image.alt = "";
    image.draggable = false;
    image.src = sprite(doll.animal);
    return image;
  }

  // Everything timed runs on the game clock, so pausing or leaving the tab stops it.
  function after(seconds, action) {
    tasks.push({ at: clock + seconds, action });
  }

  const frozen = () => paused && mode === "challenge";
  const ready = () => phase === "play" && claw.phase === "idle" && !frozen() && (mode === "free" || remaining > 0);
  const feverish = () => clock < feverUntil;

  /* ---------- plushies in the window ---------- */

  function addToy(doll, row, x) {
    const toy = clawRules.createToy(doll, row, x);
    const element = projectElement("div", "claw-toy");
    element.dataset.toy = doll.id;
    element.dataset.animal = doll.animal;
    const figure = projectElement("div", "claw-toy-body");
    figure.append(plush(doll));
    if (doll.animal === "duck") {
      const family = projectElement("span", "claw-family");
      family.append(plush(doll), plush(doll));
      figure.append(family);
    }
    const mood = projectElement("span", "claw-mood");
    const label = projectElement("span", "claw-toy-label");
    label.append(projectElement("span", "", doll.name_zh), translated("span", "", doll.name_en));
    const range = projectElement("span", "claw-range");
    range.append(projectElement("i"), projectElement("i"));
    figure.append(range);
    element.append(mood, figure, label);
    Object.assign(toy, { element, moodLabel: mood, range });
    toys.push(toy);
    tray.append(element);
    return toy;
  }

  // Plushies not in the window come first, so all of them turn up in a round.
  function nextDoll() {
    const shown = new Set(toys.map(toy => toy.doll.id));
    const waiting = dolls.filter(doll => !shown.has(doll.id));
    const fewest = Math.min(...waiting.map(doll => haul.filter(id => id === doll.id).length));
    const pool = waiting.filter(doll => haul.filter(id => id === doll.id).length === fewest);
    return pool[Math.floor(Math.random() * pool.length)];
  }

  // New plushies walk in on the emptiest shelf.
  function refill() {
    const doll = nextDoll();
    if (!doll) return;
    const crowd = clawRules.shelves.map((_, row) => toys.filter(toy => toy.row === row).length);
    const row = crowd.indexOf(Math.min(...crowd));
    addToy(doll, row, row === 1 ? 99.9 : 0);
  }

  function fillTray() {
    toys = [];
    tray.replaceChildren();
    for (const [row, places] of [[22, 72], [42, 90], [12, 60]].entries()) {
      for (const x of places) {
        const doll = nextDoll();
        if (doll) addToy(doll, row, x);
      }
    }
  }

  function removeToy(toy) {
    toys = toys.filter(other => other !== toy);
    toy.element.remove();
  }

  const boosts = () => {
    const { help } = clawRules.levels[record.level];
    return { fever: feverish(), helped: help > 0 && misses >= help };
  };

  // The rules work in window percentages, so they need to know how big a plushie is on this screen.
  // How large the caught plushie is on show, against its usual size.
  const SHOWN = 1.75;
  glass.style.setProperty("--toy-shown", SHOWN);

  function measure() {
    const size = tray.querySelector(".claw-toy-body")?.offsetHeight;
    if (size && glass.clientWidth) body = { width: size / glass.clientWidth * 100, height: size / glass.clientHeight * 100 };
  }

  const plushHeight = () => body.height / 100 * glass.clientHeight;

  // Every value goes only to the element that uses it, and only when it changed: one written on the
  // window makes the browser check everything in the window again, for every frame.
  const written = new WeakMap();
  function put(element, name, value) {
    let values = written.get(element);
    if (!values) written.set(element, values = {});
    if (values[name] === value) return;
    values[name] = value;
    element.style.setProperty(name, value);
  }

  function draw() {
    const boost = boosts();
    const width = glass.clientWidth;
    const height = glass.clientHeight;
    for (const toy of toys) {
      const { element, range } = toy;
      // Placed with left and top, which land on whole pixels. As a layer of its own a plushie stops
      // between pixels, and its picture and name turn blurred.
      put(element, "left", toy.x + "%");
      put(element, "top", toy.y + "%");
      put(element, "--toy-tilt", toy.tilt.toFixed(1) + "deg");
      put(element, "--toy-face", toy.face);
      put(element, "--toy-squash", toy.held ? effects.squash.toFixed(3) : 0);
      put(element, "opacity", toy.held ? 1 : Math.max(0, Math.min(1, toy.x / 7, (100 - toy.x) / 7)));
      element.classList.toggle("is-held", toy.held);
      element.classList.toggle("is-gold", toy.gold);
      if (toy.moodLabel.textContent !== (moods[toy.mood] ?? "")) toy.moodLabel.textContent = moods[toy.mood] ?? "";
      // The glow is the catch zone itself, so it grows in a fever. Expert keeps it secret.
      if (record.level !== "hard") {
        const size = clawRules.zone(toy, body, record.level, boost);
        put(range, "--zone-width", size.x * 2 / body.width * 100 + "%");
        put(range, "--zone-height", size.y * 2 / body.height * 100 + "%");
      }
    }
    for (const part of [assembly, aim, mark]) put(part, "--claw-x", claw.x + "%");
    put(assembly, "--claw-y", claw.y / 100 * height + "px");
    put(assembly, "--claw-grip", claw.grip);
    // The whole cable leans from the carriage, so the tips are where the rules say.
    put(assembly, "--claw-lean", -Math.atan2(claw.sway / 100 * width, claw.y / 100 * height).toFixed(4) + "rad");
    put(mark, "--claw-mark", clawRules.depth(claw.hold) + "%");
    if (glass.dataset.phase !== claw.phase) glass.dataset.phase = claw.phase;
    glass.classList.toggle("is-struck", effects.holding);
    put(tray, "--dark", effects.dark.toFixed(2));
    const jolt = effects.jolt.map(way => way.toFixed(1) + "px").join(" ");
    for (const part of [tray, assembly]) put(part, "translate", jolt);
    effects.draw();
    put(grabButton, "--charge", claw.phase === "charge" ? claw.hold / clawRules.MAX_HOLD : 0);
    glass.classList.toggle("is-fever", phase === "play" && feverish());
    const second = Math.max(0, Math.ceil(remaining));
    if (second !== shownSecond) {
      shownSecond = second;
      timeLeft.textContent = second;
      timeLeft.parentElement.classList.toggle("is-ending", second <= 10);
      if (phase === "play" && mode === "challenge" && second > 0 && second <= 5) sounds.tick();
    }
  }

  /* ---------- clock ---------- */

  // On show a plushie grows, so it slides down until it hangs from the claw by its head: caught by its
  // feet it would stick out of the top of the window. At the sides it moves in far enough to be seen whole.
  function hang(dt) {
    const carried = toys.filter(toy => toy.held);
    const ease = 1 - Math.exp(-9 * dt);
    const half = body.width * SHOWN / 2;
    const tip = clawRules.tip(claw);
    carried.forEach((toy, index) => {
      const beside = (index - (carried.length - 1) / 2) * body.width * 1.2;
      const x = Math.max(half, Math.min(100 - half, tip.x + beside)) - tip.x;
      toy.grip.x += (x - toy.grip.x) * ease;
      toy.grip.y += (body.height * (SHOWN / 2 - .4) - toy.grip.y) * ease;
    });
  }

  function advance(dt) {
    // The whole game holds still for an instant when the claw hits.
    if (effects.step(dt, toys.find(toy => toy.held))) return;
    clock += dt;
    const calm = motionPreference.matches;
    if (!(paused && mode === "free")) {
      for (const toy of toys) if (!toy.held) clawRules.stepToy(toy, dt, { level: record.level, claw, toys, calm });
    }
    const happened = clawRules.stepClaw(claw, dt, { level: record.level, calm });
    const tip = clawRules.tip(claw);
    for (const toy of toys) {
      if (!toy.held) continue;
      if (claw.phase === "release" && toy.tossed) {
        const { x, y, tilt } = clawRules.toss(claw.clock);
        toy.x = toy.tossed.x + x;
        toy.y = toy.tossed.y + y;
        toy.tilt = calm ? 0 : toy.tossed.tilt + tilt;
      } else {
        toy.x = tip.x + toy.grip.x;
        toy.y = tip.y + toy.grip.y;
      }
    }
    if (clawRules.celebrating(claw) && claw.phase !== "release") hang(dt);
    if (happened) onClaw(happened);
    const due = tasks.filter(task => task.at <= clock);
    tasks = tasks.filter(task => task.at > clock);
    for (const task of due) task.action();
    if (aiming && claw.phase === "idle" && claw.target === null) {
      // Arrived under the pointer, which is still down.
      aiming = false;
      charge("glass");
    }
    if (phase !== "play" || mode !== "challenge") return;
    if (!clawRules.celebrating(claw)) remaining -= dt;
    if (!golden && remaining <= clawRules.GOLD_AT) {
      const candidates = toys.filter(toy => !toy.held);
      if (candidates.length) {
        golden = true;
        candidates[Math.floor(Math.random() * candidates.length)].gold = true;
        flash("金色玩偶来了！", "Golden plushie!");
      }
    }
    if (remaining <= 0 && claw.phase === "idle") finishRound();
  }

  function tick(now) {
    // Small steps keep the swing and the jumps the same on slow devices.
    let elapsed = lastFrame === undefined ? 0 : Math.min((now - lastFrame) / 1000, .1);
    lastFrame = now;
    for (; elapsed > 0 && !frozen(); elapsed -= 1 / 60) advance(Math.min(elapsed, 1 / 60));
    draw();
    frame = requestAnimationFrame(tick);
  }

  function syncClock() {
    const run = active && !frozen();
    if (run && frame === undefined) {
      lastFrame = undefined;
      frame = requestAnimationFrame(tick);
    } else if (!run && frame !== undefined) {
      cancelAnimationFrame(frame);
      frame = undefined;
      draw();
    }
  }

  /* ---------- messages and controls ---------- */

  let toastTimer;
  function flash(zh, en, kind = "") {
    say(toast, zh, en);
    toast.dataset.kind = kind;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.hidden = true; }, 1700);
  }

  function announce(zh, en, kind) {
    say(status, zh, en);
    flash(zh, en, kind);
  }

  function syncControls() {
    const playing = phase === "play";
    grabButton.setAttribute("aria-disabled", String(!ready() && claw.phase !== "charge"));
    grabButton.classList.toggle("is-pressed", claw.phase === "charge");
    cabinet.classList.toggle("is-playing", playing && !frozen());
    cabinet.dataset.level = record.level;
    moveButtons.forEach(button => { button.disabled = !playing || frozen(); });
    menu.hidden = phase !== "menu";
    result.hidden = phase !== "over";
    hud.hidden = !playing;
    timeLeft.parentElement.hidden = mode !== "challenge";
    caughtNow.textContent = haul.length;
    say(combo, "连击 " + streak, "Combo " + streak);
    combo.hidden = !playing || streak < 2;
    motionButton.disabled = !playing;
    motionButton.setAttribute("aria-pressed", String(paused));
    levelButton.disabled = !playing;
    customizeButton.disabled = playing && mode === "challenge";
    levelButtons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.clawLevel === record.level)));
    soundButton.setAttribute("aria-pressed", String(record.muted));
  }

  // fresh: ids that just arrived, whose cards light up.
  function renderWall(fresh = []) {
    wall.replaceChildren();
    let found = 0;
    for (const doll of dolls) {
      const entry = record.dolls[doll.id];
      const got = levelIds.filter(level => entry?.[level]);
      if (got.length) found++;
      const subject = got.length && doll.project;
      const card = subject ? projectControl(doll.project, "claw-prize", false) : projectElement("div", "claw-prize");
      if (subject) card.type = "button";
      card.classList.toggle("is-missing", !got.length);
      card.classList.toggle("is-fresh", fresh.includes(doll.id));
      const label = projectElement("span", "claw-prize-label");
      label.append(projectElement("strong", "", doll.name_zh), translated("small", "en", doll.name_en));
      const stars = projectElement("span", "claw-stars", levelIds.map(level => entry?.[level] ? "★" : "☆").join(""));
      stars.setAttribute("role", "img");
      stars.setAttribute("aria-label", got.length
        ? "抓到过的难度 Caught on: " + got.map(level => levelNames[level].join(" ")).join(", ")
        : "还没抓到 Not caught yet");
      card.append(plush(doll), label, stars);
      if (entry?.gold) {
        const gold = projectElement("span", "claw-gold", "金色 ");
        gold.append(translated("span", "", "Gold"));
        card.append(gold);
      }
      if (doll.custom && got.length) {
        const meaning = projectElement("span", "claw-copy claw-meaning");
        meaning.append(projectElement("span", "", doll.meaning_zh), translated("span", "en", doll.meaning_en));
        card.append(meaning);
      }
      const item = projectElement("li");
      item.append(card);
      wall.append(item);
    }
    count.textContent = found + " / " + dolls.length;
  }

  function setPaused(next) {
    if (phase !== "play" || paused === next) return;
    paused = next;
    if (paused) {
      stopMoving();
      stopCharging();
      say(status, mode === "free" ? "玩偶停下了，可以慢慢瞄准。" : "游戏已暂停。",
        mode === "free" ? "The plushies stopped. Take your time to aim." : "Game paused.");
    } else say(status, "继续！", "Go!");
    if (frozen()) {
      clearTimeout(toastTimer);
      say(toast, "已暂停", "Paused");
      toast.dataset.kind = "";
    } else toast.hidden = true;
    syncControls();
    syncClock();
  }

  /* ---------- rounds ---------- */

  function resetGame() {
    stopCharging();
    tasks = [];
    paused = false;
    pressed = null;
    effects.clear();
    claw = clawRules.createClaw();
    remaining = clawRules.ROUND;
    golden = false;
    streak = misses = feverUntil = 0;
    haul = [];
    earned = new Set();
    toast.hidden = true;
    fillTray();
    measure();
  }

  function openMenu() {
    phase = "menu";
    resetGame();
    say(status, "选一个难度，然后开始。", "Pick a level, then start.");
    syncControls();
    syncClock();
    draw();
  }

  function startRound(nextMode) {
    mode = nextMode;
    resetGame();
    phase = "play";
    // Free play keeps the still window that reduced motion asks for; the button starts it.
    paused = mode === "free" && motionPreference.matches;
    sounds.start();
    if (mode === "challenge") announce("60 秒，能抓几只？", "60 seconds. How many can you catch?");
    else announce("慢慢玩，不计时。", "Take your time. No clock.");
    syncControls();
    syncClock();
    glass.focus({ preventScroll: true });
    // The window and the Play button have to be on screen together.
    cabinet.scrollIntoView({ block: "nearest" });
  }

  function finishRound() {
    phase = "over";
    stopMoving();
    const best = record.best[record.level];
    const better = haul.length > best;
    if (better) record.best[record.level] = haul.length;
    saveRecord();
    toast.hidden = true;
    say(resultTitle, "抓到 " + haul.length + " 只！", "You caught " + haul.length + "!");
    const [zh, en] = levelNames[record.level];
    if (better && best) say(resultNote, "新纪录！之前最多 " + best + " 只。", "New record! Your best was " + best + ".");
    else if (earned.size) say(resultNote, "新成就 " + earned.size + " 个（" + zh + "）", earned.size + " new on " + en);
    else say(resultNote, zh + "最多抓到 " + record.best[record.level] + " 只", "Best on " + en + ": " + record.best[record.level]);
    resultToys.replaceChildren();
    for (const id of new Set(haul)) {
      const doll = dolls.find(candidate => candidate.id === id);
      if (!doll) continue;
      const item = projectElement("li", earned.has(id) ? "is-new" : "");
      const times = haul.filter(other => other === id).length;
      const image = plush(doll);
      image.alt = doll.name_zh + " " + doll.name_en;
      item.append(image);
      if (times > 1) item.append(projectElement("span", "", "×" + times));
      resultToys.append(item);
    }
    say(status, "时间到！抓到 " + haul.length + " 只。", "Time is up! You caught " + haul.length + ".");
    sounds.end();
    syncControls();
    // Not on a button: a last press of Space must not start the next round.
    result.focus({ preventScroll: true });
  }

  /* ---------- grabbing ---------- */

  function collect(caught) {
    const { level } = record;
    for (const toy of caught) {
      const { id } = toy.doll;
      const entry = record.dolls[id] ??= { easy: 0, normal: 0, hard: 0, gold: 0 };
      if (!entry[level]) earned.add(id);
      entry[level]++;
      if (toy.gold) entry.gold++;
      haul.push(id);
      removeToy(toy);
      after(.3, refill);
    }
    saveRecord();
    renderWall(caught.map(toy => toy.doll.id));
  }

  const misaims = {
    over: ["按太久，爪子伸出去了！", "Too long! The claw went right out."],
    longer: ["抓空了，再按久一点！", "Missed! Hold a little longer."],
    shorter: ["抓空了，早一点松手！", "Missed! Let go a little sooner."],
    aside: ["抓空了，左右没对准！", "Missed! Line it up left and right."]
  };

  function shutOn(point) {
    const { ring, holds, toys: caught } = clawRules.grab(toys, point, body, record.level, boosts());
    const calm = motionPreference.matches;
    if (!ring) {
      // Too deep is below the window: the bubbles then start just above the message there.
      effects.burst("bubbles", { x: point.x, y: Math.min(82, point.y) }, { plushHeight: plushHeight(), calm });
      const [zh, en] = misaims[clawRules.advice(toys, point, body)];
      streak = 0;
      misses++;
      sounds.bubbles();
      announce(zh, en, "miss");
      return;
    }
    const style = nextBurst;
    nextBurst = style === "sparks" ? "magic" : "sparks";
    const gold = caught.some(toy => toy.gold);
    effects.burst(style, point, { plushHeight: plushHeight(), gold, perfect: ring === "inner", calm });
    sounds.grip();
    for (const toy of caught) {
      toy.held = true;
      toy.mood = "";
      toy.grip = { x: toy.x - point.x, y: toy.y - point.y };
    }
    claw.cargo = true;
    if (!holds) {
      claw.slipAt = clawRules.LIFT + (claw.y - clawRules.LIFT) * .45;
      return;
    }
    streak++;
    misses = 0;
    sounds[style]();
    if (gold) sounds.gold();
    else if (ring === "inner") sounds.perfect();
    const zh = caught.map(toy => toy.doll.name_zh).join("和");
    const en = caught.map(toy => toy.doll.name_en).join(" and ");
    announce((ring === "inner" ? "完美！" : "抓到了！") + zh, (ring === "inner" ? "Perfect! " : "Got it! ") + en, "catch");
  }

  function onClaw(happened) {
    const carried = toys.filter(toy => toy.held);
    if (happened === "full") {
      charging = null;
      quiet();
      sounds.drop(claw.hold);
    } else if (happened === "stop") {
      sounds.open();
    } else if (happened === "grab") {
      shutOn(clawRules.tip(claw));
    } else if (happened === "slip") {
      for (const toy of carried) {
        toy.held = false;
        toy.above = clawRules.shelves[toy.row] - toy.y;
      }
      streak = 0;
      misses++;
      sounds.slip();
      announce("差一点，滑掉了！", "So close! It slipped.", "miss");
    } else if (happened === "show") {
      sounds.show();
      effects.present({ gold: carried.some(toy => toy.gold) });
    } else if (happened === "release") {
      sounds.toss();
      for (const toy of carried) toy.tossed = { x: toy.x, y: toy.y, tilt: toy.tilt };
    } else if (happened === "delivered") {
      sounds.delivered();
      effects.farewell(Math.max(...carried.map(toy => toy.y)));
      collect(carried);
      if (streak && streak % clawRules.FEVER_STREAK === 0) {
        feverUntil = clock + clawRules.FEVER;
        sounds.fever();
        announce("狂欢时刻！更容易抓到", "Fever time! Easier to catch", "fever");
      }
    }
    syncControls();
  }

  /* ---------- the Play button: hold to charge, let go to drop ---------- */

  let hum;
  function quiet() {
    for (const tone of hum ?? []) tone.stop();
    hum = null;
  }

  // source names what is holding the button, so only its own release counts.
  function charge(source) {
    if (dialog.open || !ready() || !clawRules.press(claw)) return;
    charging = source;
    hum = sounds.charge();
    syncControls();
  }

  function letGo(source) {
    if (source === "glass") aiming = false;
    if (!charging || charging !== source) return;
    charging = null;
    quiet();
    const result = clawRules.release(claw);
    if (result === "tap") announce("按住蓄力，松手下爪", "Hold, then let go to drop");
    if (result === "drop") sounds.drop(claw.hold);
    syncControls();
  }

  // Pausing, leaving or losing focus while holding does not use up a try.
  function stopCharging() {
    charging = null;
    aiming = false;
    quiet();
    clawRules.cancel(claw);
  }

  /* ---------- moving the claw ---------- */

  function press(key) {
    if (phase !== "play" || frozen()) return;
    pressed = { key, at: performance.now(), from: claw.x };
    claw.target = null;
    claw.direction = key === "ArrowLeft" ? -1 : 1;
  }

  function release(key) {
    if (pressed?.key !== key) return;
    // A tap moves one step; holding keeps going until let go.
    if (performance.now() - pressed.at < 160 && claw.phase === "idle") {
      claw.target = Math.max(8, Math.min(92, pressed.from + claw.direction * 4));
    }
    stopMoving();
  }

  function stopMoving() {
    claw.direction = 0;
    pressed = null;
  }

  /* ---------- dolls and custom names ---------- */

  function updateDolls() {
    const visible = [...projectsById.values()].filter(project => !project.parent_id
      && project.id !== "games" && project.id !== "claw-machine");
    const learning = visible.map((project, index) => ({ id: project.id, project, animal: boundAnimal(project, index),
      name_zh: project.name_zh, name_en: project.name_en }));
    const used = new Set(learning.map(doll => doll.animal));
    // Animals no subject uses play under their own name, or the name the family gave them.
    const extra = animals.filter(animal => custom[animal] || !used.has(animal)).map(animal => {
      const [name_zh, ...name_en] = window.suphyPlushAnimals[animal].split(" ");
      return { name_zh, name_en: name_en.join(" "), ...custom[animal], id: "plush:" + animal, animal, custom: Boolean(custom[animal]) };
    });
    dolls = [...learning, ...extra];
  }

  function fillEditor() {
    const animal = animalSelect.value;
    const entry = custom[animal];
    preview.src = sprite(animal);
    for (const field of customFields) form.elements[field].value = entry?.[field] ?? "";
    removeButton.hidden = !entry;
    editorStatus.hidden = true;
  }

  function saveCustom(next, animal) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      say(editorStatus, "浏览器无法保存玩偶。请检查浏览器的存储设置。", "This browser could not save the plushie. Check your browser storage settings.");
      return;
    }
    custom = next;
    updateDolls();
    renderWall();
    openMenu();
    dialog.close();
    say(status, custom[animal] ? "自定义玩偶已保存。" : "自定义玩偶已移除。",
      custom[animal] ? "Custom plushie saved." : "Custom plushie removed.");
  }

  /* ---------- events ---------- */

  for (const button of moveButtons) {
    const key = button.dataset.clawMove;
    button.addEventListener("pointerdown", event => {
      if (event.button) return;
      button.setPointerCapture(event.pointerId);
      press(key);
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) button.addEventListener(type, () => release(key));
    button.addEventListener("contextmenu", event => event.preventDefault());
    // Enter, Space and assistive technology send a click without a pointer.
    button.addEventListener("click", event => {
      if (event.detail) return;
      press(key);
      release(key);
    });
  }
  // The window works like the buttons in one: the claw follows the pointer, and holding down is Play.
  function follow(event) {
    const bounds = glass.getBoundingClientRect();
    claw.target = Math.max(8, Math.min(92, (event.clientX - bounds.left) / bounds.width * 100));
  }
  glass.addEventListener("pointermove", event => {
    // A finger only touches while it holds, so it aims with the first touch. Once charging, the claw stays put.
    if (phase === "play" && !frozen() && !pressed && !charging && (event.pointerType === "mouse" || aiming)) follow(event);
  });
  glass.addEventListener("pointerdown", event => {
    if (event.button || !event.isPrimary || !ready() || charging || pressed) return;
    glass.setPointerCapture(event.pointerId);
    follow(event);
    aiming = true;
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) glass.addEventListener(type, () => letGo("glass"));
  glass.addEventListener("contextmenu", event => { if (phase === "play") event.preventDefault(); });
  grabButton.addEventListener("pointerdown", event => {
    if (event.button) return;
    grabButton.setPointerCapture(event.pointerId);
    charge("pointer");
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) grabButton.addEventListener(type, () => letGo("pointer"));
  grabButton.addEventListener("contextmenu", event => event.preventDefault());
  // Assistive technology clicks and cannot hold: one press starts, the next lets go.
  grabButton.addEventListener("click", event => {
    if (event.detail) return;
    if (charging === "click") letGo("click");
    else charge("click");
  });
  // The cable is placed in pixels, so a new size also needs a new picture while the game is paused.
  new ResizeObserver(() => {
    measure();
    draw();
  }).observe(glass);
  motionButton.addEventListener("click", () => setPaused(!paused));
  levelButton.addEventListener("click", () => {
    openMenu();
    levelButtons.find(button => button.dataset.clawLevel === record.level).focus();
  });
  soundButton.addEventListener("click", () => {
    record.muted = !record.muted;
    saveRecord();
    syncControls();
    sounds.grip();
  });
  for (const button of levelButtons) button.addEventListener("click", () => {
    record.level = button.dataset.clawLevel;
    saveRecord();
    syncControls();
  });
  for (const button of view.querySelectorAll("[data-claw-start]")) {
    button.addEventListener("click", () => startRound(button.dataset.clawStart));
  }
  view.querySelector("[data-claw-again]").addEventListener("click", () => startRound(mode));
  view.querySelector("[data-claw-menu-open]").addEventListener("click", () => {
    openMenu();
    levelButtons.find(button => button.dataset.clawLevel === record.level).focus();
  });
  // A mouse click leaves the keyboard with the game, so Enter means Play and not that button again.
  for (const button of [...moveButtons, grabButton]) button.addEventListener("mousedown", event => event.preventDefault());
  for (const button of [motionButton, soundButton]) button.addEventListener("click", event => {
    if (event.detail && phase === "play") glass.focus({ preventScroll: true });
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && mode === "challenge") setPaused(true);
  });
  window.addEventListener("blur", () => {
    stopMoving();
    if (!charging) return;
    stopCharging();
    syncControls();
  });

  customizeButton.addEventListener("click", () => {
    if (claw.phase !== "idle") return;
    fillEditor();
    dialog.showModal();
  });
  animalSelect.addEventListener("change", fillEditor);
  form.addEventListener("submit", event => {
    event.preventDefault();
    const entry = Object.fromEntries(customFields.map(field => [field, form.elements[field].value.trim()]));
    const missing = customFields.find(field => !entry[field]);
    if (missing) {
      say(editorStatus, "请填写中英文名称和含义。", "Enter a name and meaning in both languages.");
      form.elements[missing].focus();
      return;
    }
    saveCustom({ ...custom, [animalSelect.value]: entry }, animalSelect.value);
  });
  removeButton.addEventListener("click", () => {
    const animal = animalSelect.value;
    const next = { ...custom };
    delete next[animal];
    saveCustom(next, animal);
  });
  form.querySelector("[data-claw-close]").addEventListener("click", () => dialog.close());

  // On the whole page, so the keys keep working after a click anywhere else.
  document.addEventListener("keydown", event => {
    if (!active || dialog.open || phase !== "play" || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.target.closest("input, textarea, select, [contenteditable], [role=dialog]")) return;
    if (moveButtons.some(button => button.dataset.clawMove === event.key)) {
      event.preventDefault();
      if (!event.repeat) press(event.key);
    } else if ((event.key === "Enter" || event.code === "Space") &&
      (event.target === grabButton || !event.target.closest("button, a, summary"))) {
      // Other buttons reached with Tab keep their own Enter and Space.
      event.preventDefault();
      if (!event.repeat) charge(event.code);
    }
  });
  document.addEventListener("keyup", event => {
    if (!active) return;
    release(event.key);
    letGo(event.code);
    // Keep the browser from turning Space into a click as well.
    if (event.code === "Space" && event.target === grabButton) event.preventDefault();
  });

  function init() {
    const entering = !active;
    active = true;
    // The first project list brings the plush names and calls this again.
    if (!window.suphyPlushAnimals) return;
    const current = JSON.stringify([...projectsById.values()].map(({ id, parent_id, name_zh, name_en, plush }) => [id, parent_id, name_zh, name_en, plush]));
    if (current !== signature) {
      signature = current;
      updateDolls();
      renderWall();
      if (phase === "play") {
        // Keep the round going; only plushies this account can no longer see leave.
        for (const toy of toys.filter(toy => !toy.held && !dolls.some(doll => doll.id === toy.doll.id))) {
          removeToy(toy);
          refill();
        }
      } else openMenu();
    }
    syncClock();
    if (entering) glass.focus({ preventScroll: true });
  }

  function stop() {
    active = false;
    if (phase === "play") openMenu();
    syncClock();
    if (dialog.open) dialog.close();
  }

  return { init, stop };
})();

function initClawMachine() { clawMachine.init(); }
function stopClawMachine() { clawMachine.stop(); }
