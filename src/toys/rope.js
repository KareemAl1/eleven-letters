// K. Taut: a line pulled tight from edge to edge, and a second rope turned once round it. Each rope is a row of weights that pull on their neighbours.
import { weight, fall } from '../letters.js';
import { clamp } from '../spring.js';

const ORANGE = ['#ff4b1f', '#cf3410'],
  CHALK = ['#f7efe0', '#cdc0a6'],
  INK = '#0b1a45',
  N = 34,
  HALF = N / 2;
class Line {
  constructor(free) {
    this.free = free;
    for (const k of ['x', 'y', 'vx', 'vy']) this[k] = new Float32Array(N + 1);
  }
  // one short step. Both ropes take it together, or the tie between them would be felt a whole picture late and shake them apart on a slow computer
  step(h, hold) {
    const { x, y, vx, vy } = this;
    for (let i = this.free ? 0 : 1; i <= (this.free ? N : N - 1); i++) {
      const a = Math.max(0, i - 1),
        b = Math.min(N, i + 1);
      vx[i] += (2600 * (x[a] + x[b] - 2 * x[i]) - 34 * x[i] - 3.4 * vx[i]) * h;
      vy[i] += (2600 * (y[a] + y[b] - 2 * y[i]) - 34 * y[i] - 3.4 * vy[i]) * h;
    }
    if (hold)
      for (let i = 0; i <= N; i++) {
        const w = Math.exp(-((i - hold.i) ** 2) / 3);
        vx[i] += w * (900 * (hold.x - x[i]) - 40 * vx[i]) * h;
        vy[i] += w * (900 * (hold.y - y[i]) - 40 * vy[i]) * h;
      }
  }
  go(h) {
    const { x, y, vx, vy } = this;
    for (let i = 0; i <= N; i++) {
      x[i] += vx[i] * h;
      y[i] += vy[i] * h;
    }
  }
  energy() {
    const { x, y, vx, vy } = this;
    let e = 0;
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
    b = to * len,
    nx = new Float32Array(n),
    ny = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = 2 * Math.max(0, i - 1),
      q = 2 * Math.min(n - 1, i + 1),
      m = Math.hypot(pts[q] - pts[p], pts[q + 1] - pts[p + 1]) || 1;
    nx[i] = -(pts[q + 1] - pts[p + 1]) / m;
    ny[i] = (pts[q] - pts[p]) / m;
  }
  let k = 1;
  const P = (s, v) => {
    s = clamp(s, a, b);
    while (k < n - 1 && at[k] < s) k++;
    while (k > 1 && at[k - 1] > s) k--;
    const t = (s - at[k - 1]) / (at[k] - at[k - 1] || 1),
      i = 2 * k,
      on = (c, j) => c[j] + (c[k] - c[j]) * t;
    return [pts[i - 2] + (pts[i] - pts[i - 2]) * t + (on(nx, k - 1) * v * d) / 2, pts[i - 1] + (pts[i + 1] - pts[i - 1]) * t + (on(ny, k - 1) * v * d) / 2];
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
      ex = w - d * 0.4,
      arms = [],
      stem = [],
      run = (x0, y0, x1, y1, t) => arms.push(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
    for (let i = 0; i <= N; i++) stem.push(sx, -up + ((h + up + down) * i) / N);
    // the second rope comes in from the upper right and crosses in front of the line, goes round behind it, and leaves to the lower right
    for (let i = 0; i <= HALF; i++) run(ex, d * 0.42, sx - d / 2, jy + d * 0.27, i / HALF);
    for (let i = HALF + 1; i <= N; i++) run(sx, jy + d * 0.12, ex, h - d * 0.42, (i - HALF - 1) / (N - HALF - 1));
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
      n = Math.ceil(dt / 0.003),
      h = dt / n;
    for (let s = 0; s < n; s++) {
      stem.step(h, hold?.n === 'stem' && hold);
      arms.step(h, hold?.n === 'arms' && hold);
      // the turn stays on the line
      for (let i = m - 3; i <= m + 3; i++) {
        const fx = 1500 * (stem.x[m] - arms.x[i]);
        arms.vx[i] += fx * h;
        arms.vy[i] += 700 * (stem.y[m] - arms.y[i]) * h;
        stem.vx[m] -= fx * h * 0.35;
      }
      stem.go(h);
      arms.go(h);
    }
    const e = stem.energy() + arms.energy();
    if (e < 2e-5 && !hold) {
      for (const l of [stem, arms]) for (const k of ['x', 'y', 'vx', 'vy']) l[k].fill(0);
      return false;
    }
    return true;
  }
  draw(ctx, b) {
    const f = this.form(b.w, b.h, b.y + 40, b.under + 40),
      { d } = f,
      stem = this.place(f.stem, this.stem, b.h),
      arms = this.place(f.arms, this.arms, b.h),
      low = arms.slice(2 * HALF + 2),
      over = arms.slice(0, 2 * HALF + 2),
      s = fall(b.w, b.h) * 1.15,
      line = (p, dx, dy) => {
        ctx.beginPath();
        for (let i = 0; i < p.length; i += 2) ctx[i ? 'lineTo' : 'moveTo'](p[i] + dx, p[i + 1] + dy);
        ctx.stroke();
      };
    // the front half runs on a little further, so there is rope to take round the corner
    const [ax, ay, bx, by] = over.slice(-4),
      m = Math.hypot(bx - ax, by - ay) || 1,
      ux = (bx - ax) / m,
      uy = (by - ay) / m,
      high = [...over, bx + ux * d * 0.5, by + uy * d * 0.5, bx + ux * d, by + uy * d];
    ctx.lineWidth = d;
    ctx.strokeStyle = INK;
    ctx.lineJoin = 'round';
    line(stem, s, s);
    line(low, s, s);
    line(over, s, s);
    const l = lay(ctx, low, d, 0, 1, 1);
    twine(ctx, l, d, l.len - d * 0.42, l.len - d * 0.08);
    lay(ctx, stem, d, 0, 1, -1);
    // its shadow on the line
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i <= N; i++) ctx[i ? 'lineTo' : 'moveTo'](stem[2 * i] - d / 2, stem[2 * i + 1]);
    for (let i = N; i >= 0; i--) ctx.lineTo(stem[2 * i] + d / 2, stem[2 * i + 1]);
    ctx.clip();
    ctx.lineWidth = d;
    ctx.strokeStyle = 'rgb(11 26 69 / .5)';
    line(high, d * 0.06, d * 0.24);
    ctx.restore();
    // where it leaves the front it turns away round the line: there it ends in a curve, not in a corner
    const tall = d / 2 / Math.max(0.35, -ux);
    ctx.save();
    ctx.beginPath();
    ctx.rect(bx, -b.y - 40, b.W, b.H + 80);
    ctx.moveTo(bx, by - tall);
    ctx.ellipse(bx, by, d * 0.27, tall, 0, -Math.PI / 2, Math.PI / 2, true);
    ctx.clip();
    const u = lay(ctx, high, d, 0, 1, -1);
    twine(ctx, u, d, d * 0.08, d * 0.42);
    ctx.restore();
  }
}
