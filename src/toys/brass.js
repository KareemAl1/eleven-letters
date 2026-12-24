// M. Hum: a sheet of brass, bolted in the middle, with sand on it. Bow an edge and it sings; the sand runs to where the metal keeps still.
// Nothing is drawn beforehand: for every shape the letter gets, the ways that very sheet can bend are worked out (free edges, Ritz's method).
import { shapes, fall } from '../letters.js';
import { Spring, clamp, lerp } from '../spring.js';

const calm = () => document.documentElement.dataset.motion === 'calm',
  near = (a, from) => a - 2 * Math.PI * Math.round((a - from) / 2 / Math.PI),
  range = (n, f) => Array.from({ length: n }, (_, i) => f(i)),
  floats = (n, f = () => 0) => Float64Array.from({ length: n }, (_, i) => f(i)),
  chance = Math.random,
  // the same every time
  SALT = Float32Array.from({ length: 4096 }, (_, i) => Math.abs(Math.sin(i * i + 7) * 4e4) % 1);

// ---- how metal bends: cells, 28 to the height, with a smooth bump over every four by four of them
const ROWS = 150, // grains on top of each other in the height of the letter
  TALL = 28,
  HERTZ = 1.987, // for brass 1.5 mm thick and an M of 36 cm
  // the bumps at a place in a cell: how high, how steep, how bent
  bump = (t, s = 1 - t) => [
    [s ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (3 * s ** 3 - 6 * s * s + 4) / 6, t ** 3 / 6],
    [(-s * s) / 2, 1.5 * t * t - 2 * t, 2 * s - 1.5 * s * s, (t * t) / 2],
    [s, 3 * t - 2, 3 * s - 2, t],
  ],
  dot = (p, q, i, n) => {
    let s = 0;
    for (; i < n; i++) s += p[i] * q[i];
    return s;
  },
  add = (p, q, c, i, n) => {
    for (; i < n; i++) p[i] += q[i] * c;
    return p;
  },
  spin = (P, Q, i, j, c, s) => {
    const a = P[i],
      b = Q[j];
    P[i] = c * a - s * b;
    Q[j] = s * a + c * b;
  };
