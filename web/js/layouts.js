// Page generators: cover, overview, route, ship profile (1 or 2 pages), photo spreads, closing page.
import { cityOf } from './gazetteer.js';
const cityName = n => (cityOf(n) || {}).he || n;
// The photo collection sets the rhythm: orientation and resolution choose the layout; crops use object-fit cover (no stretching).
import { PAGE, E, newPage, KIND_HE } from './model.js';
import { buildGroups, routePoints } from './organize.js';
import { dateFull, dateShort, dateRange, daysBetween, hash01, esc, NBSP } from './util.js';

const { w: PW, h: PH, margin: M } = PAGE;
const aspect = ph => ph.w / ph.h;
const LINE_HE_SHORT = { NCL: 'נורווגיאן קרוז ליין', RCI: 'רויאל קריביאן', MSC: 'MSC קרוזס' };
export const latinIsland = s => /[A-Za-z]/.test(s);

/* ---------------- photo templates (cells in 0..1 of the photo area) ---------------- */
const T = {
  1: [[[0, 0, 1, 1]]],
  2: [[[0, 0, 1, .5], [0, .5, 1, .5]], [[0, 0, .5, 1], [.5, 0, .5, 1]]],
  3: [[[0, 0, 1, .58], [0, .58, .5, .42], [.5, .58, .5, .42]], [[0, 0, .6, 1], [.6, 0, .4, .5], [.6, .5, .4, .5]], [[0, 0, 1, .34], [0, .34, 1, .33], [0, .67, 1, .33]]],
  4: [[[0, 0, .5, .5], [.5, 0, .5, .5], [0, .5, .5, .5], [.5, .5, .5, .5]], [[0, 0, 1, .55], [0, .55, .34, .45], [.34, .55, .33, .45], [.67, .55, .33, .45]], [[0, 0, .62, 1], [.62, 0, .38, .34], [.62, .34, .38, .33], [.62, .67, .38, .33]]],
  5: [[[0, 0, 1, .5], [0, .5, .25, .5], [.25, .5, .25, .5], [.5, .5, .25, .5], [.75, .5, .25, .5]], [[0, 0, .6, .5], [.6, 0, .4, .5], [0, .5, .34, .5], [.34, .5, .33, .5], [.67, .5, .33, .5]]],
  6: [[[0, 0, .5, .34], [.5, 0, .5, .34], [0, .34, .5, .33], [.5, .34, .5, .33], [0, .67, .5, .33], [.5, .67, .5, .33]], [[0, 0, 1, .4], [0, .4, .34, .3], [.34, .4, .33, .3], [.67, .4, .33, .3], [0, .7, .5, .3], [.5, .7, .5, .3]]],
};
function perms(n) { const out = []; const a = [...Array(n).keys()]; (function rec(k) { if (k === n) return out.push(a.slice()); for (let i = k; i < n; i++) { [a[k], a[i]] = [a[i], a[k]]; rec(k + 1); [a[k], a[i]] = [a[i], a[k]]; } })(0); return out; }
const PERM = {}; for (let n = 1; n <= 6; n++) PERM[n] = perms(n);
/** best template + assignment: minimises the crop needed (aspect mismatch) */
export function fitPhotos(photos, rect, gap = 3, variant = 0) {
  const n = photos.length, [X, Y, W, H] = rect, all = [];
  for (const tpl of T[n]) {
    const cells = tpl.map(([a, b, c, d]) => ({ x: X + a * W + (a > 0 ? gap / 2 : 0), y: Y + b * H + (b > 0 ? gap / 2 : 0), w: c * W - ((a > 0 ? gap / 2 : 0) + (a + c < 1 ? gap / 2 : 0)), h: d * H - ((b > 0 ? gap / 2 : 0) + (b + d < 1 ? gap / 2 : 0)) }));
    let best = null;
    for (const pm of PERM[n]) {
      let s = 0; for (let i = 0; i < n; i++) { const c = cells[i], ph = photos[pm[i]]; s += Math.abs(Math.log(aspect(ph) / (c.w / c.h))); if (i === 0 && n > 2 && ph.w * ph.h < 900000) s += 0.4; }
      if (!best || s < best.s) best = { s, cells, pm };
    }
    all.push(best);
  }
  all.sort((a, b) => a.s - b.s);
  const best = all[variant % all.length];
  return best.cells.map((c, i) => ({ ...c, photo: photos[best.pm[i]] }));
}

