/**
 * Canvas 2D spark emitter. Coordinates and distances are in the caller's
 * drawing units. Call update with elapsed seconds, then draw in your own loop.
 */
"use strict";

const SparkBurst = (() => {
  const TAU = 2 * Math.PI;
  const DRAG = 2.35;
  const MAX_FLASHES = 32;

  const palettes = {
    gold: {
      core: "#fff9e6", flash: [255, 157, 64],
      sparks: ["#ffd47e", "#ffab4d", "#ff7a36", "#ffe6b0"],
    },
    ice: {
      core: "#efffff", flash: [82, 199, 255],
      sparks: ["#a0efff", "#5bd1ff", "#508cff", "#cbeaff"],
    },
    violet: {
      core: "#fff0ff", flash: [201, 110, 255],
      sparks: ["#ffc4f8", "#d889ff", "#a977ff", "#e7bcff"],
    },
  };

  function numberInRange(value, fallback, min, max) {
    return Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
  }

  class SparkBurst {
    constructor({ maxParticles = 1200 } = {}) {
      this.maxParticles = Math.floor(numberInRange(maxParticles, 1200, 1, 10000));
      this.particles = [];
      this.flashes = [];
    }

    /**
     * Fire at (x, y). Presets: gold, ice, violet.
     * count: 1–400, power: 0.25–3, gravity: -2000–2000 units/s².
     */
    burst(x, y, { count = 110, power = 1, gravity = 135, preset = "gold" } = {}) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      count = Math.floor(numberInRange(count, 110, 1, 400));
      power = numberInRange(power, 1, 0.25, 3);
      gravity = numberInRange(gravity, 135, -2000, 2000);
      const palette = Object.hasOwn(palettes, preset) ? palettes[preset] : palettes.gold;
      const emitted = Math.min(count, this.maxParticles);
      const overflow = Math.max(0, this.particles.length + emitted - this.maxParticles);
      if (overflow) this.particles.splice(0, overflow);

      const rotation = Math.random() * TAU;
      for (let i = 0; i < emitted; i++) {
        const angle = rotation + TAU * (i + Math.random()) / emitted;
        const filament = Math.random() < 0.42;
        const speed = power * (filament
          ? 190 + 420 * Math.random()
          : 25 + 470 * Math.random() ** 1.6);

        this.particles.push({
          x, y, gravity, filament,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          age: 0,
          life: 0.28 + Math.random() * 0.69,
          size: filament ? 0.65 + Math.random() * 0.8 : 0.7 + Math.random() * 1.6,
          trailTime: 0.025 + Math.random() * 0.076,
          color: palette.sparks[Math.floor(Math.random() * palette.sparks.length)],
          core: palette.core,
          phase: Math.random() * TAU,
        });
      }

      if (this.flashes.length >= MAX_FLASHES) this.flashes.shift();
      this.flashes.push({
        x, y, power, age: 0, life: 0.42, core: palette.core,
        rgb: palette.flash.join(","),
      });
    }

    update(seconds) {
      if (!Number.isFinite(seconds) || seconds <= 0) return;
      for (const items of [this.particles, this.flashes]) {
        let kept = 0;
        for (const item of items) {
          item.age += seconds;
          if (item.age < item.life) items[kept++] = item;
        }
        items.length = kept;
      }
    }

    draw(ctx) {
      if (!this.active) return;
      ctx.save();
      const opacity = ctx.globalAlpha;
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";

      for (const flash of this.flashes) {
        const progress = flash.age / flash.life;
        const fade = 1 - progress;
        const radius = flash.power * (12 + 106 * (1 - fade ** 3));
        const bloomRadius = flash.power * (35 + 36 * progress);
        const bloom = ctx.createRadialGradient(flash.x, flash.y, 0, flash.x, flash.y, bloomRadius);
        bloom.addColorStop(0, flash.core);
        bloom.addColorStop(0.16, "rgba(" + flash.rgb + ",0.9)");
        bloom.addColorStop(0.5, "rgba(" + flash.rgb + ",0.2)");
        bloom.addColorStop(1, "rgba(" + flash.rgb + ",0)");
        ctx.globalAlpha = opacity * fade ** 4 * 0.64;
        ctx.fillStyle = bloom;
        ctx.fillRect(flash.x - bloomRadius, flash.y - bloomRadius, bloomRadius * 2, bloomRadius * 2);

        ctx.globalAlpha = opacity * fade ** 2 * 0.3;
        ctx.strokeStyle = "rgb(" + flash.rgb + ")";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(flash.x, flash.y, radius, 0, TAU);
        ctx.stroke();
      }

      for (const p of this.particles) {
        const travel = -Math.expm1(-DRAG * p.age) / DRAG;
        const x = p.x + p.vx * travel;
        const y = p.y + p.vy * travel + 0.5 * p.gravity * p.age ** 2;
        const fade = (1 - p.age / p.life) ** 1.35;
        const shimmer = 0.8 + 0.2 * Math.cos(31 * p.age + p.phase);
        ctx.strokeStyle = p.color;

        if (p.filament && p.age > 0) {
          const tailAge = Math.max(0, p.age - p.trailTime);
          const tailTravel = -Math.expm1(-DRAG * tailAge) / DRAG;
          const tailX = p.x + p.vx * tailTravel;
          const tailY = p.y + p.vy * tailTravel + 0.5 * p.gravity * tailAge ** 2;
          ctx.beginPath();
          ctx.moveTo(tailX, tailY);
          ctx.lineTo(x, y);
          ctx.globalAlpha = opacity * fade * 0.14;
          ctx.lineWidth = p.size * 4;
          ctx.stroke();
          ctx.globalAlpha = opacity * fade * shimmer * 0.88;
          ctx.lineWidth = p.size;
          ctx.stroke();
        }

        ctx.globalAlpha = opacity * fade * shimmer;
        ctx.fillStyle = p.filament ? p.core : p.color;
        ctx.beginPath();
        ctx.arc(x, y, p.size * (0.25 + fade * 0.53), 0, TAU);
        ctx.fill();
      }

      ctx.restore();
    }

    get active() {
      return this.particles.length > 0 || this.flashes.length > 0;
    }
  }

  return SparkBurst;
})();
