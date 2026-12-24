// E. Dollop: thick oil paint on stone, and the knife that laid it. Every spot knows how high the paint lies there and what it is mixed from.
// The blade takes what stands higher than its edge and lays it down behind itself: it folds, streaks and then turns into a new colour.
import { weight, fall } from '../letters.js';
import { Spring, clamp, lerp, smooth, mix } from '../spring.js';

// White, yellow and blue at four wavelengths: what they soak up, what they scatter, and what we see of it
const [SOAK, SCATTER, SEEN] = [
    '.0521 .00816 .0004 .00077 110 5.06 .435 .27 .725 4.14 27.5 35.6',
    '7.26 6.47 5.92 4.17 10.9 16.5 16 13.4 1.03 1.7 1.2 1.96',
    '.00584 -.251 -.382 1.61 -.035 .281 .373 .381 1.04 .095 -.122 -.0167',
  ].map((s) => s.split(' ').map(Number)),
  INK = new Uint8Array(3 << 14),
  mixed = (b, y) => (Math.round(b * 127) << 7) | Math.round(y * 127);
// b parts blue and y parts yellow in 127, the rest white (Kubelka and Munk)
for (let b = 0; b < 128; b++)
  for (let y = 0; y + b < 128; y++) {
    const c = [0, 0, 0];
    for (let m = 0; m < 4; m++) {
      const sum = (T) => (127 - b - y) * T[m] + y * T[m + 4] + b * T[m + 8],
        q = sum(SOAK) / sum(SCATTER),
        r = 1 + q - Math.sqrt(q * q + 2 * q);
      for (let i = 0; i < 3; i++) c[i] += (SEEN[i * 4 + m] * 0.4896 * r) / (1 - 0.49 * r); // some is turned back
    }
    c.forEach((v, i) => (INK[((b << 7) | y) * 3 + i] = 255 * (1.055 * clamp(v, 0.0031) ** (1 / 2.4) - 0.055)));
  }
const calm = () => document.documentElement.dataset.motion === 'calm',
  // the same direction, with the fewest turns
  near = (a, from, turn = 2 * Math.PI) => a - turn * Math.round((a - from) / turn),
  // paint has round shoulders, and a ridge where it was pushed aside. d: how far from there
  lip = (d, high) => (1 + high * Math.exp(-((d - 1) ** 2))) * (d < 1 ? Math.sqrt(d * (2 - d)) : 1),
  lanes = (n) => [0, 1, 2].map(() => new Float32Array(n + 1));

// smooth unevenness
const SALT = new Float32Array(2048);
for (let i = 0, s = 20331; i < 2048; i++) SALT[i] = ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1;
const noise = (x, y) => {
  const i = Math.floor(x),
    j = Math.floor(y),
    n = i * 157 + j * 311,
    u = smooth(x - i),
    at = (k) => SALT[(n + k) & 2047];
  return lerp(lerp(at(0), at(157), u), lerp(at(311), at(468), u), smooth(y - j));
};

// room for smears; and paint thinner than this lets through what is under it (a fresh stroke is 1)
const PAD = 0.13,
  FILM = 0.3;