/** a soft note area: printed as a quiet panel the family can write in (by hand after printing, or here in the editor) */
const memoryPanel = (y, hgt, label, ph = 'כאן אפשר לכתוב זיכרון') => E.text({ x: M, y, w: PW - 2 * M, h: hgt, text: '', placeholder: ph, size: 11, lh: 1.5, bg: 'c3', pad: 3.5, role: 'memory', label, labelEl: true });
const pageNum = () => E.text({ x: PW / 2 - 10, y: PH - 9, w: 20, h: 5, size: 8, color: 'ink', align: 'center', text: '', pagenum: true, opacity: .55 });
const wave = (y, h = 22) => E.svg({ x: 0, y, w: PW, h, src: 'wave', tint: 'c2' });

/* ---------------- cover ---------------- */
export function cover(p) {
  const groups = buildGroups(p).filter(g => g.photos.length);
  const travelIds = new Set(groups.filter(g => g.kind === 'travel' || g.kind === 'undated').flatMap(g => g.photos.map(x => x.id)));
  let pool = p.photos.filter(x => x.w * x.h >= 600000 && !travelIds.has(x.id)); if (!pool.length) pool = p.photos.filter(x => x.w * x.h >= 600000);
  const hero = pool.sort((a, b) => Math.abs(aspect(a) - 0.82) - Math.abs(aspect(b) - 0.82) || b.w * b.h - a.w * a.h)[0] || p.photos[0];
  const els = [];
  els.push(E.shape({ x: 0, y: 0, w: PW, h: PH, fill: 'c1' }));
  if (hero) els.push(E.photo({ x: 0, y: 0, w: PW, h: 196, photoId: hero.id, role: 'hero' }));
  else els.push(E.svg({ x: 10, y: 40, w: PW - 20, h: 90, src: 'ship-generic', tint: 'paper' }));
  els.push(wave(180, 26));
  const cruise = (p.segments || []).find(s => s.kind === 'cruise' && s.ship?.name);
  els.push(E.text({ x: M + 4, y: 212, w: PW - 2 * M - 8, h: 38, text: p.name, size: 38, font: 'title', color: 'paper', align: 'start', lh: 1.05, role: 'title' }));
  els.push(E.text({ x: M + 4, y: 252, w: PW - 2 * M - 8, h: 8, text: dateRange(p.dateFrom, p.dateTo), size: 14, color: 'c2', weight: 700, role: 'subtitle' }));
  if (cruise) els.push(E.text({ x: M + 4, y: 262, w: PW - 2 * M - 8, h: 8, text: `על סיפון ה-${cruise.ship.name}`, size: 11, color: 'paper', role: 'ship' }));
  return newPage({ kind: 'cover', bg: 'c1', gen: { type: 'cover' }, elements: els });
}

