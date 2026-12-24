// A. Noon: a wall with holes and the sun. The holes stand in rays round the sun's place, each a little further out and a little bigger than the last.
// So at rest the light through one lands exactly behind the next, and every hole is lit. Move the sun and the light goes its own way.
import { shapes, trace, fill, inside } from '../letters.js';
import { Spring, clamp, lerp, smooth, mix } from '../spring.js';

const HOME = [0.065, 0.075], // where the sun stands, in shares of the box
  REACH = 0.105, // how much further from the sun the light lands
  GRIPPED = 1.14, // it grows a little in the hand
  WALL = '#d3561f',
  LIGHT = '#fff3c6',
  DIM = Array.from({ length: 13 }, (_, i) => mix(LIGHT, '#04545e', i / 12)),
  NOTES = [196, 220, 261.63, 293.66, 329.63, 392, 440, 523.25];
const away = (x, y, [ax, ay], [bx, by]) => {
  const dx = bx - ax,
    dy = by - ay,
    t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
};
const calm = () => document.documentElement.dataset.motion === 'calm';
export default class Sun {
  static sounds = ({ tone, string, puff, every }) => ({
    sunup() {
      tone({ f: 262, to: 392, a: 0.02, d: 0.22, v: 0.055, type: 'triangle' });
    },
    // the light runs over the holes like a hand over strings: higher to the right and higher up
    ray(x, y, v) {
      if (every('ray', 65)) string(NOTES[clamp(Math.round(x * 5 + (1 - y) * 2.4), 0, 7)], 0.045 + 0.075 * v);
    },
    noon() {
      for (const f of [261.63, 392, 523.25]) string(f, 0.055);
      puff({ f: 2600, d: 0.02, v: 0.07, q: 4 });
    },
  });
  hint = 'Drag the sun';
  constructor(io) {
    this.io = io;
    this.x = new Spring(HOME[0]);
    this.y = new Spring(HOME[1]);
    this.big = new Spring(1, 300, 16);
    this.gone = this.rush = this.heat = 0;
    this.home();
  }
  // back to its place, with a swing
  home() {
    for (const s of [this.x, this.y]) ((s.k = 62), (s.c = calm() ? 15.8 : 8));
    [this.x.to, this.y.to] = HOME;
    this.big.to = 1;
  }
  // the holes for a letter of this size: x, y, size, and where the light that rests on them comes from
  drill(b) {
    const key = b.w + '|' + b.h;
    if (key === this.key) return;
    this.key = key;
    const { w, h } = b,
      A = (this.A = shapes.A(w, h)),
      sides = A.flatMap((o) => o.map((p, i) => [p, o[(i + 1) % o.length]])),
      edge = (x, y) => Math.min(...sides.map((s) => away(x, y, ...s))),
      [ox, oy] = [HOME[0] * w, HOME[1] * h],
      q = 1 + REACH,
      turn = REACH * 0.866,
      first = Math.min(w, h) * 0.12,
      far = Math.hypot(w, h),
      rim = Math.min(w, h) * 0.018;
    this.holes = [];
    this.rays = []; // the light: where it comes through, its size at rest, where it has to fill the next hole, its own size (none: only the edge of the shadow is there), and how far it is to the next hole
    for (let j = -8, a; (a = j * turn) < 1.75; j++) {
      let last = 0;
      for (let d = first * (j % 2 ? q ** 0.5 : 1); d < far; d *= q) {
        const x = ox + d * Math.cos(a),
          y = oy + d * Math.sin(a),
          full = d * REACH * 0.34;
        let r = 0;
        if (inside(A, x, y)) r = Math.min(full, edge(x, y) - rim);
        if (r < full * 0.45) r = 0;
        if (r) this.holes.push([x, y, r]);
        if (r || last) {
          const u = ox + (x - ox) / q,
            v = oy + (y - oy) / q;
          this.rays.push([u, v, Math.max(last, r / q), last, d * REACH]);
        }
        last = r;
      }
    }
  }
  size(b) {
    return Math.min(b.w * 0.115, b.h * 0.1);
  }
  // the finger's place, kept inside the panel and off the name
  hold(x, y, b) {
    const r = this.size(b) * GRIPPED;
    this.x.to = clamp(x, r - b.x, b.w + b.right - r) / b.w;
    this.y.to = clamp(y, r - b.y, b.h - r) / b.h;
  }
  down(x, y, b) {
    this.tour = 0;
    this.held = this.used = true;
    this.heat = 0;
    this.hand = null;
    const dx = this.x.x * b.w - x,
      dy = this.y.x * b.h - y,
      on = Math.hypot(dx, dy) < this.size(b) * 1.5;
    this.off = on ? [dx, dy] : [0, 0];
    for (const s of [this.x, this.y]) ((s.k = 1300), (s.c = 58));
    this.big.to = GRIPPED;
    this.move(x, y, b);
    this.io.sound('sunup');
    return true;
  }
  move(x, y, b) {
    if (this.held) this.hold(x + this.off[0], y + this.off[1], b);
  }
  up() {
    this.held = false;
    this.home();
  }
  brush(x, y, vx, vy, b) {
    if (this.held || this.tour || calm()) return;
    this.lean = 0.22;
    this.x.to = HOME[0] + clamp(x / b.w - HOME[0], -0.5, 1) * 0.13;
    this.y.to = HOME[1] + clamp(y / b.h - HOME[1], -0.5, 1) * 0.13;
  }
  leave() {
    if (!this.held && !this.tour) this.home();
  }
  tap(x, y, b) {
    this.tour = 0;
    this.stay = 0.45;
    this.hold(x, y, b);
  }
  demo() {
    this.tour = 0.001;
  }
  grip(b) {
    return [HOME[0] * b.w, HOME[1] * b.h, this.size(b) * 1.9];
  }
  step(dt) {
    if (this.tour) {
      this.tour += dt / 2.3;
      const t = this.tour,
        e = Math.sin(Math.PI * Math.min(1, t)) ** 2;
      this.x.to = HOME[0] + 0.62 * e;
      this.y.to = HOME[1] + 0.34 * e * Math.sin(Math.PI * t * 0.9);
      if (t >= 1) ((this.tour = 0), this.home());
    }
    if (this.stay && (this.stay -= dt) <= 0) ((this.stay = 0), this.held || this.home());
    if (this.lean && (this.lean -= dt) <= 0) ((this.lean = 0), this.held || this.tour || this.home());
    const { x, y, big } = this,
      ax = x.x,
      ay = y.x;
    // a sun that is shaken gets heavy and lags behind the hand, or it would flicker. `heat` is how far the hand went in the last half second or so
    if (this.held) {
      const [px, py] = this.hand || [x.to, y.to];
      this.heat = this.heat * Math.exp(-dt / 0.5) + Math.hypot(x.to - px, y.to - py);
      this.hand = [x.to, y.to];
      const heavy = smooth((this.heat - 0.95) / 0.5);
      for (const s of [x, y]) ((s.k = 1300 * 0.014 ** heavy), (s.c = 1.6 * Math.sqrt(s.k)));
    }
    let go = [x, y, big].map((s) => s.step(dt)).some(Boolean);
    const d = Math.hypot(x.x - ax, y.x - ay);
    this.watch(dt);
    // nobody sees a sun creep by less than a hair
    if (d < 4e-5 && Math.hypot(x.to - x.x, y.to - y.x) < 1e-3) (x.set(x.to), y.set(y.to), (go = big.v !== 0));
    if (this.used && (this.gone += d) > 0.07) {
      this.gone = 0;
      this.io.sound('ray', x.x, y.x, Math.min(1, d / dt / 3));
      if (this.held || this.stay) this.tell();
    }
    if (this.used && !this.held && !this.stay && d < 0.12 * dt && Math.hypot(x.to - x.x, y.to - y.x) < 0.012) {
      this.used = false;
      big.v = 2.6;
      this.io.sound('noon');
      this.io.read('Every hole lit');
    }
    return go || this.rush > 5 || !!(this.tour || this.stay || this.lean);
  }
  // how many holes the light comes through now
  tell() {
    const { sx, sy, k } = this.light(this.b),
      n = this.holes.filter(([x, y, r]) => {
        const u = sx + (x - sx) / (1 + k),
          v = sy + (y - sy) / (1 + k);
        return !inside(this.A, u, v) || this.rays.some((q) => (q[0] - u) ** 2 + (q[1] - v) ** 2 < r * r * 0.8);
      }).length;
    this.io.read(`${n} of ${this.holes.length} holes lit`);
  }
  // how fast the light runs over the holes, in px a second
  watch(dt) {
    if (!this.b) return;
    const { sx, sy, k } = this.light(this.b),
      u = k * (this.b.w / 2 - sx),
      v = k * (this.b.h / 2 - sy),
      [pu, pv] = this.at || [u, v];
    this.rush = Math.max(Math.hypot(u - pu, v - pv) / dt, this.rush * Math.exp(-dt * 7));
    this.at = [u, v];
  }
  light(b) {
    const sx = this.x.x * b.w,
      sy = this.y.x * b.h;
    return { sx, sy, k: REACH * (1 + 1.2 * Math.min(1.2, Math.hypot(this.x.x - HOME[0], this.y.x - HOME[1]))) };
  }
  draw(ctx, b) {
    this.b = b;
    this.drill(b);
    const { sx, sy, k } = this.light(b),
      m = 1 + k,
      off = Math.min(1, (Math.hypot(sx - HOME[0] * b.w, sy - HOME[1] * b.h) * k) / (Math.min(b.w, b.h) * 0.016)),
      low = b.h + b.under * 0.36, // the name stands below this, no light behind it
      dot = (x, y, r) => {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, 6.2832);
        ctx.fill();
      };
    // the ground behind the wall is lit, the wall's shadow falls on it, and the light through the holes falls on the shadow
    fill(ctx, this.A, LIGHT);
    fill(
      ctx,
      this.A.map((o) => o.map(([x, y]) => [sx + (x - sx) * m, sy + (y - sy) * m])),
      b.shade,
    );
    // light that runs over more than two or three holes a second is let down, or it would flicker. It is back as soon as the sun slows down
    for (const [x, y, still, own, gap] of this.rays) {
      const v = sy + (y - sy) * m,
        u = sx + (x - sx) * m,
        r = (own ? lerp(still, own, off) : still) * m,
        s = u < b.w * 0.8 ? Math.min(r, low - v) : r,
        faint = Math.max(smooth((this.rush / gap - 2.3) / 2.4) * 0.75, own ? 0 : off);
      if (s < r * 0.3 || faint === 1) continue;
      ctx.fillStyle = DIM[Math.round(faint * 12)];
      dot(u, v, s);
    }
    this.wall(ctx, b);
    const r = this.size(b) * this.big.x;
    ctx.fillStyle = '#ffd34d';
    dot(sx, sy, r);
    ctx.fillStyle = LIGHT;
    dot(sx, sy, r * 0.74);
  }
  // the wall never changes while the letter keeps its size, so it is drawn once and then only copied
  wall(ctx, b) {
    const t = ctx.getTransform(),
      [x, y] = [Math.floor(t.e) - 1, Math.floor(t.f) - 1],
      key = [this.key, t.a, t.e - x, t.f - y].join(),
      paint = (c) => {
        c.strokeStyle = c.fillStyle = WALL;
        c.lineWidth = 1.5 / t.a; // or a thin line of light shows along the edge
        c.beginPath();
        trace(c, this.A);
        c.stroke();
        for (const [x, y, r] of this.holes) (c.moveTo(x + r, y), c.arc(x, y, r, 0, 6.2832));
        c.fill('evenodd');
      };
    if (key !== this.seen) {
      this.seen = key;
      this.copy = null;
      return paint(ctx);
    }
    if (!this.copy) {
      this.copy = document.createElement('canvas');
      this.copy.width = Math.ceil(b.w * t.a) + 4;
      this.copy.height = Math.ceil(b.h * t.a) + 4;
      const c = this.copy.getContext('2d');
      c.setTransform(t.a, 0, 0, t.a, t.e - x, t.f - y);
      paint(c);
    }
    ctx.setTransform(1, 0, 0, 1, x, y);
    ctx.drawImage(this.copy, 0, 0);
    ctx.setTransform(t);
  }
}