class Slab {
  // z: cells for one unit, as many as the canvas has dots while something moves
  constructor(b, z = Math.min(b.scale, Math.sqrt(2.7e6 / b.W / b.H))) {
    const { w, h } = b,
      // begins on a whole dot of the canvas
      room = (at, v) => at - Math.ceil((at - v) * z) / z,
      px = room(b.x, Math.min(b.x + 2, h / 4)),
      py = room(b.y, PAD * h),
      W = Math.ceil((w + 2 * px) * z),
      H = Math.ceil((h + 2 * py) * z);
    Object.assign(this, { w, h, px, py, z, W, H, ...weight(w, h) });
    this.D = 0.25 * h * z; // a broad stroke, in cells
    [this.high, this.dark] = [0, 1].map(() => new Float32Array(W * H)); // of the paint, and of the shadow over it
    this.ink = new Uint16Array(W * H); // where its colour stands in INK
    this.can = Object.assign(document.createElement('canvas'), { width: W, height: H });
    this.c = this.can.getContext('2d', { alpha: false });
    this.im = this.c.createImageData(W, H);
    this.dots = new Uint32Array(this.im.data.buffer);
    this.drop = 1.4 / (fall(w, h) * z); // a shadow as long as the others have
    this.stone = Uint32Array.from({ length: 8 }, (_, k) =>
      mix(b.ground, b.shade, k / 7)
        .match(/\d+/g)
        .reduceRight((a, v) => (a << 8) | v, 255),
    );
    this.light(0, 0, W, H);
  }
  // the lamp stands up on the left: shadows reach down and to the right, so one walk over the cells is enough
  light(...box) {
    const { W, H, high, ink, dark, dots, drop, stone } = this,
      [x0, y0, x1, y1] = box.map((v, i) => clamp(Math.round(v), 0, i % 2 ? H : W)),
      [ar, ag, ab] = [0, 8, 16].map((n) => (stone[0] >> n) & 255),
      T = 0.045 * this.D;
    for (let y = y0; y < y1; y++)
      for (let x = x0, i = y * W + x; x < x1; x++, i++) {
        const h = high[i],
          s = (x && y ? dark[i - 1] * 0.4 + dark[i - 1 - W] * 0.6 : 0) - drop;
        dark[i] = s > h ? s : h;
        if (h < 0.01) {
          dots[i] = stone[clamp(s * 100, 0, 7) | 0];
          continue;
        }
        const seen = s > h ? 1 - Math.min(1, (s - h) * 2.2) : 1,
          gx = (high[i + 1] - high[i - 1]) * T,
          gy = (high[i + W] - high[i - W]) * T,
          len = 1 / Math.sqrt(1 + gx * gx + gy * gy),
          lit = 0.4 + Math.max(0, 0.49 * gx + 0.4 * gy + 0.6) * len * (0.4 + 0.6 * seen),
          gleam = (0.305 * gx + 0.25 * gy + 0.92) * len - 0.955,
          spark = gleam > 0 ? (gleam * 750 + clamp(gleam - 0.03, 0, 0.0125) * 9600) * seen : 0,
          q = ink[i] * 3,
          t = h < FILM ? (1 - h / FILM) ** 2 : 0,
          R = (INK[q] * lit + spark) * (1 - t) + ar * t,
          G = (INK[q + 1] * lit + spark) * (1 - t) + ag * t,
          B = (INK[q + 2] * lit + spark) * (1 - t) + ab * t;
        dots[i] = (255 << 24) | ((B > 255 ? 255 : B) << 16) | ((G > 255 ? 255 : G) << 8) | (R > 255 ? 255 : R);
      }
    if (x1 > x0 && y1 > y0) this.c.putImageData(this.im, 0, 0, x0, y0, x1 - x0, y1 - y0);
  }
}

