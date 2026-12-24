// W. Giddy: a W on a turntable, with eight carved horses round it, each a step further into the same gallop. Flick it: a blur, then the lamp catches them in step and they run.
import { trace, fill, fall } from '../letters.js';
import { Spring, clamp, smooth } from '../spring.js';

const N = 8, // horses, and slots of the table
  FLASH = 20, // the lamp, times a second
  PACE = FLASH / N, // turns a second at which each horse is lit where the last one was
  TAU = Math.PI * 2,
  RED = '#c9351f',
  TOP = '#1c5a40',
  DARK = '#134730', // shadow on it
  RIM = '#103c2a',
  CREAM = '#fff1d6',
  // light to dark: coat, mane and tail, hooves
  COATS = [
    ['#fff6e2', '#f3dfb9', '#d9bb8a', '#a9844f'],
    ['#4a3a34', '#33272a', '#241b20', '#17111a'],
    ['#6b4a2c', '#53371f', '#3c2616', '#2a190f'],
  ],
  // where the back, the head and the four legs are in each of the eight steps: traced from Muybridge's pictures of the mare Annie G. for Giddy (tools/carve there), thousandths of her length
  STEPS =
    'dDfqcWexnnzKsKtiSctAVrpnRambV+kaWKijSctATkodOPoVRlkoQ8i4g4rtfXoXfQjCbXi4aGkEg4rteGpTbhkpXug8XRfRcrgGcYfCnEzXr5t2SEtcV8qzVblgZ1jKbOh5SEtcVYqIRumQWQkKXiiyg6r+feoljvlahgiOf2hwg6r+e0o8dfjyZWj/YKlPcnfjcwe4nvyor+sxSAs5UwpGWOj+Z8fUbXeGSAs5V8qWVMlEaLk1bojphir0hHoLmQmym8i8mnhPhir0fwonhjjmduizcwkPdGekdOeppDx2sdrdSer6UdnrQdkKRRfPSreASer6VFoBWWi2aufgcIeRiUrljNoBnfk3qEh7rihCiUrlgnoVlomjkCi/iniBdueDdueWqVxetIq0THraQfnhMMkYI4fmJ3eATHraUkm9QNj6R+fPTYeAjKrSj6nsmujKpbfxqyetjKrSjRnnoknFpFjOothid+eEeBd8rAxStfqsTXrbQ9nZL0l+H+izGIjITXrbQlnpMKksJrfrKmeDjqq4g/oWgtjCg3fJiKeAjqq4khnTpQk4sCiJtihSdyeSdtdwqkxZtRrCTLroSCnFMunWK6isJEiXTLroQ3njLxmBIPifGwjojJqsgGopc/kUYhflZXeFjJqsh2nQkMiemOfJnheAdcezc7eJpHyKsssKS1sKUBnoOvm9QuiYPqg1S1sKSfneNSomLOkEJcjdh1rFfMoic4jvYAigWXjCh1rFfloLd+jHdafJeteA',
  AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