// An M, one high and a wide
class Sheet {
  constructor(a) {
    const M = shapes.M(a, 1)[0],
      [, [shoulder], [, dip], , , , [foot], [, arm], [, tip]] = M,
      stem = a - foot;
    Object.assign(this, { a, M, W: Math.ceil(a * ROWS) + 2, shoulder, dip, stem, arm, tip, bolt: [a / 2, (dip + tip) / 2, 0.022], area: 2 * stem + (a / 2 - stem) * (arm + tip - dip) });
  }
  // the slanted part: where it begins, and how high it is there
  slant(x) {
    const { a, stem, shoulder, dip, arm, tip } = this,
      top = Math.max(0, ((x - shoulder) / (a / 2 - shoulder)) * dip);
    return [top, lerp(arm, tip, (x - stem) / (a / 2 - stem)) - top];
  }
  has(x, y) {
    x = Math.min(x, this.a - x);
    if (x < 0 || y < 0 || y > 1) return false;
    const [top, high] = x > this.stem ? this.slant(x) : [0, 1];
    return y > top && y < top + high;
  }
  // the grain's place there; 0 is off the metal
  cell(x, y) {
    return x < 0 || x > this.a ? 0 : Math.floor(y * ROWS + 1) * this.W + Math.floor(x * ROWS + 1);
  }
  free(x, y) {
    return this.has(x, y) && Math.hypot(x - this.bolt[0], y - this.bolt[1]) > 0.033;
  }
  // the same place in another M
  same(to, x, y) {
    const { a, stem } = this,
      far = x > a / 2;
    if (far) x = a - x;
    if (x < stem) x *= to.stem / stem;
    else {
      const [p, q] = this.slant(x),
        [r, s] = to.slant((x = lerp(to.stem, to.a / 2, (x - stem) / (a / 2 - stem))));
      y = r + ((y - p) / q) * s;
    }
    return [far ? to.a - x : x, y];
  }
  // the spot s on the edge: where it is, which way is out, how long that side is
  at(s) {
    const k = Math.floor(s),
      [x, y] = this.M[k],
      [u, v] = this.M[(k + 1) % 12],
      l = Math.hypot(u - x, v - y);
    return [lerp(x, u, s - k), lerp(y, v, s - k), (v - y) / l, (x - u) / l, l];
  }
  // the spot next to a place, and how far it is
  nearest(px, py) {
    let best = [0, 9];
    for (let k = 0; k < 12; k++) {
      const [x, y, nx, ny, l] = this.at(k),
        t = clamp(((py - y) * nx - (px - x) * ny) / l, 0.05, 0.95),
        d = Math.hypot(px - x + ny * t * l, py - y - nx * t * l);
      if (d < best[1]) best = [k + t, d];
    }
    return best;
  }
  // The ways it swings: how often in a second, and the square of how far, 1 on average, for every grain's place. In small pieces, for it takes a while
  *ways() {
    const { a, bolt } = this,
      wide = Math.max(3, Math.round((TALL * a) / 2)), // the left half is enough
      hx = a / 2 / wide,
      N = 5,
      // what it costs to bend and to move a point of a cell, for every two bumps over it
      points = range(N * N, (k) => {
        const [u, v] = [((k % N) + 0.5) / N, (Math.floor(k / N) + 0.5) / N],
          [p, q] = [bump(u), bump(v)],
          over = (i, j, h) => range(16, (m) => (p[i][m & 3] * q[j][m >> 2]) / h),
          [f, xx, yy, xy] = [over(0, 0, 1), over(2, 0, hx * hx), over(0, 2, TALL ** -2), over(1, 1, hx / TALL)],
          pairs = (f) => floats(256, (m) => (hx / TALL / N / N) * f(m >> 4, m & 15)),
          move = pairs((r, s) => f[r] * f[s]),
          bend = pairs((r, s) => xx[r] * xx[s] + yy[r] * yy[s] + 0.34 * (xx[r] * yy[s] + yy[r] * xx[s]) + 1.32 * xy[r] * xy[s] + 12 * f[r] * f[s]);
        return { u, v, move, bend, held: add(bend.slice(), move, 1e9, 0, 256) }; // under the bolt nothing moves
      }),
      sum = (list) => list.reduce((s, p) => add(s, p, 1, 0, 256), floats(256)),
      cells = [],
      ways = [];
    for (let k = 0; k < TALL * wide; k++) {
      const [i, j] = [k % wide, Math.floor(k / wide)],
        on = points.filter((p) => this.has((i + p.u) * hx, (j + p.v) / TALL)),
        held = (p) => Math.hypot((i + p.u) * hx - bolt[0], (j + p.v) / TALL - bolt[1]) < bolt[2];
      if (on.length) cells.push([i, j, sum(on.map((p) => (held(p) ? p.held : p.bend))), sum(on.map((p) => p.move))]);
      if (i === 0) yield;
    }
    // the right half goes the same way as the left, or the other way
    for (const turn of [1, -1])
      for (const [f, bumps] of yield* this.half(cells, wide + 2, turn))
        if (f > 190 && f < 740) {
          ways.push({ f, power: yield* this.power(bumps, hx, wide + 3) });
          yield;
        }
    return ways.sort((p, q) => p.f - q.f).filter(({ f }, i, l) => !(f < l[i - 1]?.f * 1.012));
  }
  // X bumps side by side; the ones past the middle are mirrored
  *half(cells, X, turn) {
    const spots = cells.map(([i, j]) => range(16, (k) => (i + (k & 3) === X - 1 && turn < 0 ? -1 : (j + (k >> 2)) * X + Math.min(i + (k & 3), 2 * X - 2 - i - (k & 3))))),
      back = [...new Set(spots.flat())].filter((at) => at >= 0).sort((p, q) => p - q),
      n = back.length,
      id = new Map(back.map((at, i) => [at, i])),
      [A, B] = range(2, () => range(n, () => new Float64Array(n))),
      // only bumps this close ever meet
      from = (i, d = 3 * X + 3) => clamp(i - d, 0, n);
    for (const [c, [i, , bend, move]] of cells.entries()) {
      const at = spots[c].map((k) => id.get(k)),
        sign = range(16, (k) => (i + (k & 3) < X ? 1 : turn));
      for (let m = 0; m < 256; m++) {
        const p = at[m >> 4],
          q = at[m & 15],
          s = sign[m >> 4] * sign[m & 15];
        if (p === undefined || q === undefined) continue;
        A[p][q] += s * bend[m];
        B[p][q] += s * move[m];
      }
      if (c % 40 === 39) yield;
    }
    yield;
    // Cholesky
    for (let i = 0; i < n; i++) {
      for (let j = from(i); j <= i; j++) {
        const s = A[i][j] - dot(A[i], A[j], from(i), j);
        A[i][j] = j < i ? s / A[j][j] : Math.sqrt(Math.max(s, A[i][i] * 1e-12));
      }
      if (i % 30 === 29) yield;
    }
    const L = Math.min(n, 40),
      [V, W, T] = [[], [], range(L, () => new Float64Array(L))],
      Q = range(L, (i) => floats(L, (j) => +(i === j)));
    // Lanczos: forty tries, each square to all before it
    for (let k = 0, v = floats(n, (i) => Math.sin(i * i + 1)), w; k < L; k++) {
      for (let again = 0; again < 2; again++) {
        W.forEach((q, j) => add(v, V[j], -dot(q, v, 0, n), 0, n));
        w = v.map((_, i) => dot(B[i], v, from(i), from(i, -3 * X - 4)));
        const l = 1 / Math.sqrt(dot(v, w, 0, n));
        [v, w] = [v, w].map((q) => q.map((x) => x * l));
      }
      V.push(v);
      W.push(w);
      v = w.slice();
      for (let i = 0; i < n; i++) v[i] = (v[i] - dot(A[i], v, from(i), i)) / A[i][i];
      for (let i = n - 1; i >= 0; i--) add(v, A[i], -(v[i] /= A[i][i]), from(i), i);
      W.forEach((q, j) => (T[j][k] = T[k][j] = dot(q, v, 0, n)));
      if (k % 2) yield;
    }
    // Jacobi: turn that small table until only its diagonal is left
    for (let left = 1; left > 1e-20;) {
      left = 0;
      for (let p = 0; p < L; p++) {
        if (p % 6 === 0) yield;
        for (let q = p + 1; q < L; q++) {
          const g = T[p][q];
          if (Math.abs(g) < 1e-14) continue;
          left += g * g;
          const h = (T[q][q] - T[p][p]) / (2 * g),
            t = (h < 0 ? -1 : 1) / (Math.abs(h) + Math.hypot(h, 1)),
            c = 1 / Math.hypot(t, 1),
            s = t * c;
          for (let k = 0; k < L; k++) spin(T[k], T[k], p, q, c, s);
          for (let k = 0; k < L; k++) (spin(T[p], T[q], k, k, c, s), spin(Q[p], Q[q], k, k, c, s));
        }
      }
    }
    return range(L, (o) => [T[o][o] > 0 ? HERTZ * Math.sqrt(Math.max(0, 1 / T[o][o] - 12)) : 0, Q[o]])
      .filter(([f]) => f)
      .map(([f, q]) => {
        const v = floats(n),
          bumps = floats((X + 1) * (TALL + 3));
        V.forEach((w, j) => add(v, w, q[j], 0, n));
        back.forEach((at, i) => (bumps[at + Math.floor(at / X)] = v[i]));
        for (let r = X; r < bumps.length; r += X + 1) bumps[r] = turn * bumps[r - 2];
        return [f, bumps];
      });
  }
  *power(bumps, hx, X) {
    const { W } = this,
      P = new Float32Array(W * (ROWS + 2)),
      under = (x, n) => {
        const i = clamp(Math.floor(x), 0, n - 1);
        return [i, bump(x - i)[0]];
      },
      across = range(W, (i) => under(Math.min(i - 0.5, this.a * ROWS - i + 0.5) / ROWS / hx, X - 3));
    let sum = 0,
      n = 0;
    for (let j = 0; j < ROWS + 2; j++) {
      const y = (j - 0.5) / ROWS,
        [r, q] = under(y * TALL, TALL),
        row = floats(X, (i) => q.reduce((s, v, k) => s + v * bumps[(r + k) * X + i], 0));
      for (let i = 0; i < W; i++) {
        const [c, p] = across[i],
          v = (P[j * W + i] = (p[0] * row[c] + p[1] * row[c + 1] + p[2] * row[c + 2] + p[3] * row[c + 3]) ** 2);
        if (this.free((i - 0.5) / ROWS, y)) ((sum += v), n++);
      }
      if (j % 15 === 14) yield;
    }
    return P.map((v) => (v * n) / sum);
  }
}

