// A. Alibi: a suspect under a lamp. One of the three As in the name is lying. Take the light away and this one drops the act and turns back into a V.
import { shapes } from '../letters.js';
import { Spring, clamp } from '../spring.js';

const LIT = '#ff6a2b',
  DARK = '#141312';
export default class Suspect {
  hint = 'Take the light off it';
  constructor(io) {
    this.io = io;
    this.lamp = new Spring(0, 60, 6.5); // where the light points, -1 to 1 across the panel
    this.turn = new Spring(0, 95, 12); // 0 an A, 1 a V
    this.caught = 0;
    this.eyes = new Spring(0, 200, 20);
    this.blink = 0;
    this.t = 1;
    this.hold = 0;
  }
  aim(x, b) {
    const half = (b.x + b.w + b.right) / 2;
    this.lamp.to = clamp((x + b.x - half) / half, -1, 1) * 1.25;
    this.hold = 2.2;
  }
  brush(x, y, vx, vy, b) {
    this.aim(x, b);
  }
  down(x, y, b) {
    this.aim(x, b);
    this.io.sound('lamp');
    return true;
  }
  move(x, y, b) {
    this.aim(x, b);
  }
  up() {}
  leave() {
    this.hold = 0.8;
  }
  demo() {
    this.lamp.to = 1.15;
    this.hold = 1.3;
  }
  step(dt) {
    this.t += dt;
    if (this.hold > 0 && (this.hold -= dt) <= 0) this.lamp.to = 0;
    const lit = Math.abs(this.lamp.x) < 0.5,
      was = this.turn.to;
    this.turn.to = lit ? 0 : 1;
    if (was && lit && this.turn.x > 0.4) {
      this.caught++;
      this.io.sound('caught');
      this.io.read(`Caught ${this.caught === 1 ? 'once' : this.caught === 2 ? 'twice' : this.caught + ' times'}`);
    }
    this.eyes.to = this.lamp.x;
    const a = this.lamp.step(dt),
      b = this.turn.step(dt),
      c = this.eyes.step(dt);
    return a || b || c || this.hold > 0;
  }
  body(b, dx = 0, dy = 0) {
    const { w, h } = b,
      [out, hole] = shapes.A(w, h),
      a = this.turn.x * Math.PI,
      c = Math.cos(a),
      hop = Math.abs(Math.sin(a)) * h * 0.06;
    // the bar of the A is only held up in front of it
    const f = ([x, y]) => [w / 2 + (x - w / 2) * (1 + 0.1 * Math.abs(Math.sin(a))) + dx, h / 2 + (y - h / 2) * c - hop + dy];
    return [out.map(f), hole.map(f)];
  }
  draw(ctx, b) {
    const { w, h } = b,
      W = b.x + w + b.right,
      H = b.y + h + b.under,
      half = W / 2,
      lx = half - b.x + this.lamp.x * W * 0.06,
      ly = -b.y + Math.min(H * 0.045, 40),
      size = Math.min(W * 0.16, H * 0.075),
      floor = h * 1.0,
      fx = half - b.x + this.lamp.x * half * 1.15,
      wide = Math.max(w * 0.7, Math.min(W * 0.56, w * 0.86)),
      shade = Math.max(w * 0.27, size), // half the lamp's width: wide enough to light the whole letter
      V = clamp(this.turn.x, 0, 1);
    const letter = this.body(b),
      go = (list) => {
        ctx.beginPath();
        for (const o of list) {
          ctx.moveTo(...o[0]);
          for (let i = 1; i < o.length; i++) ctx.lineTo(...o[i]);
          ctx.closePath();
        }
      };
    // in the dark
    go(letter);
    ctx.fillStyle = '#2b2622';
    ctx.fill('evenodd');
    // the light: a cone and the pool it makes on the floor
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(lx - shade * 0.94, ly + size * 0.42);
    ctx.lineTo(lx + shade * 0.94, ly + size * 0.42);
    ctx.lineTo(fx + wide, floor);
    ctx.ellipse(fx, floor, wide, Math.max(0, Math.min(b.under * 0.42, h * 0.05)), 0, 0, Math.PI);
    ctx.closePath();
    ctx.fillStyle = LIT;
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = '#c9450f';
    ctx.fillRect(-b.x, floor - h * 0.035, W, b.under + h);
    // its shadow runs away from the lamp along the floor
    ctx.save();
    ctx.translate(0, floor);
    ctx.transform(1, 0, clamp((lx - w / 2) / h, -0.7, 0.7), -0.16, 0, 0);
    ctx.translate(0, -h);
    go(letter);
    ctx.fillStyle = DARK;
    ctx.fill('evenodd');
    ctx.restore();
    go(letter);
    ctx.fillStyle = DARK;
    ctx.fill('evenodd');
    ctx.restore();
    // eyes: they look at the light, and at you when it is gone
    const ey = h * (0.5 + (0.075 - 0.5) * Math.cos(this.turn.x * Math.PI)) + h * 0.0,
      r = Math.min(w * 0.052, h * 0.034),
      look = clamp(this.eyes.x * 1.4, -1, 1) * r * 0.42,
      shut = this.t % 4.3 < 0.12 ? 0.12 : 1;
    for (const s of [-1, 1]) {
      const x = w / 2 + s * r * 1.32;
      ctx.fillStyle = '#fff3e0';
      ctx.beginPath();
      ctx.ellipse(x, ey, r, r * shut * (1 - 0.35 * V), 0, 0, 7);
      ctx.fill();
      ctx.fillStyle = DARK;
      ctx.beginPath();
      ctx.ellipse(x + look, ey + r * 0.05 - (1 - V) * r * 0.28, r * 0.46, r * 0.46 * shut, 0, 0, 7);
      ctx.fill();
    }
    // the lamp
    ctx.strokeStyle = '#5a5048';
    ctx.lineWidth = Math.max(2, size * 0.05);
    ctx.beginPath();
    ctx.moveTo(half - b.x, -b.y);
    ctx.lineTo(lx, ly);
    ctx.stroke();
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(-this.lamp.x * 0.42);
    ctx.fillStyle = '#ffe9c9';
    ctx.beginPath();
    ctx.ellipse(0, size * 0.4, size * 0.34, size * 0.24, 0, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#fff1de';
    ctx.beginPath();
    ctx.moveTo(-size * 0.22, -size * 0.3);
    ctx.lineTo(size * 0.22, -size * 0.3);
    ctx.bezierCurveTo(shade * 0.62, -size * 0.22, shade * 0.94, size * 0.05, shade, size * 0.42);
    ctx.lineTo(-shade, size * 0.42);
    ctx.bezierCurveTo(-shade * 0.94, size * 0.05, -shade * 0.62, -size * 0.22, -size * 0.22, -size * 0.3);
    ctx.fill();
    ctx.restore();
  }
}
