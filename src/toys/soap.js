// A. Shy: soap film in a wire A. The flow and the colours are the ones worked out for that site, on a small grid.
import { shapes, trace, inside } from '../letters.js';
import { Field } from '../film/field.js';
import { table, DEEP, SIZE } from '../film/optics.js';
import { clamp } from '../spring.js';

const W = 60,
  H = 80,
  Z = 5, // picture dots for one cell, each way
  PW = (W - 6) * Z,
  PH = (H - 6) * Z;
const T = table(),
  ink = new Uint32Array(SIZE);
for (let i = 0; i < SIZE; i++) {
  const c = (k) => {
    const v = clamp(T[4 * i + k] * 1.05);
    return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));
  };
  ink[i] = (255 << 24) | (c(2) << 16) | (c(1) << 8) | c(0);
}
export default class Soap {
  hint = 'Stir it, pop it';
  constructor(io) {
    this.io = io;
    const label = new Uint8Array(W * H),
      edge = new Float32Array(W * H);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const d = Math.min(x - 2, W - 3 - x, y - 2, H - 3 - y);
        edge[y * W + x] = d;
        label[y * W + x] = d >= 0 ? 1 : 0;
      }
    this.f = new Field(W, H, label, edge);
    Object.assign(this.f.set, { gravity: 1.7, seep: 0.7, hold: 11, slow: 0.9 });
    for (let i = 0; i < 90; i++) this.f.flow(1 / 60);
    this.pad = document.createElement('canvas');
    this.pad.width = PW;
    this.pad.height = PH;
    this.c = this.pad.getContext('2d');
    this.im = this.c.createImageData(PW, PH);
    this.dots = new Uint32Array(this.im.data.buffer);
    this.hole = null; // u, v, r
    this.dip = 1;
    this.busy = 0;
    this.skip = 0;
    this.paint();
  }
  stir(x, y, vx, vy, b) {
    const k = 0.35;
    this.f.stir((x / b.w) * (W - 6) + 3, (1 - y / b.h) * (H - 6) + 3, clamp((vx / b.w) * W * k, -90, 90), clamp((-vy / b.h) * H * k, -90, 90), 6);
    this.busy = 5;
  }
  brush(x, y, vx, vy, b) {
    if (x > -20 && y > -20 && x < b.w + 20 && y < b.h + 20) this.stir(x, y, vx, vy, b);
  }
  down(x, y, b) {
    this.last = [x, y, performance.now()];
    return true;
  }
  move(x, y, b) {
    const q = this.last,
      t = performance.now();
    if (q && t > q[2]) this.stir(x, y, ((x - q[0]) / (t - q[2])) * 1000, ((y - q[1]) / (t - q[2])) * 1000, b);
    this.last = [x, y, t];
  }
  up() {
    this.last = null;
  }
  tap(x, y, b) {
    if (this.hole || this.dip < 1) return;
    this.hole = [x / b.w, y / b.h, 0];
    this.io.sound('pop');
    this.pops = (this.pops || 0) + 1;
    this.io.read(`Popped ${this.pops === 1 ? 'once' : this.pops === 2 ? 'twice' : this.pops + ' times'}`);
  }
  demo(b) {
    this.n = (this.n || 0) + 1;
    if (this.n % 3 === 0) return this.tap(b.w * 0.24, b.h * 0.8, b);
    const s = this.n % 2 ? 1 : -1;
    for (let i = 0; i < 5; i++) this.f.stir(W / 2 + s * (i - 2) * 9, 20 + i * 8, s * 46, 34, 7);
    this.busy = 4;
  }
  step(dt) {
    if (this.hole) {
      this.hole[2] += dt * 2.6;
      if (this.hole[2] > 1.5) {
        if ((this.wait = (this.wait || 0) + dt) > 0.55) {
          this.wait = 0;
          this.hole = null;
          this.dip = 0;
          this.f.fresh();
          for (let i = 0; i < 20; i++) this.f.flow(1 / 60);
          this.io.sound('dip');
        }
        return true;
      }
    }
    if (this.dip < 1) ((this.dip = Math.min(1, this.dip + dt * 1.15)), (this.busy = 4));
    this.busy = Math.max(0, this.busy - dt);
    // thirty steps of film a second are enough
    if ((this.skip ^= 1)) {
      this.f.flow(1 / 30);
      this.paint();
    }
    return !!this.hole || this.busy > 0;
  }
  paint() {
    const { dots } = this,
      F = this.f.H,
      k = SIZE / DEEP;
    for (let j = 0; j < PH; j++) {
      const y = H - 3 - (j + 0.5) / Z - 0.5,
        iy = Math.max(2, y | 0),
        fy = y - iy,
        o = iy * W;
      for (let i = 0; i < PW; i++) {
        const x = 3 + (i + 0.5) / Z - 0.5,
          ix = x | 0,
          fx = x - ix,
          p = o + ix,
          h = (F[p] * (1 - fx) + F[p + 1] * fx) * (1 - fy) + (F[p + W] * (1 - fx) + F[p + W + 1] * fx) * fy;
        dots[j * PW + i] = ink[Math.max(0, Math.min(SIZE - 1, (h * k) | 0))];
      }
    }
    this.c.putImageData(this.im, 0, 0);
  }
  draw(ctx, b) {
    const { w, h } = b,
      A = shapes.A(w, h),
      wire = Math.max(1.6, Math.min(w, h) * 0.013),
      e = 1 - (1 - this.dip) ** 2,
      top = h * (1 - e);
    ctx.save();
    ctx.beginPath();
    trace(ctx, A);
    ctx.clip('evenodd');
    if (!this.hole || this.hole[2] < 1.45) {
      const q = this.hole;
      ctx.save();
      if (this.dip < 1) {
        ctx.beginPath();
        ctx.moveTo(-9, h + 9);
        for (let i = 0; i <= 20; i++) ctx.lineTo((w * i) / 20, top + Math.sin(i * 0.9 + this.dip * 9) * h * 0.012);
        ctx.lineTo(w + 9, h + 9);
        ctx.clip();
      }
      if (q) {
        ctx.beginPath();
        ctx.rect(-9, -9, w + 18, h + 18);
        ctx.arc(q[0] * w, q[1] * h, q[2] * h, 0, 7);
        ctx.clip('evenodd');
      }
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(this.pad, 0, 0, w, h);
      ctx.restore();
      if (q) {
        ctx.beginPath();
        ctx.arc(q[0] * w, q[1] * h, q[2] * h, 0, 7);
        ctx.lineWidth = h * 0.02;
        ctx.strokeStyle = '#fff';
        ctx.stroke();
      }
      if (this.dip < 1) {
        ctx.beginPath();
        for (let i = 0; i <= 20; i++) ctx[i ? 'lineTo' : 'moveTo']((w * i) / 20, top + Math.sin(i * 0.9 + this.dip * 9) * h * 0.012);
        ctx.lineWidth = h * 0.008;
        ctx.strokeStyle = 'rgb(255 255 255 / .8)';
        ctx.stroke();
      }
    }
    ctx.restore();
    ctx.lineJoin = 'round';
    for (const [c, l, o] of [
      ['#4a4d52', wire * 1.9, 0],
      ['#d9dde0', wire, 0],
      ['#ffffff', wire * 0.34, -wire * 0.22],
    ]) {
      ctx.beginPath();
      trace(ctx, A, o, o);
      ctx.lineWidth = l;
      ctx.strokeStyle = c;
      ctx.stroke();
    }
    ctx.lineJoin = 'miter';
  }
}
