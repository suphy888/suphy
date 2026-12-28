/* The portal supplies the same visible project tree used for its navigation.
   claw-rules.js decides how plushies move and what a grab catches; this file draws it. */
"use strict";

const clawMachine = (() => {
  const view = document.getElementById("view-claw-machine");
  const glass = view.querySelector("[data-claw-glass]");
  const held = [...view.querySelectorAll("[data-claw-held]")];
  const aimLine = view.querySelector(".claw-aim");
  const tray = view.querySelector("[data-claw-toys]");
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
  const grabLabel = view.querySelector("[data-claw-grab-label]");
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
  const moods = { sleep: "Zzz", alert: "!", hug: "♥" };
  const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
  const lanes = [50 / 3, 50, 250 / 3];
  const DROP = .55;
  const LIFT = .95;

  let custom = readCustom();
  const record = readRecord();
  let dolls = [];
  let signature = "";
  let phase = "menu";
  let mode = "challenge";
  let active = false;
  let paused = false;
  let busy = false;
  let rescue = null;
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
  function play(...notes) {
    if (record.muted) return;
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    if (!audio) {
      setPlaybackSession();
      audio = new Context();
    }
    if (audio.state === "suspended") audio.resume();
    for (const [pitch, at, length, type = "triangle", volume = .13, end = pitch] of notes) {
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
    }
  }
  const sounds = {
    start: () => play([523, 0, .12], [659, .12, .12], [784, .24, .25]),
    drop: () => play([420, 0, .5, "sine", .08, 170]),
    grip: () => play([180, 0, .07, "square", .05], [260, .07, .08, "square", .05]),
    edge: () => play([880, 0, .08, "square", .05], [880, .14, .08, "square", .05]),
    caught: () => play([659, 0, .1], [784, .1, .1], [1047, .2, .3]),
    perfect: () => play([784, 0, .08], [988, .08, .08], [1175, .16, .08], [1568, .24, .35]),
    miss: () => play([240, 0, .22, "sine", .12, 130]),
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
  const ready = () => phase === "play" && !busy && !frozen() && (mode === "free" || remaining > 0);
  const feverish = () => clock < feverUntil;

  /* ---------- plushies in the window ---------- */

  function addToy(doll, row, x) {
    const toy = clawRules.createToy(doll, row, x);
    const element = projectElement("div", "claw-toy");
    element.dataset.toy = doll.id;
    element.dataset.animal = doll.animal;
    const body = projectElement("div", "claw-toy-body");
    body.append(plush(doll));
    if (doll.animal === "duck") {
      const family = projectElement("span", "claw-family");
      family.append(plush(doll), plush(doll));
      body.append(family);
    }
    const mood = projectElement("span", "claw-mood");
    const label = projectElement("span", "claw-toy-label");
    label.append(projectElement("span", "", doll.name_zh), translated("span", "", doll.name_en));
    element.append(mood, body, label);
    Object.assign(toy, { element, body, moodLabel: mood });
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

  function refill(row) {
    const doll = nextDoll();
    if (doll) addToy(doll, row, row === 0 ? 0 : 99.9);
  }

  function fillTray() {
    toys = [];
    tray.replaceChildren();
    for (let index = 0; index < lanes.length * 2; index++) {
      const doll = nextDoll();
      if (doll) addToy(doll, Math.floor(index / lanes.length), lanes[index % lanes.length]);
    }
  }

  function removeToy(toy) {
    toys = toys.filter(other => other !== toy);
    toy.element.remove();
  }

  function draw() {
    for (const toy of toys) {
      const style = toy.element.style;
      style.setProperty("--toy-x", toy.x + "%");
      style.setProperty("--toy-height", toy.height);
      style.setProperty("--toy-lift", toy.lift);
      style.setProperty("--toy-tilt", toy.tilt + "deg");
      style.setProperty("--toy-face", toy.face);
      style.opacity = Math.max(0, Math.min(1, toy.x / 9, (100 - toy.x) / 9));
      toy.element.classList.toggle("is-gold", toy.gold);
      if (toy.moodLabel.textContent !== (moods[toy.mood] ?? "")) toy.moodLabel.textContent = moods[toy.mood] ?? "";
    }
    glass.style.setProperty("--claw-x", claw.x + "%");
    // The cable hangs from the carriage: lean it so the claw lands where the rules say.
    const depth = aimLine.offsetTop + aimLine.offsetHeight;
    glass.style.setProperty("--claw-lean", -Math.atan2(claw.sway / 100 * glass.clientWidth, depth) + "rad");
    glass.dataset.row = claw.row;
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

  function advance(dt) {
    clock += dt;
    const calm = motionPreference.matches;
    if (!(paused && mode === "free")) {
      for (const toy of toys) if (!toy.held) clawRules.stepToy(toy, dt, { level: record.level, claw, toys, calm });
    }
    clawRules.stepClaw(claw, dt, { level: record.level, locked: busy, calm });
    const due = tasks.filter(task => task.at <= clock);
    tasks = tasks.filter(task => task.at > clock);
    for (const task of due) task.action();
    if (phase !== "play" || mode !== "challenge") return;
    remaining -= dt;
    if (!golden && remaining <= clawRules.GOLD_AT) {
      const candidates = toys.filter(toy => !toy.held);
      if (candidates.length) {
        golden = true;
        candidates[Math.floor(Math.random() * candidates.length)].gold = true;
        flash("金色玩偶来了！", "Golden plushie!");
      }
    }
    if (remaining <= 0 && !busy) finishRound();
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
    grabButton.setAttribute("aria-disabled", String(!ready() && !rescue));
    grabButton.classList.toggle("is-rescue", Boolean(rescue));
    say(grabLabel, rescue ? "抓紧！" : "抓取", rescue ? "Hold on!" : "Grab");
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
    glass.classList.toggle("is-paused", frozen());
    levelButtons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.clawLevel === record.level)));
    glass.dataset.level = record.level;
    soundButton.setAttribute("aria-pressed", String(record.muted));
  }

  function renderWall() {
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
    if (paused && mode === "free") toys.forEach(clawRules.settle);
    if (paused) {
      stopMoving();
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

  function clearGrab() {
    busy = false;
    rescue = null;
    glass.classList.remove("is-dropping", "is-retracting", "is-slipping", "is-wobbling", "is-swatted", "has-catch");
    held.forEach(image => { image.hidden = true; });
  }

  function resetGame() {
    clearGrab();
    tasks = [];
    paused = false;
    pressed = null;
    claw = clawRules.createClaw();
    remaining = clawRules.ROUND;
    golden = false;
    streak = misses = feverUntil = 0;
    haul = [];
    earned = new Set();
    toast.hidden = true;
    fillTray();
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
    if (mode === "free" && motionPreference.matches) {
      paused = true;
      toys.forEach(clawRules.settle);
    }
    sounds.start();
    if (mode === "challenge") announce("60 秒，能抓几只？", "60 seconds. How many can you catch?");
    else announce("慢慢玩，不计时。", "Take your time. No clock.");
    syncControls();
    syncClock();
    glass.focus({ preventScroll: true });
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

  function celebrate() {
    if (motionPreference.matches) return;
    const burst = projectElement("div", "claw-confetti");
    burst.setAttribute("aria-hidden", "true");
    for (let index = 0; index < 16; index++) {
      const piece = projectElement("i");
      piece.style.setProperty("--turn", index / 16 + "turn");
      piece.style.setProperty("--far", 2.5 + Math.random() * 3 + "rem");
      piece.dataset.tone = index % 4;
      burst.append(piece);
    }
    glass.append(burst);
    setTimeout(() => burst.remove(), 900);
  }

  function lift(outcome, done) {
    glass.classList.remove("is-dropping", "is-wobbling");
    glass.classList.add("is-retracting");
    if (outcome) glass.classList.add(outcome);
    after(LIFT, () => {
      clearGrab();
      done();
      syncControls();
    });
  }

  function letGo(caught, zh, en, sound) {
    streak = 0;
    misses++;
    sound();
    announce(zh, en, "miss");
    lift(caught.length ? "is-slipping" : "", () => {
      for (const toy of caught) {
        toy.held = false;
        toy.element.classList.remove("is-picked");
      }
    });
    syncControls();
  }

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
      after(.5, () => refill(toy.row));
    }
    saveRecord();
    renderWall();
  }

  function secure(caught, grip) {
    streak++;
    misses = 0;
    sounds[grip === "perfect" ? "perfect" : "caught"]();
    const zh = caught.map(toy => toy.doll.name_zh).join("和");
    const en = caught.map(toy => toy.doll.name_en).join(" and ");
    const cheer = { perfect: ["完美！", "Perfect! "], steady: ["抓到了！", "Got it! "], saved: ["救回来了！", "Saved! "] }[grip];
    announce(cheer[0] + zh, cheer[1] + en, "catch");
    celebrate();
    lift("has-catch", () => {
      collect(caught);
      if (streak && streak % clawRules.FEVER_STREAK === 0) {
        feverUntil = clock + clawRules.FEVER;
        sounds.fever();
        announce("狂欢时刻！爪子变大了", "Fever time! Bigger claw", "fever");
        after(clawRules.FEVER, syncControls);
      }
    });
    syncControls();
  }

  function touchDown() {
    const help = clawRules.levels[record.level].help;
    const { grip, toys: caught } = clawRules.grab(toys, clawRules.landing(claw), claw.row, record.level,
      { fever: feverish(), helped: help > 0 && misses >= help });
    if (!grip) {
      letGo([], "抓空了！", "Missed!", sounds.miss);
      return;
    }
    caught.forEach((toy, index) => {
      toy.held = true;
      toy.element.classList.add("is-picked");
      held[index].src = sprite(toy.animal);
      held[index].hidden = false;
      held[index].classList.toggle("is-gold", toy.gold);
    });
    glass.classList.toggle("has-pair", caught.length > 1);
    if (grip !== "edge") {
      sounds.grip();
      secure(caught, grip);
      return;
    }
    // Loose grip: one more press in time saves it.
    const attempt = rescue = { caught };
    glass.classList.replace("is-dropping", "is-wobbling");
    sounds.edge();
    announce("快滑掉了，再按一次！", "Slipping! Press again!", "edge");
    syncControls();
    after(clawRules.levels[record.level].rescue, () => {
      if (rescue !== attempt) return;
      rescue = null;
      letGo(caught, "差一点，滑掉了！", "So close! It slipped.", sounds.slip);
    });
  }

  function grab() {
    if (dialog.open || frozen()) return;
    if (rescue) {
      const { caught } = rescue;
      rescue = null;
      secure(caught, "saved");
      return;
    }
    if (!ready()) return;
    const swatted = clawRules.swat(claw, toys, record.level);
    busy = true;
    claw.target = null;
    sounds.drop();
    glass.classList.add("is-dropping");
    if (swatted) {
      after(DROP * .5, () => {
        glass.classList.add("is-swatted");
        claw.x = Math.max(8, Math.min(92, claw.x + swatted.push));
        swatted.cat.mood = "alert";
        flash("小猫拍了一下爪子！", "The cat batted the claw!");
      });
    }
    after(DROP, touchDown);
    syncControls();
  }

  /* ---------- moving the claw ---------- */

  function changeRow(row) {
    if (!busy) claw.row = row;
  }

  function press(key) {
    if (phase !== "play" || frozen()) return;
    if (key === "ArrowUp" || key === "ArrowDown") { changeRow(key === "ArrowUp" ? 0 : 1); return; }
    const direction = key === "ArrowLeft" ? -1 : 1;
    pressed = { key, at: performance.now(), from: claw.x };
    claw.target = null;
    claw.direction = direction;
  }

  function release(key) {
    if (pressed?.key !== key) return;
    // A tap moves one step; holding keeps going until let go.
    if (performance.now() - pressed.at < 160 && !busy) claw.target = Math.max(8, Math.min(92, pressed.from + claw.direction * 5));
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
  glass.addEventListener("click", event => {
    if (event.target.closest("[data-claw-menu], [data-claw-result]")) return;
    if (rescue) { grab(); return; }
    if (!ready()) return;
    const bounds = glass.getBoundingClientRect();
    claw.target = Math.max(8, Math.min(92, (event.clientX - bounds.left) / bounds.width * 100));
    changeRow(event.clientY - bounds.top > bounds.height * .5 ? 1 : 0);
  });
  grabButton.addEventListener("click", grab);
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
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && mode === "challenge") setPaused(true);
  });
  window.addEventListener("blur", stopMoving);

  customizeButton.addEventListener("click", () => {
    if (busy || phase === "play" && mode === "challenge" && !paused) return;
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

  view.addEventListener("keydown", event => {
    if (dialog.open || phase !== "play" || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (moveButtons.some(button => button.dataset.clawMove === event.key)) {
      event.preventDefault();
      if (!event.repeat) press(event.key);
    } else if (event.code === "Space" &&
      (!event.target.closest("button, a, input, textarea, select, [contenteditable]") || event.target === grabButton)) {
      event.preventDefault();
      if (!event.repeat) grab();
    }
  });
  view.addEventListener("keyup", event => {
    release(event.key);
    // The press already grabbed; keep the button from clicking again.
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
          refill(toy.row);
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
