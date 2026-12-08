// Screens: start, trip setup, photo import + review. The editor lives in editor.js.
import { h, $, $$, toast, uid, clone, dateRange, dateShort, ltr, esc } from './util.js';
import * as store from './store.js';
import { newProject, newSegment, PALETTES, KIND_HE, TYPE_HE } from './model.js';
import { importFiles } from './photos.js';
import { autoAssign, applyBulk, unconfirm, buildGroups, needsReview, FLAGS, FLAG_SHORT } from './organize.js';
import { generateBooklet } from './layouts.js';
import { PLACES, CITY_PLACES, findPlace, cityOf } from './gazetteer.js';
import { createDemo } from './demo.js';
import { parseItinerary } from './itinerary.js';
import { openEditor } from './editor.js';
import { urlFor } from './render.js';

let catalog = null;
const root = () => $('#app');
export const getCatalog = () => catalog;

/* UI text: every Latin/number run becomes one left-to-right island (ship names, formats, years), so brackets and hyphens keep their place. */
const LAT = /[A-Za-z0-9](?:[A-Za-z0-9_×  .,'’&\-–\/+:()]*[A-Za-z0-9)])?/g;
function isolateText(rootEl) {
  const w = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, { acceptNode: n => (/[A-Za-z0-9]/.test(n.nodeValue) && !n.parentElement.closest('bdi,script,style,textarea,input,select,option,.page,.print-root,[dir=ltr],[contenteditable=true]')) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT });
  const nodes = []; while (w.nextNode()) nodes.push(w.currentNode);
  for (const n of nodes) {
    const t = n.nodeValue; LAT.lastIndex = 0; let last = 0, m; const frag = document.createDocumentFragment();
    while ((m = LAT.exec(t))) { const run = m[0].replace(/[\s.,]+$/, ''); if (m.index > last) frag.append(t.slice(last, m.index)); const b = document.createElement('bdi'); b.dir = 'ltr'; b.textContent = run; frag.append(b); last = m.index + run.length; LAT.lastIndex = last; }
    if (last === 0) continue; if (last < t.length) frag.append(t.slice(last)); n.replaceWith(frag);
  }
}
let bidiT; new MutationObserver(() => { clearTimeout(bidiT); bidiT = setTimeout(() => { const a = document.getElementById('app'); if (a) isolateText(a); }, 30); }).observe(document.body, { childList: true, subtree: true, characterData: true });

async function boot() {
  catalog = await (await fetch('data/catalog.json')).json();
  window.addEventListener('hashchange', route); route();
}
window.MT = { store, get catalog() { return catalog; } };      // handy for tests

function top(title, ...extra) {
  return h('div', { class: 'topbar' }, h('h1', {}, title), h('span', { class: 'sp' }), ...extra);
}
function go(hash) { if (location.hash === hash) route(); else location.hash = hash; }

async function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const view = root(); view.innerHTML = '';
  if (!parts.length) return startScreen();
  if (parts[0] === 'new') return setupScreen(null);
  if (parts[0] === 'trip') {
    const p = await store.loadProject(parts[1]); if (!p) { toast('הטיול לא נמצא'); return go('#/'); }
    if (parts[2] === 'setup') return setupScreen(p);
    if (parts[2] === 'photos') return photosScreen(p);
    if (parts[2] === 'edit') return openEditor(p, catalog, view, { save: () => store.saveProject(p), go });
  }
  startScreen();
}

