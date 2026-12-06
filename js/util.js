// Small shared helpers: ids, DOM, Hebrew dates, bidi isolation.
export const uid = (p = 'x') => p + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const clone = o => JSON.parse(JSON.stringify(o));
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'html') e.innerHTML = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c));
  return e;
}
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---- bidi: Latin names (ship names, ports in Latin) stay one left-to-right island inside Hebrew text ---- */
export const NBSP = ' ';
export const ltr = s => `<bdi dir="ltr">${esc(s)}</bdi>`;
/** number + unit never split */
export const num = (n, unit) => unit ? `${Number(n).toLocaleString('en-US')}${NBSP}${unit}` : Number(n).toLocaleString('en-US');
/** "ב" + Latin name: prefix with a hyphen, name isolated */
export const withPrefix = (prefix, latin) => `${prefix}-${ltr(latin)}`;

/* ---- dates: stored as local wall-clock strings 'YYYY-MM-DD' / 'YYYY-MM-DDTHH:mm:ss' ---- */
const dfFull = new Intl.DateTimeFormat('he-IL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const dfDay = new Intl.DateTimeFormat('he-IL', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const dfShort = new Intl.DateTimeFormat('he-IL', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const dfMon = new Intl.DateTimeFormat('he-IL', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const dateObj = d => new Date(d.slice(0, 10) + 'T00:00:00Z');
export const dateFull = d => d ? dfFull.format(dateObj(d)) : '';
export const dateDay = d => d ? dfDay.format(dateObj(d)) : '';
export const dateShort = d => d ? dfShort.format(dateObj(d)) : '';
export const dateMonth = d => d ? dfMon.format(dateObj(d)) : '';
export const addDays = (d, n) => { const x = dateObj(d); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
export const daysBetween = (a, b) => Math.round((dateObj(b) - dateObj(a)) / 864e5);
export function dateRange(a, b) {
  if (!a) return '';
  if (!b || a === b) return dateFull(a);
  const A = dateObj(a), B = dateObj(b);
  if (A.getUTCFullYear() === B.getUTCFullYear() && A.getUTCMonth() === B.getUTCMonth()) return `${A.getUTCDate()}–${dfFull.format(B).replace(/^[^,]*,\s*/, '')}`;
  return `${dateDay(a)} – ${dateFull(b).replace(/^[^,]*,\s*/, '')}`;
}
export const eachDay = (a, b) => { const out = []; for (let d = a; d <= b; d = addDays(d, 1)) out.push(d); return out; };

/** deterministic tiny hash -> [0,1) for stable "random" choices */
export const hash01 = s => { let x = 2166136261; for (const c of String(s)) { x ^= c.charCodeAt(0); x = Math.imul(x, 16777619); } return ((x >>> 0) % 10000) / 10000; };

export function toast(msg, ms = 3500) {
  let t = document.getElementById('toast'); if (!t) { t = h('div', { id: 'toast', role: 'status' }); document.body.append(t); }
  t.textContent = msg; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('on'), ms);
}