/* ---------------- overview ---------------- */
export function overview(p) {
  const els = [E.shape({ x: 0, y: 0, w: PW, h: 58, fill: 'c1' }), E.text({ x: M, y: 18, w: PW - 2 * M, h: 24, text: 'המסלול שלנו', size: 30, font: 'title', color: 'paper', role: 'title' })];
  const segs = p.segments || []; let y = 70;
  if (!segs.length) els.push(E.text({ x: M, y, w: PW - 2 * M, h: 10, size: 12, text: `${dateRange(p.dateFrom, p.dateTo)}${p.dateFrom && p.dateTo ? ` · ${daysBetween(p.dateFrom, p.dateTo) + 1} ימים` : ''}` }));
  for (const s of segs.slice(0, 8)) {
    els.push(E.shape({ x: M, y, w: 4, h: 20, fill: s.kind === 'cruise' ? 'c2' : 'c1', radius: 2 }));
    const title = s.title || KIND_HE[s.kind];
    els.push(E.text({ x: M + 9, y: y - 1, w: PW - 2 * M - 9, h: 9, text: title, size: 15, weight: 700, color: 'c1', font: 'title' }));
    const sub = [dateRange(s.dateFrom, s.dateTo), s.ship?.name ? `ספינה: ${s.ship.name}` : '', s.embark ? `יציאה מ${cityName(s.embark)}` : '', s.disembark && cityName(s.disembark) !== cityName(s.embark) ? `סיום ב${cityName(s.disembark)}` : ''].filter(Boolean).join(' · ');
    els.push(E.text({ x: M + 9, y: y + 9, w: PW - 2 * M - 9, h: 12, text: sub, size: 10.5, color: 'ink' }));
    y += 27;
  }
  const pts = routePoints(p);
  if (p.settings.routePage !== false && pts.length >= 2 && y < 170) els.push(E.svg({ x: M, y: Math.max(y + 4, 150), w: PW - 2 * M, h: 110, markup: routeSvg(pts), tint: null, role: 'route' }));
  els.push(pageNum());
  return newPage({ kind: 'overview', gen: { type: 'overview' }, elements: els });
}

/* ---------------- route illustration (only verified points: itinerary ports with coordinates, or GPS places) ---------------- */
export function routeSvg(pts) {
  const W = 186, H = 110, pad = 18;
  const lats = pts.map(p => p.lat), lons = pts.map(p => p.lon);
  const lat0 = Math.min(...lats), lat1 = Math.max(...lats), lon0 = Math.min(...lons), lon1 = Math.max(...lons);
  const kx = Math.cos(((lat0 + lat1) / 2) * Math.PI / 180);
  const spanX = Math.max((lon1 - lon0) * kx, 1), spanY = Math.max(lat1 - lat0, 1), sc = Math.min((W - 2 * pad) / spanX, (H - 2 * pad) / spanY);
  const ox = (W - spanX * sc) / 2, oy = (H - spanY * sc) / 2;
  const P = pts.map(q => ({ ...q, x: ox + (q.lon - lon0) * kx * sc, y: H - oy - (q.lat - lat0) * sc }));
  let grid = ''; for (let i = 1; i < 6; i++) grid += `<line x1="${i * W / 6}" y1="0" x2="${i * W / 6}" y2="${H}"/>`; for (let i = 1; i < 4; i++) grid += `<line x1="0" y1="${i * H / 4}" x2="${W}" y2="${i * H / 4}"/>`;
  let d = `M${P[0].x.toFixed(1)} ${P[0].y.toFixed(1)}`; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 - Math.hypot(b.x - a.x, b.y - a.y) * 0.18; d += ` Q${mx.toFixed(1)} ${my.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`; }
  const dots = P.map((q, i) => `<circle cx="${q.x.toFixed(1)}" cy="${q.y.toFixed(1)}" r="3.4" fill="var(--c2)" stroke="var(--paper)" stroke-width="1.2"/><text x="${Math.min(W - 22, Math.max(22, q.x)).toFixed(1)}" y="${(q.y - 5.5).toFixed(1)}" text-anchor="middle" font-size="4.6" fill="var(--ink)" font-weight="700" style="paint-order:stroke;stroke:var(--paper);stroke-width:1.6px" direction="rtl" unicode-bidi="plaintext">${esc(q.name)}</text>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="route-art"><rect width="${W}" height="${H}" rx="4" fill="var(--c3)"/><g stroke="var(--c1)" stroke-opacity=".12" stroke-width=".3">${grid}</g><path d="${d}" fill="none" stroke="var(--c1)" stroke-width="1.3" stroke-dasharray="3 2.2" stroke-linecap="round"/>${dots}<text x="${W - 4}" y="${H - 4}" font-size="3.4" fill="var(--ink)" fill-opacity=".55" text-anchor="end" direction="rtl">איור סכמטי של המסלול, לא מפה מדויקת</text></svg>`;
}

