/* Claw machine rules: how plushies behave, how the claw swings and what a grab catches.
   No DOM here, so tests can run it. Positions are percentages of the window width,
   times are seconds, row 0 is the upper row and row 1 the lower one. */
"use strict";

const clawRules = (() => {
  // windows: how far off centre a perfect, steady and edge grip may be.
  // dodge: seconds a fox needs before it can dash again (0: it never dashes).
  const levels = {
    easy: { speed: 7, windows: [5, 9, 13], rescue: 1.6, accel: 260, sway: 0, dodge: 0, swat: false, help: 2 },
    normal: { speed: 13, windows: [3.5, 6.5, 9.5], rescue: .9, accel: 170, sway: .35, dodge: 2.6, swat: true, help: 3 },
    hard: { speed: 21, windows: [2.4, 4.4, 6.6], rescue: .5, accel: 120, sway: 1.3, dodge: 1.5, swat: true, help: 0 }
  };
  const ROUND = 60;
  const FEVER = 8;
  const FEVER_STREAK = 3;
  const GOLD_AT = 38;
  const CLAW_SPEED = 55;
  const steady = new Set(["bear", "panda", "fox", "cat", "duck"]);

  const wrap = x => ((x % 100) + 100) % 100;
  const heading = row => row === 0 ? 1 : -1;

  function createToy(doll, row, x, random = Math.random) {
    return { doll, animal: doll.animal, row, x: wrap(x), height: row, lift: 0, tilt: 0, mood: "", grounded: true,
      face: heading(row), clock: random() * 3, dash: 0, rest: 0, friend: null, gold: false, held: false };
  }

  // Frogs change rows and birds go up and down; the others only move along their row.
  function stepToy(toy, dt, { level, claw, toys, calm = false }) {
    const rules = levels[level];
    toy.clock += dt;
    let pace = toy.gold ? 1.4 : 1;
    let direction = heading(toy.row);
    toy.lift = 0;
    toy.tilt = 0;
    toy.mood = "";
    toy.grounded = true;
    if (toy.animal === "bear") {
      pace *= .65;
      toy.tilt = Math.sin(toy.clock * 4) * 4;
    } else if (toy.animal === "rabbit") {
      const beat = toy.clock % 1.5;
      if (beat < .65) {
        pace *= 2.3;
        toy.lift = Math.sin(beat / .65 * Math.PI);
        toy.grounded = toy.lift < .3;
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
        pace *= 3;
        direction = toy.flee;
        toy.mood = "alert";
      } else if (rules.dodge && !toy.rest && claw.row === toy.row && Math.abs(claw.x - toy.x) < 13) {
        toy.dash = .55;
        toy.rest = .55 + rules.dodge;
        toy.flee = toy.x < claw.x ? -1 : 1;
      }
    } else if (toy.animal === "frog") {
      const beat = toy.clock % 4;
      if (beat > 3.4) {
        // The first half of the jump leaves this row, the second half lands on the other.
        const progress = (beat - 3.4) / .6;
        toy.from ??= toy.row;
        toy.row = 1 - toy.from;
        toy.height = toy.from + (toy.row - toy.from) * progress;
        toy.lift = Math.sin(progress * Math.PI);
        toy.grounded = false;
        pace = 0;
      } else {
        toy.from = undefined;
        toy.height = toy.row;
        if (beat > 2.7) {
          pace = 0;
          toy.mood = "alert";
        }
      }
    } else if (toy.animal === "bird") {
      toy.lift = Math.max(0, Math.sin(toy.clock * 1.7));
      toy.grounded = toy.lift < .3;
      toy.tilt = toy.grounded ? 0 : Math.sin(toy.clock * 14) * 7;
    } else if (toy.animal === "koala") {
      if (toy.friend && !toys.includes(toy.friend)) toy.friend = null;
      toy.friend ??= toys.find(other => steady.has(other.animal) && !other.held && other.row === toy.row
        && Math.abs(other.x - toy.x) < 12 && !toys.some(third => third.friend === other)) ?? null;
      if (toy.friend) {
        toy.x = wrap(toy.friend.x - heading(toy.row) * 8);
        toy.face = toy.friend.face;
        toy.tilt = heading(toy.row) * 14;
        toy.mood = "hug";
        return;
      }
      pace *= 1.4;
    } else if (toy.animal === "duck") {
      toy.tilt = Math.sin(toy.clock * 9) * 5;
    }
    toy.face = direction;
    toy.x = wrap(toy.x + direction * rules.speed * pace * dt * (calm ? .6 : 1));
    if (calm) {
      toy.lift = 0;
      toy.tilt = 0;
      if (toy.animal === "frog") toy.height = toy.row;
      toy.grounded = true;
    }
  }

  // Bring everything down to where a paused machine can still be played.
  function settle(toy) {
    toy.lift = 0;
    toy.tilt = 0;
    toy.height = toy.row;
    toy.grounded = true;
  }

  function createClaw() {
    return { x: 50, row: 0, speed: 0, direction: 0, target: null, sway: 0, swing: 0, still: 1 };
  }

  // The claw gathers speed, coasts to a stop and swings; harder levels swing more.
  function stepClaw(claw, dt, { level, locked = false, calm = false }) {
    const { accel, sway } = levels[level];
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
    if (locked) wanted = claw.speed = 0;
    const before = claw.speed;
    const change = Math.max(-accel * dt, Math.min(accel * dt, wanted - claw.speed));
    claw.speed += change;
    claw.x += claw.speed * dt;
    if (claw.x < 8 || claw.x > 92) {
      claw.x = Math.max(8, Math.min(92, claw.x));
      claw.speed = 0;
      claw.target = null;
    }
    claw.still = Math.abs(claw.speed) > 1 ? 0 : claw.still + dt;
    const push = locked || !dt ? 0 : (claw.speed - before) / dt;
    claw.swing += (-25 * claw.sway - 2.2 * claw.swing - push * (calm ? 0 : sway)) * dt;
    claw.sway += claw.swing * dt;
  }

  // Where the claw touches down, and which way a cat bats it when it has not settled.
  const landing = claw => claw.x + claw.sway;
  function swat(claw, toys, level) {
    if (!levels[level].swat || claw.still > .45) return null;
    const cat = toys.find(toy => toy.animal === "cat" && !toy.held && toy.row === claw.row && Math.abs(toy.x - claw.x) < 12);
    return cat ? { cat, push: claw.x < cat.x ? -8 : 8 } : null;
  }

  function reach(toy, level, { fever = false, helped = false } = {}) {
    let scale = toy.animal === "bear" ? .72 : 1;
    if (fever) scale *= 1.5;
    if (helped) scale *= 1.4;
    return levels[level].windows.map(size => size * scale);
  }

  // grip: "perfect", "steady", "edge" (about to slip) or null for a miss.
  function grab(toys, x, row, level, boosts) {
    const toy = toys.filter(candidate => candidate.row === row && candidate.grounded && !candidate.held)
      .sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))
      .find(candidate => Math.abs(candidate.x - x) <= reach(candidate, level, boosts)[2]);
    if (!toy) return { grip: null, toys: [] };
    const [perfect, held] = reach(toy, level, boosts);
    const distance = Math.abs(toy.x - x);
    const hugging = toys.find(other => other.friend === toy) ?? toy.friend;
    return { grip: distance <= perfect ? "perfect" : distance <= held ? "steady" : "edge",
      toys: hugging ? [toy, hugging] : [toy] };
  }

  return { levels, ROUND, FEVER, FEVER_STREAK, GOLD_AT, createToy, stepToy, settle, createClaw, stepClaw, landing, swat, reach, grab };
})();
