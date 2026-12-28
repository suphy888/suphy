import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";

const source = readFileSync(new URL("../assets/portal/claw-rules.js", import.meta.url), "utf8");
const rules = vm.runInNewContext(source + "\nclawRules");
const levels = Object.keys(rules.levels);
const body = { width: 20, height: 24 };
const DT = 1 / 60;
const toy = (animal, x, row = 0) => rules.createToy({ id: animal, animal }, row, x, () => 0);
const idle = { phase: "idle", x: 50, y: 13 };
const walk = (one, seconds, options, watch = () => {}) => {
  for (let step = 0; step < seconds * 60; step++) {
    rules.stepToy(one, DT, { level: "normal", claw: idle, toys: [one], ...options });
    watch(one);
  }
};
// Runs the claw until it says one of the wanted things; returns every event with its time.
const runClaw = (claw, until, level = "easy") => {
  const events = [];
  for (let step = 1; step < 60 * 12; step++) {
    const event = rules.stepClaw(claw, DT, { level });
    if (event) events.push([event, step * DT]);
    if (event === until) return events;
  }
  assert.fail("never got to " + until + ": " + JSON.stringify(events));
};
const hold = (claw, seconds, level = "easy") => {
  assert.ok(rules.press(claw));
  for (let step = 0; step < Math.round(seconds * 60); step++) rules.stepClaw(claw, DT, { level });
};

test("The claw drops for exactly as long as the button was held, then opens and shuts", () => {
  for (const seconds of [.3, .7, 1.2]) {
    const claw = rules.createClaw();
    hold(claw, seconds);
    assert.equal(claw.y, rules.TOP, "it stays up while charging");
    assert.equal(rules.release(claw), "drop");
    const [[stop, at]] = runClaw(claw, "stop");
    assert.equal(stop, "stop");
    assert.ok(Math.abs(at - seconds) < .04, `${seconds}s hold dropped for ${at}s`);
    assert.ok(Math.abs(claw.y - rules.depth(seconds)) < .01);
    let widest = 0;
    let event = null;
    while (event !== "grab") {
      event = rules.stepClaw(claw, DT, { level: "easy" });
      widest = Math.max(widest, claw.grip);
    }
    assert.equal(widest, 1);
    assert.equal(claw.grip, 0);
  }
});

test("Holding to the limit lets go by itself and takes the claw out of the window", () => {
  const claw = rules.createClaw();
  rules.press(claw);
  const [[event, at]] = runClaw(claw, "full");
  assert.equal(event, "full");
  assert.ok(Math.abs(at - rules.MAX_HOLD) < .04);
  assert.equal(rules.release(claw), null, "letting go later changes nothing");
  runClaw(claw, "grab");
  assert.ok(claw.y > 100);
  for (const level of levels) {
    const low = toy("bear", 50, 2);
    assert.equal(rules.grab([low], rules.tip(claw), body, level).ring, null);
  }
});

test("A tap or a cancelled hold does not use up a try, and a busy claw ignores Play", () => {
  const claw = rules.createClaw();
  hold(claw, .05);
  assert.equal(rules.release(claw), "tap");
  assert.equal(claw.phase, "idle");
  hold(claw, .5);
  rules.cancel(claw);
  assert.equal(claw.phase, "idle");
  hold(claw, .5);
  rules.release(claw);
  assert.equal(rules.press(claw), false);
});

test("The claw cannot move sideways once Play is held", () => {
  const claw = rules.createClaw();
  claw.direction = 1;
  for (let step = 0; step < 20; step++) rules.stepClaw(claw, DT, { level: "hard" });
  const { x } = claw;
  assert.ok(x > 50);
  hold(claw, .6, "hard");
  assert.equal(claw.x, x);
});

test("A catch is lifted, shown and tossed out on the right, then the claw returns; a slip lets go on the way up", () => {
  const claw = rules.createClaw();
  hold(claw, .6);
  rules.release(claw);
  runClaw(claw, "grab");
  claw.cargo = true;
  const ceremony = runClaw(claw, "release");
  assert.deepEqual(ceremony.map(([name]) => name), ["show", "release"]);
  assert.ok(claw.x > 75 && claw.y > rules.TOP, "it lets go on the right, below the rail");
  assert.ok(rules.celebrating(claw));
  const from = claw.x;
  const start = claw.clock;
  const end = runClaw(claw, "delivered");
  assert.ok(from + rules.toss(start + end[0][1]).x > 110, "the plushie is out of the window by then");
  assert.ok(!rules.celebrating(claw));
  assert.deepEqual(runClaw(claw, "ready").map(([name]) => name), ["ready"]);
  assert.equal(claw.x, 50);
  assert.equal(claw.y, rules.TOP);

  // A catch right of the exit is not carried back.
  claw.x = 92;
  hold(claw, .6);
  rules.release(claw);
  runClaw(claw, "grab");
  claw.cargo = true;
  runClaw(claw, "release");
  assert.equal(claw.x, 92);
  runClaw(claw, "ready");
  claw.x = 50;

  hold(claw, .6);
  rules.release(claw);
  runClaw(claw, "grab");
  claw.cargo = true;
  claw.slipAt = 40;
  assert.deepEqual(runClaw(claw, "ready").map(([name]) => name), ["slip", "ready"]);
});

