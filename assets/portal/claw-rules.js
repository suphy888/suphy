/* Claw machine rules: how plushies behave, how the claw works and what it catches.
   No DOM here, so tests can run it. Positions are percentages of the window's width (x)
   and height (y, downwards), times are seconds. */
"use strict";

const clawRules = (() => {
  // zone: size of the catch ellipse against the plushie's own shape.
  // freeze: plushies stop while the claw is on its way down. dodge: seconds a fox rests between dashes (0: no dashes).
  // help: misses in a row before the zone grows (0: never).
  const levels = {
    easy: { speed: 6, zone: 1.1, freeze: true, accel: 260, sway: 0, dodge: 0, help: 2 },
    normal: { speed: 12, zone: .7, freeze: false, accel: 200, sway: 0, dodge: 0, help: 3 },
    hard: { speed: 19, zone: .4, freeze: false, accel: 130, sway: 1.1, dodge: 2, help: 0 }
  };
  // Concentric catch ellipses, from the inside out: size against the whole zone, and the chance
  // that a grip there holds. Every ring holds for now; to make outer grips risky, try 1, .8 and .5.
  const rings = [
    { name: "inner", size: .4, chance: 1 },
    { name: "middle", size: .7, chance: 1 },
    { name: "outer", size: 1, chance: 1 }
  ];
  // Some plushies are easier or harder to hold than their size suggests.
  const zones = { bear: 1.1, rabbit: 1, panda: 1, fox: .9, frog: .9, bird: .85, cat: .95, koala: 1, duck: 1.1 };

  const ROUND = 60;
  const FEVER = 8;
  const FEVER_STREAK = 3;
  const GOLD_AT = 38;

  const MAX_HOLD = 1.6;
  const MIN_HOLD = .1;
  const TOP = 13;     // where the closed claw hangs
  const OUT = 118;    // where the longest hold takes it: below the window
  const DROP_SPEED = (OUT - TOP) / MAX_HOLD;
  const OPEN = .2;
  const SHUT = .3;
  const RISE_SPEED = 170;
  const RETURN_SPEED = 150;
  // The prize ceremony: lift slowly, show the plushie, carry it to the right and toss it out there.
  const LIFT = 27;
  const LIFT_SPEED = 60;
  const SHOW = .7;
  const CARRY_SPEED = 50;
  const EXIT = 78;
  const RELEASE = 1.45;
  const CLAW_SPEED = 55;

  const shelves = [31, 53, 75];
  const steady = new Set(["bear", "panda", "fox", "cat", "duck"]);
  const wrap = x => ((x % 100) + 100) % 100;
  const heading = row => row === 1 ? -1 : 1;

  /* ---------- plushies ---------- */

  function createToy(doll, row, x, random = Math.random) {
    return { doll, animal: doll.animal, row, x: wrap(x), y: shelves[row], tilt: 0, mood: "", face: heading(row),
      clock: random() * 3, dash: 0, rest: 0, friend: null, gold: false, held: false, above: 0 };
  }

  function stepToy(toy, dt, { level, claw, toys, calm = false }) {
    const rules = levels[level];
    // A plushie that slipped out of the claw falls back to its place.
    if (toy.above) toy.above = toy.above < 0 ? Math.min(0, toy.above + 150 * dt) : Math.max(0, toy.above - 150 * dt);
    if (rules.freeze && ["down", "open", "shut"].includes(claw.phase)) {
      toy.mood = "look";
      return;
    }
    toy.clock += dt;
    let pace = toy.gold ? 1.4 : 1;
    let direction = heading(toy.row);
    let rise = 0;
    toy.tilt = 0;
    toy.mood = "";
    let base = shelves[toy.row];
    if (toy.animal === "bear") {
      pace *= .65;
      toy.tilt = Math.sin(toy.clock * 4) * 4;
    } else if (toy.animal === "rabbit") {
      const beat = toy.clock % 1.5;
      if (beat < .65) {
        pace *= 2.3;
        rise = Math.sin(beat / .65 * Math.PI) * 9;
      } else pace = 0;
    } else if (toy.animal === "panda") {
      const beat = toy.clock % 6;
      if (beat > 3.8) {
        pace = 0;
        toy.mood = "sleep";
        toy.tilt = 12;
      } else if (beat > 3) {
        pace *= 2;
        toy.tilt = (beat - 3) / .8 * 360;
      }
    } else if (toy.animal === "fox") {
      toy.rest = Math.max(0, toy.rest - dt);
      if (toy.dash > 0) {
        toy.dash -= dt;
        pace *= 2.6;
        direction = toy.flee;
        toy.mood = "alert";
      } else if (rules.dodge && !toy.rest && claw.phase === "down" && Math.abs(claw.x - toy.x) < 13 && claw.y < toy.y) {
        toy.dash = .5;
        toy.rest = .5 + rules.dodge;
        toy.flee = toy.x < claw.x ? -1 : 1;
      }
    } else if (toy.animal === "frog") {
      // Down the shelves and up again, one jump at a time.
      const beat = toy.clock % 4;
      if (beat > 3.4) {
        if (toy.from === undefined) {
          toy.from = toy.row;
          if (toy.row === 0) toy.way = 1;
          else if (toy.row === shelves.length - 1) toy.way = -1;
          toy.row += toy.way ?? 1;
        }
        const progress = (beat - 3.4) / .6;
        base = shelves[toy.from] + (shelves[toy.row] - shelves[toy.from]) * progress;
        rise = Math.sin(progress * Math.PI) * 8;
        pace = 0;
      } else {
        toy.from = undefined;
        base = shelves[toy.row];
        if (beat > 2.7) {
          pace = 0;
          toy.mood = "alert";
        }
      }
    } else if (toy.animal === "bird") {
      rise = Math.sin(toy.clock * 1.7) * 7;
      toy.tilt = Math.sin(toy.clock * 14) * 5;
    } else if (toy.animal === "cat") {
      // Prowls, stops to stare, then pounces.
      const beat = toy.clock % 3.6;
      if (beat > 3) pace *= 2.6;
      else if (beat > 1.8) {
        pace = 0;
        toy.mood = "alert";
      }
    } else if (toy.animal === "koala") {
      if (toy.friend && (!toys.includes(toy.friend) || toy.friend.held)) toy.friend = null;
      toy.friend ??= toys.find(other => steady.has(other.animal) && !other.held && other.row === toy.row
        && Math.abs(other.x - toy.x) < 12 && !toys.some(third => third.friend === other)) ?? null;
      if (toy.friend) {
        toy.x = wrap(toy.friend.x - heading(toy.row) * 8);
        toy.y = base - toy.above;
        toy.face = toy.friend.face;
        toy.tilt = heading(toy.row) * 14;
        toy.mood = "hug";
        return;
      }
      pace *= 1.4;
    } else if (toy.animal === "duck") {
      toy.tilt = Math.sin(toy.clock * 9) * 5;
    }
    if (calm) {
      rise = 0;
      toy.tilt = 0;
      pace *= .6;
    }
    toy.face = direction;
    toy.x = wrap(toy.x + direction * rules.speed * pace * dt);
    toy.y = base - rise - toy.above;
  }

  /* ---------- the claw ---------- */

  // phase: idle → charge → down → open → shut → up → (show → carry → release → return →) idle
  function createClaw() {
    return { phase: "idle", clock: 0, hold: 0, x: 50, y: TOP, grip: 0, home: 50, cargo: false, slipAt: null,
      speed: 0, direction: 0, target: null, sway: 0, swing: 0 };
  }

  const enter = (claw, phase) => {
    claw.phase = phase;
    claw.clock = 0;
  };

  function press(claw) {
    if (claw.phase !== "idle") return false;
    enter(claw, "charge");
    claw.hold = claw.speed = 0;
    claw.target = null;
    claw.home = claw.x;
    return true;
  }

  // "drop" sends the claw down for as long as the button was held; "tap" was too short to count.
  function release(claw) {
    if (claw.phase !== "charge") return null;
    if (claw.hold < MIN_HOLD) {
      enter(claw, "idle");
      return "tap";
    }
    enter(claw, "down");
    return "drop";
  }

  function cancel(claw) {
    if (claw.phase === "charge") enter(claw, "idle");
  }

  const depth = hold => TOP + DROP_SPEED * hold;
  // Where the tips meet. The machine swings on expert, so this is not always right below the carriage.
  const tip = claw => ({ x: claw.x + claw.sway, y: claw.y });

  function stepCarriage(claw, dt, { level, calm = false }) {
    const { accel, sway } = levels[level];
    const before = claw.speed;
    if (claw.phase === "idle") {
      let wanted = claw.direction * CLAW_SPEED;
      if (!claw.direction && claw.target !== null) {
        const distance = claw.target - claw.x;
        wanted = Math.sign(distance) * Math.min(CLAW_SPEED, Math.sqrt(2 * accel * .8 * Math.abs(distance)));
        if (Math.abs(distance) < .4 && Math.abs(claw.speed) < 8) {
          claw.x = claw.target;
          claw.target = null;
          wanted = claw.speed = 0;
        }
      }
      claw.speed += Math.max(-accel * dt, Math.min(accel * dt, wanted - claw.speed));
      claw.x += claw.speed * dt;
      if (claw.x < 8 || claw.x > 92) {
        claw.x = Math.max(8, Math.min(92, claw.x));
        claw.speed = 0;
        claw.target = null;
      }
    }
    const push = claw.phase === "idle" && dt ? (claw.speed - before) / dt : 0;
    claw.swing += (-25 * claw.sway - 2.2 * claw.swing - push * (calm ? 0 : sway)) * dt;
    claw.sway += claw.swing * dt;
  }

  const toward = (from, to, step) => from < to ? Math.min(to, from + step) : Math.max(to, from - step);

  // Moves the claw on and names what just happened: "full", "stop", "grab", "slip", "show", "release", "delivered" or "ready".
  function stepClaw(claw, dt, options) {
    stepCarriage(claw, dt, options);
    claw.clock += dt;
    if (claw.phase === "charge") {
      claw.hold = Math.min(MAX_HOLD, claw.hold + dt);
      if (claw.hold < MAX_HOLD) return null;
      enter(claw, "down");
      return "full";
    }
    if (claw.phase === "down") {
      claw.y = depth(Math.min(claw.clock, claw.hold));
      if (claw.clock < claw.hold) return null;
      enter(claw, "open");
      return "stop";
    }
    if (claw.phase === "open") {
      claw.grip = Math.min(1, claw.clock / OPEN);
      if (claw.clock >= OPEN) enter(claw, "shut");
      return null;
    }
    if (claw.phase === "shut") {
      claw.grip = Math.max(0, 1 - claw.clock / SHUT);
      if (claw.clock < SHUT) return null;
      enter(claw, "up");
      return "grab";
    }
    if (claw.phase === "up") {
      claw.y = claw.cargo ? toward(claw.y, LIFT, LIFT_SPEED * dt) : toward(claw.y, TOP, RISE_SPEED * dt);
      if (claw.slipAt !== null && claw.y <= claw.slipAt) {
        claw.slipAt = null;
        claw.cargo = false;
        return "slip";
      }
      if (claw.y !== (claw.cargo ? LIFT : TOP)) return null;
      enter(claw, claw.cargo ? "show" : "idle");
      return claw.cargo ? "show" : "ready";
    }
    if (claw.phase === "show") {
      if (claw.clock >= SHOW) enter(claw, "carry");
      return null;
    }
    if (claw.phase === "carry") {
      // Starts gently. A catch further right than the exit is tossed from where it is.
      claw.x = Math.max(claw.x, toward(claw.x, EXIT, CARRY_SPEED * Math.min(1, claw.clock / .4) * dt));
      if (claw.x < EXIT) return null;
      enter(claw, "release");
      return "release";
    }
    if (claw.phase === "release") {
      claw.grip = Math.min(1, claw.clock / OPEN);
      if (claw.clock < RELEASE) return null;
      claw.cargo = false;
      enter(claw, "return");
      return "delivered";
    }
    if (claw.phase === "return") {
      claw.grip = Math.max(0, claw.grip - dt / OPEN);
      claw.x = toward(claw.x, claw.home, RETURN_SPEED * dt);
      claw.y = toward(claw.y, TOP, RISE_SPEED * dt);
      if (claw.x !== claw.home || claw.y !== TOP || claw.grip > 0) return null;
      enter(claw, "idle");
      return "ready";
    }
    return null;
  }

  // Where a tossed plushie is, against where the claw let go: a small hop, then out over the right edge.
  function toss(clock) {
    const t = Math.max(0, clock - OPEN * .6);
    return { x: 30 * t, y: -50 * t + 46 * t * t, tilt: 280 * t };
  }

  // The round's clock waits during the ceremony, so taking its time costs the player nothing.
  const celebrating = claw => ["show", "carry", "release"].includes(claw.phase);

  /* ---------- catching ---------- */

  // Half width and half height of the outer ellipse. body is the size of a plushie in window percentages.
  function zone(toy, body, level, { fever = false, helped = false } = {}) {
    // On easy no plushie is harder than its looks: touching it is enough.
    const own = zones[toy.animal] ?? 1;
    const scale = levels[level].zone * (level === "easy" ? Math.max(1, own) : own) * (fever ? 1.4 : 1) * (helped ? 1.3 : 1);
    return { x: body.width * .47 * scale, y: body.height * .49 * scale };
  }

  // The nearest plushie whose zone holds the point, the ring it is in, and whether the grip holds.
  function grab(toys, point, body, level, boosts, random = Math.random) {
    let best = null;
    for (const toy of toys) {
      if (toy.held) continue;
      const size = zone(toy, body, level, boosts);
      const distance = Math.hypot((toy.x - point.x) / size.x, (toy.y - point.y) / size.y);
      if (distance <= 1 && (!best || distance < best.distance)) best = { toy, distance };
    }
    if (!best) return { ring: null, holds: false, toys: [] };
    const ring = rings.find(({ size }) => best.distance <= size);
    const hugging = toys.find(other => other.friend === best.toy) ?? best.toy.friend;
    return { ring: ring.name, holds: random() < ring.chance, toys: hugging ? [best.toy, hugging] : [best.toy] };
  }

  // After a miss: what to change next time, judged by the plushie closest to the claw.
  function advice(toys, point, body) {
    if (point.y >= 100) return "over";
    const near = toys.filter(toy => !toy.held && Math.abs(toy.x - point.x) < body.width * .5)
      .sort((a, b) => Math.abs(a.y - point.y) - Math.abs(b.y - point.y))[0];
    if (!near) return "aside";
    if (Math.abs(near.y - point.y) < body.height * .25) return "aside";
    return near.y > point.y ? "longer" : "shorter";
  }

  return { levels, rings, shelves, ROUND, FEVER, FEVER_STREAK, GOLD_AT, MAX_HOLD, MIN_HOLD, TOP, OUT, LIFT, createToy, stepToy,
    createClaw, press, release, cancel, stepClaw, depth, tip, toss, celebrating, zone, grab, advice };
})();
