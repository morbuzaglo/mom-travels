// Demo trip: original, programmatically drawn pictures (no third-party imagery, no licence issues).
// The trip itself is fictional and labelled as a demo. Some photos deliberately lack GPS or a date, so the review screen has something to show.
import { newProject, newSegment, PALETTES } from './model.js';
import { addGenerated } from './photos.js';
import { saveProject } from './store.js';
import { autoAssign } from './organize.js';
import { generateBooklet } from './layouts.js';
import { hash01 } from './util.js';

function rnd(seed) { let s = Math.floor(seed * 1e9) % 2147483647 || 1; return () => (s = s * 48271 % 2147483647) / 2147483647; }
function scene(kind, w, h, seed) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), R = rnd(seed);
  const sky = { night: ['#0b1030', '#2c3a78'], dawn: ['#f6b27a', '#6d86c9'], day: ['#4aa3e0', '#cfe9f7'], sunset: ['#f2735a', '#ffd38a'] };
  const mode = { airport: 'dawn', plane: 'day', city: 'sunset', port: 'day', sea: 'day', seaset: 'sunset', deck: 'day', night: 'night', hill: 'day', cabin: 'dawn' }[kind] || 'day';
  const [a, b] = sky[mode]; const gr = g.createLinearGradient(0, 0, 0, h * 0.62); gr.addColorStop(0, a); gr.addColorStop(1, b); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const horizon = h * (kind === 'plane' ? 0.78 : 0.62);
  if (mode === 'night') { for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + R() * 0.6})`; g.fillRect(R() * w, R() * horizon, 2, 2); } }
  else { g.fillStyle = mode === 'sunset' ? '#ffe9b0' : '#fff6cf'; g.beginPath(); g.arc(w * (0.2 + R() * 0.6), horizon * (mode === 'sunset' ? 0.88 : 0.35), w * 0.05, 0, 7); g.fill(); }
  if (mode !== 'night') for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(255,255,255,.55)'; const x = R() * w, y = R() * horizon * 0.6; for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(x + k * w * 0.03, y + (k % 2) * 6, w * 0.05, h * 0.02, 0, 0, 7); g.fill(); } }
  // sea / ground
  const sea = g.createLinearGradient(0, horizon, 0, h); sea.addColorStop(0, mode === 'sunset' ? '#e08a6b' : '#2f87b5'); sea.addColorStop(1, mode === 'night' ? '#050a1c' : '#0a4a73'); g.fillStyle = sea; g.fillRect(0, horizon, w, h - horizon);
  g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 2; for (let i = 0; i < 26; i++) { const y = horizon + R() * (h - horizon), x = R() * w; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 30, y - 6, x + 70, y); g.stroke(); }
  if (kind === 'city' || kind === 'port') {            // skyline of boxes with windows, bell tower
    let x = -10; while (x < w) { const bw = 40 + R() * 70, bh = h * (0.08 + R() * 0.2); g.fillStyle = ['#e8d5b5', '#d9b38c', '#f2e6cf', '#c98f6b'][Math.floor(R() * 4)]; g.fillRect(x, horizon - bh, bw, bh + 4); g.fillStyle = 'rgba(40,40,60,.5)'; for (let wy = horizon - bh + 10; wy < horizon - 8; wy += 18) for (let wx = x + 8; wx < x + bw - 8; wx += 16) g.fillRect(wx, wy, 6, 9); x += bw + 2; }
    g.fillStyle = '#b45f3c'; g.beginPath(); g.moveTo(w * 0.7, horizon - h * 0.3); g.lineTo(w * 0.72, horizon - h * 0.36); g.lineTo(w * 0.74, horizon - h * 0.3); g.fill();
  }
  if (kind === 'hill') { g.fillStyle = '#3c7a4a'; g.beginPath(); g.moveTo(0, horizon); for (let x = 0; x <= w; x += 20) g.lineTo(x, horizon - h * 0.16 * (0.4 + 0.6 * Math.sin(x / w * 5 + seed * 7) ** 2)); g.lineTo(w, horizon); g.fill(); }
  if (kind === 'airport' || kind === 'plane') {                // wing + window frame
    g.fillStyle = 'rgba(230,235,240,.95)'; g.beginPath(); g.moveTo(0, h * 0.8); g.lineTo(w * 0.7, h * 0.62); g.lineTo(w * 0.74, h * 0.66); g.lineTo(0, h * 0.95); g.fill();
    if (kind === 'plane') { g.strokeStyle = '#f7f7f7'; g.lineWidth = w * 0.05; g.strokeRect(-w * 0.02, -w * 0.02, w * 1.04, h + w * 0.04); }
  }
  if (kind === 'deck' || kind === 'sea' || kind === 'seaset') {  // ship rail + deck chairs
    g.fillStyle = '#f4f4f4'; g.fillRect(0, h * 0.84, w, h * 0.16); g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, h * 0.8); g.lineTo(w, h * 0.8); g.stroke();
    for (let x = 20; x < w; x += 36) { g.fillStyle = '#fff'; g.fillRect(x, h * 0.8, 5, h * 0.06); }
    g.fillStyle = '#e8873a'; g.fillRect(w * 0.1, h * 0.88, w * 0.14, h * 0.05); g.fillStyle = '#0b5d8a'; g.fillRect(w * 0.3, h * 0.88, w * 0.14, h * 0.05);
  }
  if (kind === 'cabin') { g.fillStyle = '#f2ece0'; g.fillRect(0, h * 0.7, w, h * 0.3); g.fillStyle = '#c9695a'; g.fillRect(w * 0.1, h * 0.62, w * 0.5, h * 0.2); g.fillStyle = '#fff'; g.fillRect(w * 0.12, h * 0.6, w * 0.2, h * 0.08); }
  const v = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.4, w / 2, h / 2, Math.max(w, h) * 0.75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.28)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
  return c;
}
const L = [1600, 1067], P = [1067, 1600];
// [name, scene, orientation, takenLocal, tzOffset, lat, lon]    null = missing on purpose
const PHOTOS = [
  ['IMG_1001.JPG', 'airport', L, '2026-09-11T22:40:00', '+03:00', 32.0114, 34.8867],
  ['IMG_1002.JPG', 'plane', P, '2026-09-11T23:55:00', '+03:00', null, null],
  ['IMG_1003.JPG', 'plane', L, '2026-09-12T00:35:00', '+03:00', null, null],
  ['IMG_1004.JPG', 'city', L, '2026-09-12T10:20:00', '+02:00', 41.3851, 2.1734],
  ['IMG_1005.JPG', 'city', P, '2026-09-12T12:05:00', '+02:00', 41.3874, 2.1686],
  ['IMG_1006.JPG', 'deck', L, '2026-09-12T18:30:00', '+02:00', 41.35, 2.18],
  ['IMG_1007.JPG', 'seaset', L, '2026-09-12T19:50:00', '+02:00', null, null],
  ['IMG_1008.JPG', 'port', L, '2026-09-13T10:00:00', '+02:00', 43.2965, 5.3698],
  ['IMG_1009.JPG', 'port', P, '2026-09-13T11:15:00', '+02:00', 43.2951, 5.3744],
  ['IMG_1010.JPG', 'city', L, '2026-09-13T13:40:00', '+02:00', 43.2980, 5.3710],
  ['IMG_1011.JPG', 'port', L, '2026-09-14T09:45:00', '+02:00', 44.4056, 8.9463],
  ['IMG_1012.JPG', 'hill', L, '2026-09-14T12:10:00', '+02:00', 44.41, 8.93],
  ['IMG_1013.JPG', 'sea', L, '2026-09-16T09:10:00', '+02:00', 40.2, 11.4],
  ['IMG_1014.JPG', 'deck', P, '2026-09-16T11:30:00', '+02:00', 40.3, 11.3],
  ['IMG_1015.JPG', 'seaset', L, '2026-09-16T19:20:00', '+02:00', null, null],
  ['IMG_1016.JPG', 'sea', L, '2026-09-16T15:00:00', '+02:00', 40.1, 11.5],
  ['IMG_1017.JPG', 'port', L, '2026-09-15T10:30:00', '+02:00', 42.0924, 11.7960],
  ['IMG_1018.JPG', 'city', P, '2026-09-15T14:10:00', '+02:00', 41.9028, 12.4964],
  ['IMG_1019.JPG', 'city', L, '2026-09-18T16:30:00', '+02:00', 41.3902, 2.1540],
  ['IMG_1020.JPG', 'night', L, '2026-09-18T21:05:00', '+02:00', 41.3809, 2.1228],
  ['IMG_1021.JPG', 'cabin', L, null, null, null, null],                         // no capture date at all
  ['IMG_1022.JPG', 'sea', P, '2026-09-17T08:40:00', '+02:00', 39.5696, 2.6502],  // Palma: GPS only
];

export async function createDemo(catalog, onProgress = () => { }) {
  const p = newProject({ name: 'סתיו בים התיכון (דוגמה)', type: 'combo', dateFrom: '2026-09-11', dateTo: '2026-09-19', paletteId: 'med' });
  p.demo = true;
  const ship = catalog.ships.find(s => s.name === 'MSC Seaside') || catalog.ships.find(s => s.line === 'MSC');
  const f1 = newSegment('flight'); f1.title = 'טיסה לברצלונה'; f1.dateFrom = '2026-09-11'; f1.dateTo = '2026-09-12';
  const c = newSegment('cruise'); c.title = 'הפלגה בים התיכון'; c.dateFrom = '2026-09-12'; c.dateTo = '2026-09-18'; c.ship = { slug: ship.slug, name: ship.name, line: ship.line };
  c.embark = 'ברצלונה'; c.disembark = 'ברצלונה';
  c.ports = [{ date: '2026-09-13', name: 'מרסיי', lat: 43.2965, lon: 5.3698 }, { date: '2026-09-14', name: 'ג׳נואה', lat: 44.4056, lon: 8.9463 }, { date: '2026-09-15', name: 'רומא (צ׳יוויטבקיה)', lat: 42.0924, lon: 11.796 }, { date: '2026-09-17', name: 'פלמה דה מיורקה', lat: 39.5696, lon: 2.6502 }];
  const land = newSegment('land'); land.title = 'יום אחרון בברצלונה'; land.dateFrom = '2026-09-18'; land.dateTo = '2026-09-19';
  p.segments = [f1, c, land];
  let i = 0;
  for (const [name, kind, [w, h], t, tz, lat, lon] of PHOTOS) { onProgress(++i, PHOTOS.length); await addGenerated(p, { name, canvas: scene(kind, w, h, hash01(name)), takenLocal: t, tzOffset: tz, lat, lon }); }
  autoAssign(p);
  p.pages = generateBooklet(p, catalog);
  await saveProject(p);
  return p;
}
