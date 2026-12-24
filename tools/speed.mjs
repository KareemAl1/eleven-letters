// node tools/speed.mjs [size] [card|nocard] [url] : frames a second while somebody uses the page the ordinary way.
// In a real window beside the screen: without one Chrome counts too few
import { chromium } from 'playwright-core';
const [size = '1920x911@1', card = 'nocard', url = 'http://localhost:4351/'] = process.argv.slice(2),
  [, w, h, d] = size.match(/(\d+)x(\d+)@([\d.]+)/).map(Number),
  b = await chromium.launch({ channel: 'chrome', headless: false, args: ['--mute-audio', '--window-position=-6000,0', `--window-size=${w + 40},${h + 160}`, '--disable-features=CalculateNativeWinOcclusion', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', ...(card === 'card' ? ['--use-angle=d3d11', '--enable-gpu', '--disable-frame-rate-limit', '--disable-gpu-vsync'] : ['--use-gl=angle', '--use-angle=d3d11-warp-webgl', '--disable-gpu-compositing', '--disable-gpu-rasterization'])] }),
  p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: d }),
  errs = [],
  rows = [];
p.on('pageerror', (e) => errs.push(String(e)));
p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
await p.goto(url + '?test');
await p.evaluate(() => {
  window.F = [];
  const f = (t) => (F.push(t), requestAnimationFrame(f));
  requestAnimationFrame(f);
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
  part = async (name, act) => {
    await p.evaluate(() => (F.length = 0));
    await act();
    rows.push(await p.evaluate((name) => {
      const g = F.slice(1).map((t, i) => t - F[i]).sort((a, b) => a - b);
      return { name, fps: Math.round((1000 * g.length) / g.reduce((a, c) => a + c, 0)), slowest: Math.round(g.at(-1)), p95: Math.round(g[Math.floor(g.length * 0.95)]), dots: +wallTest.scale.toFixed(2), open: wallTest.open };
    }, name));
  },
  walk = async (pts, ms) => {
    for (let i = 1; i < pts.length; i++) for (let k = 1; k <= 14; k++) await p.mouse.move(...[0, 1].map((j) => pts[i - 1][j] + ((pts[i][j] - pts[i - 1][j]) * k) / 14)), await sleep(ms / 14 / (pts.length - 1));
  };
await part('fan opens', () => sleep(1600));
await part('hover all', () => walk([[w * 0.05, h * 0.3], [w * 0.95, h * 0.3], [w * 0.75, h * 0.75], [w * 0.05, h * 0.75]], 2600));
await part('click K', async () => (await p.mouse.move(w * 0.08, h * 0.3), await sleep(150), await p.mouse.click(w * 0.08, h * 0.3), await sleep(1100)));
await part('pull rope', async () => (await p.mouse.move(w * 0.1, h * 0.5), await p.mouse.down(), await walk([[w * 0.1, h * 0.5], [w * 0.3, h * 0.6]], 700), await p.mouse.up(), await sleep(900)));
await part('arrow to A', async () => (await p.keyboard.press('ArrowRight'), await sleep(1200)));
await part('stir film', () => walk([[w * 0.12, h * 0.7], [w * 0.3, h * 0.6], [w * 0.15, h * 0.4], [w * 0.3, h * 0.8]], 1500));
await part('arrow to R', async () => (await p.keyboard.press('ArrowRight'), await sleep(1200)));
await part('turn crank', async () => {
  const [cx, cy, r] = await p.evaluate(() => { const c = wallTest.cells[2], q = c.toy.hub(c.b), s = document.querySelector('.stage').getBoundingClientRect(); return [s.left + c.x + c.b.x + q[0], s.top + c.y + c.b.y + q[1], q[2] * 0.8]; });
  await p.mouse.move(cx + r, cy); await p.mouse.down();
  for (let i = 0; i < 110; i++) await p.mouse.move(cx + r * Math.cos(i / 4), cy + r * Math.sin(i / 4)), await sleep(14);
  await p.mouse.up();
});
await part('wheel on', async () => { for (let i = 0; i < 26; i++) await p.mouse.wheel(0, 110), await sleep(90); await sleep(700); });
await part('Esc', async () => (await p.keyboard.press('Escape'), await sleep(1300)));
console.table(rows);
console.log(size, card, 'errors', errs);
await b.close();