/* ======================= start ======================= */
async function startScreen() {
  const v = root();
  v.append(top('ספר טיול משפחתי', h('a', { href: '#/new', class: 'btn' }, 'טיול חדש')));
  const list = await store.listProjects();
  const box = h('div', { class: 'view' });
  box.append(h('div', { class: 'hero' },
    h('div', {}, h('h2', {}, 'מהתמונות של הטיול לאלבום מודפס'), h('p', { class: 'muted' }, 'מעלים תמונות מטיסה, מהפלגה או משניהם, והאתר בונה טיוטה של ספר: תאריכים, מקומות, ספינה ועיצוב. אחר כך אפשר לשנות כל דבר ולהדפיס. התמונות נשארות במחשב שלכם ולא נשלחות לשום מקום.'),
      h('div', { class: 'row', style: { gap: '8px', marginTop: '10px' } }, h('a', { href: '#/new', class: 'btn primary', style: { flex: '0 0 auto', textDecoration: 'none' } }, 'מתחילים טיול חדש'), h('button', { class: 'btn', id: 'demoBtn', style: { flex: '0 0 auto' } }, 'לנסות עם טיול לדוגמה'))),
    h('div', { class: 'card' }, h('b', {}, 'מה צריך כדי להתחיל?'), h('p', { class: 'small muted' }, 'שם לטיול, תאריכים ותמונות. כל השאר, כמו ספינה, נמלים וצבעים, אפשר להוסיף בהמשך.'), h('div', { class: 'small' }, 'הספר בפורמט A4 לאורך. שמירה אוטומטית במחשב.'))));
  box.append(h('div', { class: 'card' }, h('h2', {}, 'הטיולים שלי'),
    list.length ? h('div', { class: 'projects' }, list.map(p => h('div', { class: 'proj' }, h('b', {}, p.name), p.demo ? h('span', { class: 'badge', style: { marginInlineStart: '6px' } }, 'דוגמה') : null,
      h('div', { class: 'small muted' }, `${p.photos} תמונות · ${p.pages} עמודים`), h('div', { class: 'small muted' }, 'עודכן ' + new Date(p.updatedAt).toLocaleString('he-IL')),
      h('div', { class: 'acts' }, h('a', { class: 'btn sm brand', href: `#/trip/${p.id}/edit` }, 'פתיחה בעורך'), h('a', { class: 'btn sm', href: `#/trip/${p.id}/photos` }, 'תמונות ושיוך'), h('a', { class: 'btn sm', href: `#/trip/${p.id}/setup` }, 'פרטי הטיול'),
        h('button', { class: 'btn sm', onclick: async () => { const b = await store.exportBundle(p.id); const a = h('a', { href: URL.createObjectURL(b), download: p.name + '.mom-travels.json' }); a.click(); } }, 'גיבוי לקובץ'),
        h('button', { class: 'btn sm danger', onclick: async () => { if (confirm(`למחוק את "${p.name}" ואת כל התמונות שלו מהמחשב? אי אפשר לשחזר.`)) { await store.deleteProject(p.id); startOver(); } } }, 'מחיקה'))))) : h('p', { class: 'muted' }, 'עוד אין טיולים. אפשר להתחיל טיול חדש או לנסות את טיול הדוגמה.'),
    h('div', { style: { marginTop: '14px' } }, h('label', { class: 'btn sm' }, 'שחזור מקובץ גיבוי', h('input', { type: 'file', accept: '.json', hidden: true, onchange: async e => { try { const id = await store.importBundle(e.target.files[0]); go(`#/trip/${id}/edit`); } catch (_) { toast('הקובץ אינו גיבוי תקין של ספר טיול'); } } })))));
  v.append(box);
  $('#demoBtn').onclick = async () => {
    const b = $('#demoBtn'); b.disabled = true; b.textContent = 'מכינים את טיול הדוגמה…';
    const p = await createDemo(catalog, (i, n) => { b.textContent = `מכינים תמונות לדוגמה ${i}/${n}`; });
    go(`#/trip/${p.id}/edit`);
  };
}
const startOver = () => { location.hash = '#/'; route(); };

