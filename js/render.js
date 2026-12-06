// Renders a booklet page (model -> DOM). The same DOM is used by the editor, the thumbnails and the print/PDF output.
import { PAGE, fontCss, paletteVars, resolveColor } from './model.js';
import { esc, h } from './util.js';
import { photoUrl } from './store.js';

/* Latin/number runs become one left-to-right island, so ship names, years and numbers keep their order inside Hebrew text. */
const ISLAND = /[A-Za-z0-9](?:[A-Za-z0-9_×  .,'’&\-–\/+:()]*[A-Za-z0-9)])?/g;
export function isolate(text) {
  return esc(text).replace(ISLAND, m => {
    const t = m.replace(/[\s.,]+$/, ''), tail = m.slice(t.length);   // trailing punctuation/space stays outside the island
    return `<bdi dir="ltr">${t.replace(/ (?=[0-9])/g, ' ')}</bdi>${tail}`;
  }).replace(/\n/g, '<br>');
}

const WAVE = `<svg viewBox="0 0 210 24" preserveAspectRatio="none" class="wave-art"><path d="M0 12 Q17.5 0 35 12 T70 12 T105 12 T140 12 T175 12 T210 12 V24 H0Z" fill="currentColor"/><path d="M0 18 Q17.5 8 35 18 T70 18 T105 18 T140 18 T175 18 T210 18 V24 H0Z" fill="currentColor" opacity=".55"/></svg>`;
const svgCache = new Map();
async function fetchSvg(src) { if (!svgCache.has(src)) svgCache.set(src, fetch(src).then(r => r.ok ? r.text() : '').catch(() => '')); return svgCache.get(src); }

const urlCache = new Map();
export function urlFor(pid, photo, kind) {
  const k = `${pid}/${photo.id}/${kind}`; if (urlCache.has(k)) return urlCache.get(k);
  return photoUrl(pid, photo, kind).then(u => { urlCache.set(k, u); return u; });
}
export const clearUrlCache = () => urlCache.clear();

/**
 * ctx: { project, index, quality: 'preview'|'full', editable }
 * Page element is sized in mm (210 x 297) so that print output is exact; the editor scales it with a CSS transform.
 */
export function renderPage(page, ctx) {
  const p = ctx.project, pal = p.palette;
  const root = h('section', { class: 'page', 'data-page': page.id, style: { width: PAGE.w + 'mm', height: PAGE.h + 'mm', background: resolveColor(page.bg, pal), color: pal.ink, fontFamily: fontCss(p.bodyFont) } });
  Object.entries(paletteVars(pal)).forEach(([k, v]) => root.style.setProperty(k, v));
  root.style.setProperty('--art-hull', 'var(--c1)'); root.style.setProperty('--art-stripe', 'var(--c2)'); root.style.setProperty('--art-super', 'var(--paper)');
  root.style.setProperty('--art-line', 'var(--ink)'); root.style.setProperty('--art-accent', 'var(--c2)'); root.style.setProperty('--art-glass', 'var(--c3)'); root.style.setProperty('--art-wave', 'var(--c1)');
  page.elements.forEach(el => root.append(renderEl(el, ctx)));
  return root;
}

export function renderEl(el, ctx) {
  const p = ctx.project, pal = p.palette;
  const d = h('div', { class: `el el-${el.type}${el.role ? ' role-' + el.role : ''}`, 'data-el': el.id, style: { left: el.x + 'mm', top: el.y + 'mm', width: el.w + 'mm', height: el.h + 'mm', transform: el.rot ? `rotate(${el.rot}deg)` : '' } });
  if (el.opacity != null && el.opacity !== 1 && el.type !== 'shape') d.style.opacity = el.opacity;
  if (el.type === 'shape') { d.style.background = resolveColor(el.fill, pal); d.style.borderRadius = (el.radius || 0) + 'mm'; if (el.opacity != null) d.style.opacity = el.opacity; }
  else if (el.type === 'text') {
    const fam = el.font === 'title' ? fontCss(p.titleFont) : el.font === 'body' || !el.font ? fontCss(p.bodyFont) : fontCss(el.font);
    Object.assign(d.style, { fontFamily: fam, fontSize: el.size + 'pt', fontWeight: el.weight, color: resolveColor(el.color, pal), textAlign: el.align === 'start' ? 'right' : el.align === 'end' ? 'left' : 'center', lineHeight: el.lh, letterSpacing: el.ls ? el.ls + 'em' : '', direction: 'rtl', padding: (el.pad || 0) + 'mm' });
    if (el.bg) d.style.background = resolveColor(el.bg, pal);
    if (el.pagenum) d.textContent = String(ctx.index + 1);
    else if (!el.text) { d.classList.add('ph'); d.dataset.ph = el.placeholder || ''; }
    else d.innerHTML = isolate(el.upper ? el.text.toUpperCase() : el.text);
    if (el.label) d.prepend(h('div', { class: 'mlabel' }, el.label));
  } else if (el.type === 'photo') {
    d.style.borderRadius = (el.radius || 0) + 'mm';
    if (el.border) { d.style.border = `${el.border}mm solid ${resolveColor(el.borderColor, pal)}`; }
    const ph = el.photoId && p.photos.find(x => x.id === el.photoId);
    if (!ph) { d.classList.add('empty'); d.dataset.ph = 'גררו לכאן תמונה'; }
    else {
      const odd = (el.rot90 || 0) % 2 === 1;
      const img = h('img', { alt: '', draggable: 'false', class: 'pimg' });
      img.style.cssText = `position:absolute;left:50%;top:50%;width:${odd ? 'var(--eh)' : '100%'};height:${odd ? 'var(--ew)' : '100%'};object-fit:cover;object-position:${el.fx * 100}% ${el.fy * 100}%;transform:translate(-50%,-50%) rotate(${(el.rot90 || 0) * 90}deg) scale(${el.zoom || 1});transform-origin:${el.fx * 100}% ${el.fy * 100}%;`;
      d.style.setProperty('--ew', el.w + 'mm'); d.style.setProperty('--eh', el.h + 'mm');
      const kind = ctx.quality || 'preview', got = urlFor(p.id, ph, kind);
      if (typeof got === 'string') img.src = got; else got.then(u => { img.src = u; });
      d.append(img);
    }
  } else if (el.type === 'svg') {
    d.style.color = resolveColor(el.tint || 'c2', pal);
    if (el.markup) d.innerHTML = el.markup;
    else if (el.src === 'wave') d.innerHTML = WAVE;
    else if (el.src) { const src = el.src === 'ship-generic' ? 'assets/ships/msc-opera.svg' : el.src; fetchSvg(src).then(t => { d.innerHTML = t; }); }
  }
  return d;
}

/** print/PDF: a clean stack of all pages at true size */
export function renderAll(project, quality) {
  const wrap = h('div', { class: 'print-root' });
  project.pages.forEach((pg, i) => wrap.append(renderPage(pg, { project, index: i, quality })));
  return wrap;
}
export async function whenImagesReady(root, timeout = 20000) {
  const imgs = [...root.querySelectorAll('img.pimg')];
  await Promise.race([Promise.all(imgs.map(i => i.complete && i.naturalWidth ? 1 : new Promise(r => { i.onload = i.onerror = r; }))), new Promise(r => setTimeout(r, timeout))]);
  await document.fonts.ready;
}