/* ---------------- ship profile ---------------- */
const stripClass = c => String(c || '').replace(/\s*Class$/i, '');
export function shipFacts(ship) {
  const out = []; if (!ship) return out;
  if (ship.grossTonnage) out.push({ v: Number(ship.grossTonnage).toLocaleString('en-US'), l: 'טונות ברוטו' });
  if (ship.lengthM) out.push({ v: `${ship.lengthM}`, l: 'אורך במטרים' });
  if (ship.capacity) out.push({ v: Number(ship.capacity).toLocaleString('en-US'), l: ship.capacityBasis === 'double occupancy' ? 'נוסעים, תפוסה זוגית' : ship.capacityBasis === 'maximum occupancy' ? 'נוסעים, תפוסה מרבית' : 'נוסעים' });
  if (ship.yearBuilt) out.push({ v: `${ship.yearBuilt}`, l: ship.enteredServiceYear ? 'שנת בנייה' : 'שנת בנייה' });
  return out.slice(0, 4);
}
export function shipIntro(ship) {
  if (!ship) return '';
  const bits = [`${ship.name} היא ספינה של ${ship.lineHe}`];
  if (ship.class && !/^secondary/i.test(ship.classSource || '')) bits[0] += `, ממחלקת ${stripClass(ship.class)}`;   // a class from a non-official source is not printed
  let s = bits[0] + '.';
  if (ship.enteredServiceYear) s += ` היא נכנסה לשירות ב-${ship.enteredServiceYear}.`;
  else if (ship.yearBuilt) s += ` היא נבנתה ב-${ship.yearBuilt}.`;
  return s;
}
function shipHeader(ship, y0, pal = {}) {
  return [
    E.text({ x: M, y: y0, w: PW - 2 * M, h: 6, text: ship.lineHe, size: 10, weight: 700, color: 'c1', upper: false, role: 'ship-line' }),
    E.text({ x: M, y: y0 + 6, w: PW - 2 * M, h: 22, text: ship.name, size: 34, font: 'title', color: 'ink', lh: 1.05, role: 'ship-name' }),
  ];
}
function factTiles(facts, y, x0 = M, w = PW - 2 * M) {
  const els = []; if (!facts.length) return els; const cw = (w - (facts.length - 1) * 4) / facts.length;
  facts.forEach((f, i) => { const x = x0 + i * (cw + 4); els.push(E.shape({ x, y, w: cw, h: 24, fill: 'c3', radius: 3 }), E.text({ x, y: y + 3, w: cw, h: 11, text: f.v, size: 17, weight: 700, color: 'c1', align: 'center', font: 'title', ltrNum: true }), E.text({ x: x + 2, y: y + 14, w: cw - 4, h: 8, text: f.l, size: 8.5, align: 'center', color: 'ink' })); });
  return els;
}
const sourceNote = ship => E.text({ x: M, y: PH - 18, w: PW - 2 * M, h: 8, size: 7.5, color: 'ink', opacity: .6, text: `איור סכמטי, לא תוכנית אמיתית של הספינה.${ship.specSource ? ` הנתונים מאתר היצרן, נבדקו ב-${ship.specVerified && /^\d{4}/.test(ship.specVerified) ? ship.specVerified : ship.scopeChecked}.` : ''}` });
function shipMain(ship, memory) {
  const els = [E.shape({ x: 0, y: 0, w: PW, h: 96, fill: 'c3' }), ...shipHeader(ship, 16), E.svg({ x: 0, y: 52, w: PW, h: 62, src: ship.art, role: 'ship-art' })];
  els.push(E.text({ x: M, y: 122, w: PW - 2 * M, h: 22, text: shipIntro(ship), size: 12.5, lh: 1.5, role: 'ship-intro' }));
  const facts = shipFacts(ship); els.push(...factTiles(facts, 148));
  const fac = (ship.facilities || []).slice(0, 8), y0 = facts.length ? 182 : 154;
  if (fac.length) {
    els.push(E.text({ x: M, y: y0, w: PW - 2 * M, h: 8, text: 'מה יש על הסיפון', size: 14, font: 'title', color: 'c1' }));
    fac.forEach((f, i) => els.push(E.text({ x: M + (i % 2) * ((PW - 2 * M) / 2), y: y0 + 12 + Math.floor(i / 2) * 11, w: (PW - 2 * M) / 2 - 4, h: 10, text: `• ${f}`, size: 10.5, lh: 1.2 })));
  }
  if (memory) els.push(memoryPanel(232, 34, 'מהחיים על הסיפון', 'כאן אפשר לכתוב זיכרון מהספינה'));
  els.push(sourceNote(ship), pageNum());
  return els;
}
export function shipOnePage(ship) { return [newPage({ kind: 'ship', gen: { type: 'ship', slug: ship.slug, mode: 'one' }, elements: shipMain(ship, true) })]; }
export function shipTwoPages(ship, photos = []) {
  const b = [E.text({ x: M, y: M + 2, w: PW - 2 * M, h: 10, text: 'על הסיפון', size: 20, font: 'title', color: 'c1' })];
  const rect = [M, 34, PW - 2 * M, 208], ph = photos.slice(0, 6);
  if (ph.length) fitPhotos(ph, rect).forEach(c => b.push(E.photo({ x: c.x, y: c.y, w: c.w, h: c.h, photoId: c.photo.id, radius: 2 })));
  else { const cells = [[0, 0, .5, .5], [.5, 0, .5, .5], [0, .5, .5, .5], [.5, .5, .5, .5]]; cells.forEach(([x, y, w, h]) => b.push(E.photo({ x: rect[0] + x * rect[2] + 1.5, y: rect[1] + y * rect[3] + 1.5, w: w * rect[2] - 3, h: h * rect[3] - 3, photoId: null, radius: 2 }))); }
  b.push(memoryPanel(248, 34, 'מהחיים על הסיפון', 'כאן אפשר לכתוב זיכרונות מהחיים על הסיפון'), pageNum());
  return [newPage({ kind: 'ship', gen: { type: 'ship', slug: ship.slug, mode: 'two', part: 'a' }, elements: shipMain(ship, false) }), newPage({ kind: 'ship', gen: { type: 'ship', slug: ship.slug, mode: 'two', part: 'b' }, elements: b })];
}
/** the traveller's own photos from this cruise: sea days first, then the rest of the cruise days */
export function shipPhotos(p, segId, n = 6) {
  const g = buildGroups(p).filter(x => x.segmentId === segId && x.date);
  const sea = g.filter(x => x.kind === 'sea').flatMap(x => x.photos), rest = g.filter(x => x.kind !== 'sea').flatMap(x => x.photos);
  return [...sea, ...rest].slice(0, n);
}