// A lane for every cell of its edge. A planned pull knows its colours beforehand (bands); in a hand, a lane carries what it cut off
class Blade {
  constructor(slab, half, seed, gap, bands) {
    const n = Math.round(half * 2) + 1;
    Object.assign(this, { slab, n, half: (n - 1) / 2, seed, gap, bands, was: lanes(n), will: lanes(n), now: lanes(n), late: lanes(n) });
    [this.load, this.blue, this.yellow] = lanes(n);
    if (bands) [, this.blue, this.yellow] = this.now;
  }
  put(x, y, a) {
    Object.assign(this, { x, y, a, far: 0, next: 0 });
    this.plan(this.will, 0);
  }
  // what each lane does at the k-th place on the way. Steel is never even: it combs, and leaves ridges at both ends
  plan([edge, p, q], k) {
    const { n, seed, bands } = this,
      { D } = this.slab,
      ends = [9, 31].map((s) => [0.02 * (1 + noise(k * 0.5, seed + s) + 0.5 * noise(k * 1.3, seed + s)), (bands ? 0.5 : 1.8) * (1 + 0.6 * noise(k * 0.6, seed + s + 3))]);
    for (let j = 0; j <= n; j++) {
      const u = j / D,
        [off, high] = ends[j < n / 2 ? 0 : 1],
        comb = 0.08 * noise(u * 5, seed + k * 0.5) + 0.06 * noise(u * 17, seed + k * 0.35) + 0.035 * noise(u * 48, seed + k * 0.3) + (2 / D) * noise(j / 1.8, seed + k * 0.3),
        streak = (s, f) => 0.95 * noise(u * 3.2 + s, k * 0.09 + f) + 0.6 * noise(u * 9 + s * 2, k * 0.16 + f) + 0.42 * noise(u * 26 + s * 3, k * 0.22 + f) + 0.22 * noise(u * 70 + s * 4, k * 0.3 + f);
      edge[j] = lip(Math.max(0, (Math.min(j, n - 1 - j) + 0.4) / D - off) / 0.05, high) * (1 + comb);
      // in a hand: how fast the last cut mixes into what it carries, and how much of it shows
      p[j] = smooth(0.4 + 2.2 * streak(seed, 0));
      q[j] = clamp(0.5 + 0.9 * streak(seed + 50, 7), 0.08);
      let sum = 0;
      bands?.forEach(([[b, y], from, to], i) => {
        const w = Math.exp(7 * streak(seed + i * 17.3, i * 5.7)) * lerp(from, to, clamp((k * D) / 6 / this.long)) ** 3;
        sum += w;
        p[j] += ((b - p[j]) * w) / sum;
        q[j] += ((y - q[j]) * w) / sum;
      });
    }
  }
  // gives back which part of the slab has changed
  move(x, y, a) {
    const { x: x0, y: y0, a: a0, slab } = this,
      [p, q] = [Math.cos, Math.sin].map((f) => Math.max(Math.abs(f(a)), Math.abs(f(a0))) * this.half + 4),
      reach = (this.bands ? 2.6 : 1.9) / slab.drop,
      n = Math.max(1, Math.ceil(Math.hypot(x - x0, y - y0) + Math.abs(a - a0) * this.half * 0.6));
    for (let k = 1; k <= n; k++) this.step(lerp(x0, x, k / n), lerp(y0, y, k / n), lerp(a0, a, k / n));
    return [Math.min(x0, x) - p, Math.min(y0, y) - q, Math.max(x0, x) + p + reach, Math.max(y0, y) + q + reach * 0.6];
  }
  // one cell further: what lies between the old edge and the new one is worked once
  step(x, y, a) {
    const { slab, half, n, was, will } = this,
      { W, H, D } = slab,
      way = Math.hypot(x - this.x, y - this.y),
      every = D / 6;
    while (this.far >= this.next) {
      was.forEach((l, i) => l.set(will[i]));
      this.next += every;
      this.plan(will, this.next / every);
    }
    this.far += way;
    const f = smooth(1 - (this.next - this.far) / every);
    this.now.forEach((l, i) => {
      for (let j = 0, p = was[i], q = will[i]; j <= n; j++) l[j] = p[j] + (q[j] - p[j]) * f;
    });
    this.press(way);
    // column by column, or row by row when the edge stands upright
    const turned = Math.abs(Math.cos(a)) < Math.abs(Math.sin(a)),
      pair = (p, q) => (turned ? [q, p] : [p, q]),
      [X, Y] = pair(x, y),
      [C, S] = pair(Math.cos(a), Math.sin(a)),
      [X0, Y0] = pair(this.x, this.y),
      [C0, S0] = pair(Math.cos(this.a), Math.sin(this.a)),
      [w, h] = pair(W, H),
      down = ((Y - Y0) * C - (X - X0) * S) * C > 0,
      long = Math.abs(C) * half + 1;
    for (let c = Math.max(2, Math.ceil(X - long)); c <= Math.min(w - 3, X + long); c++) {
      const A = Y0 + ((c - X0) * S0) / C0,
        B = Y + ((c - X) * S) / C,
        last = Math.min(h - 3, down ? Math.floor(B) : Math.ceil(A) - 1);
      for (let d = Math.max(2, down ? Math.floor(A) + 1 : Math.ceil(B)); d <= last; d++) {
        const u = (c - X) * C + (d - Y) * S + half;
        if (u >= 0 && u <= n - 1) this.cell(turned ? c * W + d : d * W + c, u, (c * 0.61803) % 1);
      }
    }
    Object.assign(this, { x, y, a });
  }
  // how high the edge stands over the stone
  press(way) {
    const { n, far, gap, load, blue, yellow } = this,
      { D } = this.slab,
      [edge] = this.now,
      even = this.late[2],
      sum = (this.sum = [0, 0, 0]),
      deep = smooth(far / D / 0.7);
    this.bite = 0;
    if (this.bands || !gap) return edge.forEach((e, j) => (edge[j] = e * gap));
    this.bite = FILM * deep;
    for (let j = 0; j < n; j++) ((sum[0] += load[j]), (sum[1] += load[j] * blue[j]), (sum[2] += load[j] * yellow[j]));
    for (let j = 0; j < n; j++) {
      // full lanes give to empty ones
      const more = Math.max(0, sum[0] / n - load[j]) * Math.min(1, way * 0.03);
      load[j] += more;
      if (more) {
        blue[j] += ((sum[1] / sum[0] - blue[j]) * more) / load[j];
        yellow[j] += ((sum[2] / sum[0] - yellow[j]) * more) / load[j];
      }
      // it sinks in, rides up the more it carries, and gives its last in threads
      even[j] += (load[j] - even[j]) * Math.min(1, way * 0.07);
      const dry = clamp(0.1 + even[j] / D / 0.12 + 0.3 * noise(j / 2.6, far / D));
      edge[j] = Math.min(1.7, edge[j] * lerp(1.2, lerp(gap, 1.15, Math.min(1, even[j] / D / 1.3) ** 2) * dry, deep));
    }
  }
  cell(i, u, dither) {
    const { load, blue, yellow, late, ends, n, gap, now, far } = this,
      { high, ink, D } = this.slab,
      k = u | 0,
      j = Math.min(n - 1, (u + dither) | 0),
      had = high[i],
      b = (ink[i] >> 7) / 127,
      y = (ink[i] & 127) / 127,
      corner = Math.min(u, n - 1 - u) < 0.07 * D;
    let e = now[0][k] + (now[0][k + 1] - now[0][k]) * (u - k),
      B = blue[j],
      Y = yellow[j],
      give = FILM;
    if (ends) {
      // no two lanes begin or end in the same place
      const d = Math.min(far - ends[2 * k], ends[2 * k + 1] - far) / (0.045 * D);
      if (d <= 0) return;
      if (d < 3) e *= lip(d, 0.35);
      if (e < had && (d < 1 || corner)) return;
      high[i] = e;
    } else {
      const cut = gap && had > e && corner ? 0 : clamp(had - e + this.bite, 0, had), // round corners do not cut
        slow = had ? 0.06 : 0.008;
      if (cut) {
        const t = (cut / (load[j] + cut)) * Math.max(now[2][j], 1 - load[j] / 3);
        load[j] += cut;
        blue[j] = B += (b - B) * t;
        yellow[j] = Y += (y - Y) * t;
      }
      // it comes out again a little later, in streaks
      late[0][j] += ((had ? b : B) - late[0][j]) * slow;
      late[1][j] += ((had ? y : Y) - late[1][j]) * slow;
      if (had > e && !cut) return;
      B += (late[0][j] - B) * now[1][j];
      Y += (late[1][j] - Y) * now[1][j];
      give = Math.min(e - had + cut, load[j] * 0.3);
      if (!cut && (late[2][j] < (had ? 0.03 : 0.07) * D || give < (had ? 0.3 : 0.4) - this.bite)) return;
      load[j] -= give;
      high[i] = had - cut + give;
    }
    const t = had > 0.01 && give < FILM ? give / FILM : 1;
    if (give) ink[i] = mixed(lerp(b, B, t), lerp(y, Y, t));
  }
}