// ---- a horse is carved from tubes with six or four sides that run along her bones
const mix = (a, b, t) => a + (b - a) * t;
function carve(k) {
  const at = (i) => (AZ.indexOf(STEPS[k * 96 + 2 * i]) * 64 + AZ.indexOf(STEPS[k * 96 + 2 * i + 1])) / 2400 - 0.8,
    [rx, ry, fx, fy, px, py, nx, ny] = Array.from({ length: 8 }, (_, i) => at(i)),
    blocks = [],
    // stations: x, y, z, how far it goes up from there, down, and to the sides
    tube = (coat, sides, list) => {
      const rings = list.map(([x, y, z, up, low, wide], i) => {
        const [a, b] = [list[Math.max(0, i - 1)], list[Math.min(list.length - 1, i + 1)]],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
          [ux, uy] = [(a[1] - b[1]) / l, (b[0] - a[0]) / l],
          p = (v, s) => [x + ux * v, y + uy * v, z + s * wide];
        return sides === 6 ? [p(up, 0), p(up * 0.42, 1), p(-low * 0.42, 1), p(-low, 0), p(-low * 0.42, -1), p(up * 0.42, -1)] : [p(up, 0), p(0, 1), p(-low, 0), p(0, -1)];
      });
      for (let i = 1; i < rings.length; i++) {
        const [a, b] = [rings[i - 1], rings[i]],
          faces = a.map((p, j) => [p, a[(j + 1) % sides], b[(j + 1) % sides], b[j]]);
        if (i === 1) faces.push([...a].reverse());
        if (i === rings.length - 1) faces.push(b);
        const mid = [0, 1, 2].map((c) => [...a, ...b].reduce((s, p) => s + p[c], 0) / (2 * sides));
        blocks.push({
          mid,
          coat,
          faces: faces.map((o) => {
            // which way it looks: out
            const [u, v] = [[0, 1, 2].map((c) => o[2][c] - o[0][c]), [0, 1, 2].map((c) => o[3][c] - o[1][c])],
              n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
              l = Math.hypot(...n) || 1,
              out = n.reduce((s, c, i) => s + c * (o[0][i] + o[2][i] - 2 * mid[i]), 0) < 0 ? -1 : 1;
            return [out < 0 ? [...o].reverse() : o, ...n.map((c) => (c * out) / l)]; // all of them the same way round
          }),
        });
      }
    };
  // trunk
  tube(
    0,
    6,
    [
      [-0.365, 0.4, 0.3, 0.035],
      [-0.31, 0.44, 0.288, 0.074],
      [-0.17, 0.44, 0.296, 0.078],
      [0.05, 0.45, 0.25, 0.083],
      [0.15, 0.45, 0.27, 0.062],
      [0.215, 0.385, 0.32, 0.026],
    ].map(([x, top, low, w]) => {
      const u = smooth((x + 0.3) / 0.4),
        c = (top + low) / 2;
      return [x + mix(rx, fx, u), c + mix(ry, fy, u), 0, top - c, c - low, w];
    }),
  );
  // neck, head, mane, tail
  const [bx, by] = [0.1 + fx, 0.39 + fy],
    n = (t, off) => [mix(bx, px, t) - 0.01, mix(by, py, t) + off],
    h = (t) => [mix(px, nx, t), mix(py, ny, t)];
  tube(0, 6, [
    [...n(0, 0), 0, 0.09, 0.1, 0.052],
    [...n(0.5, 0.012), 0, 0.06, 0.06, 0.034],
    [...n(0.95, 0), 0, 0.04, 0.036, 0.026],
  ]);
  tube(0, 6, [
    [...h(-0.12), 0, 0.03, 0.026, 0.024],
    [...h(0.22), 0, 0.034, 0.044, 0.028],
    [...h(0.7), 0, 0.024, 0.022, 0.018],
    [...h(1.05), 0, 0.02, 0.02, 0.014],
  ]);
  tube(1, 4, [
    [...n(-0.1, 0.07), 0, 0.012, 0.03, 0.014],
    [...n(0.3, 0.075), 0, 0.034, 0.03, 0.016],
    [...n(0.75, 0.062), 0, 0.036, 0.03, 0.016],
    [px + 0.012, py + 0.034, 0, 0.022, 0.02, 0.012],
  ]);
  for (const s of [1, -1])
    tube(0, 4, [
      [px + 0.004, py + 0.02, 0.014 * s, 0.013, 0.013, 0.008],
      [px - 0.012, py + 0.075, 0.018 * s, 0.003, 0.003, 0.003],
    ]);
  const [dx, dy] = [rx - 0.35, ry + 0.41];
  tube(
    1,
    4,
    [0, 0.25, 0.6, 1].map((u, i) => [
      dx - 0.25 * u,
      dy + 0.05 * Math.sin(3 * u) - 0.05 * u * u + 0.03 * u * Math.sin(TAU * (k / N - u / 2) + 1),
      0,
      ...[0.016, 0.034, 0.036, 0.003].flatMap((r, j) => (j === i ? [r, r, r * 0.8] : [])),
    ]),
  );
  // legs: hind near, hind far, fore near, fore far
  for (let l = 0; l < 4; l++) {
    const fore = l > 1,
      s = l % 2 ? -1 : 1,
      j = (i, z) => [at(8 + l * 10 + 2 * i), at(9 + l * 10 + 2 * i), z * s],
      [top, mid, knee, fet, toe] = [j(0, 0.042), j(1, 0.05), j(2, 0.037), j(3, 0.032), j(4, 0.03)],
      half = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
    tube(
      0,
      4,
      fore
        ? [
            [...top, 0.055, 0.055, 0.034],
            [...mid, 0.033, 0.036, 0.03],
            [...knee, 0.018, 0.018, 0.018],
            [...half(knee, fet, 0.3), 0.013, 0.013, 0.013],
            [...fet, 0.014, 0.015, 0.014],
          ]
        : [
            [...top, 0.078, 0.078, 0.04],
            [...mid, 0.042, 0.05, 0.033],
            [...knee, 0.02, 0.022, 0.019],
            [...half(knee, fet, 0.3), 0.014, 0.014, 0.013],
            [...fet, 0.014, 0.016, 0.014],
          ],
    );
    tube(2, 4, [
      [...fet, 0.013, 0.014, 0.013],
      [...half(fet, toe, 0.55), 0.015, 0.016, 0.015],
      [...toe, 0.02, 0.022, 0.02],
    ]);
  }
  return blocks;
}