/* ---------------- day / port / sea pages ---------------- */
const KIND_TITLE = { sea: 'יום בים', travel: 'יום טיסה', undated: 'רגעים נוספים', day: '', port: '' };
export function dayTitle(g) {
  if (g.kind === 'undated') return KIND_TITLE.undated;
  if (g.kind === 'sea') return KIND_TITLE.sea;
  if (g.kind === 'travel') return g.place ? `${KIND_TITLE.travel}, ${g.place}` : KIND_TITLE.travel;
  return g.place || '';
}
export function dayCaption(g) {
  if (g.kind === 'undated') return 'רגעים שלא שויכו לתאריך';
  return [dateShort(g.date), g.kind === 'sea' || !g.place ? '' : g.place].filter(Boolean).join(' · ');
}
function chunkSizes(n) { if (n <= 6) return [n]; if (n <= 12) return [Math.ceil(n / 2), Math.floor(n / 2)]; const out = []; let r = n; while (r > 0) { const k = r > 8 ? 6 : r; out.push(k > 6 ? 6 : k); r -= k > 6 ? 6 : k; } return out; }
export function dayPages(g, opts = {}) {
  const n = g.photos.length, sizes = chunkSizes(n), pages = []; let at = 0;
  sizes.forEach((k, i) => {
    const chunk = g.photos.slice(at, at + k); at += k;
    pages.push(photoPage(g, chunk, i, sizes.length));
  });
  return pages;
}
export function photoPage(g, photos, part = 0, parts = 1) {
  const els = []; const n = photos.length; const only = photos[0];
  const full = n === 1 && aspect(only) < 0.9;      // a portrait photo gets the whole page
  const title = dayTitle(g), cap = dayCaption(g);
  if (full) {
    els.push(E.photo({ x: 0, y: 0, w: PW, h: PH, photoId: only.id, role: 'photo' }));
    els.push(E.shape({ x: 0, y: PH - 38, w: PW, h: 38, fill: 'c1', opacity: .82 }));
    els.push(E.text({ x: M, y: PH - 33, w: PW - 2 * M, h: 12, text: title || cap, size: 20, font: 'title', color: 'paper', role: 'title' }));
    els.push(E.text({ x: M, y: PH - 19, w: PW - 2 * M, h: 8, text: title ? cap : '', size: 10.5, color: 'c2', weight: 700, role: 'caption' }));
    els.push(E.text({ x: M, y: PH - 11, w: PW - 2 * M, h: 7, text: '', placeholder: 'מקום לזיכרון', size: 9.5, color: 'paper', role: 'memory' }));
  } else {
    const head = title ? 36 : 26;
    if (g.kind === 'sea') els.push(wave(0, 12));
    els.push(E.text({ x: M, y: 12, w: PW - 2 * M, h: 7, text: parts > 1 ? `${cap} (${part + 1}/${parts})` : cap, size: 9.5, weight: 700, color: 'c1', role: 'caption' }));
    if (title) els.push(E.text({ x: M, y: 19, w: PW - 2 * M, h: 14, text: title, size: 26, font: 'title', color: 'ink', lh: 1.05, role: 'title' }));
    const rect = [M, head + 6, PW - 2 * M, 236 - head - 6];
    fitPhotos(photos, rect).forEach(c => els.push(E.photo({ x: c.x, y: c.y, w: c.w, h: c.h, photoId: c.photo.id, radius: 1.5, role: 'photo' })));
    els.push(memoryPanel(242, 40, 'זיכרון מהיום הזה'));
    els.push(pageNum());
  }
  return newPage({ kind: 'day', gen: { type: 'day', key: g.key, part, parts }, elements: els });
}

