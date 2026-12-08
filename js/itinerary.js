// Reads a pasted day-by-day cruise itinerary (copied from the cruise line's site, a booking page, the MSC/NCL/RCI app, or an e-mail)
// and turns it into { embark, disembark, ports:[{date,name,lat?,lon?,arrive?,depart?}] }. Nothing is invented: anything it cannot read is reported back.
import { PLACES, cityOf } from './gazetteer.js';

const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
const HE_MONTHS = { 'ינואר': 1, 'פברואר': 2, 'מרץ': 3, 'אפריל': 4, 'מאי': 5, 'יוני': 6, 'יולי': 7, 'אוגוסט': 8, 'ספטמבר': 9, 'אוקטובר': 10, 'נובמבר': 11, 'דצמבר': 12 };
const iso = (y, m, d) => (m >= 1 && m <= 12 && d >= 1 && d <= 31) ? `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` : null;
const SEA = /^(at sea|sea day|cruising|day at sea|בים|יום בים|שיט)\b/i;
const COUNTRIES = /,\s*(italy|spain|france|greece|malta|croatia|turkey|türkiye|cyprus|israel|portugal|monaco|montenegro|albania|egypt|tunisia|morocco|germany|norway|denmark|sweden|estonia|finland|uk|united kingdom|england|usa|united states|bahamas|mexico|jamaica|canada|netherlands|belgium|ireland|iceland|japan|australia|new zealand)\b.*$/i;

/** first date found in a string, or null. `year` is used when the text has none. */
export function findDate(s, year) {
  let m;
  if ((m = s.match(/\b(\d{4})-(\d{2})-(\d{2})\b/))) return iso(+m[1], +m[2], +m[3]);
  if ((m = s.match(/\b(\d{1,2})[./](\d{1,2})[./](\d{4}|\d{2})\b/))) return iso(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2], +m[1]);   // day first, as in Israel/Europe
  if ((m = s.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?/i))) return iso(+(m[3] || year), MONTHS[m[1].toLowerCase()], +m[2]);
  if ((m = s.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?(?:,?\s+(\d{4}))?/i))) return iso(+(m[3] || year), MONTHS[m[2].toLowerCase()], +m[1]);
  if ((m = s.match(/(\d{1,2})\s+ב?(ינואר|פברואר|מרץ|אפריל|מאי|יוני|יולי|אוגוסט|ספטמבר|אוקטובר|נובמבר|דצמבר)(?:\s+(\d{4}))?/))) return iso(+(m[3] || year), HE_MONTHS[m[2]], +m[1]);
  return null;
}

function cleanName(raw) {
  return raw.replace(/\b(arrive|arrival|depart|departure|arr|dep)\b.*$/i, '').replace(/\d{1,2}:\d{2}(:\d{2})?/g, '').replace(/\(.*?\)/g, m => m).replace(COUNTRIES, '')
    .replace(/^[\s\-–—:|•·*]+|[\s\-–—:|•·*,]+$/g, '').trim();
}
function lookup(name) {
  const n = name.toLowerCase().replace(/\s*\(.*?\)\s*/g, ' ').trim();
  const hit = PLACES.find(p => p[1].toLowerCase() === n || p[0] === name) || PLACES.find(p => n.includes(p[1].toLowerCase()) && p[1].length > 4);
  const pl = hit ? { he: hit[0], en: hit[1], lat: hit[2], lon: hit[3] } : null;
  return pl && cityOf(pl.he) || pl;                       // a port such as Civitavecchia becomes its city (Rome)
}
const times = s => { const t = [...s.matchAll(/(arrive|arrival|arr)\D{0,3}(\d{1,2}:\d{2})|(depart|departure|dep)\D{0,3}(\d{1,2}:\d{2})/gi)]; const o = {}; for (const m of t) { if (m[2]) o.arrive = m[2]; if (m[4]) o.depart = m[4]; } return o; };

/** parseItinerary(text, {year, dateFrom, dateTo}) -> { ports, embark, disembark, skipped:[lines], notes:[strings] } */
export function parseItinerary(text, { year = new Date().getFullYear(), dateFrom = '', dateTo = '' } = {}) {
  const lines = String(text || '').split(/\r?\n/).map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const entries = []; const skipped = []; let pendingDate = null;
  for (const line of lines) {
    const d = findDate(line, year);
    // text after the date on the same line ("Day 2 - Tuesday - Dec 2, 2025 Messina ..." is handled by stripping every date/weekday/day-number phrase)
    let rest = line.replace(/\bday\s*\d+\b/ig, ' ').replace(/\b(mon|tues?|wed(nes)?|thu(rs)?|fri|sat(ur)?|sun)(day)?\b/ig, ' ')
      .replace(/\b\d{4}-\d{2}-\d{2}\b/g, ' ').replace(/\b\d{1,2}[./]\d{1,2}[./]\d{2,4}\b/g, ' ')
      .replace(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+\d{1,2}(st|nd|rd|th)?(,?\s+\d{4})?/ig, ' ')
      .replace(/\b\d{1,2}(st|nd|rd|th)?\s+(of\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?(,?\s+\d{4})?/ig, ' ')
      .replace(/(יום\s+[א-ת]׳?|\d{1,2}\s+ב?(ינואר|פברואר|מרץ|אפריל|מאי|יוני|יולי|אוגוסט|ספטמבר|אוקטובר|נובמבר|דצמבר)(\s+\d{4})?)/g, ' ')
      .replace(/^[\s\-–—:|•·*.]+/, '').trim();
    const tm = times(rest);
    let name = cleanName(rest);
    if (d) pendingDate = d;
    if (!name || /^(day|itinerary|day by day.*|port|date|ship)$/i.test(name)) { if (!d) skipped.push(line); continue; }
    if (!pendingDate) { skipped.push(line); continue; }
    entries.push({ date: pendingDate, name, ...tm, sea: SEA.test(name) });
    if (!tm.arrive && !tm.depart && !SEA.test(name)) { /* a name without times is still a stop */ }
    pendingDate = null;
  }
  const ports = []; let embark = '', disembark = '';
  entries.forEach((e, i) => {
    if (e.sea) { ports.push({ date: e.date, name: 'בים' }); return; }
    const pl = lookup(e.name); const name = pl ? pl.he : e.name;
    const isFirst = i === 0 && e.depart && !e.arrive, isLast = i === entries.length - 1 && e.arrive && !e.depart;
    if (isFirst) { embark = name; if (!pl || true) { /* the embark port is kept in the field, not repeated as a call */ } }
    if (isLast) { disembark = name; }
    if (isFirst || isLast) return;
    ports.push({ date: e.date, name, ...(pl ? { lat: pl.lat, lon: pl.lon } : {}), ...(e.arrive ? { arrive: e.arrive } : {}), ...(e.depart ? { depart: e.depart } : {}) });
  });
  const notes = [];
  if (!entries.length) notes.push('לא זוהו ימי הפלגה בטקסט.');
  const out = ports.filter(p => (dateFrom && p.date < dateFrom) || (dateTo && p.date > dateTo));
  if (out.length) notes.push(`${out.length} עצירות מחוץ לטווח התאריכים של ההפלגה (${out.map(p => p.date).join(', ')}).`);
  const unknown = ports.filter(p => p.name !== 'בים' && p.lat == null).map(p => p.name);
  if (unknown.length) notes.push(`בלי קואורדינטות (לא יופיעו במפת המסלול): ${unknown.join(', ')}.`);
  return { ports, embark, disembark, skipped, notes, count: entries.length };
}
