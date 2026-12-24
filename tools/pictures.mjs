// node tools/pictures.mjs [url] : the picture a shared link shows (public/share.jpg) and the two in the README (docs/)
import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
const url = (process.argv[2] || 'http://localhost:4351/') + '?test',
  b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] }),
  webp = (png, out) => (execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', png, '-quality', '86', out]), rmSync(png));
mkdirSync('docs', { recursive: true });
await Promise.all([
  (async () => {
    // the wall alone: at the size a link preview gets, small print would only be noise
    const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2 });
    await p.addInitScript(() => addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = ':root{--bar:0px!important}.bar,.hint,.links,.play,.brief,.body,.to{display:none!important}.me{padding:24px 18px!important;font-size:21px!important}h1{font-size:36px!important}.tag b{font-size:19px!important}'; document.head.append(s); }));
    await p.goto(url); await p.waitForTimeout(10000);
    await p.screenshot({ path: 'public/share.jpg', type: 'jpeg', quality: 84 });
  })(),
  (async () => {
    const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
    await p.goto(url); await p.waitForTimeout(10000);
    await p.screenshot({ path: 'docs/wall.png' }); webp('docs/wall.png', 'docs/wall.webp');
    await p.keyboard.press('Tab'); await p.goto(url + '#storm'); await p.reload(); await p.waitForTimeout(4200);
    await p.screenshot({ path: 'docs/open.png' }); webp('docs/open.png', 'docs/open.webp');
  })(),
]);
await b.close();