export function closing(p) {
  const els = [E.shape({ x: 0, y: 0, w: PW, h: PH, fill: 'c3' }), wave(PH - 40, 40), E.text({ x: M, y: 60, w: PW - 2 * M, h: 30, text: 'ומה זכרנו?', size: 34, font: 'title', color: 'c1', role: 'title' }),
    E.text({ x: M, y: 100, w: PW - 2 * M, h: 100, text: '', placeholder: 'כאן אפשר לכתוב מה הכי נשאר מהטיול', size: 13, lh: 1.7, role: 'memory' }), E.text({ x: M, y: 250, w: PW - 2 * M, h: 8, text: p.name, size: 11, color: 'c1', weight: 700, role: 'footer' })];
  return newPage({ kind: 'closing', gen: { type: 'closing' }, elements: els });
}

/** keeps a two-page ship spread on a true spread (even page on the right): a quiet memory page */
export const fillerPage = () => newPage({ kind: 'free', gen: { type: 'filler' }, elements: [memoryPanel(100, 90, 'זיכרונות', 'כאן אפשר לכתוב או להוסיף תמונות'), pageNum()] });

/* ---------------- whole first draft ---------------- */
export function generateBooklet(p, catalog) {
  const pages = [cover(p), overview(p)];
  const groups = buildGroups(p);
  if (p.settings.includeShip !== false && p.settings.shipMode !== 'none') {
    const seen = new Set();
    for (const s of p.segments || []) {
      if (s.kind !== 'cruise' || !s.ship?.slug || seen.has(s.ship.slug)) continue; seen.add(s.ship.slug);
      const ship = catalog.ships.find(x => x.slug === s.ship.slug); if (!ship) continue;
      if (p.settings.shipMode === 'two') {
        if ((pages.length + 1) % 2 === 1) pages.push(fillerPage());
        pages.push(...shipTwoPages(ship, shipPhotos(p, s.id)));
      } else pages.push(...shipOnePage(ship));
    }
  }
  for (const g of groups) pages.push(...dayPages(g));
  pages.push(closing(p));
  return pages;
}

