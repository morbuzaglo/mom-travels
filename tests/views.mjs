// Screenshots for visual checks: desktop review, editor spread view, phone-width start/setup/editor. node tests/views.mjs
import { chromium } from '../../../../AppData/Local/TerrainLabGmaps/node_modules/playwright-core/index.mjs';
import { fileURLToPath } from 'url'; import fs from 'fs';
const BASE = process.argv[2] || 'http://127.0.0.1:8791/', OUT = fileURLToPath(new URL('../_local/', import.meta.url)); fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true });
const ctx = await b.newContext({ viewport: { width: 1500, height: 920 }, locale: 'he-IL' }); const pg = await ctx.newPage();
const errs = []; pg.on('pageerror', e => errs.push(e.message));
await pg.goto(BASE); await pg.waitForSelector('#demoBtn'); await pg.click('#demoBtn'); await pg.waitForSelector('.ed .thumb', { timeout: 60000 }); await pg.waitForTimeout(2000);
await pg.evaluate(() => { window.MT_ED.S.idx = 4; window.MT_ED.refresh(); }); await pg.click('button:has-text("תצוגת פתיחה")'); await pg.waitForTimeout(1500);
await pg.screenshot({ path: OUT + 'v_spread.png' });
await pg.evaluate(() => { const E = window.MT_ED; E.S.idx = 5; E.S.spread = false; E.refresh(); const el = E.p.pages[5].elements.find(e => e.type === 'photo' && e.photoId); E.S.sel = { pageId: E.p.pages[5].id, elId: el.id }; E.refresh(); }); await pg.waitForTimeout(800);
await pg.screenshot({ path: OUT + 'v_select.png' });
const id = await pg.evaluate(() => location.hash.split('/')[2]);
await pg.goto(BASE + `#/trip/${id}/photos`); await pg.waitForSelector('.pc'); await pg.waitForTimeout(1200); await pg.screenshot({ path: OUT + 'v_review.png', fullPage: false });
const m = await (await b.newContext({ viewport: { width: 390, height: 800 }, locale: 'he-IL', isMobile: true, hasTouch: true })).newPage();
await m.goto(BASE); await m.waitForSelector('#demoBtn'); await m.screenshot({ path: OUT + 'v_m_start.png' });
await m.goto(BASE + '#/new'); await m.waitForTimeout(600); await m.screenshot({ path: OUT + 'v_m_setup.png' });
await m.goto(BASE + `#/trip/${id}/edit`); await m.waitForTimeout(1500).catch(() => { }); await m.screenshot({ path: OUT + 'v_m_edit.png' });
console.log('errors', JSON.stringify(errs)); await b.close();
