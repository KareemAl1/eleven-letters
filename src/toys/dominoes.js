// L. Fib: one row of dominoes, down the stem, round the corner and along the bar. Standing they say L. Lying down they say what they are doing.
import { shapes, weight, fall } from '../letters.js';
import { clamp, mix, smooth } from '../spring.js';

const STEM = 17,
  TURN = 3,
  BAR = 12,
  N = STEM + TURN + BAR,
  CREAM = '#fdf9f2',
  INK = '#17111a',
  LEAN = 0.5, // how far a height goes up and to the left on the picture
  THIN = 0.15, // thickness, and everything below, in heights of a domino
  PULL = 62, // gravity
  EDGE = Math.atan(THIN), // past this it falls by itself
  FLAT = Math.PI / 2,
  GAP = Array.from({ length: N }, (_, i) => (i < STEM - 1 || i >= STEM + TURN ? 0.36 : 0.55));
// how far number i can lean before it touches the next, which leans by a
const most = (i, a) => Math.min(FLAT, a + Math.asin(clamp(GAP[i] * Math.cos(a) - THIN, -1, 1))),
  // how each one ends up on the next
  REST = GAP.map(() => FLAT);
for (let i = N - 2; i >= 0; i--) REST[i] = most(i, REST[i + 1]);

// the rest of the alphabet the wall is made of
const bow = (cx, cy, rx, ry, a, b) =>
    Array.from({ length: 25 }, (_, i) => {
      const t = a + ((b - a) * i) / 24;
      return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)];
    }),
  R = Math.PI / 2,
  more = {
    ...shapes,
    I(w, h) {
      const s = weight(w, h).stem * 1.1,
        x = (w - s) / 2;
      return [
        [
          [x, 0],
          [x + s, 0],
          [x + s, h],
          [x, h],
        ],
      ];
    },
    Y(w, h) {
      const s = weight(w, h).stem * 1.1,
        x = (w - s) / 2,
        y = h * 0.58;
      return [
        [
          [0, 0],
          [s, 0],
          [w / 2, h * 0.36],
          [w - s, 0],
          [w, 0],
          [x + s, y],
          [x + s, h],
          [x, h],
          [x, y],
        ],
      ];
    },
    O(w, h) {
      const { stem, bar } = weight(w, h);
      return [bow(w / 2, h / 2, w / 2, h / 2, 0, 4 * R), bow(w / 2, h / 2, w / 2 - stem, h / 2 - bar, 0, 4 * R)];
    },
    D(w, h) {
      const { stem, bar } = weight(w, h),
        r = Math.min(w * 0.6, h / 2);
      return [
        [[0, 0], ...bow(w - r, h / 2, r, h / 2, -R, R), [0, h]],
        [[stem, bar], ...bow(w - r, h / 2, r - stem, h / 2 - bar, -R, R), [stem, h - bar]],
      ];
    },
    G(w, h) {
      const { stem, bar } = weight(w, h),
        y = h * 0.47,
        a = -0.62;
      return [[...bow(w / 2, h / 2, w / 2, h / 2, a, -4 * R + 0.35), [w, y], [w * 0.5, y], [w * 0.5, y + bar * 0.9], [w - stem, y + bar * 0.9], ...bow(w / 2, h / 2, w / 2 - stem, h / 2 - bar, -4 * R + 0.75, a - 0.1)]];
    },
  };

