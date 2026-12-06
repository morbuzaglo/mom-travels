// Phone-width check of the editor (demo trip created in the same browser context). node tests/mobile.mjs
import { chromium } from '../../../../AppData/Local/TerrainLabGmaps/node_modules/playwright-core/index.mjs';
import { fileURLToPath } from 'url';
const BASE = process.argv[2] || 'http://127.0.0.1:8791/', OUT = fileURLToPath(new URL('../_local/', import.meta.url));
const b = await chromium.launch({ channel: 'chrome', headless: true });
const m = await (await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'he-IL', isMobile: true, hasTouch: true })).newPage();
await m.goto(BASE); await m.waitForSelector('#demoBtn'); await m.click('#demoBtn'); await m.waitForSelector('.ed .thumb', { timeout: 60000 }); await m.waitForTimeout(2000);
await m.screenshot({ path: OUT + 'v_m_edit.png' });
const overflow = await m.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
console.log('scrollWidth', overflow.sw, 'clientWidth', overflow.cw); await b.close();
