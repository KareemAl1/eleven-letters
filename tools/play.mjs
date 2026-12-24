// node tools/play.mjs <outdir> : every letter in somebody's hand, one picture each
import { chromium } from 'playwright-core';
const out = process.argv[2],
  url = process.argv[3] || 'http://localhost:4351/',
  W = 1440,
  H = 810,
  b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] }),
  ids = ['taut', 'shy', 'storm', 'trivialab', 'dollop', 'hum', 'noon', 'fib', 'giddy', 'work', 'hello'],
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
  errs = new Set();
const at = (p, i, u, v) => p.evaluate(([i, u, v]) => { const c = wallTest.cells[i]; return [c.x + c.b.x + u * c.b.w, 52 + c.y + c.b.y + v * c.b.h]; }, [i, u, v]);
const drag = async (p, i, pts, ms = 300, hold) => {
  const q = [];
  for (const [u, v] of pts) q.push(await at(p, i, u, v));
  await p.mouse.move(...q[0]);
  await p.mouse.down();
  for (let k = 1; k < q.length; k++) for (let j = 1; j <= 8; j++) await p.mouse.move(q[k - 1][0] + ((q[k][0] - q[k - 1][0]) * j) / 8, q[k - 1][1] + ((q[k][1] - q[k - 1][1]) * j) / 8), await sleep(ms / 8);
  if (hold) await sleep(hold);
};
const how = {
  0: (p) => drag(p, 0, [[0.16, 0.7], [0.75, 0.8]], 400, 100),
  1: async (p) => (await drag(p, 1, [[0.2, 0.85], [0.5, 0.66], [0.75, 0.8], [0.5, 0.2]], 260)),
  2: (p) => drag(p, 2, [...Array(44)].map((_, k) => [0.5 + 0.2 * Math.cos(k * 0.9), 0.3 + 0.17 * Math.sin(k * 0.9)]), 60),
  3: (p) => drag(p, 3, [[0.1, 0.1], [0.9, 0.1], [0.1, 0.5], [0.9, 0.5]], 200),
  4: (p) => drag(p, 4, [[0.1, 0.1], [0.12, 0.35], [0.3, 0.5], [0.75, 0.55]], 260, 250),
  5: (p) => drag(p, 5, [[0.3, 0.5], [0.31, 0.5]], 100, 900),
  6: (p) => drag(p, 6, [[0.065, 0.075], [0.6, 0.5], [1.02, 0.12]], 350, 500),
  7: async (p) => (await drag(p, 7, [[0.15, 0.03], [0.16, 0.04]], 60), await p.mouse.up(), await sleep(400)),
  8: async (p) => (await drag(p, 8, [[0.2, 0.85], [0.9, 0.85]], 140), await p.mouse.up(), await sleep(1500)),
  9: async (p) => { for (const q of [[0.9, 0.9], [0.8, 0.45], [0.15, 0.7], [0.4, 0.05]]) { const a = await at(p, 9, ...q); await p.mouse.move(...a); await p.mouse.down(); await sleep(50); await p.mouse.up(); await sleep(260); } },
  10: async (p) => { const a = await at(p, 10, 0.1, 0.5); await p.mouse.move(...a); await p.mouse.down(); await sleep(60); await p.mouse.up(); await sleep(1500); },
};
const one = async (i) => {
  const p = await b.newPage({ viewport: { width: W, height: H } });
  p.on('pageerror', (e) => errs.add(i + ' ' + e));
  await p.goto(`${url}?test#${ids[i]}`);
  await sleep(1200);
  await how[i](p);
  await p.screenshot({ path: `${out}/s${String(i + 1).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 86 });
  await p.close();
};
for (const set of [[0, 1, 2, 3], [4, 5, 6, 7], [8, 9, 10]]) await Promise.all(set.map((i) => one(i).catch((e) => errs.add(i + ' ' + e.message.slice(0, 200)))));
// halfway through opening
const p = await b.newPage({ viewport: { width: W, height: H } });
await p.goto(url + '?test');
await sleep(2500);
await p.evaluate(() => { const s = wallTest; scrollTo(0, 0); });
await p.mouse.click(1000, 200);
await sleep(170);
await p.screenshot({ path: `${out}/s12.jpg`, type: 'jpeg', quality: 86 });
console.log('errors', [...errs]);
await b.close();