// ---- the sand
const MANY = 6400,
  PULL = 9.5, // weaker than the real thing, or nobody would see a grain jump
  LAYER = 0.0045;
class Sand {
  constructor(sheet) {
    for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'air']) this[k] = new Float32Array(MANY);
    this.n = this.awake = 0;
    this.move(sheet);
  }
  // onto another sheet. New grains fall anywhere, or with power straight onto its figure
  move(to, power) {
    const { sheet, n, x, y } = this,
      { W } = to;
    this.count = new Uint8Array(W * (ROWS + 2));
    this.metal = this.count.map((_, c) => to.free(((c % W) - 0.5) / ROWS, (Math.floor(c / W) - 0.5) / ROWS));
    this.sheet = to;
    this.n = Math.min(MANY, Math.round(to.area * ROWS * ROWS * 0.4));
    for (let i = 0; i < this.n; i++) {
      if (i < n && !power) [x[i], y[i]] = sheet.same(to, x[i], y[i]);
      else x[i] = -1;
      let c = to.cell(x[i], y[i]);
      for (let k = 0; !this.metal[c] || (power && k < 90 && chance() > Math.exp(-14 * power[c])); k++) c = to.cell((x[i] = chance() * to.a), (y[i] = chance()));
      this.rest(i, c);
    }
  }
  // put down; it rolls off a heap
  rest(i, c) {
    const { sheet, metal, count } = this;
    for (let k = 0; k < 12 && count[c]; k++) {
      const [u, v] = [chance(), chance()].map((q) => Math.floor(q * 3) - 1),
        b = c + v * sheet.W + u;
      if (!metal[b] || count[b] >= count[c]) continue;
      c = b;
      this.x[i] += u / ROWS;
      this.y[i] += v / ROWS;
    }
    this.z[i] = count[c]++ * LAYER;
    this.air[i] = 0;
  }
  // hard: how hard it is bowed. first: a note begins, and everything goes up at once
  step(dt, power, hard, first) {
    const { n, x, y, z, vx, vy, vz, air, count, metal, sheet } = this,
      { W } = sheet;
    this.awake = this.landed = 0;
    for (let i = 0; i < n; i++) {
      let c = sheet.cell(x[i], y[i]);
      if (!air[i]) {
        const e = power ? power[c] * hard * hard : 0;
        // some are heavier than others, so the banks of a line are loose
        if (first ? chance() < 0.3 + e : e > 0.005 + (i & 15) * 0.0016 + (i & 31 ? 0 : 0.06) && chance() < dt * (14 + 26 * Math.min(1, e))) {
          const a = Math.min(first ? 2 : 3, Math.sqrt(e)),
            up = first ? (0.3 + 0.4 * a) * (0.5 + 0.75 * chance() + 1.4 * chance() ** 4) : a * (0.35 + 0.6 * chance()),
            t = Math.max(0.07, (2 * up) / PULL),
            gx = power[c + 1] - power[c - 1],
            gy = power[c + W] - power[c - W],
            g = Math.sqrt(gx * gx + gy * gy) + 1e-6,
            // downhill lies a line that keeps still, about this far away
            to = Math.min(first ? 0.11 : 0.06, (4 * power[c]) / ROWS / g),
            go = (-to * (0.4 + 0.45 * chance())) / g / t,
            r = ((0.1 + 0.55 * chance()) * Math.min(0.03, to * 0.6 + 0.004 * a) + (first ? 0.1 * chance() : 0)) / t,
            w = chance() * 6.2832;
          vx[i] = gx * go + Math.cos(w) * r;
          vy[i] = gy * go + Math.sin(w) * r;
          vz[i] = up;
          air[i] = 1;
          if (count[c]) count[c]--;
        } else continue;
      }
      this.awake++;
      vz[i] -= PULL * dt;
      z[i] += vz[i] * dt;
      const to = sheet.cell(x[i] + vx[i] * dt, y[i] + vy[i] * dt);
      if (metal[to]) ((c = to), (x[i] += vx[i] * dt), (y[i] += vy[i] * dt));
      else ((vx[i] *= -0.4), (vy[i] *= -0.4));
      if (z[i] > count[c] * LAYER || vz[i] > 0) continue;
      this.landed -= vz[i];
      if (vz[i] > -0.34) this.rest(i, c);
      else {
        z[i] = count[c] * LAYER;
        vz[i] *= -0.18 - 0.2 * chance();
        vx[i] *= 0.45;
        vy[i] *= 0.45;
      }
    }
  }
}

