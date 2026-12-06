// Builds the demo trip, exports the real print PDF through Chrome, and writes it to docs/sample_booklet_he.pdf
// node tests/export_pdf.mjs [url] [out.pdf] [full|preview]
import { chromium } from '../../../../AppData/Local/TerrainLabGmaps/node_modules/playwright-core/index.mjs';
import { fileURLToPath } from 'url'; import fs from 'fs';
const BASE = process.argv[2] || 'http://127.0.0.1:8791/';
const OUT = process.argv[3] || fileURLToPath(new URL('../docs/sample_booklet_he.pdf', import.meta.url));
const Q = process.argv[4] || 'full';
fs.mkdirSync(fileURLToPath(new URL('../docs/', import.meta.url)), { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true });
const pg = await (await b.newContext({ viewport: { width: 1500, height: 900 }, locale: 'he-IL' })).newPage();
const errs = []; pg.on('pageerror', e => errs.push(e.message));
await pg.goto(BASE); await pg.waitForSelector('#demoBtn'); await pg.click('#demoBtn'); await pg.waitForSelector('.ed .thumb', { timeout: 60000 });
await pg.evaluate(() => { window.MT_ED.shipSection('two'); });
await pg.evaluate(async q => { const m = await import('./js/render.js'); const root = m.renderAll(window.MT_ED.p, q); document.body.append(root); await m.whenImagesReady(root); }, Q);
await pg.emulateMedia({ media: 'print' });
await pg.pdf({ path: OUT, preferCSSPageSize: true, printBackground: true });
console.log('pdf bytes', fs.statSync(OUT).size, 'errors', JSON.stringify(errs));
await b.close();
