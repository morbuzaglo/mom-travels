// Local storage only (IndexedDB). Nothing is sent anywhere. Photos live as Blobs, the booklet as JSON.
const DB = 'mom-travels', VER = 1;
let dbp;
function db() {
  if (!dbp) dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB, VER);
    r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('projects', { keyPath: 'id' }); d.createObjectStore('blobs'); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  return dbp;
}
const tx = async (store, mode, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction(store, mode); const out = fn(t.objectStore(store)); t.oncomplete = () => res(out && out.result !== undefined ? out.result : undefined); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }); };

export const saveProject = p => { p.updatedAt = new Date().toISOString(); return tx('projects', 'readwrite', s => s.put(p)); };
export const loadProject = id => tx('projects', 'readonly', s => s.get(id));
export const listProjects = async () => (await tx('projects', 'readonly', s => s.getAll())).map(p => ({ id: p.id, name: p.name, updatedAt: p.updatedAt, photos: p.photos.length, pages: p.pages.length, demo: !!p.demo })).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
export async function deleteProject(id) {
  const d = await db();
  await new Promise((res, rej) => { const t = d.transaction(['projects', 'blobs'], 'readwrite'); t.objectStore('projects').delete(id); const bs = t.objectStore('blobs'); const rq = bs.getAllKeys(); rq.onsuccess = () => rq.result.filter(k => String(k).startsWith(id + '/')).forEach(k => bs.delete(k)); t.oncomplete = res; t.onerror = () => rej(t.error); });
}
export const putBlob = (pid, photoId, kind, blob) => tx('blobs', 'readwrite', s => s.put(blob, `${pid}/${photoId}/${kind}`));
export const getBlob = (pid, photoId, kind) => tx('blobs', 'readonly', s => s.get(`${pid}/${photoId}/${kind}`));
export const delBlobs = (pid, photoId) => Promise.all(['orig', 'full', 'preview', 'thumb'].map(k => tx('blobs', 'readwrite', s => s.delete(`${pid}/${photoId}/${k}`))));

/* object-URL cache: kind = 'thumb' | 'preview' | 'full' (full falls back to the original for JPEG/PNG) */
const urls = new Map();
export async function photoUrl(pid, photo, kind = 'preview') {
  const key = `${pid}/${photo.id}/${kind}`;
  if (urls.has(key)) return urls.get(key);
  let b = await getBlob(pid, photo.id, kind);
  if (!b && kind === 'full') b = await getBlob(pid, photo.id, 'orig');
  if (!b) b = await getBlob(pid, photo.id, 'preview');
  if (!b) return '';
  const u = URL.createObjectURL(b); urls.set(key, u); return u;
}
export const forgetUrls = pid => { for (const [k, u] of urls) if (k.startsWith(pid + '/')) { URL.revokeObjectURL(u); urls.delete(k); } };

/* export / import a whole project as one file so it can be backed up or moved to another computer */
export async function exportBundle(pid) {
  const p = await loadProject(pid); const blobs = {};
  for (const ph of p.photos) for (const k of ['orig', 'full', 'preview', 'thumb']) { const b = await getBlob(pid, ph.id, k); if (b) blobs[`${ph.id}/${k}`] = { type: b.type, data: await blobToB64(b) }; }
  return new Blob([JSON.stringify({ format: 'mom-travels-1', project: p, blobs })], { type: 'application/json' });
}
export async function importBundle(file) {
  const j = JSON.parse(await file.text()); if (j.format !== 'mom-travels-1') throw new Error('format');
  const p = j.project; await saveProject(p);
  for (const [k, v] of Object.entries(j.blobs)) { const [ph, kind] = k.split('/'); await putBlob(p.id, ph, kind, b64ToBlob(v.data, v.type)); }
  return p.id;
}
const blobToB64 = b => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.readAsDataURL(b); });
const b64ToBlob = (s, type) => { const bin = atob(s), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type }); };
