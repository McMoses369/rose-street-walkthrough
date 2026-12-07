// Your own files, picked from your device. Nothing here is uploaded, committed or sent anywhere:
// files are read by this browser only. Used by the disc player and the retro PC.
//   (a) pickFiles(): normal file picker (iPhone Files app, PC)
//   (b) pickFolder(): File System Access API (desktop Chrome/Edge) — the folder is remembered on this device
//   (c) localFolder(): a folder next to the site (e.g. my-discs/) when you run the site from your own PC
const DB = 'rosestreet-local', STORE = 'kv';
function db() { return new Promise((res, rej) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(STORE); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
export async function idbGet(k) { try { const d = await db(); return await new Promise((res, rej) => { const q = d.transaction(STORE).objectStore(STORE).get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); } catch (e) { return undefined; } }
export async function idbSet(k, v) { try { const d = await db(); await new Promise((res, rej) => { const tx = d.transaction(STORE, 'readwrite'); tx.objectStore(STORE).put(v, k); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); return true; } catch (e) { console.warn('[local-files] could not save', e); return false; } }
export async function idbDel(k) { try { const d = await db(); await new Promise(res => { const tx = d.transaction(STORE, 'readwrite'); tx.objectStore(STORE).delete(k); tx.oncomplete = res; tx.onerror = res; }); } catch (e) {} }

export function pickFiles(accept = 'video/*,audio/*', multiple = true) {
  return new Promise(res => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.multiple = multiple; i.style.display = 'none';
    i.addEventListener('change', () => { res([...i.files]); i.remove(); }); i.addEventListener('cancel', () => { res([]); i.remove(); });
    document.body.appendChild(i); i.click();
  });
}
export const canPickFolder = () => typeof window.showDirectoryPicker === 'function' && window.self === window.top;
export async function pickFolder(key) {
  const h = await window.showDirectoryPicker({ id: key, mode: 'read' }); await idbSet('dir:' + key, h); return h;
}
// returns the remembered folder handle if permission is still granted (may need a click to re-grant)
export async function rememberedFolder(key, askIfNeeded = false) {
  const h = await idbGet('dir:' + key); if (!h || !h.queryPermission) return null;
  let p = await h.queryPermission({ mode: 'read' }); if (p !== 'granted' && askIfNeeded) p = await h.requestPermission({ mode: 'read' });
  return p === 'granted' ? h : { needsPermission: true, handle: h, name: h.name };
}
export async function filesInFolder(h, re, depth = 2) {
  const out = []; async function walk(d, pre, lvl) { for await (const [name, e] of d.entries()) { if (e.kind === 'file' && re.test(name)) out.push({ name: pre + name, handle: e }); else if (e.kind === 'directory' && lvl < depth) await walk(e, pre + name + '/', lvl + 1); } }
  await walk(h, '', 0); out.sort((a, b) => a.name.localeCompare(b.name)); return out;
}
// a folder served next to the site: reads <folder>/list.json, or the folder listing from a simple local server
export async function localFolder(folder, re) {
  const out = [];
  try { const r = await fetch(folder + 'list.json', { cache: 'no-cache' }); if (r.ok) (await r.json()).forEach(f => out.push(typeof f === 'string' ? { name: f, url: folder + f } : { ...f, url: folder + f.file })); } catch (e) {}
  if (!out.length) try { const r = await fetch(folder, { cache: 'no-cache' }); if (r.ok && /html/.test(r.headers.get('content-type') || '')) {
    const html = await r.text(); [...html.matchAll(/href="([^"?#]+)"/g)].map(m => decodeURIComponent(m[1])).filter(n => re.test(n)).forEach(n => out.push({ name: n.split('/').pop(), url: new URL(n, new URL(folder, location.href)).href })); } } catch (e) {}
  return out;
}
export const prettyName = n => n.replace(/\.[^.]+$/, '').replace(/[._]+/g, ' ').replace(/\s+/g, ' ').trim();
// what this browser can likely play
export function playability(name, type) {
  const ext = (name.split('.').pop() || '').toLowerCase(); const v = document.createElement('video');
  const mime = type || { mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', ogv: 'video/ogg', mkv: 'video/x-matroska', avi: 'video/x-msvideo', mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav', ogg: 'audio/ogg', flac: 'audio/flac' }[ext] || '';
  if (['mkv', 'avi', 'wmv', 'flv', 'mpg', 'mpeg', 'vob', 'divx', 'iso'].includes(ext)) return { ok: false, mime, why: `.${ext} files usually don't play in a browser — convert to MP4 with tools/convert-to-mp4` };
  return { ok: !mime || v.canPlayType(mime) !== '', mime };
}
