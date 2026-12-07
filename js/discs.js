// Disc player. Files stay on this device: a picker, a remembered folder, or my-discs/.
import { box, add } from './geom.js';

const DB = 'rose-street';
const BAD = new Set(['mkv', 'avi', 'wmv', 'flv', 'm2ts', 'mts', 'ts', 'vob', 'rmvb']);

function extOf(name) { const m = /\.([a-z0-9]+)$/i.exec(name || ''); return m ? m[1].toLowerCase() : ''; }

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains('kv')) req.result.createObjectStore('kv'); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function idbGet(key) {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const q = db.transaction('kv').objectStore('kv').get(key);
      q.onsuccess = () => resolve(q.result);
      q.onerror = () => reject(q.error);
    });
  } catch (e) { return undefined; }
}
async function idbSet(key, value) {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const q = db.transaction('kv', 'readwrite').objectStore('kv').put(value, key);
      q.onsuccess = () => resolve();
      q.onerror = () => reject(q.error);
    });
  } catch (e) { /* private mode */ }
}

export async function bootDiscs(ctx) {
  const { THREE } = ctx;
  if (!ctx.tv) return;
  const discs = []; // {name, file|url, from}
  let current = null;
  let url = '';

  const root = new THREE.Group();
  root.name = 'DiscPlayer';
  const deck = box(THREE, 0.42, 0.07, 0.32, 0x1a1a1a, { roughness: 0.4 });
  root.add(deck);
  add(root, box(THREE, 0.28, 0.012, 0.2, 0x2a2a2a, { roughness: 0.3, emissive: 0x102010, emissiveIntensity: 0.3 }), 0, 0.04, 0.02);
  add(root, box(THREE, 0.012, 0.008, 0.012, 0x44aa55, { emissive: 0x114418, emissiveIntensity: 0.8 }), 0.16, 0.042, -0.1);
  const stack = new THREE.Group();
  stack.position.set(0.34, 0, 0);
  root.add(stack);
  for (let i = 0; i < 4; i++) {
    const c = box(THREE, 0.14, 0.012, 0.2, i % 2 ? 0x6e2e2a : 0x243048, { roughness: 0.55 });
    c.position.y = 0.02 + i * 0.016;
    stack.add(c);
  }
  const anchor = ctx.findAnchors(ctx.pendingTV, 'tv')[0];
  const a = anchor.getWorldPosition(new THREE.Vector3());
  root.position.set(2.15, 0.02, -1.35);
  root.rotation.y = 0.5;
  ctx.scene.add(root);
  root.traverse(o => { if (o.isMesh) ctx.pickables.push(o); });
  ctx.addCollider([[root.position.x - 0.28, root.position.z - 0.22], [root.position.x + 0.5, root.position.z - 0.22], [root.position.x + 0.5, root.position.z + 0.22], [root.position.x - 0.28, root.position.z + 0.22]], 'discplayer');

  const panel = document.createElement('div');
  panel.id = 'discDrawer';
  panel.className = 'rose-ui';
  panel.innerHTML = `
    <h2>DISC PLAYER</h2>
    <p class="note">These files stay on this device. Nothing is uploaded.</p>
    <div class="row">
      <button type="button" id="discPick">Load disc</button>
      <button type="button" id="discFolder">Folder</button>
      <button type="button" id="discEject">Eject</button>
      <button type="button" id="discClose">Close</button>
    </div>
    <div id="discList"></div>`;
  panel.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);width:min(460px,94vw);max-height:46vh;overflow:auto;display:none;background:rgba(16,11,7,.94);border:1px solid #d8b67a;border-radius:8px;padding:12px;';
  document.body.appendChild(panel);
  const listEl = panel.querySelector('#discList');
  const fileInput = document.createElement('input');
  fileInput.type = 'file'; fileInput.multiple = true; fileInput.accept = 'video/*,audio/*,.mkv,.avi,.mp4,.webm,.m4v,.mov,.ogg,.mp3,.wav,.flac';
  fileInput.hidden = true;
  document.body.appendChild(fileInput);

  function wontPlay(name) {
    const ext = extOf(name);
    if (BAD.has(ext)) return true;
    if (ext === 'mp4' || ext === 'm4v' || ext === 'webm' || ext === 'ogv' || ext === 'ogg' || ext === 'mp3' || ext === 'wav' || ext === 'aac' || ext === 'flac' || ext === 'm4a') return false;
    const type = ext === 'mov' ? 'video/quicktime' : '';
    if (type && ctx.tv.video && ctx.tv.video.canPlayType && !ctx.tv.video.canPlayType(type)) return true;
    return false;
  }

  function render() {
    listEl.innerHTML = '';
    if (!discs.length) {
      listEl.innerHTML = '<p class="note">No discs yet. Load one from this phone or computer, or drop files in my-discs/ when you run the site yourself.</p>';
      return;
    }
    discs.forEach((d, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ch' + (current === i ? ' on' : '');
      b.style.cssText = 'width:100%;text-align:left;margin:4px 0;padding:8px 10px;background:rgba(40,28,16,.65)';
      b.textContent = (current === i ? '● ' : '') + d.name;
      b.addEventListener('click', e => { e.stopPropagation(); insert(i); });
      listEl.appendChild(b);
    });
  }

  function rememberMeta() {
    idbSet('disc-names', discs.map(d => d.name));
  }

  async function addFiles(fileList, from) {
    for (const file of fileList) {
      if (!file) continue;
      const name = file.name || 'disc';
      if (discs.some(d => d.name === name && d.size === file.size)) continue;
      discs.push({ name, size: file.size, file, from: from || 'picker' });
    }
    try { await idbSet('disc-files', discs.filter(d => d.file).map(d => d.file)); } catch (e) {}
    rememberMeta();
    render();
  }

  async function scanDir(dir) {
    const found = [];
    for await (const [name, handle] of dir.entries()) {
      if (handle.kind !== 'file') continue;
      if (!/\.(mp4|webm|m4v|mov|ogg|ogv|mp3|wav|flac|aac|m4a|mkv|avi)$/i.test(name)) continue;
      const file = await handle.getFile();
      found.push(file);
    }
    found.sort((a, b) => a.name.localeCompare(b.name));
    await addFiles(found, 'folder');
  }

  async function restore() {
    const dir = await idbGet('disc-dir');
    if (dir && dir.queryPermission) {
      try {
        const perm = await dir.queryPermission({ mode: 'read' });
        if (perm === 'granted') await scanDir(dir);
      } catch (e) {}
    }
    const files = await idbGet('disc-files');
    if (Array.isArray(files)) await addFiles(files.filter(f => f && f.name), 'saved');
    try {
      const r = await fetch('my-discs/index.json');
      if (r.ok) {
        const data = await r.json();
        for (const name of data.files || []) {
          discs.push({ name, url: 'my-discs/' + name, from: 'folder' });
        }
        render();
      }
    } catch (e) {}
  }

  function insert(i) {
    const d = discs[i];
    if (!d) return;
    current = i;
    if (url) URL.revokeObjectURL(url);
    url = '';
    if (wontPlay(d.name)) {
      ctx.tv.setInput('dvd');
      ctx.tv.clearVideo();
      ctx.tv.card(d.name, 'This disc will not play in the browser. MKV, AVI, and some others need converting. On your own computer, run tools/convert-videos.sh. The file never leaves this device.');
      ctx.tv.note('This disc will not play here. See the glass for why.');
      ctx.tv.showGlass('picture');
      ctx.tv.glassMsg.textContent = 'Won\'t play: ' + d.name;
      render();
      return;
    }
    const src = d.url || (url = URL.createObjectURL(d.file));
    ctx.tv.setInput('dvd');
    ctx.tv.attachVideo(src, d.name, false, () => {
      ctx.tv.card(d.name, 'The browser could not play this file. MP4 (H.264/AAC) and WebM are the reliable ones. tools/convert-videos.sh can make an MP4 on your computer.');
      ctx.tv.note('This disc will not play.');
    });
    ctx.tv.note(d.name);
    render();
    ctx.emit('disc', { name: d.name });
  }

  function eject() {
    current = null;
    if (url) { URL.revokeObjectURL(url); url = ''; }
    ctx.tv.clearVideo();
    if (ctx.tv.input() === 'dvd') ctx.tv.setInput('tuner');
    render();
  }

  panel.querySelector('#discPick').addEventListener('click', e => { e.stopPropagation(); fileInput.click(); });
  fileInput.addEventListener('change', () => { addFiles(fileInput.files, 'picker'); fileInput.value = ''; });
  panel.querySelector('#discFolder').addEventListener('click', async e => {
    e.stopPropagation();
    if (!window.showDirectoryPicker) { ctx.tv.note('A whole folder works in desktop Chrome or Edge. Everywhere else, use Load disc.'); return; }
    try {
      const dir = await window.showDirectoryPicker({ mode: 'read' });
      await idbSet('disc-dir', dir);
      await scanDir(dir);
      ctx.tv.note('Folder remembered on this device.');
    } catch (err) { if (err && err.name !== 'AbortError') ctx.tv.note('Could not open that folder.'); }
  });
  panel.querySelector('#discEject').addEventListener('click', e => { e.stopPropagation(); eject(); });
  panel.querySelector('#discClose').addEventListener('click', e => { e.stopPropagation(); panel.style.display = 'none'; });
  panel.addEventListener('pointerdown', e => e.stopPropagation());

  ctx.tv.addInput('dvd', {
    label: 'DVD',
    idle: 'Load a disc. It stays on this device.',
    activate() {},
    deactivate() {},
  });

  ctx.register('discplayer', {
    kind: 'disc', label: 'Disc player', node: root,
    isOn: () => ctx.tv.input() === 'dvd',
    state: () => current == null ? 'empty' : discs[current].name,
    verb: () => 'Open',
    toggle() { panel.style.display = panel.style.display === 'block' ? 'none' : 'block'; render(); },
  });

  ctx.discs = { insert, eject, list: () => discs.map(d => d.name) };
  ctx.extendApi({
    discs: () => discs.map(d => d.name),
    insertDisc: (i) => insert(i),
    ejectDisc: eject,
    openDiscDrawer: () => { panel.style.display = 'block'; render(); },
  });
  restore();
}