/* ======================= setup ======================= */
const STATUS_HE = { in_service: 'בשירות', announced: 'הוכרזה, עדיין לא בשירות', unverified: 'מצב לא מאומת' };
function palettePicker(p, onChange) {
  const wrap = h('div', {});
  const render = () => {
    wrap.innerHTML = '';
    wrap.append(h('div', { class: 'pals' }, PALETTES.map(pl => h('button', { class: 'pal' + (p.palette.id === pl.id ? ' on' : ''), type: 'button', onclick: () => { p.palette = { ...pl }; onChange(); render(); } }, h('div', {}, ['c1', 'c2', 'c3'].map(k => h('i', { style: { background: pl[k] } }))), h('div', { class: 'small' }, pl.name)))));
    wrap.append(h('div', { class: 'row', style: { marginTop: '10px', alignItems: 'end' } }, [['c1', 'צבע ראשי'], ['c2', 'צבע משני'], ['c3', 'רקע בהיר']].map(([k, l]) => h('div', { style: { flex: '0 0 auto' } }, h('label', { class: 'f' }, l), h('input', { type: 'color', value: p.palette[k], oninput: e => { p.palette[k] = e.target.value; p.palette.id = 'custom'; p.palette.name = 'מותאם אישית'; onChange(); } })))));
    wrap.append(h('div', { class: 'livepv', style: { background: p.palette.paper } }, h('div', { class: 'a' }, h('b', { style: { background: p.palette.c1 } }), h('b', { style: { background: p.palette.c2, flex: '.5' } })),
      h('div', { class: 't', style: { background: p.palette.c3, color: p.palette.ink } }, h('strong', { style: { color: p.palette.c1 } }, p.name || 'שם הטיול'), h('span', { style: { color: p.palette.c2, fontWeight: 700 } }, dateRange(p.dateFrom, p.dateTo) || 'תאריכי הטיול'))));
  };
  render(); wrap.refresh = render; return wrap;
}
function shipPicker(seg, onChange) {
  const wrap = h('div', {}); let line = 'all', q = '';
  const list = h('div', { class: 'shiplist' }), cur = h('div', { class: 'small', style: { margin: '6px 0' } });
  const draw = () => {
    cur.innerHTML = seg.ship ? `נבחרה: <b><bdi dir="ltr">${esc(seg.ship.name)}</bdi></b> ` : 'עוד לא נבחרה ספינה';
    if (seg.ship) cur.append(h('button', { class: 'btn sm', type: 'button', onclick: () => { seg.ship = null; draw(); onChange(); } }, 'ניקוי'));
    list.innerHTML = '';
    const items = catalog.ships.filter(s => (line === 'all' || s.line === line) && s.name.toLowerCase().includes(q.toLowerCase()));
    items.forEach(s => list.append(h('div', { class: seg.ship?.slug === s.slug ? 'on' : '', onclick: () => { seg.ship = { slug: s.slug, name: s.name, line: s.line }; draw(); onChange(); } }, h('span', { dir: 'ltr' }, s.name), h('span', { class: 'small muted' }, s.status === 'in_service' ? s.lineHe : `${s.lineHe} · ${STATUS_HE[s.status]}`))));
    if (!items.length) list.append(h('div', { class: 'muted' }, 'לא נמצאה ספינה בשם הזה. אפשר להמשיך בלי לבחור.'));
  };
  wrap.append(h('div', { class: 'chips', style: { marginBottom: '6px' } }, [['all', 'כל החברות'], ['NCL', 'Norwegian'], ['RCI', 'Royal Caribbean'], ['MSC', 'MSC']].map(([k, l]) => h('button', { type: 'button', class: 'chip' + (k === 'all' ? ' on' : ''), onclick: e => { line = k; $$('.chip', wrap).forEach(c => c.classList.remove('on')); e.target.classList.add('on'); draw(); } }, l))),
    h('input', { type: 'search', placeholder: 'חיפוש ספינה לפי שם', dir: 'ltr', style: { textAlign: 'right' }, oninput: e => { q = e.target.value; draw(); } }), cur, list);
  draw(); return wrap;
}
function segmentEditor(p, seg, onChange, onRemove) {
  const box = h('div', { class: 'seg' });
  const dl = 'dl-' + seg.id;
  box.append(h('div', { class: 'row', style: { alignItems: 'end' } },
    h('div', {}, h('label', { class: 'f' }, KIND_HE[seg.kind]), h('input', { type: 'text', value: seg.title, placeholder: seg.kind === 'cruise' ? 'למשל: הפלגה בים התיכון' : seg.kind === 'flight' ? 'למשל: טיסה לברצלונה' : 'למשל: ארבעה ימים בפראג', oninput: e => { seg.title = e.target.value; onChange(); } })),
    h('div', {}, h('label', { class: 'f' }, 'מתאריך'), h('input', { type: 'date', value: seg.dateFrom, onchange: e => { seg.dateFrom = e.target.value; if (!seg.dateTo) seg.dateTo = seg.dateFrom; onChange(); } })),
    h('div', {}, h('label', { class: 'f' }, 'עד תאריך'), h('input', { type: 'date', value: seg.dateTo, onchange: e => { seg.dateTo = e.target.value; onChange(); } })),
    h('button', { class: 'btn sm danger', type: 'button', style: { flex: '0 0 auto' }, onclick: onRemove }, 'הסרה')));
  if (seg.kind === 'cruise') {
    box.append(h('label', { class: 'f' }, 'ספינה'), shipPicker(seg, onChange));
    box.append(h('datalist', { id: dl }, CITY_PLACES.map(pl => h('option', { value: pl[0] }))));
    box.append(h('div', { class: 'row' }, h('div', {}, h('label', { class: 'f' }, 'נמל יציאה (לא חובה)'), h('input', { type: 'text', list: dl, id: 'emb-' + seg.id, value: seg.embark, oninput: e => { seg.embark = e.target.value; onChange(); }, onchange: e => { const c = cityOf(e.target.value); if (c) { e.target.value = seg.embark = c.he; onChange(); } } })), h('div', {}, h('label', { class: 'f' }, 'נמל סיום (לא חובה)'), h('input', { type: 'text', list: dl, id: 'dis-' + seg.id, value: seg.disembark, oninput: e => { seg.disembark = e.target.value; onChange(); }, onchange: e => { const c = cityOf(e.target.value); if (c) { e.target.value = seg.disembark = c.he; onChange(); } } }))));
    const ports = h('div', {}); const drawPorts = () => {
      ports.innerHTML = ''; ports.append(h('label', { class: 'f' }, 'עצירות בנמלים (לא חובה). רשמו תאריך ושם, ואם השם מוכר יתווספו גם קואורדינטות לציור המסלול'));
      seg.ports.forEach((pt, i) => ports.append(h('div', { class: 'row', style: { marginBottom: '6px' } }, h('input', { type: 'date', value: pt.date, onchange: e => { pt.date = e.target.value; onChange(); } }),
        h('input', { type: 'text', list: dl, value: pt.name, placeholder: 'שם הנמל', onchange: e => { const c = cityOf(e.target.value); if (c) e.target.value = c.he; pt.name = e.target.value; const f = findPlace(pt.name).find(x => x.he === pt.name); if (f) { pt.lat = f.lat; pt.lon = f.lon; } onChange(); } }),
        h('button', { class: 'btn sm danger', type: 'button', style: { flex: '0 0 auto' }, onclick: () => { seg.ports.splice(i, 1); drawPorts(); onChange(); } }, 'הסרה'))));
      ports.append(h('button', { class: 'btn sm', type: 'button', onclick: () => { seg.ports.push({ date: seg.dateFrom, name: '' }); drawPorts(); } }, 'הוספת עצירה'));
    }; drawPorts(); box.append(ports);
    // itinerary from pasted text: nothing is guessed, the result stays editable above
    const paste = h('textarea', { rows: 6, dir: 'auto', placeholder: 'הדביקו כאן את מסלול ההפלגה כפי שהוא מופיע באתר חברת השייט, בכרטיס או באפליקציה. למשל: Day 2 - Dec 2, 2025 / Messina Arrive 12:00 Depart 20:00', style: { width: '100%' } });
    const msg = h('div', { class: 'small', style: { margin: '6px 0' } });
    const searchUrl = () => {
      const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
      const f = seg.dateFrom ? new Date(seg.dateFrom + 'T00:00:00') : null, t = seg.dateTo ? new Date(seg.dateTo + 'T00:00:00') : null;
      const nights = f && t ? Math.round((t - f) / 864e5) : 0;
      const parts = [seg.ship.name, nights > 0 ? `${nights} night` : '', 'cruise itinerary', f ? `departing ${MON[f.getMonth()]} ${f.getDate()} ${f.getFullYear()}` : '', seg.embark ? `from ${(findPlace(seg.embark).find(x => x.he === seg.embark) || {}).en || ''}` : '', 'day by day ports'];
      return 'https://www.google.com/search?q=' + encodeURIComponent(parts.filter(Boolean).join(' '));
    };
    box.append(h('div', { class: 'notice' }, h('b', {}, 'מסלול אוטומטי מטקסט'), h('div', { class: 'small' }, 'חפשו את ההפלגה (הכפתור פותח חיפוש בגוגל), העתיקו את רשימת הימים והנמלים, הדביקו כאן ולחצו "קריאת המסלול". העצירות ייכנסו לרשימה למעלה וניתן לתקן כל אחת.'),
      h('div', { class: 'row', style: { margin: '6px 0' } }, h('button', { class: 'btn sm', type: 'button', onclick: () => { if (!seg.ship) { msg.textContent = 'קודם בחרו ספינה (למעלה) ותאריכי הפלגה, ואז החיפוש יכלול אותם.'; return; } if (!seg.dateFrom) { msg.textContent = 'קודם הזינו תאריך יציאה.'; return; } window.open(searchUrl(), '_blank', 'noopener'); } }, 'חיפוש המסלול בגוגל')), paste,
      h('button', { class: 'btn sm primary', type: 'button', onclick: () => {
        const yr = +(seg.dateFrom || '').slice(0, 4) || new Date().getFullYear();
        const r = parseItinerary(paste.value, { year: yr, dateFrom: seg.dateFrom, dateTo: seg.dateTo });
        if (!r.count) { msg.textContent = 'לא זוהו ימים בטקסט. בכל יום צריך תאריך ושם נמל (או "At Sea").'; return; }
        seg.ports = r.ports; if (r.embark) { seg.embark = r.embark; document.getElementById('emb-' + seg.id).value = r.embark; } if (r.disembark) { seg.disembark = r.disembark; document.getElementById('dis-' + seg.id).value = r.disembark; }
        drawPorts(); onChange(); msg.textContent = `נקלטו ${r.ports.length} עצירות. ` + r.notes.join(' ') + (r.skipped.length ? ` שורות שלא נקראו: ${r.skipped.length}.` : '') + ' כדאי לבדוק מול המסלול הרשמי.';
      } }, 'קריאת המסלול'), msg));
  }
  return box;
}
async function setupScreen(existing) {
  const v = root(); const isNew = !existing;
  const p = existing || newProject({}); if (isNew) { p.name = ''; }
  v.append(top(isNew ? 'טיול חדש' : 'פרטי הטיול', h('a', { class: 'btn', href: '#/' }, 'חזרה')));
  const box = h('div', { class: 'view' }); v.append(box);
  const pal = palettePicker(p, () => { }), segs = h('div', {});
  const draw = () => { segs.innerHTML = ''; p.segments.forEach(s => segs.append(segmentEditor(p, s, () => { }, () => { p.segments = p.segments.filter(x => x !== s); draw(); }))); };
  const nameIn = h('input', { type: 'text', value: p.name, placeholder: 'למשל: חופשה משפחתית באיטליה', oninput: e => { p.name = e.target.value; pal.refresh(); } });
  const typeSel = h('select', { onchange: e => { p.type = e.target.value; } }, Object.entries(TYPE_HE).map(([k, l]) => h('option', { value: k, selected: p.type === k }, l)));
  box.append(h('div', { class: 'card' }, h('h2', {}, 'הפרטים הבסיסיים'), h('div', { class: 'row' }, h('div', {}, h('label', { class: 'f' }, 'שם הטיול'), nameIn), h('div', {}, h('label', { class: 'f' }, 'סוג הטיול'), typeSel)),
    h('div', { class: 'row' }, h('div', {}, h('label', { class: 'f' }, 'מתאריך'), h('input', { type: 'date', value: p.dateFrom, onchange: e => { p.dateFrom = e.target.value; pal.refresh(); } })), h('div', {}, h('label', { class: 'f' }, 'עד תאריך'), h('input', { type: 'date', value: p.dateTo, onchange: e => { p.dateTo = e.target.value; pal.refresh(); } })))));
  box.append(h('div', { class: 'card' }, h('h2', {}, 'צבעים'), h('p', { class: 'small muted' }, 'בוחרים סגנון מוכן או מתאימים בעצמכם. אפשר להחליף בכל שלב, התוכן וההצבה של התמונות נשארים.'), pal));
  const more = h('div', { class: 'card' }, h('h2', {}, 'מסלול הטיול (לא חובה)'), h('p', { class: 'small muted' }, 'אם מוסיפים טיסות, ימים ביבשה והפלגות, האתר ישייך אליהם את התמונות לפי תאריך הצילום. אפשר לדלג ולהוסיף בהמשך.'),
    segs, h('div', { class: 'chips' }, ['flight', 'land', 'cruise'].map(k => h('button', { class: 'btn sm', type: 'button', onclick: () => { const s = newSegment(k); s.dateFrom = s.dateTo = p.dateFrom; p.segments.push(s); draw(); } }, `הוספת ${KIND_HE[k]}`))));
  draw(); box.append(more);
  const err = h('div', { class: 'notice err', hidden: true });
  box.append(err, h('div', { class: 'row', style: { justifyContent: 'flex-start' } }, h('button', { class: 'btn primary', style: { flex: '0 0 auto' }, onclick: async () => {
    if (!p.name.trim()) { err.hidden = false; err.textContent = 'כדי להמשיך צריך שם לטיול.'; return; }
    if (p.dateFrom && p.dateTo && p.dateTo < p.dateFrom) { err.hidden = false; err.textContent = 'תאריך הסיום מוקדם מתאריך ההתחלה.'; return; }
    p.type = p.segments.some(s => s.kind === 'cruise') ? (p.segments.some(s => s.kind === 'flight') ? 'combo' : 'cruise') : p.type;
    await store.saveProject(p); go(`#/trip/${p.id}/photos`);
  } }, isNew ? 'המשך להעלאת תמונות' : 'שמירה והמשך')));
}

