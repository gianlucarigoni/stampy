// shots.mjs (F41) · screenshot dei frame mobile della coda a larghezze libere (default 360 e 390), chiaro e scuro.
// Uso: node staff/shots.mjs <cartella di uscita> [larghezze, es. 360,390] [id, es. Q01,Q07]. Rende staff.mjs con la larghezza del frame sostituita.
import { createRequire } from 'node:module';
import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath, pathToFileURL } from 'node:url';
import { frameHtml, pageHtml } from '../lib/lib.mjs';
import { inPage } from '../validate.mjs';
const here = path.dirname(fileURLToPath(import.meta.url));
const out = process.argv[2]; if (!out) { console.error('uso: node staff/shots.mjs <cartella> [360,390] [Q01,Q07]'); process.exit(1); }
const widths = (process.argv[3] || '360,390').split(',').map(Number);
const ids = (process.argv[4] || 'Q01,Q03,Q04,Q05,Q06,Q07,Q08,Q10').split(',');
const { screens } = await import(pathToFileURL(path.join(here, 'staff.mjs')).href);
const frames = widths.flatMap(w => screens.filter(s => ids.includes(s.id)).flatMap(s => ['light', 'dark'].map(t =>
  frameHtml({ ...s, id: `${w}-${s.id}` }, t).replace('<section class="frame"', `<section class="frame" style="width:${w}px"`))));
const html = pageHtml('F41 shots', frames.join('\n'));
fs.mkdirSync(out, { recursive: true }); const file = path.join(out, 'shots.html'); fs.writeFileSync(file, html);
const require = createRequire(path.resolve(here, '../../../stampy-frontend/package.json'));
const { chromium } = require('playwright');
const b = await chromium.launch(); const pg = await (await b.newContext({ viewport: { width: 500, height: 900 }, deviceScaleFactor: 2 })).newPage();
await pg.goto(pathToFileURL(file).href); await pg.evaluate(() => document.fonts.ready); await pg.waitForTimeout(300);
const loc = pg.locator('.frame'); const n = await loc.count();
for (let i = 0; i < n; i++) { const id = await loc.nth(i).getAttribute('id'); await loc.nth(i).screenshot({ path: path.join(out, id.replace(/-light$/, '-chiaro').replace(/-dark$/, '-scuro') + '.png') }); }
const res = await pg.evaluate(inPage); await b.close();
const ko = res.filter(r => r.fail.length); for (const r of ko) console.log(`✗ ${r.id}: ${r.fail.slice(0, 3).join(' | ')}`);
console.log(`${n} screenshot in ${out} · validi ${res.length - ko.length}/${res.length}`);
