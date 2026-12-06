// Quick look: start screen, demo trip, editor. node tests/smoke.mjs [url]
import { chromium } from '../../../../AppData/Local/TerrainLabGmaps/node_modules/playwright-core/index.mjs';
import { fileURLToPath } from 'url'; import fs from 'fs';
const BASE = process.argv[2] || 'https://morbuzaglo.github.io/mom-travels/';
const out = fileURLToPath(new URL('../_local/', import.meta.url)); fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true });
const ctx = await b.newContext({ viewport: { width: 1500, height: 900 }, locale: 'he-IL' }); const pg = await ctx.newPage();
const errs = []; pg.on('pageerror', e => errs.push('PAGEERR ' + e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await pg.goto(BASE); await pg.waitForSelector('#demoBtn'); await pg.screenshot({ path: out + 's1_start.png' });
await pg.click('#demoBtn'); await pg.waitForSelector('.ed .thumb', { timeout: 60000 }); await pg.waitForTimeout(2500);
await pg.screenshot({ path: out + 's2_editor.png' });
console.log('pages:', await pg.evaluate(() => window.MT_ED.p.pages.length), 'errors:', JSON.stringify(errs.slice(0, 6)));
await b.close();
