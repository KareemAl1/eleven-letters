// node tools/light.mjs [url] : Lighthouse on a phone and on a desktop, one after the other (they would disturb each other)
import { execSync } from 'node:child_process';
import { readFileSync, mkdirSync } from 'node:fs';
const url = process.argv[2] || 'http://localhost:4352/';
mkdirSync('shots', { recursive: true });
for (const f of ['mobile', 'desktop']) {
  try { execSync(`npx --yes lighthouse@12 ${url} --quiet --output=json --output-path=shots/lh-${f}.json --chrome-flags="--headless=new --mute-audio"${f === 'desktop' ? ' --preset=desktop' : ''}`, { stdio: 'ignore' }); } catch {} // on Windows it complains while tidying up, after the report is written
  const r = JSON.parse(readFileSync(`shots/lh-${f}.json`));
  console.log(f, Object.values(r.categories).map((c) => c.title + ' ' + Math.round(c.score * 100)).join(', '), '|', ['first-contentful-paint', 'largest-contentful-paint', 'total-blocking-time', 'cumulative-layout-shift'].map((a) => r.audits[a].displayValue).join(', '));
  for (const c of Object.values(r.categories)) for (const a of c.auditRefs) { const u = r.audits[a.id]; if (u.score !== null && u.score < 0.9 && a.weight > 0) console.log('  ', c.id, a.id, u.score, u.displayValue || ''); }
}
