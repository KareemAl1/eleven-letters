import { defineConfig } from 'vite';
import pack from './package.json' with { type: 'json' };
import { panels, about, MAIL } from './src/content.js';

const { homepage } = pack,
  own = process.env.VERCEL_PROJECT_PRODUCTION_URL,
  site = (homepage || (own ? `https://${own}` : '')).replace(/\/*$/, '/');
const out = (href, text, cls = '') => `<a${cls && ` class="${cls}"`} href="${href}" target="_blank" rel="noopener">${text}</a>`;
// where each film starts: the moment its still was taken from
const FROM = { taut: 3, storm: 7, trivialab: 0.3, shy: 0.3, handheld: 4.4, pace: 0.4, alibi: 14.2, lumen: 2.3, sona: 1.9 };
const jobs = (p) =>
  `<ul class="jobs">${p.jobs.map(([who, what, when, points]) => `<li><h3>${who}</h3><p class="what">${what}<span>${when}</span></p>${points.length ? `<ul>${points.map((q) => `<li>${q}</li>`).join('')}</ul>` : ''}</li>`).join('')}</ul>`;
const story = (p) => `
        <div class="story">
          ${p.film ? `<figure>${p.live ? `<a href="${p.live}" target="_blank" rel="noopener" tabindex="-1" aria-hidden="true">` : ''}<video muted loop playsinline preload="none" data-still="/film/${p.film}.webp" data-src="/film/${p.film}.mp4" data-from="${FROM[p.film] || 0}" aria-hidden="true"></video><noscript><img src="/film/${p.film}.webp" alt=""></noscript>${p.live ? '</a>' : ''}</figure>` : ''}
          <div class="words">
            <h2>${p.title || p.name}</h2>
            <p class="line">${p.line}</p>
            ${p.jobs ? jobs(p) : ''}
            ${p.more ? `<p class="more">${p.more}</p><p class="made">${p.made}</p>` : ''}
            <p class="go">${[
              p.live && out(p.live, `Open ${p.short || p.name}`, 'first'),
              p.code && out(p.code, 'See the code', p.live ? '' : 'first'),
              p.id === 'hello' && `<a class="first" href="mailto:${MAIL}">${MAIL}</a>${out('https://www.linkedin.com/in/kareemalwan', 'LinkedIn')}${out('https://github.com/KareemAl1', 'GitHub')}`,
              p.id === 'work' && `${out('https://www.linkedin.com/in/kareemalwan', 'More on LinkedIn', 'first')}`,
            ]
              .filter(Boolean)
              .join('')}</p>
          </div>
        </div>`;
const html = {
  name: 'words',
  transformIndexHtml: (page) =>
    page
      .replace(
        '<!--name-->',
        panels
          .map(
            (p, i) =>
              `${i === 6 ? '<i></i>' : ''}<a href="#${p.id}" style="--bg:${p.ground};--fg:${p.id === 'alibi' ? '#ff6a2b' : p.id === 'pace' ? '#d8f23c' : p.text}" aria-label="${p.letter}: ${p.name}">${p.letter}</a>`,
          )
          .join(''),
      )
      .replace(
        '<!--panels-->',
        panels
          .map(
            (p) => `
      <section class="panel ${p.id}" id="${p.id}" style="${p.tag ? `--tag:${p.tag};` : ''}--bg:${p.ground};--fg:${p.text};${(p.title || p.name).length > 14 ? '--wide:96%;' : ''}--n:${Math.max(8, (p.title || p.name).length)};--b:${p.button[0]};--bt:${p.button[1]}">
        <a class="tag" href="#${p.id}" draggable="false"><b>${p.short ? `<span class="long">${p.name}</span><span class="short">${p.short}</span>` : p.name}</b><i class="to">Open<svg viewBox="0 0 16 12" aria-hidden="true"><path d="M1 6h13M9 1l5 5-5 5" /></svg></i><span class="hint" data-hint></span></a>${story(p)}
      </section>`,
          )
          .join('') +
          `
      <section class="panel about" id="name" style="--bg:${about.ground};--fg:${about.text}">
        <div class="me">
          <h1>${about.name}</h1>
          <p class="role">${about.role}</p>
          <p class="body">${about.body}</p>
          <p class="brief" aria-hidden="true">${about.brief}</p>
          <p class="links"><a href="mailto:${MAIL}">Email</a>${out('https://www.linkedin.com/in/kareemalwan', 'LinkedIn')}${out('https://github.com/KareemAl1', 'GitHub')}</p>
          <p class="play">${about.play}</p>
          <p class="tap" aria-hidden="true">Tap a letter</p>
        </div>
      </section>`,
      )
      .replaceAll('%SITE%', site),
};
export default defineConfig({ plugins: [html], build: { assetsInlineLimit: 0, target: 'es2022' } });