// how much of the last pictures is still seen when the next one comes. Nothing, if each horse lands where the last one was; the further they miss, the more
const linger = (slots) => 0.9 * smooth((Math.abs(slots - Math.round(slots)) - 0.03) / 0.11),
  calm = () => document.documentElement.dataset.motion === 'calm',
  sheet = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { alpha: false });

export default class Table {
  static sounds = (kit) => ({
    // the table on its bearing, k: how fast. It dies away by itself when nobody asks for it any more
    turn(k) {
      const { ac, loops } = kit;
      if (!loops.table) {
        const s = ac.createBufferSource(),
          b = ac.createBiquadFilter(),
          g = ac.createGain();
        s.buffer = kit.noise;
        s.loop = true;
        b.type = 'bandpass';
        b.Q.value = 0.9;
        g.gain.value = 0;
        s.connect(b).connect(g).connect(kit.out);
        s.start();
        loops.table = { b, g };
      }
      const { b, g } = loops.table,
        t = ac.currentTime;
      g.gain.cancelScheduledValues(t);
      g.gain.setTargetAtTime(0.11 * k, t, 0.05);
      g.gain.setTargetAtTime(0, t + 0.2, 0.08);
      b.frequency.setTargetAtTime(150 + 330 * k, t, 0.08);
    },
    slot(v) {
      if (kit.every('slot', 42)) kit.puff({ f: 1700, d: 0.012, v: 0.05 + 0.07 * v, q: 4 });
    },
    lit() {
      kit.puff({ f: 2500, d: 0.014, v: 0.16, q: 4 });
      kit.tone({ f: 392, d: 0.12, v: 0.05, type: 'triangle' });
      kit.tone({ f: 587, d: 0.3, v: 0.05, type: 'triangle', at: 0.07 });
    },
    hoof(i) {
      kit.puff({ f: [620, 700, 820, 980][i], to: 420, d: 0.03, v: 0.13, q: 3 });
      kit.tone({ f: [150, 165, 185, 210][i], to: 90, d: 0.05, v: 0.07 });
    },
  });
  hint = 'Flick the table';
  constructor(io) {
    this.io = io;
    this.turns = 0.5 / N; // two horses in front, one for each foot
    this.v = 0; // turns a second, to the right in front
    this.sense = 1; // which way round the horses stand
    this.lamp = 0; // on the way to the next flash
    this.motor = 0; // seconds for which it still drives
    this.pull = this.want = 0; // the hand
    this.rush = this.dark = this.beat = this.blur = this.many = 0;
    this.now = { turns: this.turns, keep: 0, place: -1 };
    this.last = this.turns; // painted crisp
    this.kept = [];
    this.lean = new Spring(0, 170, 9);
  }
  // sizes in a box of this size
  form(w, h) {
    if (this.f?.w === w && this.f.h === h) return this.f;
    const rx = w * 0.5,
      ry = Math.min(w * 0.115, h * 0.12),
      rim = Math.min(w * 0.06, h * 0.06),
      cy = h - rim - ry,
      sin = ry / rx,
      R = rx * 0.84,
      q = Math.min(w * 0.36, h * 0.34);
    this.f = { w, h, cx: w / 2, cy, rx, ry, rim, R, q, sin, cos: Math.sqrt(1 - sin * sin), ...letter(w, cy + ry * 0.1), up: Math.max(0, cy - R * sin - q * 0.72) };
    return this.f;
  }
  down(x) {
    this.held = true;
    this.x = x;
    this.pull = this.want = this.motor = 0;
    this.show = this.lit = false;
    return true;
  }
  move(x, y, b) {
    if (this.held) this.pull += (x - this.x) / (TAU * this.form(b.w, b.h).R);
    this.x = x;
  }
  up() {
    this.held = false;
    if (Math.abs(this.v) > 0.28 && !calm()) this.drive(this.v, 5.2);
  }
  // a passing hand takes the table along a little, a quick one sets it off. Both without a sound
  brush(x, y, vx, vy, b) {
    if (this.held || calm() || (this.motor && !this.show)) return;
    const v = clamp(vx / (TAU * this.form(b.w, b.h).R), -2, 2);
    if (!this.v) this.show = true;
    if (Math.abs(v) > Math.abs(this.v)) this.v += (v - this.v) * 0.3;
    if (Math.abs(this.v) < 0.6 || this.motor) return;
    this.show = true;
    this.drive(this.v, 4);
  }
  tap() {
    if (calm()) return;
    this.v += (this.v < 0 ? -1 : 1) * 0.6;
    this.drive(this.v, 5.2);
  }
  demo() {
    if (this.held || this.motor) return;
    this.show = true;
    this.drive(1, 3.2);
  }
  // any decent flick will do: a small motor takes it from there
  drive(way, secs) {
    this.way = Math.sign(way);
    this.motor = secs;
    this.lit = false;
  }
  say(name, ...a) {
    if (!this.show) this.io.sound(name, ...a);
  }
  grip(b) {
    const { cx, cy, q } = this.form(b.w, b.h);
    return [cx, cy - q * 0.15, Math.min(b.w * 0.5, b.h * 0.42)];
  }
  step(dt) {
    const was = this.v,
      before = Math.floor(this.turns * N);
    if (this.held) {
      // it follows the hand; a hand that only rests on it lets it slip through while it slows
      this.want += (this.pull / dt - this.want) * (1 - Math.exp(-dt / 0.03));
      this.pull = 0;
      const d = clamp(this.want, -4, 4) - this.v,
        most = (Math.abs(this.want) < Math.abs(this.v) ? 8 : 60) * dt;
      this.v += clamp(d, -most, most);
      if (Math.abs(this.v) < 0.004 && Math.abs(this.want) < 0.004) this.v = this.want = 0;
    } else if (this.motor > 0) {
      this.v += clamp(this.way * PACE - this.v, -2.1 * dt, 2.1 * dt);
      if (this.lit) this.motor = Math.max(0, this.motor - dt);
    } else if (Math.abs(this.v) > 0.18) {
      this.lit = false;
      this.v -= Math.sign(this.v) * (calm() ? 6 : 1.4) * dt;
    } else {
      // the last bit of the way to its place
      if (this.stop === undefined) this.stop = (Math.round(this.turns * N + this.v * 2.2 - 0.5) + 0.5) / N;
      for (let n = Math.ceil(dt / 0.006), h = dt / n; n--;) {
        this.v += (30 * (this.stop - this.turns) - 11 * this.v) * h;
        this.turns += this.v * h;
      }
      if (Math.abs(this.v) < 0.002 && Math.abs(this.stop - this.turns) < 2e-4) ((this.turns = this.stop), (this.v = 0));
    }
    if (this.stop === undefined || this.held || this.motor > 0 || Math.abs(this.v) > 0.18) {
      this.stop = undefined;
      this.turns += this.v * dt;
    }
    this.shine(dt);
    if (Math.floor(this.turns * N) !== before && this.slots < 0.6) this.say('slot', this.slots);
    if (this.v) this.say('turn', Math.min(1, this.slots));
    // the letter is heavy and stays behind for a moment
    if (!calm()) this.lean.v -= (this.v - was) * 0.36;
    this.lean.x = clamp(this.lean.x, -0.09, 0.09);
    const leans = this.lean.step(dt);
    return !!(this.v || this.motor > 0 || leans || this.rush > 0.045);
  }
  // What the light shows. Steady light on a slow table; the faster it gets the more runs together, until the lamp begins to flash and only the flashes count
  shine(dt) {
    const k = (this.slots = Math.abs(this.v) / PACE);
    if (k > 0.5 && Math.sign(this.v) !== this.sense) this.sense *= -1; // nobody can see them change places in the blur
    this.rush = Math.max(k, this.rush * Math.exp(-3 * dt)); // a table that is shaken stays a blur also where it turns round, or it would flicker
    this.lamp += dt * FLASH;
    const flash = this.lamp >= 1;
    this.lamp %= 1;
    this.dark += dt;
    this.blur = this.now.keep ? this.blur + dt : 0;
    if (this.rush < 0.045) {
      if (this.now.keep || this.now.turns !== this.turns) this.picture(this.turns, 0);
      return;
    }
    if (this.rush < 0.13) {
      if (this.dark > 0.024) this.picture(this.turns, Math.exp(-this.dark / (0.17 * smooth((this.rush - 0.045) / 0.03) + 1e-4)));
      return;
    }
    const soft = this.now.keep && this.blur < 0.4, // a blur stays one for a while, however fast somebody taps: nothing here may flicker
      step = !soft && this.motor > 0 && this.v === this.way * PACE;
    // a blur begins with a dozen pictures in a row, or the horses as they stood would show in it for long
    if (!flash && !step && this.many < 12 && this.dark > 0.012) return this.picture(this.turns, 0.9);
    if (!flash) return;
    let at = this.turns - (this.v * this.lamp) / FLASH,
      place = -1;
    if (step) {
      // they drift into their places, and there they stay
      const slot = Math.round(at * N - 0.5),
        miss = at * N - 0.5 - slot,
        by = Math.abs(miss) < 0.004 ? miss : miss * 0.3;
      this.turns -= by / N;
      at -= by / N;
      if (by === miss) place = ((slot % N) + N) % N;
      if (!this.lit) {
        this.lit = true;
        this.say('lit');
        if (!this.show) this.io.read('They run, and not one of them moves');
      }
      this.beat = (this.beat + 1) % N;
      const hoof = [2, 3, 4, 6].indexOf(this.beat);
      if (hoof >= 0) this.say('hoof', hoof);
    }
    this.picture(at, soft || k < this.rush * 0.97 ? 0.9 : linger(k), place);
  }
  // the next picture: the table at this moment, how much of the last ones stays, and which of the eight it is, in step
  picture(turns, keep, place = -1) {
    this.next = this.now = { turns, keep, place };
    this.many = keep ? this.many + 1 : 0; // since the last crisp one
    this.dark = 0;
  }
  // Crisp, it is painted where it stands. Everything else is put together on a sheet, and only when there is a new picture; until then the sheet is copied, which costs next to nothing
  draw(ctx, b) {
    const f = this.form(b.w, b.h),
      { turns, keep, place } = this.now,
      fresh = this.next;
    this.next = null;
    if (place < 0) this.kept = [];
    if (place < 0 && keep < 0.02) {
      this.page = this.spare = null;
      this.last = turns;
      this.paint(ctx, b, turns);
      return this.sway(ctx, b);
    }
    const t = ctx.getTransform(),
      left = b.w * 0.05,
      s = fall(b.w, b.h),
      [x, y] = [Math.floor(t.e - left * t.a), Math.floor(t.f)],
      [w, h] = [Math.ceil((b.w + 2 * left + s) * t.a) + 2, Math.ceil((b.h + s) * t.a) + 2],
      top = Math.max(0, Math.floor(f.up * t.a) - 2), // nothing goes round above this
      size = [w, h, t.a, t.e - x, t.f - y, b.w].join(),
      make = (g, at = turns) => {
        const from = g.whole ? top : 0;
        g.whole = true;
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.save();
        g.beginPath();
        g.rect(0, from, w, h);
        g.clip();
        g.fillStyle = b.ground;
        g.fillRect(0, from, w, h);
        g.setTransform(t.a, 0, 0, t.a, t.e - x, t.f - y);
        this.paint(g, b, at);
        g.restore();
        return g;
      };
    if (size !== this.size) {
      const old = this.page,
        was = this.top;
      this.size = size;
      this.top = top;
      this.kept = [];
      this.page = this.spare = null;
      // what is left of the last pictures comes along into the new size
      if (place < 0 && old) (this.page = sheet(w, h)).drawImage(old.canvas, 0, was, old.canvas.width, old.canvas.height - was, 0, top, w, h - top);
    }
    if (place >= 0) this.page = this.kept[place] ??= make(sheet(w, h));
    else if (fresh || !this.page?.whole) {
      const p = (this.page ??= make(sheet(w, h), this.last)),
        g = (this.spare = make(this.spare ?? sheet(w, h)));
      p.setTransform(1, 0, 0, 1, 0, 0);
      if (!p.whole && top) p.drawImage(g.canvas, 0, 0, w, top, 0, 0, w, top);
      p.whole = true;
      p.globalAlpha = 1 - (fresh ? keep : 0.97);
      p.drawImage(g.canvas, 0, top, w, h - top, 0, top, w, h - top);
      p.globalAlpha = 1;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.page.canvas, x, y);
    ctx.setTransform(t);
    this.sway(ctx, b);
  }
  // the letter is heavy: its arms stay behind when the table starts and swing on when it stops
  sway(ctx, b) {
    const { W } = this.f,
      s = fall(b.w, b.h),
      l = this.lean.x,
      t = ctx.getTransform(),
      up = (Math.floor(t.f + this.f.up * t.a) - t.f) / t.a, // on a whole dot, or the seam shows
      edge = [-b.w * 0.05, -2, b.w * 1.1 + s, up + 2];
    if (!l || up <= 0) return;
    // the sides are cut into eight and bend with the height
    const bent = W.map((o) =>
      o.flatMap(([x, y], i) => {
        const [u, v] = o[(i + 1) % o.length];
        return Array.from({ length: 8 }, (_, j) => {
          const q = y + ((v - y) * j) / 8;
          return [x + ((u - x) * j) / 8 + l * (Math.max(0, up - q) ** 2 / up), q];
        });
      }),
    );
    ctx.save();
    ctx.beginPath();
    ctx.rect(...edge);
    ctx.clip();
    ctx.fillStyle = b.ground;
    ctx.fillRect(...edge);
    fill(ctx, bent, b.shade, s, s * 0.6);
    fill(ctx, bent, RED);
    ctx.restore();
  }
  paint(ctx, b, turns) {
    const { cx, cy, rx, ry, rim, W } = this.f,
      s = fall(b.w, b.h),
      slab = (x, y) => {
        ctx.moveTo(x + cx + rx, y + cy);
        ctx.ellipse(x + cx, y + cy, rx, ry, 0, 0, Math.PI, true);
        ctx.lineTo(x + cx - rx, y + cy + rim);
        ctx.ellipse(x + cx, y + cy + rim, rx, ry, 0, Math.PI, 0, true);
        ctx.closePath();
      },
      disc = (k) => (ctx.beginPath(), ctx.ellipse(cx, cy, rx * k, ry * k, 0, 0, TAU));
    ctx.fillStyle = b.shade;
    ctx.beginPath();
    trace(ctx, W, s, s * 0.6);
    slab(s, s * 0.6);
    ctx.fill();
    ctx.fillStyle = RIM;
    ctx.beginPath();
    slab(0, 0);
    ctx.fill();
    ctx.fillStyle = TOP;
    disc(1);
    ctx.fill();
    ctx.strokeStyle = CREAM;
    ctx.lineWidth = b.w * 0.008;
    disc(0.95);
    ctx.stroke();
    this.ring(ctx, turns, false);
    fill(ctx, W, RED);
    this.ring(ctx, turns, true);
  }
  // half of what goes round at one moment
  ring(ctx, turns, front) {
    const { cx, cy, rx, ry, rim, R, q, sin, cos, feet, foot } = this.f,
      all = [];
    if (front) {
      ctx.fillStyle = CREAM;
      ctx.beginPath();
      for (let i = 0; i < 2 * N; i++) {
        const a = (i / (2 * N) + turns) * TAU,
          c = Math.cos(a);
        if (c < 0.05) continue;
        const x = cx + rx * Math.sin(a),
          y = cy + ry * c + rim / 2;
        ctx.moveTo(x, y - rim * 0.34);
        ctx.lineTo(x + rim * 0.24 * c, y);
        ctx.lineTo(x, y + rim * 0.34);
        ctx.lineTo(x - rim * 0.24 * c, y);
      }
      ctx.fill();
    }
    for (let i = 0; i < N; i++) {
      const a = (i / N + turns) * TAU;
      if (Math.cos(a) > 0 === front) all.push([Math.cos(a), Math.sin(a), (((-i * this.sense) % N) + N) % N]);
    }
    all.sort((a, b) => a[0] - b[0]);
    // the shadows on the table, a little to the right
    ctx.fillStyle = DARK;
    ctx.beginPath();
    if (!front) for (const x of feet) [x, x + foot, x + foot + ry * 0.9, x + ry * 0.9].forEach((x, i) => ctx[i ? 'lineTo' : 'moveTo'](x, cy + ry * (i < 2 ? 0.1 : -0.45)));
    for (const [c, s] of all)
      for (let i = 0; i < 12; i++) {
        const x = 0.3 * Math.cos((i * TAU) / 12) - 0.03,
          z = 0.075 * Math.sin((i * TAU) / 12);
        ctx[i ? 'lineTo' : 'moveTo'](cx + R * s + q * (x * c + z * s + 0.08), cy + (R * c + q * (z * c - x * s - 0.04)) * sin);
      }
    ctx.fill();
    // from back to front. Neighbours of one colour are filled together, that is half the work
    let colour = null;
    ctx.beginPath();
    const flush = (next) => {
      if (next === colour) return;
      if (colour) ((ctx.fillStyle = colour), ctx.fill(), ctx.beginPath());
      colour = next;
    };
    for (const [c, s, k] of all) {
      const order = (HERD[k] ??= carve(k)).map((o) => [o.mid[1] * sin + (o.mid[2] * c - o.mid[0] * s) * cos, o]).sort((p, r) => p[0] - r[0]);
      for (const [, { faces, coat }] of order) {
        const tones = [[], [], [], []];
        for (const f of faces) {
          const [, nx, ny, nz] = f,
            X = nx * c + nz * s,
            Z = nz * c - nx * s,
            lit = -0.42 * X + 0.8 * ny + 0.43 * Z;
          if (ny * sin + Z * cos > 0) tones[lit > 0.62 ? 0 : lit > 0.22 ? 1 : lit > -0.25 ? 2 : 3].push(f[0]);
        }
        const from = Math.max(0, COATS[coat].indexOf(colour)); // the colour we have goes first
        for (let i = 0; i < 4; i++) {
          const t = (from + i) % 4;
          for (const o of tones[t]) {
            flush(COATS[coat][t]);
            o.forEach(([x, y, z], j) => ctx[j ? 'lineTo' : 'moveTo'](cx + R * s + q * (x * c + z * s), cy + (R * c + q * (z * c - x * s)) * sin - q * y * cos));
          }
        }
      }
    }
    flush();
  }
}
const HERD = [];
// a W whose feet stand close enough together for the table
function letter(w, h) {
  const t = Math.min(w * 0.225, h * 0.25),
    foot = t * 0.92,
    mid = w / 2,
    fl = w * 0.285 - foot / 2,
    fr = fl + foot,
    peak = h * 0.15,
    top = t * 0.42, // half the width of the middle one at its top
    s = (mid - top - fl - foot * 0.02) / (h - peak), // how the inner strokes lean
    outer = (y) => t + (fl * y) / h + (foot - t) * 0.1 * (y / h),
    inner = (y) => fl + s * (h - y);
  let a = 0,
    b = h;
  for (let i = 0; i < 30; i++) outer((a + b) / 2) < inner((a + b) / 2) ? (a = (a + b) / 2) : (b = (a + b) / 2);
  const half = [
      [0, 0],
      [t, 0],
      [outer(a), a],
      [mid - top, peak],
    ],
    feet = [
      [fr, h],
      [fl, h],
    ],
    flip = (p) => p.map(([x, y]) => [w - x, y]).reverse();
  return { W: [[...half, ...flip(half), ...flip(feet), [mid, h - (mid - fr) / s], ...feet]], feet: [fl, w - fr], foot };
}