// What is on the blade for the stem and the arms, in three ways: a mix (blue, yellow, the rest white), how much at the start and at the end
const MIXES = { c: [1, 0], b: [0.86, 0], s: [0.25, 0], w: [0.02, 0], y: [0, 1], l: [0.067, 0.8], f: [0.29, 0.71], m: [0.5, 0.5] },
  LOADS = [
    ['b88c35s32w21', 'y98l35f24w21', 'f65m53l25s31y13', 'y29f52b61s32'],
    ['f62m56b16l22s22', 'b96s34c32w22m13', 'y98l33f23w22', 'b82m35f26l13s22'],
    ['y88l35f24w22', 'f62l22m35b18s22', 'b98c33s33w22', 'm32f63y28l13s22'],
  ].map((l) => l.map((s) => s.match(/.../g).map(([m, a, b]) => [MIXES[m], +a, +b]))),
  NAMES = ['Yellow', 'Leaf green', 'Green', 'Sea green', 'Blue'],
  parts = (l) => l.map(([colour, d]) => [colour, new Path2D(d)]),
  // from above; the edge lies on the x axis, from -1 to 1
  KNIFE = parts([
    ['#a9b3b9', 'M-1 0H1L1.05 .13Q.6 .24 .3 .54Q.1 .68-.2 .56Q-.65 .36-1 .07Z'],
    ['#7f8a91', 'M.9 .03L1.62 .2V.32L.88 .19Z'],
    ['#7f4a2d', 'M1.55 .15Q2.5 .02 3.45 .3Q3.66 .46 3.42 .62Q2.4 .68 1.53 .37Z'],
    ['#f0f3f3', 'M-1 0H1L1.05 .13Q.3 .16-1 .07Z'],
    ['#c3cbcf', 'M1.55 .15L1.86 .12L1.84 .44L1.53 .37Z'],
  ]),
  SCRAPER = parts([
    ['#7f4a2d', 'M-.92-.19H.92V0H-.92Z'],
    ['#a9b3b9', 'M-.92-.11H.92V0H-.92Z'],
    ['#f0f3f3', 'M-.92-.02H.92V0H-.92Z'],
  ]),
  WHOLE = new Path2D();