// ---- how it looks
const rgb = (c) => c.reduce((s, x, i) => s | (Math.min(255, x) << (8 * i)), 0xff000000),
  // from dark to light
  ramp = (list) => {
    const c = list.split(' ').map((s) => s.match(/../g).map((x) => parseInt(x, 16)));
    return Uint32Array.from({ length: 256 }, (_, v) => {
      const f = (v / 256) * (c.length - 1),
        k = Math.floor(f);
      return rgb(c[k].map((x, i) => lerp(x, c[k + 1][i], f - k)));
    });
  },
  BRASS = ramp('46280c 744a17 9c6b24 ca9a40 f0ce78 fff8dc'),
  COPPER = ramp('461e0e 9c562b de925c ffe2be'),
  // what turned brass throws back all round its middle: how much light, and where it is warm
  lamps = (base, ...l) => Float32Array.from({ length: 2048 }, (_, i) => l.reduce((s, [at, wide, v]) => s + v * Math.exp((Math.cos((i / 1024) * Math.PI - at) - 1) * wide), base)),
  SHINE = lamps(0.3, [-2.45, 7, 0.52], [-1.95, 70, 0.16], [0.7, 9, 0.44], [1.57, 40, 0.26], [-0.75, 26, 0.24], [2.7, 60, 0.2]),
  WARM = lamps(0, [1.57, 16, 0.75], [-0.35, 14, 0.4], [2.75, 30, 0.5], [-1.6, 40, 0.35]),
  // every ring is a row of long scratches
  scratch = (r, a, more) => {
    const n = r | 0,
      many = 3 + ((n * 7 + more) % 11),
      u = a * many + SALT[(n + more) & 4095],
      k = u | 0,
      f = u - k,
      at = n * 13 + more;
    return SALT[(at + (k % many)) & 4095] * (1 - f) + SALT[(at + ((k + 1) % many)) & 4095] * f - 0.5;
  };