/* ======================= photos + review ======================= */
const FAIL_HE = { type: 'סוג הקובץ אינו נתמך. אפשר להעלות JPEG, PNG או HEIC.', heic: 'לא הצלחנו לפענח את קובץ ה-HEIC הזה. אפשר לייצא אותו מהטלפון כ-JPEG ולנסות שוב.', 'heic-missing': 'רכיב ה-HEIC לא נטען.', decode: 'הקובץ פגום או שאינו תמונה שאפשר לקרוא.' };
async function photosScreen(p) {
  const v = root(); let sel = new Set(), filter = 'all', last = null; let fails = [];
  v.append(top(p.name, h('a', { class: 'btn', href: `#/trip/${p.id}/setup` }, 'פרטי הטיול'), h('a', { class: 'btn', href: '#/' }, 'כל הטיולים')));
  const box = h('div', { class: 'view' }); v.append(box);
  const status = h('div', {}), grid = h('div', { class: 'pgrid' }), bulkBox = h('div', {}), msgs = h('div', {});
  const save = () => store.saveProject(p);
  const drop = h('div', { class: 'drop' }, h('b', {}, 'גוררים לכאן תמונות, או '), h('label', { class: 'btn sm' }, 'בוחרים מהמחשב', h('input', { type: 'file', multiple: true, accept: 'image/*,.heic,.heif', hidden: true, onchange: e => add([...e.target.files]) })),
    h('p', { class: 'small muted', style: { margin: '8px 0 0' } }, 'אפשר להעלות JPEG, PNG ו-HEIC, למשל תמונות מ-iPhone. תאריך הצילום וה-GPS נקראים מתוך התמונה עצמה. הקבצים המקוריים נשמרים כמות שהם.'));
  drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); }; drop.ondragleave = () => drop.classList.remove('over');
  drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); add([...e.dataTransfer.files]); };
  async function add(files) {
    if (!files.length) return; const prog = h('div', { class: 'notice' }, 'מעלים…'); msgs.prepend(prog);
    const r = await importFiles(p, files, (i, n, name) => { prog.textContent = `מעבדים תמונה ${i} מתוך ${n}: ${name}`; });
    prog.remove(); autoAssign(p); await save(); fails = fails.concat(r.failed);
    if (r.duplicates.length) toast(`${r.duplicates.length} תמונות כבר היו בטיול ולא נוספו שוב`);
    redraw(); msgs.innerHTML = ''; showFails();
  }
  function showFails() {
    msgs.innerHTML = ''; if (!fails.length) return;
    msgs.append(h('div', { class: 'notice err' }, h('b', {}, `${fails.length} קבצים לא נקלטו`), h('ul', { style: { margin: '6px 0 0', paddingInlineStart: '20px' } }, fails.map(f => h('li', {}, h('bdi', { dir: 'ltr' }, f.name), ': ', FAIL_HE[f.reason] || FAIL_HE.decode))), h('button', { class: 'btn sm', onclick: () => { fails = []; showFails(); } }, 'סגירה')));
  }
  function stats() {
    const n = p.photos.length, nd = p.photos.filter(x => x.takenLocal).length, ng = p.photos.filter(x => x.lat != null).length, rv = p.photos.filter(needsReview).length;
    status.innerHTML = ''; if (!n) return;
    status.append(h('div', { class: 'chips' }, h('span', { class: 'badge' }, `${n} תמונות`), h('span', { class: 'badge ' + (nd === n ? 'ok' : 'warn') }, `${nd} עם תאריך צילום`), h('span', { class: 'badge ' + (ng ? 'ok' : 'warn') }, `${ng} עם מיקום GPS`), h('span', { class: 'badge ' + (rv ? 'warn' : 'ok') }, rv ? `${rv} דורשות בדיקה` : 'הכול שויך')));
    if (nd < n) status.append(h('p', { class: 'small muted' }, 'תמונה בלי תאריך צילום לא מקבלת תאריך אוטומטי, גם לא תאריך ההעלאה. אפשר לשייך אותה ידנית כאן למטה.'));
  }
  const FILTERS = [['all', 'הכול'], ['review', 'דורשות בדיקה'], ['nodate', 'בלי תאריך'], ['nogps', 'בלי GPS'], ['sel', 'מסומנות']];
  const shown = () => p.photos.filter(ph => filter === 'all' ? true : filter === 'review' ? needsReview(ph) : filter === 'nodate' ? !ph.takenLocal : filter === 'nogps' ? ph.lat == null : sel.has(ph.id)).sort((a, b) => (a.takenLocal || '9').localeCompare(b.takenLocal || '9'));
  function redraw() {
    stats(); grid.innerHTML = '';
    const list = shown();
    list.forEach(ph => {
      const pc = h('div', { class: 'pc' + (sel.has(ph.id) ? ' sel' : ''), 'data-id': ph.id, onclick: e => { if (e.shiftKey && last) { const ids = list.map(x => x.id), a = ids.indexOf(last), b = ids.indexOf(ph.id); ids.slice(Math.min(a, b), Math.max(a, b) + 1).forEach(i => sel.add(i)); } else if (sel.has(ph.id)) sel.delete(ph.id); else sel.add(ph.id); last = ph.id; redraw(); } });
      const img = h('img', { alt: '' }); const u = urlFor(p.id, ph, 'thumb'); typeof u === 'string' ? img.src = u : u.then(x => img.src = x);
      const a = ph.assign, seg = p.segments.find(s => s.id === a.segmentId);
      pc.append(img, h('div', { class: 'fl' }, ph.flags.filter(f => FLAGS[f] && f !== 'no-gps').slice(0, 2).map(f => h('span', { class: 'badge warn', title: FLAGS[f] }, FLAG_SHORT[f])), a.confirmed ? h('span', { class: 'badge ok' }, 'אושר ידנית') : null),
        h('div', { class: 'meta' }, h('div', {}, ph.takenLocal ? `${dateShort(ph.takenLocal.slice(0, 10))}, ${ph.takenLocal.slice(11, 16)}` : 'אין תאריך צילום'), h('div', {}, [a.date && a.date !== (ph.takenLocal || '').slice(0, 10) ? `משויך ל-${dateShort(a.date)}` : '', seg ? (seg.title || KIND_HE[seg.kind]) : '', a.place].filter(Boolean).join(' · ') || '—'), h('div', {}, ph.lat != null ? `GPS ${ph.lat.toFixed(3)}, ${ph.lon.toFixed(3)}` : 'אין GPS')));
      grid.append(pc);
    });
    if (!list.length) grid.append(h('p', { class: 'muted' }, p.photos.length ? 'אין תמונות בסינון הזה.' : 'עוד לא הועלו תמונות.'));
    bulk();
  }
  function bulk() {
    bulkBox.innerHTML = ''; if (!p.photos.length) return;
    const ids = [...sel]; const dl = 'dl-places';
    const date = h('input', { type: 'date', min: p.dateFrom || undefined, max: p.dateTo || undefined }), segSel = h('select', {}, h('option', { value: '' }, 'לא לשנות מקטע'), p.segments.map(s => h('option', { value: s.id }, `${KIND_HE[s.kind]}: ${s.title || dateRange(s.dateFrom, s.dateTo)}`))), place = h('input', { type: 'text', list: dl, placeholder: 'מקום (לא לשנות אם ריק)' });
    const ports = p.segments.flatMap(s => (s.ports || []).map(x => x.name)).filter(Boolean);
    bulkBox.append(h('div', { class: 'bulk' }, h('b', {}, ids.length ? `${ids.length} תמונות מסומנות` : 'שיוך ידני: מסמנים תמונות (Shift לטווח), ואז קובעים תאריך, מקטע או מקום'),
      h('datalist', { id: dl }, [...new Set([...ports, 'בים', ...CITY_PLACES.map(x => x[0])])].map(x => h('option', { value: x }))),
      h('div', { class: 'row', style: { marginTop: '8px', alignItems: 'end' } }, h('div', {}, h('label', { class: 'f' }, 'תאריך'), date), h('div', {}, h('label', { class: 'f' }, 'מקטע'), segSel), h('div', {}, h('label', { class: 'f' }, 'מקום'), place),
        h('button', { class: 'btn brand', style: { flex: '0 0 auto' }, disabled: !ids.length, onclick: async () => { applyBulk(p, ids, { date: date.value || undefined, segmentId: segSel.value || undefined, place: place.value.trim() || undefined }); await save(); toast(`${ids.length} תמונות עודכנו`); redraw(); } }, 'החלה על המסומנות'),
        h('button', { class: 'btn', style: { flex: '0 0 auto' }, disabled: !ids.length, onclick: async () => { unconfirm(p, ids); autoAssign(p); await save(); redraw(); } }, 'חזרה לשיוך האוטומטי'))));
  }
  box.append(h('div', { class: 'card' }, h('h2', {}, 'תמונות'), drop, msgs, status));
  box.append(h('div', { class: 'card' }, h('h2', {}, 'שיוך ובדיקה'), h('p', { class: 'small muted' }, 'כל שיוך אוטומטי אפשר לשנות. הקביעות שלכם לא נדרסות כשמריצים שוב את השיוך האוטומטי. תמונה שצולמה אחרי חצות, בעיקר בטיסות לילה, נשארת עם היום הקודם אם צולמה ממש אחרי תמונה אחרת, וזה מסומן לבדיקה. על ספינה, מיקום GPS רק מוצע ולא נקבע לבד, כי העיר החופית הקרובה לא בהכרח המקום.'),
    h('div', { class: 'chips', style: { margin: '8px 0' } }, FILTERS.map(([k, l]) => h('button', { class: 'chip' + (k === filter ? ' on' : ''), onclick: e => { filter = k; $$('.chips .chip', e.target.parentNode).forEach(c => c.classList.remove('on')); e.target.classList.add('on'); redraw(); } }, l)), h('button', { class: 'chip', onclick: () => { shown().forEach(x => sel.add(x.id)); redraw(); } }, 'סימון הכול בסינון'), h('button', { class: 'chip', onclick: () => { sel.clear(); redraw(); } }, 'ניקוי סימון')),
    bulkBox, grid));
  const gen = h('button', { class: 'btn primary', style: { flex: '0 0 auto' }, onclick: async () => {
    if (!p.photos.length && !confirm('לא הועלו תמונות. לבנות ספר ריק?')) return;
    if (p.pages.length && !confirm('לבנות את הספר מחדש? העמודים הנוכחיים, כולל עריכות ידניות, יוחלפו בטיוטה חדשה.')) return;
    p.pages = generateBooklet(p, catalog); await save(); go(`#/trip/${p.id}/edit`);
  } }, p.pages.length ? 'בניית הספר מחדש' : 'בניית הספר');
  box.append(h('div', { class: 'row', style: { justifyContent: 'flex-start' } }, gen, p.pages.length ? h('a', { class: 'btn', style: { flex: '0 0 auto' }, href: `#/trip/${p.id}/edit` }, 'חזרה לעורך בלי לשנות') : null));
  redraw();
}
boot();