export default class Dominoes {
  static sounds = ({ puff, tone }) => ({
    // k: where along the row, v: how hard
    knock(k, v) {
      puff({ f: 2100 - 500 * k + Math.random() * 300, to: 1100, d: 0.022, v: 0.02 + 0.045 * v, q: 2.4 });
      tone({ f: 620 - 190 * k, to: 480 - 150 * k, d: 0.045, v: 0.007 + 0.013 * v, type: 'triangle' });
    },
    stand(k) {
      puff({ f: 1500 + 700 * (1 - k), d: 0.012, v: 0.035, q: 3.5 });
      tone({ f: 420 + 260 * (1 - k), d: 0.03, v: 0.01, type: 'triangle' });
    },
  });
  hint = 'Push the first one';
  constructor(io) {
    this.io = io;
    this.a = new Float32Array(N); // how far each one leans
    this.v = new Float32Array(N);
    this.pace = 1;
    this.next = -1; // pushed while they get up
  }
  // where everything stands in a box of this size
  form(w, h) {
    if (this.f?.w === w && this.f.h === h) return this.f;
    const { stem: W, bar: B } = weight(w, h),
      H = Math.min(((w + h - W) / N) * 2.5, w * 0.34, h * 0.34),
      up = H * LEAN,
      ix = up + W,
      iz = h - B - H * 0.2, // the corner needs a little room to lie down
      mid = Math.atan2(B, W),
      p2 = (w - H * 0.45 - ix) / (BAR - 1),
      T = Math.min(H * THIN, p2 * 0.55),
      p1 = (iz - up - T) / (STEM - 1),
      list = [];
    for (let i = 0; i < N; i++) {
      const j = i - STEM + 1,
        // the one in the middle of the turn points into the corner
        k = clamp(j / (TURN + 1)) * 2,
        u = k < 1 ? k * mid : mid + (k - 1) * (FLAT - mid),
        ax = -Math.cos(u),
        az = Math.sin(u),
        turn = j > 0 && j <= TURN,
        r = turn ? (T * 1.15 * (TURN + 1)) / FLAT : 0,
        len = Math.min(W / Math.max(1e-6, -ax), B / Math.max(1e-6, az));
      list.push({
        x: ix + r * ax + Math.max(0, j - TURN - 1) * p2,
        z: iz + r * az + Math.min(0, j) * p1,
        ax,
        az,
        dx: az,
        dz: -ax,
        len: len * (turn ? (j === 2 ? 0.85 : 0.93) : 1) - r,
      });
    }
    this.f = { w, h, W, B, H, T, up, ix, iz, list };
    return this.f;
  }
  // what is on the backs, laid out as it is seen once they are down
  words() {
    const { f } = this,
      { W, B, H, T, ix, iz, list } = f,
      s = T * 0.9,
      g = T * 1.15,
      put = (word, x, y, w, h, down) => {
        const n = word.length,
          cw = down ? w : (w - g * (n - 1)) / n,
          ch = down ? (h - g * (n - 1)) / n : h;
        return [...word].map((c, i) => {
          const p = new Path2D(),
            X = x + (down ? 0 : i * (cw + g)),
            Y = y + (down ? i * (ch + g) : 0);
          for (const o of more[c](cw, ch)) {
            o.forEach(([a, b], k) => p[k ? 'lineTo' : 'moveTo'](X + a, Y + b));
            p.closePath();
          }
          return { p, from: (down ? Y : X) - T, to: (down ? Y + ch : X + cw) + T };
        });
      },
      high = LEAN * H * 0.45,
      top = list[0].z - T,
      left = ix + H * 0.42;
    f.words = [put('LYING', ix - W - high * 0.7 + s, top + s, W - 2 * s, iz + H * 0.35 - top - 2 * s, true), put('DOWN', left, iz - high * 0.7 + s, list[N - 1].x + H - left - 2 * s, B - 2 * s, false)];
  }
  corners(q, a) {
    const { H, T } = this.f,
      s = Math.sin(a),
      c = Math.cos(a);
    // along the width, front or back, bottom or top
    return (w, t, v) => {
      const go = v * H * s - t * T * c,
        y = LEAN * (v * H * c + t * T * s);
      return [q.x + w * q.len * q.ax + go * q.dx - y, q.z + w * q.len * q.az + go * q.dz - y];
    };
  }
  find(x, y, b) {
    const { list, H } = this.form(b.w, b.h);
    let best = [1e9, -1];
    list.forEach((q, i) => {
      const at = this.corners(q, this.a[i]),
        [x0, y0] = at(0, 0, 0.7),
        [x1, y1] = at(1, 0, 0.7),
        t = clamp(((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / q.len ** 2),
        d = Math.hypot(x0 + (x1 - x0) * t - x, y0 + (y1 - y0) * t - y);
      if (d < best[0]) best = [d, i];
    });
    return best[0] < H * (this.a[best[1]] > EDGE ? 1.3 : 0.6) ? best[1] : -1;
  }
  push(i, v = 5) {
    this.v[i] = Math.max(this.v[i], v);
    this.rise = this.lain = 0;
    this.next = -1;
    this.soon = false;
    this.busy = true;
  }
  brush(x, y, vx, vy, b) {
    const i = this.find(x, y, b);
    // a passing hand rocks them, and that is all it does
    if (i >= 0 && this.a[i] < 0.005) this.v[i] = Math.max(this.v[i], clamp(Math.hypot(vx, vy) / b.h) * 1.3);
  }
  down(x, y, b) {
    const i = this.find(x, y, b);
    if (i < 0) return false;
    this.show = false;
    this.held = 1e-6;
    this.from = i;
    // however fast somebody taps, up and down again takes its time: nothing here may flicker
    if (this.rise) this.next = i;
    else if (this.a[i] < EDGE) this.push(i);
    else if (!this.busy) this.soon = true;
    return true;
  }
  move(x, y, b) {
    const i = this.find(x, y, b);
    if (i < 0 || this.rise || this.a[i] > EDGE || i === this.from) return;
    this.from = i;
    this.push(i);
  }
  up() {
    this.held = 0;
  }
  demo() {
    if (this.busy || this.a.some((a) => a > EDGE)) return;
    this.show = true;
    this.push(0);
  }
  stand() {
    this.rise = 1e-6;
    this.top = Float32Array.from(this.a);
    this.busy = true;
  }
  say(name, ...a) {
    if (!this.show) this.io.sound(name, ...a);
  }
  grip(b) {
    const { list, W, up } = this.form(b.w, b.h);
    return [list[0].x - W / 2 - up / 2, list[0].z, W * 0.62];
  }
  step(dt) {
    // time held is time slowed, as on the floor itself
    if (this.held) this.held += dt;
    this.pace += ((this.held > 0.2 && this.busy && !this.rise ? 0.08 : 1) - this.pace) * (1 - Math.exp(-dt * 12));
    const n = Math.ceil((dt * this.pace) / 0.0015),
      h = (dt * this.pace) / n;
    for (let k = 0; k < n; k++) this.tick(h);
    const { a, v } = this,
      still = v.every((x) => Math.abs(x) < 0.02),
      lies = a.some((x) => x > EDGE);
    if (this.busy && still && !this.rise) {
      this.busy = false;
      if (lies && !this.show) this.io.read(a[0] > EDGE ? 'Lying down, it tells the truth' : 'Half the truth. Push the first one');
    }
    if (lies && !this.busy && (this.soon || !this.held)) {
      this.lain += dt;
      // half the truth does not hold for long
      if (a[0] < EDGE && this.lain > 1.3) this.push(0);
      else if (this.lain > (this.soon ? 0.7 : this.show ? 1.5 : 3)) this.stand();
    }
    return !still || lies || this.busy;
  }
  tick(h) {
    const { a, v } = this,
      c = 1 / (1 + THIN * THIN);
    if (this.rise) {
      // the last one gets up first and lifts the others
      this.rise += h;
      let up = 0;
      for (let i = 0; i < N; i++) {
        const t = clamp((this.rise - (N - 1 - i) * 0.028) / 0.26),
          was = a[i];
        a[i] = this.top[i] * (1 - t * t * (3 - 2 * t));
        v[i] = 0;
        if (t >= 1) up++;
        if (was > 0.02 && a[i] <= 0.02) this.say('stand', i / N);
      }
      for (let i = N - 2; i >= 0; i--) a[i] = Math.min(a[i], most(i, a[i + 1]));
      // and they stand for a moment before the next push counts
      if (up === N && this.rise > 1.5) {
        this.rise = 0;
        this.busy = this.show = false;
        if (this.next >= 0) this.push(this.next);
      }
      return;
    }
    for (let i = 0; i < N; i++) {
      if (a[i] <= 0 && v[i] <= 0) continue;
      v[i] += 1.5 * PULL * (Math.sin(a[i]) - THIN * Math.cos(a[i])) * c * h;
      a[i] += v[i] * h;
      if (a[i] < 0) ((a[i] = 0), (v[i] = v[i] < -0.25 ? -0.35 * v[i] : 0));
    }
    // each one pushes the next, and lies on it afterwards
    for (let i = 0; i < N - 1; i++) {
      const e = a[i] - most(i, a[i + 1]);
      if (e <= 0) continue;
      const k = (most(i, a[i + 1] + 0.01) - most(i, a[i + 1])) / 0.01,
        m = 1 + k * k,
        d = v[i] - k * v[i + 1];
      if (d > 0) {
        if (d > 1.2) this.say('knock', i / N, Math.min(1, d / 9));
        v[i] -= d / m;
        v[i + 1] += (k * d) / m;
      }
      a[i] -= e / m;
      a[i + 1] += (e * k) / m;
    }
    if (a[N - 1] > FLAT) {
      if (v[N - 1] > 1) this.say('knock', 1, 1);
      a[N - 1] = FLAT;
      v[N - 1] = 0;
    }
    for (let i = 0; i < N; i++) if (a[i] >= REST[i] - 0.002 && Math.abs(v[i]) < 0.4) v[i] = 0;
  }
  draw(ctx, b) {
    const f = this.form(b.w, b.h),
      { list, H } = f,
      s = fall(b.w, b.h) / H,
      trace = (...faces) => {
        ctx.beginPath();
        for (const o of faces) {
          o.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
          ctx.closePath();
        }
      },
      fill = (colour, ...faces) => {
        trace(...faces);
        ctx.fillStyle = colour;
        ctx.fill();
      },
      seen = ([a, b, c]) => (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) > 0,
      half = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    // one shadow for all of them
    fill(
      b.shade,
      ...list.map((q, i) => {
        const at = this.shadow(q, this.a[i], s);
        return hull([at(0, 0, 0), at(1, 0, 0), at(0, 1, 0), at(1, 1, 0), at(0, 0, 1), at(1, 0, 1), at(0, 1, 1), at(1, 1, 1)]);
      }),
    );
    // what stands is hidden by the next one, what lies is on top of it
    const order = [];
    let run = [];
    list.forEach((q, i) => {
      const at = (q.at = this.corners(q, this.a[i]));
      q.back = seen([at(1, 1, 0), at(0, 1, 0), at(0, 1, 1)]);
      if (!q.back) (order.push(...run.reverse()), (run = []));
      run.push(i);
    });
    order.push(...run.reverse());
    for (const i of order) {
      const q = list[i],
        [[A, B], [C, D]] = [0, 1].map((t) => [0, 1].map((w) => [q.at(w, t, 0), q.at(w, t, 1)])), // front and back, both ends of each, foot and top
        // an edge that has tipped over is out of the light
        dark = smooth(this.a[i] / 0.9),
        m = [half(A[1], C[1]), half(B[1], D[1])], // the light half of the top ends here, the ink one begins
        light = [],
        ink = [];
      for (const [p, r, k] of [
        [A, C, 0],
        [D, B, 1],
      ])
        if (!seen([p[0], r[0], r[1]])) {
          const o = half(p[0], r[0]);
          (k ? ink : light).push([p[0], o, m[k], p[1]]);
          (k ? light : ink).push([o, r[0], r[1], m[k]]);
        }
      const edge = mix(CREAM, b.shade, 0.3 + 0.7 * dark);
      if (q.back) {
        fill(INK, [D[0], C[0], ...m], ...ink);
        fill(edge, [A[1], B[1], m[1], m[0]], ...light);
        if (i >= STEM && i < STEM + TURN) continue;
        ctx.save();
        trace([D[0], C[0], ...m]);
        ctx.clip();
        this.paint(ctx, q, i);
        ctx.restore();
      } else {
        fill(mix(CREAM, b.shade, dark * 0.8), [A[0], B[0], m[1], m[0]]);
        if (light.length) fill(edge, ...light);
        fill(INK, [...m, D[1], C[1]], ...ink);
      }
    }
  }
  shadow(q, a, s) {
    const { H, T } = this.f,
      n = Math.sin(a),
      c = Math.cos(a);
    return (w, t, v) => {
      const go = v * H * n - t * T * c,
        y = v * H * c + t * T * n;
      return [q.x + w * q.len * q.ax + go * q.dx + y * s, q.z + w * q.len * q.az + go * q.dz + y * s * 0.6];
    };
  }
  // the words move with the back they are painted on
  paint(ctx, q, i) {
    const f = this.f,
      at = this.corners(q, REST[i]),
      [ox, oy] = at(0, 1, 0),
      [ux, uy] = at(0, 1, 1),
      [px, py] = q.at(0, 1, 0),
      [vx, vy] = q.at(0, 1, 1),
      ax = q.ax,
      ay = q.az,
      ex = ux - ox,
      ey = uy - oy,
      gx = vx - px,
      gy = vy - py,
      d = ax * ey - ay * ex;
    // across stays across, along follows the lean
    const m11 = (ax * ey - gx * ay) / d,
      m12 = (gx * ax - ax * ex) / d,
      m21 = (ay * ey - gy * ay) / d,
      m22 = (gy * ax - ay * ex) / d;
    ctx.transform(m11, m21, m12, m22, px - m11 * ox - m12 * oy, py - m21 * ox - m22 * oy);
    if (!f.words) this.words();
    ctx.fillStyle = ctx.strokeStyle = CREAM;
    ctx.lineWidth = f.T * 0.5;
    const down = i < STEM ? 1 : 0;
    for (const { p, from, to } of f.words[1 - down]) {
      if (to < Math.min(at(0, 1, 0)[down], at(1, 1, 0)[down]) || from > Math.max(at(0, 0, 1)[down], at(1, 0, 1)[down])) continue;
      ctx.fill(p, 'evenodd');
      ctx.stroke(p);
    }
  }
}
// the outline round a handful of points
function hull(p) {
  p.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (q) => {
    const o = [];
    for (const c of q) {
      while (o.length > 1 && (o.at(-1)[0] - o.at(-2)[0]) * (c[1] - o.at(-2)[1]) - (o.at(-1)[1] - o.at(-2)[1]) * (c[0] - o.at(-2)[0]) <= 0) o.pop();
      o.push(c);
    }
    return o.slice(0, -1);
  };
  return [...half(p), ...half([...p].reverse())];
}
