// Visual editor: page thumbnails, live page/spread view, move/resize/rotate/crop, properties, photo tray,
// undo/redo, autosave, explicit regenerate, print/PDF export.
import { h, $, $$, toast, uid, clone, clamp } from './util.js';
import { PAGE, E, newPage, PALETTES, FONTS, PAGE_TEMPLATES, resolveColor } from './model.js';
import { renderPage, renderAll, whenImagesReady, urlFor } from './render.js';
import { regeneratePage, pageFromTemplate, fitPhotos, fillerPage } from './layouts.js';
import * as store from './store.js';

const PX = 96 / 25.4;   // CSS px per mm
export function openEditor(p, catalog, view, api) {
  const S = { idx: 0, sel: null, zoom: 0, spread: false, tab: 'props', undo: [], redo: [], crop: false, margins: false };
  const snapState = () => JSON.stringify({ pages: p.pages, palette: p.palette, titleFont: p.titleFont, bodyFont: p.bodyFont, settings: p.settings });
  const restore = s => { const o = JSON.parse(s); p.pages = o.pages; p.palette = o.palette; p.titleFont = o.titleFont; p.bodyFont = o.bodyFont; p.settings = o.settings; S.idx = clamp(S.idx, 0, p.pages.length - 1); if (!findEl(S.sel)) S.sel = null; };
  const snap = () => { S.undo.push(snapState()); if (S.undo.length > 120) S.undo.shift(); S.redo = []; };
  let saveT, saved = true;
  const mark = () => { saved = false; ind.textContent = 'שומר…'; clearTimeout(saveT); saveT = setTimeout(async () => { await api.save(); saved = true; ind.textContent = 'נשמר במחשב'; }, 600); };
  const page = () => p.pages[S.idx];
  const findEl = ref => { if (!ref) return null; const pg = p.pages.find(x => x.id === ref.pageId); return pg && pg.elements.find(e => e.id === ref.elId) || null; };
  const sel = () => findEl(S.sel);
  const selPage = () => S.sel && p.pages.find(x => x.id === S.sel.pageId);

  /* ---------- shell ---------- */
  view.innerHTML = '';
  const ind = h('span', { class: 'small', style: { opacity: .85 } }, 'נשמר במחשב');
  const undoB = h('button', { class: 'btn', title: 'ביטול (Ctrl+Z)', onclick: () => undo() }, '↶ ביטול'), redoB = h('button', { class: 'btn', title: 'שחזור (Ctrl+Y)', onclick: () => redo() }, '↷ שחזור');
  const spreadB = h('button', { class: 'btn', onclick: () => { S.spread = !S.spread; spreadB.textContent = S.spread ? 'תצוגת עמוד' : 'תצוגת פתיחה (שני עמודים)'; renderMain(); } }, 'תצוגת פתיחה (שני עמודים)');
  const exportMenu = h('select', { class: 'btn', onchange: e => { const v = e.target.value; e.target.value = ''; if (v) doExport(v); } }, h('option', { value: '' }, 'ייצוא והדפסה…'), h('option', { value: 'full' }, 'PDF להדפסה (איכות מלאה)'), h('option', { value: 'preview' }, 'PDF למסך (קובץ קל)'), h('option', { value: 'bundle' }, 'גיבוי הספר לקובץ'));
  view.append(h('div', { class: 'topbar' }, h('h1', {}, p.name), h('a', { class: 'btn', href: '#/' }, 'כל הטיולים'), h('a', { class: 'btn', href: `#/trip/${p.id}/photos` }, 'תמונות ושיוך'), h('a', { class: 'btn', href: `#/trip/${p.id}/setup` }, 'פרטי הטיול'), h('span', { class: 'sp' }), ind, undoB, redoB, spreadB, exportMenu));
  const cl = h('div', { class: 'col r' }), mid = h('div', { class: 'mid' }), cr = h('div', { class: 'col l props' });
  const tb = h('div', { class: 'tb' }), stage = h('div', { class: 'stage' });
  mid.append(tb, stage);
  view.append(h('div', { class: 'ed' }, cl, mid, cr));

  /* ---------- history ---------- */
  function undo() { if (!S.undo.length) return; S.redo.push(snapState()); restore(S.undo.pop()); mark(); refresh(); }
  function redo() { if (!S.redo.length) return; S.undo.push(snapState()); restore(S.redo.pop()); mark(); refresh(); }
  const refresh = (o = {}) => { renderThumbs(); renderMain(); renderProps(); renderToolbar(); undoB.disabled = !S.undo.length; redoB.disabled = !S.redo.length; };
  const changed = (what = 'all') => { mark(); if (what === 'props') { renderProps(); return; } refresh(); };

  /* ---------- page list ---------- */
  function renderThumbs() {
    cl.innerHTML = '';
    cl.append(h('div', { class: 'btnrow', style: { display: 'flex', gap: '4px', marginBottom: '8px', flexWrap: 'wrap' } },
      h('button', { class: 'btn sm', title: 'הוספת עמוד אחרי הנוכחי', onclick: addPageMenu }, '+ עמוד'), h('button', { class: 'btn sm', onclick: dupPage, title: 'שכפול העמוד' }, 'שכפול'), h('button', { class: 'btn sm danger', onclick: delPage, title: 'מחיקת העמוד' }, 'מחיקה')));
    p.pages.forEach((pg, i) => {
      const k = 126 / (PAGE.w * PX);
      const th = h('div', { class: 'thumb' + (i === S.idx ? ' on' : ''), style: { width: '126px', height: Math.round(PAGE.h * PX * k) + 'px' }, draggable: 'true', 'data-i': i, onclick: () => { S.idx = i; S.sel = null; refresh(); } });
      const inner = h('div', { class: 'inner', style: { transform: `scale(${k})` } }, renderPage(pg, { project: p, index: i, quality: 'preview' }));
      th.append(inner, h('span', { class: 'n' }, i + 1));
      th.ondragstart = e => { e.dataTransfer.setData('text/page', String(i)); };
      th.ondragover = e => { if (e.dataTransfer.types.includes('text/page')) { e.preventDefault(); th.classList.add('drop-before'); } };
      th.ondragleave = () => th.classList.remove('drop-before');
      th.ondrop = e => { const from = e.dataTransfer.getData('text/page'); th.classList.remove('drop-before'); if (from === '') return; e.preventDefault(); movePage(+from, i); };
      cl.append(th);
    });
  }
  function movePage(from, to) { if (from === to) return; snap(); const [pg] = p.pages.splice(from, 1); p.pages.splice(to, 0, pg); S.idx = to; changed(); }
  function addPageMenu() {
    const m = h('div', { class: 'card', style: { position: 'fixed', top: '90px', insetInlineStart: '170px', zIndex: 80, width: '260px', boxShadow: '0 8px 30px #0005' } }, h('b', {}, 'איזה עמוד להוסיף?'),
      PAGE_TEMPLATES.map(t => h('div', { style: { padding: '5px 0' } }, h('button', { class: 'btn sm', style: { width: '100%', textAlign: 'start' }, onclick: () => { m.remove(); const pgs = pageFromTemplate(t.id, p, catalog); if (!pgs) return toast('כדי להוסיף פרופיל ספינה צריך לבחור ספינה בפרטי הטיול'); snap(); p.pages.splice(S.idx + 1, 0, ...pgs); S.idx++; S.sel = null; changed(); } }, t.name))),
      h('button', { class: 'btn sm', onclick: () => m.remove() }, 'סגירה'));
    document.body.append(m);
  }
  function dupPage() { snap(); const c = clone(page()); c.id = uid('pg'); c.gen = null; c.elements.forEach(e => e.id = uid('e')); p.pages.splice(S.idx + 1, 0, c); S.idx++; changed(); }
  function delPage() { if (p.pages.length <= 1) return toast('אי אפשר למחוק את העמוד האחרון'); if (!confirm('למחוק את העמוד? אפשר לבטל עם "ביטול".')) return; snap(); p.pages.splice(S.idx, 1); S.idx = Math.min(S.idx, p.pages.length - 1); S.sel = null; changed(); }
  function regen() {
    const pg = page(); if (!pg.gen) return toast('עמוד שנוסף ידנית אין לו גרסה אוטומטית לבנות מחדש');
    if (!confirm('לבנות את העמוד מחדש לפי השיוך הנוכחי של התמונות? העריכות שעשיתם בעמוד הזה יוחלפו. אפשר לבטל עם "ביטול".')) return;
    const n = regeneratePage(p, pg, catalog); if (!n) return toast('אי אפשר היה לבנות את העמוד מחדש: אין לו עוד תמונות או נתונים');
    snap(); n.id = pg.id; p.pages[S.idx] = n; S.sel = null; changed();
  }
  function relayout() {
    const pg = page(), ph = pg.elements.filter(e => e.type === 'photo' && e.photoId && e.w < PAGE.w - 1 && e.role !== 'hero'); if (ph.length < 2 || ph.length > 6) return toast('פריסה אחרת עובדת בעמוד עם שתיים עד שש תמונות');
    snap(); const photos = ph.map(e => p.photos.find(x => x.id === e.photoId)).filter(Boolean);
    const x0 = Math.min(...ph.map(e => e.x)), y0 = Math.min(...ph.map(e => e.y)), x1 = Math.max(...ph.map(e => e.x + e.w)), y1 = Math.max(...ph.map(e => e.y + e.h));
    pg._k = ((pg._k || 0) + 1);
    const cells = fitPhotos(photos, [x0, y0, x1 - x0, y1 - y0], 3, pg._k);
    ph.forEach(e => { const c = cells.find(c => c.photo.id === e.photoId); if (c) { Object.assign(e, { x: c.x, y: c.y, w: c.w, h: c.h, fx: .5, fy: .5, zoom: 1 }); } });
    changed();
  }

  /* ---------- toolbar over the page ---------- */
  function renderToolbar() {
    tb.innerHTML = '';
    tb.append(h('button', { class: 'btn sm', onclick: regen, title: 'בניית העמוד מחדש מהנתונים' }, 'בניית עמוד מחדש'), h('button', { class: 'btn sm', onclick: relayout }, 'פריסה אחרת לתמונות'), h('span', { class: 'sep' }),
      h('button', { class: 'btn sm', onclick: () => { addText(); } }, '+ טקסט'), h('button', { class: 'btn sm', onclick: () => { addShape(); } }, '+ צורה'), h('button', { class: 'btn sm', onclick: () => { S.tab = 'photos'; renderProps(); } }, '+ תמונה'), h('span', { class: 'sep' }),
      h('button', { class: 'btn sm', onclick: () => { S.margins = !S.margins; renderMain(); } }, S.margins ? 'הסתרת שוליים' : 'הצגת שולי הדפסה'), h('span', { class: 'sep' }),
      h('span', { class: 'small muted' }, 'זום'), h('input', { type: 'range', min: 40, max: 160, value: Math.round(zoomVal() * 100), style: { width: '110px' }, oninput: e => { S.zoom = e.target.value / 100; renderMain(); } }),
      h('button', { class: 'btn sm', onclick: () => { S.zoom = 0; renderMain(); renderToolbar(); } }, 'התאמה'), h('span', { class: 'sp', style: { flex: 1 } }), h('span', { class: 'small muted' }, `עמוד ${S.idx + 1} מתוך ${p.pages.length}`));
  }
  const fitZoom = () => Math.max(.3, Math.min(1.3, (mid.clientHeight - 130) / (PAGE.h * PX)));
  const zoomVal = () => S.zoom || fitZoom();
  function addText() { snap(); const e = E.text({ x: PAGE.margin, y: 100, w: PAGE.w - 2 * PAGE.margin, h: 20, text: 'טקסט חדש', size: 16 }); page().elements.push(e); S.sel = { pageId: page().id, elId: e.id }; changed(); }
  function addShape() { snap(); const e = E.shape({ x: 40, y: 100, w: 80, h: 40, fill: 'c3', radius: 3 }); page().elements.unshift(e); S.sel = { pageId: page().id, elId: e.id }; changed(); }

  /* ---------- main stage ---------- */
  function pagesShown() { if (!S.spread || S.idx === 0) return [S.idx]; const a = S.idx % 2 === 1 ? S.idx : S.idx - 1; return [a, a + 1].filter(i => i < p.pages.length); }
  function renderMain() {
    stage.innerHTML = ''; const Z = zoomVal(); const k = Z;
    pagesShown().forEach(i => {
      const pg = p.pages[i], box = h('div', { class: 'pagebox', 'data-i': i, style: { width: PAGE.w * PX * k + 'px', height: PAGE.h * PX * k + 'px' } });
      const sc = h('div', { class: 'scaler', style: { transform: `scale(${k})`, width: PAGE.w * PX + 'px', height: PAGE.h * PX + 'px' } });
      sc.append(renderPage(pg, { project: p, index: i, quality: 'preview', editable: true })); box.append(sc);
      if (S.margins) box.append(h('div', { class: 'margin-guide', style: { inset: PAGE.margin * PX * k + 'px' } }));
      box.append(h('div', { class: 'guides' }));
      stage.append(box); wirePage(box, pg, i, k);
      if (S.sel && S.sel.pageId === pg.id) drawSel(box, k);
    });
  }
  function drawSel(box, k) {
    $$('.sel-box', box).forEach(x => x.remove()); const el = sel(); if (!el || S.sel.pageId !== p.pages[+box.dataset.i].id) return;
    const sb = h('div', { class: 'sel-box', style: { left: el.x * PX * k + 'px', top: el.y * PX * k + 'px', width: el.w * PX * k + 'px', height: el.h * PX * k + 'px', transform: el.rot ? `rotate(${el.rot}deg)` : '' } });
    const hs = { nw: [0, 0], n: [.5, 0], ne: [1, 0], e: [1, .5], se: [1, 1], s: [.5, 1], sw: [0, 1], w: [0, .5] };
    for (const [d, [fx, fy]] of Object.entries(hs)) sb.append(h('div', { class: 'hnd', 'data-h': d, style: { left: `calc(${fx * 100}% - 6px)`, top: `calc(${fy * 100}% - 6px)`, cursor: (d.length === 2 ? (d === 'nw' || d === 'se' ? 'nwse' : 'nesw') : d === 'n' || d === 's' ? 'ns' : 'ew') + '-resize' } }));
    sb.append(h('div', { class: 'hnd rot', 'data-h': 'rot', style: { left: 'calc(50% - 6px)', top: '-26px', cursor: 'grab' } }));
    box.append(sb);
  }

  /* ---------- pointer interaction ---------- */
  function wirePage(box, pg, pi, k) {
    const mm = px => px / (PX * k);
    box.addEventListener('pointerdown', e => {
      const hnd = e.target.closest('.hnd'), elDom = e.target.closest('[data-el]');
      if (e.target.closest('[contenteditable=true]')) return;
      if (!elDom && !hnd) { S.sel = null; S.idx = pi; S.crop = false; refresh(); return; }
      let el = hnd ? sel() : pg.elements.find(x => x.id === elDom.dataset.el);
      if (!el) return;
      S.idx = pi; const wasSel = S.sel && S.sel.elId === el.id; S.sel = { pageId: pg.id, elId: el.id };
      if (!wasSel) { renderProps(); renderThumbs(); $$('.sel-box', stage).forEach(x => x.remove()); drawSel(box, k); }
      e.preventDefault(); box.setPointerCapture(e.pointerId);
      const before = snapState(); const st = { x: e.clientX, y: e.clientY, ex: el.x, ey: el.y, ew: el.w, eh: el.h, er: el.rot, fx: el.fx, fy: el.fy, moved: false };
      const mode = hnd ? hnd.dataset.h : (S.crop && el.type === 'photo' ? 'crop' : 'move');
      const cx = box.getBoundingClientRect().left + (el.x + el.w / 2) * PX * k, cy = box.getBoundingClientRect().top + (el.y + el.h / 2) * PX * k;
      const move = ev => {
        const dx = mm(ev.clientX - st.x), dy = mm(ev.clientY - st.y); if (Math.abs(ev.clientX - st.x) + Math.abs(ev.clientY - st.y) > 2) st.moved = true; if (!st.moved) return;
        if (mode === 'move') { el.x = snapV(st.ex + dx, el.w, 'x', pg, el); el.y = snapV(st.ey + dy, el.h, 'y', pg, el); }
        else if (mode === 'crop') { const ph = p.photos.find(x => x.id === el.photoId); if (ph) { const cov = Math.max(el.w / ph.w, el.h / ph.h), ox = Math.max(ph.w * cov - el.w, 1), oy = Math.max(ph.h * cov - el.h, 1); el.fx = clamp(st.fx - dx / ox, 0, 1); el.fy = clamp(st.fy - dy / oy, 0, 1); } }
        else if (mode === 'rot') { el.rot = Math.round((Math.atan2(ev.clientY - cy, ev.clientX - cx) * 180 / Math.PI + 90) / (ev.shiftKey ? 15 : 1)) * (ev.shiftKey ? 15 : 1); if (Math.abs(el.rot) < 2) el.rot = 0; }
        else {
          let { ex: x, ey: y, ew: w, eh: hh } = st;
          if (mode.includes('e')) w = Math.max(5, st.ew + dx); if (mode.includes('s')) hh = Math.max(3, st.eh + dy);
          if (mode.includes('w')) { w = Math.max(5, st.ew - dx); x = st.ex + st.ew - w; } if (mode.includes('n')) { hh = Math.max(3, st.eh - dy); y = st.ey + st.eh - hh; }
          if (ev.shiftKey && el.type === 'photo' && mode.length === 2) { const r = st.ew / st.eh; hh = w / r; if (mode.includes('n')) y = st.ey + st.eh - hh; }
          Object.assign(el, { x, y, w, h: hh });
        }
        liveUpdate(box, pg, el, k);
      };
      const up = () => {
        box.removeEventListener('pointermove', move); box.removeEventListener('pointerup', up); $$('.guide', box).forEach(g => g.remove());
        if (st.moved) { S.undo.push(before); if (S.undo.length > 120) S.undo.shift(); S.redo = []; changed(); } else renderProps();
      };
      box.addEventListener('pointermove', move); box.addEventListener('pointerup', up);
    });
    box.addEventListener('dblclick', e => {
      const elDom = e.target.closest('[data-el]'); if (!elDom) return; const el = pg.elements.find(x => x.id === elDom.dataset.el); if (!el) return;
      if (el.type === 'text' && !el.pagenum) editInline(elDom, el);
      else if (el.type === 'photo' && el.photoId) { S.crop = !S.crop; toast(S.crop ? 'מצב חיתוך: גוררים בתוך התמונה כדי להזיז אותה. לחיצה כפולה נוספת יוצאת מהמצב' : 'יצאתם ממצב חיתוך'); renderProps(); }
    });
    // drop a photo from the tray: onto a photo frame (replace) or onto the page (new frame)
    box.addEventListener('dragover', e => { if (e.dataTransfer.types.includes('text/photo')) e.preventDefault(); });
    box.addEventListener('drop', e => {
      const id = e.dataTransfer.getData('text/photo'); if (!id) return; e.preventDefault(); S.idx = pi;
      const t = e.target.closest('.el-photo'); snap();
      if (t) { const el = pg.elements.find(x => x.id === t.dataset.el); el.photoId = id; el.fx = el.fy = .5; el.zoom = 1; S.sel = { pageId: pg.id, elId: el.id }; }
      else { const r = box.getBoundingClientRect(), ph = p.photos.find(x => x.id === id), w = 90, hh = Math.min(120, w / (ph.w / ph.h)); const el = E.photo({ x: mm(e.clientX - r.left) - w / 2, y: mm(e.clientY - r.top) - hh / 2, w, h: hh, photoId: id, radius: 1.5 }); pg.elements.push(el); S.sel = { pageId: pg.id, elId: el.id }; }
      changed();
    });
  }
  function snapV(v, size, axis, pg, el) {
    const lim = axis === 'x' ? PAGE.w : PAGE.h, cands = [0, lim - size, (lim - size) / 2, PAGE.margin, lim - PAGE.margin - size];
    pg.elements.forEach(o => { if (o !== el && o.type !== 'shape') { const a = axis === 'x' ? [o.x, o.x + o.w - size, o.x + o.w / 2 - size / 2] : [o.y, o.y + o.h - size, o.y + o.h / 2 - size / 2]; cands.push(...a); } });
    let best = v, d = 1.6; cands.forEach(c => { if (Math.abs(c - v) < d) { d = Math.abs(c - v); best = c; } }); return Math.round(best * 10) / 10;
  }
  function liveUpdate(box, pg, el, k) {
    const dom = $(`[data-el="${el.id}"]`, box); if (dom) { dom.style.left = el.x + 'mm'; dom.style.top = el.y + 'mm'; dom.style.width = el.w + 'mm'; dom.style.height = el.h + 'mm'; dom.style.transform = el.rot ? `rotate(${el.rot}deg)` : ''; if (el.type === 'photo') { dom.style.setProperty('--ew', el.w + 'mm'); dom.style.setProperty('--eh', el.h + 'mm'); const img = $('img', dom); if (img) { img.style.objectPosition = `${el.fx * 100}% ${el.fy * 100}%`; img.style.transformOrigin = `${el.fx * 100}% ${el.fy * 100}%`; } } }
    drawSel(box, k);
  }
  function editInline(dom, el) {
    dom.classList.remove('ph'); dom.classList.add('editing'); dom.contentEditable = 'true'; dom.textContent = el.text; dom.focus(); document.getSelection().selectAllChildren(dom);
    const done = () => { dom.removeEventListener('blur', done); const t = dom.innerText.replace(/ /g, ' ').replace(/\n{3,}/g, '\n\n').replace(/\n$/, ''); if (t !== el.text) { snap(); el.text = t; changed(); } else refresh(); };
    dom.addEventListener('blur', done); dom.addEventListener('keydown', ev => { if (ev.key === 'Escape') { dom.textContent = el.text; dom.blur(); } });
  }

  /* ---------- properties ---------- */
  const swatches = (cur, set) => h('div', { class: 'chips' }, ['c1', 'c2', 'c3', 'ink', 'paper'].map(c => h('button', { type: 'button', class: 'chip' + (cur === c ? ' on' : ''), style: { background: p.palette[c], color: ['c3', 'paper', 'c2'].includes(c) ? '#111' : '#fff', borderColor: '#0003', minWidth: '30px' }, onclick: () => set(c) }, cur === c ? '✓' : '·')), h('input', { type: 'color', value: /^#/.test(cur) ? cur : resolveColor(cur, p.palette), oninput: e => set(e.target.value) }));
  const num = (label, obj, key, step = 1, min, max, after) => h('div', {}, h('label', { class: 'f' }, label), h('input', { type: 'number', step, min, max, value: Math.round((obj[key] ?? 0) * 100) / 100, onchange: e => { snap(); obj[key] = +e.target.value; changed(); } }));
  function renderProps() {
    cr.innerHTML = '';
    cr.append(h('div', { class: 'tabs' }, [['props', 'מאפיינים'], ['photos', 'תמונות'], ['design', 'עיצוב']].map(([k, l]) => h('button', { class: S.tab === k ? 'on' : '', onclick: () => { S.tab = k; renderProps(); } }, l))));
    if (S.tab === 'photos') return trayTab();
    if (S.tab === 'design') return designTab();
    const el = sel();
    if (!el) return pageProps();
    const pg = selPage(), C = h('div', {});
    C.append(h('b', {}, { text: 'טקסט', photo: 'תמונה', shape: 'צורה', svg: 'איור' }[el.type]));
    if (el.type === 'text') {
      C.append(h('label', { class: 'f' }, 'תוכן'), h('textarea', { rows: 5, value: el.text, placeholder: el.placeholder, onchange: e => { snap(); el.text = e.target.value; changed(); } }, el.text));
      C.append(h('div', { class: 'row2' }, num('גודל (pt)', el, 'size', .5, 4, 120), num('גובה שורה', el, 'lh', .05, .8, 3)));
      C.append(h('label', { class: 'f' }, 'גופן'), h('select', { onchange: e => { snap(); el.font = e.target.value; changed(); } }, h('option', { value: 'body', selected: el.font === 'body' }, 'גופן הטקסט של הספר'), h('option', { value: 'title', selected: el.font === 'title' }, 'גופן הכותרות של הספר'), FONTS.map(f => h('option', { value: f.id, selected: el.font === f.id }, f.name))));
      C.append(h('div', { class: 'btnrow' }, h('button', { class: 'btn sm' + (el.weight >= 700 ? ' brand' : ''), onclick: () => { snap(); el.weight = el.weight >= 700 ? 400 : 700; changed(); } }, 'מודגש'), [['start', 'ימין'], ['center', 'מרכז'], ['end', 'שמאל']].map(([a, l]) => h('button', { class: 'btn sm' + (el.align === a ? ' brand' : ''), onclick: () => { snap(); el.align = a; changed(); } }, l))));
      C.append(h('h4', {}, 'צבע טקסט'), swatches(el.color, c => { snap(); el.color = c; changed(); }), h('h4', {}, 'רקע לטקסט'), h('div', { class: 'btnrow' }, h('button', { class: 'btn sm', onclick: () => { snap(); el.bg = null; changed(); } }, 'בלי'), h('button', { class: 'btn sm', onclick: () => { snap(); el.bg = 'c3'; el.pad = Math.max(el.pad || 0, 2); changed(); } }, 'רקע בהיר')));
    }
    if (el.type === 'photo') {
      const ph = p.photos.find(x => x.id === el.photoId);
      C.append(h('p', { class: 'small muted' }, ph ? `${ph.name} · ${ph.w}×${ph.h}` : 'מסגרת ריקה: בחרו תמונה בלשונית "תמונות".'));
      if (ph) {
        C.append(h('label', { class: 'f' }, 'התקרבות'), h('input', { type: 'range', min: 1, max: 3, step: .05, value: el.zoom, oninput: e => { el.zoom = +e.target.value; liveRerender(); }, onchange: () => { mark(); } , onpointerdown: () => snap() }));
        C.append(h('div', { class: 'btnrow', style: { marginTop: '6px' } }, h('button', { class: 'btn sm', onclick: () => { snap(); el.rot90 = ((el.rot90 || 0) + 1) % 4; changed(); } }, 'סיבוב 90°'), h('button', { class: 'btn sm', onclick: () => { snap(); Object.assign(el, { fx: .5, fy: .5, zoom: 1 }); changed(); } }, 'איפוס חיתוך'), h('button', { class: 'btn sm' + (S.crop ? ' brand' : ''), onclick: () => { S.crop = !S.crop; renderProps(); } }, S.crop ? 'סיום חיתוך' : 'חיתוך בגרירה'), h('button', { class: 'btn sm', onclick: () => { snap(); el.photoId = null; changed(); } }, 'הסרת התמונה מהמסגרת')));
        C.append(h('div', { class: 'row2' }, num('עיגול פינות (מ״מ)', el, 'radius', .5, 0, 30), num('מסגרת (מ״מ)', el, 'border', .5, 0, 10)));
      }
    }
    if (el.type === 'shape') C.append(h('h4', {}, 'צבע'), swatches(el.fill, c => { snap(); el.fill = c; changed(); }), h('div', { class: 'row2' }, num('עיגול פינות', el, 'radius', .5, 0, 100), num('שקיפות', el, 'opacity', .05, 0, 1)));
    if (el.type === 'svg') C.append(h('h4', {}, 'צבע האיור'), swatches(el.tint || 'c2', c => { snap(); el.tint = c; changed(); }), h('p', { class: 'small muted' }, 'צבעי הספינה והמסלול נגזרים מצבעי הספר. אפשר להחליף אותם בלשונית "עיצוב".'));
    C.append(h('h4', {}, 'מיקום וגודל (מ״מ)'), h('div', { class: 'row2' }, num('מימין', el, 'x', .5), num('מלמעלה', el, 'y', .5), num('רוחב', el, 'w', .5, 2), num('גובה', el, 'h', .5, 2), num('סיבוב°', el, 'rot', 1)));
    C.append(h('div', { class: 'btnrow', style: { marginTop: '10px' } }, h('button', { class: 'btn sm', onclick: () => { snap(); pg.elements.splice(pg.elements.indexOf(el), 1); pg.elements.push(el); changed(); } }, 'הבאה לחזית'), h('button', { class: 'btn sm', onclick: () => { snap(); pg.elements.splice(pg.elements.indexOf(el), 1); pg.elements.unshift(el); changed(); } }, 'שליחה לרקע'), h('button', { class: 'btn sm', onclick: dupEl }, 'שכפול'), h('button', { class: 'btn sm danger', onclick: delEl }, 'מחיקה')));
    C.append(h('label', { class: 'f' }, 'העברה לעמוד אחר'), h('select', { onchange: e => { if (e.target.value !== '') moveElTo(+e.target.value); } }, h('option', { value: '' }, 'בחרו עמוד…'), p.pages.map((q, i) => i === p.pages.indexOf(pg) ? null : h('option', { value: i }, `עמוד ${i + 1}`))));
    cr.append(C);
  }
  function liveRerender() { const pg = selPage(), box = $(`.pagebox[data-i="${p.pages.indexOf(pg)}"]`, stage), el = sel(); if (box && el) liveUpdate(box, pg, el, zoomVal()); const dom = $(`[data-el="${el.id}"] img`, stage); if (dom) { dom.style.transform = `translate(-50%,-50%) rotate(${(el.rot90 || 0) * 90}deg) scale(${el.zoom})`; } }
  function dupEl() { const pg = selPage(), el = sel(); snap(); const c = clone(el); c.id = uid('e'); c.x += 5; c.y += 5; pg.elements.push(c); S.sel = { pageId: pg.id, elId: c.id }; changed(); }
  function delEl() { const pg = selPage(), el = sel(); snap(); pg.elements.splice(pg.elements.indexOf(el), 1); S.sel = null; changed(); }
  function moveElTo(i) { const pg = selPage(), el = sel(); snap(); pg.elements.splice(pg.elements.indexOf(el), 1); p.pages[i].elements.push(el); S.idx = i; S.sel = { pageId: p.pages[i].id, elId: el.id }; changed(); toast(`הועבר לעמוד ${i + 1}`); }
  function pageProps() {
    const pg = page(), C = h('div', {}); C.append(h('b', {}, `עמוד ${S.idx + 1}`), h('p', { class: 'small muted' }, pg.gen ? 'עמוד שנבנה אוטומטית. לוחצים על פריט בעמוד כדי לערוך אותו.' : 'עמוד שנוסף ידנית.'));
    C.append(h('h4', {}, 'צבע רקע לעמוד'), swatches(pg.bg, c => { snap(); pg.bg = c; changed(); }));
    C.append(h('h4', {}, 'פעולות על העמוד'), h('div', { class: 'btnrow' }, h('button', { class: 'btn sm', disabled: S.idx === 0, onclick: () => movePage(S.idx, S.idx - 1) }, 'הזזה אחורה'), h('button', { class: 'btn sm', disabled: S.idx === p.pages.length - 1, onclick: () => movePage(S.idx, S.idx + 1) }, 'הזזה קדימה'), h('button', { class: 'btn sm', onclick: regen }, 'בנייה מחדש')));
    C.append(h('p', { class: 'small muted' }, 'כדי להעביר תמונה בין עמודים: בוחרים אותה ובוחרים "העברה לעמוד אחר", או גוררים תמונה מלשונית "תמונות".'));
    cr.append(C);
  }
  function trayTab() {
    const used = new Map(); p.pages.forEach((pg, i) => pg.elements.forEach(e => { if (e.photoId) used.set(e.photoId, (used.get(e.photoId) || 0) + 1); }));
    const C = h('div', {}, h('p', { class: 'small muted' }, 'לחיצה מציבה את התמונה במסגרת הנבחרת, או מוסיפה מסגרת חדשה לעמוד. אפשר גם לגרור.'), h('div', { class: 'tray' }));
    const t = $('.tray', C);
    p.photos.slice().sort((a, b) => (a.takenLocal || '9').localeCompare(b.takenLocal || '9')).forEach(ph => {
      const img = h('img', { alt: '', draggable: 'false' }), u = urlFor(p.id, ph, 'thumb'); typeof u === 'string' ? img.src = u : u.then(x => img.src = x);
      const d = h('div', { class: 't' + (used.has(ph.id) ? ' used' : ''), draggable: 'true', title: ph.name, onclick: () => placePhoto(ph) }, img, used.has(ph.id) ? h('div', { class: 'u' }, `בשימוש ×${used.get(ph.id)}`) : null);
      d.ondragstart = e => e.dataTransfer.setData('text/photo', ph.id); t.append(d);
    });
    if (!p.photos.length) t.replaceWith(h('p', { class: 'muted' }, 'אין תמונות. אפשר להעלות בעמוד "תמונות ושיוך".'));
    cr.append(C);
  }
  function placePhoto(ph) {
    const el = sel(); snap();
    if (el && el.type === 'photo') { el.photoId = ph.id; el.fx = el.fy = .5; el.zoom = 1; }
    else { const w = 100, hh = Math.min(130, w / (ph.w / ph.h)); const e = E.photo({ x: (PAGE.w - w) / 2, y: 80, w, h: hh, photoId: ph.id, radius: 1.5 }); page().elements.push(e); S.sel = { pageId: page().id, elId: e.id }; }
    changed(); S.tab = 'photos';
  }
  function designTab() {
    const C = h('div', {}); C.append(h('b', {}, 'צבעי הספר'), h('p', { class: 'small muted' }, 'שינוי הצבעים משנה את כל הספר: כותרות, ספינות, מסלול ורקעים. הטקסטים וההצבה של התמונות לא משתנים.'));
    C.append(h('div', { class: 'pals', style: { gridTemplateColumns: '1fr 1fr' } }, PALETTES.map(pl => h('button', { class: 'pal' + (p.palette.id === pl.id ? ' on' : ''), onclick: () => { snap(); p.palette = { ...pl }; changed(); } }, h('div', {}, ['c1', 'c2', 'c3'].map(k => h('i', { style: { background: pl[k] } }))), h('div', { class: 'small' }, pl.name)))));
    C.append(h('div', { class: 'row', style: { marginTop: '8px' } }, [['c1', 'ראשי'], ['c2', 'משני'], ['c3', 'בהיר']].map(([k, l]) => h('div', {}, h('label', { class: 'f' }, l), h('input', { type: 'color', value: p.palette[k], onpointerdown: () => snap(), oninput: e => { p.palette[k] = e.target.value; p.palette.id = 'custom'; mark(); renderMain(); } , onchange: () => refresh() })))));
    C.append(h('label', { class: 'f' }, 'גופן כותרות'), h('select', { onchange: e => { snap(); p.titleFont = e.target.value; changed(); } }, FONTS.map(f => h('option', { value: f.id, selected: p.titleFont === f.id }, f.name))), h('label', { class: 'f' }, 'גופן טקסט'), h('select', { onchange: e => { snap(); p.bodyFont = e.target.value; changed(); } }, FONTS.map(f => h('option', { value: f.id, selected: p.bodyFont === f.id }, f.name))));
    C.append(h('h4', {}, 'פרק הספינה'), h('div', { class: 'btnrow' }, [['one', 'עמוד אחד'], ['two', 'שני עמודים'], ['none', 'בלי']].map(([k, l]) => h('button', { class: 'btn sm' + (p.settings.shipMode === k ? ' brand' : ''), onclick: () => { if (p.settings.shipMode === k) return; if (!confirm('שינוי סוג הפרק מחליף את עמודי הספינה בלבד. אפשר לבטל.')) return; snap(); shipSection(k); changed(); } }, l))));
    cr.append(C);
  }
  function shipSection(mode) {
    p.settings.shipMode = mode; p.settings.includeShip = mode !== 'none';
    const keep = p.pages.filter(pg => !(pg.gen && pg.gen.type === 'ship') && !(pg.gen && pg.gen.type === 'filler'));
    const at = Math.max(1, keep.findIndex(pg => pg.gen && pg.gen.type === 'overview') + 1);
    const fresh = []; const seen = new Set();
    if (mode !== 'none') for (const s of p.segments) { if (s.kind !== 'cruise' || !s.ship?.slug || seen.has(s.ship.slug)) continue; seen.add(s.ship.slug); const ship = catalog.ships.find(x => x.slug === s.ship.slug); if (ship) fresh.push(...(pageFromTemplate(mode === 'two' ? 'ship2' : 'ship1', { ...p, segments: [s] }, catalog) || [])); }
    if (mode === 'two' && fresh.length && (at + 1) % 2 === 1) fresh.unshift(fillerPage());
    keep.splice(at, 0, ...fresh); p.pages = keep; S.idx = Math.min(S.idx, p.pages.length - 1);
  }

  /* ---------- export ---------- */
  async function doExport(kind) {
    if (kind === 'bundle') { const b = await store.exportBundle(p.id); const a = h('a', { href: URL.createObjectURL(b), download: p.name + '.mom-travels.json' }); a.click(); return; }
    toast(kind === 'full' ? 'מכינים PDF באיכות מלאה. בחלון ההדפסה בוחרים "שמירה כ-PDF"' : 'מכינים PDF למסך. בחלון ההדפסה בוחרים "שמירה כ-PDF"', 6000);
    await api.save(); const root = renderAll(p, kind === 'full' ? 'full' : 'preview'); document.body.append(root); await whenImagesReady(root);
    const done = () => { root.remove(); window.removeEventListener('afterprint', done); }; window.addEventListener('afterprint', done); window.print();
  }
  window.MT_ED = { S, p, undo, redo, refresh, snap, changed, doExport, regen, shipSection };

  /* ---------- keyboard ---------- */
  const key = e => {
    if (!document.body.contains(mid)) return document.removeEventListener('keydown', key);
    if (e.target.closest('input,textarea,select,[contenteditable=true]')) return;
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    else if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
    else if (mod && e.key.toLowerCase() === 'd' && sel()) { e.preventDefault(); dupEl(); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && sel()) { e.preventDefault(); delEl(); }
    else if (e.key === 'Escape') { S.sel = null; S.crop = false; refresh(); }
    else if (sel() && e.key.startsWith('Arrow')) { e.preventDefault(); const el = sel(), d = e.shiftKey ? 5 : 1; snap(); if (e.key === 'ArrowLeft') el.x -= d; if (e.key === 'ArrowRight') el.x += d; if (e.key === 'ArrowUp') el.y -= d; if (e.key === 'ArrowDown') el.y += d; changed(); }
  };
  document.addEventListener('keydown', key);
  window.addEventListener('resize', () => { if (!S.zoom && document.body.contains(mid)) renderMain(); });
  refresh();
}
