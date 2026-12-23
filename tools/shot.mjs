// node tools/shot.mjs <outdir> [stops, e.g. 0,1,2] [size, e.g. 1440x810@1] [card|nocard] : pictures of the stops, side by side in one browser
import { chromium } from 'playwright-core';
const [out, stops = '0,1,2,3,4,5,6,7,8,9,10,11', size = '1440x810@1', card = 'card', url = 'http://localhost:4351/'] = process.argv.slice(2),
  [, w, h, d] = size.match(/(\d+)x(\d+)@([\d.]+)/).map(Number);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', ...(card === 'card' ? ['--use-angle=d3d11', '--enable-gpu'] : ['--use-gl=angle', '--use-angle=d3d11-warp-webgl', '--disable-gpu-compositing', '--disable-gpu-rasterization'])] });
const phone = w < 700,
  list = stops.split(',').map(Number),
  errs = new Set();
await Promise.all(
  list.map(async (k) => {
    const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: d, isMobile: phone, hasTouch: phone }),
      p = await c.newPage();
    p.on('console', (m) => m.type() === 'error' && errs.add(m.text()));
    p.on('pageerror', (e) => errs.add(String(e)));
    await p.goto(url + '?test' + (k ? '#' + ['taut', 'shy', 'storm', 'trivialab', 'handheld', 'pace', 'alibi', 'lumen', 'sona', 'work', 'hello'][k - 1] : ''));
    await p.waitForTimeout(k ? 2500 : 3000);
    await p.screenshot({ path: `${out}/s${String(k).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 88 });
    await c.close();
  }),
);
console.log('errors', [...errs]);
await b.close();
