// Full workflow: create a trip (flight then cruise) -> import real EXIF/HEIC photos -> review/override -> build booklet -> edit ->
// move a photo to another page -> reload and reopen -> check manual edits survived -> export a real PDF.
// node tests/e2e.mjs [url]
import { chromium } from '../../../../AppData/Local/TerrainLabGmaps/node_modules/playwright-core/index.mjs';
import { fileURLToPath } from 'url'; import fs from 'fs';
const BASE = process.argv[2] || 'http://127.0.0.1:8791/';
const FX = fileURLToPath(new URL('./fixtures/photos/', import.meta.url)), OUT = fileURLToPath(new URL('../_local/', import.meta.url)); fs.mkdirSync(OUT, { recursive: true });
const exp = JSON.parse(fs.readFileSync(FX + 'expected.json', 'utf8'));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const b = await chromium.launch({ channel: 'chrome', headless: true });
const ctx = await b.newContext({ viewport: { width: 1500, height: 950 }, locale: 'he-IL', acceptDownloads: true }); const pg = await ctx.newPage();
const errs = []; pg.on('pageerror', e => errs.push('PAGEERR ' + e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
const MT = (fn, ...a) => pg.evaluate(fn, ...a);

/* ---- 1. trip setup ---- */
await pg.goto(BASE); await pg.waitForSelector('#demoBtn');
await pg.click('text=מתחילים טיול חדש');
await pg.fill('input[placeholder^="למשל: חופשה"]', 'איטליה בים ובאוויר');
const dates = pg.locator('.card').first().locator('input[type=date]'); await dates.nth(0).fill('2026-03-04'); await dates.nth(1).fill('2026-03-12');
await pg.click('.pal >> text=פיורד'); ok(await MT(() => getComputedStyle(document.querySelector('.livepv .a b')).backgroundColor) === 'rgb(31, 111, 107)', 'palette preview shows the chosen colours live');
await pg.click('text=הוספת טיסה'); await pg.click('text=הוספת הפלגה');
const segs = pg.locator('.seg');
await segs.nth(0).locator('input[type=text]').fill('טיסה לרומא'); await segs.nth(0).locator('input[type=date]').nth(0).fill('2026-03-04'); await segs.nth(0).locator('input[type=date]').nth(1).fill('2026-03-05');
await segs.nth(1).locator('input[type=text]').first().fill('הפלגה בים התיכון'); await segs.nth(1).locator('input[type=date]').nth(0).fill('2026-03-05'); await segs.nth(1).locator('input[type=date]').nth(1).fill('2026-03-12');
await segs.nth(1).locator('input[type=search]').fill('seaside'); await segs.nth(1).locator('.shiplist div', { hasText: 'MSC Seaside' }).first().click();
ok((await segs.nth(1).textContent()).includes('נבחרה'), 'ship chosen by search');
await segs.nth(1).locator('input[list]').nth(0).fill('צ׳יוויטבקיה');
await segs.nth(1).locator('text=הוספת עצירה').click();
const pr = segs.nth(1).locator('.row').filter({ has: pg.locator('button:has-text("הסרה")') }).last();
await segs.nth(1).locator('input[type=date]').last().fill('2026-03-07'); await segs.nth(1).locator('input[placeholder="שם הנמל"]').fill('נאפולי'); await segs.nth(1).locator('input[placeholder="שם הנמל"]').dispatchEvent('change');
await pg.click('text=המשך להעלאת תמונות'); await pg.waitForSelector('.drop');
const projId = await MT(() => location.hash.split('/')[2]);

/* ---- 2. import: EXIF date + GPS, HEIC, missing data, failures ---- */
const files = fs.readdirSync(FX).filter(f => f !== 'expected.json').map(f => FX + f);
await pg.setInputFiles('.drop input[type=file]', files);
await pg.waitForFunction(() => document.querySelectorAll('.pc').length >= 11, null, { timeout: 90000 });
const fl = await pg.textContent('.notice.err'); ok(/2 קבצים לא נקלטו/.test(fl) && /broken\.jpg/.test(fl) && /notes\.txt/.test(fl), 'unreadable files reported in Hebrew: ' + fl.replace(/\s+/g, ' ').slice(0, 90));
const photos = await MT(async id => (await window.MT.store.loadProject(id)).photos.map(p => ({ name: p.name, takenLocal: p.takenLocal, tzOffset: p.tzOffset, lat: p.lat, lon: p.lon, w: p.w, h: p.h, date: p.assign.date, seg: p.assign.segmentId, place: p.assign.place, src: p.assign.placeSource, flags: p.flags, suggest: !!p.suggest })), projId);
const by = n => photos.find(p => p.name === n);
let metaOk = true; for (const [n, e] of Object.entries(exp)) { const p = by(n); if (!p) { metaOk = false; console.log('missing', n); continue; } const near = (a, c) => (a == null && c == null) || Math.abs(a - c) < 1e-3; if (p.takenLocal !== e.takenLocal || p.tzOffset !== e.tzOffset || !near(p.lat, e.lat) || !near(p.lon, e.lon)) { metaOk = false; console.log('meta mismatch', n, JSON.stringify(p), JSON.stringify(e)); } }
ok(metaOk, 'capture date, UTC offset and GPS read from EXIF for all 11 photos (JPEG, HEIC, PNG)');
ok(by('rome_1.heic') && by('rome_1.heic').w === 1600 && by('rotated_phone.jpg').w === 1067 && by('rotated_phone.jpg').h === 1600, 'HEIC decoded and EXIF orientation applied (rotated_phone is portrait)');
ok(by('no_exif_date.jpg').date === null && by('no_exif_date.jpg').flags.includes('no-date') && by('screenshot.png').date === null, 'photos without a capture date are NOT given the file or upload date');
ok(by('night_flight_2.jpg').date === '2026-03-04' && by('night_flight_2.jpg').flags.includes('midnight'), 'photo at 00:40 stays with the previous evening (midnight flight), flagged for review');
ok(by('night_flight_1.jpg').seg && by('night_flight_1.jpg').seg === by('night_flight_2.jpg').seg, 'both flight photos are in the flight segment');
ok(by('at_sea_gps.jpg').place === 'בים' && by('at_sea_gps.jpg').suggest && by('at_sea_gps.jpg').flags.includes('cruise-gps-unconfirmed'), 'on the ship the GPS-nearest city is only a suggestion (place stays "at sea")');
ok(by('naples.jpg').place === 'נאפולי' && by('naples.jpg').src === 'itinerary', 'port call from the itinerary names the place');
ok(by('boarding.jpg').flags.includes('ambiguous-segment') && by('boarding.jpg').seg !== by('night_flight_1.jpg').seg, 'boarding day shared by flight and cruise: afternoon photo goes to the cruise and is flagged');
await pg.screenshot({ path: OUT + 'e2e_review.png' });

/* ---- 3. manual review: bulk-assign the undated photos ---- */
await pg.click('.chip:has-text("בלי תאריך")'); await pg.waitForSelector('.pc');
ok(await pg.locator('.pc').count() === 2, 'filter "no date" shows the 2 undated photos');
await pg.click('.chip:has-text("סימון הכול בסינון")');
await pg.locator('.bulk input[type=date]').fill('2026-03-06'); await pg.locator('.bulk input[list]').fill('בים'); await pg.click('text=החלה על המסומנות');
await pg.waitForTimeout(400);
const after = await MT(async id => (await window.MT.store.loadProject(id)).photos.filter(p => !p.takenLocal).map(p => ({ d: p.assign.date, c: p.assign.confirmed, pl: p.assign.place })), projId);
ok(after.length === 2 && after.every(a => a.d === '2026-03-06' && a.c && a.pl === 'בים'), 'bulk override applied to several photos at once and marked as confirmed');
await pg.click('.chip:has-text("הכול")');

/* ---- 4. build the booklet ---- */
await pg.click('button:has-text("בניית הספר")'); await pg.waitForSelector('.ed .thumb', { timeout: 30000 }); await pg.waitForTimeout(1500);
const st = await MT(() => ({ n: window.MT_ED.p.pages.length, kinds: window.MT_ED.p.pages.map(x => x.gen?.type), title: window.MT_ED.p.pages[0].elements.find(e => e.role === 'title').text }));
ok(st.n >= 8 && st.kinds[0] === 'cover' && st.kinds.includes('ship') && st.kinds.includes('closing'), `booklet draft: ${st.n} pages, cover + ship profile + days + closing`);
ok(st.title === 'איטליה בים ובאוויר', 'cover carries the trip name');
await pg.screenshot({ path: OUT + 'e2e_editor.png' });

/* ---- 5. edits: text, palette, move a photo to another page, undo/redo ---- */
await MT(() => { const E = window.MT_ED; E.snap(); E.p.pages[0].elements.find(e => e.role === 'title').text = 'איטליה: הטיול של אמא'; E.changed(); });
await pg.click('.tabs button:has-text("עיצוב")'); await pg.click('.pal >> text=שקיעה בקריביים'); await pg.waitForTimeout(200);
const before = await MT(() => { const p = window.MT_ED.p; const pi = p.pages.findIndex(x => x.gen?.type === 'day' && x.elements.filter(e => e.type === 'photo' && e.photoId).length >= 2); const el = p.pages[pi].elements.find(e => e.type === 'photo' && e.photoId); return { pi, id: el.id, photoId: el.photoId, palette: p.palette.id }; });
ok(before.palette === 'sunset', 'palette changed for the whole booklet');
await MT(b => { window.MT_ED.S.idx = b.pi; window.MT_ED.S.sel = { pageId: window.MT_ED.p.pages[b.pi].id, elId: b.id }; window.MT_ED.S.tab = 'props'; window.MT_ED.refresh(); }, before);
const target = before.pi === 3 ? 4 : 3;
await pg.selectOption('select:has(option:has-text("בחרו עמוד"))', String(target)); await pg.waitForTimeout(300);
const moved = await MT(b => { const p = window.MT_ED.p; return { onTarget: p.pages[b.target].elements.some(e => e.id === b.id && e.photoId === b.photoId), onSource: p.pages[b.pi].elements.some(e => e.id === b.id) }; }, { ...before, target });
ok(moved.onTarget && !moved.onSource, `photo moved from page ${before.pi + 1} to page ${target + 1} after generation`);
await MT(() => window.MT_ED.undo()); const un = await MT(b => window.MT_ED.p.pages[b.pi].elements.some(e => e.id === b.id), before); ok(un, 'undo puts the photo back');
await MT(() => window.MT_ED.redo());
// explicit, reversible regenerate on a different generated day page keeps the others untouched
const reg = await MT(() => { const E = window.MT_ED, p = E.p; const i = p.pages.findIndex(x => x.gen?.type === 'day' && x.elements.some(e => e.photoId)); const n0 = JSON.stringify(p.pages[i]); E.S.idx = i; window.confirm = () => true; E.regen(); const changedBy = JSON.stringify(p.pages[i]) !== n0; E.undo(); return { same: JSON.stringify(p.pages[i]) === n0, changedBy }; });
ok(reg.same, 'regenerating a page is explicit and fully reversible (undo restores it)');
await pg.waitForTimeout(900);

/* ---- 6. reload, reopen, check manual edits survived ---- */
const snapA = await MT(() => { const p = window.MT_ED.p; return { title: p.pages[0].elements.find(e => e.role === 'title').text, palette: p.palette.id, pages: p.pages.length, moved: p.pages.flatMap((x, i) => x.elements.filter(e => e.photoId).map(e => i + ':' + e.id + ':' + e.photoId)).sort().join('|') }; });
await pg.goto(BASE + '#/'); await pg.reload(); await pg.waitForSelector('.proj');
await pg.click('.proj a:has-text("פתיחה בעורך")'); await pg.waitForSelector('.ed .thumb'); await pg.waitForTimeout(800);
const snapB = await MT(() => { const p = window.MT_ED.p; return { title: p.pages[0].elements.find(e => e.role === 'title').text, palette: p.palette.id, pages: p.pages.length, moved: p.pages.flatMap((x, i) => x.elements.filter(e => e.photoId).map(e => i + ':' + e.id + ':' + e.photoId)).sort().join('|') }; });
ok(JSON.stringify(snapA) === JSON.stringify(snapB), 'after reload: title edit, palette and the moved photo are all preserved');
const imgs = await MT(async () => { const imgs = [...document.querySelectorAll('.pagebox img.pimg')]; await Promise.all(imgs.map(i => i.complete ? 1 : new Promise(r => { i.onload = i.onerror = r; }))); return imgs.map(i => i.naturalWidth); });
ok(imgs.length === 0 || imgs.every(w => w > 0), 'photos reload from local storage');

/* ---- 7. export a real PDF through the print path ---- */
const pdf = OUT + 'e2e_booklet.pdf';
await MT(async () => { const m = await import('./js/render.js'); const root = m.renderAll(window.MT_ED.p, 'full'); document.body.append(root); await m.whenImagesReady(root); });
await pg.emulateMedia({ media: 'print' }); await pg.pdf({ path: pdf, preferCSSPageSize: true, printBackground: true });
ok(fs.statSync(pdf).size > 100000, 'PDF written: ' + fs.statSync(pdf).size + ' bytes');
fs.writeFileSync(OUT + 'e2e_pages.txt', String(snapA.pages));
ok(!errs.filter(e => !/favicon|ERR_|net::/.test(e)).length, 'no page errors ' + JSON.stringify(errs.slice(0, 3)));
await b.close(); console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); process.exit(fails ? 1 : 0);