function* turned(size) {
  const can = Object.assign(document.createElement('canvas'), { width: size, height: size }),
    c = can.getContext('2d', { alpha: false }),
    im = c.createImageData(size, size),
    dots = new Uint32Array(im.data.buffer);
  for (let k = 0; k < dots.length; k++) {
    const x = (k % size) + 0.5 - size / 2,
      y = Math.floor(k / size) + 0.5 - size / 2,
      a = Math.atan2(y, x) / 2 / Math.PI + 1,
      r = (Math.sqrt(x * x + y * y) / size) * 640,
      fine = scratch(r, a, 0),
      broad = scratch(r * 0.13, a, 1700),
      at = ((a + (fine + broad) * 0.05) * 2048) & 2047;
    dots[k] = (fine + 0.5 < WARM[at] ? COPPER : BRASS)[(clamp(SHINE[at] + fine * 0.17 + broad * 0.1, 0, 0.999) * 256) | 0];
    if (k % 6000 === 0) yield;
  }
  c.putImageData(im, 0, 0);
  return can;
}
// the bow: 2 long, its hair on the x axis, the stick above it
const BOW = [
    ['#8d2f12', 'M-1-.088Q-.5-.05 0-.046T.93-.082L.985-.09Q1.02-.05 1.02 0H.955Q.965-.05 .93-.058Q.4-.02 0-.022T-1-.064Z'],
    ['#df7a3a', 'M-1-.084Q-.5-.046 0-.042T.95-.082L.94-.074Q.4-.034 0-.036T-1-.077Z'],
    ['#dcd6da', 'M-.8-.076L-.62-.062V-.04L-.8-.053ZM-1.03-.09H-1V-.062H-1.03Z'],
    ['#fff4dc', 'M-.85-.011L.96-.009V0H-.85ZM.95-.012H1.022V.004H.95Z'],
    ['#1c1118', 'M-.965-.07L-.845-.06Q-.87-.03-.85-.014V.006H-.95Z'],
    ['#e9e2e6', 'M-.875-.016H-.84V.008H-.875ZM-.925-.031a.013 .013 0 1 0 .026 0a.013 .013 0 1 0-.026 0Z'],
  ].map(([colour, d]) => [colour, new Path2D(d)]),
  WHOLE = new Path2D(),
  PARK = 4.5, // it stands against the right side
  NAMES = 'C C# D D# E F F# G G# A A# B'.split(' '),
  called = (f, n = Math.round(12 * Math.log2(f / 440)) + 57) => `${Math.round(f)} Hz, about ${NAMES[n % 12]}${Math.floor(n / 12)}`;
for (const [, path] of BOW) WHOLE.addPath(path);

export default class Brass {
  static sounds = (kit) => {
    let voice;
    return {
      // hair that sticks and slips gives overtones. The metal rings on by itself when nobody calls again
      sing(f, v) {
        const { ac, out } = kit,
          t = ac.currentTime;
        if (voice?.f !== f || t > voice.end) {
          const g = ac.createGain(),
            wave = ac.createPeriodicWave(new Float32Array(9), Float32Array.of(0, 1, 0.42, 0.3, 0.12, 0.1, 0.04, 0.05, 0.02));
          g.gain.value = 0;
          g.connect(out);
          voice = { f, g };
          voice.from = [-1.5, 1.2].map((detune) => {
            const o = new OscillatorNode(ac, { frequency: f, detune, periodicWave: wave });
            o.frequency.setValueAtTime(f * 0.985, t);
            o.frequency.setTargetAtTime(f, t, 0.03);
            o.connect(g);
            o.start();
            return o;
          });
        }
        voice.g.gain.cancelScheduledValues(t);
        voice.g.gain.setTargetAtTime(0.025 * v, t, 0.05);
        voice.g.gain.setTargetAtTime(0, t + 0.12, 0.5);
        voice.end = t + 3;
        for (const o of voice.from) o.stop(t + 3.1);
        if (kit.every('hair', 60)) kit.puff({ f: f * 3, q: 1.5, a: 0.03, d: 0.07, v: 0.06 * v });
      },
      // many small grains on a big plate
      patter(k) {
        if (kit.every('patter', 38)) kit.puff({ f: 3600 + 3200 * Math.random(), q: 0.8, d: 0.03, v: 0.16 * k });
      },
    };
  };
  hint = 'Bow an edge';
  constructor(io) {
    this.io = io;
    this.turn = this.level = this.pull = this.age = this.time = 0;
    // the bow: where it touches, which way the edge looks there, how far off it is
    this.bow = Object.fromEntries(['x', 'y', 'a', 'off'].map((k) => [k, new Spring(0, 520, 42)]));
  }

