// N. A folding rule. Folded, it is an N; pulled straight, it has the address printed on it.
import { weight, fall } from '../letters.js';
import { Spring, clamp, lerp, smooth } from '../spring.js';

const WOOD = '#f2bd3a',
  EDGE = '#c98d13',
  INK = '#23180a';
export default class Rule {
  hint = 'Unfold it';
  text = '';
  constructor(io) {
    this.io = io;
    this.open = new Spring(0, 70, 13);
    this.held = null;
  }
  // three rules, joined at their ends
  legs(b) {
    const { w, h } = b,
      t = Math.min(weight(w, h).stem * 0.9, h * 0.2),
      o = clamp(this.open.x, -0.08, 1.05),
      W = b.x + w + b.right,
      room = b.flat ?? W * 0.88, // length when straight
      L0 = h - t,
      dx = w - t,
      Ld = Math.hypot(dx, h - t),
      far = Math.min(room - t, (L0 + Ld + L0) * 1.4) / 3,
      l = [lerp(L0, far, o), lerp(Ld, far, o), lerp(L0, far, o)],
      a = [lerp(-Math.PI / 2, 0, o), lerp(Math.atan2(h - t, dx), 0, o), lerp(-Math.PI / 2, 0, o)],
      pts = [[0, 0]];
    for (let i = 0; i < 3; i++) pts.push([pts[i][0] + Math.cos(a[i]) * l[i], pts[i][1] + Math.sin(a[i]) * l[i]]);
    const mx = (pts[0][0] + pts[3][0]) / 2,
      my = (pts[0][1] + pts[3][1]) / 2,
      k = smooth(clamp(o)),
      cx = lerp(w / 2, W / 2 - b.x, k),
      cy = lerp(h / 2, (b.flatY ?? h * 0.42), k);
    return { t: lerp(t, Math.min(t, far * 0.34), k), l, a, o, pts: pts.map(([x, y]) => [x - mx + cx, y - my + cy]) };
  }
  down(x, y, b) {
    const g = this.legs(b),
      p = g.pts;
    let near = 1e9;
    for (let i = 0; i < 3; i++) {
      const [ax, ay] = p[i],
        [bx, by] = p[i + 1],
        t = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2));
      near = Math.min(near, Math.hypot(ax + (bx - ax) * t - x, ay + (by - ay) * t - y));
    }
    if (near > g.t) return false;
    this.held = { x, y, from: this.open.x, moved: 0 };
    return true;
  }
  move(x, y, b) {
    const g = this.held;
    if (!g) return;
    const d = Math.hypot(x - g.x, y - g.y);
    g.moved = Math.max(g.moved, d);
    const W = b.x + b.w + b.right,
      dir = g.from > 0.5 ? -1 : 1,
      to = clamp(g.from + (dir * d) / (W * 0.4), 0, 1);
    if (Math.floor(to * 9) !== Math.floor(this.open.to * 9)) this.io.sound('tick', to);
    this.open.to = to;
  }
  up() {
    const g = this.held;
    if (!g) return;
    this.held = null;
    if (g.moved < 6) this.toggle();
    else this.open.to = this.open.to > (g.from > 0.5 ? 0.72 : 0.28) ? 1 : 0;
  }
  toggle(to = this.open.to > 0.5 ? 0 : 1) {
    if (to !== this.open.to) this.io.sound('rule');
    this.open.to = to;
  }
  demo() {
    this.open.v = 3.2;
  }
  step(dt) {
    return this.open.step(dt) || !!this.held;
  }
  draw(ctx, b) {
    const g = this.legs(b),
      { t } = g,
      s = fall(b.w, b.h) * lerp(1, 0.6, clamp(g.o)),
      total = g.l[0] + g.l[1] + g.l[2],
      order = [0, 2, 1];
    const piece = (i, draw) => {
      ctx.save();
      ctx.translate(...g.pts[i]);
      ctx.rotate(g.a[i]);
      draw(g.l[i]);
      ctx.restore();
    };
    ctx.fillStyle = b.shade;
    for (const i of order) {
      ctx.save();
      ctx.translate(s, s);
      piece(i, (l) => {
        ctx.beginPath();
        ctx.roundRect(-t / 2, -t / 2, l + t, t, t * 0.5);
        ctx.fill();
      });
      ctx.restore();
    }
    const size = Math.min(t * 0.62, (total * 0.94) / (this.text.length * 0.56 || 1));
    ctx.font = `700 ${size}px Archivo`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    const long = ctx.measureText(this.text).width;
    for (const i of order)
      piece(i, (l) => {
        ctx.beginPath();
        ctx.roundRect(-t / 2, -t / 2, l + t, t, t * 0.5);
        ctx.fillStyle = EDGE;
        ctx.fill();
        ctx.save();
        ctx.clip();
        ctx.beginPath();
        ctx.roundRect(-t / 2, -t / 2, l + t, t * 0.93, t * 0.48);
        ctx.fillStyle = i === 1 ? WOOD : '#f7cb55';
        ctx.fill();
        // tenths and halves along one edge
        const n = 24;
        ctx.fillStyle = INK;
        for (let k = 0; k <= n; k++) {
          const q = (l * k) / n;
          ctx.fillRect(q - t * 0.011, -t / 2, Math.max(1, t * 0.022), t * (k % 6 ? (k % 3 ? 0.1 : 0.15) : 0.22));
        }
        // the address runs over all three, so folded you only get pieces of it
        const before = g.l.slice(0, i).reduce((a, x) => a + x, 0);
        ctx.fillText(this.text, (total - long) / 2 - before, size * 0.42);
        ctx.restore();
      });
    for (const i of [1, 2]) {
      const [x, y] = g.pts[i],
        r = t * lerp(0.2, 0.1, clamp(g.o));
      ctx.fillStyle = '#8a5f10';
      ctx.beginPath();
      ctx.arc(x + r * 0.2, y + r * 0.2, r, 0, 7);
      ctx.fill();
      ctx.fillStyle = '#ffe7a3';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 7);
      ctx.fill();
      ctx.fillStyle = '#8a5f10';
      ctx.fillRect(x - r * 0.6, y - r * 0.1, r * 1.2, r * 0.2);
    }
  }
}
