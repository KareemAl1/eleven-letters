// R for rain. Storm by Hand: torn paper over a paper sea, with the crank in the bowl of the R. Turn it and the weather comes up; let go and it dies down.
import { weight, fall } from '../letters.js';
import { Spring, clamp, lerp } from '../spring.js';

const PAD = 40; // the picture of the R has this much room round it, on a letter of 1000 by 1300
export default class Paper {
  hint = 'Turn the crank';
  constructor(io) {
    this.io = io;
    this.turn = 0.7;
    this.spin = 0;
    this.force = 0;
    this.sea = 0;
    this.rock = new Spring(0, 50, 5);
    this.held = null;
    this.drops = Array.from({ length: 70 }, (_, i) => ({ u: (i * 0.618) % 1, v: (i * 0.377) % 1, s: 0.8 + ((i * 7) % 5) / 8 }));
    const load = (n) => {
      const im = new Image();
      im.src = `${import.meta.env.BASE_URL}paper/${n}.webp`;
      im.decode().then(
        () => ((this[n] = im), io.wake()),
        () => {},
      );
    };
    for (const n of ['ground', 'r', 'sea1', 'sea2', 'wheel', 'arm']) load(n);
  }
  hub(b) {
    const { w, h } = b,
      { stem, bar } = weight(w, h),
      waist = h * 0.6,
      right = w - Math.min(w * 0.56, waist / 2) + Math.max(Math.min(w * 0.56, waist / 2) - stem, 0) * 0.6;
    return [(stem + right) / 2, waist / 2, Math.min(waist * 0.36, w * 0.33)];
  }
  // where a finger may turn without scrolling the page
  grip(b) {
    const [x, y, r] = this.hub(b);
    return [x, y, r * 1.35];
  }
  down(x, y, b) {
    const [cx, cy, r] = this.hub(b);
    this.held = { a: Math.atan2(y - cy, x - cx), t: performance.now(), on: Math.hypot(x - cx, y - cy) < r * 1.8 };
    return true;
  }
  move(x, y, b) {
    const g = this.held;
    if (!g) return;
    const [cx, cy] = this.hub(b),
      a = Math.atan2(y - cy, x - cx),
      d = Math.atan2(Math.sin(a - g.a), Math.cos(a - g.a)),
      now = performance.now();
    g.a = a;
    this.turn += d;
    this.spin = lerp(this.spin, d / Math.max(0.008, (now - g.t) / 1000), 0.35);
    g.t = now;
  }
  up() {
    this.held = null;
  }
  brush(x, y, vx, vy, b) {
    this.spin += clamp(vx / b.w, -4, 4) * 0.05;
  }
  // scrolling through the page turns it a little too
  wind(v) {
    this.spin = clamp(this.spin + v, -9, 9);
  }
  demo() {
    this.push = 1.1;
  }
  step(dt) {
    if (this.push > 0) ((this.push -= dt), (this.spin += dt * 16));
    if (!this.held) this.turn += this.spin * dt;
    this.spin *= Math.exp(-dt * (this.held ? 3 : 1.1));
    const drive = clamp(Math.abs(this.spin) / 9);
    this.force += (drive - this.force) * (1 - Math.exp(-dt * (drive > this.force ? 1.5 : 0.7)));
    if (this.force < 0.004 && !this.held) this.force = 0;
    this.sea += dt * this.force * 1.4 * Math.sign(this.spin || 1);
    this.rock.to = Math.sin(this.sea * 5) * this.force;
    this.rock.step(dt);
    for (const d of this.drops) {
      d.v += dt * d.s * 1.5 * (this.force > 0.12 ? 1 : 0);
      if (d.v > 1) ((d.v -= 1), (d.u = (d.u + 0.37) % 1));
    }
    this.io.sound('storm', this.force);
    const n = Math.round(this.force * 12);
    if (n !== this.said) (this.io.read(n ? `Wind force ${n}` : ''), (this.said = n));
    return Math.abs(this.spin) > 0.03 || this.force > 0 || Math.abs(this.rock.v) > 0.01 || !!this.held || this.push > 0;
  }
  waves(ctx, im, x0, W, top, H, off, tilt) {
    if (!im) return;
    const w = H * (im.width / im.height);
    for (let x = x0 - (((off % 1) + 1) % 1) * w; x < x0 + W; x += w) {
      ctx.save();
      ctx.translate(x + w / 2, top);
      ctx.rotate(tilt);
      ctx.drawImage(im, -w / 2 - 1, 0, w + 2, H);
      ctx.restore();
    }
  }
  draw(ctx, b) {
    const { w, h } = b,
      f = this.force,
      W = b.x + w + b.right,
      H = b.y + h + b.under,
      s = fall(w, h) * 0.55,
      tide = h + b.under * 0.27, // the lowest dip between two waves stays above the label
      sea = Math.max(h * 0.44, b.under * 1.5);
    if (this.ground) {
      const g = Math.max(W / 1200, H / 750);
      ctx.drawImage(this.ground, -b.x, -b.y, 1200 * g, 750 * g);
    }
    const A = f * h * 0.022,
      wave = (k) => Math.sin(this.sea * 4.2 + k) * A;
    this.waves(ctx, this.sea2, -b.x, W, tide - h * 0.05 - sea * 0.43 + wave(1.4), sea * 1.1, 0.3 - this.sea * 0.1, f * 0.02 * Math.sin(this.sea * 3));
    if (this.r) {
      const lean = this.rock.x * 0.055;
      const letter = (im, dx, dy) => {
        ctx.save();
        ctx.translate(w / 2 + dx, h + dy);
        ctx.rotate(lean);
        ctx.drawImage(im, -w / 2 - (PAD / 1000) * w, -h - (PAD / 1300) * h, (1080 / 1000) * w, (1380 / 1300) * h);
        ctx.restore();
      };
      if (!this.dark) {
        const c = (this.dark = document.createElement('canvas'));
        ((c.width = 540), (c.height = 690));
        const q = c.getContext('2d');
        q.drawImage(this.r, 0, 0, 540, 690);
        q.globalCompositeOperation = 'source-in';
        q.fillStyle = b.shade;
        q.fillRect(0, 0, 540, 690);
      }
      letter(this.dark, s, s);
      letter(this.r, 0, 0);
      if (this.wheel && this.arm) {
        const [x, y, r] = this.hub(b);
        ctx.save();
        ctx.translate(w / 2, h);
        ctx.rotate(lean);
        ctx.translate(x - w / 2, y - h);
        ctx.rotate(this.turn);
        const q = r * 1.19;
        ctx.drawImage(this.wheel, -q, -q, 2 * q, 2 * q);
        const l = (r * 1.24) / 172;
        ctx.drawImage(this.arm, -34 * l, -38 * l, 210 * l, 76 * l);
        ctx.restore();
      }
    }
    if (f > 0.12) {
      ctx.strokeStyle = '#f4efe0';
      ctx.lineWidth = Math.max(1, h * 0.0045);
      ctx.lineCap = 'round';
      ctx.beginPath();
      const n = this.drops.length * clamp((f - 0.12) * 1.6),
        l = h * 0.05 * (0.6 + f);
      for (let i = 0; i < n; i++) {
        const d = this.drops[i],
          x = -b.x + d.u * W * 1.2 - d.v * H * 0.3 * f,
          y = -b.y + d.v * H;
        ctx.moveTo(x, y);
        ctx.lineTo(x - l * 0.3 * f, y + l);
      }
      ctx.stroke();
      ctx.lineCap = 'butt';
    }
    this.waves(ctx, this.sea1, -b.x, W, tide - sea * 0.43 + wave(0), sea * 1.12, this.sea * 0.16, -f * 0.03 * Math.cos(this.sea * 3.4));
  }
}
