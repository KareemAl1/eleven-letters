// The film inside the wires, on a grid: how thick it is, how it flows and how it bulges.
//
// Flow. A soap film is a sheet of water a few hundred nanometres thick, and it flows like a flat fluid. A thin patch weighs less than the thick film around it,
// so it rises, and thick film sinks: that is all the gravity there is here. The flow is kept as spin (V); one sum over the grid turns spin into a flow that never
// piles up and never leaves the wire. Along the wire the film is drained and handed back a little thinner, and those thin patches climb and curl.
//
// Bulge. The film is also a drum skin. It is kept on a grid half as fine, since it is smooth anyway.
export const NEVER = 60; // tear time of film nobody has popped
let seed = 7;
export const chance = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let z = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z;
  return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
};

export class Field {
  // w, h: cells. label: which letter a cell belongs to (0 is outside). edge: distance to the nearest wire in cells, less than 0 outside
  constructor(w, h, label, edge) {
    this.w = w;
    this.h = h;
    this.label = label;
    const n = w * h;
    this.H = new Float32Array(n);
    this.H2 = new Float32Array(n);
    this.V = new Float32Array(n);
    this.V2 = new Float32Array(n);
    this.P = new Float32Array(n);
    this.U = new Float32Array(n);
    this.W = new Float32Array(n);
    this.rim = new Float32Array(n);
    const inside = [],
      wire = [],
      skirt = [];
    for (let y = 2; y < h - 2; y++)
      for (let x = 2; x < w - 2; x++) {
        const i = y * w + x;
        this.rim[i] = 520 * Math.exp(-Math.max(0, edge[i] + 0.35) * 1.15);
        if (label[i]) {
          inside.push(i);
          if (!label[i - 1] || !label[i + 1] || !label[i - w] || !label[i + w]) wire.push(i);
        } else if (edge[i] > -3.2) skirt.push(i);
      }
    // red and black cells, so the sum over the grid can be done in place
    this.red = Int32Array.from(inside.filter((i) => ((i % w) + ((i / w) | 0)) & 1));
    this.black = Int32Array.from(inside.filter((i) => !(((i % w) + ((i / w) | 0)) & 1)));
    this.cells = Int32Array.from(inside);
    this.wire = Int32Array.from(wire);
    // cells just outside take the mean of their inner neighbours, so that the picture has something to run on under the wire
    const done = new Uint8Array(n);
    for (const i of inside) done[i] = 1;
    this.skirt = [];
    let left = skirt;
    for (let pass = 0; pass < 4 && left.length; pass++) {
      const now = [],
        later = [];
      for (const i of left) {
        const near = [i - 1, i + 1, i - w, i + w, i - w - 1, i - w + 1, i + w - 1, i + w + 1].filter((k) => done[k]);
        near.length ? now.push([i, near]) : later.push(i);
      }
      for (const [i] of now) done[i] = 1;
      this.skirt.push(...now);
      left = later;
    }
    this.skirt = this.skirt.map(([i, near]) => Int32Array.from([i, ...near]));
    // the drum skin
    const bw = (this.bw = w >> 1),
      bh = (this.bh = h >> 1),
      m = bw * bh;
    this.B = new Float32Array(m);
    this.BV = new Float32Array(m);
    this.T = new Float32Array(m).fill(NEVER);
    this.blabel = new Uint8Array(m);
    const skin = [];
    for (let y = 1; y < bh - 1; y++)
      for (let x = 1; x < bw - 1; x++) {
        const i = y * bw + x,
          k = 2 * y * w + 2 * x,
          l = label[k] || label[k + 1] || label[k + w] || label[k + w + 1];
        this.blabel[i] = l;
        if (label[k] && label[k + 1] && label[k + w] && label[k + w + 1]) skin.push(i);
      }
    this.skin = Int32Array.from(skin);
    this.still = true;
    this.set = { gravity: 1.5, slow: 1.1, seep: 1, top: 40, bottom: 1000, bend: 1, hold: 7, thin: 0 };
    this.fresh();
  }
  at(x, y) {
    return Math.max(0, Math.min(this.h - 1, y | 0)) * this.w + Math.max(0, Math.min(this.w - 1, x | 0));
  }
  // thickness a film drains towards at height y (0 bottom, 1 top)
  aim(y) {
    const { top, bottom, bend } = this.set;
    return top + (bottom - top) * Math.pow(1 - y, bend);
  }
  // new film from the liquid: thick, streaky, nothing drained yet. letter 0 is all of them
  fresh(letter = 0, thick = 1) {
    const { w, h, H, V, P, label, cells, skin } = this,
      a = chance() * 9,
      b = chance() * 9,
      c = chance() * 9;
    for (const i of cells) {
      if (letter && label[i] !== letter) continue;
      const x = (i % w) / h,
        y = ((i / w) | 0) / h,
        s = Math.sin(x * 9 + a + 3 * Math.sin(y * 3 + b)) * 0.5 + Math.sin(x * 21 + b + 4 * Math.sin(y * 5 + c)) * 0.3 + Math.sin((x + y) * 37 + c) * 0.12;
      H[i] = Math.max(90, (this.aim(y) * 0.8 + 260 + 150 * s) * thick);
      V[i] = s * 2;
      P[i] = 0;
    }
    for (const i of skin)
      if (!letter || this.blabel[i] === letter) {
        this.B[i] = 0;
        this.BV[i] = 0;
      }
    this.ripped = true;
    this.T.forEach((t, i) => {
      if (!letter || this.blabel[i] === letter) this.T[i] = NEVER;
    });
    this.skirts();
  }
  // straight bands, as in a film that has been left alone for a long time
  calm(letter = 0) {
    const { w, h, cells } = this;
    for (const i of cells)
      if (!letter || this.label[i] === letter) {
        const y = ((i / w) | 0) / h,
          x = (i % w) / h;
        this.H[i] = this.aim(y + 0.012 * Math.sin(x * 7) + 0.006 * Math.sin(x * 17 + 2));
        this.V[i] = this.P[i] = this.U[i] = this.W[i] = 0;
      }
    this.skirts();
  }
  skirts() {
    const { H } = this;
    for (const q of this.skirt) {
      let s = 0;
      for (let k = 1; k < q.length; k++) s += H[q[k]];
      H[q[0]] = s / (q.length - 1);
    }
  }
  // a wet finger, or a breath: pushes the film along. x, y, r in cells, dx, dy in cells a second
  stir(x, y, dx, dy, r) {
    const { w, h, V, label } = this,
      q = 1 / (r * r),
      R = Math.ceil(r * 2.4);
    for (let j = Math.max(2, (y - R) | 0); j < Math.min(h - 2, y + R); j++)
      for (let i = Math.max(2, (x - R) | 0); i < Math.min(w - 2, x + R); i++) {
        const k = j * w + i;
        if (!label[k]) continue;
        const a = i - x,
          b = j - y,
          g = Math.exp(-(a * a + b * b) * q);
        V[k] += 2 * q * g * (b * dx - a * dy);
      }
    this.still = false;
  }
  // pushes the skin in or out. amount in cells a second
  press(x, y, amount, r) {
    const { bw, bh, BV, blabel } = this;
    x /= 2;
    y /= 2;
    r /= 2;
    const R = Math.ceil(r * 2.4),
      q = 1 / (r * r);
    for (let j = Math.max(1, (y - R) | 0); j < Math.min(bh - 1, y + R); j++)
      for (let i = Math.max(1, (x - R) | 0); i < Math.min(bw - 1, x + R); i++) {
        const k = j * bw + i;
        if (blabel[k]) BV[k] += amount * Math.exp(-((i - x) ** 2 + (j - y) ** 2) * q);
      }
    this.still = false;
  }
  // someone holds the skin at x, y: it is drawn towards depth there (all in cells)
  pull(x, y, depth, r, dt) {
    const { bw, bh, B, BV, blabel } = this;
    x /= 2;
    y /= 2;
    r /= 2;
    const R = Math.ceil(r * 2),
      q = 1 / (r * r),
      k = 1 - Math.exp(-26 * dt);
    for (let j = Math.max(1, (y - R) | 0); j < Math.min(bh - 1, y + R); j++)
      for (let i = Math.max(1, (x - R) | 0); i < Math.min(bw - 1, x + R); i++) {
        const o = j * bw + i;
        if (!blabel[o]) continue;
        const g = Math.exp(-((i - x) ** 2 + (j - y) ** 2) * q);
        B[o] += (depth * g - B[o]) * g * k;
        BV[o] *= 1 - g * k;
      }
    this.still = false;
  }
  step(dt) {
    this.flow(dt);
    this.drum(dt);
  }
  flow(dt) {
    const { w, h, H, H2, V, V2, P, U, W, cells, red, black, set } = this,
      lift = (set.gravity * dt * 0.5 * 60) / 1000,
      fade = Math.exp(-set.slow * dt);
    // thin film rises, thick film sinks: any difference from side to side starts a turn
    for (let k = 0; k < cells.length; k++) {
      const i = cells[k];
      V2[i] = (V[i] - lift * (H[i + 1] - H[i - 1])) * fade;
    }
    // spin to flow
    const over = 1.72;
    for (let s = 0; s < 7; s++)
      for (const set of [red, black])
        for (let k = 0; k < set.length; k++) {
          const i = set[k];
          P[i] += over * (0.25 * (P[i - 1] + P[i + 1] + P[i - w] + P[i + w] + V2[i]) - P[i]);
        }
    for (let k = 0; k < cells.length; k++) {
      const i = cells[k];
      U[i] = 0.5 * (P[i + w] - P[i - w]);
      W[i] = 0.5 * (P[i - 1] - P[i + 1]);
    }
    // carry thickness and spin along
    const t = dt;
    for (let k = 0; k < cells.length; k++) {
      const i = cells[k],
        cx = i % w,
        cy = (i / w) | 0;
      let x = cx - t * U[i],
        y = cy - t * W[i];
      x = x < 1.01 ? 1.01 : x > w - 2.01 ? w - 2.01 : x;
      y = y < 1.01 ? 1.01 : y > h - 2.01 ? h - 2.01 : y;
      const ix = x | 0,
        iy = y | 0,
        fx = x - ix,
        fy = y - iy,
        o = iy * w + ix;
      // spin: straight mixing of four cells
      const v = (V2[o] * (1 - fx) + V2[o + 1] * fx) * (1 - fy) + (V2[o + w] * (1 - fx) + V2[o + w + 1] * fx) * fy;
      V[i] = v;
      // thickness: a cubic through sixteen, kept between the nearest four, so fine streaks last
      const x0 = fx * (-0.5 + fx * (1 - 0.5 * fx)),
        x1 = 1 + fx * fx * (-2.5 + 1.5 * fx),
        x2 = fx * (0.5 + fx * (2 - 1.5 * fx)),
        x3 = fx * fx * (-0.5 + 0.5 * fx),
        y0 = fy * (-0.5 + fy * (1 - 0.5 * fy)),
        y1 = 1 + fy * fy * (-2.5 + 1.5 * fy),
        y2 = fy * (0.5 + fy * (2 - 1.5 * fy)),
        y3 = fy * fy * (-0.5 + 0.5 * fy),
        a = o - w,
        b = o + w,
        c = b + w,
        p = H[o],
        q = H[o + 1],
        r = H[b],
        s = H[b + 1];
      const m =
        y0 * (x0 * H[a - 1] + x1 * H[a] + x2 * H[a + 1] + x3 * H[a + 2]) +
        y1 * (x0 * H[o - 1] + x1 * p + x2 * q + x3 * H[o + 2]) +
        y2 * (x0 * H[b - 1] + x1 * r + x2 * s + x3 * H[b + 2]) +
        y3 * (x0 * H[c - 1] + x1 * H[c] + x2 * H[c + 1] + x3 * H[c + 2]);
      const lo = p < q ? (r < s ? (p < r ? p : r) : p < s ? p : s) : r < s ? (q < r ? q : r) : q < s ? q : s,
        hi = p > q ? (r > s ? (p > r ? p : r) : p > s ? p : s) : r > s ? (q > r ? q : r) : q > s ? q : s;
      H2[i] = m < lo ? lo : m > hi ? hi : m;
    }
    for (let k = 0; k < cells.length; k++) H[cells[k]] = H2[cells[k]];
    this.drain(dt);
    this.skirts();
  }
  // Slow changes of thickness: towards the resting profile, and thin patches handed out along the wire
  drain(dt) {
    const { w, h, H, cells, wire, set } = this,
      k = 1 - Math.exp(-dt / set.hold),
      n = (this.turn = ((this.turn || 0) + 1) % 4);
    if (set.hold < 1e3)
      // a quarter of the cells at a time
      for (let c = n; c < cells.length; c += 4) {
        const i = cells[c],
          t = this.aim(((i / w) | 0) / h);
        H[i] += (t - H[i]) * k * 4;
      }
    const patches = set.seep * wire.length * dt * 0.05;
    for (let p = patches + chance(); p >= 1; p--) {
      const i = wire[(chance() * wire.length) | 0],
        x = i % w,
        y = (i / w) | 0,
        up = y / h;
      if (up > 0.8 && chance() < 0.8) continue; // the top has nothing left to give
      const r = 1.2 + chance() * 2.2,
        s = 0.18 + chance() * 0.34,
        R = Math.ceil(r * 1.8);
      for (let b = -R; b <= R; b++)
        for (let a = -R; a <= R; a++) {
          const yy = y + b,
            xx = x + a;
          if (yy < 2 || yy >= h - 2 || xx < 2 || xx >= w - 2) continue;
          const o = yy * w + xx;
          if (this.label[o] === this.label[i]) H[o] *= 1 - s * Math.exp(-(a * a + b * b) / (r * r));
        }
    }
  }
  drum(dt) {
    const { B, BV, skin, bw } = this,
      n = 4,
      d = dt / n,
      c = (150 * d) ** 2 > 0.45 ? 0.45 / d : 150 * 150 * d,
      fade = Math.exp(-2.6 * d);
    if (this.still) return;
    let most = 0;
    for (let s = 0; s < n; s++) {
      for (let k = 0; k < skin.length; k++) {
        const i = skin[k];
        BV[i] = (BV[i] + c * (B[i - 1] + B[i + 1] + B[i - bw] + B[i + bw] - 4 * B[i])) * fade;
      }
      for (let k = 0; k < skin.length; k++) {
        const i = skin[k];
        B[i] += d * BV[i];
        if (s === 3) {
          const m = BV[i] < 0 ? -BV[i] : BV[i];
          if (m > most) most = m;
        }
      }
    }
    if (most < 0.02) {
      this.still = true;
      B.fill(0);
      BV.fill(0);
    }
  }
  // A hole opens at x, y (cells) and runs through the letter. It runs faster where the film is thinner: speed goes with one over the square root of the
  // thickness (Taylor and Culick). T gets the moment the hole reaches every cell; slow stretches it out so the eye can follow. Returns [letter, nm there, seconds it takes]
  tear(x, y, slow, after = 0) {
    const { bw, bh, T, blabel, H, w } = this;
    let at = (y >> 1) * bw + (x >> 1);
    if (!blabel[at]) {
      let d = 1e9;
      for (let j = -4; j <= 4; j++)
        for (let i = -4; i <= 4; i++) {
          const k = at + j * bw + i;
          if (blabel[k] && i * i + j * j < d) [at, d] = [k, i * i + j * j];
        }
    }
    const letter = blabel[at];
    if (!letter) return [0, 0, 0];
    this.ripped = true;
    const thick = (i) => H[2 * ((i / bw) | 0) * w + 2 * (i % bw)] || 400,
      cost = (i) => slow * Math.sqrt(Math.max(8, thick(i)) / 400),
      nm = thick(at),
      heap = [],
      key = [],
      put = (i, t) => {
        let c = heap.length;
        heap.push(i);
        key.push(t);
        while (c) {
          const p = (c - 1) >> 1;
          if (key[p] <= t) break;
          heap[c] = heap[p];
          key[c] = key[p];
          c = p;
        }
        heap[c] = i;
        key[c] = t;
      },
      take = () => {
        const i = heap[0],
          t = key[0],
          li = heap.pop(),
          lt = key.pop();
        if (heap.length) {
          let c = 0;
          for (;;) {
            let k = 2 * c + 1;
            if (k >= heap.length) break;
            if (k + 1 < heap.length && key[k + 1] < key[k]) k++;
            if (key[k] >= lt) break;
            heap[c] = heap[k];
            key[c] = key[k];
            c = k;
          }
          heap[c] = li;
          key[c] = lt;
        }
        return [i, t];
      },
      done = new Uint8Array(bw * bh),
      best = new Float32Array(bw * bh).fill(1e9);
    best[at] = after;
    put(at, after);
    let last = after;
    while (heap.length) {
      const [i, t] = take();
      if (done[i]) continue;
      done[i] = 1;
      last = t;
      const c = cost(i);
      for (const o of [i - 1, i + 1, i - bw, i + bw]) {
        if (blabel[o] !== letter || done[o]) continue;
        // the front arrives from the side and from above or below at once (Eikonal equation)
        const a = Math.min(best[o - 1], best[o + 1]),
          b = Math.min(best[o - bw], best[o + bw]),
          q = Math.abs(a - b),
          v = q >= c ? Math.min(a, b) + c : (a + b + Math.sqrt(2 * c * c - q * q)) / 2;
        if (v < best[o]) {
          best[o] = v;
          put(o, v);
        }
      }
    }
    for (let i = 0; i < T.length; i++) {
      if (blabel[i] === letter) T[i] = Math.min(T[i], best[i] > 1e8 ? last : best[i]);
    }
    // under the wire, so that the edge of the hole runs on
    for (let y = 1; y < bh - 1; y++)
      for (let x = 1; x < bw - 1; x++) {
        const i = y * bw + x;
        if (blabel[i]) continue;
        let m = NEVER * 2;
        for (const o of [i - 1, i + 1, i - bw, i + bw]) if (blabel[o] === letter) m = Math.min(m, T[o]);
        if (m < NEVER) T[i] = m;
      }
    return [letter, nm, last - after];
  }
  // average and least thickness of a letter (or all), in nm
  read(letter = 0) {
    const { H, label, cells } = this;
    let s = 0,
      n = 0,
      least = 1e9,
      dark = 0;
    for (let k = 0; k < cells.length; k += 3) {
      const i = cells[k];
      if (letter && label[i] !== letter) continue;
      s += H[i];
      n++;
      if (H[i] < least) least = H[i];
      if (H[i] < 35) dark++;
    }
    return { mean: s / n, least, dark: dark / n };
  }
}
