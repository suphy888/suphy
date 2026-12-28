/* What the claw machine shows when the claw shuts: a burst of sparks or of starlight on a catch,
   bubbles on a miss. Everything is worked out frame by frame on two canvases, one behind the
   plushies and one in front. claw-machine.js says when; the game clock drives it, so pausing stops it. */
"use strict";

const createClawEffects = (glass, { back, front }) => {
  const TAU = Math.PI * 2;
  // Lengths below are for a plushie this many units high; the drawing scales with the real one.
  const PLUSH = 104;
  const CANDY = ["#ff7ac2", "#ffd45e", "#7ce7ff", "#b79bff", "#8dffc4"];
  const GOLD = ["#ffd45e", "#ffb52e", "#fff0a8"];
  const styles = {
    sparks: { hold: .09, shake: 9, dark: .82 },
    magic: { hold: .05, shake: 3, dark: .82 },
    bubbles: { hold: .03, shake: 1.5, dark: .62 }
  };
  const layers = [back, front].map(canvas => ({ canvas, pen: canvas.getContext("2d") }));

  let parts = [];
  let hold = 0;
  let shake = 0;
  let dark = 0;
  let spotlight = 0;   // how dark the window stays during the ceremony
  let age = 0;
  let squash = 0;
  let bounce = 0;
  let trail = null;
  let doll = { x: 0, y: 0 };
  let scale = 1;
  let shown = false;
  let shade = "#1d0a3f";

  const random = (from, to) => from + Math.random() * (to - from);
  const pick = list => list[Math.floor(Math.random() * list.length)];
  const clamp = value => Math.max(0, Math.min(1, value));
  const easeOut = t => 1 - (1 - clamp(t)) ** 3;

  /* ---------- drawing ---------- */

  // One soft light per colour, painted once: gradients are too slow to make for every spark.
  const glows = new Map();
  function glow(color) {
    if (!glows.has(color)) {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 64;
      const pen = canvas.getContext("2d");
      const fade = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
      fade.addColorStop(0, color);
      fade.addColorStop(.22, color + "88");
      fade.addColorStop(.55, color + "26");
      fade.addColorStop(1, color + "00");
      pen.fillStyle = fade;
      pen.fillRect(0, 0, 64, 64);
      glows.set(color, canvas);
    }
    return glows.get(color);
  }

  function light(pen, x, y, radius, color, alpha = 1) {
    pen.globalAlpha = clamp(alpha);
    pen.drawImage(glow(color), x - radius, y - radius, radius * 2, radius * 2);
  }

  function circle(pen, x, y, radius) {
    pen.beginPath();
    pen.arc(x, y, Math.max(0, radius), 0, TAU);
  }

  function star(pen, x, y, radius, inner, turn) {
    pen.beginPath();
    for (let index = 0; index < 8; index++) {
      const angle = turn + index * Math.PI / 4;
      const reach = index % 2 ? radius * inner : radius;
      pen.lineTo(x + Math.sin(angle) * reach, y - Math.cos(angle) * reach);
    }
    pen.closePath();
    pen.fill();
  }

  // White hot, then yellow, orange and dark red.
  const HEAT = [[255, 255, 240], [255, 226, 110], [255, 150, 30], [214, 50, 20]];
  function heat(t) {
    const place = clamp(t) * 2.999;
    const index = Math.floor(place);
    return `rgb(${HEAT[index].map((from, channel) => Math.round(from + (HEAT[index + 1][channel] - from) * (place - index))).join()})`;
  }

  /* ---------- particles ---------- */

  // paint(pen, part, t) draws one particle; t runs from 0 to 1 over its life.
  function add(part) {
    parts.push({ life: 0, wait: 0, x: 0, y: 0, vx: 0, vy: 0, drag: 0, pull: 0, turn: 0, spin: 0, front: true, ...part });
  }

  function move(dt) {
    for (const part of parts) {
      part.wait -= dt;
      if (part.wait > 0) continue;
      part.life += dt;
      const drag = Math.exp(-part.drag * dt);
      part.vx *= drag;
      part.vy = part.vy * drag + part.pull * dt;
      part.x += part.vx * dt;
      part.y += part.vy * dt;
      part.turn += part.spin * dt;
      // Sparks bounce on the shelf.
      if (part.floor !== undefined && part.y > part.floor && part.vy > 0) {
        part.y = part.floor;
        part.vy *= -.42;
        part.vx *= .7;
      }
    }
    parts = parts.filter(part => part.life < part.max);
  }

  function ring(x, y, { radius, width, color, max, wait = 0 }) {
    add({ wait, max, paint(pen, part, t) {
      pen.globalCompositeOperation = "lighter";
      pen.globalAlpha = (1 - t) ** 1.3;
      pen.strokeStyle = color;
      pen.lineWidth = width * (1 - t) + .5;
      circle(pen, x, y, radius * easeOut(t));
      pen.stroke();
    } });
  }

  function flash(x, y, radius, color, max) {
    add({ max, paint(pen, part, t) {
      pen.globalCompositeOperation = "lighter";
      light(pen, x, y, radius * easeOut(t * 2 + .25), color, 1 - t);
    } });
  }

  /* ---------- sparks ---------- */

  function shower(x, y, floor, count, power, wait = 0) {
    for (let index = 0; index < count; index++) {
      const angle = random(0, TAU);
      const speed = power * random(.12, 1);
      add({ x, y, wait, floor, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - power * .22,
        pull: 560, drag: 2.6, max: random(.5, 1.3), size: random(1.4, 3.6),
        paint(pen, part, t) {
          pen.globalCompositeOperation = "lighter";
          pen.globalAlpha = 1 - t ** 3;
          pen.lineCap = "round";
          pen.strokeStyle = heat(t);
          pen.lineWidth = part.size * (1 - t * .6);
          pen.beginPath();
          pen.moveTo(part.x, part.y);
          pen.lineTo(part.x - part.vx * .07, part.y - part.vy * .07);
          pen.stroke();
          light(pen, part.x, part.y, part.size * 5.5 * (1 - t), "#ff8a1e", .8 * (1 - t));
        } });
    }
  }

  function sparks(x, y, { gold, perfect, floor }) {
    flash(x, y, 150, "#ffb347", .3);
    flash(x, y, 80, "#ffe9a8", .2);
    ring(x, y, { radius: 125, width: 16, color: "#ffd27a", max: .42 });
    ring(x, y, { radius: 88, width: 11, color: "#ffd27a", max: .42, wait: .07 });
    shower(x, y, floor, gold ? 190 : perfect ? 150 : 110, gold ? 860 : 760);
    if (gold) {
      // Three more fireworks go off around the golden plushie on its way up.
      shower(x - 70, y - 60, floor, 60, 480, .26);
      shower(x + 70, y - 80, floor, 60, 480, .4);
      shower(x, y - 130, floor, 80, 520, .56);
    }
    // Embers float up slowly and flicker.
    for (let index = 0; index < (gold ? 34 : 18); index++) {
      add({ x: x + random(-40, 40), y: y + random(-30, 40), wait: random(.05, .3), vx: random(-28, 28), vy: random(-70, -20),
        drag: .5, max: random(.8, 1.5), size: random(2, 5), beat: random(0, 6),
        paint(pen, part, t) {
          pen.globalCompositeOperation = "lighter";
          light(pen, part.x + Math.sin(part.life * 5 + part.beat) * 5, part.y, part.size * 2.8, "#ffa21e",
            (1 - t) * (.55 + .45 * Math.sin(part.life * 22 + part.beat)));
        } });
    }
  }

  /* ---------- starlight ---------- */

  function twinkle(part) {
    add({ beat: random(0, 6), spin: random(-3, 3), ...part, paint(pen, self, t) {
      const size = self.size * Math.sin(Math.min(1, t * 1.25 + .12) * Math.PI) * (.7 + .3 * Math.sin(self.life * 24 + self.beat));
      if (size < .4) return;
      pen.globalCompositeOperation = "lighter";
      light(pen, self.x, self.y, size * 2.4, self.color, .7);
      pen.globalCompositeOperation = "source-over";
      pen.globalAlpha = 1;
      pen.fillStyle = self.color;
      star(pen, self.x, self.y, size * 1.5, .2, self.turn);
      pen.fillStyle = "#fff";
      star(pen, self.x, self.y, size * .85, .22, self.turn);
    } });
  }

  function beams(colors, gold, max = 1.5) {
    add({ max, front: false, paint(pen, part) {
      // Quick to appear, then fading over the last second and a half.
      const strength = Math.min(1, part.life * 5) * Math.min(1, (max - part.life) / 1.5) ** .8;
      pen.globalCompositeOperation = "lighter";
      pen.translate(doll.x, doll.y);
      for (const [length, speed, alpha] of [[140, 1.2, .5], [190, -.9, .3]]) {
        const reach = length * easeOut(part.life * 3.3);
        pen.globalAlpha = strength * alpha;
        for (let index = 0; index < 10; index++) {
          const turn = index / 10 * TAU + part.life * speed;
          const color = colors[index % colors.length];
          const fade = pen.createRadialGradient(0, 0, 12, 0, 0, Math.max(13, reach));
          fade.addColorStop(0, color);
          fade.addColorStop(1, color + "00");
          pen.fillStyle = fade;
          pen.beginPath();
          pen.moveTo(0, 0);
          pen.arc(0, 0, reach, turn - .11, turn + .11);
          pen.closePath();
          pen.fill();
        }
      }
      light(pen, 0, 0, 110, gold ? "#ffb83d" : "#f07fd6", strength * .8);
      light(pen, 0, 0, 78, "#fff1c9", strength * .7);
    } });
  }

  function confetti(width) {
    for (let index = 0; index < 44; index++) {
      add({ x: random(10, width - 10), y: random(-50, -10), wait: random(.15, .8), vx: random(-20, 20), vy: random(130, 220),
        max: 1.7, spin: random(-9, 9), size: random(4, 7), beat: random(0, 6), color: pick(["#ffd45e", "#ff7ac2", "#fff", "#7ce7ff"]),
        paint(pen, part, t) {
          pen.globalAlpha = 1 - t ** 5;
          pen.translate(part.x + Math.sin(part.life * 5 + part.beat) * 9, part.y);
          pen.rotate(part.turn);
          pen.scale(1, Math.cos(part.life * 11 + part.beat));
          pen.fillStyle = part.color;
          pen.fillRect(-part.size, -part.size * .6, part.size * 2, part.size * 1.2);
        } });
    }
  }

  function magic(x, y, { gold, perfect }) {
    const colors = gold ? GOLD : CANDY;
    flash(x, y, 190, gold ? "#ffb83d" : "#f56fd0", .35);
    beams(colors, gold);
    colors.slice(0, 3).forEach((color, index) =>
      ring(x, y, { radius: 150 - index * 22, width: 7, color, max: .6, wait: index * .08 }));
    const count = gold ? 95 : perfect ? 80 : 56;
    for (let index = 0; index < count; index++) {
      const angle = index * 2.39996;
      const speed = random(90, 560);
      twinkle({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, drag: 2.8, pull: 40,
        max: random(.7, 1.6), size: random(4, gold ? 13 : 11), color: pick(colors) });
    }
    trail = { colors, left: .8, wait: 0 };
    if (gold) confetti(glass.clientWidth / scale);
  }

  // Two strands of stars wind around the plushie as it rises.
  function wind(dt) {
    if (!trail) return;
    trail.left -= dt;
    trail.wait -= dt;
    if (trail.left <= 0) trail = null;
    else if (trail.wait <= 0) {
      trail.wait = .022;
      for (const phase of [0, Math.PI]) {
        const angle = age * 13 + phase;
        twinkle({ x: doll.x + Math.cos(angle) * 52, y: doll.y + 20 + Math.sin(angle) * 14, vy: 24, max: .7,
          size: random(4, 8), color: trail.colors[Math.floor(age * 9) % trail.colors.length], front: Math.sin(angle) > 0 });
      }
    }
  }

  /* ---------- bubbles ---------- */

  function bubble(pen, part, t) {
    const x = part.x + Math.sin(part.life * 5 + part.beat) * 4;
    const { y } = part;
    const pop = clamp((t - .9) / .1);
    const size = part.size * Math.min(1, t * 9) * (1 + pop * .4);
    pen.strokeStyle = "#fff";
    pen.lineCap = "round";
    if (pop) {
      pen.globalAlpha = 1 - pop;
      pen.lineWidth = 2;
      for (let index = 0; index < 7; index++) {
        const angle = index / 7 * TAU;
        pen.beginPath();
        pen.moveTo(x + Math.cos(angle) * size, y + Math.sin(angle) * size);
        pen.lineTo(x + Math.cos(angle) * size * 1.4, y + Math.sin(angle) * size * 1.4);
        pen.stroke();
      }
      return;
    }
    const skin = pen.createRadialGradient(x, y, size * .45, x, y, size);
    skin.addColorStop(0, "#ffffff10");
    skin.addColorStop(.72, "#9fdcff55");
    skin.addColorStop(.88, "#ffa8e6aa");
    skin.addColorStop(1, "#b9f6ffee");
    pen.fillStyle = skin;
    circle(pen, x, y, size);
    pen.fill();
    pen.lineWidth = Math.max(1, size * .11);
    pen.beginPath();
    pen.arc(x, y, size * .7, Math.PI * 1.08, Math.PI * 1.45);
    pen.stroke();
  }

  function bubbles(x, y) {
    add({ max: .45, front: false, paint(pen, part, t) {
      pen.globalCompositeOperation = "lighter";
      light(pen, x, y, 100 * easeOut(t * 2), "#7cc8ff", .8 * (1 - t));
    } });
    for (let index = 0; index < 26; index++) {
      add({ x: x + random(-26, 26), y: y + random(-6, 6), wait: random(0, .28), vx: random(-150, 150), vy: random(-230, -60),
        drag: 2.4, pull: -70, max: random(.7, 1.6), size: random(4, 19) * random(.6, 1), beat: random(0, 6), paint: bubble });
    }
    for (let index = 0; index < 14; index++) {
      twinkle({ x, y, vx: random(-160, 160), vy: random(-200, 0), drag: 3, max: random(.4, .9), size: random(3, 6), color: pick(["#7ce7ff", "#b79bff"]) });
    }
  }

  /* ---------- the machine's side ---------- */

  // Positions come in window percentages.
  const place = point => ({ x: point.x / 100 * glass.clientWidth / scale, y: point.y / 100 * glass.clientHeight / scale });

  function clear() {
    parts = [];
    hold = shake = dark = spotlight = squash = bounce = 0;
    trail = null;
  }

  function fit(plushHeight) {
    scale = Math.max(.5, plushHeight / PLUSH);
    const density = Math.min(2, window.devicePixelRatio || 1);
    for (const { canvas } of layers) {
      const width = Math.round(glass.clientWidth * density);
      const height = Math.round(glass.clientHeight * density);
      if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
    }
  }

  // Light is drawn in from all around while the claw is shutting on a plushie.
  function gather(point, plushHeight) {
    fit(plushHeight);
    const { x, y } = place(point);
    for (let index = 0; index < 26; index++) {
      const angle = random(0, TAU);
      const far = random(90, 150);
      const max = random(.2, .3);
      twinkle({ x: x + Math.cos(angle) * far, y: y + Math.sin(angle) * far, vx: -Math.cos(angle) * far / max, vy: -Math.sin(angle) * far / max,
        max, size: random(4, 8), color: pick(CANDY) });
    }
  }

  // style is "sparks", "magic" or "bubbles". floor is the shelf the sparks land on.
  function burst(style, point, { plushHeight, floor = 100, gold = false, perfect = false, calm = false }) {
    clear();
    fit(plushHeight);
    age = 0;
    shade = getComputedStyle(glass).getPropertyValue("--glass-night").trim() || shade;
    const { x, y } = doll = place(point);
    const caught = style !== "bubbles";
    ({ hold, shake, dark } = styles[style]);
    if (gold) {
      hold *= 1.6;
      shake *= 1.5;
    }
    // Reduced motion keeps the burst, which answers the player's own press, but the window stays still.
    if (calm) shake = 0;
    if (caught) {
      squash = -.22;
      bounce = 9;
    }
    ({ sparks, magic, bubbles })[style](x, y, { gold, perfect, floor: place({ x: 0, y: floor }).y });
  }

  // The prize ceremony: light turns behind the plushie and stars circle it until it is out of the window.
  function present({ gold }) {
    const colors = gold ? GOLD : CANDY;
    spotlight = .8;
    beams(colors, gold, 4.5);
    trail = { colors, left: 3.6, wait: 0 };
  }

  // Stars blow back in over the right edge as the plushie leaves.
  function farewell(height) {
    trail = null;
    spotlight = 0;
    const { x, y } = place({ x: 100, y: Math.max(20, Math.min(70, height)) });
    for (let index = 0; index < 26; index++) {
      twinkle({ x, y: y + random(-24, 24), vx: random(-420, -60), vy: random(-190, 130), drag: 2.8, pull: 60,
        max: random(.5, 1.1), size: random(4, 10), color: pick(CANDY) });
    }
  }

  // Returns true while the picture holds still at the moment of contact; the game waits with it.
  function step(dt, held) {
    if (hold > 0) {
      hold -= dt;
      return true;
    }
    if (held) doll = place(held);
    age += dt;
    wind(dt);
    move(dt);
    bounce += (-420 * squash - 11 * bounce) * dt;
    squash += bounce * dt;
    shake *= Math.exp(-9 * dt);
    if (age > .55) dark = Math.max(spotlight, dark - 1.1 * dt);
    return false;
  }

  function draw() {
    const busy = parts.length > 0 || dark > 0;
    if (!busy && !shown) return;
    shown = busy;
    for (const { canvas, pen } of layers) {
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.clearRect(0, 0, canvas.width, canvas.height);
      if (!busy) continue;
      const density = canvas.width / glass.clientWidth * scale;
      if (canvas === back && dark) {
        pen.globalAlpha = dark;
        pen.fillStyle = shade;
        pen.fillRect(0, 0, canvas.width, canvas.height);
        pen.globalAlpha = 1;
      }
      pen.setTransform(density, 0, 0, density, 0, 0);
      for (const part of parts) {
        if (part.front !== (canvas === front) || part.wait > 0 || !part.life) continue;
        pen.save();
        part.paint(pen, part, part.life / part.max);
        pen.restore();
      }
    }
  }

  return {
    gather, burst, present, farewell, step, draw, clear,
    get holding() { return hold > 0; },
    get squash() { return squash; },
    get dark() { return dark; },
    // In pixels, a new direction on every frame.
    get jolt() { return shake > .2 ? [random(-shake, shake) * scale, random(-shake, shake) * scale] : [0, 0]; }
  };
};
