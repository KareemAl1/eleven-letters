// node tools/others.mjs [url] : the same page in Firefox and in Safari's engine, on a desktop and on a phone
import { firefox, webkit } from 'playwright-core';
import { mkdirSync, readdirSync, existsSync } from 'node:fs';
const url = (process.argv[2] || 'http://localhost:4351/') + '?test',
  sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// the browsers another Playwright put on this computer will do as well
const own = (kind, file) => { const d = `${process.env.LOCALAPPDATA}/ms-playwright`; if (!existsSync(d) || existsSync(kind.executablePath())) return {}; const f = readdirSync(d).filter((x) => x.startsWith(kind.name() + '-')).sort().pop(); return f ? { executablePath: `${d}/${f}/${file}` } : {}; };
mkdirSync('shots/v', { recursive: true });
await Promise.all([['firefox', firefox, 'firefox/firefox.exe'], ['webkit', webkit, 'Playwright.exe']].map(async ([name, kind, file]) => {
  const b = await kind.launch({ headless: true, ...own(kind, file) }).catch((e) => console.log(name, 'not here:', e.message.split('\n')[0]));
  if (!b) return;
  for (const [size, o] of [['desktop', { viewport: { width: 1440, height: 810 } }], ['phone', { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true }]]) {
    const c = await b.newContext(o), p = await c.newPage(), bad = [];
    p.on('pageerror', (e) => bad.push(String(e))); p.on('console', (m) => m.type() === 'error' && bad.push(m.text()));
    await p.goto(url); await sleep(3500);
    await p.screenshot({ path: `shots/v/s-${name}-${size}-1.jpg`, type: 'jpeg', quality: 80 });
    const fps = await p.evaluate(() => new Promise((r) => { let n = 0, t0; wallTest.go(4); const f = (t) => { t0 ??= t; n++; t - t0 < 1500 ? requestAnimationFrame(f) : r(Math.round((n / (t - t0)) * 1000)); }; requestAnimationFrame(f); }));
    await sleep(900);
    const r = await p.evaluate(() => { const v = document.querySelector('.open video'); return { open: wallTest.open, hash: location.hash, film: v && [v.readyState, v.paused, +v.currentTime.toFixed(1)], wide: document.documentElement.scrollWidth - innerWidth }; });
    await p.screenshot({ path: `shots/v/s-${name}-${size}-2.jpg`, type: 'jpeg', quality: 80 });
    console.log(name, size, fps, 'a second', JSON.stringify(r), bad);
    await c.close();
  }
  await b.close();
}));