test("Nested ellipses decide the ring, and each ring has its own chance", () => {
  const duck = toy("duck", 50, 1);
  const size = rules.zone(duck, body, "normal");
  const at = share => rules.grab([duck], { x: 50 + size.x * share, y: duck.y }, body, "normal");
  assert.equal(at(.3).ring, "inner");
  assert.equal(at(.6).ring, "middle");
  assert.equal(at(.95).ring, "outer");
  assert.equal(at(1.05).ring, null);
  assert.equal(rules.grab([duck], { x: 50, y: duck.y - size.y * .95 }, body, "normal").ring, "outer");
  assert.equal(rules.grab([duck], { x: 50 + size.x * .8, y: duck.y + size.y * .8 }, body, "normal").ring, null, "an ellipse, not a box");

  // For now every ring holds, whatever the dice say.
  for (const share of [.3, .6, .95]) {
    assert.equal(rules.grab([duck], { x: 50 + size.x * share, y: duck.y }, body, "normal", {}, () => .999).holds, true);
  }
  const outer = rules.rings.find(ring => ring.name === "outer");
  outer.chance = .5;
  const roll = dice => rules.grab([duck], { x: 50 + size.x * .95, y: duck.y }, body, "normal", {}, () => dice).holds;
  assert.equal(roll(.49), true);
  assert.equal(roll(.5), false);
  outer.chance = 1;
});

test("Zones shrink with the level and grow in a fever or after misses", () => {
  const width = (level, boosts) => rules.zone(toy("panda", 50), body, level, boosts).x;
  assert.ok(width("easy") > width("normal") && width("normal") > width("hard"));
  assert.ok(width("hard", { fever: true }) > width("hard"));
  assert.ok(width("easy", { helped: true }) > width("easy"));
});

test("The nearest plushie wins where zones overlap, and a hugging koala comes along", () => {
  const near = toy("panda", 50);
  const far = toy("duck", 55);
  assert.equal(rules.grab([far, near], { x: 51, y: near.y }, body, "easy").toys[0], near);
  const koala = toy("koala", 42);
  rules.stepToy(koala, DT, { level: "normal", claw: idle, toys: [koala, near] });
  assert.equal(koala.friend, near);
  for (const one of [koala, near]) {
    assert.equal(rules.grab([koala, near], { x: one.x, y: one.y }, body, "normal").toys.length, 2);
  }
});

test("Plushies stop on easy while the claw drops, and keep going on the other levels", () => {
  for (const level of levels) {
    const duck = toy("duck", 50);
    walk(duck, .5, { level, claw: { phase: "down", x: 10, y: 30 } });
    assert.equal(duck.x === 50, level === "easy", level);
  }
});

test("Every plushie stays where the claw can reach it", () => {
  for (const level of levels) {
    for (const animal of ["bear", "rabbit", "panda", "fox", "frog", "bird", "cat", "koala", "duck"]) {
      for (const row of [0, 1, 2]) {
        walk(toy(animal, 20, row), 14, { level }, one => {
          assert.ok(one.x >= 0 && one.x < 100, `${animal} x ${one.x}`);
          assert.ok(one.y > rules.depth(rules.MIN_HOLD) && one.y < 90, `${animal} y ${one.y}`);
        });
      }
    }
  }
});

test("Frogs visit every shelf, pandas nap, and only expert foxes dodge", () => {
  const rows = new Set();
  walk(toy("frog", 50), 18, {}, one => rows.add(one.row));
  assert.equal(rows.size, 3);
  const moods = new Set();
  walk(toy("panda", 50), 7, {}, one => moods.add(one.mood));
  assert.ok(moods.has("sleep"));
  for (const level of levels) {
    let dashed = false;
    walk(toy("fox", 45), .5, { level, claw: { phase: "down", x: 50, y: 20 } }, one => { dashed ||= one.dash > 0; });
    assert.equal(dashed, level === "hard", level);
  }
});

test("A miss says what to change", () => {
  const duck = [toy("duck", 50, 1)];
  assert.equal(rules.advice(duck, { x: 50, y: 118 }, body), "over");
  assert.equal(rules.advice(duck, { x: 52, y: 35 }, body), "longer");
  assert.equal(rules.advice(duck, { x: 52, y: 80 }, body), "shorter");
  assert.equal(rules.advice(duck, { x: 75, y: 56 }, body), "aside");
});

test("The claw reaches its target, stays in the window and settles", () => {
  for (const level of levels) {
    const claw = rules.createClaw();
    let widest = 0;
    claw.target = 80;
    for (let step = 0; step < 60 * 5; step++) {
      rules.stepClaw(claw, DT, { level });
      widest = Math.max(widest, Math.abs(claw.sway));
    }
    assert.ok(Math.abs(claw.x - 80) < 1 && Math.abs(claw.sway) < .3, `${level}: ${claw.x} ${claw.sway}`);
    if (level === "hard") assert.ok(widest > .8 && widest < 14, `swings ${widest}`);
    else assert.equal(widest, 0);
    claw.direction = -1;
    for (let step = 0; step < 60 * 4; step++) rules.stepClaw(claw, DT, { level });
    assert.equal(claw.x, 8);
  }
});
