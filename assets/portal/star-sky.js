"use strict";
// A dark starry sky with slowly flowing clouds, drawn behind whatever else `host` holds.
//
//   const sky = createStarSky(host, { palette: "green", speed: 1 });
//   sky.setPalette("blue");  sky.setSpeed(.5);  sky.pause();  sky.resume();  sky.rest(true);  sky.destroy();
//
// Kept cheap on purpose: small stars are painted once, bright ones only change opacity, and the
// clouds are soft enough to be drawn small and enlarged, at most 30 times a second. Without a
// graphics card, or when frames start to drop, it turns to light mode: one cloud picture every two
// seconds, each fading into the next. The sky never touches the elements in front of it, so they
// keep their own whole-pixel positions.
(() => {
  // sky: behind everything, top to bottom. cloud and glow: three neighbours each, mixed across the sky.
  const palettes = {
    green: { sky: ["#010b0d", "#04201d"], cloud: ["#0a5a48", "#0b6a4c", "#0a5563"], glow: ["#4fe0a4", "#8af0b0", "#4fd0cf"] },
    blue: { sky: ["#020616", "#071a3a"], cloud: ["#12408f", "#1c4fb4", "#2f3da6"], glow: ["#5fb6ff", "#8fd4ff", "#8c9dff"] },
    purple: { sky: ["#070214", "#1b0a38"], cloud: ["#4a2399", "#6a2fae", "#8a2b86"], glow: ["#b088ff", "#d9a2ff", "#ff94d8"] },
    aurora: { sky: ["#030714", "#0c1434"], cloud: ["#0a6a52", "#1c4aae", "#6a2ba6"], glow: ["#58e6ae", "#6fbcff", "#cf98ff"] }
  };
  const FULL = 640, LIGHT = 448; // Longest side of the cloud picture.
  const STEP = 2;                // Seconds between two pictures in light mode.
  const NOISE = 256;

  const vertex = "attribute vec2 at;varying vec2 v;void main(){v=at*.5+.5;gl_Position=vec4(at,0.,1.);}";
  const fragment = `precision highp float;
    varying vec2 v;
    uniform sampler2D noise;
    uniform vec2 shape, a, b, c, d;
    uniform vec3 cloud[3], glow[3];
    vec3 blend(vec3 x, vec3 y, vec3 z, float h) { return h < .5 ? mix(x, y, h * 2.) : mix(y, z, h * 2. - 1.); }
    void main() {
      vec2 p = v * shape;
      // Each reading bends the next one, which is what makes the clouds curl instead of slide.
      vec2 q = texture2D(noise, p * .42 + a).rg - .5;
      vec2 r = texture2D(noise, p * .7 + q * .4 + b).ba - .5;
      float body = texture2D(noise, p * .5 + r * .34 + c).r;
      float wisps = texture2D(noise, p * 1.7 + r * .7 + q * .5 + d).g;
      float dust = texture2D(noise, p * .9 + q * .6 - b).b;
      float f = body * .74 + wisps * .26;
      float thick = smoothstep(.36, .8, f) * mix(.4, 1., smoothstep(.28, .62, dust));
      float rim = smoothstep(.55, .92, f) * smoothstep(.35, .75, wisps);
      float h = smoothstep(.12, .88, v.x + (q.x + r.y) * .75);
      vec3 colour = blend(cloud[0], cloud[1], cloud[2], h) * thick * .92 + blend(glow[0], glow[1], glow[2], h) * rim * .36;
      // A grain of noise keeps the dark gradients free of visible steps.
      float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5;
      gl_FragColor = vec4(max(colour + grain / 160., 0.), min(thick * .82 + rim * .3, 1.));
    }`;

  function seeded(seed) {
    return () => {
      seed = seed + 0x6d2b79f5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  // Four independent layers of cloud noise that repeat without a seam, one in each colour channel.
  let noisePixels;
  function noise() {
    if (noisePixels) return noisePixels;
    const random = seeded(7);
    noisePixels = new Uint8Array(NOISE * NOISE * 4);
    for (let channel = 0; channel < 4; channel++) {
      const sum = new Float32Array(NOISE * NOISE);
      for (let cells = 4, weight = 1; cells <= 64; cells *= 2, weight *= .5) {
        const grid = Float32Array.from({ length: cells * cells }, random);
        const step = cells / NOISE;
        for (let y = 0, at = 0; y < NOISE; y++) {
          const row = Math.floor(y * step);
          let down = y * step - row;
          down = down * down * (3 - 2 * down);
          const top = row * cells, bottom = (row + 1) % cells * cells;
          for (let x = 0; x < NOISE; x++, at++) {
            const left = Math.floor(x * step), right = (left + 1) % cells;
            let across = x * step - left;
            across = across * across * (3 - 2 * across);
            const upper = grid[top + left] + (grid[top + right] - grid[top + left]) * across;
            const lower = grid[bottom + left] + (grid[bottom + right] - grid[bottom + left]) * across;
            sum[at] += (upper + (lower - upper) * down) * weight;
          }
        }
      }
      let low = Infinity, high = -Infinity;
      for (const value of sum) { low = Math.min(low, value); high = Math.max(high, value); }
      sum.forEach((value, at) => { noisePixels[at * 4 + channel] = (value - low) / (high - low) * 255; });
    }
    return noisePixels;
  }

  const rgb = hex => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16) / 255);
  const numbers = palette => [...palette.cloud, ...palette.glow].flatMap(rgb);

  function layer(tag, style) {
    const node = document.createElement(tag);
    node.setAttribute("aria-hidden", "true");
    Object.assign(node.style, { position: "absolute", inset: "0", width: "100%", height: "100%", pointerEvents: "none" }, style);
    return node;
  }

  function createStarSky(host, { palette = "green", speed = 1, paused = false } = {}) {
    const root = layer("div", { overflow: "hidden", zIndex: "-1" });
    const back = layer("div", { opacity: "0", transition: "opacity .9s" });
    const front = layer("div", { transition: "opacity .9s" });
    const stars = layer("canvas");
    const clouds = layer("canvas");
    const bright = layer("div");
    const pictures = [layer("canvas", { opacity: "0" }), layer("canvas", { opacity: "0" })];
    root.append(back, front, stars, clouds, bright);
    if (getComputedStyle(host).position === "static") host.style.position = "relative";
    host.style.isolation = "isolate";
    // Last, not first: the host may style its children by position. The z-index puts it behind them.
    host.append(root);

    let gl, uniforms, frame, last, lastDraw = 0, time = 40, visible = true;
    let light = false, resting = false, timer, gaps = [], fades = [];
    let from, to = numbers(palettes[palette]), mixed = to, changed = -Infinity;

    /* ---------- stars ---------- */

    let twinkles = [];
    function paintStars() {
      const width = root.clientWidth, height = root.clientHeight;
      if (!width || !height) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const random = seeded(21);
      stars.width = Math.round(width * ratio);
      stars.height = Math.round(height * ratio);
      const pen = stars.getContext("2d");
      pen.scale(ratio, ratio);
      const tints = ["#ffffff", "#dbe8ff", "#fff0d6", "#cfe4ff"];
      const count = Math.min(900, Math.round(width * height / 1300));
      for (let index = 0; index < count; index++) {
        // Half of them gather along a band across the sky, like the Milky Way.
        const x = random();
        const spread = (random() + random() + random()) / 3 - .5;
        const y = index % 2 ? random() : .72 - x * .45 + spread * .7;
        const strength = random() ** 3;
        pen.globalAlpha = .28 + strength * .72;
        pen.fillStyle = tints[Math.floor(random() * tints.length)];
        pen.beginPath();
        pen.arc(x * width, y * height, .4 + strength * .95, 0, 7);
        pen.fill();
      }
      twinkles.forEach(animation => animation.cancel());
      bright.replaceChildren();
      twinkles = Array.from({ length: Math.min(12, Math.max(6, Math.round(width / 100))) }, () => {
        const reach = 7 + random() * 11;
        const star = layer("i", {
          inset: "auto", left: random() * 96 + 2 + "%", top: random() * 90 + 3 + "%", width: reach * 2 + "px", height: reach * 2 + "px",
          background: `radial-gradient(closest-side, #fff 7%, #ffffff59 13%, #ffffff1f 34%, transparent 75%),
            linear-gradient(90deg, transparent, #ffffffa6 50%, transparent) 50% / 100% 1px no-repeat,
            linear-gradient(transparent, #ffffffa6 50%, transparent) 50% / 1px 100% no-repeat`
        });
        bright.append(star);
        const twinkle = star.animate([{ opacity: .95 }, { opacity: .2 }, { opacity: .95 }],
          { duration: 3500 + random() * 5000, iterations: Infinity, easing: "ease-in-out", delay: -random() * 8000 });
        if (!running()) twinkle.pause();
        return twinkle;
      });
    }

    /* ---------- clouds ---------- */

    function shader(type, source) {
      const made = gl.createShader(type);
      gl.shaderSource(made, source);
      gl.compileShader(made);
      return made;
    }

    function setUp() {
      const options = { alpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power" };
      // Refused where the processor would have to do the drawing.
      gl ||= clouds.getContext("webgl", { ...options, failIfMajorPerformanceCaveat: true });
      if (!gl) {
        gl = clouds.getContext("webgl", options);
        if (!gl) return;
        lighten();
      }
      // Some browsers hand out the slow kind without saying so.
      const about = gl.getExtension("WEBGL_debug_renderer_info");
      if (!light && about && /swiftshader|llvmpipe|software|basic render/i.test(gl.getParameter(about.UNMASKED_RENDERER_WEBGL))) lighten();
      const program = gl.createProgram();
      gl.attachShader(program, shader(gl.VERTEX_SHADER, vertex));
      gl.attachShader(program, shader(gl.FRAGMENT_SHADER, fragment));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        if (!gl.isContextLost()) console.warn("star-sky:", gl.getProgramInfoLog(program));
        gl = undefined;
        return;
      }
      gl.useProgram(program);
      uniforms = Object.fromEntries(["shape", "a", "b", "c", "d", "cloud", "glow"].map(name => [name, gl.getUniformLocation(program, name)]));
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const at = gl.getAttribLocation(program, "at");
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, NOISE, NOISE, 0, gl.RGBA, gl.UNSIGNED_BYTE, noise());
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    }

    function fit() {
      const width = root.clientWidth, height = root.clientHeight;
      if (!gl || !width || !height) return;
      const scale = Math.min(1, (light ? LIGHT : FULL) / Math.max(width, height));
      clouds.width = Math.max(1, Math.round(width * scale));
      clouds.height = Math.max(1, Math.round(height * scale));
      gl.viewport(0, 0, clouds.width, clouds.height);
      gl.uniform2f(uniforms.shape, width / height, 1);
    }

    function drawClouds(now) {
      if (!gl || gl.isContextLost()) return;
      const share = Math.min(1, (now - changed) / 900);
      mixed = share < 1 ? to.map((value, at) => from[at] + (value - from[at]) * share) : to;
      const drift = (x, y) => [time * x % 1, time * y % 1];
      gl.uniform2fv(uniforms.a, drift(-.0021, .0013));
      gl.uniform2fv(uniforms.b, drift(.0034, -.0024));
      gl.uniform2fv(uniforms.c, drift(-.0085, .0016));
      gl.uniform2fv(uniforms.d, drift(-.0165, -.0042));
      gl.uniform3fv(uniforms.cloud, mixed.slice(0, 9));
      gl.uniform3fv(uniforms.glow, mixed.slice(9));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // Light mode: sky, stars and clouds become one solid picture, and two of those take turns. Fewer
    // see-through layers is what a computer without a graphics card needs most.
    function lighten() {
      light = true;
      for (const part of [back, front, stars]) part.style.display = "none";
      clouds.replaceWith(...pictures);
      bright.style.zIndex = "2";
    }

    function nextPicture(seconds) {
      if (!gl) return;
      drawClouds(performance.now());
      const [below, next] = pictures;
      // Drawn at the size of the screen's own dots: anything else is enlarged again for every frame.
      const width = stars.width, height = stars.height;
      if (!root.clientWidth || !root.clientHeight) return;
      pictures.reverse();
      next.width = width;
      next.height = height;
      const pen = next.getContext("2d", { alpha: false });
      const ground = pen.createLinearGradient(0, 0, 0, height);
      palettes[palette].sky.forEach((colour, at) => ground.addColorStop(at, colour));
      pen.fillStyle = ground;
      pen.fillRect(0, 0, width, height);
      pen.drawImage(stars, 0, 0);
      pen.drawImage(clouds, 0, 0, width, height);
      fades.forEach(fade => fade.cancel());
      below.style.zIndex = "0";
      next.style.zIndex = "1";
      next.style.opacity = "1";
      fades = seconds ? [next.animate([{ opacity: 0 }, { opacity: 1 }], seconds * 1000)] : [];
    }

    // When frames start to drop, the clouds give way before the game has to.
    function watch(gap) {
      if (gap > 250) return;
      gaps.push(gap);
      if (gaps.length < 45) return;
      const slow = gaps.filter(each => each > 25).length;
      gaps = [];
      if (slow < 6) return;
      lighten();
      fit();
      nextPicture(0);
      sync();
    }

    const running = () => !paused && !(light && resting) && visible && !document.hidden;

    function tick(now) {
      frame = requestAnimationFrame(tick);
      if (light) return;
      if (last !== undefined) {
        watch(now - last);
        time += Math.min((now - last) / 1000, .1) * speed;
      }
      last = now;
      if (now - lastDraw < 1000 / 30 - 4) return;
      lastDraw = now;
      drawClouds(now);
    }

    function sync() {
      const run = running();
      [...twinkles, ...fades].forEach(animation => {
        if (animation.playState !== "finished") run ? animation.play() : animation.pause();
      });
      clearInterval(timer);
      if (run && light) timer = setInterval(() => { time += STEP * speed; nextPicture(STEP); }, STEP * 1000);
      if (run && !light && frame === undefined) {
        last = undefined;
        frame = requestAnimationFrame(tick);
      } else if ((!run || light) && frame !== undefined) {
        cancelAnimationFrame(frame);
        frame = undefined;
      }
    }

    // A canvas that is resized or shown again while paused still needs its one picture.
    function still() {
      if (light) nextPicture(0); else drawClouds(performance.now());
    }

    function paintSky(node, name) {
      const { sky, cloud } = palettes[name];
      // Without WebGL these soft patches are all the cloud there is.
      const patches = gl ? "" : `radial-gradient(ellipse 60% 45% at 25% 35%, ${cloud[0]}aa, transparent), radial-gradient(ellipse 55% 50% at 78% 62%, ${cloud[2]}aa, transparent), `;
      node.style.background = `${patches}linear-gradient(${sky[0]}, ${sky[1]})`;
    }

    let shown = front, hidden = back;
    function setPalette(name) {
      if (!palettes[name] || name === palette) return;
      palette = name;
      from = mixed;
      to = numbers(palettes[name]);
      changed = performance.now();
      paintSky(hidden, name);
      hidden.style.opacity = "1";
      shown.style.opacity = "0";
      [shown, hidden] = [hidden, shown];
      if (light && gl) { changed = -Infinity; nextPicture(.9); sync(); } else if (!running()) { changed = -Infinity; still(); }
    }

    setUp();
    paintSky(front, palette);
    paintStars();
    fit();
    still();

    const resized = new ResizeObserver(() => { paintStars(); fit(); still(); });
    resized.observe(root);
    const seen = new IntersectionObserver(entries => { visible = entries.at(-1).isIntersecting; sync(); });
    seen.observe(root);
    document.addEventListener("visibilitychange", sync);
    clouds.addEventListener("webglcontextlost", event => event.preventDefault());
    clouds.addEventListener("webglcontextrestored", () => { setUp(); fit(); still(); });
    sync();

    return {
      setPalette,
      setSpeed(value) { speed = value; },
      pause() { paused = true; sync(); },
      resume() { paused = false; sync(); },
      // In light mode the sky holds still while something in front of it needs every frame.
      rest(value) { if (resting !== value) { resting = value; if (light) sync(); } },
      state: () => ({ palette, speed, paused, light, width: clouds.width, height: clouds.height, webgl: Boolean(gl) }),
      destroy() {
        paused = true;
        sync();
        resized.disconnect();
        seen.disconnect();
        document.removeEventListener("visibilitychange", sync);
        gl?.getExtension("WEBGL_lose_context")?.loseContext();
        root.remove();
      }
    };
  }

  window.createStarSky = createStarSky;
})();
