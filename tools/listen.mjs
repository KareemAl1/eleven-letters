// node tools/listen.mjs [url] : how loud every letter is. Catches the sound on its way out while a mouse uses them all, one page each
import { chromium } from 'playwright-core';
import { writeFileSync, mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const url = (process.argv[2] || 'http://localhost:4351/') + '?test',
  ids = ['taut', 'shy', 'storm', 'trivialab', 'handheld', 'pace', 'alibi', 'lumen', 'sona', 'work', 'hello'],
  b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
mkdirSync('shots/snd', { recursive: true });
const circle = Array.from({ length: 60 }, (_, k) => [0.5 + 0.2 * Math.cos(k * 0.6), 0.3 + 0.17 * Math.sin(k * 0.6)]);
const paths = [[[0.16, 0.7], [0.75, 0.8], [0.2, 0.6]], [[0.2, 0.85], [0.5, 0.66], [0.75, 0.8], [0.5, 0.2]], circle, [[0.1, 0.1], [0.9, 0.1], [0.1, 0.5], [0.9, 0.5]], [[0.3, 0.3], [0.95, 0.75]], [[0.3, 0.5], [0.31, 0.5]], [[0.5, 0.5], [1.2, 0.5]], [[0.2, 0.5], [0.21, 0.5]], [[0, 0.35], [1, 0.35], [0, 0.5]], [[0.9, 0.9]], [[0.1, 0.5]]];
const one = async (i) => {
  const p = await b.newPage({ viewport: { width: 1440, height: 810 } });
  await p.addInitScript(() => {
    const k = AudioNode.prototype.connect;
    window.pcm = [];
    AudioNode.prototype.connect = function (d, ...a) {
      if (d instanceof AudioDestinationNode && !this.tap) {
        const s = d.context.createScriptProcessor(4096, 1, 1);
        s.tap = true;
        s.onaudioprocess = (e) => window.pcm.push(Array.from(e.inputBuffer.getChannelData(0)));
        k.call(this, s); k.call(s, d); window.rate = d.context.sampleRate;
      }
      return k.call(this, d, ...a);
    };
  });
  await p.goto(url + '#' + ids[i]); await p.waitForTimeout(900); await p.keyboard.press('Shift');
  const at = ([u, v]) => p.evaluate(([i, u, v]) => { const c = wallTest.cells[i]; return [c.x + c.b.x + u * c.b.w, 52 + c.y + c.b.y + v * c.b.h]; }, [i, u, v]);
  const strum = i === 8;
  if (strum) await p.mouse.click(600, 760), await p.waitForTimeout(300);
  await p.mouse.move(...(await at(paths[i][0]))); if (!strum) await p.mouse.down();
  for (const q of paths[i].slice(1)) await p.mouse.move(...(await at(q)), { steps: 8 }), await p.waitForTimeout(i === 2 ? 25 : 160);
  await p.waitForTimeout(i === 5 ? 2500 : 1100); if (!strum) await p.mouse.up();
  if (i === 9 || i === 1) for (const q of [[0.8, 0.45], [0.15, 0.7], [0.4, 0.1]]) await p.mouse.click(...(await at(q))), await p.waitForTimeout(300);
  await p.waitForTimeout(1200);
  const [rate, d] = await p.evaluate(() => [window.rate, window.pcm.flat()]);
  await p.close();
  const f = Buffer.from(Float32Array.from(d).buffer), file = `shots/snd/${ids[i]}.f32`;
  writeFileSync(file, f);
  const t = spawnSync('ffmpeg', ['-hide_banner', '-f', 'f32le', '-ar', String(rate), '-ac', '1', '-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }).stderr, s = t.slice(t.lastIndexOf('Summary')), g = (r) => +(s.match(r)?.[1] ?? NaN);
  return { letter: ids[i], seconds: +(d.length / rate).toFixed(1), loudness: g(/I:\s+(-?[\d.]+)/), peak: g(/Peak:\s+(-?[\d.]+)/) };
};
const out = [];
for (const set of [[0, 1, 2, 3], [4, 5, 6, 7], [8, 9, 10]]) out.push(...(await Promise.all(set.map(one))));
console.table(out);
await b.close();
