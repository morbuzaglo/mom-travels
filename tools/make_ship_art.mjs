// Generates one schematic side-profile SVG per ship from a small set of class archetypes (original artwork, no deck plans).
// Colours are CSS variables so the booklet palette recolours every ship: --art-hull, --art-stripe, --art-super, --art-line, --art-accent, --art-glass.
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(here, '../web/assets/ships');
fs.mkdirSync(OUT, { recursive: true });

// Archetype = how the silhouette is built. This is artwork, not a statement of the real ship class.
export const ARCH = {
  icon:      { x0: 70, x1: 945, hull: 52, tiers: [{ a: 150, b: 880, h: 40 }, { a: 190, b: 820, h: 38 }, { a: 240, b: 760, h: 36 }, { a: 300, b: 700, h: 30 }], funnels: [{ x: 300, w: 38, h: 40 }], feats: ['dome:700', 'slides:360', 'pool:560'], bow: 'rake' },
  oasis:     { x0: 60, x1: 950, hull: 50, tiers: [{ a: 120, b: 400, h: 52 }, { a: 140, b: 380, h: 44 }, { a: 170, b: 350, h: 40 }, { a: 440, b: 520, h: 40 }, { a: 560, b: 880, h: 48 }, { a: 590, b: 850, h: 44 }, { a: 640, b: 800, h: 34 }], funnels: [{ x: 250, w: 36, h: 36 }, { x: 330, w: 36, h: 36 }], feats: ['zip:470', 'crown:700'], bow: 'rake' },
  quantum:   { x0: 70, x1: 950, hull: 48, tiers: [{ a: 140, b: 870, h: 52 }, { a: 190, b: 820, h: 46 }, { a: 260, b: 740, h: 40 }], funnels: [{ x: 330, w: 40, h: 34 }], feats: ['northstar:520', 'pool:640'], bow: 'rake' },
  freedom:   { x0: 80, x1: 945, hull: 46, tiers: [{ a: 150, b: 860, h: 44 }, { a: 200, b: 800, h: 44 }, { a: 280, b: 700, h: 36 }], funnels: [{ x: 360, w: 44, h: 42 }], feats: ['rock:392', 'crown:690'], bow: 'rake' },
  radiance:  { x0: 100, x1: 930, hull: 44, tiers: [{ a: 170, b: 840, h: 42 }, { a: 240, b: 760, h: 40 }, { a: 340, b: 660, h: 30 }], funnels: [{ x: 520, w: 36, h: 38 }], feats: ['glass:690', 'crown:300'], bow: 'rake' },
  vision:    { x0: 120, x1: 920, hull: 42, tiers: [{ a: 190, b: 820, h: 40 }, { a: 270, b: 740, h: 38 }], funnels: [{ x: 500, w: 34, h: 40 }], feats: ['crown:640'], bow: 'rake' },
  ncl_modern:{ x0: 60, x1: 955, hull: 50, tiers: [{ a: 130, b: 880, h: 46 }, { a: 180, b: 830, h: 42 }, { a: 250, b: 760, h: 36 }, { a: 330, b: 690, h: 24 }], funnels: [{ x: 470, w: 36, h: 28 }], feats: ['slides:300', 'track:620'], bow: 'plumb' },
  ncl_classic:{x0: 100, x1: 935, hull: 44, tiers: [{ a: 170, b: 850, h: 42 }, { a: 250, b: 770, h: 38 }, { a: 340, b: 670, h: 24 }], funnels: [{ x: 440, w: 40, h: 34 }], feats: [], bow: 'rake' },
  msc_world: { x0: 60, x1: 955, hull: 50, tiers: [{ a: 110, b: 890, h: 46 }, { a: 160, b: 840, h: 44 }, { a: 220, b: 780, h: 38 }, { a: 300, b: 700, h: 28 }], funnels: [{ x: 520, w: 34, h: 30 }], feats: ['glass:130', 'slides:430'], bow: 'plumb' },
  msc_merav: { x0: 70, x1: 950, hull: 48, tiers: [{ a: 130, b: 880, h: 48 }, { a: 190, b: 820, h: 44 }, { a: 250, b: 750, h: 36 }, { a: 330, b: 670, h: 22 }], funnels: [{ x: 560, w: 38, h: 30 }], feats: ['arch:240', 'glass:150'], bow: 'plumb' },
  msc_seaside:{x0: 70, x1: 950, hull: 48, tiers: [{ a: 130, b: 880, h: 46 }, { a: 200, b: 810, h: 44 }, { a: 270, b: 740, h: 34 }], funnels: [{ x: 540, w: 36, h: 30 }], feats: ['glass:150', 'pool:640'], bow: 'plumb' },
  msc_fantasia:{x0: 90, x1: 940, hull: 46, tiers: [{ a: 160, b: 860, h: 44 }, { a: 230, b: 790, h: 42 }, { a: 330, b: 690, h: 28 }], funnels: [{ x: 520, w: 46, h: 38 }], feats: ['crown:300'], bow: 'rake' },
  msc_classic:{x0: 110, x1: 930, hull: 42, tiers: [{ a: 180, b: 840, h: 40 }, { a: 260, b: 760, h: 36 }], funnels: [{ x: 500, w: 40, h: 36 }], feats: [], bow: 'rake' },
};
const SHIPS = {
  icon: ['Icon of the Seas', 'Star of the Seas', 'Legend of the Seas', 'Hero of the Seas'],
  oasis: ['Oasis of the Seas', 'Allure of the Seas', 'Harmony of the Seas', 'Symphony of the Seas', 'Wonder of the Seas', 'Utopia of the Seas'],
  quantum: ['Quantum of the Seas', 'Anthem of the Seas', 'Ovation of the Seas', 'Spectrum of the Seas', 'Odyssey of the Seas'],
  freedom: ['Freedom of the Seas', 'Liberty of the Seas', 'Independence of the Seas', 'Voyager of the Seas', 'Explorer of the Seas', 'Adventure of the Seas', 'Navigator of the Seas', 'Mariner of the Seas'],
  radiance: ['Radiance of the Seas', 'Brilliance of the Seas', 'Serenade of the Seas', 'Jewel of the Seas'],
  vision: ['Vision of the Seas', 'Rhapsody of the Seas', 'Grandeur of the Seas', 'Enchantment of the Seas'],
  ncl_modern: ['Norwegian Breakaway', 'Norwegian Getaway', 'Norwegian Escape', 'Norwegian Bliss', 'Norwegian Joy', 'Norwegian Encore', 'Norwegian Prima', 'Norwegian Viva', 'Norwegian Aqua', 'Norwegian Luna', 'Norwegian Aura', 'Norwegian Bella', 'Norwegian Epic'],
  ncl_classic: ['Norwegian Dawn', 'Norwegian Star', 'Norwegian Sun', 'Norwegian Spirit', 'Norwegian Jewel', 'Norwegian Jade', 'Norwegian Gem', 'Norwegian Pearl', 'Pride of America'],
  msc_world: ['MSC World Europa', 'MSC World America', 'MSC World Asia', 'MSC World Atlantic'],
  msc_merav: ['MSC Meraviglia', 'MSC Bellissima', 'MSC Grandiosa', 'MSC Virtuosa', 'MSC Euribia'],
  msc_seaside: ['MSC Seaside', 'MSC Seaview', 'MSC Seashore', 'MSC Seascape'],
  msc_fantasia: ['MSC Fantasia', 'MSC Splendida', 'MSC Divina', 'MSC Preziosa'],
  msc_classic: ['MSC Musica', 'MSC Orchestra', 'MSC Poesia', 'MSC Magnifica', 'MSC Armonia', 'MSC Sinfonia', 'MSC Lirica', 'MSC Opera'],
};
export const archOf = name => Object.keys(SHIPS).find(k => SHIPS[k].includes(name)) || 'msc_classic';
export const slug = n => n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const WATER = 232;   // waterline y
function windows(a, b, y, h) {          // rows of small windows, the schematic's "linework"
  let s = ''; const rows = h > 34 ? 2 : 1;
  for (let r = 0; r < rows; r++) for (let x = a + 12; x < b - 8; x += 11) s += `<rect x="${x}" y="${y + 9 + r * 15}" width="5" height="5" rx="1"/>`;
  return `<g class="win">${s}</g>`;
}
export function shipSvg(arch, title) {
  const A = ARCH[arch]; let y = WATER - A.hull;                 // top of hull
  const bowX = A.x1, rake = A.bow === 'rake' ? 62 : 28;
  const hull = `M${A.x0} ${y} L${bowX - rake} ${y} Q${bowX + 8} ${y + 4} ${bowX} ${y + 14} L${bowX - 26} ${WATER} L${A.x0 + 26} ${WATER} Q${A.x0 - 8} ${WATER - 12} ${A.x0} ${y} Z`;
  let body = `<path class="hull" d="${hull}"/><path class="stripe" d="M${A.x0 + 2} ${y + 10} L${bowX - rake + 6} ${y + 10} Q${bowX - 6} ${y + 13} ${bowX - 10} ${y + 22} L${bowX - 18} ${y + 22} L${A.x0 + 2} ${y + 22} Z"/>`;
  const tierTops = [];   // each deck sits on whatever it overlaps (hull top if nothing), so side-by-side blocks stay on the hull
  A.tiers.forEach((t, i) => { const base = Math.min(y, ...tierTops.filter(q => q.a < t.b && q.b > t.a).map(q => q.y)); const top = base - t.h; tierTops.push({ ...t, y: top }); body += `<rect class="super" x="${t.a}" y="${top}" width="${t.b - t.a}" height="${t.h}" rx="${i ? 4 : 2}"/>${windows(t.a, t.b, top, t.h)}`; });
  const roof = Math.min(y, ...tierTops.map(t => t.y));
  const yAt = x => { let r = y; for (const t of tierTops) if (x >= t.a && x <= t.b) r = Math.min(r, t.y); return r; };
  for (const f of A.funnels) { const fy = yAt(f.x) - f.h; body += `<path class="funnel" d="M${f.x - f.w / 2} ${yAt(f.x)} L${f.x - f.w / 2 + 5} ${fy} L${f.x + f.w / 2 - 2} ${fy - 4} L${f.x + f.w / 2 + 4} ${yAt(f.x)} Z"/><rect class="accent" x="${f.x - f.w / 2 + 2}" y="${fy + 7}" width="${f.w - 2}" height="7"/>`; }
  for (const spec of A.feats) {
    const [k, xs] = spec.split(':'), x = +xs, ty = yAt(x);
    if (k === 'dome') body += `<path class="glass" d="M${x - 46} ${ty} A46 46 0 0 1 ${x + 46} ${ty} Z"/><path class="line" d="M${x} ${ty - 46} V${ty} M${x - 28} ${ty - 36} L${x - 14} ${ty} M${x + 28} ${ty - 36} L${x + 14} ${ty}"/>`;
    if (k === 'slides') body += `<path class="line thick" d="M${x} ${ty} L${x + 8} ${ty - 40} L${x + 60} ${ty - 28} L${x + 14} ${ty - 16} L${x + 70} ${ty - 4}"/><circle class="accent" cx="${x + 8}" cy="${ty - 44}" r="5"/>`;
    if (k === 'northstar') body += `<path class="line thick" d="M${x} ${ty} V${ty - 70} L${x + 36} ${ty - 70}"/><circle class="glass" cx="${x + 44}" cy="${ty - 70}" r="14"/>`;
    if (k === 'rock') body += `<rect class="accent" x="${x}" y="${ty - 30}" width="14" height="30"/><path class="line" d="M${x + 3} ${ty - 24} h8 M${x + 3} ${ty - 16} h8 M${x + 3} ${ty - 8} h8"/>`;
    if (k === 'crown') body += `<rect class="glass" x="${x - 22}" y="${ty - 18}" width="44" height="18" rx="9"/>`;
    if (k === 'glass') body += `<path class="glass" d="M${x} ${ty} V${ty - 26} Q${x + 50} ${ty - 40} ${x + 100} ${ty - 26} V${ty} Z"/>`;
    if (k === 'pool') body += `<rect class="glass" x="${x}" y="${ty - 8}" width="70" height="8" rx="2"/><path class="line" d="M${x + 6} ${ty - 22} v14 M${x + 62} ${ty - 22} v14"/>`;
    if (k === 'zip') body += `<path class="line thick" d="M${x - 130} ${ty - 58} L${x + 130} ${ty - 58}"/><circle class="accent" cx="${x - 130}" cy="${ty - 58}" r="4"/><circle class="accent" cx="${x + 130}" cy="${ty - 58}" r="4"/>`;
    if (k === 'track') body += `<path class="line thick" d="M${x} ${ty - 6} h70 q14 0 14 -9 q0 -9 -14 -9 h-70 q-14 0 -14 9 q0 9 14 9z"/>`;
    if (k === 'arch') body += `<path class="line thick" d="M${x} ${ty} Q${x + 200} ${ty - 82} ${x + 400} ${ty}"/>`;
  }
  const vt = Math.round(roof - 50);
  const waves = `<path class="wave" d="M0 ${WATER + 6} q25 -12 50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 V300 H0 Z"/><path class="wave2" d="M0 ${WATER + 22} q25 -10 50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 V300 H0 Z"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ${vt} 1000 ${300 - vt}" role="img" aria-label="${title}" class="ship-art"><title>${title}</title><style>
.hull{fill:var(--art-hull,#1c3d5a)}.stripe{fill:var(--art-stripe,#c9a24b)}.super{fill:var(--art-super,#f6f3ec);stroke:var(--art-line,#1b2a38);stroke-width:2.5}
.funnel{fill:var(--art-hull,#1c3d5a);stroke:var(--art-line,#1b2a38);stroke-width:2.5}.accent{fill:var(--art-accent,#c9a24b)}.glass{fill:var(--art-glass,#bfe0ee);stroke:var(--art-line,#1b2a38);stroke-width:2}
.line{fill:none;stroke:var(--art-line,#1b2a38);stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round}.thick{stroke-width:4}.win rect{fill:var(--art-line,#1b2a38);opacity:.45}
.wave{fill:var(--art-wave,#8cc7e0);opacity:.75}.wave2{fill:var(--art-wave,#8cc7e0);opacity:.45}.hull,.stripe{stroke:none}</style>${body}${waves}</svg>`;
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  let n = 0;
  for (const [arch, names] of Object.entries(SHIPS)) for (const name of names) { fs.writeFileSync(path.join(OUT, slug(name) + '.svg'), shipSvg(arch, name + ' – איור סכמטי'), 'utf8'); n++; }
  console.log('ship SVGs written:', n);
}
