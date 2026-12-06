// Booklet document model: palettes, fonts, page and element factories. Pure data, no DOM.
import { uid, clone } from './util.js';

export const PAGE = { w: 210, h: 297, margin: 12 };           // A4 portrait, mm. Safe area for print = margin on every side.
export const PALETTES = [
  { id: 'med', name: 'ים תיכוני', c1: '#0b5d8a', c2: '#f2a541', c3: '#e6f1f6', ink: '#14212b', paper: '#fffdf8' },
  { id: 'sunset', name: 'שקיעה בקריביים', c1: '#c8405a', c2: '#ffb347', c3: '#fde9e4', ink: '#2a1620', paper: '#fffaf6' },
  { id: 'fjord', name: 'פיורד', c1: '#1f6f6b', c2: '#e07a5f', c3: '#e3f1ee', ink: '#12302e', paper: '#fbfdfb' },
  { id: 'orchid', name: 'סחלב', c1: '#6b4ea0', c2: '#f2b53e', c3: '#eee8f7', ink: '#231a35', paper: '#fdfbff' },
  { id: 'coral', name: 'ים סוף', c1: '#0e7c86', c2: '#ff7f50', c3: '#dff3f3', ink: '#0f2e32', paper: '#fcfefe' },
  { id: 'classic', name: 'קלאסי', c1: '#1c3d5a', c2: '#c9a24b', c3: '#f1ede3', ink: '#1b2a38', paper: '#fffdf7' },
];
export const FONTS = [
  { id: 'heebo', name: 'Heebo', css: "'Heebo','Rubik',system-ui,sans-serif" },
  { id: 'rubik', name: 'Rubik', css: "'Rubik','Heebo',system-ui,sans-serif" },
  { id: 'assistant', name: 'Assistant', css: "'Assistant','Heebo',system-ui,sans-serif" },
  { id: 'frank', name: 'Frank Ruhl Libre', css: "'Frank Ruhl Libre',Georgia,serif" },
  { id: 'secular', name: 'Secular One', css: "'Secular One','Heebo',sans-serif" },
];
export const fontCss = id => (FONTS.find(f => f.id === id) || FONTS[0]).css;
export const paletteVars = pal => ({ '--c1': pal.c1, '--c2': pal.c2, '--c3': pal.c3, '--ink': pal.ink, '--paper': pal.paper });
export const resolveColor = (c, pal) => (['c1', 'c2', 'c3', 'ink', 'paper'].includes(c) ? pal[c] : c);

export const KIND_HE = { flight: 'טיסה', land: 'חופשה ביבשה', cruise: 'הפלגה' };
export const TYPE_HE = { flight: 'טיול עם טיסה', cruise: 'הפלגה', combo: 'טיסה והפלגה' };

export function newProject({ name = 'הטיול שלנו', type = 'combo', dateFrom = '', dateTo = '', paletteId = 'med' } = {}) {
  const pal = PALETTES.find(p => p.id === paletteId) || PALETTES[0];
  return { id: uid('trip'), v: 1, name, type, dateFrom, dateTo, palette: { ...clone(pal) }, titleFont: 'secular', bodyFont: 'heebo', segments: [], photos: [], pages: [], settings: { shipMode: 'one', includeShip: true, routePage: true }, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
}
export const newSegment = (kind = 'land') => ({ id: uid('seg'), kind, title: '', dateFrom: '', dateTo: '', ship: null, embark: '', disembark: '', ports: [] });

/* ---- elements: positions and sizes in mm, rotation in degrees ---- */
const base = (type, o) => ({ id: uid('e'), type, x: 0, y: 0, w: 50, h: 20, rot: 0, ...o });
export const E = {
  text: o => base('text', { text: '', size: 11, weight: 400, color: 'ink', align: 'start', font: 'body', lh: 1.35, ls: 0, upper: false, placeholder: '', bg: null, pad: 0, valign: 'top', ...o }),
  photo: o => base('photo', { photoId: null, fx: .5, fy: .5, zoom: 1, rot90: 0, radius: 0, border: 0, borderColor: 'paper', shadow: false, ...o }),
  shape: o => base('shape', { fill: 'c3', radius: 0, opacity: 1, ...o }),
  svg: o => base('svg', { src: '', markup: '', tint: null, ...o }),
};
export const newPage = (o = {}) => ({ id: uid('pg'), kind: 'free', bg: 'paper', gen: null, elements: [], ...o });

/** page kinds the user can add from the menu */
export const PAGE_TEMPLATES = [
  { id: 'blank', name: 'עמוד ריק' }, { id: 'photos1', name: 'תמונה אחת גדולה' }, { id: 'photos2', name: 'שתי תמונות' }, { id: 'photos3', name: 'שלוש תמונות' },
  { id: 'photos4', name: 'ארבע תמונות' }, { id: 'photos6', name: 'שש תמונות' }, { id: 'text', name: 'עמוד טקסט וזיכרונות' }, { id: 'ship1', name: 'פרופיל ספינה (עמוד)' }, { id: 'ship2', name: 'פרופיל ספינה (שני עמודים)' }, { id: 'route', name: 'מפת מסלול' },
];