/** rebuild one generated page from the current assignments; manual pages return null */
export function regeneratePage(p, page, catalog) {
  const g = page.gen; if (!g) return null;
  if (g.type === 'cover') return cover(p);
  if (g.type === 'overview') return overview(p);
  if (g.type === 'closing') return closing(p);
  if (g.type === 'ship') { const ship = catalog.ships.find(x => x.slug === g.slug); if (!ship) return null; const seg = (p.segments || []).find(x => x.ship?.slug === g.slug); return g.mode === 'two' ? shipTwoPages(ship, shipPhotos(p, seg?.id))[g.part === 'b' ? 1 : 0] : shipOnePage(ship)[0]; }
  if (g.type === 'day') { const grp = buildGroups(p).find(x => x.key === g.key); if (!grp) return null; const sizes = chunkSizes(grp.photos.length); const at = sizes.slice(0, g.part).reduce((a, b) => a + b, 0); const chunk = grp.photos.slice(at, at + (sizes[g.part] || 0)); if (!chunk.length) return null; return photoPage(grp, chunk, g.part, sizes.length); }
  return null;
}
/** blank / photo / text / ship / route pages from the "add page" menu */
export function pageFromTemplate(id, p, catalog) {
  if (id === 'blank') return [newPage({ kind: 'free', elements: [pageNum()] })];
  if (id.startsWith('photos')) { const n = +id.slice(6); const cells = T[n][0].map(([a, b, c, d]) => E.photo({ x: M + a * (PW - 2 * M) + 1.5, y: M + 20 + b * 220 + 1.5, w: c * (PW - 2 * M) - 3, h: d * 220 - 3, photoId: null, radius: 1.5 })); return [newPage({ kind: 'free', elements: [E.text({ x: M, y: M, w: PW - 2 * M, h: 14, text: 'כותרת', size: 22, font: 'title', color: 'c1' }), ...cells, pageNum()] })]; }
  if (id === 'text') return [newPage({ kind: 'free', elements: [E.text({ x: M, y: 30, w: PW - 2 * M, h: 20, text: 'זיכרונות', size: 28, font: 'title', color: 'c1' }), E.text({ x: M, y: 62, w: PW - 2 * M, h: 190, text: '', placeholder: 'כאן אפשר לכתוב', size: 13, lh: 1.7 }), pageNum()] })];
  if (id === 'route') { const pts = routePoints(p); return [newPage({ kind: 'free', gen: { type: 'route' }, elements: [E.text({ x: M, y: 24, w: PW - 2 * M, h: 16, text: 'המסלול שלנו', size: 26, font: 'title', color: 'c1' }), pts.length >= 2 ? E.svg({ x: M, y: 60, w: PW - 2 * M, h: 110, markup: routeSvg(pts), role: 'route' }) : E.text({ x: M, y: 60, w: PW - 2 * M, h: 20, text: 'אין עדיין מספיק מקומות מאומתים לציור מסלול', size: 11 }), pageNum()] })]; }
  if (id === 'ship1' || id === 'ship2') { const s = (p.segments || []).find(x => x.ship?.slug)?.ship; const ship = s && catalog.ships.find(x => x.slug === s.slug); if (!ship) return null; return id === 'ship1' ? shipOnePage(ship) : shipTwoPages(ship, shipPhotos(p, (p.segments || []).find(x => x.ship?.slug)?.id)); }
  return null;
}
