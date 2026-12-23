// A for apple. The job is a calorie tracking app, so this one counts: a whole apple is about 95 kcal (USDA, medium, 182 g).
import { shapes, inside, trace, fall } from '../letters.js';
import { Spring } from '../spring.js';

const WHOLE = 95;
export default class Apple {
  hint = 'Eat it';
  constructor(io) {
    this.io = io;
    this.bites = []; // u, v in the box, size, age
    this.eaten = 0;
    this.shake = new Spring(0, 420, 14);
    this.grow = new Spring(1, 120, 12);
    this.leaf = new Spring(0, 90, 6);
    this.pips = [];
  }
  size(b) {
    return Math.min(b.w * 0.24, b.h * 0.17);
  }
  solid(u, v, b) {
    if (!inside(shapes.A(b.w, b.h), u * b.w, v * b.h)) return false;
    const r = this.size(b) * 0.92;
    return !this.bites.some((q) => Math.hypot((q[0] - u) * b.w, (q[1] - v) * b.h) < r);
  }
  // how much is gone, by looking at a grid of points
  gone(b) {
    let all = 0,
      left = 0;
    const A = shapes.A(b.w, b.h);
    for (let i = 0; i < 24; i++)
      for (let j = 0; j < 30; j++) {
        const u = (i + 0.5) / 24,
          v = (j + 0.5) / 30;
        if (inside(A, u * b.w, v * b.h)) {
          all++;
          if (this.solid(u, v, b)) left++;
        }
      }
    return 1 - left / all;
  }
  down(x, y, b) {
    if (this.grow.to !== 1) return true;
    const u = x / b.w,
      v = y / b.h;
    if (!this.solid(u, v, b)) return x > -b.w * 0.1 && x < b.w * 1.1 && y > -0.1 * b.h;
    this.bite(u, v, b);
    return true;
  }
  bite(u, v, b) {
    this.bites.push([u, v, 0, (this.bites.length * 2.4) % 6.28]);
    this.shake.v = this.bites.length % 2 ? 9 : -9;
    this.leaf.v += 7;
    this.io.sound('bite');
    const g = this.gone(b);
    for (let i = 0; i < 7; i++) this.pips.push([u, v, (Math.random() - 0.5) * 1.5, -Math.random() * 1.1 - 0.2, 0, Math.random() < 0.6]);
    this.io.read(`${Math.round(g * WHOLE)} kcal`);
    if (g > 0.86) {
      this.io.read(`${WHOLE} kcal, the whole apple`);
      this.grow.to = 0;
      this.again = 0.9;
    }
  }
  move() {}
  up() {}
  brush(x, y, vx, vy, b) {
    if (y < 0.1 * b.h) this.leaf.v += Math.max(-1, Math.min(1, vx / 900));
  }
  demo(b) {
    const free = [
      [0.17, 0.78],
      [0.72, 0.42],
      [0.84, 0.9],
      [0.44, 0.1],
      [0.3, 0.5],
    ].find(([u, v]) => this.solid(u, v, b));
    if (this.bites.length > 2 || !free) ((this.grow.to = 0), (this.again = 0.5));
    else this.bite(...free, b);
  }
  step(dt) {
    if (this.again && (this.again -= dt) <= 0) {
      this.again = 0;
      this.bites = [];
      this.grow.to = 1;
    }
    let on = !!this.again || this.pips.length > 0;
    for (const q of this.bites) if (q[2] < 1) ((q[2] = Math.min(1, q[2] + dt * 9)), (on = true));
    for (const p of this.pips) ((p[3] += 4.6 * dt), (p[0] += p[2] * dt), (p[1] += p[3] * dt), (p[4] += dt));
    this.pips = this.pips.filter((p) => p[1] < 1.4);
    for (const s of [this.shake, this.grow, this.leaf]) on = s.step(dt) || on;
    return on;
  }
  draw(ctx, b) {
    const { w, h } = b,
      A = shapes.A(w, h),
      R = this.size(b),
      s = fall(w, h),
      g = Math.max(0, this.grow.x);
    if (!this.pad) this.pad = document.createElement('canvas');
    // skin and flesh are cut on a sheet of their own, then laid on the panel
    const k = b.scale,
      m = Math.ceil(R * 0.4),
      P = this.pad,
      pw = Math.ceil((w + 2 * m) * k),
      ph = Math.ceil((h + 2 * m) * k);
    if (P.width !== pw || P.height !== ph) ((P.width = pw), (P.height = ph));
    const c = P.getContext('2d'),
      cut = (r) => {
        c.globalCompositeOperation = 'destination-out';
        c.beginPath();
        for (const [u, v, a, turn] of this.bites) {
          // a mouth leaves a row of small rounds
          const x = u * w,
            y = v * h,
            q = r * (0.5 + 0.5 * a);
          for (let i = 0; i < 9; i++) {
            const t = turn + (i / 9) * 6.283;
            c.moveTo(x + Math.cos(t) * q * 0.74 + q * 0.33, y + Math.sin(t) * q * 0.74);
            c.arc(x + Math.cos(t) * q * 0.74, y + Math.sin(t) * q * 0.74, q * 0.33, 0, 6.283);
          }
          c.moveTo(x + q * 0.86, y);
          c.arc(x, y, q * 0.86, 0, 6.283);
        }
        c.fill('nonzero');
        c.globalCompositeOperation = 'source-over';
      },
      sheet = () => {
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.clearRect(0, 0, pw, ph);
        c.setTransform(k, 0, 0, k, m * k, m * k);
      },
      lay = (dx, dy) => ctx.drawImage(P, -m + dx, -m + dy, pw / k, ph / k);
    ctx.save();
    ctx.translate(w / 2, h);
    ctx.rotate(this.shake.x * 0.03);
    ctx.scale(g, g);
    ctx.translate(-w / 2, -h);
    const layer = (colour, r, more, dx = 0, dy = 0) => {
      sheet();
      c.beginPath();
      trace(c, A);
      c.fillStyle = colour;
      c.fill('evenodd');
      more?.();
      if (this.bites.length) cut(r);
      lay(dx, dy);
    };
    layer(b.shade, R, null, s, s);
    layer('#fbf3d4', R);
    layer('#8fc31f', R * 1.2, () => {
      c.globalCompositeOperation = 'source-atop';
      // the side away from the light, a shine, and the specks of a green apple
      c.fillStyle = '#6fa30f';
      c.beginPath();
      c.moveTo(w * 0.64, 0);
      c.lineTo(w, h);
      c.lineTo(w * 1.2, h);
      c.lineTo(w, 0);
      c.moveTo(w * 0.5, 0);
      c.fill();
      c.fillStyle = '#c4e25e';
      for (let i = 0; i < 46; i++) {
        const u = (i * 0.618) % 1,
          v = (i * 0.381 + 0.13 * ((i * 7) % 5)) % 1;
        c.beginPath();
        c.arc(u * w, v * h, Math.max(0.8, w * 0.006), 0, 7);
        c.fill();
      }
      c.globalCompositeOperation = 'source-over';
    });
    // stalk and leaf
    ctx.strokeStyle = '#4c2a14';
    ctx.lineWidth = Math.max(2, w * 0.035);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.012);
    ctx.quadraticCurveTo(w * 0.5, -h * 0.035, w * 0.545, -h * 0.062);
    ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.translate(w * 0.51, -h * 0.02);
    ctx.rotate(-0.42 + this.leaf.x * 0.12);
    ctx.fillStyle = '#1f7a3d';
    const l = Math.min(w * 0.36, h * 0.2);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(l * 0.45, -l * 0.42, l, -l * 0.04);
    ctx.quadraticCurveTo(l * 0.5, l * 0.26, 0, 0);
    ctx.fill();
    ctx.restore();
    for (const [u, v, , , , pale] of this.pips) {
      ctx.fillStyle = pale ? '#fbf3d4' : '#8fc31f';
      const q = Math.max(1.5, w * 0.016);
      ctx.fillRect(u * w - q / 2, v * h - q / 2, q, q);
    }
  }
}
