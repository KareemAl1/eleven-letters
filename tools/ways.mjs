// node tools/ways.mjs [url] [hands|sizes] : keyboard, calm version, links with a hash, Back, sound switch, a page without scripts, and narrow screens
import { chromium } from 'playwright-core';
const part = process.argv[3],
  url = process.argv[2] || 'http://localhost:4351/',
  b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] }),
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
  say = (ok, t) => console.log(ok ? 'ok  ' : 'BAD ', t);
const page = async (o = {}) => {
  const c = await b.newContext({ viewport: { width: 1440, height: 810 }, ...o }),
    p = await c.newPage();
  p.on('pageerror', (e) => say(false, 'error ' + e));
  p.on('console', (m) => m.type() === 'error' && say(false, 'console ' + m.text()));
  return p;
};
const intro = (p) =>
  p.evaluate(() => {
    const m = document.querySelector('.me'),
      c = wallTest.cells[11];
    return m.scrollHeight > Math.ceil(c.h) + 1 || m.scrollWidth > Math.ceil(c.w) + 1 ? [`introduction ${m.scrollWidth}x${m.scrollHeight} in ${Math.round(c.w)}x${Math.round(c.h)}`] : [];
  });
const open = (p) => p.evaluate(() => wallTest.open);
const hands = () => [
    async () => {
      const p = await page();
      await p.goto(url + '?test');
      await sleep(1800);
      const seen = [];
      for (let i = 0; i < 26; i++) {
        await p.keyboard.press('Tab');
        seen.push(
          await p.evaluate(() => {
            const a = document.activeElement,
              r = a.getBoundingClientRect();
            return (a.getAttribute('aria-label') || a.textContent.trim()).slice(0, 18) + (r.width && r.bottom > 0 && r.right > 0 && r.left < innerWidth ? '' : ' HIDDEN');
          }),
        );
      }
      console.log('tab order:', seen.join(' > '));
      say(!seen.some((s) => /HIDDEN/.test(s)), 'nothing hidden gets the keyboard');
      await p.evaluate(() => document.querySelectorAll('.tag')[3].focus());
      await p.keyboard.press('Enter');
      await sleep(1300);
      say((await open(p)) === 4, 'Enter on a letter opens it');
      await p.keyboard.press('Tab');
      say(/Open Trivialab/.test(await p.evaluate(() => document.activeElement.textContent)), 'the next Tab lands on its first link: ' + (await p.evaluate(() => document.activeElement.textContent.trim())));
      await p.keyboard.press('ArrowRight');
      await sleep(1200);
      say((await open(p)) === 5 && p.url().endsWith('#dollop'), 'arrow moves on, address follows: ' + p.url());
      await p.keyboard.press('Escape');
      await sleep(1300);
      say((await open(p)) === 0 && !p.url().includes('#'), 'Esc goes back to the whole name');
      await p.click('.bar nav a:nth-of-type(9)');
      await sleep(1300);
      say((await open(p)) === 9, 'bar opens W');
      await p.click('.bar nav a:nth-of-type(9)');
      await sleep(1300);
      say((await open(p)) === 0, 'the same letter again closes it');
      await p.click('#sound');
      say((await p.getAttribute('#sound', 'aria-pressed')) === 'false', 'sound off');
      await p.click('#motion');
      say((await p.evaluate(() => document.documentElement.dataset.motion)) === 'calm', 'motion off');
      await p.keyboard.press('ArrowRight');
      await sleep(120);
      say((await open(p)) === 1 && (await p.evaluate(() => wallTest.cells[0].w)) === 1440, 'calm: the panel changes at once');
      say(await p.evaluate(() => [...document.querySelectorAll('video')].every((v) => v.paused)), 'calm: no film plays');
      await p.reload();
      await sleep(800);
      say((await p.evaluate(() => document.documentElement.dataset.motion + document.querySelector('#sound').getAttribute('aria-pressed'))) === 'calmfalse', 'both switches remembered');
    },
    async () => {
      const p = await page();
      await p.goto(url + '?test#hum');
      await sleep(1500);
      say((await open(p)) === 6, 'a link with #hum opens Hum');
      await p.mouse.move(700, 400);
      await p.mouse.wheel(0, 260);
      await sleep(1500);
      say(
        (await open(p)) === 7 && Math.abs((await p.evaluate(() => (scrollY / (document.querySelector('#wall').clientHeight - innerHeight)) * 11)) - 7) < 0.02,
        'one push of the wheel lands exactly on the next: ' + (await open(p)),
      );
      await p.mouse.wheel(0, 60);
      await sleep(1300);
      say((await open(p)) === 7, 'a nudge springs back');
      await p.mouse.wheel(0, -260);
      await sleep(1500);
      say((await open(p)) === 6, 'and back');
      await p.setViewportSize({ width: 700, height: 1000 });
      await sleep(600);
      say((await open(p)) === 6, 'turning the screen keeps the panel');
    },
    async () => {
      const p = await page({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
      await p.goto(url);
      await sleep(500);
      await p.screenshot({ path: 'shots/noscript.jpg', type: 'jpeg', quality: 70, fullPage: true });
      say((await p.locator('h2').count()) === 11 && (await p.locator('h1').count()) === 1, 'without scripts all words are there');
    },
  ],
  sizes = () => [
    ...[320, 360, 430].map(async (w) => {
      const p = await page({ viewport: { width: w, height: 700 }, isMobile: true, hasTouch: true });
      const bad = [];
      for (const id of ['', '#taut', '#storm', '#dollop', '#work', '#hello']) {
        await p.goto('about:blank');
        await p.goto(url + '?test' + id);
        await sleep(id ? 1100 : 3000);
        const r = await p.evaluate(() => {
          const c = wallTest.cells[wallTest.open - 1],
            s = c?.story,
            o = [];
          if (document.documentElement.scrollWidth > innerWidth) o.push('wider than screen');
          if (s) {
            const R = s.getBoundingClientRect();
            for (const e of s.querySelectorAll('h2,p,a,li')) {
              const q = e.getBoundingClientRect();
              if (q.width && (q.right > R.right + 1 || q.bottom > R.bottom + 1)) o.push(e.textContent.trim().slice(0, 16) + ' sticks out ' + Math.round(Math.max(q.right - R.right, q.bottom - R.bottom)));
            }
          }
          return o;
        });
        if (!id) r.push(...(await intro(p)));
        if (r.length) bad.push(id + ': ' + r.slice(0, 3).join(', '));
        if (w === 320) await p.screenshot({ path: `shots/n${id.slice(1) || 'all'}.jpg`, type: 'jpeg', quality: 70 });
      }
      say(!bad.length, `${w}x700 ${bad.join(' | ')}`);
    }),
    ...[
      [1440, 640],
      [1280, 600],
      [1024, 560],
      [2560, 1300],
      [1920, 911],
      [1536, 730],
      [1366, 657],
      [1024, 768],
      [768, 1024],
      [844, 390],
    ].map(async ([w, h]) => {
      const p = await page({ viewport: { width: w, height: h } }),
        bad = [];
      await p.goto(url + '?test');
      await sleep(2600);
      await p.mouse.move(w * 0.4, h * 0.3, { steps: 3 });
      await sleep(700); // a letter grows, and the introduction must stay whole
      for (let i = 0; i < 15 && (await intro(p)).length; i++) await sleep(200); // many pages at once: they come to rest later
      bad.push(...(await intro(p)));
      for (const id of ['#storm', '#work', '#taut']) {
        await p.goto('about:blank');
        await p.goto(url + '?test' + id);
        await sleep(1100);
        const r = await p.evaluate(() => {
          const s = wallTest.cells[wallTest.open - 1].story,
            R = s.getBoundingClientRect(),
            o = [];
          for (const e of s.querySelectorAll('h2,p,a,li')) {
            const q = e.getBoundingClientRect();
            if (q.width && (q.right > R.right + 1 || q.bottom > R.bottom + 1 || q.top < R.top - 1))
              o.push(e.textContent.trim().slice(0, 16) + ' ' + Math.round(Math.max(q.right - R.right, q.bottom - R.bottom, R.top - q.top)));
          }
          const f = s.querySelector('figure');
          if (f && f.clientHeight < 120) o.push('film only ' + f.clientHeight + ' high');
          return o;
        });
        if (r.length) bad.push(id + ': ' + r.slice(0, 3).join(', '));
      }
      say(!bad.length, `${w}x${h} ${bad.join(' | ')}`);
    }),
  ];
// both halves by default; name one to run it alone
if (part !== 'sizes') await Promise.all(hands().map((f) => f()));
if (part !== 'hands') await Promise.all(sizes());
await b.close();
