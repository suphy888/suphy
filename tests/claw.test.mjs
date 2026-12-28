import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";

const source = readFileSync(new URL("../assets/portal/claw-rules.js", import.meta.url), "utf8");
const rules = vm.runInNewContext(source + "\nclawRules");
const toy = (animal, x, row = 0) => rules.createToy({ id: animal, animal }, row, x, () => 0);
const run = (target, seconds, options, watch = () => {}) => {
  const context = { level: "normal", claw: { x: 50, row: 1 }, toys: [target], ...options };
  for (let step = 0; step < seconds * 60; step++) {
    rules.stepToy(target, 1 / 60, context);
    watch(target);
  }
};

test("A grip depends only on how well the claw is centred", () => {
  const grip = (animal, offset, level = "normal", boosts) => rules.grab([toy(animal, 50)], 50 + offset, 0, level, boosts).grip;
  assert.equal(grip("duck", 0), "perfect");
  assert.equal(grip("duck", 5), "steady");
  assert.equal(grip("duck", -9), "edge");
  assert.equal(grip("duck", 10), null);
  assert.equal(grip("bear", 5), "edge", "a heavy bear needs a better aim");
  assert.equal(grip("duck", 10, "easy"), "edge");
  assert.equal(grip("duck", 10, "hard"), null);
  assert.equal(grip("duck", 10, "normal", { fever: true }), "edge");
  assert.equal(grip("duck", 10, "normal", { helped: true }), "edge");
  assert.equal(rules.grab([toy("duck", 50, 1)], 50, 0, "easy").grip, null, "the other row is out of reach");
});

test("Every level gets harder", () => {
  const { easy, normal, hard } = rules.levels;
  for (const [a, b] of [[easy, normal], [normal, hard]]) {
    assert.ok(a.speed < b.speed && a.sway < b.sway && a.rescue > b.rescue);
    a.windows.forEach((size, index) => assert.ok(size > b.windows[index]));
  }
});

test("Every plushie can be caught at some moment on every level", () => {
  for (const level of Object.keys(rules.levels)) {
    for (const animal of ["bear", "rabbit", "panda", "fox", "frog", "bird", "cat", "koala", "duck"]) {
      let chances = 0;
      run(toy(animal, 20), 20, { level }, one => {
        assert.ok(one.x >= 0 && one.x < 100 && Number.isFinite(one.height));
        if (one.x > 8 && one.x < 92 && rules.grab([one], one.x, one.row, level).grip === "perfect") chances++;
      });
      assert.ok(chances > 120, `${animal} on ${level}: ${chances} frames`);
    }
  }
});

test("Rabbits and birds are safe in the air, frogs change rows, pandas nap", () => {
  for (const animal of ["rabbit", "bird"]) {
    const seen = new Set();
    run(toy(animal, 50), 8, {}, one => {
      seen.add(one.grounded);
      if (!one.grounded) assert.equal(rules.grab([one], one.x, 0, "easy").grip, null);
    });
    assert.equal(seen.size, 2, animal);
  }
  const rows = new Set();
  run(toy("frog", 50), 9, {}, one => { if (one.grounded) rows.add(one.row); });
  assert.equal(rows.size, 2);
  const moods = new Set();
  run(toy("panda", 50), 7, {}, one => moods.add(one.mood));
  assert.ok(moods.has("sleep"));
});

test("A fox flees the claw, then has to rest; it never does on easy", () => {
  const dashes = level => {
    const fox = toy("fox", 45);
    let count = 0;
    let before = 0;
    run(fox, 1.5, { level, claw: { x: 50, row: 0 } }, one => {
      if (one.dash > before) count++;
      before = one.dash;
    });
    return count;
  };
  assert.equal(dashes("normal"), 1);
  assert.equal(dashes("easy"), 0);
});

test("A koala hugs a neighbour, and either one brings both up", () => {
  const koala = toy("koala", 42);
  const panda = toy("panda", 50);
  rules.stepToy(koala, 1 / 60, { level: "normal", claw: { x: 0, row: 1 }, toys: [koala, panda] });
  assert.equal(koala.friend, panda);
  for (const x of [koala.x, panda.x]) assert.equal(rules.grab([koala, panda], x, 0, "normal").toys.length, 2);
});

test("A cat bats only a claw that has not settled", () => {
  const claw = { ...rules.createClaw(), still: 0 };
  const cats = [toy("cat", 52)];
  assert.ok(rules.swat(claw, cats, "normal").push < 0);
  assert.equal(rules.swat(claw, cats, "easy"), null);
  assert.equal(rules.swat({ ...claw, still: 1 }, cats, "normal"), null);
});

test("The claw reaches its target, stays in the window and settles", () => {
  for (const level of Object.keys(rules.levels)) {
    const claw = rules.createClaw();
    let widest = 0;
    claw.target = 80;
    for (let step = 0; step < 60 * 5; step++) {
      rules.stepClaw(claw, 1 / 60, { level });
      widest = Math.max(widest, Math.abs(claw.sway));
    }
    assert.ok(Math.abs(claw.x - 80) < 1 && Math.abs(claw.sway) < .3, `${level}: ${claw.x} ${claw.sway}`);
    if (level === "easy") assert.equal(widest, 0);
    else assert.ok(widest > .8 && widest < 14, `${level} swings ${widest}`);
    claw.direction = -1;
    for (let step = 0; step < 60 * 4; step++) rules.stepClaw(claw, 1 / 60, { level });
    assert.equal(claw.x, 8);
  }
});
