// node tools/sheet.mjs <dir> <columns> <width of one> <out.jpg> : the pictures of a folder on one sheet
import { chromium } from 'playwright-core';
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { writeFileSync } from 'node:fs';
const [dir, cols, w, out] = process.argv.slice(2),
  files = readdirSync(dir).filter((f) => /^s.*jpg$/.test(f)).sort();
const page = `<body style="margin:0;background:#777;display:grid;grid-template-columns:repeat(${cols},${w}px);gap:6px;width:max-content">${files.map((f) => `<img src="${f}" width="${w}">`).join('')}</body>`;
writeFileSync(`${dir}/sheet.html`, page);
const b = await chromium.launch({ channel: 'chrome', headless: true }),
  p = await b.newPage({ viewport: { width: cols * w + (cols - 1) * 6, height: 400 } });
await p.goto(pathToFileURL(resolve(dir, 'sheet.html')).href);
await p.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 85 });
await b.close();