  // ---- the hand. goal: where it wants the bow
  aim(s, off) {
    const [x, y, nx, ny] = this.now.at(s),
      { bow } = this;
    Object.assign(this, { s, off });
    bow.x.to = x;
    bow.y.to = y;
    bow.a.to = near(Math.atan2(nx, -ny), bow.a.x);
    // it is lifted over to another edge
    bow.off.to = Math.hypot(x - bow.x.x, y - bow.y.x) + Math.abs(bow.a.to - bow.a.x) * 0.2 > 0.16 ? 0.07 : off;
  }
  spot(x, y, b) {
    return this.now.nearest(x / b.h, y / b.h);
  }
  grip(b) {
    return [b.w * 0.5, b.h * 0.5, Math.min(b.w, b.h) * 0.62];
  }
  brush(x, y, vx, vy, b) {
    if (!this.goal && !calm()) this.aim(this.spot(x, y, b)[0], 0.05);
  }
  leave() {
    if (!this.goal) this.aim(PARK, 0.012);
  }
  down(x, y, b) {
    const [s, far] = this.spot(x, y, b);
    if (far > 0.17 && !this.now.has(x / b.h, y / b.h)) return false;
    this.goal = s;
    this.left = 1e9;
    return (this.used = true);
  }
  move(x, y, b) {
    if (this.goal) [this.goal] = this.spot(x, y, b);
  }
  up() {
    this.goal = 0;
    this.wait = 0.5;
    this.aim(this.s, 0.05);
  }
  // one stroke; the space bar goes round the letter
  tap(x, y, b) {
    if (x === b.w / 2 && y === b.h / 2) this.goal = this.next();
    else this.down(x, y, b);
    this.left = 1.1;
  }
  // by itself only on the outer sides, or the bow would lie across the letter
  demo() {
    if (this.busy() || calm()) return;
    this.goal = this.next([0, 3, 4, 11]);
    this.left = 1.7;
  }
  next(sides) {
    const l = this.spots?.filter((s) => !sides || sides.includes(s | 0));
    return l ? l[(this.turn++ * 13 + 3) % l.length] : PARK;
  }
  busy() {
    return this.goal || this.level || this.sand.awake;
  }

  // ---- time
  step(dt) {
    const { bow, sand, goal, spots } = this;
    let first = false;
    if (this.wait && (this.wait -= dt) <= 0) this.wait = this.leave();
    this.aim(goal || this.s, goal ? 0 : this.off);
    const go = Object.values(bow).filter((s) => s.step(dt))[0];
    this.age += dt;
    if (goal && spots && bow.off.x < 0.012 && Math.hypot(bow.x.x - bow.x.to, bow.y.x - bow.y.to) < 0.06) {
      // there and back, weaker where it turns
      this.time += dt * 2.5;
      this.pull = 0.36 * Math.sin(this.time);
      this.level += (0.8 + 0.35 * Math.abs(Math.cos(this.time)) - this.level) * (1 - Math.exp(-dt / 0.07));
      const song = this.songs[spots.reduce((b, s, i) => (Math.abs(s - goal) < Math.abs(spots[b] - goal) ? i : b), 0)];
      if ((song !== this.song || this.level < 0.3) && this.age > 0.4) {
        this.song = song;
        this.age = 0;
        first = true;
        this.io.read(called(song.f));
      }
      if (this.song) this.io.sound('sing', this.song.f, Math.min(1, this.level));
      if ((this.left -= dt) <= 0) this.up();
    } else {
      this.pull *= Math.exp(-dt * 9);
      if ((this.level *= Math.exp(-dt / 0.3)) < 0.03) this.level = 0;
    }
    if (this.level || sand.awake) {
      sand.step(dt, this.song?.power, this.level, first);
      this.dirty = true;
      if (sand.landed > 6) this.io.sound('patter', Math.min(1, sand.landed / 90));
    }
    return !!(go || this.wait || this.busy());
  }

