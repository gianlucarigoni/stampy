// shots.mjs (F39) · screenshot dei mockup desktop a larghezze libere (default 1024 e 1440), per la verifica di F13.
// Uso: node tablet/shots.mjs <cartella di uscita> [larghezze, es. 1024x768,1440x900]. Rende le schermate desktop (MODE.desk) con W/H sostituiti.
import { createRequire } from 'node:module';
import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath, pathToFileURL } from 'node:url';
import { fontCss, css } from '../lib/lib.mjs';
import { frameT } from './lib-t.mjs';
import { inPage } from '../validate.mjs';
const here = path.dirname(fileURLToPath(import.meta.url));
const out = process.argv[2]; if (!out) { console.error('uso: node tablet/shots.mjs <cartella> [WxH,...]'); process.exit(1); }
const sizes = (process.argv[3] || '1024x768,1440x900').split(',').map(s => s.split('x').map(Number));
const pick = { accesso: ['A01'], cliente: ['P01', 'P02', 'H01', 'R04'], staff: ['Q01', 'Q03', 'Q07', 'Q12', 'SH02', 'SH04'] };
const all = [];
for (const [flow, ids] of Object.entries(pick)) {
  const { screens } = await import(pathToFileURL(path.join(here, '..', 'desktop', flow + '.mjs')).href);
  for (const id of ids) all.push(screens.find(s => s.id === id));
}
const frames = sizes.flatMap(([W, H]) => all.flatMap(s => ['light', 'dark'].map(t => { const z = { ...s, W, H, id: `${W}-${s.id}` }; const r = s.render(t); return frameT(z, t, r.inner, true); })));
const html = `<!doctype html><html lang="it"><head><meta charset="utf-8"><title>F39 shots</title><style>${fontCss}${css()}</style></head><body>${frames.join('\n')}</body></html>`;
fs.mkdirSync(out, { recursive: true }); const file = path.join(out, 'shots.html'); fs.writeFileSync(file, html);
const require = createRequire(path.resolve(here, '../../../stampy-frontend/package.json'));
const { chromium } = require('playwright');
const b = await chromium.launch(); const pg = await (await b.newContext({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 })).newPage();
await pg.goto(pathToFileURL(file).href); await pg.evaluate(() => document.fonts.ready); await pg.waitForTimeout(300);
const loc = pg.locator('.frame'); const n = await loc.count();
for (let i = 0; i < n; i++) { const id = await loc.nth(i).getAttribute('id'); await loc.nth(i).screenshot({ path: path.join(out, id.replace(/-light$/, '-chiaro').replace(/-dark$/, '-scuro') + '.png') }); }
const res = await pg.evaluate(inPage); await b.close();
const ko = res.filter(r => r.fail.length); for (const r of ko) console.log(`✗ ${r.id}: ${r.fail.slice(0, 3).join(' | ')}`);
console.log(`${n} screenshot in ${out} · validi ${res.length - ko.length}/${res.length}`);
