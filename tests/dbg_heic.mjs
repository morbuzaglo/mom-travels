import { chromium } from '../../../../AppData/Local/TerrainLabGmaps/node_modules/playwright-core/index.mjs';
import fs from 'fs'; import { fileURLToPath } from 'url';
const FX = fileURLToPath(new URL('./fixtures/photos/', import.meta.url));
const b = await chromium.launch({ channel: 'chrome', headless: true }); const pg = await b.newPage();
await pg.goto('http://127.0.0.1:8791/'); await pg.waitForSelector('#demoBtn');
const data = fs.readFileSync(FX + 'rome_1.heic').toString('base64');
const r = await pg.evaluate(async d => {
  const bin = atob(d), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  const f = new File([a], 'rome_1.heic'); const out = {};
  const t = async (k, fn) => { try { const r = await fn(); out[k] = r && r.errors ? 'errors:' + r.errors.map(e => e.message).join('|') : (r ? Object.keys(r).slice(0, 8).join(',') + ' | ' + r.DateTimeOriginal + ' | ' + r.latitude : String(r)); } catch (e) { out[k] = 'THROW ' + e.message; } };
  await t('file', () => window.exifr.parse(f, { tiff: true, exif: true, gps: true, reviveValues: false, mergeOutput: true }));
  await t('filefull', () => window.exifr.parse(f, { tiff: true, exif: true, gps: true, reviveValues: false, mergeOutput: true, chunked: false }));
  await t('buf', () => window.exifr.parse(a.buffer, { tiff: true, exif: true, gps: true, reviveValues: false, mergeOutput: true }));
  await t('u8', () => window.exifr.parse(a, { gps: true, reviveValues: false }));
  await t('thumb-none-opts', () => window.exifr.parse(a, { ifd0: true, exif: true, gps: true, interop: false, ifd1: false, makerNote: false, userComment: false, xmp: false, icc: false, iptc: false }));
  return out;
}, data);
console.log(JSON.stringify(r, null, 1)); await b.close();
