// L. Lumen: hold it for 850 ms and it stays on. Let go early and the light runs back.
import { shapes, weight, fall, fill } from '../letters.js';
import { Spring, clamp, mix } from '../spring.js';

const HOLD = 0.85,
  LIGHT = [
    ['#ffbf2e', '#ffe08a', '#e39a00'], // gold
    ['#ff6f7d', '#ffc4c9', '#d8455a'], // read
    ['#3fa9f5', '#c4e4fd', '#1c7fcb'], // drink water
    ['#45c486', '#c5efd8', '#1f9560'], // walk
  ];
export default class Lit {
  hint = 'Hold it to light it';
  constructor(io) {
    this.io = io;
    this.fill = 0;
    this.held = false;
    this.done = false;
    this.days = 0;
    this.colour = 0;
    this.room = new Spring(0, 60, 14);
    this.pop = new Spring(0, 300, 13);
    this.ring = 1;
  }
  down() {
    this.held = true;
    this.off = this.done;
    if (this.done) {
      this.done = false;
      this.fill = 0;
      this.room.to = 0;
      this.colour = (this.colour + 1) % LIGHT.length;
    }
    this.io.sound('hold', 1);
    return true;
  }
  move() {}
  up() {
    if (this.held && !this.done) this.io.sound('hold', 0);
    this.held = false;
  }
  demo() {
    if (!this.done) {
      this.down();
      this.auto = HOLD + 0.05;
    }
  }
  step(dt) {
    if (this.auto && (this.auto -= dt) <= 0) (this.auto = 0), this.up();
    if (this.held && !this.done) {
      this.fill = Math.min(1, this.fill + dt / HOLD);
      if (this.fill >= 1) {
        this.done = true;
        this.days++;
        this.room.to = 1;
        this.pop.v = 7;
        this.ring = 0;
        this.io.sound('lit', this.colour);
        this.io.read(`Lit ${this.days} ${this.days === 1 ? 'time' : 'times'}`);
      }
    } else if (!this.done) this.fill = Math.max(0, this.fill - dt * 3.4);
    this.ring = Math.min(1, this.ring + dt * 1.6);
    const a = this.room.step(dt),
      b = this.pop.step(dt);
    return a || b || this.ring < 1 || (this.held && !this.done) || (!this.done && this.fill > 0) || !!this.auto;
  }
  draw(ctx, b) {
    const { w, h } = b,
      [on, room, deep] = LIGHT[this.colour],
      L = shapes.L(w, h),
      { stem, bar } = weight(w, h),
      s = fall(w, h),
      W = b.x + w + b.right,
      H = b.y + h + b.under,
      r = clamp(this.room.x);
    if (r > 0) {
      ctx.fillStyle = mix(b.ground, room, r);
      ctx.fillRect(-b.x, -b.y, W, H);
    }
    // one ring runs out through the panel when it catches
    if (this.ring < 1) {
      const e = 1 - (1 - this.ring) ** 3;
      ctx.beginPath();
      ctx.arc(stem / 2, h - bar / 2, e * Math.hypot(W, H), 0, 7);
      ctx.lineWidth = Math.max(0.5, (1 - e) * w * 0.3);
      ctx.strokeStyle = on;
      ctx.stroke();
    }
    ctx.save();
    const k = 1 + this.pop.x * 0.06;
    ctx.translate(stem / 2, h - bar / 2);
    ctx.scale(k, k);
    ctx.translate(-stem / 2, -h + bar / 2);
    fill(ctx, L, mix(b.shade, deep, r), s, s);
    // a case with a white face behind which the light runs
    fill(ctx, L, mix('#ffffff', on, r * 0.0));
    const inset = Math.min(stem, bar) * 0.17;
    ctx.beginPath();
    ctx.moveTo(stem / 2, inset + (stem - 2 * inset) / 2);
    ctx.lineTo(stem / 2, h - bar / 2);
    ctx.lineTo(w - inset - (bar - 2 * inset) / 2, h - bar / 2);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // both arms of the tube need their own width, so it is drawn as two lines
    const down = h - bar / 2 - (inset + (stem - 2 * inset) / 2),
      along = w - inset - (bar - 2 * inset) / 2 - stem / 2,
      len = down + along,
      tube = (upto, colour) => {
        const a = Math.min(down, upto * len),
          c = Math.max(0, upto * len - down);
        ctx.strokeStyle = colour;
        ctx.lineWidth = stem - 2 * inset;
        ctx.beginPath();
        ctx.moveTo(stem / 2, inset + (stem - 2 * inset) / 2);
        ctx.lineTo(stem / 2, inset + (stem - 2 * inset) / 2 + a - (stem - bar) / 2 * clamp(a / down));
        ctx.stroke();
        if (c > 0) {
          ctx.lineWidth = bar - 2 * inset;
          ctx.beginPath();
          ctx.moveTo(stem / 2, h - bar / 2);
          ctx.lineTo(stem / 2 + c, h - bar / 2);
          ctx.stroke();
        }
      };
    tube(1, '#dfe6ea');
    if (this.fill > 0) tube(this.fill, on);
    if (r > 0.02) {
      ctx.globalAlpha = r;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = Math.max(1.5, stem * 0.05);
      ctx.beginPath();
      ctx.moveTo(stem * 0.36, h * 0.1);
      ctx.lineTo(stem * 0.36, h * 0.62);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'miter';
    ctx.restore();
  }
}
