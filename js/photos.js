// Photo import: EXIF capture date + GPS, HEIC/HEIF conversion, previews. Everything runs in the browser.
// The capture date comes ONLY from EXIF. The file's modified date or the upload time is never used.
import { uid } from './util.js';
import { putBlob } from './store.js';

const EXT = /\.(jpe?g|png|heic|heif|webp)$/i;
const isHeic = f => /image\/hei[cf]/i.test(f.type) || /\.(heic|heif)$/i.test(f.name);

/** EXIF "2025:10:14 08:31:05" -> "2025-10-14T08:31:05" (wall-clock time at the place of the photo) */
export function exifLocal(v) {
  if (v instanceof Date) { const p = n => String(n).padStart(2, '0'); return `${v.getFullYear()}-${p(v.getMonth() + 1)}-${p(v.getDate())}T${p(v.getHours())}:${p(v.getMinutes())}:${p(v.getSeconds())}`; }
  const m = /^(\d{4})[:\-](\d{2})[:\-](\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(String(v || ''));
  if (!m || m[1] === '0000') return null;
  return `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}`;
}

/** Minimal ISO-BMFF reader: returns the TIFF block of the 'Exif' item of a HEIC/HEIF file (iPhone layout or libheif layout). */
export async function heicTiff(file) {
  const buf = await file.arrayBuffer(), v = new DataView(buf), u8 = new Uint8Array(buf);
  const t4 = o => String.fromCharCode(u8[o], u8[o + 1], u8[o + 2], u8[o + 3]);
  const boxes = (a, b) => { const out = []; for (let o = a; o + 8 <= b;) { let size = v.getUint32(o), hdr = 8; if (size === 1) { size = Number(v.getBigUint64(o + 8)); hdr = 16; } else if (size === 0) size = b - o; if (size < hdr) break; out.push({ type: t4(o + 4), start: o + hdr, end: Math.min(b, o + size) }); o += size; } return out; };
  const meta = boxes(0, buf.byteLength).find(x => x.type === 'meta'); if (!meta) return null;
  const kids = boxes(meta.start + 4, meta.end);
  const iinf = kids.find(x => x.type === 'iinf'), iloc = kids.find(x => x.type === 'iloc'); if (!iinf || !iloc) return null;
  let exifId = null; { const ver = u8[iinf.start]; let o = iinf.start + 4 + (ver === 0 ? 2 : 4); for (const bx of boxes(o, iinf.end)) { if (bx.type !== 'infe') continue; const iv = u8[bx.start]; let q = bx.start + 4; if (iv >= 2) { const id = iv === 2 ? v.getUint16(q) : v.getUint32(q); q += iv === 2 ? 2 : 4; q += 2; if (t4(q) === 'Exif') exifId = id; } } }
  if (exifId == null) return null;
  const ver = u8[iloc.start]; let o = iloc.start + 4; const offSz = u8[o] >> 4, lenSz = u8[o] & 15, baseSz = u8[o + 1] >> 4, idxSz = ver > 0 ? u8[o + 1] & 15 : 0; o += 2;
  const rd = n => { let x = 0; for (let i = 0; i < n; i++) x = x * 256 + u8[o + i]; o += n; return x; };
  const count = ver < 2 ? rd(2) : rd(4);
  for (let i = 0; i < count; i++) {
    const id = ver < 2 ? rd(2) : rd(4); if (ver > 0) rd(2); rd(2); const base = rd(baseSz), ext = rd(2);
    for (let k = 0; k < ext; k++) { if (ver > 0 && idxSz) rd(idxSz); const off = rd(offSz), len = rd(lenSz); if (id === exifId && k === 0) { const a = base + off, blk = u8.subarray(a, a + len); for (let j = 0; j < Math.min(24, blk.length - 4); j++) { if ((blk[j] === 0x4d && blk[j + 1] === 0x4d && blk[j + 2] === 0 && blk[j + 3] === 0x2a) || (blk[j] === 0x49 && blk[j + 1] === 0x49 && blk[j + 2] === 0x2a && blk[j + 3] === 0)) return blk.slice(j).buffer; } return null; } }
  }
  return null;
}

export async function readMeta(file) {
  const out = { takenLocal: null, tzOffset: null, lat: null, lon: null, hasExif: false };
  try {
    const opts = { tiff: true, exif: true, gps: true, reviveValues: false, mergeOutput: true };
    let ex = await window.exifr.parse(file, opts).catch(() => null);
    if ((!ex || ex.errors || (!ex.DateTimeOriginal && !ex.latitude)) && isHeic(file)) { const t = await heicTiff(file).catch(() => null); if (t) ex = await window.exifr.parse(t, opts).catch(() => ex); }   // exifr cannot read every HEIC layout
    if (ex && !ex.errors) {
      out.hasExif = true;
      out.takenLocal = exifLocal(ex.DateTimeOriginal) || exifLocal(ex.CreateDate) || null;       // never ModifyDate / file date
      const off = ex.OffsetTimeOriginal || ex.OffsetTime || ex.OffsetTimeDigitized; if (off && /^[+-]\d{2}:\d{2}$/.test(off)) out.tzOffset = off;
      if (Number.isFinite(ex.latitude) && Number.isFinite(ex.longitude) && !(ex.latitude === 0 && ex.longitude === 0)) { out.lat = +ex.latitude.toFixed(6); out.lon = +ex.longitude.toFixed(6); }
    }
  } catch (_) { /* no usable EXIF: the photo is imported without date/GPS and goes to the review screen */ }
  return out;
}

// Safari/iOS can reject createImageBitmap with options (or not have it): fall back step by step to an <img> element, which every browser decodes with EXIF orientation applied
async function toBitmap(blob) {
  if (window.createImageBitmap) {
    try { return await createImageBitmap(blob, { imageOrientation: 'from-image' }); } catch (_) { /* try without options */ }
    try { return await createImageBitmap(blob); } catch (_) { /* try <img> */ }
  }
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image(); img.decoding = 'async'; img.src = url;
    await (img.decode ? img.decode() : new Promise((res, rej) => { img.onload = res; img.onerror = rej; }));
    return { width: img.naturalWidth, height: img.naturalHeight, img, close() { } };
  } finally { setTimeout(() => URL.revokeObjectURL(url), 30000); }
}
function resize(bmp, max, q) {
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height)), w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(bmp.img || bmp, 0, 0, w, h);
  return new Promise(r => c.toBlob(b => r(b), 'image/jpeg', q));
}