  // ---- the letter and its size
  size(b, scale) {
    this.scale = scale;
    if (b.w === this.w && b.h === this.h) return;
    const first = !this.w;
    Object.assign(this, { w: b.w, h: b.h, now: new Sheet(b.w / b.h), sliding: true });
    if (first) {
      this.sand = new Sand(this.now);
      for (const work = turned(110); !(this.disc = work.next().value););
      this.leave();
      for (const s of Object.values(this.bow)) s.set(s.to);
    }
    clearTimeout(this.soon);
    const work = this.settle(),
      go = () => {
        for (const t = performance.now(); performance.now() - t < 4;) if (work.next().done) return;
        this.soon = setTimeout(go, this.spots && this.busy() ? 300 : 6);
      };
    this.soon = setTimeout(go, this.spots ? 180 : 420); // at the start after the other letters, which also wait for a size that lasts
  }
  // It has kept its size for a moment: sharp metal, and the notes of a sheet of just this shape
  *settle() {
    const { sand, now } = this,
      size = Math.min(1200, Math.ceil(this.h * this.scale * 1.4));
    if (size !== this.disc.width) this.disc = yield* turned(size);
    this.key = this.sliding = 0;
    this.io.wake();
    if (this.spots && Math.abs(now.a - sand.sheet.a) < 0.004) return;
    const ways = yield* now.ways(),
      { M } = now,
      // spots along the edge, each with a note of its own that moves the metal well there
      spots = range(12, (k) => {
        const n = Math.max(1, Math.round(now.at(k)[4] / 0.3));
        return range(n, (i) => k + (i + 0.5) / n);
      }).flat(),
      free = new Set(ways),
      songs = [];
    spots.forEach((_, k) => {
      const i = (k * 7) % spots.length,
        c = now.cell(...now.at(spots[i])),
        best = (free.size ? [...free] : ways).reduce((p, q) => (q.power[c] > p.power[c] ? q : p));
      free.delete(best);
      songs[i] = best;
    });
    yield;
    sand.move(now, calm() && !this.used && songs[0].power);
    Object.assign(this, { spots, songs, song: null, dirty: true });
    this.io.wake();
  }

