// M. PACE: running shoe foam with two feet. Hold it and it runs; the longer you hold, the faster.
import { shapes, weight } from '../letters.js';
import { Spring, clamp, lerp } from '../spring.js';

export default class Foam {
  hint = 'Hold it and it runs';
  constructor(io) {
    this.io = io;
    this.go = false;
    this.speed = 0;
    this.phase = 0;
    this.far = 0;
    this.squash = new Spring(0, 260, 11);
    this.lean = new Spring(0, 60, 13);
  }
  down() {
    this.go = true;
    this.squash.v += 5;
    this.io.sound('foam', 0.6);
    return true;
  }
  move() {}
  up() {
    this.go = false;
  }
  brush(x, y, vx, vy, b) {
    if (Math.abs(vy) + Math.abs(vx) > 60 && Math.abs(this.squash.v) < 1) this.squash.v += clamp(vy / b.h, -1, 1) * 1.4;
  }
  demo() {
    this.go = true;
    this.stop = 1.5;
  }
  step(dt) {
    if (this.stop && (this.stop -= dt) <= 0) ((this.stop = 0), (this.go = false));
    const top = this.stop ? 0.5 : 1;
    this.speed = this.go ? Math.min(top, this.speed + dt * 0.75) : Math.max(0, this.speed - dt * 1.3);
    const was = Math.floor(this.phase);
    if (this.speed > 0.02) this.phase += dt * lerp(2.4, 6.2, this.speed);
    else if (this.phase % 1 > 0.02) this.phase = Math.min(Math.ceil(this.phase), this.phase + dt * 2.4);
    else this.phase = Math.round(this.phase) % 2;
    if (Math.floor(this.phase) !== was && this.speed > 0.05) {
      this.io.sound('step', this.speed);
      this.squash.v += 1.5 * this.speed;
    }
    if (this.speed > 0.02) {
      this.far += dt * lerp(1.5, 5.4, this.speed); // metres; flat out is 5.4 m/s, about 3:05 a kilometre
      const pace = 1000 / lerp(1.5, 5.4, this.speed);
      this.io.read(`${Math.round(this.far)} m, ${Math.floor(pace / 60)}:${String(Math.floor(pace % 60)).padStart(2, '0')} per km`);
    }
    this.lean.to = this.speed;
    const a = this.squash.step(dt),
      b = this.lean.step(dt);
    return a || b || this.go || this.speed > 0 || this.phase % 1 > 0.02;
  }
  draw(ctx, b) {
    const { w, h } = b,
      L = this.lean.x,
      stem = weight(w, h).stem * 0.93,
      q = clamp(this.squash.x, -0.25, 0.3),
      // one foot in the air at a time
      a = this.phase * Math.PI,
      amp = Math.min(1, this.speed * 2.2 + (this.phase % 1 > 0.02 ? 0.15 : 0)),
      foot = [Math.max(0, Math.sin(a)) * amp, Math.max(0, -Math.sin(a)) * amp],
      air = Math.abs(Math.cos(a)) * amp * h * 0.035,
      go = Math.cos(a) * amp * w * 0.07;
    // the ground going by
    const road = h * 0.985,
      step = w * 0.62;
    ctx.fillStyle = b.shade;
    ctx.fillRect(-b.x, road, b.x + w + b.right, b.under + h);
    ctx.fillStyle = '#ff4d3d';
    const off = (this.far * h * 0.42) % step;
    for (let x = -b.x - off - step; x < w + b.right; x += step) ctx.fillRect(x, road + h * 0.035, step * 0.55, Math.max(2, h * 0.012));
    // lines of speed
    if (L > 0.05) {
      ctx.fillStyle = '#d8f23c';
      ctx.globalAlpha = clamp(L) * 0.8;
      for (let i = 0; i < 7; i++) {
        const y = h * (0.06 + i * 0.13),
          l = w * (0.2 + (0.22 * ((i * 37) % 5)) / 5) * L,
          x = -((this.far * h * (0.5 + ((i * 53) % 7) / 10) + i * w * 0.7) % (b.x + w + b.right + l)) + w + b.right;
        ctx.fillRect(x, y, l, Math.max(1.5, h * 0.008));
      }
      ctx.globalAlpha = 1;
    }
    const base = shapes.M(w, h)[0],
      skew = L * 0.16,
      T = ([x, y]) => {
        const side = x < w / 2 ? 0 : 1,
          leg = clamp((y / h - 0.42) / 0.58),
          Y = y - leg * foot[side] * h * 0.2 - air,
          k = 1 - q * 0.55 * (y / h) ** 0.5;
        return [(x - w / 2) * (1 + q * 0.4) + w / 2 + (1 - y / h) * skew * h * 0.7 - skew * h * 0.2 + leg * (side ? -go : go) * 1.1, h - (h - Y) * (1 - q * 0.5) * (k > 0 ? 1 : 1)];
      },
      // enough points along each side for it to bend
      pts = [];
    base.forEach((p, i) => {
      const n = base[(i + 1) % base.length];
      for (let k = 0; k < 6; k++) pts.push(T([lerp(p[0], n[0], k / 6), lerp(p[1], n[1], k / 6)]));
    });
    const path = (dx, dy) => {
      ctx.beginPath();
      pts.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p[0] + dx, p[1] + dy));
      ctx.closePath();
    };
    const s = Math.min(w * 0.11, h * 0.075);
    path(s, s * 0.6);
    ctx.fillStyle = b.shade;
    ctx.fill();
    path(0, 0);
    ctx.fillStyle = '#d8f23c';
    ctx.fill();
    ctx.save();
    ctx.clip();
    // the moulded lines of the foam, and the hard sole
    ctx.lineWidth = Math.max(1.2, h * 0.009);
    ctx.strokeStyle = '#a5c012';
    const lines = 7;
    for (let i = 1; i < lines; i++) {
      ctx.beginPath();
      for (let k = 0; k <= 24; k++) {
        const x = (w * k) / 24,
          bend = Math.abs(x / w - 0.5) * 2,
          y = h * (0.02 + i * 0.128) + (1 - bend) * h * 0.3 - h * 0.12 + Math.sin(k * 0.8 + i) * h * 0.006;
        ctx[k ? 'lineTo' : 'moveTo'](...T([x, y]));
      }
      ctx.stroke();
    }
    for (const x of [0, w - stem]) {
      const sole = [
        [x, h * 0.93],
        [x + stem, h * 0.93],
        [x + stem, h * 1.02],
        [x, h * 1.02],
      ].map(T);
      ctx.beginPath();
      sole.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p[0] + (i === 0 || i === 3 ? -2 : 2), p[1]));
      ctx.fillStyle = '#ff4d3d';
      ctx.fill();
    }
    ctx.restore();
  }
}
