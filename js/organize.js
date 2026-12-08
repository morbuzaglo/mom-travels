// Sorting photos into days, sea days, destinations and travel segments.
// Rules that matter here:
//  - the date is the EXIF capture date; a photo without one is never given the upload or file date;
//  - 00:00-04:00 photos right after a late evening photo are kept with that evening (midnight flights), and flagged;
//  - on a cruise, the nearest coastal city from GPS is only a suggestion, never applied by itself;
//  - every automatic result can be overridden, and an override (confirmed) is never touched by a re-run.
import { sortKey } from './photos.js';
import { nearestPlace, distKm, PLACES, cityOf } from './gazetteer.js';
const cityName = n => (cityOf(n) || {}).he || n;      // port name -> the city a traveller knows
import { addDays } from './util.js';

export const FLAGS = {
  'no-date': 'אין תאריך צילום', 'midnight': 'צולם אחרי חצות, שויך ליום הקודם', 'midnight-unsure': 'צולם בשעות הלילה, כדאי לבדוק יום',
  'ambiguous-segment': 'מתאים ליותר ממקטע אחד', 'no-segment': 'לא מתאים לאף מקטע', 'place-suggested': 'מקום מוצע לפי GPS',
  'cruise-gps-unconfirmed': 'בהפלגה, המקום לפי GPS לא הוחל', 'gps-mismatch': 'ה-GPS רחוק מהנמל ביום זה', 'no-gps': 'אין GPS',
};
export const FLAG_SHORT = { 'no-date': 'אין תאריך', midnight: 'אחרי חצות', 'midnight-unsure': 'שעת לילה', 'ambiguous-segment': 'כמה מקטעים', 'no-segment': 'בלי מקטע', 'place-suggested': 'מקום מוצע', 'cruise-gps-unconfirmed': 'מקום לא נקבע', 'gps-mismatch': 'GPS רחוק מהנמל', 'no-gps': 'אין GPS' };
const REVIEW = new Set(['no-date', 'midnight', 'midnight-unsure', 'ambiguous-segment', 'no-segment', 'cruise-gps-unconfirmed', 'gps-mismatch']);
export const needsReview = ph => !ph.assign.confirmed && ph.flags.some(f => REVIEW.has(f));

const segHas = (s, d) => s.dateFrom && s.dateTo && s.dateFrom <= d && d <= s.dateTo;

export function autoAssign(p) {
  const ordered = p.photos.slice().sort((a, b) => sortKey(a) - sortKey(b));
  let prev = null;
  for (const ph of ordered) {
    if (ph.assign.confirmed) { prev = ph.assign.date ? ph : prev; continue; }
    const a = ph.assign; a.place = ''; a.placeSource = null; a.date = null; a.segmentId = null; ph.suggest = null; ph.flags = [];
    if (!ph.takenLocal) { ph.flags.push('no-date'); if (ph.lat == null) ph.flags.push('no-gps'); continue; }   // never fall back to the file date
    let date = ph.takenLocal.slice(0, 10); const hour = +ph.takenLocal.slice(11, 13);
    if (hour < 4) {
      const gapH = prev && prev.takenLocal ? (sortKey(ph) - sortKey(prev)) / 36e5 : Infinity;
      if (prev && prev.assign.date === addDays(date, -1) && gapH <= 4) { date = prev.assign.date; ph.flags.push('midnight'); }
      else ph.flags.push('midnight-unsure');
    }
    a.date = date;
    // segment
    const segs = p.segments || [];
    const cands = segs.filter(s => segHas(s, date));
    if (!segs.length) { /* no itinerary: one implicit trip */ }
    else if (cands.length === 1) a.segmentId = cands[0].id;
    else if (cands.length > 1) {
      // a day shared by two segments (landing day + boarding day): before 12:00 the earlier one, from 12:00 the later one; always flagged for review
      const sorted = cands.slice().sort((x, y) => x.dateFrom.localeCompare(y.dateFrom));
      a.segmentId = (hour >= 12 ? sorted[sorted.length - 1] : sorted[0]).id; ph.flags.push('ambiguous-segment');
    }
    else ph.flags.push('no-segment');
    const seg = segs.find(s => s.id === a.segmentId);
    // place
    const sug = ph.lat != null ? nearestPlace(ph.lat, ph.lon) : null;
    if (ph.lat == null) ph.flags.push('no-gps');
    if (seg && seg.kind === 'cruise') {
      const call = (seg.ports || []).find(x => x.date === date && x.name);
      if (call) { a.place = cityName(call.name); a.placeSource = 'itinerary'; if (ph.lat != null && call.lat != null && distKm(ph.lat, ph.lon, call.lat, call.lon) > 60) ph.flags.push('gps-mismatch'); }
      else if (date === seg.dateFrom && seg.embark) { a.place = cityName(seg.embark); a.placeSource = 'itinerary'; }
      else if (date === seg.dateTo && seg.disembark) { a.place = cityName(seg.disembark); a.placeSource = 'itinerary'; }
      else { a.place = 'בים'; a.placeSource = 'sea'; }
      if (sug && a.placeSource === 'sea') { ph.suggest = sug; ph.flags.push('cruise-gps-unconfirmed'); }
    } else if (sug) { a.place = sug.he; a.placeSource = 'gps-suggestion'; ph.suggest = sug; ph.flags.push('place-suggested'); }
    prev = ph;
  }
  return p;
}