  // ---- the picture
  draw(ctx, b) {
    const t = ctx.getTransform(),
      { w, h } = b;
    this.size(b, t.a);
    this.print(ctx, b, t);
    const { x, y, a, off } = this.bow,
      L = Math.min(h * 0.5, w * 0.8),
      put = (list, d) => {
        ctx.save();
        ctx.translate(x.x * h + d, y.x * h + d * 0.6);
        ctx.rotate(a.x);
        ctx.scale(L, L);
        ctx.translate(this.pull, (-off.x * h) / L);
        for (const [colour, path] of list) ((ctx.fillStyle = colour), ctx.fill(path));
        ctx.restore();
      };
    put([['rgb(30 6 22 / .42)', WHOLE]], (0.02 + off.x * 0.6) * h);
    put(BOW, 0);
  }
  // Metal, shadow and ground are drawn once for every size; the grains are set into a copy of that, dot by dot.
  // While the panel slides, a picture of nearly this size is stretched a little instead
  print(ctx, b, t) {
    const { w, h } = b,
      z = t.a * (this.sliding ? 0.6 : 1),
      [left, up, right, low] = [0.05, 0.1, 0.12, 0.09].map((v) => Math.ceil(v * h * z)),
      [ex, ey] = [t.e, t.f].map((v) => (this.sliding ? 0 : v % 1)),
      key = [w, h, z, ex, ey].join();
    const near = this.sliding && this.key && Math.max(Math.abs(w / this.wide - 1), Math.abs(h / this.high - 1)) < 0.06;
    if (!near && key !== this.key) {
      const W = Math.ceil(w * z + 1) + left + right,
        H = Math.ceil(h * z + 1) + up + low,
        can = (this.can ||= document.createElement('canvas')),
        c = can.getContext('2d', { alpha: false, willReadFrequently: true });
      can.width = W;
      can.height = H;
      c.fillStyle = b.ground;
      c.fillRect(0, 0, W, H);
      c.setTransform(z, 0, 0, z, left + ex, up + ey);
      this.metal(c, b);
      const im = c.createImageData(W, H);
      Object.assign(this, { key, c, W, H, z, im, wide: w, high: h, shown: this.now, ox: left + ex, oy: up + ey, dirty: true });
      this.bare = new Uint32Array(c.getImageData(0, 0, W, H).data.buffer);
      this.dots = new Uint32Array(im.data.buffer);
      this.grain((z * h) / ROWS);
    }
    if (this.dirty) this.sprinkle();
    const sx = ((t.a / this.z) * w) / this.wide,
      sy = ((t.a / this.z) * h) / this.high;
    ctx.setTransform(sx, 0, 0, sy, t.e - this.ox * sx, t.f - this.oy * sy);
    ctx.drawImage(this.can, 0, 0);
    ctx.setTransform(t);
  }
  metal(c, { w, h, shade }) {
    const M = this.now.M.map(([x, y]) => [x * h, y * h]),
      s = fall(w, h),
      e = 0.003 * h,
      [bx, by, br] = this.now.bolt.map((v) => v * h),
      path = (dx, dy) => {
        c.moveTo(dx, dy + h / 2);
        M.forEach(([x, y], k) => {
          const [u, v] = M[(k + 1) % 12];
          c.arcTo(x + dx, y + dy, (x + u) / 2 + dx, (y + v) / 2 + dy, 0.02 * Math.min(w, h));
        });
        c.closePath();
      },
      fill = (colour, dx, dy, without) => {
        c.beginPath();
        if (without) c.rect(-h, -h, 4 * h, 4 * h);
        path(dx, dy);
        c.fillStyle = colour;
        c.fill('evenodd');
      },
      dot = (colour, r, d = 0) => {
        c.fillStyle = colour;
        c.beginPath();
        c.arc(bx + d, by + d, r * br, 0, 7);
        c.fill();
      };
    fill(shade, s, s * 0.6);
    fill('#6d4313', e, e * 2.5); // one sees how thick it is
    c.save();
    c.beginPath();
    path(0, 0);
    c.clip();
    c.drawImage(this.disc, bx - 0.7 * h, by - 0.7 * h, 1.4 * h, 1.4 * h);
    fill('rgb(74 42 10 / .55)', -e, -e, true);
    fill('rgb(255 246 208 / .8)', e, e, true);
    dot('rgb(60 30 8 / .5)', 1.5, e * 2);
    c.restore();
    for (const q of ['#5b3a14 1.45', '#e9c878 1.36', '#a87a34 1.22', '#3b2410 .92', '#cfc6cc .82', '#f7f2f2 .6']) dot(...q.split(' '));
    c.fillStyle = '#4a3f49';
    c.translate(bx, by);
    c.rotate(-0.7);
    c.fillRect(-br * 0.64, -br * 0.13, br * 1.28, br * 0.26);
  }
  // One grain in four tones and at sixteen places between the dots, with a bit of shadow; and a shadow for the ones in the air
  grain(size) {
    const r = Math.max(0.62, size * 0.56),
      K = (this.K = Math.ceil(r * 2 + 3)),
      m = (this.mid = K / 2 - 0.5 - r * 0.12);
    this.ink = new Uint32Array(K * K * 65).fill(0xff14062a);
    this.thick = this.ink.map((_, p) => {
      const q = Math.floor(p / K / K),
        x = (p % K) - m - (q & 3) / 4,
        y = (Math.floor(p / K) % K) - m - ((q >> 2) & 3) / 4,
        d = Math.hypot(x, y);
      if (q > 63) return 58 * clamp((r + 0.6 - d) / 1.2);
      const on = clamp(r + 0.5 - d),
        under = 0.6 * clamp((r + 0.9 - Math.hypot(x - r * 0.42, y - r * 0.5)) / 1.4) * (1 - on),
        v = clamp(0.86 - (0.24 * (x + y * 1.15)) / r - 0.1 * (d / r) ** 4) * [1.12, 1.06, 0.99, 0.9][q >> 4];
      this.ink[p] = rgb([255, 249, 238].map((t, i) => (on * v * t + under * [58, 30, 10][i]) / (on + under || 1)));
      return Math.round((on + under) * 128);
    });
  }
  sprinkle() {
    this.dirty = false;
    const { sand, dots, bare, W, H, K, ink, thick, mid, ox, oy, shown, high, z: scale } = this,
      { x, y, z, air, sheet } = sand,
      s = scale * high,
      n = Math.round(sand.n * Math.min(1, shown.area / sheet.area)),
      same = Math.abs(shown.a - sheet.a) < 0.004,
      set = (px, py, which) => {
        const i = Math.floor(px),
          j = Math.floor(py);
        if (i < 0 || j < 0 || i + K > W || j + K > H) return;
        for (let q = which * K * K, end = q + K * K, p = j * W + i; q < end; p += W - K)
          for (const e = q + K; q < e; q++, p++) {
            const a = thick[q],
              c = ink[q],
              d = dots[p];
            if (a > 126) dots[p] = c;
            else if (a) dots[p] = 0xff000000 | ((((d & 0xff00ff) * (128 - a) + (c & 0xff00ff) * a) >>> 7) & 0xff00ff) | ((((d & 0xff00) * (128 - a) + (c & 0xff00) * a) >>> 7) & 0xff00);
          }
      },
      at = range(n, (i) => {
        const [u, v] = same ? [x[i], y[i]] : sheet.same(shown, x[i], y[i]);
        return [u * s + ox, v * s + oy, z[i] * s];
      });
    dots.set(bare);
    at.forEach(([u, v, z], i) => air[i] && set(u + z * 0.8 - mid, v + z * 0.5 - mid, 64));
    at.forEach(([u, v, z], i) => {
      const px = u - mid,
        py = v - mid - z * 0.75;
      set(px, py, (((i * 5) & 3) << 4) | (((py - Math.floor(py)) * 4) << 2) | ((px - Math.floor(px)) * 4));
    });
    this.c.putImageData(this.im, 0, 0);
  }
}
