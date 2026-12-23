// node tools/backlog.mjs [size] [url] : frames can look on time while the drawing queue grows behind them. This films the page without the card and counts the pictures that really reach the screen
import { chromium } from 'playwright-core';
const [size = '2560x1300@1.5', url = 'http://localhost:4351/'] = process.argv.slice(2),
  [, w, h, d] = size.match(/(\d+)x(\d+)@([\d.]+)/).map(Number),
  b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-gl=angle', '--use-angle=d3d11-warp-webgl', '--disable-gpu-compositing', '--disable-gpu-rasterization'] }),
  p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: d }),
  c = await p.context().newCDPSession(p),
  sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await p.goto(url + '?test');
await sleep(2500);
let n = 0,
  last = 0,
  worst = 0;
c.on('Page.screencastFrame', (e) => {
  c.send('Page.screencastFrameAck', { sessionId: e.sessionId }).catch(() => {});
  n++;
  const t = e.metadata.timestamp * 1000;
  if (last) worst = Math.max(worst, t - last);
  last = t;
});
await c.send('Page.startScreencast', { format: 'jpeg', quality: 20, maxWidth: 320, maxHeight: 200 });
const part = async (name, act, ms) => {
  n = worst = last = 0;
  const t = performance.now();
  await act();
  const spent = performance.now() - t,
    t1 = performance.now();
  await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  console.log(name.padEnd(14), `${Math.round((1000 * n) / spent)} pictures a second, longest gap ${Math.round(worst)} ms, answers after ${Math.round(performance.now() - t1)} ms`);
};
await part('hover', async () => { for (let i = 0; i < 90; i++) await p.mouse.move(w * (0.05 + (0.9 * i) / 90), h * 0.3), await sleep(16); });
await part('open Trivialab', async () => (await p.mouse.click(w * 0.6, h * 0.3), await sleep(1300)));
await part('next, next', async () => (await p.keyboard.press('ArrowRight'), await sleep(900), await p.keyboard.press('ArrowRight'), await sleep(900)));
await part('back', async () => (await p.keyboard.press('Escape'), await sleep(1300)));
await b.close();