/** manual override for many photos at once */
export function applyBulk(p, ids, { date, segmentId, place }) {
  for (const ph of p.photos) {
    if (!ids.includes(ph.id)) continue;
    if (date !== undefined) ph.assign.date = date || null;
    if (segmentId !== undefined) ph.assign.segmentId = segmentId || null;
    if (place !== undefined) { ph.assign.place = place; ph.assign.placeSource = place ? 'manual' : null; }
    ph.assign.confirmed = true; ph.flags = ph.flags.filter(f => f === 'no-gps');
  }
}
export const unconfirm = (p, ids) => { for (const ph of p.photos) if (ids.includes(ph.id)) ph.assign.confirmed = false; };

/** days / sea days / travel days, in trip order. Undated photos form their own group at the end. */
export function buildGroups(p) {
  const map = new Map(); const segs = p.segments || [];
  for (const ph of p.photos) {
    const a = ph.assign, key = a.date ? `${a.date}|${a.segmentId || ''}` : 'undated';
    if (!map.has(key)) map.set(key, { key, date: a.date, segmentId: a.segmentId, photos: [] });
    map.get(key).photos.push(ph);
  }
  const groups = [...map.values()];
  for (const g of groups) {
    g.photos.sort((x, y) => sortKey(x) - sortKey(y));
    const seg = segs.find(s => s.id === g.segmentId);
    const places = {}; g.photos.forEach(ph => { if (ph.assign.place) places[ph.assign.place] = (places[ph.assign.place] || 0) + 1; });
    g.place = Object.entries(places).sort((a, b) => b[1] - a[1])[0]?.[0] || '';
    g.kind = !g.date ? 'undated' : (seg?.kind === 'cruise' ? (g.place === 'בים' ? 'sea' : 'port') : seg?.kind === 'flight' ? 'travel' : 'day');
    g.segment = seg || null;
  }
  const segIdx = id => Math.max(0, segs.findIndex(s => s.id === id));
  groups.sort((a, b) => (a.date ? 0 : 1) - (b.date ? 0 : 1) || (a.date || '').localeCompare(b.date || '') || segIdx(a.segmentId) - segIdx(b.segmentId));
  return groups;
}

/** points for the route illustration: only verified places (itinerary ports with coordinates, photos confirmed by the user, or GPS on land) */
export function routePoints(p) {
  const pts = [];
  for (const s of p.segments || []) {
    if (s.kind === 'cruise') for (const c of s.ports || []) if (c.lat != null) { const cc = cityOf(c.name); const nm = cc ? cc.he : c.name; if (!pts.some(q => q.name === nm)) pts.push({ name: nm, lat: cc ? cc.lat : c.lat, lon: cc ? cc.lon : c.lon, date: c.date }); }
  }
  const segs = p.segments || [];
  for (const s of segs) if (s.kind === 'cruise') for (const nm0 of [s.embark, s.disembark]) { const nm = cityName(nm0); const f = nm && PLACES.find(x => x[0] === nm); if (f && !pts.some(q => q.name === nm)) pts.push({ name: nm, lat: f[2], lon: f[3], date: nm0 === s.embark ? s.dateFrom : s.dateTo }); }
  for (const g of buildGroups(p)) {
    if (g.kind === 'sea' || g.kind === 'port' || !g.date) continue;
    const ph = g.photos.find(x => x.lat != null); if (!ph) continue;
    const place = g.place; if (!place) continue;
    if (!pts.some(q => q.name === place)) pts.push({ name: place, lat: ph.lat, lon: ph.lon, date: g.date });
  }
  return pts.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
}
