// A weight on a spring. k: how hard it pulls, c: how fast it calms down
export class Spring {
  constructor(x = 0, k = 180, c = 18) {
    this.x = this.to = x;
    this.v = 0;
    this.k = k;
    this.c = c;
  }
  step(dt) {
    for (let n = Math.ceil(dt / 0.006), h = dt / n; n--; ) {
      this.v += (this.k * (this.to - this.x) - this.c * this.v) * h;
      this.x += this.v * h;
    }
    if (Math.abs(this.v) < 1e-3 && Math.abs(this.to - this.x) < 1e-4) {
      this.x = this.to;
      this.v = 0;
      return false;
    }
    return true;
  }
  set(x) {
    this.x = this.to = x;
    this.v = 0;
  }
}
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (x) => ((x = clamp(x)), x * x * (3 - 2 * x));
export const mix = (a, b, t) => {
  const p = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)),
    [A, B] = [p(a), p(b)];
  return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], t))).join()})`;
};
