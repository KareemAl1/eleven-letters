// L. Lumen: hold it for 850 ms and it stays on. Let go early and the light runs back.
import { weight, fall } from '../letters.js';
import { Spring, clamp, mix } from '../spring.js';

const HOLD = 0.85,
  // the light, the room it makes, the first and second step of its glow, the tube's core
  LIGHT = [
    ['#ffb300', '#ffd45e', '#ffe08a', '#ffeab0', '#fff8df'],
    ['#ff5a6b', '#ffb3b9', '#ffc7cb', '#ffdadd', '#fff1f2'],
    ['#2f9df0', '#a5d6fb', '#bde1fc', '#d5ecfd', '#f0f9ff'],
    ['#2fb877', '#a3e3c1', '#bbebd1', '#d3f2e1', '#effbf4'],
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
    if (this.auto && (this.auto -= dt) <= 0) ((this.auto = 0), this.up());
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
  // the colour of the whole panel, for the words beside the letter
  tint(ground) {
    return mix(ground, LIGHT[this.colour][1], clamp(this.room.x));
  }
  // a glass tube in the shape of an L, hung from its cable
  draw(ctx, b) {
    const { w, h } = b,
      [on, room, near, nearest, core] = LIGHT[this.colour],
      { stem, bar } = weight(w, h),
      T = (stem + bar) / 2,
      s = fall(w, h),
      W = b.x + w + b.right,
      H = b.y + h + b.under,
      r = clamp(this.room.x),
      R = T * 0.66,
      down = h - T / 2 - R,
      along = w - T / 2 - R,
      len = down + (Math.PI / 2) * R + along,
      cap = Math.min(T * 0.3, w * 0.12);
    const path = (dx = 0, dy = 0) => {
        ctx.beginPath();
        ctx.moveTo(T / 2 + dx, dy);
        ctx.arcTo(T / 2 + dx, h - T / 2 + dy, w + dx, h - T / 2 + dy, R);
        ctx.lineTo(w + dx, h - T / 2 + dy);
      },
      line = (width, colour, upto = 1) => {
        if (upto <= 0) return;
        ctx.lineWidth = width;
        ctx.strokeStyle = colour;
        ctx.setLineDash(upto < 1 ? [upto * len, 2 * len] : []);
        ctx.stroke();
      };
    if (r > 0) {
      ctx.fillStyle = this.tint(b.ground);
      ctx.fillRect(-b.x, -b.y, W, H);
    }
    // one ring runs out through the panel when it catches
    if (this.ring < 1) {
      const e = 1 - (1 - this.ring) ** 3;
      ctx.beginPath();
      ctx.arc(T / 2, h - T / 2, e * Math.hypot(W, H), 0, 7);
      ctx.lineWidth = Math.max(0.5, (1 - e) * w * 0.3);
      ctx.strokeStyle = near;
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
    // unlit it throws a shadow, lit it throws light: two flat steps of it
    if (r < 1) {
      ctx.globalAlpha = 1 - r;
      path(s, s);
      line(T, b.shade);
      ctx.globalAlpha = 1;
    }
    path();
    const glow = this.fill * (1 + this.pop.x * 0.25);
    if (this.fill > 0) {
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.35 + 0.65 * r;
      line(T * (1 + 1.5 * glow), near, this.fill);
      line(T * (1 + 0.7 * glow), nearest, this.fill);
      ctx.globalAlpha = 1;
      ctx.lineCap = 'butt';
    }
    ctx.fillStyle = '#10202b';
    ctx.fillRect(T / 2 - T * 0.06, -b.y - 2, T * 0.12, b.y + 4);
    // the glass: its rim, then what is inside
    line(T, mix('#f4fafc', on, r));
    line(T * 0.86, mix('#8fb2c5', on, r * 0.999));
    line(T * 0.72, '#a9c8d8');
    if (this.fill > 0) {
      line(T * 0.86, on, this.fill);
      line(T * (0.4 + this.pop.x * 0.1), core, this.fill);
    }
    ctx.setLineDash([]);
    // one streak of daylight on the glass
    ctx.fillStyle = '#fff';
    ctx.globalAlpha = 1 - 0.35 * r;
    ctx.fillRect(T * 0.17, h * 0.17, T * 0.085, h * 0.4);
    ctx.fillRect(T * 0.17, h * 0.6, T * 0.085, h * 0.05);
    ctx.globalAlpha = 1;
    // metal at both ends
    const metal = (x, y, a, c, side) => {
      ctx.fillStyle = '#10202b';
      ctx.fillRect(x, y, a, c);
      ctx.fillStyle = '#3d5666';
      if (side) ctx.fillRect(x, y + c * 0.12, a, c * 0.14);
      else ctx.fillRect(x + a * 0.12, y, a * 0.14, c);
    };
    metal(-T * 0.04, 0, T * 1.08, cap, false);
    metal(w - cap, h - T * 1.04, cap, T * 1.08, true);
  }
}
