// L. Fib: dominoes. (stand-in: plain letter, its real toy comes from the site's own builder)
import { shapes, fill, fall } from '../letters.js';

export default class Dominoes {
  hint = 'Push the first one';
  constructor(io) {
    this.io = io;
  }
  down() {
    return false;
  }
  move() {}
  up() {}
  demo() {}
  step() {
    return false;
  }
  draw(ctx, b) {
    const o = shapes.L?.(b.w, b.h) ?? [[[0, 0], [b.w, 0], [b.w, b.h], [0, b.h]]],
      s = fall(b.w, b.h);
    fill(ctx, o, b.shade, s, s * 0.6);
    fill(ctx, o, '#fdf9f2');
  }
}
