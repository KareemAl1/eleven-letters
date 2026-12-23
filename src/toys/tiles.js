// E. Trivialab: eleven question tiles. Three across and five down make an E, with the middle row full.
import { weight } from '../letters.js';
import { Spring, clamp } from '../spring.js';

const AT = [
    [0, 0],
    [1, 0],
    [2, 0],
    [0, 1],
    [0, 2],
    [1, 2],
    [2, 2],
    [0, 3],
    [0, 4],
    [1, 4],
    [2, 4],
  ],
  BACK = ['#ffc531', '#17b3c9', '#1c9c68', '#ff7a45', '#2b50d8', '#ffc531', '#1c9c68', '#17b3c9', '#ff7a45', '#ffc531', '#2b50d8'],
  WORD = 'KAREEMALWAN';
export default class Tiles {
  hint = 'Flip the tiles';
  constructor(io) {
    this.io = io;
    this.turn = AT.map(() => new Spring(0, 90, 15));
    this.lift = AT.map(() => new Spring(0, 260, 20));
    this.wait = [];
    this.over = -1;
    this.font = null;
  }
  cells(w, h) {
    const { stem } = weight(w, h),
      g = Math.min(w, h) * 0.022,
      a = Math.max(stem * 1.15, (w - 2 * g) / 3),
      rest = (w - a - 2 * g) / 2,
      t = (h - 4 * g) / 5;
    return AT.map(([c, r]) => [c ? a + g + (c - 1) * (rest + g) : 0, r * (t + g), c ? rest : a, t]);
  }
  find(x, y, b) {
    return this.cells(b.w, b.h).findIndex(([X, Y, W, H]) => x >= X && x <= X + W && y >= Y && y <= Y + H);
  }
  flip(i) {
    this.turn[i].to = this.turn[i].to ? 0 : 1;
    this.io.sound('flip', i);
  }
  brush(x, y, vx, vy, b) {
    const i = this.find(x, y, b);
    if (i !== this.over) {
      this.over = i;
      if (i >= 0) this.flip(i);
    }
  }
  leave() {
    this.over = -1;
  }
  down(x, y, b) {
    const i = this.find(x, y, b);
    if (i < 0) return false;
    if (i !== this.over) this.flip(i);
    this.over = i;
    this.lift[i].v = -9;
    return true;
  }
  move(x, y, b) {
    this.brush(x, y, 0, 0, b);
  }
  up() {}
  demo() {
    const to = this.turn[0].to ? 0 : 1;
    this.wait = AT.map(([c, r], i) => [(c + r) * 0.07, i, to]);
  }
  step(dt) {
    this.wait = this.wait.filter((q) => ((q[0] -= dt), q[0] > 0 || ((this.turn[q[1]].to = q[2]), false)));
    let on = this.wait.length > 0;
    for (const s of this.turn) on = s.step(dt) || on;
    for (const s of this.lift) on = s.step(dt) || on;
    return on;
  }
  draw(ctx, b) {
    const all = this.cells(b.w, b.h),
      s = Math.min(b.w, b.h) * 0.026;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    all.forEach(([x, y, w, h], i) => {
      const a = clamp(this.turn[i].x, -0.2, 1.2) * Math.PI,
        c = Math.cos(a),
        back = c < 0,
        k = Math.max(0.03, Math.abs(c)),
        up = Math.sin(a) * h * 0.16 + this.lift[i].x * 6,
        r = Math.min(w, h) * 0.12,
        H = h * k,
        Y = y + (h - H) / 2 - up;
      ctx.fillStyle = b.shade;
      ctx.beginPath();
      ctx.roundRect(x + s + up * 0.6, y + (h - H) / 2 + s + up * 0.6, w, H, Math.min(r, H / 2));
      ctx.fill();
      ctx.fillStyle = back ? BACK[i] : '#fffaf0';
      ctx.beginPath();
      ctx.roundRect(x, Y, w, H, Math.min(r, H / 2));
      ctx.fill();
      const t = back ? WORD[i] : String((1 + AT[i][1]) * 100),
        size = Math.min(h * 0.56, (w * 0.8) / (back ? 0.8 : 2.02));
      ctx.save();
      ctx.translate(x + w / 2, Y + H / 2);
      ctx.scale(1, k);
      ctx.font = `900 ${size}px Archivo`;
      ctx.fillStyle = back ? (['#1c9c68', '#2b50d8'].includes(BACK[i]) ? '#fffaf0' : '#1a1430') : '#1f3fae';
      ctx.fillText(t, 0, size * 0.36);
      ctx.restore();
    });
  }
}
