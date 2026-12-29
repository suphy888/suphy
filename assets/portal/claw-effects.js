/* What the claw machine shows when the claw shuts: sparks on a catch, bubbles on a miss, and light
   behind the plushie while it is carried out. Sparks and bubbles are drawn on one canvas that is only
   there while something flies. The dark and the beams are plain elements that are painted once and then
   only faded and turned, because repainting them for every frame made slow computers stutter.
   claw-machine.js says when; the game clock drives it, so pausing stops it. */
"use strict";

const createClawEffects = (glass, { canvas, dim, beams }) => {
  const TAU = Math.PI * 2;
  // The bubbles are measured for a plushie this many units high and scale with the real one.
  const PLUSH = 104;
  // Finer than this is not visible on sparks this fast, and every extra pixel costs time.
  const MAX_DENSITY = 1.25;
  const HOLD = .05;
  const styles = {
    sparks: { shake: 7, dark: .82, preset: "gold" },
    magic: { shake: 3, dark: .82, preset: "violet" },
    bubbles: { shake: 1.5, dark: .62 }
  };
  const pen = canvas.getContext("2d");
  const sparks = new SparkBurst({ maxParticles: 500 });

  let bubbles = [];
  let later = [];
  let hold = 0;
  let shake = 0;
  let dark = 0;
  let spotlight = 0;   // how dark the window stays during the ceremony
  let shine = 0;       // strength of the beams, and what it is heading for
  let shining = 0;
  let age = 0;
  let squash = 0;
  let bounce = 0;
  let doll = { x: 0, y: 0 };
  let scale = 1;
  let density = 1;
  let shown = false;

  const random = (from, to) => from + Math.random() * (to - from);
  const toward = (from, to, step) => from < to ? Math.min(to, from + step) : Math.max(to, from - step);
  // Positions come in window percentages.
  const place = point => ({ x: point.x / 100 * glass.clientWidth, y: point.y / 100 * glass.clientHeight });
  // The burst fills the window on a phone as well as on a computer.
  const reach = () => Math.max(.6, Math.min(1.1, glass.clientWidth / 570));

  /* ---------- bubbles ---------- */

  // One bubble, painted once and then stamped in every size.
  const bubble = document.createElement("canvas");
  bubble.width = bubble.height = 64;
  {
    const ink = bubble.getContext("2d");
    const skin = ink.createRadialGradient(32, 32, 14, 32, 32, 30);
    skin.addColorStop(0, "#ffffff10");
    skin.addColorStop(.72, "#9fdcff55");
    skin.addColorStop(.88, "#ffa8e6aa");
    skin.addColorStop(1, "#b9f6ffee");
    ink.fillStyle = skin;
    ink.beginPath();
    ink.arc(32, 32, 30, 0, TAU);
    ink.fill();
    ink.strokeStyle = "#fff";
    ink.lineCap = "round";
    ink.lineWidth = 3.5;
    ink.beginPath();
    ink.arc(32, 32, 21, Math.PI * 1.08, Math.PI * 1.45);
    ink.stroke();
  }

  function blow(x, y) {
    for (let index = 0; index < 24; index++) {
      bubbles.push({ x: x + random(-26, 26) * scale, y: y + random(-6, 6) * scale, wait: random(0, .28), age: 0, life: random(.7, 1.6),
        vx: random(-150, 150) * scale, vy: random(-230, -60) * scale, size: random(4, 19) * random(.6, 1) * scale, beat: random(0, 6) });
    }
  }

  function moveBubbles(dt) {
    const drag = Math.exp(-2.4 * dt);
    for (const one of bubbles) {
      one.wait -= dt;
      if (one.wait > 0) continue;
      one.age += dt;
      one.vx *= drag;
      one.vy = one.vy * drag - 70 * scale * dt;
      one.x += one.vx * dt;
      one.y += one.vy * dt;
    }
    bubbles = bubbles.filter(one => one.age < one.life);
  }

  function drawBubbles() {
    for (const one of bubbles) {
      if (one.wait > 0) continue;
      const t = one.age / one.life;
      // At the end it swells and is gone.
      const pop = Math.max(0, (t - .9) / .1);
      const size = one.size * Math.min(1, t * 9) * (1 + pop * .5);
      pen.globalAlpha = 1 - pop;
      pen.drawImage(bubble, one.x + Math.sin(one.age * 5 + one.beat) * 4 * scale - size, one.y - size, size * 2, size * 2);
    }
    pen.globalAlpha = 1;
  }

  /* ---------- the machine's side ---------- */

  function clear() {
    sparks.particles.length = sparks.flashes.length = 0;
    bubbles = [];
    later = [];
    hold = shake = dark = spotlight = shine = shining = squash = bounce = 0;
  }

  function fit() {
    density = Math.min(MAX_DENSITY, window.devicePixelRatio || 1);
    const width = Math.round(glass.clientWidth * density);
    const height = Math.round(glass.clientHeight * density);
    if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
  }

  // style is "sparks", "magic" or "bubbles".
  function burst(style, point, { plushHeight, gold = false, perfect = false, calm = false }) {
    clear();
    fit();
    scale = Math.max(.5, plushHeight / PLUSH);
    age = 0;
    const { x, y } = doll = place(point);
    hold = HOLD;
    // Reduced motion keeps the burst, which answers the player's own press, but the window stays still.
    shake = calm ? 0 : styles[style].shake * (gold ? 1.5 : 1);
    dark = styles[style].dark;
    if (style === "bubbles") {
      blow(x, y);
      sparks.burst(x, y, { count: 24, power: reach() * .4, preset: "ice" });
      return;
    }
    squash = -.22;
    bounce = 9;
    const power = reach();
    const preset = gold ? "gold" : styles[style].preset;
    sparks.burst(x, y, { count: gold ? 200 : perfect ? 140 : 110, power: gold ? power * 1.35 : power, preset });
    // Two more go off around a golden plushie on its way up.
    if (gold) later = [[.25, -70], [.42, 70]].map(([at, side]) => ({ at, x: x + side * scale, y: y - 70 * scale }));
  }

  // The prize ceremony: light turns behind the plushie until it is out of the window.
  function present({ gold }) {
    beams.classList.toggle("is-gold", gold);
    spotlight = .8;
    shining = 1;
    const { x, y } = doll;
    sparks.burst(x, y, { count: 60, power: reach() * .7, preset: gold ? "gold" : "violet" });
  }

  // A last burst at the right edge as the plushie leaves.
  function farewell(height) {
    spotlight = shining = 0;
    const { x, y } = place({ x: 98, y: Math.max(20, Math.min(70, height)) });
    sparks.burst(x, y, { count: 70, power: reach() * .8, preset: "gold" });
  }

  // Returns true while the picture holds still at the moment of contact; the game waits with it.
  function step(dt, held) {
    if (hold > 0) {
      hold -= dt;
      return true;
    }
    if (held) doll = place(held);
    age += dt;
    for (const { x, y } of later.filter(({ at }) => at <= age)) sparks.burst(x, y, { count: 70, power: reach() * .7, preset: "gold" });
    later = later.filter(({ at }) => at > age);
    sparks.update(dt);
    if (bubbles.length) moveBubbles(dt);
    bounce += (-420 * squash - 11 * bounce) * dt;
    squash += bounce * dt;
    shake *= Math.exp(-9 * dt);
    if (age > .55) dark = Math.max(spotlight, dark - 1.1 * dt);
    if (dark < spotlight) dark = toward(dark, spotlight, 2 * dt);
    shine = toward(shine, shining, 4 * dt);
    return false;
  }

  function draw() {
    // Away while they are not needed: a layer under the plushies makes their names less sharp.
    dim.hidden = !dark;
    beams.hidden = !shine;
    dim.style.opacity = dark;
    beams.style.opacity = shine;
    if (shine) beams.style.transform = `translate(${doll.x}px, ${doll.y}px) rotate(${age * 40}deg)`;
    const busy = sparks.active || bubbles.length > 0;
    if (!busy && !shown) return;
    if (busy !== shown) canvas.hidden = !busy;
    shown = busy;
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, canvas.width, canvas.height);
    // While the picture holds still only the white plushie shows.
    if (!busy || hold > 0) return;
    pen.setTransform(density, 0, 0, density, 0, 0);
    drawBubbles();
    sparks.draw(pen);
  }

  return {
    burst, present, farewell, step, draw, clear,
    get holding() { return hold > 0; },
    get squash() { return squash; },
    get dark() { return dark; },
    // In pixels, a new direction on every frame.
    get jolt() { return shake > .2 ? [random(-shake, shake) * scale, random(-shake, shake) * scale] : [0, 0]; }
  };
};