for (const [, path] of KNIFE.slice(0, 3)) WHOLE.addPath(path);

export default class Paint {
  static sounds = (kit) => ({
    // a low drag, grain by grain, and threads that let go. v: how fast, w: how much paint
    smear(v, w) {
      if (v > 0.03 && kit.every('smear', 34)) kit.puff({ f: 260 + 520 * v + 700 * (1 - w), a: 0.04, d: 0.09, v: Math.min(1, v * 2) * (0.07 + 0.36 * w) });
      if (w * v > 0.02 && kit.every('thread', 26 + 60 * Math.random())) kit.tone({ f: 420 + 900 * Math.random(), to: 320, d: 0.02, v: 0.07 * Math.random() * w });
    },
    dab() {
      kit.tone({ f: 150, to: 74, d: 0.07, v: 0.2 });
      kit.puff({ f: 500, d: 0.05, v: 0.1 });
    },
    // the suck, and then the smack
    lift() {
      kit.tone({ f: 130, to: 330, a: 0.02, d: 0.1, v: 0.14 });
      kit.puff({ f: 620, to: 1100, a: 0.03, d: 0.1, v: 0.16 });
      kit.tone({ f: 720, to: 190, d: 0.045, v: 0.2, at: 0.11 });
      kit.puff({ f: 1500, d: 0.04, v: 0.1, at: 0.11 });
    },
  });
  hint = 'Drag the knife through';
  constructor(io) {
    this.io = io;
    this.turn = this.fade = this.again = 0;
    this.fresh = true;
    // the knife: where in the letter, how it lies, half its edge, how high it is held, which way it leans
    this.tool = Object.fromEntries(['x', 'y', 'a', 'half', 'up', 'side'].map((k) => [k, new Spring()]));
    this.park();
    for (const s of Object.values(this.tool)) s.set(s.to);
  }
  aim(to, k = 260, c = 27) {
    for (const i in to) Object.assign(this.tool[i], { to: i === 'a' ? near(to.a, this.tool.a.x) : to[i], k, c });
  }
  park() {
    this.aim({ x: 1.03, y: 0.905, a: 1.72, half: 0.1, up: 0.3, side: 1 });
  }
  // four pulls make an E: the stem, then the arms
  *pulls(s) {
    const { w, h, stem, bar, z, px, py, D } = s,
      e = (0.05 * D) / z;
    for (const [i, x0, y0, x1, y1, gap] of [
      [0, stem / 2, bar * 0.12, stem / 2, h - bar * 0.12, 1],
      [1, stem * 0.14, bar / 2, w + e, bar / 2, 1.3],
      [2, stem * 0.3, h / 2, w * 0.92 + e, h / 2, 1.25],
      [3, stem * 0.1, h - bar / 2, w + e, h - bar / 2, 1.35],
    ]) {
      const long = Math.hypot(x1 - x0, y1 - y0) * z,
        k = new Blade(s, ((i ? bar : stem) * z) / 2, 11 + i * 7 + this.turn * 31, gap, LOADS[this.turn % 3][i]);
      k.ends = Float32Array.from({ length: 2 * k.n + 2 }, (_, q) => {
        const u = (q >> 1) / D,
          ragged = D * 0.05 * (1 + noise(u * 5, i + (q & 1)) + 0.6 * noise(u * 21, i));
        return q & 1 ? long - ragged : ragged;
      });
      k.to = (t) => [(px + lerp(x0, x1, t)) * z, (py + lerp(y0, y1, t)) * z, i ? Math.PI / 2 : 0];
      k.long = long;
      k.load.fill(D);
      k.put(...k.to(0));
      yield k;
    }
  }
  // a whole letter in small pieces
  *make(b, z) {
    const s = new Slab(b, z);
    for (const k of this.pulls(s)) for (let t = 0; t < 1; yield) k.move(...k.to((t = Math.min(1, t + 0.06))));
    for (let y = 0; y < s.H; y += 30, yield) s.light(0, y, s.W, y + 30);
    this.slab = s;
  }
  // While the box changes the letter is stretched. Later one is made to measure
  later(ms = 350) {
    clearTimeout(this.soon);
    const work = this.swap(4),
      go = () => (this.soon = this.plan || !work.next().done ? setTimeout(go, this.plan ? 300 : 9) : 0);
    this.soon = setTimeout(go, ms);
  }
  *swap(ms) {
    if (this.fits || !this.fresh) return;
    const was = this.slab;
    let t = performance.now();
    for (const _ of this.make(this.b))
      if (performance.now() - t > ms) {
        yield;
        if (this.fits) return;
        t = performance.now();
      }
    Object.assign(this, { was, fade: 1, fits: true });
    this.io.wake();
  }
  // from a place in the letter to a cell, and back
  spot([x, y]) {
    const { w, h, z, px, py, W, H, D } = this.slab,
      m = D * 0.2;
    return [clamp((x * w + px) * z, m, W - m), clamp((y * h + py) * z, m, H - m)];
  }
  share([x, y]) {
    const { w, h, z, px, py } = this.slab;
    return { x: (x / z - px) / w, y: (y / z - py) / h };
  }
  hold(at) {
    const { x, y } = this.tool,
      to = this.share(at);
    x.set(to.x);
    y.set(to.y);
  }
  grip(b) {
    return [b.w * 0.5, b.h * 0.5, Math.min(b.w, b.h) * 0.61];
  }
  brush(x, y, vx, vy, b) {
    if (!this.held && !this.plan && !calm()) this.aim({ x: x / b.w, y: y / b.h, up: 0.55, half: 0.1, a: 0.9 });
  }
  leave() {
    if (!this.held && !this.plan) this.park();
  }
  down(x, y, b) {
    const m = PAD * b.h;
    if (!this.slab || x < -m || y < -m || x > b.w + m || y > b.h + m) return false;
    this.held = this.goal = [x / b.w, y / b.h];
    this.went = this.speed = this.fade = 0;
    this.dir = this.at = this.loud = null;
    // the finished letter comes at once
    if (this.plan || !this.fits) Object.assign(this, { fits: false, sweep: null, blade: null, plan: this.swap(12) });
    this.io.sound('dab');
    return true;
  }
  move(x, y, b) {
    if (this.held) this.goal = [x / b.w, y / b.h];
  }
  up() {
    if (!this.held) return;
    const { blade, dir, slab } = this,
      d = slab.D * 0.004;
    this.wait = this.held = 0;
    this.aim({ up: 0.55 });
    if (!dir) return;
    for (; blade.gap < 1.6; blade.gap += 0.05) slab.light(...blade.move(blade.x + dir[0] * d, blade.y + dir[1] * d, blade.a));
    blade.gap = 0.5;
    this.io.sound('lift');
    const [, b, y] = blade.sum,
      n = Math.round((8 * b) / (b + y));
    if (this.went > slab.D && b + y > slab.D) this.io.read(NAMES[Math.round(n * 0.45 + 0.2)] + (n % 8 ? `: ${n} blue, ${8 - n} yellow` : ''));
  }
  // once a second at most: no flicker
  tap() {
    if (performance.now() > this.again) this.lay(true);
  }
  demo() {
    if (!this.held && !this.plan && this.fresh) this.lay();
  }
  // clean the stone and lay the letter again
  lay(loud) {
    if ((this.loud = loud)) this.io.read('Scraped off, laid fresh');
    this.again = performance.now() + 1000;
    this.turn++;
    this.fresh = true;
    this.fade = 0;
    this.blade = null;
    if (calm()) return ((this.fits = false), this.later(0), this.park());
    this.plan = this.steps();
    this.plan.next();
  }
  *steps() {
    let dt = yield;
    const { slab } = this,
      wide = (this.sweep = new Blade(slab, slab.H / 2 - 3, 3, 0)),
      to = (q) => [2 + q * q * (1.6 - 0.6 * q) * slab.W * 1.15, slab.H / 2, Math.PI / 2],
      hear = (v) => this.loud && this.io.sound('smear', v, 0.8);
    this.aim({ x: 0.13, y: 0.02, up: 1, half: 0.125, side: 1, a: 0 });
    wide.put(...to(0));
    for (let q = 0; (q += dt / 0.65) < 1; dt = yield) {
      slab.light(...wide.move(...to(q)));
      hear(q / 2);
    }
    this.sweep = null;
    const s = (this.slab = new Slab(this.b));
    this.fits = true;
    for (const k of this.pulls(s)) {
      const at = k.to(0),
        time = 0.2 + (0.075 * k.long) / s.D;
      this.aim({ ...this.share(at), a: at[2], half: k.half / s.z / s.h, up: 0.5 }, 700, 52);
      for (let q = 0; (q += dt) < 0.13; dt = yield);
      this.aim({ up: 0 });
      this.blade = k;
      for (let q = 0; q < 1; dt = yield) {
        const at = k.to(smooth((q = Math.min(1, q + dt / time))));
        s.light(...k.move(...at));
        this.hold(at);
        hear((2 * q * (1 - q)) / time);
      }
      this.blade = null;
    }
    this.park();
  }
  step(dt) {
    if (this.plan) {
      if (this.plan.next(dt).done) this.plan = null;
    } else if (this.held) this.drag(dt);
    else if (!this.fresh && (this.wait += dt) > 3) this.lay();
    return !!(Object.values(this.tool).filter((s) => s.step(dt))[0] || this.held || this.plan || !this.fresh);
  }
  // paint is heavy: the blade comes a little late, and only so fast
  drag(dt) {
    const { slab, tool } = this,
      { D } = slab,
      goal = this.spot(this.goal),
      at = this.at || this.spot(this.held);
    if (this.blade?.slab !== slab) this.blade = new Blade(slab, 0.1 * slab.h * slab.z, 5 + this.turn, 0.5);
    const { blade } = this,
      far = Math.hypot(goal[0] - at[0], goal[1] - at[1]),
      way = Math.min(far * (1 - Math.exp(-dt * 24)), 18 * D * dt);
    this.at = at;
    this.aim({ up: 0, half: 0.1 });
    if (far > 1.2 && way > 0.2) {
      const to = [0, 1].map((i) => (goal[i] - at[i]) / far),
        dir = (this.dir = to.map((v, i) => (this.dir ? lerp(this.dir[i], v, Math.min(1, way / (0.28 * D))) : v))),
        // the edge stands across the way it goes
        a = near(Math.atan2(dir[1], dir[0]) - Math.PI / 2, this.went ? blade.a : tool.a.x, Math.PI);
      if (!this.went) blade.put(...at, a);
      this.at = at.map((v, i) => v + to[i] * way);
      slab.light(...blade.move(...this.at, lerp(blade.a, a, Math.min(1, way / (0.3 * D)))));
      this.aim({ a: blade.a, side: to[1] * Math.cos(blade.a) > to[0] * Math.sin(blade.a) ? 1 : -1 });
      this.went += way;
      this.fresh = false;
    }
    this.speed = lerp(this.speed, way / dt / D / 9, 0.3);
    this.io.sound('smear', Math.min(1, this.speed), clamp(blade.load[blade.n >> 1] / 20));
    this.hold(this.at);
  }
  draw(ctx, b) {
    const { w, h } = this.b || b;
    this.b = b;
    if (!this.slab) for (const _ of this.make({ ...b, w: b.h * 0.8 }, 200 / b.h)); // the first one is small and quick
    if (w !== b.w || h !== b.h || !(this.fits || this.soon || !this.fresh)) ((this.fits = false), this.later());
    const show = (s, u = b.w / s.w, v = b.h / s.h) => ctx.drawImage(s.can, -s.px * u, -s.py * v, (s.W / s.z) * u, (s.H / s.z) * v);
    show(this.slab);
    if (this.fade > 0) {
      ctx.globalAlpha = this.fade;
      show(this.was);
      ctx.globalAlpha = 1;
      this.fade -= 0.1;
      this.io.wake();
    } else this.was = null;
    const { x, y, a, half, up, side } = this.tool,
      { sweep } = this,
      L = half.x * b.h,
      r = b.h * (0.5 + PAD),
      put = (parts, x, y, a, u, v, ...paint) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a);
        ctx.scale(u, v);
        for (const [colour, path] of parts) ((ctx.fillStyle = colour), ctx.fill(path));
        if (paint[0]) this.carried(ctx, ...paint);
        ctx.restore();
      },
      knife = (parts, d, k) => put(parts, x.x * b.w + d, y.x * b.h + d * 0.6, a.x, L, L * side.x, k, 18, 0.3);
    if (sweep) put(SCRAPER, this.share([sweep.x]).x * b.w, b.h / 2, Math.PI / 2, r, -r, sweep, 90, 0.1);
    knife([['rgb(28 34 32 / .33)', WHOLE]], (0.12 + up.x * 0.5) * L);
    knife(KNIFE, 0, this.blade);
  }
  carried(ctx, { n, load, blue, yellow, slab }, N, most) {
    const j = (i) => Math.round(((i + 0.5) * (n - 1)) / N),
      tall = (i) => (i < N && load[j(i)] > 0.5 ? most * Math.min(1.3, 0.25 + load[j(i)] / slab.D) * (0.8 + 0.4 * noise(i / 2.2, 3)) : 0);
    ctx.translate(-1, 0);
    ctx.scale(2 / N, 1);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let i = 0; i < N; i++) ctx.quadraticCurveTo(i + 0.2, tall(i), i + 1, (tall(i) + tall(i + 1)) / 2);
    ctx.clip();
    for (let i = 0; i < N; i++) {
      const q = mixed(blue[j(i)], yellow[j(i)]) * 3;
      ctx.fillStyle = `rgb(${INK.subarray(q, q + 3)})`;
      ctx.fillRect(i, 0, 1.02, 1);
    }
  }
}