/** Import files into project p. Returns { added: Photo[], failed: [{name, reason}], duplicates: [name] } */
export async function importFiles(p, files, onProgress = () => { }) {
  const added = [], failed = [], duplicates = [];
  let i = 0;
  for (const file of files) {
    onProgress(++i, files.length, file.name);
    if (!EXIF_OK(file)) { failed.push({ name: file.name, reason: 'type' }); continue; }
    try {
      const meta = await readMeta(file);
      const dupe = p.photos.find(x => x.name === file.name && x.size === file.size && x.takenLocal === meta.takenLocal);
      if (dupe) { duplicates.push(file.name); continue; }
      let displayBlob = file;
      if (isHeic(file)) {
        if (!window.heic2any) { failed.push({ name: file.name, reason: 'heic-missing' }); continue; }
        try { const r = await window.heic2any({ blob: file, toType: 'image/jpeg', quality: 0.92 }); displayBlob = Array.isArray(r) ? r[0] : r; }
        catch (e) { failed.push({ name: file.name, reason: 'heic' }); continue; }
      }
      let bmp; try { bmp = await toBitmap(displayBlob); } catch (e) { console.warn('decode failed', file.name, e); failed.push({ name: file.name, reason: 'decode' }); continue; }
      const id = uid('p');
      const preview = await resize(bmp, 1600, 0.86), thumb = await resize(bmp, 360, 0.8);
      await putBlob(p.id, id, 'orig', file);                                   // original is kept untouched
      if (displayBlob !== file) await putBlob(p.id, id, 'full', displayBlob);   // HEIC: a full-size JPEG for print
      await putBlob(p.id, id, 'preview', preview); await putBlob(p.id, id, 'thumb', thumb);
      const ph = { id, name: file.name, size: file.size, type: file.type || (isHeic(file) ? 'image/heic' : ''), w: bmp.width, h: bmp.height, ...meta, assign: { date: null, segmentId: null, place: '', placeSource: null, confirmed: false }, flags: [] };
      bmp.close?.(); p.photos.push(ph); added.push(ph);
    } catch (e) { failed.push({ name: file.name, reason: 'decode' }); }
  }
  return { added, failed, duplicates };
}
function EXIF_OK(f) { return EXT.test(f.name) || /^image\/(jpeg|png|webp|hei[cf])/i.test(f.type); }

/** Make a Blob-backed File from a canvas (used by the demo trip: original imagery, with EXIF-like metadata kept in the record) */
export async function addGenerated(p, { name, canvas, takenLocal, tzOffset = null, lat = null, lon = null }) {
  const id = uid('p');
  const full = await new Promise(r => canvas.toBlob(r, 'image/jpeg', 0.9));
  const bmp = await createImageBitmap(canvas);
  const preview = await resize(bmp, 1600, 0.86), thumb = await resize(bmp, 360, 0.8);
  await putBlob(p.id, id, 'orig', full); await putBlob(p.id, id, 'preview', preview); await putBlob(p.id, id, 'thumb', thumb);
  const ph = { id, name, size: full.size, type: 'image/jpeg', w: canvas.width, h: canvas.height, takenLocal, tzOffset, lat, lon, hasExif: !!takenLocal, assign: { date: null, segmentId: null, place: '', placeSource: null, confirmed: false }, flags: [], demo: true };
  p.photos.push(ph); return ph;
}

/** instant used for ordering: UTC when the offset is known, otherwise the wall-clock reading */
export function sortKey(ph) {
  if (!ph.takenLocal) return Infinity;
  if (ph.tzOffset) return Date.parse(ph.takenLocal + ph.tzOffset);
  return Date.parse(ph.takenLocal + 'Z');
}
