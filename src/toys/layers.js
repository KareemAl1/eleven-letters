// E. Handheld Studio: a console in the shape of an E, five layers deep. Drag it apart, let go and it clicks back together.
import { shapes, weight, trace } from '../letters.js';
import { Spring, clamp } from '../spring.js';

const LAYER = [
  ['#c9c5b9', '#a29d8f'], // back shell
  ['#ff5a2a', '#c93d14'], // battery tray
  ['#157a56', '#0c5239'], // board
  ['#23262b', '#0f1114'], // screen and buttons
  ['#ffffff', '#c4c0b4'], // front shell
];
export default class Layers {
  hint = 'Pull it apart';
  constructor(io) {
    this.io = io;
    this.open = new Spring(0.16, 130, 13);
    this.press = [0, 0, 0, 0].map(() => new Spring(0, 600, 34));
    this.held = null;
    this.shut = 0;
  }
  buttons(w, h) {
    const { stem, bar } = weight(w, h),
      r = Math.min(stem * 0.2, bar * 0.3);
    return {
      r,
      pad: [stem / 2, h * 0.36, stem * 0.32],
      dots: [
        [stem * 0.5, h * 0.62],
        [stem * 0.5, h * 0.74],
        [w - bar * 0.6, h - bar / 2],
        [w - bar * 1.45, h - bar / 2],
      ],
      screen: [stem * 0.98, (h - bar) / 2 + bar * 0.16, w * 0.92 - stem * 0.98 - bar * 0.2, bar * 0.68],
    };
  }
  down(x, y, b) {
    this.held = { x, y, from: this.open.x };
    const { dots, r } = this.buttons(b.w, b.h),
      o = this.shift(4, b),
      i = dots.findIndex((p) => Math.hypot(p[0] + o[0] - x, p[1] + o[1] - y) < r * 1.7);
    if (i >= 0) {
      this.press[i].to = 1;
      this.io.sound('click', i);
    }
    return true;
  }
  move(x, y, b) {
    const g = this.held;
    if (!g) return;
    const far = Math.hypot(x - g.x, y - g.y) * Math.sign(x - g.x + (y - g.y) * 0.6 || 1),
      to = clamp(g.from + far / (Math.min(b.w, b.h) * 0.55), 0, 1.15);
    if (Math.floor(to * 5) !== Math.floor(this.open.to * 5)) this.io.sound('slide', to);
    this.open.to = to;
  }
  up() {
    this.held = null;
    for (const p of this.press) p.to = 0;
    if (this.open.to > 0.25) this.shut = 1;
    this.open.to = 0.16;
  }
  demo() {
    this.open.to = 0.95;
    this.back = 0.9;
  }
  leave() {}
  step(dt) {
    if (this.back && (this.back -= dt) <= 0) (this.up(), (this.back = 0));
    let on = this.open.step(dt) || !!this.back;
    if (this.shut && this.open.x < 0.17) {
      this.shut = 0;
      this.io.sound('clack');
    }
    for (const p of this.press) on = p.step(dt) || on;
    return on;
  }
  // the layers slide along one line: back ones up and to the left, front ones down and to the right
  shift(i, b) {
    const o = Math.max(0, this.open.x) * (i - 2);
    return [o * Math.min(b.w * 0.15, b.right * 0.36), o * b.h * 0.055];
  }
  draw(ctx, b) {
    const { w, h } = b,
      body = shapes.E(w, h),
      { stem, bar } = weight(w, h),
      m = (h - bar) / 2,
      B = this.buttons(w, h),
      thick = Math.min(w, h) * 0.022;
    LAYER.forEach(([top, side], i) => {
      const [x, y] = this.shift(i, b);
      ctx.save();
      ctx.translate(x, y);
      if (!i) {
        ctx.beginPath();
        trace(ctx, body, thick * 3.4, thick * 3.4);
        ctx.fillStyle = b.shade;
        ctx.fill();
      }
      ctx.lineJoin = 'round';
      ctx.fillStyle = side;
      for (let k = 4; k; k--) {
        ctx.beginPath();
        trace(ctx, body, (thick * k) / 4, (thick * k) / 4);
        ctx.fill();
      }
      ctx.beginPath();
      trace(ctx, body);
      ctx.fillStyle = top;
      ctx.fill();
      this[`l${i}`](ctx, { w, h, stem, bar, m, B, side });
      ctx.restore();
    });
  }
  l0(ctx, { w, h, stem, bar, side }) {
    ctx.fillStyle = side;
    for (const [x, y] of [
      [0.16, 0.05],
      [0.84, 0.05],
      [0.16, 0.95],
      [0.84, 0.95],
    ]) {
      ctx.beginPath();
      ctx.arc(x < 0.5 ? stem * 0.3 : w - bar * 0.35, y < 0.5 ? bar * 0.4 : h - bar * 0.4, bar * 0.1, 0, 7);
      ctx.fill();
    }
  }
  l1(ctx, { w, h, stem, bar, m }) {
    ctx.fillStyle = '#ffd9c9';
    ctx.fillRect(stem * 0.2, h * 0.24, stem * 0.6, h * 0.5);
    ctx.fillStyle = '#1b1d20';
    ctx.fillRect(stem * 0.2, h * 0.24, stem * 0.6, h * 0.06);
    ctx.fillStyle = '#c93d14';
    ctx.fillRect(stem * 1.15, bar * 0.3, w - stem * 1.4, bar * 0.4);
    ctx.fillRect(stem * 1.15, h - bar * 0.7, w - stem * 1.4, bar * 0.4);
  }
  l2(ctx, { w, h, stem, bar, m }) {
    ctx.strokeStyle = '#e8b64c';
    ctx.lineWidth = Math.max(1, bar * 0.035);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const x = stem * (0.16 + i * 0.13),
        y = bar * (0.2 + i * 0.12);
      ctx.moveTo(w - bar * 0.35, y);
      ctx.lineTo(x + bar * 0.3, y);
      ctx.lineTo(x, y + bar * 0.3);
      ctx.lineTo(x, h - bar * (0.5 + (5 - i) * 0.07));
      if (i % 2) {
        ctx.moveTo(x, m + bar * (0.2 + i * 0.1));
        ctx.lineTo(w * 0.86, m + bar * (0.2 + i * 0.1));
        ctx.moveTo(x, h - bar * (0.95 - i * 0.12));
        ctx.lineTo(w - bar * 0.4, h - bar * (0.95 - i * 0.12));
      }
    }
    ctx.stroke();
    ctx.fillStyle = '#10151a';
    ctx.fillRect(stem * 0.14, h * 0.3, stem * 0.7, stem * 0.7);
    ctx.fillRect(w * 0.52, m + bar * 0.22, bar * 0.9, bar * 0.52);
    ctx.fillRect(w * 0.6, h - bar * 0.78, bar * 0.7, bar * 0.5);
    ctx.fillStyle = '#e8b64c';
    for (let i = 0; i < 7; i++) ctx.fillRect(stem * (0.2 + i * 0.09), h * 0.3 + stem * 0.72, stem * 0.04, stem * 0.07);
  }
  l3(ctx, { w, h, B, bar }) {
    this.screen(ctx, B);
    this.keys(ctx, B, '#3a3f46', '#ff5a2a');
  }
  screen(ctx, B) {
    const [x, y, W, H] = B.screen;
    ctx.fillStyle = '#2447ff';
    ctx.fillRect(x, y, W, H);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, W, H);
    ctx.clip();
    const s = Math.min(H * 0.42, W / 3.6);
    ctx.font = `800 ${s}px Archivo`;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fff';
    ctx.fillText('hello', x + s * 0.35, y + H / 2 + s * 0.33);
    ctx.restore();
  }
  keys(ctx, B, dark, hot) {
    const [px, py, a] = B.pad,
      t = a * 0.36;
    ctx.fillStyle = dark;
    ctx.fillRect(px - a, py - t, 2 * a, 2 * t);
    ctx.fillRect(px - t, py - a, 2 * t, 2 * a);
    B.dots.forEach(([x, y], i) => {
      const k = 1 - 0.14 * this.press[i].x;
      ctx.fillStyle = i < 2 ? hot : dark;
      ctx.beginPath();
      ctx.arc(x, y, B.r * k, 0, 7);
      ctx.fill();
    });
  }
  l4(ctx, { B, side }) {
    // the shell has holes, and the parts below come through them
    const [x, y, W, H] = B.screen,
      e = B.r * 0.22;
    ctx.fillStyle = side;
    ctx.fillRect(x - e, y - e, W + 2 * e, H + 2 * e);
    this.screen(ctx, B);
    const [px, py, a] = B.pad;
    ctx.fillStyle = side;
    ctx.beginPath();
    ctx.arc(px, py, a * 1.24, 0, 7);
    for (const p of B.dots) {
      ctx.moveTo(p[0] + B.r * 1.25, p[1]);
      ctx.arc(p[0], p[1], B.r * 1.25, 0, 7);
    }
    ctx.fill();
    this.keys(ctx, B, '#23262b', '#ff5a2a');
  }
}
