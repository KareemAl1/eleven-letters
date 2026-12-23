// K. Taut: a line pulled tight from edge to edge, and a second rope turned once round it. Each rope is a row of weights that pull on their neighbours.
import { weight, fall } from '../letters.js';
import { clamp } from '../spring.js';

const ORANGE = ['#ff4b1f', '#cf3410'],
  CHALK = ['#f7efe0', '#cdc0a6'],
  INK = '#0b1a45',
  N = 34;
class Line {
  constructor(free) {
    this.free = free;
    for (const k of ['x', 'y', 'vx', 'vy']) this[k] = new Float32Array(N + 1);
  }
  step(dt, hold, tie) {
    const { x, y, vx, vy } = this;
    let e = 0;
    for (let s = 0; s < 6; s++) {
      const h = dt / 6;
      for (let i = this.free ? 0 : 1; i <= (this.free ? N : N - 1); i++) {
        const a = Math.max(0, i - 1),
          b = Math.min(N, i + 1);
        vx[i] += (2600 * (x[a] + x[b] - 2 * x[i]) - 34 * x[i] - 3.4 * vx[i]) * h;
        vy[i] += (2600 * (y[a] + y[b] - 2 * y[i]) - 34 * y[i] - 3.4 * vy[i]) * h;
      }
      tie?.(h);
      if (hold)
        for (let i = 0; i <= N; i++) {
          const w = Math.exp(-((i - hold.i) ** 2) / 3);
          vx[i] += w * (900 * (hold.x - x[i]) - 40 * vx[i]) * h;
          vy[i] += w * (900 * (hold.y - y[i]) - 40 * vy[i]) * h;
        }
      for (let i = 0; i <= N; i++) {
        x[i] += vx[i] * h;
        y[i] += vy[i] * h;
      }
    }
    for (let i = 0; i <= N; i++) e += vx[i] ** 2 + vy[i] ** 2 + 4 * (x[i] ** 2 + y[i] ** 2);
    return e;
  }
}
// draws a three-strand rope of thickness d along pts ([x, y] pairs, evenly spread)
function lay(ctx, pts, d, from, to, whip) {
  const n = pts.length / 2,
    at = new Float32Array(n);
  for (let i = 1; i < n; i++) at[i] = at[i - 1] + Math.hypot(pts[2 * i] - pts[2 * i - 2], pts[2 * i + 1] - pts[2 * i - 1]);
  const len = at[n - 1],
    a = from * len,
    b = to * len;
  let k = 1;
  const P = (s, v) => {
    s = clamp(s, a, b);
    while (k < n - 1 && at[k] < s) k++;
    while (k > 1 && at[k - 1] > s) k--;
    const t = (s - at[k - 1]) / (at[k] - at[k - 1] || 1),
      i = 2 * k,
      p = Math.max(0, i - 4),
      q = Math.min(2 * n - 2, i + 2),
      tx = pts[q] - pts[p],
      ty = pts[q + 1] - pts[p + 1],
      m = Math.hypot(tx, ty) || 1;
    return [pts[i - 2] + (pts[i] - pts[i - 2]) * t - ((ty / m) * v * d) / 2, pts[i - 1] + (pts[i + 1] - pts[i - 1]) * t + ((tx / m) * v * d) / 2];
  };
  const pitch = d * 2.35,
    gap = pitch / 3,
    M = 8;
  // the seam between two strands runs round the rope: across it goes as a sine, along it evenly
  const seam = (s, back) => {
    for (let j = 0; j <= M; j++) {
      const f = ((back ? M - j : j) / M - 0.5) * Math.PI,
        [x, y] = P(s + (pitch * f) / (2 * Math.PI), Math.sin(f));
      j || back ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
  };
  const band = (s0, s1, colour) => {
    ctx.beginPath();
    seam(s0);
    seam(s1, true);
    ctx.closePath();
    ctx.fillStyle = colour;
    ctx.fill();
  };
  const first = Math.floor((a - pitch / 4) / gap) - 1,
    last = Math.ceil((b + pitch / 4) / gap);
  for (let i = first; i <= last; i++) {
    const c = ((i % 3) + 3) % 3 === 0 ? CHALK : ORANGE,
      s = i * gap;
    band(s, s + gap * 1.04, c[0]);
    band(s + gap * 0.66, s + gap * 1.04, c[1]);
    if (d > 44) {
      ctx.lineWidth = d * 0.012;
      ctx.strokeStyle = c[1];
      ctx.beginPath();
      for (const y of [0.22, 0.44]) seam(s + gap * y);
      ctx.stroke();
    }
  }
  // the side away from the light
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) ctx[i ? 'lineTo' : 'moveTo'](...P(a + ((b - a) * i) / 40, whip));
  for (let i = 40; i >= 0; i--) ctx.lineTo(...P(a + ((b - a) * i) / 40, whip * 0.5));
  ctx.fillStyle = 'rgb(11 26 69 / .26)';
  ctx.fill();
  return { P, len };
}
function twine(ctx, r, d, s0, s1) {
  const t = 6;
  ctx.lineCap = 'round';
  for (let i = 0; i < t; i++) {
    const s = s0 + ((s1 - s0) * (i + 0.5)) / t,
      a = r.P(s, -1.03),
      b = r.P(s, 1.03);
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.lineWidth = (Math.abs(s1 - s0) / t) * 1.12;
    ctx.strokeStyle = i % 2 ? '#e4d8bf' : '#f7efe0';
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
}
export default class Rope {
  hint = 'Pull it';
  constructor(io) {
    this.io = io;
    this.stem = new Line(false);
    this.arms = new Line(true);
    this.hold = null;
  }
  // rest places of both ropes in the box, and how far the taut line runs past it
  form(w, h, up, down) {
    const d = Math.min(weight(w, h).stem * 1.02, h * 0.23),
      sx = d * 0.62,
      jy = h * 0.5,
      arms = [],
      stem = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      stem.push(sx, -up + (h + up + down) * t);
      // comes in from the upper right, crosses in front, turns behind, leaves to the lower right
      const s = Math.abs(t - 0.5) * 2,
        side = t < 0.5 ? -1 : 1,
        reach = w - d * 0.45 - sx;
      arms.push(sx + reach * Math.pow(s, 1.12) - d * 0.34 * Math.exp(-((s / 0.12) ** 2)), jy + side * ((h * 0.5 - d * 0.36) * Math.pow(s, 0.92)));
    }
    return { d, stem, arms, sx, jy };
  }
  // the rope runs through the corner where the label stands, so the label moves over
  clear(b) {
    const { d, sx } = this.form(b.w, b.h, 0, 0);
    return b.x + sx + d * 0.72;
  }
  place(rest, line, k) {
    const out = new Float32Array(rest.length);
    for (let i = 0; i <= N; i++) {
      out[2 * i] = rest[2 * i] + line.x[i] * k;
      out[2 * i + 1] = rest[2 * i + 1] + line.y[i] * k;
    }
    return out;
  }
  down(x, y, b) {
    const f = this.form(b.w, b.h, b.y, b.under),
      k = b.h;
    let best = [1e9];
    for (const n of ['stem', 'arms']) {
      const p = this.place(f[n], this[n], k);
      for (let i = 0; i <= N; i++) {
        const q = Math.hypot(p[2 * i] - x, p[2 * i + 1] - y);
        if (q < best[0]) best = [q, n, i, x / k - this[n].x[i], y / k - this[n].y[i]];
      }
    }
    if (best[0] > f.d * 1.1) return false;
    this.hold = { n: best[1], i: best[2], ox: best[3], oy: best[4], x: 0, y: 0 };
    this.move(x, y, b);
    return true;
  }
  move(x, y, b) {
    const g = this.hold;
    if (!g) return;
    let dx = x / b.h - g.ox,
      dy = y / b.h - g.oy;
    const m = Math.hypot(dx, dy) || 1,
      top = 0.34,
      l = top * Math.tanh(m / top);
    g.x = (dx / m) * l;
    g.y = (dy / m) * l;
    this.io.sound('creak', l / top);
  }
  up() {
    if (this.hold && Math.hypot(this.hold.x, this.hold.y) > 0.06) this.io.sound('twang');
    this.hold = null;
  }
  // a passing pointer brushes the rope
  brush(x, y, vx, vy, b) {
    const f = this.form(b.w, b.h, b.y, b.under);
    for (const n of ['stem', 'arms'])
      for (let i = 1; i < N; i++) {
        const q = Math.hypot(f[n][2 * i] - x, f[n][2 * i + 1] - y) / f.d;
        if (q < 0.7) this[n].vx[i] += clamp(vx / b.h, -3, 3) * 0.14;
      }
  }
  demo() {
    for (let i = 10; i < 25; i++) this.stem.vx[i] += 1.5 * Math.sin(((i - 10) / 15) * Math.PI);
  }
  step(dt) {
    const { stem, arms, hold } = this,
      m = N / 2,
      e =
        stem.step(dt, hold?.n === 'stem' && hold) +
        arms.step(dt, hold?.n === 'arms' && hold, (h) => {
          // the turn stays on the line
          for (let i = m - 3; i <= m + 3; i++) {
            const fx = 1500 * (stem.x[m] - arms.x[i]),
              fy = 700 * (stem.y[m] - arms.y[i]);
            arms.vx[i] += fx * h;
            arms.vy[i] += fy * h;
            stem.vx[m] -= fx * h * 0.35;
          }
        });
    if (e < 2e-5 && !hold) {
      for (const l of [stem, arms]) for (const k of ['x', 'y', 'vx', 'vy']) l[k].fill(0);
      return false;
    }
    return true;
  }
  draw(ctx, b) {
    const f = this.form(b.w, b.h, b.y + 40, b.under + 40),
      stem = this.place(f.stem, this.stem, b.h),
      arms = this.place(f.arms, this.arms, b.h),
      s = fall(b.w, b.h) * 1.15;
    ctx.lineWidth = f.d;
    ctx.strokeStyle = INK;
    ctx.lineJoin = 'round';
    for (const p of [stem, arms]) {
      ctx.beginPath();
      for (let i = 0; i < p.length; i += 2) ctx[i ? 'lineTo' : 'moveTo'](p[i] + s, p[i + 1] + s);
      ctx.stroke();
    }
    const low = lay(ctx, arms, f.d, 0.5, 1, 1); // the half that comes out from behind
    twine(ctx, low, f.d, low.len - f.d * 0.42, low.len - f.d * 0.06);
    lay(ctx, stem, f.d, 0, 1, -1);
    // where the front half presses on the line
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i <= N; i++) ctx[i ? 'lineTo' : 'moveTo'](stem[2 * i] - f.d / 2, stem[2 * i + 1]);
    for (let i = N; i >= 0; i--) ctx.lineTo(stem[2 * i] + f.d / 2, stem[2 * i + 1]);
    ctx.clip();
    ctx.beginPath();
    for (let i = 0; i <= N * 0.54; i++) ctx[i ? 'lineTo' : 'moveTo'](arms[2 * i] + f.d * 0.08, arms[2 * i + 1] + f.d * 0.2);
    ctx.lineWidth = f.d;
    ctx.strokeStyle = 'rgb(11 26 69 / .62)';
    ctx.stroke();
    ctx.restore();
    const high = lay(ctx, arms, f.d, 0, 0.52, -1);
    twine(ctx, high, f.d, f.d * 0.06, f.d * 0.42);
  }
}
