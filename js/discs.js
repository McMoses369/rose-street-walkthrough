// Part 1b — A DVD/VCR combo on the stand beside the Big TV, with a case of "discs".
// A disc is one of YOUR OWN video or audio files, read from your device only (never uploaded or committed).
// Click a disc: it goes into the player, the TV switches to the DVD input and plays. Eject goes back to the channels.
import { el, toast, tap } from './common.js';
import { getStand } from './media-stand.js';
import { pickFiles, canPickFolder, pickFolder, rememberedFolder, filesInFolder, localFolder, prettyName, playability, idbGet, idbSet, idbDel } from './local-files.js';

const MEDIA_RE = /\.(mp4|m4v|mov|webm|ogv|mkv|avi|wmv|mpg|mpeg|mp3|m4a|aac|wav|ogg|flac)$/i, IMG_RE = /\.(jpe?g|png|webp|gif)$/i;
const KEEP_MAX = 400 * 1024 * 1024;   // files picked one by one are kept on this device (IndexedDB) up to this size

export default async function initDiscs(ctx) {
  const { THREE, isMobile } = ctx, tvApi = ctx.tvApi; if (!tvApi) return null;
  const stand = getStand(ctx);

  // ---------------------------------------------------------------- 3D: player + disc case
  const black = new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: .35, metalness: .2 }), silver = new THREE.MeshStandardMaterial({ color: 0xb8bcc2, roughness: .3, metalness: .8 });
  const player = new THREE.Group(); player.name = 'DiscPlayer';
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.085, 0.27), black); body.position.y = 0.0425; body.castShadow = true; player.add(body);
  const face = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.075, 0.004), new THREE.MeshStandardMaterial({ color: 0x2a2a2e, roughness: .3, metalness: .4 })); face.position.set(0, 0.0425, 0.137); player.add(face);
  const vcrSlot = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.018, 0.004), new THREE.MeshStandardMaterial({ color: 0x050505 })); vcrSlot.position.set(-0.1, 0.055, 0.14); player.add(vcrSlot);
  const tray = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.008, 0.13), silver); tray.position.set(0.1, 0.06, 0.07); player.add(tray);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.0015, 32), new THREE.MeshStandardMaterial({ color: 0xdfe6ee, roughness: .15, metalness: 1 })); disc.position.set(0, 0.006, 0); disc.visible = false; tray.add(disc);
  const lcdCv = el('canvas'); lcdCv.width = 256; lcdCv.height = 32; const lcx = lcdCv.getContext('2d'); const lcdTex = new THREE.CanvasTexture(lcdCv); lcdTex.colorSpace = THREE.SRGBColorSpace;
  const lcd = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.015), new THREE.MeshBasicMaterial({ map: lcdTex, toneMapped: false })); lcd.position.set(0.1, 0.03, 0.1395); player.add(lcd);
  player.position.copy(stand.toWorld(0, stand.shelves.top, 0.02)); ctx.scene.add(player);
  const caseG = new THREE.Group(); caseG.name = 'DiscCase';
  const coverCols = [0x2b3f7a, 0x7a2b2b, 0x2b6a3a, 0x6a5a2b, 0x4a2b6a, 0x1f1f1f];
  coverCols.forEach((c, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.19, 0.135), new THREE.MeshStandardMaterial({ color: c, roughness: .5 })); m.position.set(-0.04 + i * 0.016, 0.095, 0); m.castShadow = true; caseG.add(m); });
  caseG.position.copy(stand.toWorld(-0.14, stand.shelves.top + 0.085, 0.0)); caseG.rotation.y = 0.0; ctx.scene.add(caseG);
  // AV cable from the player into the TV's AV1 jack (the disc player is always plugged in)
  { const a = player.localToWorld(new THREE.Vector3(0.18, 0.04, -0.13)), b = stand.jackWorld(0);
    const curve = new THREE.CatmullRomCurve3([a, a.clone().add(new THREE.Vector3(0, -0.06, -0.06)), new THREE.Vector3((a.x + b.x) / 2, 0.25, (a.z + b.z) / 2 - 0.05), b.clone().add(new THREE.Vector3(-0.04, 0, -0.04)), b]);
    const cab = new THREE.Mesh(new THREE.TubeGeometry(curve, 30, 0.004, 6), new THREE.MeshStandardMaterial({ color: 0xf2d44a, roughness: .5 })); ctx.scene.add(cab); }

  // ---------------------------------------------------------------- discs (remembered on this device only)
  let discs = (await idbGet('discs:list')) || [];   // {id, name, label, size, from:'kept'|'session'|'folder'|'local', url?, cover?}
  const session = new Map();                        // id -> File/blob URL picked this visit
  let current = null, video = null, audioViz = null, osdUntil = 0, ejectT = 0;
  const save = () => idbSet('discs:list', discs.map(d => ({ ...d, url: d.from === 'local' ? d.url : undefined })));
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  function setLcd(txt) { lcx.fillStyle = '#031208'; lcx.fillRect(0, 0, 256, 32); lcx.fillStyle = '#39ff7a'; lcx.font = 'bold 22px monospace'; lcx.fillText(txt.slice(0, 18), 6, 24); lcdTex.needsUpdate = true; }
  setLcd('NO DISC');

  async function addFiles(files) {
    const imgs = files.filter(f => IMG_RE.test(f.name)), media = files.filter(f => MEDIA_RE.test(f.name) || /^(video|audio)\//.test(f.type));
    let added = 0;
    for (const f of media) {
      const base = f.name.replace(/\.[^.]+$/, '').toLowerCase(), img = imgs.find(i => i.name.replace(/\.[^.]+$/, '').toLowerCase() === base) || (media.length === 1 ? imgs[0] : null);
      const d = { id: newId(), name: f.name, label: prettyName(f.name), size: f.size, type: f.type, from: 'session' };
      if (img) d.cover = await smallCover(img);
      session.set(d.id, f);
      if (f.size <= KEEP_MAX && await idbSet('disc:' + d.id, f)) d.from = 'kept';
      discs.push(d); added++;
    }
    await save(); renderCase(); if (added) toast(`${added} disc${added > 1 ? 's' : ''} added to the case — they stay on this device`);
    else if (files.length) toast('Those files aren\'t videos or audio');
  }
  function smallCover(file) { return new Promise(res => { const img = new Image(), u = URL.createObjectURL(file); img.onload = () => { const c = el('canvas'); c.width = 96; c.height = 136; c.getContext('2d').drawImage(img, 0, 0, 96, 136); URL.revokeObjectURL(u); res(c.toDataURL('image/jpeg', .7)); }; img.onerror = () => res(null); img.src = u; }); }
  async function folderDiscs(ask) {
    const h = await rememberedFolder('movies', ask); if (!h) return { list: [] }; if (h.needsPermission) return { list: [], needs: h.name };
    const files = await filesInFolder(h, MEDIA_RE), imgs = await filesInFolder(h, IMG_RE);
    return { name: h.name, list: files.map(f => ({ id: 'dir:' + f.name, name: f.name, label: prettyName(f.name.split('/').pop()), from: 'folder', handle: f.handle, coverHandle: imgs.find(i => i.name.replace(/\.[^.]+$/, '') === f.name.replace(/\.[^.]+$/, ''))?.handle })) };
  }
  let folderState = { list: [] }, localList = [];
  async function refreshSources(ask = false) {
    if (canPickFolder()) try { folderState = await folderDiscs(ask); } catch (e) { folderState = { list: [] }; }
    try { localList = (await localFolder('my-discs/', MEDIA_RE)).map(f => ({ id: 'local:' + f.name, name: f.name, label: f.label || prettyName(f.name), from: 'local', url: f.url, cover: f.cover ? 'my-discs/' + f.cover : null })); } catch (e) { localList = []; }
    renderCase();
  }
  async function urlFor(d) {
    if (d.from === 'local') return d.url;
    if (d.from === 'folder') { if (!d.handle) { await refreshSources(true); d = folderState.list.find(x => x.id === d.id) || d; } const f = await d.handle.getFile(); return { url: URL.createObjectURL(f), file: f }; }
    let f = session.get(d.id); if (!f && d.from === 'kept') f = await idbGet('disc:' + d.id);
    if (!f) return null; return { url: URL.createObjectURL(f), file: f };
  }

  // ---------------------------------------------------------------- playing
  async function insert(d) {
    ctx.audio(); const src = await urlFor(d);
    if (!src) { toast('That disc needs to be loaded again from your device (it was too big to keep). Use “Load disc”.', 4500); return; }
    const url = typeof src === 'string' ? src : src.url, name = d.name, ok = playability(name, src.file && src.file.type);
    if (!ok.ok) { toast(ok.why || 'This file type may not play in this browser — trying anyway', 4500); }
    eject(true); current = d; disc.visible = true; ctx.click(0.2);
    // tray out, disc on, tray in
    ctx.tween(0.5, e => { tray.position.z = 0.07 + 0.12 * e; }, () => ctx.tween(0.5, e => { tray.position.z = 0.19 - 0.12 * e; }));
    setLcd('LOADING');
    const audioOnly = /\.(mp3|m4a|aac|wav|ogg|flac)$/i.test(name) || (src.file && /^audio\//.test(src.file.type));
    video = el('video', { playsinline: true, 'webkit-playsinline': true, preload: 'auto' }); video.src = url; video.dataset.blob = typeof src === 'string' ? '' : url;
    video.addEventListener('error', () => { if (current !== d) return; const why = playability(name).why || 'This file won\'t play in this browser. Browsers play MP4 (H.264/AAC), WebM and common audio files. Convert it with tools/convert-to-mp4.';
      tvApi.msg(why, 8); toast(why, 6000); setLcd('NO PLAY'); });
    video.addEventListener('playing', () => current === d && setLcd('PLAY'));
    video.addEventListener('pause', () => current === d && setLcd(video.ended ? 'END' : 'PAUSE'));
    audioViz = audioOnly ? { t: 0 } : null; osdUntil = performance.now() + 4000;
    setTimeout(() => { if (current !== d) return; if (!tvApi.on) tvApi.power(true); if (tvApi.input === 'dvd') { inputs.dvd.deactivate(); inputs.dvd.activate(tvApi); } else tvApi.setInput('dvd'); }, 900);
    renderCase(); ctx.emit('disc', { inserted: d.label });
  }
  function eject(quiet) {
    if (!current) return; const d = current; current = null;
    if (video) { try { video.pause(); } catch (e) {} if (video.dataset.blob) URL.revokeObjectURL(video.dataset.blob); video.removeAttribute('src'); video.load(); video = null; }
    clearTimeout(ejectT); disc.visible = true; ctx.tween(0.5, e => { tray.position.z = 0.07 + 0.12 * e; }, () => { disc.visible = false; ejectT = setTimeout(() => ctx.tween(0.5, e => { tray.position.z = 0.19 - 0.12 * e; }), 500); });
    setLcd('NO DISC'); if (!quiet) { ctx.click(0.2); if (tvApi.input === 'dvd') tvApi.setInput('tv'); toast('Ejected ' + d.label); }
    renderCase(); ctx.emit('disc', { ejected: d.label });
  }
  const fmt = s => !isFinite(s) ? '--:--' : `${Math.floor(s / 3600) ? Math.floor(s / 3600) + ':' : ''}${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const inputs = {};
  inputs.dvd = {
    label: 'DVD', available: () => !!current,
    activate(api) { if (!video) { api.showCanvas((c, W, H) => { c.fillStyle = '#0a1a5a'; c.fillRect(0, 0, W, H); c.fillStyle = '#fff'; c.font = `bold ${H * .08}px Arial`; c.fillText('NO DISC', W * .36, H * .5); }); return; }
      if (audioViz) api.showCanvas((c, W, H, t) => { c.fillStyle = '#0a0f2a'; c.fillRect(0, 0, W, H); const n = 24; for (let i = 0; i < n; i++) { const h = video.paused ? 4 : (0.2 + 0.8 * Math.abs(Math.sin(t * 3 + i * 1.7) * Math.sin(t * 1.3 + i))) * H * .45; c.fillStyle = `hsl(${200 + i * 5},70%,60%)`; c.fillRect(W * .08 + i * W * .036, H * .7 - h, W * .028, h); }
        c.fillStyle = '#fff'; c.font = `bold ${H * .06}px Arial`; c.fillText((current ? current.label : '').slice(0, 26), W * .08, H * .85); });
      else api.showVideo(video, { keep: true, transport: true });
      if (audioViz) { video.volume = api.volume; video.muted = api.volume === 0; video.play().catch(() => api.msg('Press ⏯ on the remote to play', 4)); }
      setLcd('PLAY'); },
    deactivate() { if (video) try { video.pause(); } catch (e) {} },
    media: () => video,
    transport(cmd, val) { if (!video) { tvApi.msg('No disc in the player', 2); return; } osdUntil = performance.now() + 3500; const v = video;
      if (cmd === 'toggle') v.paused ? v.play().catch(() => {}) : v.pause(); else if (cmd === 'play') v.play().catch(() => {}); else if (cmd === 'pause') v.pause();
      else if (cmd === 'stop') { v.pause(); v.currentTime = 0; setLcd('STOP'); } else if (cmd === 'ff') v.currentTime = Math.min(v.duration || 1e9, v.currentTime + 30); else if (cmd === 'rew') v.currentTime = Math.max(0, v.currentTime - 30);
      else if (cmd === 'next') v.currentTime = Math.min(v.duration || 1e9, v.currentTime + 300); else if (cmd === 'prev') v.currentTime = v.currentTime > 10 ? 0 : Math.max(0, v.currentTime - 300); else if (cmd === 'seek' && v.duration) v.currentTime = val * v.duration; },
    osd(c, W, H) { if (!video || performance.now() > osdUntil && !video.paused) return; const p = video.duration ? video.currentTime / video.duration : 0;
      c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(W * .05, H * .82, W * .9, H * .1); c.fillStyle = '#555'; c.fillRect(W * .2, H * .86, W * .55, H * .02); c.fillStyle = '#5f5'; c.fillRect(W * .2, H * .86, W * .55 * p, H * .02);
      c.fillStyle = '#fff'; c.font = `bold ${H * .045}px monospace`; c.fillText(video.paused ? '❚❚' : '▶', W * .08, H * .895); c.fillText(fmt(video.currentTime), W * .77, H * .885); },
  };
  tvApi.registerInput('dvd', inputs.dvd);

  // ---------------------------------------------------------------- the disc case panel
  const P = el('div', { class: 'rs-panel rs-ui', hidden: true, style: 'left:50%;top:50%;transform:translate(-50%,-50%);width:min(560px,94vw);max-height:84vh;overflow:auto' }); document.body.appendChild(P);
  let open = false;
  function renderCase() {
    if (!open) return;
    const all = [...discs.map(d => ({ ...d })), ...folderState.list, ...localList];
    const card = d => `<div data-id="${d.id}" style="display:inline-flex;flex-direction:column;width:104px;margin:4px;cursor:pointer;vertical-align:top">
      <div style="height:140px;border-radius:4px;border:1px solid #6b5a44;background:${d.cover ? `url('${d.cover}') center/cover` : 'linear-gradient(135deg,#2b3f7a,#111)'};display:flex;align-items:flex-end;${current && current.id === d.id ? 'outline:3px solid #ffd38a' : ''}">
      ${d.cover ? '' : `<span style="font:600 12px Georgia;padding:6px;color:#fff">${esc(d.label)}</span>`}</div>
      <span style="font-size:11px;margin-top:3px;word-break:break-word">${esc(d.label)} <i style="opacity:.6">${d.from === 'session' ? '(this visit)' : d.from === 'folder' ? '(folder)' : d.from === 'local' ? '(my-discs)' : ''}</i></span>
      ${d.from === 'kept' || d.from === 'session' ? `<button data-rm="${d.id}" style="min-height:24px;padding:2px 6px;font-size:11px">remove</button>` : ''}</div>`;
    P.innerHTML = `<button class="rs-x" data-x>✕</button><h3>My discs</h3>
      <p class="rs-note" style="max-width:none">Your own videos and music from this device. They play only here in your browser — never uploaded, never sent anywhere.</p>
      <div class="rs-row"><button data-load>📀 Load disc…</button>${canPickFolder() ? `<button data-folder>📁 ${folderState.name ? 'Change movie folder (' + esc(folderState.name) + ')' : 'Pick my movie folder'}</button>` : ''}
      ${folderState.needs ? `<button data-allow>Allow “${esc(folderState.needs)}” again</button>` : ''}<button data-eject ${current ? '' : 'disabled'}>⏏ Eject</button></div>
      <div>${all.length ? all.map(card).join('') : '<p class="rs-note">No discs yet. Press “Load disc” and choose movies or music (MP4, WebM, MP3, M4A…). Add a picture with the same name to give a disc a cover.</p>'}</div>
      <p class="rs-note" style="max-width:none">MKV, AVI and some other files often won't play in a browser. Convert them on your PC with <b>tools/convert-to-mp4</b>. Running the site from your own PC? Files in its <b>my-discs/</b> folder show up here too.</p>`;
    const q = s => P.querySelector(s);
    tap(q('[data-x]'), () => caseOpen(false));
    tap(q('[data-load]'), async () => addFiles(await pickFiles('video/*,audio/*,image/*,.mkv,.avi,.m4v,.mov', true)));
    q('[data-folder]') && tap(q('[data-folder]'), async () => { try { await pickFolder('movies'); await refreshSources(); toast('Movie folder remembered on this device'); } catch (e) {} });
    q('[data-allow]') && tap(q('[data-allow]'), () => refreshSources(true));
    tap(q('[data-eject]'), () => eject());
    P.querySelectorAll('[data-rm]').forEach(b => tap(b, async () => { const id = b.dataset.rm; discs = discs.filter(d => d.id !== id); session.delete(id); await idbDel('disc:' + id); await save(); renderCase(); }));
    P.querySelectorAll('[data-id]').forEach(c => tap(c, e => { if (e.target.dataset.rm) return; const d = all.find(x => x.id === c.dataset.id); if (d) { caseOpen(false); insert(d); } }));
  }
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  ctx.hooks.busy.push(() => open);
  function caseOpen(v) { open = v; P.hidden = !v; if (v) { ctx.releaseCursor(); renderCase(); refreshSources(); } else ctx.recapture(); }
  ctx.hooks.keydown.push(e => { if (open && e.code === 'Escape') { caseOpen(false); return true; } return false; });

  ctx.registerThing('discplayer', { kind: 'player', label: 'DVD / VCR player', node: player, isOn: () => !!current, state: () => current ? 'playing ' + current.label : 'empty',
    verb: () => current ? 'Discs / eject' : 'Load a disc', toggle(source) { if (source === 'api' || source === 'postMessage') { if (current) eject(); return; } caseOpen(true); } });
  ctx.registerThing('disccase', { kind: 'discs', label: 'My discs', node: caseG, isOn: () => false, state: () => `${discs.length} discs`, verb: () => 'Choose a disc', toggle() { caseOpen(true); } });
  ctx.shadowRefresh();
  return { insert, eject, get current() { return current; } };
}
