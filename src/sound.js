// Every sound is made here, from noise and a few tones. Nothing plays before the first click, tap or key: browsers hold it back until then.
const KEY = 'letters-sound';
let ac,
  out,
  noise,
  on = true,
  loops = {};
try {
  on = localStorage.getItem(KEY) !== 'off';
} catch {}
export const isOn = () => on;
export function set(v) {
  on = v;
  try {
    localStorage.setItem(KEY, v ? 'on' : 'off');
  } catch {}
  if (ac) out.gain.setTargetAtTime(v ? LEVEL : 0, ac.currentTime, 0.05);
}
const LEVEL = 0.75;
export function start() {
  if (ac) return ac.state === 'suspended' && ac.resume();
  const C = window.AudioContext || window.webkitAudioContext;
  if (!C) return;
  ac = new C();
  out = ac.createGain();
  out.gain.value = on ? LEVEL : 0;
  const lim = ac.createDynamicsCompressor();
  lim.threshold.value = -16;
  lim.ratio.value = 8;
  out.connect(lim).connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
document.addEventListener('visibilitychange', () => ac && (document.hidden ? ac.suspend() : ac.resume()));
// a short burst of noise through a filter
function puff({ f = 1200, to = f, q = 1, a = 0.002, d = 0.08, v = 0.2, type = 'bandpass', at = 0 }) {
  const t = ac.currentTime + at,
    s = ac.createBufferSource(),
    b = ac.createBiquadFilter(),
    g = ac.createGain();
  s.buffer = noise;
  b.type = type;
  b.Q.value = q;
  b.frequency.setValueAtTime(f, t);
  b.frequency.exponentialRampToValueAtTime(to, t + d);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(v, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  s.connect(b).connect(g).connect(out);
  s.start(t, Math.random());
  s.stop(t + a + d + 0.02);
}
function tone({ f = 220, to = f, a = 0.003, d = 0.2, v = 0.12, type = 'sine', at = 0 }) {
  const t = ac.currentTime + at,
    o = ac.createOscillator(),
    g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(to, t + d);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(v, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + a + d + 0.02);
}
// a string: noise going round a short delay that swallows the top end
const strings = {};
function string(f, v) {
  if (!strings[f]) {
    const n = Math.round(ac.sampleRate / f),
      len = ac.sampleRate * 2.2,
      b = ac.createBuffer(1, len, ac.sampleRate),
      d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    for (let k = 0; k < 3; k++) for (let i = 1; i < n; i++) d[i] = 0.5 * (d[i] + d[i - 1]);
    for (let i = n; i < len; i++) d[i] = 0.4975 * (d[i - n] + d[i - n + 1 < i ? i - n + 1 : i - n]);
    strings[f] = b;
  }
  const s = ac.createBufferSource(),
    g = ac.createGain();
  s.buffer = strings[f];
  g.gain.value = v;
  s.connect(g).connect(out);
  s.start();
}
let last = {};
const every = (k, ms) => {
  const t = performance.now();
  if (t - (last[k] || 0) < ms) return false;
  last[k] = t;
  return true;
};
const NOTES = [130.81, 164.81, 196, 220, 261.63, 329.63, 392, 440, 523.25],
  play = {
    creak(k) {
      if (every('creak', 90 - 60 * k) && Math.random() < 0.25 + k * 0.6) puff({ f: 300 + 500 * k + Math.random() * 200, q: 9, d: 0.018, v: 0.1 + 0.32 * k });
    },
    twang() {
      tone({ f: 96, to: 70, d: 0.3, v: 0.2, type: 'triangle' });
      puff({ f: 700, to: 240, d: 0.12, v: 0.14 });
    },
    flip(i) {
      puff({ f: 1700 + (i % 5) * 130, to: 900, d: 0.045, v: 0.18, q: 2 });
      tone({ f: 420 + (i % 5) * 60, to: 300, d: 0.05, v: 0.05, type: 'triangle' });
    },
    click(i) {
      puff({ f: 2600, d: 0.014, v: 0.2, q: 3 });
      tone({ f: 170 + i * 20, d: 0.03, v: 0.08 });
    },
    slide(k) {
      puff({ f: 900 + 900 * k, d: 0.05, v: 0.1, q: 3 });
    },
    clack() {
      for (let i = 0; i < 4; i++) (puff({ f: 1500 - i * 220, d: 0.03, v: 0.22, q: 2.5, at: i * 0.028 }), tone({ f: 190 - i * 16, d: 0.05, v: 0.09, at: i * 0.028 }));
    },
    foam(v) {
      tone({ f: 120, to: 62, d: 0.13, v: 0.22 * v });
    },
    step(k) {
      tone({ f: 128 + 40 * k, to: 60, d: 0.09, v: 0.16 });
      puff({ f: 900, to: 400, d: 0.04, v: 0.08 });
    },
    lamp() {
      puff({ f: 3200, d: 0.012, v: 0.18, q: 4 });
      tone({ f: 116, d: 0.5, v: 0.03, type: 'sawtooth' });
    },
    caught() {
      tone({ f: 196, d: 0.16, v: 0.08, type: 'square' });
      tone({ f: 147, d: 0.34, v: 0.08, type: 'square', at: 0.15 });
    },
    hold(go) {
      if (go) {
        stop('hold');
        const o = ac.createOscillator(),
          g = ac.createGain(),
          t = ac.currentTime;
        o.type = 'triangle';
        o.frequency.setValueAtTime(196, t);
        o.frequency.exponentialRampToValueAtTime(392, t + 0.85);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.06, t + 0.1);
        o.connect(g).connect(out);
        o.start();
        loops.hold = { o, g };
        setTimeout(() => stop('hold'), 860);
      } else stop('hold');
    },
    lit(i) {
      [392, 494, 587, 784].forEach((f, k) => tone({ f: f * [1, 1.122, 0.891, 1.26][i], d: 0.7, v: 0.07, at: k * 0.05 }));
    },
    pluck(i, v) {
      if (every('p' + i, 70)) string(NOTES[i], 0.09 * v); // nine of them ring at once
    },
    bite() {
      for (let i = 0; i < 6; i++) puff({ f: 1300 + Math.random() * 2600, d: 0.02 + Math.random() * 0.03, v: 0.24, q: 1.4, at: i * 0.013 + Math.random() * 0.01 });
    },
    tick() {
      puff({ f: 2300, d: 0.012, v: 0.16, q: 5 });
    },
    rule() {
      for (let i = 0; i < 3; i++) puff({ f: 1900 - i * 200, d: 0.02, v: 0.2, q: 4, at: 0.05 + i * 0.11 });
    },
    pop() {
      tone({ f: 900, to: 1900, d: 0.035, v: 0.12 });
      puff({ f: 5200, to: 2500, d: 0.05, v: 0.14 });
    },
    dip() {
      tone({ f: 300, to: 760, d: 0.22, v: 0.06 });
    },
    // the storm is one long noise that follows the crank
    storm(k) {
      if (!loops.storm) {
        if (k < 0.02) return;
        const s = ac.createBufferSource(),
          b = ac.createBiquadFilter(),
          g = ac.createGain();
        s.buffer = noise;
        s.loop = true;
        b.type = 'bandpass';
        b.Q.value = 0.8;
        g.gain.value = 0;
        s.connect(b).connect(g).connect(out);
        s.start();
        loops.storm = { s, b, g };
      }
      const { b, g } = loops.storm,
        t = ac.currentTime;
      g.gain.setTargetAtTime(k < 0.02 ? 0 : 0.02 + 0.2 * k * k, t, 0.12);
      b.frequency.setTargetAtTime(260 + 900 * k + 160 * Math.sin(t * 1.7) * k, t, 0.2);
    },
  };
function stop(k) {
  const l = loops[k];
  if (!l) return;
  loops[k] = null;
  l.g.gain.setTargetAtTime(0, ac.currentTime, 0.03);
  l.o.stop(ac.currentTime + 0.2);
}
// a letter can bring its own sounds along: `static sounds = (kit) => ({ name(...a) {} })`
export const teach = (make) =>
  Object.assign(
    play,
    make({
      puff,
      tone,
      string,
      every,
      stop,
      loops,
      get ac() {
        return ac;
      },
      get out() {
        return out;
      },
      get noise() {
        return noise;
      },
    }),
  );
export function sound(name, ...a) {
  if (!ac || !on || ac.state !== 'running') return;
  play[name]?.(...a);
}
