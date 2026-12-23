// node tools/steady.mjs [url] : on a slow computer pictures come late and unevenly. The rope has to stay a rope at any speed, by itself and on a page slowed down on purpose
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import Rope from '../src/toys/rope.js';
const url = (process.argv[2] || 'http://localhost:4351/') + '?test',
  far = (r) => Math.max(...['stem', 'arms'].flatMap((n) => [...r[n].x, ...r[n].y].map(Math.abs))),
  box = { x: 40, y: 40, w: 300, h: 300, right: 40, under: 60 };
let bad = 0;
const say = (ok, what) => (console.log(ok ? 'ok  ' : 'FAIL', what), ok || bad++);
for (const [name, dt] of Object.entries({ '240 a second': () => 1 / 240, '60 a second': () => 1 / 60, '30 a second': () => 1 / 30, 'as slow as it gets': () => 0.034, uneven: () => 0.002 + Math.random() * 0.032 })) {
  const r = new Rope({ sound() {}, read() {} }),
    run = (s, each) => {
      let most = 0;
      for (let t = 0; t < s;) {
        const d = dt();
        each?.(t);
        r.step(d);
        t += d;
        most = Math.max(most, far(r));
      }
      return most;
    };
  r.demo();
  const a = run(3);
  r.down(60, 150, box);
  const b = run(3, (t) => r.move(60 + 400 * Math.sin(t * 9), 150 + 300 * Math.cos(t * 7), box));
  r.up();
  run(6);
  say(a < 0.2 && b < 0.6 && far(r) < 0.01, `${name}: by itself it moves ${(a * 100).toFixed(0)}% of its height, pulled hard ${(b * 100).toFixed(0)}%, and comes to rest`);
}
mkdirSync('shots/steady', { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-gl=angle', '--use-angle=d3d11-warp-webgl', '--disable-gpu-compositing', '--disable-gpu-rasterization'] }),
  p = await b.newPage({ viewport: { width: 1920, height: 911 } }),
  cdp = await p.context().newCDPSession(p),
  wrong = [];
p.on('pageerror', (e) => wrong.push(String(e)));
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 12 });
await p.goto(url);
await p.waitForTimeout(7000);
await p.screenshot({ path: 'shots/steady/wall.png' });
const fps = await p.evaluate(
  () =>
    new Promise((done) => {
      let n = 0,
        t0;
      wallTest.go(1);
      const f = (t) => {
        t0 ??= t;
        n++;
        t - t0 < 3000 ? requestAnimationFrame(f) : done((n / (t - t0)) * 1000);
      };
      requestAnimationFrame(f);
    }),
);
await p.mouse.move(200, 480);
await p.mouse.down();
for (let i = 0; i < 12; i++) await p.mouse.move(200 + 30 * i, 480 + 60 * Math.sin(i));
await p.screenshot({ path: 'shots/steady/pulled.png' });
await p.mouse.up();
await p.waitForTimeout(6000);
await p.screenshot({ path: 'shots/steady/after.png' });
say(!wrong.length, `slowed down 12 times: ${fps.toFixed(0)} pictures a second, ${wrong.length ? wrong[0] : 'no errors'} (look at shots/steady)`);
await b.close();
process.exit(bad ? 1 : 0);
