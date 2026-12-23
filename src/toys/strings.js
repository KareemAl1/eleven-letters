// W. Sona: nine strings bent into a W. Run across them and they sound.
import { fall } from '../letters.js';
import { clamp } from '../spring.js';

const N = 9,
  STEM = 0.2, // the letter's stroke, as a share of its width
  RUN = (1 + 2 * STEM) / 3.88, // how far across an outer stroke travels on its way down
  COLOUR = ['#d5dd6a', '#f3eccb', '#d5dd6a', '#d5dd6a', '#f0a7c6', '#d5dd6a', '#d5dd6a', '#f3eccb', '#d5dd6a'];
export default class Strings {
  hint = 'Strum it';
  constructor(io) {
    this.io = io;
    this.amp = new Float32Array(N);
    this.ph = new Float32Array(N);
    this.wait = [];
    this.last = null;
  }
  // corner points of string i: nested zigzags, so no string ever crosses another
  line(i, w, h) {
    const t = (i / (N - 1)) * STEM * w,
      up = (t / RUN / w) * h,
      peak = (0.06 + STEM / RUN) * h - up,
      foot = h - up;
    return [
      [t, 0],
      [RUN * w, foot],
      [w / 2, peak],
      [w - RUN * w, foot],
      [w - t, 0],
    ];
  }
  pluck(i, force) {
    const f = clamp(force, 0.15, 1);
    if (this.amp[i] > f * 0.8) return;
    this.amp[i] = f;
    this.ph[i] = 0;
    this.io.sound('pluck', i, f);
  }
  cross(x, y, b) {
    const q = this.last;
    this.last = [x, y];
    if (!q) return;
    const far = Math.hypot(x - q[0], y - q[1]) / Math.min(b.w, b.h);
    if (far > 1.2) return;
    for (let i = 0; i < N; i++) {
      const p = this.line(i, b.w, b.h);
      for (let k = 0; k < 4; k++) {
        const [ax, ay] = p[k],
          [bx, by] = p[k + 1],
          side = (u, v) => (bx - ax) * (v - ay) - (by - ay) * (u - ax),
          along = (u, v) => ((u - ax) * (bx - ax) + (v - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2);
        if (side(x, y) > 0 !== side(...q) > 0 && along(x, y) > 0 && along(x, y) < 1) {
          this.pluck(i, 0.3 + far * 5);
          break;
        }
      }
    }
  }
  brush(x, y, vx, vy, b) {
    this.cross(x, y, b);
  }
  down(x, y, b) {
    this.last = null;
    this.cross(x, y, b);
    let best = [1e9, 0];
    for (let i = 0; i < N; i++) {
      const p = this.line(i, b.w, b.h);
      for (let k = 0; k < 4; k++) {
        const t = clamp((y - p[k][1]) / (p[k + 1][1] - p[k][1])),
          d = Math.abs(p[k][0] + (p[k + 1][0] - p[k][0]) * t - x);
        if (d < best[0]) best = [d, i];
      }
    }
    if (best[0] < b.w * 0.1) this.pluck(best[1], 0.8);
    return true;
  }
  move(x, y, b) {
    this.cross(x, y, b);
  }
  up() {}
  leave() {
    this.last = null;
  }
  demo() {
    this.wait = Array.from({ length: N }, (_, i) => [i * 0.075, i]);
  }
  step(dt) {
    this.wait = this.wait.filter((q) => ((q[0] -= dt), q[0] > 0 || (this.pluck(q[1], 0.8), false)));
    let on = this.wait.length > 0;
    for (let i = 0; i < N; i++) {
      this.amp[i] *= Math.exp(-dt * 1.9);
      this.ph[i] += dt * (30 + i * 3.4);
      if (this.amp[i] > 0.012) on = true;
      else this.amp[i] = 0;
    }
    return on;
  }
  draw(ctx, b) {
    const { w, h } = b,
      gap = (STEM * w * Math.cos(Math.atan2(RUN * w, h))) / (N - 1),
      t = Math.max(1.6, gap * 0.6),
      s = fall(w, h) * 0.8;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const path = (i, dx, dy) => {
      const p = this.line(i, w, h),
        A = this.amp[i] * Math.min(gap * 2.6, w * 0.07) * Math.cos(this.ph[i]);
      ctx.beginPath();
      ctx.moveTo(p[0][0] + dx, p[0][1] + dy);
      for (let k = 0; k < 4; k++) {
        const [ax, ay] = p[k],
          [bx, by] = p[k + 1],
          m = Math.hypot(bx - ax, by - ay),
          nx = -(by - ay) / m,
          ny = (bx - ax) / m;
        if (!A) {
          ctx.lineTo(bx + dx, by + dy);
          continue;
        }
        for (let j = 1; j <= 14; j++) {
          const u = j / 14,
            o = A * (Math.sin(Math.PI * u) + 0.35 * Math.sin(3 * Math.PI * u) * Math.cos(this.ph[i] * 1.7)) * (k % 2 ? -1 : 1);
          ctx.lineTo(ax + (bx - ax) * u + nx * o + dx, ay + (by - ay) * u + ny * o + dy);
        }
      }
    };
    ctx.lineWidth = t;
    ctx.strokeStyle = b.shade;
    for (let i = 0; i < N; i++) {
      path(i, s, s);
      ctx.stroke();
    }
    for (let i = 0; i < N; i++) {
      path(i, 0, 0);
      ctx.strokeStyle = COLOUR[i];
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'miter';
  }
}
