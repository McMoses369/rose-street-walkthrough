// Part 1 — The Big TV becomes a cable TV: channels from channels/channels.json, a remote you pick up,
// a channel guide, channel-number overlay and static between channels, plus a fallback chain per channel.
// Inputs (DVD, game consoles) plug in through tvApi.registerInput().
import { el, toast, tap, store, ProjectedScreen, planeCorners } from './common.js';
import { pickFiles } from './local-files.js';
import { pictureRect, fitMedia } from './tv-picture.mjs';

const BUILTIN = [   // always available, even offline or if channels.json fails to load
  { num: 2, name: 'Color Bars', sources: [{ type: 'builtin', pattern: 'bars' }] },
];
// Shows-only TV: game-console inputs (game_ps2, game_ps1, game_snes from js/consoles.js) are not offered on the TV.
// Set to false to bring the console inputs back. The DVD input is unchanged.
const SHOWS_ONLY_TV = true;
const isGameInput = name => SHOWS_ONLY_TV && /^game_/.test(name);
const TYPE_LABEL = { builtin: 'built-in', site: 'retro TV site', archive: 'Internet Archive', file: 'my videos', youtube: 'official YouTube', dvd: 'DVD', game: 'game', link: 'free official link', myvideos: 'my videos' };

export default async function initTV(ctx) {
  const { THREE, things, anims, isMobile, hooks } = ctx;
  const tv = things.tv; if (!tv || !tv.parts) return null;
  const { screen, led, glow } = tv.parts;
  let screenMesh = null; tv.node.traverse(o => { if (o.isMesh && o.material === screen) screenMesh = o; });

  // ---------------------------------------------------------------- picture canvas (drawn onto the 3D glass)
  const CW = 512, CH = 384, cv = el('canvas'); cv.width = CW; cv.height = CH; const cx = cv.getContext('2d', { willReadFrequently: false });
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.wrapS = THREE.RepeatWrapping; tex.repeat.x = -1;
  const tiny = el('canvas'); tiny.width = tiny.height = 4; const tcx = tiny.getContext('2d', { willReadFrequently: true });
  const noise = cx.createImageData(CW / 4, CH / 4), noiseCv = el('canvas'); noiseCv.width = CW / 4; noiseCv.height = CH / 4; const ncx = noiseCv.getContext('2d');

  // ---------------------------------------------------------------- projected DOM screen (sites, YouTube, videos without CORS)
  let front = new THREE.Vector3(-0.7, 0, 0.7);
  if (screenMesh) {
    screenMesh.geometry.computeBoundingBox(); const c = new THREE.Vector3(); screenMesh.geometry.boundingBox.getCenter(c); screenMesh.localToWorld(c);
    const n = new THREE.Vector3(0, 0, 1).transformDirection(screenMesh.matrixWorld); const toRoom = new THREE.Vector3(2.45, c.y, 1.95).sub(c);
    if (n.dot(toRoom) < 0) n.negate(); n.y = 0; front = n.normalize(); screenMesh.userData.front = front;
  }
  const proj = screenMesh ? new ProjectedScreen(ctx, (() => { const f = planeCorners(THREE, screenMesh, 0.0); return () => f(); })(), { w: 800, h: 600, maxDist: 9 }) : null;

  // ---------------------------------------------------------------- state
  let on = false, chList = [], chIdx = 0, lastIdx = 0, vol = store.get('tv:vol', 45), muted = false, digits = '', digitT = 0;
  let pic = null;            // current picture {kind:'canvas'|'video'|'dom', ...}
  let tuning = 0, osdUntil = 0, msg = '', msgUntil = 0, t = 0, staticSnd = null, tone = null;
  let input = 'tv'; const inputs = { tv: { label: 'TV', available: () => true } };
  let srcIdx = 0, tuneToken = 0, failTimer = 0, defaultCh = 2;

  // ---------------------------------------------------------------- channels
  async function loadChannels() {
    let list = [];
    try { const r = await fetch('channels/channels.json', { cache: 'no-cache' }); if (r.ok) { const j = await r.json(); list = j.channels || []; if (j.defaultChannel) defaultCh = j.defaultChannel; } } catch (e) { console.warn('[tv] channels.json not loaded, using built-in channels', e); }
    for (const b of BUILTIN) if (!list.some(c => c.num === b.num)) list.push(b);
    for (const c of store.get('tv:custom', [])) if (!list.some(x => x.num === c.num)) list.push({ ...c, custom: true });
    list.sort((a, b) => a.num - b.num); chList = list;
    const want = store.get('tv:ch', defaultCh); chIdx = Math.max(0, chList.findIndex(c => c.num === want)); lastIdx = chIdx;
  }
  await loadChannels();
  const ch = () => chList[chIdx];

  // ---------------------------------------------------------------- audio helpers
  let fillPicture = store.get('tv:pictureFill', true);
  function updatePicture() { if(proj)fitMedia(proj.el,fillPicture); const b=P.querySelector('[data-a=picture]'); b.textContent=fillPicture?'Picture: Fill':'Picture: Fit'; b.setAttribute('aria-pressed',String(fillPicture)); }
  if(proj)new ResizeObserver(()=>fitMedia(proj.el,fillPicture)).observe(proj.el);
  function enableTVSound() {
    if(!on){msgOn('Turn on the TV first, then enable sound',4);return;}
    if(pic?.info?.siteAudio){siteMode(true);toast('Use the player’s own sound control inside the TV.');return;}
    if(pic?.info?.link){toast('This station opens separately. Enable sound in its own player.');return;}
    ctx.api.setSound(true); ctx.audio(); muted=false; if(vol===0)vol=45; applyVolume();
    const v=pic&&(pic.kind==='video'?pic.video:pic.node?.tagName==='VIDEO'?pic.node:null);
    if(v)v.play().catch(()=>msgOn('Tap the video player to allow audio',5));
    if(pic?.info?.yt){ytCmd('unMute');ytCmd('playVideo');siteMode(true);}
    updateRemote();
  }
  const effVol = () => (muted || !ctx.soundOn) ? 0 : vol / 100;
  function startStatic(sec = 0.55) { if (!ctx.soundOn) return; stopStatic(); staticSnd = ctx.loopNoise(5000, 0.07 * (0.3 + vol / 100), false, 'highpass'); setTimeout(stopStatic, sec * 1000); }
  function stopStatic() { if (staticSnd) { staticSnd.stop(); staticSnd = null; } }
  function setTone(on) { // the 1 kHz tone under the color bars
    if (on && !tone && ctx.soundOn) { const A = ctx.audio(); const o = A.createOscillator(), g = A.createGain(); o.frequency.value = 1000; g.gain.value = 0; o.connect(g).connect(ctx.master); o.start(); tone = { o, g }; }
    if (tone) { tone.g.gain.setTargetAtTime(on ? 0.015 * effVol() : 0, ctx.AC.currentTime, 0.05); if (!on) { const T = tone; tone = null; setTimeout(() => { try { T.o.stop(); } catch (e) {} }, 300); } }
  }

  // ---------------------------------------------------------------- pictures
  function clearPic() {
    clearTimeout(failTimer); setTone(false);
    if (pic) { try { pic.stop && pic.stop(); } catch (e) {} }
    fullscreen(false, true); hideCard(); pic = null; if (proj) { proj.set(null); proj.show(false); proj.el.classList.remove('live'); } siteMode(false);
  }
  function videoEl(src, cors) {
    const v = el('video', { playsinline: true, 'webkit-playsinline': true, preload: 'auto' }); if (cors) v.crossOrigin = 'anonymous';
    v.src = src; v.volume = effVol(); v.muted = effVol() === 0; return v;
  }
  function showVideo(v, info = {}) {   // draw a <video> (or MediaStream) into the 3D glass
    pic = { kind: 'video', video: v, info, stop() { try { v.pause(); } catch (e) {} if (!info.keep) { v.removeAttribute('src'); v.srcObject = null; v.load(); } } };
    applyVolume(); v.play().catch(() => { if (pic && pic.video === v && v.readyState < 2 && !v.error) msgOn('Tap the TV or press ⏯ to start the picture', 4); });
    return pic;
  }
  function showDom(node, info = {}) {  // put an iframe/video exactly on the glass
    if (!proj) return null; proj.set(node); proj.show(true); proj.osd.textContent = '';
    pic = { kind: 'dom', node, info, stop() { if (node.tagName === 'VIDEO') { try { node.pause(); } catch (e) {} } node.remove(); } };
    fitMedia(proj.el,fillPicture); applyVolume(); return pic;
  }
  function showCanvas(draw, info = {}) { pic = { kind: 'canvas', draw, info }; return pic; }

  // ---------------------------------------------------------------- built-in patterns
  const PAT = {
    bars(c, W, H) { const b = ['#c0c0c0', '#c0c000', '#00c0c0', '#00c000', '#c000c0', '#c00000', '#0000c0']; b.forEach((col, i) => { c.fillStyle = col; c.fillRect(i * W / 7, 0, W / 7 + 1, H * .69); });
      ['#0000c0', '#131313', '#c000c0', '#131313', '#00c0c0', '#131313', '#c0c0c0'].forEach((col, i) => { c.fillStyle = col; c.fillRect(i * W / 7, H * .69, W / 7 + 1, H * .08); });
      [['#00214c', 0, .18], ['#fff', .18, .18], ['#32006a', .36, .18], ['#131313', .54, .46]].forEach(([col, x, w]) => { c.fillStyle = col; c.fillRect(x * W, H * .77, w * W + 1, H * .23); });
      c.fillStyle = '#fff'; c.font = `bold ${H * .06}px monospace`; c.fillText('ROSE STREET CABLE', W * .58, H * .9); },
    oldshow(c, W, H, tt) { const k = tt * .4, g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, `hsl(${30 + 20 * Math.sin(k)},55%,${38 + 6 * Math.sin(k * 2)}%)`); g.addColorStop(1, `hsl(${200 + 30 * Math.sin(k * .7)},45%,22%)`);
      c.fillStyle = g; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(20,12,10,.85)'; const x = W / 2 + W * .19 * Math.sin(k * .8); c.beginPath(); c.arc(x, H * .4, H * .11, 0, 7); c.fill(); c.fillRect(x - W * .15, H * .52, W * .3, H * .6);
      c.fillStyle = 'rgba(255,240,210,.85)'; c.font = `italic ${H * .05}px Georgia`; c.fillText('Rose Street Classics', W * .06, H * .93); },
    clock(c, W, H) { const d = new Date(); c.fillStyle = '#0a2a6a'; c.fillRect(0, 0, W, H); c.fillStyle = '#1d4fa8'; c.fillRect(0, H * .12, W, H * .12);
      c.fillStyle = '#ffd34a'; c.font = `bold ${H * .08}px Arial`; c.fillText('ROSE STREET — LOCAL TIME', W * .05, H * .21);
      c.fillStyle = '#fff'; c.font = `bold ${H * .22}px Arial`; c.fillText(d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }), W * .08, H * .55);
      c.font = `${H * .07}px Arial`; c.fillText(d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }), W * .08, H * .7);
      c.fillStyle = '#9cc3ff'; c.font = `${H * .05}px Arial`; c.fillText('This clock is real time on your device.', W * .08, H * .86); },
  };
  function drawStatic(c, W, H) { const d = noise.data; for (let i = 0; i < d.length; i += 4) { const v = Math.random() * 255; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; } ncx.putImageData(noise, 0, 0); c.imageSmoothingEnabled = false; c.drawImage(noiseCv, 0, 0, W, H); c.imageSmoothingEnabled = true; }

  // ---------------------------------------------------------------- sources (with fallback)
  function msgOn(text, sec = 3) { msg = text; msgUntil = t + sec; if (proj) proj.msg.textContent = text; }
  function sourceFailed(why) {
    const c = ch(); const s = c.sources[srcIdx]; console.warn('[tv] source failed', c.num, s && s.type, why);
    srcIdx++; if (srcIdx < c.sources.length) { const nx = c.sources[srcIdx]; msgOn(`${s ? (s.label || TYPE_LABEL[s.type]) : 'Source'} didn't load — trying ${nx.label || TYPE_LABEL[nx.type]}`, 4); playSource(); }
    else { clearPic(); showCanvas((c2, W, H) => { drawStatic(c2, W, H); }); msgOn('No signal on this channel — every source failed', 6); toast(`CH ${c.num}: no source would load. Showing static.`); }
  }
  function failAfter(ms, token, why) { clearTimeout(failTimer); failTimer = setTimeout(() => { if (token === tuneToken) sourceFailed(why); }, ms); }
  const timeoutFetch = (url, opts = {}, ms = 9000) => Promise.race([fetch(url, opts), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

  async function listFolder(s) {   // file sources: a JSON list, or a folder listing when running from your own PC
    const out = [];
    if (s.files) out.push(...s.files);
    if (s.list) { try { const r = await fetch(s.list, { cache: 'no-cache' }); if (r.ok) { const j = await r.json(); (Array.isArray(j) ? j : j.files || []).forEach(f => out.push(f.startsWith('channels/') ? f : 'channels/my-videos/' + f)); } } catch (e) {} }
    if (!out.length && s.folder) { try { const r = await fetch(s.folder, { cache: 'no-cache' }); if (r.ok && /html/.test(r.headers.get('content-type') || '')) { const html = await r.text();
      [...html.matchAll(/href="([^"?#]+\.(mp4|m4v|webm|mov|ogv|mp3|m4a))"/gi)].forEach(m => out.push(new URL(m[1], new URL(s.folder, location.href)).href)); } } catch (e) {} }
    return out;
  }
  async function archiveItem(s) {   // pick an Internet Archive item + a browser-playable file
    if (s.items && s.items.length) {   // curated list of public-domain items (each verified on archive.org): pick one at random, no search needed
      const it = s.items[Math.floor(Math.random() * s.items.length)];
      return { id: it.identifier, url: `https://archive.org/download/${it.identifier}/${encodeURIComponent(it.file)}`, title: it.title, curated: true };
    }
    let id = s.identifier;
    if (!id) { const q = s.query || `collection:(${s.collection}) AND mediatype:movies`;
      const r = await timeoutFetch(`https://archive.org/advancedsearch.php?q=${encodeURIComponent(q)}&fl[]=identifier&rows=80&page=1&output=json`);
      const docs = (await r.json()).response.docs; if (!docs.length) throw new Error('no items'); id = docs[Math.floor(Math.random() * docs.length)].identifier; }
    if (s.file) return { id, url: `https://archive.org/download/${id}/${encodeURIComponent(s.file)}` };
    const m = await (await timeoutFetch(`https://archive.org/metadata/${id}`)).json();
    const vids = (m.files || []).filter(f => /\.(mp4|webm|ogv)$/i.test(f.name) && !/thumb/i.test(f.name));
    vids.sort((a, b) => (/512kb|h\.264/i.test(b.format) ? 1 : 0) - (/512kb|h\.264/i.test(a.format) ? 1 : 0) || (+a.size || 0) - (+b.size || 0));
    return { id, url: vids.length ? `https://archive.org/download/${id}/${encodeURIComponent(vids[0].name)}` : null, title: m.metadata && m.metadata.title };
  }
  const ytOrigin = encodeURIComponent(location.origin);
  function ytIdFrom(str) { const m = String(str).match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/) || String(str).match(/^([\w-]{11})$/); return m && m[1]; }
  let ytFrame = null, ytInfo = null;
  // browsers may block autoplay-with-sound inside an iframe: if it hasn't started after a few seconds, start it muted (volume/mute buttons turn the sound on)
  function ytKick(token) { setTimeout(() => { if (token !== tuneToken || !ytInfo || ytInfo.state === 1) return; ytCmd('mute'); ytCmd('playVideo'); setTimeout(() => { if (token === tuneToken && ytInfo && ytInfo.state !== 1) msgOn('Tap the picture (or ⏯ on the remote) to start the show', 6); else if (token === tuneToken && ytInfo) msgOn('Started muted — press VOL + on the remote for sound', 6); }, 2500); }, 3500); }
  function ytCmd(func, args = []) { try { ytFrame && ytFrame.contentWindow.postMessage(JSON.stringify({ event: 'command', func, args }), '*'); } catch (e) {} }

  async function playSource() {
    const token = ++tuneToken; const c = ch(), s = c.sources[srcIdx]; clearPic(); if (!s) return sourceFailed('none');
    if (s.type === 'builtin') { const p = PAT[s.pattern] || PAT.bars; showCanvas(p, { builtin: true }); if (s.pattern === 'bars') setTone(true); return; }
    if (s.type === 'file') {
      const files = await listFolder(s); if (token !== tuneToken) return; if (!files.length) return sourceFailed('no files');
      let i = store.get('tv:file:' + c.num, 0) % files.length; const v = videoEl(files[i], false);
      v.addEventListener('ended', () => { store.set('tv:file:' + c.num, i + 1); if (token === tuneToken) playSource(); });
      v.addEventListener('error', () => { if (token === tuneToken) sourceFailed('file error (format?)'); }, { once: true });
      failAfter(10000, token, 'file timeout'); v.addEventListener('canplay', () => clearTimeout(failTimer), { once: true });
      showVideo(v, { transport: true, title: decodeURIComponent(files[i].split('/').pop()) }); return;
    }
    if (s.type === 'archive') {
      if (!navigator.onLine) return sourceFailed('offline');
      let item; try { item = await archiveItem(s); } catch (e) { if (token === tuneToken) sourceFailed('archive search failed'); return; } if (token !== tuneToken) return;
      const live = v => v.addEventListener('loadedmetadata', () => { if (v.duration > 120 && !s.fromStart) v.currentTime = Math.random() * v.duration * 0.7; }, { once: true });
      if (item.url) {
        const v = videoEl(item.url, true); live(v);
        v.addEventListener('error', () => { if (token !== tuneToken) return;   // maybe no CORS: play it as a normal video on top of the glass
          const v2 = videoEl(item.url, false); live(v2); v2.autoplay = true; v2.addEventListener('error', () => token === tuneToken && sourceFailed('archive video error'), { once: true });
          clearPic(); showDom(v2, { transport: true, title: item.title }); v2.play().catch(() => {}); if (item.title) msgOn(item.title + ' · public domain (archive.org)', 5); }, { once: true });
        failAfter(15000, token, 'archive timeout'); v.addEventListener('playing', () => clearTimeout(failTimer), { once: true });
        showVideo(v, { transport: true, title: item.title }); if (item.title) msgOn(item.curated ? item.title + ' · public domain (archive.org)' : item.title, 5); return;
      }
      const f = el('iframe', { src: `https://archive.org/embed/${item.id}?autoplay=1`, allow: 'autoplay; fullscreen', referrerpolicy: 'no-referrer-when-downgrade' });
      showDom(f, { title: item.title, siteAudio: true }); return;
    }
    if (s.type === 'youtube') {
      const all = (s.ids || []).map(ytIdFrom).filter(Boolean); if (!all.length || !navigator.onLine) return sourceFailed('no YouTube ids');
      const k = Math.floor(Math.random() * all.length), ids = all.slice(k).concat(all.slice(0, k)), id = ids[0];   // start somewhere different each time
      const list = ids.length > 1 ? '&playlist=' + ids.slice(1).join(',') + '&loop=1' : '&playlist=' + id + '&loop=1';
      const f = el('iframe', { src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&enablejsapi=1&playsinline=1&rel=0&modestbranding=1&origin=${ytOrigin}${list}`, allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen', allowfullscreen: true, referrerpolicy: 'strict-origin-when-cross-origin', title: c.name });
      ytFrame = f; ytInfo = { state: -2, time: 0, id, title: '', author: '', n: ids.length, errors: 0, played: false }; let ready = false, lastVid = '';
      const onMsg = ev => { if (ev.source !== f.contentWindow) return; let d = ev.data; try { d = typeof d === 'string' ? JSON.parse(d) : d; } catch (e) { return; }
        if (d.event === 'onReady' || d.event === 'initialDelivery' || d.event === 'infoDelivery') { if (!ready) { ready = true; clearTimeout(failTimer); applyVolume(); ytKick(token); }
          const i = d.info || {}; if (typeof i.playerState === 'number') { ytInfo.state = i.playerState; if (i.playerState === 1) ytInfo.played = true; } if (typeof i.currentTime === 'number') ytInfo.time = i.currentTime;
          const vd = i.videoData; if (vd && vd.video_id && vd.video_id !== lastVid) { lastVid = vd.video_id; ytInfo.id = vd.video_id; ytInfo.title = vd.title || ''; ytInfo.author = vd.author || '';
            if (vd.title) msgOn(`${vd.author ? vd.author + ' · ' : ''}${vd.title}`.slice(0, 120), 5); } }
        if (d.event === 'onError' && token === tuneToken) { ytInfo.errors++; if (ytInfo.errors <= 3 && ids.length > ytInfo.errors) { ytCmd('nextVideo'); } else sourceFailed('YouTube error ' + d.info); } };
      addEventListener('message', onMsg); f.addEventListener('load', () => { try { f.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1 }), '*'); } catch (e) {} });
      showDom(f, { yt: true, transport: true, official: s.owners }); pic.stop = () => { removeEventListener('message', onMsg); f.remove(); ytFrame = null; ytInfo = null; };
      failAfter(20000, token, 'YouTube timeout'); return;
    }
    if (s.type === 'site') {
      if (s.embed === false) return sourceFailed('site blocks embedding');
      if (!navigator.onLine) return sourceFailed('offline');
      try { await timeoutFetch(s.url, { mode: 'no-cors', cache: 'no-store' }, 8000); } catch (e) { if (token === tuneToken) sourceFailed('site unreachable'); return; }
      if (token !== tuneToken) return;
      const f = el('iframe', { src: s.url, allow: 'autoplay; fullscreen', referrerpolicy: 'no-referrer' });
      showDom(f, { site: s, siteAudio: true });
      msgOn(s.verified ? 'Use “Use site ▸” on the remote to press the site\'s own buttons' : 'If the picture stays blank, this site refuses to be shown in a page — press ⏭ Next source', 7);
      return;
    }
    if (s.type === 'link') { showCard({ title: s.title || c.name, blurb: s.blurb || '', buttons: [{ text: s.button || 'Open ↗', href: s.url }], note: 'Opens in a new tab' }); showCanvas(cardPic(s), { card: true }); return; }
    if (s.type === 'myvideos') {
      if (myFiles.length) { playMine(token); return; }
      showCard({ title: 'My videos', blurb: 'Pick one or more video files from this device. They play right here on the TV and are never uploaded.', buttons: [{ text: '📁 Choose videos…', pick: true }], note: 'MP4 / M4V / WebM / MOV work best' });
      showCanvas(cardPic({ title: 'My videos', button: '📁 Choose videos…', blurb: 'Press “My videos” on the remote' }), { card: true }); return;
    }
    sourceFailed('unknown type ' + s.type);
  }
  // ---- card channels (Pluto TV link, My videos): a picture on the glass + a real button panel (works with mouse and touch)
  const myFiles = [];   // File objects chosen this session (stay on this device)
  let mineIdx = 0, mineUrl = null;
  function cardPic(s) {
    return (c, W, H) => { c.fillStyle = '#0b1230'; c.fillRect(0, 0, W, H); const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1c2f6b'); g.addColorStop(1, '#070b1c'); c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.fillStyle = '#ffd86b'; c.font = `bold ${H * .075}px Georgia, serif`; c.fillText((s.title || '').slice(0, 26), W * .06, H * .3);
      c.fillStyle = '#e8eefc'; c.font = `${H * .042}px system-ui`; const words = (s.blurb || '').split(' '); let line = '', y = H * .43; for (const w of words) { if ((line + w).length > 44) { c.fillText(line, W * .06, y); y += H * .055; line = ''; } line += w + ' '; } c.fillText(line, W * .06, y);
      c.fillStyle = '#c9a23e'; c.fillRect(W * .06, H * .74, W * .5, H * .12); c.fillStyle = '#1a1206'; c.font = `bold ${H * .05}px system-ui`; c.fillText(s.button || 'Open ↗', W * .09, H * .815); };
  }
  function playMine(token) {
    if (!myFiles.length) return sourceFailed('no files chosen'); mineIdx = mineIdx % myFiles.length;
    if (mineUrl) URL.revokeObjectURL(mineUrl); const f = myFiles[mineIdx]; mineUrl = URL.createObjectURL(f); const v = videoEl(mineUrl, false);
    v.addEventListener('ended', () => { mineIdx++; if (token === tuneToken) { const t2 = ++tuneToken; playMine(t2); } });
    v.addEventListener('error', () => { if (token === tuneToken) { msgOn(`${f.name} can't play in this browser (try MP4)`, 5); toast(`${f.name} can't play here. MP4 works best.`); } }, { once: true });
    showVideo(v, { transport: true, title: f.name }); msgOn('My videos: ' + f.name.replace(/\.[^.]+$/, ''), 4);
  }
  async function pickMine() {
    const files = await pickFiles('video/*,.mp4,.m4v,.mov,.webm,.ogv', true); if (!files.length) return;
    myFiles.length = 0; myFiles.push(...files); mineIdx = 0; hideCard(); const i = chList.findIndex(c => c.sources.some(s => s.type === 'myvideos'));
    if (!on) power(true); if (i >= 0 && (i !== chIdx || input !== 'tv')) tune(i, 'pick'); else { const token = ++tuneToken; clearPic(); playMine(token); }
  }
  const CARD = el('div', { id: 'rsTvCard', class: 'rs-panel rs-ui', hidden: true }); document.body.appendChild(CARD); let cardOn = false;
  // card placement lives here (not in ui.css) so the change stays inside js/tv.js
  if (!document.getElementById('rsTvCardCss')) { const st = el('style', { id: 'rsTvCardCss' }); st.textContent = '#rsTvCard{left:50%;bottom:calc(92px + env(safe-area-inset-bottom));transform:translateX(-50%);width:min(380px,90vw);z-index:8}#rsTvCard .rs-note{max-width:none}#rsTvCard .rs-btn{cursor:pointer}.rs-screen.rs-full{left:0!important;top:0!important;width:100vw!important;height:100vh!important;height:100dvh!important;transform:none!important;z-index:9999!important;display:block!important;pointer-events:auto!important}#rsFsX{position:absolute;right:10px;top:10px;z-index:3;background:rgba(0,0,0,.65);color:#fff;border:1px solid rgba(255,255,255,.5);border-radius:10px;padding:10px 14px;font:600 15px system-ui;cursor:pointer;opacity:.9}#rsRemote{max-height:calc(100vh - 20px);max-height:calc(100dvh - 20px - env(safe-area-inset-bottom));overflow-y:auto}#rsRemote .rs-cast{margin-top:6px;font-size:11px;line-height:1.3}'; document.head.appendChild(st); }
  function showCard(o) {
    CARD.innerHTML = `<button class="rs-x" data-x aria-label="Close">✕</button><h3>${o.title}</h3><div class="rs-note">${o.blurb}</div><div class="rs-row" id="rsTvCardBtns"></div><div class="rs-note">${o.note || ''}</div>`;
    const row = CARD.querySelector('#rsTvCardBtns');
    for (const b of o.buttons) { if (b.href) { const a = el('a', { class: 'rs-btn', href: b.href, target: '_blank', rel: 'noopener', id: 'rsTvCardGo' }, b.text); a.style.cssText = 'text-decoration:none;display:inline-block;padding:9px 14px;background:#c9a23e;color:#1a1206;border-radius:9px;font-weight:700'; a.addEventListener('touchstart', e => e.stopPropagation(), { passive: true }); row.append(a); }
      else { const bt = el('button', { id: 'rsTvCardPick' }, b.text); tap(bt, () => pickMine()); row.append(bt); } }
    tap(CARD.querySelector('[data-x]'), hideCard); CARD.hidden = false; if (!cardOn) { cardOn = true; ctx.releaseCursor(); }
  }
  function hideCard() { if (!cardOn && CARD.hidden) return; CARD.hidden = true; if (cardOn) { cardOn = false; if (!siteOn && !remote.cursor && !guideOpen) ctx.recapture(); } }

  // ---------------------------------------------------------------- full screen (fills a phone or a big screen) + "free on Pluto/Tubi" link
  let fsOn = false;
  function fullscreen(v = !fsOn, quiet) {
    if (v === fsOn) return; if (v && !(pic && pic.kind === 'dom' && proj)) { if (!quiet) toast('Tune to a channel that plays a show first, then press Full screen'); return; }
    fsOn = v; if (!proj) return; proj.el.classList.toggle('rs-full', v);
    const old = proj.el.querySelector('#rsFsX'); if (old) old.remove();
    if (v) { const b = el('button', { id: 'rsFsX', type: 'button' }, '✕ Exit full screen'); b.addEventListener('click', () => fullscreen(false)); b.addEventListener('touchstart', e => e.stopPropagation(), { passive: true }); proj.el.append(b);
      ctx.releaseCursor(); try { const r = proj.el.requestFullscreen || proj.el.webkitRequestFullscreen; if (r) { const pr = r.call(proj.el); pr && pr.catch && pr.catch(() => {}); } } catch (e) {} }
    else { try { if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (e) {}
      if (!siteOn && !remote.cursor && !guideOpen && !cardOn) ctx.recapture(); }
  }
  const fsSync = () => { if (fsOn && !document.fullscreenElement && !document.webkitFullscreenElement && proj && proj.el.dataset.realfs) { fullscreen(false, true); } if (fsOn && (document.fullscreenElement || document.webkitFullscreenElement) && proj) proj.el.dataset.realfs = '1'; else if (proj) delete proj.el.dataset.realfs; };
  document.addEventListener('fullscreenchange', fsSync); document.addEventListener('webkitfullscreenchange', fsSync);
  function openAlt() { const a = ch().alt; if (a && a.url) window.open(a.url, '_blank', 'noopener'); else toast('No Pluto TV / Tubi link for this channel'); }

  // ---------------------------------------------------------------- tuning
  function tune(idx, how = 'set') {
    if (!chList.length) return; if (input !== 'tv') setInput('tv', true);
    if (idx !== chIdx) lastIdx = chIdx; chIdx = (idx + chList.length) % chList.length; store.set('tv:ch', ch().num);
    srcIdx = 0; osdUntil = t + 3.5; tuning = 0.45; startStatic(0.45); clearPic(); updateRemote();
    const token = ++tuneToken; setTimeout(() => { if (token === tuneToken && on && input === 'tv') playSource(); }, 450);
    ctx.emit('tv', { on, channel: ch().num, name: ch().name, how });
  }
  function power(v = !on, source = 'user') {
    if (v === on) return; on = v; ctx.click(0.3);
    if (on) { screen.map = tex; screen.emissiveMap = tex; screen.emissive = new THREE.Color(1, 1, 1); screen.emissiveIntensity = 1.3; screen.color.set(0x000000); screen.needsUpdate = true;
      if (led) { led.emissive = new THREE.Color(0.2, 1, 0.3); led.emissiveIntensity = 3; } t = 0; tuning = 1.0; startStatic(1.0); osdUntil = 4;
      const token = ++tuneToken; setTimeout(() => { if (token === tuneToken && on) { if (input === 'tv') playSource(); else inputs[input].activate && inputs[input].activate(api); } }, 1000); }
    else { clearPic(); stopStatic(); if (input !== 'tv') inputs[input].deactivate && inputs[input].deactivate(api);
      screen.map = null; screen.emissiveMap = null; screen.emissiveIntensity = 0; screen.color.set(0x020304); screen.needsUpdate = true; glow.intensity = 0; if (led) led.emissiveIntensity = 0; }
    updateRemote(); ctx.emit('tv', { on, channel: ch().num, source });
  }
  // keep the old click-the-TV behaviour (power) and the Jarvis API, now with channels
  tv.toggle = () => power(!on); tv.isOn = () => on; tv.verb = () => on ? 'Turn off' : 'Turn on'; tv.state = () => on ? (input === 'tv' ? `on · CH ${ch().num} ${ch().name}` : 'on · ' + inputs[input].label) : 'off';

  function setInput(name, quiet) {
    if (!inputs[name] || isGameInput(name)) return; const prev = input; if (prev === name) return;
    if (prev !== 'tv') inputs[prev].deactivate && inputs[prev].deactivate(api); clearPic(); input = name; tuneToken++;
    if (!quiet) { osdUntil = t + 3; tuning = 0.3; startStatic(0.3); }
    if (on) { if (name === 'tv') { srcIdx = 0; playSource(); } else inputs[name].activate && inputs[name].activate(api); }
    updateRemote(); ctx.emit('tv', { on, input: name });
  }
  function cycleInput() { const av = Object.keys(inputs).filter(k => inputs[k].available()); const i = av.indexOf(input); setInput(av[(i + 1) % av.length]); }

  function applyVolume() {
    const v = effVol(); store.set('tv:vol', vol);
    if (pic && pic.kind === 'video') { pic.video.volume = v; pic.video.muted = v === 0; }
    if (pic && pic.kind === 'dom') { if (pic.node.tagName === 'VIDEO') { pic.node.volume = v; pic.node.muted = v === 0; } if (pic.info.yt) { ytCmd('setVolume', [Math.round(v * 100)]); ytCmd(v === 0 ? 'mute' : 'unMute'); } }
    if (tone) tone.g.gain.setTargetAtTime(0.015 * v, ctx.AC.currentTime, 0.05);
    if (pic && pic.info && pic.info.setVolume) pic.info.setVolume(v);
  }
  function volume(d) { vol = Math.max(0, Math.min(100, vol + d)); muted = false; applyVolume(); osdUntil = t + 2; updateRemote(true);
    if (pic && pic.info && pic.info.siteAudio) msgOn('This site plays its own sound — the TV can\'t turn it up or down. Use the site\'s volume (Use site ▸).', 4); }
  function mute() { muted = !muted; applyVolume(); osdUntil = t + 2; updateRemote(true); if (pic && pic.info && pic.info.siteAudio) msgOn('Mute can\'t reach this site\'s sound — use the site\'s own controls.', 4); }
  function digit(d) { digits = (digits + d).slice(-2); clearTimeout(digitT); osdUntil = t + 3; updateRemote(true); digitT = setTimeout(enterDigits, 1600); }
  function enterDigits() { clearTimeout(digitT); if (!digits) return; const n = +digits; digits = ''; const i = chList.findIndex(c => c.num === n); if (i >= 0) tune(i, 'number'); else { msgOn(`No channel ${n}`, 2); updateRemote(); } }
  function transport(cmd, val) {
    if (input !== 'tv' && inputs[input].transport) return inputs[input].transport(cmd, val);
    const v = pic && (pic.kind === 'video' ? pic.video : (pic.node && pic.node.tagName === 'VIDEO' ? pic.node : null));
    if (pic && pic.info && pic.info.yt) { const yt = ytInfo || {}; if (cmd === 'play') ytCmd('playVideo'); else if (cmd === 'pause' || cmd === 'stop') ytCmd('pauseVideo'); else if (cmd === 'toggle') ytCmd(yt.state === 1 ? 'pauseVideo' : 'playVideo');
      else if (cmd === 'next') ytCmd('nextVideo'); else if (cmd === 'prev') ytCmd(yt.time > 4 ? 'seekTo' : 'previousVideo', yt.time > 4 ? [0, true] : []); else if (cmd === 'ff') ytCmd('seekTo', [(yt.time || 0) + 15, true]); else if (cmd === 'rew') ytCmd('seekTo', [Math.max(0, (yt.time || 0) - 15), true]); return; }
    if (!v) { msgOn('Nothing to play or pause on this channel', 2); return; }
    if (cmd === 'toggle') v.paused ? v.play().catch(() => {}) : v.pause(); else if (cmd === 'play') v.play().catch(() => {}); else if (cmd === 'pause') v.pause();
    else if (cmd === 'stop') { v.pause(); v.currentTime = 0; } else if (cmd === 'ff') v.currentTime += 15; else if (cmd === 'rew') v.currentTime = Math.max(0, v.currentTime - 15);
    else if (cmd === 'next') { if (pic.info.transport) playSource(); } else if (cmd === 'prev') v.currentTime = 0; else if (cmd === 'seek' && v.duration) v.currentTime = val * v.duration;
  }
  function nextSource() { if (input !== 'tv') return; tuneToken++; sourceFailed('skipped by remote'); }

  // ---------------------------------------------------------------- render loop
  let acc = 0, glowAcc = 0, lastSoundOn = ctx.soundOn;
  anims.push({ update(dt) {
    if (!on) return true; t += dt; acc += dt; glowAcc += dt; if (tuning > 0) tuning -= dt;
    if (acc < 1 / 30) return true; acc = 0;
    const W = CW, H = CH, c = cx;
    if (tuning > 0) drawStatic(c, W, H);
    else if (input !== 'tv' && inputs[input].draw) inputs[input].draw(c, W, H, t, api);
    else if (pic && pic.kind === 'canvas') pic.draw(c, W, H, t);
    else if (pic && pic.kind === 'video') { const v = pic.video; c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
      if (v.readyState >= 2 && v.videoWidth) { const r = pictureRect(v.videoWidth,v.videoHeight,W,H,fillPicture); try { if(r)c.drawImage(v,r.x,r.y,r.w,r.h); } catch (e) {} }
      else { drawStatic(c, W, H); c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(0, H * .42, W, H * .16); c.fillStyle = '#fff'; c.font = `${H * .06}px monospace`; c.fillText('Tuning in…', W * .36, H * .52); } }
    else if (pic && pic.kind === 'dom') { c.fillStyle = '#05070c'; c.fillRect(0, 0, W, H); c.fillStyle = '#8fb3ff'; c.font = `bold ${H * .07}px monospace`; c.fillText((ch() && ch().name || '').slice(0, 22), W * .06, H * .4);
      c.font = `${H * .05}px monospace`; c.fillStyle = '#ccc'; c.fillText(pic.info.site ? 'Website on the TV' : 'Playing', W * .06, H * .52); c.fillText('Walk closer and face the TV to watch', W * .06, H * .62); }
    else { c.fillStyle = '#000'; c.fillRect(0, 0, W, H); }
    if (input !== 'tv' && inputs[input].osd && tuning <= 0) inputs[input].osd(c, W, H, t);
    // channel number / volume overlay (like old cable boxes)
    if (t < osdUntil) { c.font = `bold ${H * .1}px 'Courier New', monospace`; c.fillStyle = '#5f5'; c.strokeStyle = '#000'; c.lineWidth = 4;
      const txt = digits ? digits + '-' : (input === 'tv' ? String(ch().num).padStart(2, '0') : inputs[input].label.toUpperCase()); c.strokeText(txt, W * .78, H * .15); c.fillText(txt, W * .78, H * .15);
      if (input === 'tv') { c.font = `bold ${H * .05}px 'Courier New', monospace`; c.strokeText(ch().name.slice(0, 24), W * .05, H * .92); c.fillText(ch().name.slice(0, 24), W * .05, H * .92); }
      const vtxt = muted ? 'MUTE' : 'VOL ' + '|'.repeat(Math.round(vol / 5)); c.font = `bold ${H * .045}px monospace`; c.strokeText(vtxt, W * .05, H * .1); c.fillText(vtxt, W * .05, H * .1); }
    if (t < msgUntil && !(pic && pic.kind === 'dom' && proj.el.style.display === 'block')) { c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(0, H * .74, W, H * .12); c.fillStyle = '#fff'; c.font = `${H * .036}px system-ui`;
      c.fillText(msg.slice(0, 70), W * .03, H * .79); if (msg.length > 70) c.fillText(msg.slice(70, 140), W * .03, H * .835); }
    if (proj) { proj.osd.textContent = t < osdUntil ? (digits ? digits + '-' : (input === 'tv' ? String(ch().num).padStart(2, '0') : inputs[input].label)) : ''; if (t >= msgUntil) proj.msg.textContent = ''; }
    c.fillStyle = 'rgba(0,0,0,.16)'; for (let y = 0; y < H; y += 3) c.fillRect(0, y, W, 1);
    tex.needsUpdate = true;
    if (glowAcc > 0.25) { glowAcc = 0; try { tcx.drawImage(cv, 0, 0, 4, 4); const d = tcx.getImageData(0, 0, 4, 4).data; let r = 0, g = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
      const n = d.length / 4; glow.color.setRGB(r / n / 255 + .15, g / n / 255 + .15, b / n / 255 + .2); glow.intensity = 1.2 + 1.4 * (r + g + b) / (n * 765); } catch (e) { glow.intensity = 1.6; } }
    if (remote.held) syncSeek();
    if(lastSoundOn!==ctx.soundOn){lastSoundOn=ctx.soundOn;applyVolume();}
    return true; } });

  // ---------------------------------------------------------------- the remote (3D object on the coffee table + on-screen panel)
  const remoteG = new THREE.Group(); remoteG.name = 'TV_Remote';
  const rBody = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.018, 0.2), new THREE.MeshStandardMaterial({ color: 0x1b1b1d, roughness: .5 }));
  rBody.position.y = 0.009; remoteG.add(rBody);
  const btnM = new THREE.MeshStandardMaterial({ color: 0x777777, roughness: .6 }), redM = new THREE.MeshStandardMaterial({ color: 0xaa2222, roughness: .5 });
  for (let i = 0; i < 12; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.0045, .0045, .004, 8), btnM); b.position.set(-.012 + (i % 3) * .012, .019, -.02 + Math.floor(i / 3) * .014); remoteG.add(b); }
  const pw = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, .004, 10), redM); pw.position.set(.012, .019, -.075); remoteG.add(pw);
  remoteG.position.set(2.78, 0.447, 1.78); remoteG.rotation.y = 0.5; ctx.scene.add(remoteG);
  const remote = { held: false, cursor: false };
  ctx.registerThing('remote', { kind: 'remote', label: 'TV remote', node: remoteG, isOn: () => remote.held, state: () => remote.held ? 'in hand' : 'on the coffee table',
    verb: () => remote.held ? 'Put down' : 'Pick up', toggle(source) { if (source === 'api' || source === 'postMessage') { power(!on, source); return; } holdRemote(!remote.held); } });

  const P = el('div', { id: 'rsRemote', class: 'rs-panel rs-ui', hidden: true });
  P.innerHTML = `<div class="lcd" id="rsRLcd"></div><div class="body">
   <div class="grid"><button class="pw" data-a="power">⏻</button><button data-a="input">INPUT</button><button data-a="guide">GUIDE</button>
   ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-d="${n}">${n}</button>`).join('')}<button data-a="last">LAST</button><button data-d="0">0</button><button data-a="enter">ENTER</button>
   <button data-a="chup">CH ▲</button><button data-a="mute">MUTE</button><button data-a="volup">VOL +</button>
   <button data-a="chdn">CH ▼</button><button data-a="next">⏭ src</button><button data-a="voldn">VOL −</button></div>
   <div class="grid" style="margin-top:6px"><button data-t="rew">⏪</button><button data-t="toggle">⏯</button><button data-t="ff">⏩</button><button data-t="prev">⏮</button><button data-t="stop">⏹</button><button data-t="next">⏭</button></div>
   <input type="range" id="rsSeek" min="0" max="1000" value="0" aria-label="Seek">
   <div class="rs-row"><button data-a="site" style="flex:1">Use site ▸</button><button data-a="tab">↗ tab</button></div>
   <div class="rs-row"><button data-a="full" style="flex:1">⛶ Full screen</button><button data-a="alt" id="rsRAlt">Free on Pluto/Tubi ↗</button></div>
   <div class="rs-row"><button data-a="sound">Enable TV sound</button><button data-a="picture" aria-pressed="true">Picture: Fill</button></div>
   <div class="rs-row"><button data-a="pick" style="flex:1">📁 My videos…</button></div>
   <div class="rs-note rs-cast">📺 Big screen: ⛶ Full screen fills the display. iPhone: the YouTube player has its own AirPlay button to send the show to an Apple TV or smart TV. Pluto TV can be cast from its own app.</div>
   <div class="rs-note" id="rsRHint"></div></div>
   <div class="rs-row"><button data-a="mini" style="flex:1">▾ Hide</button><button data-a="down" style="flex:1">Put down</button></div>`;
  document.body.appendChild(P);
  const lcd = P.querySelector('#rsRLcd'), seek = P.querySelector('#rsSeek'), hint = P.querySelector('#rsRHint');
  hint.textContent = isMobile ? 'Tap buttons while you walk. The TV must be in view to see websites.'
    : 'Keys while holding: [ ] channel · 0–9 number · - = volume · N mute · P power · G guide · Tab use mouse · R put down';
  P.querySelectorAll('button').forEach(b => tap(b, () => { ctx.audio(); ctx.click(0.12); const a = b.dataset.a, d = b.dataset.d, tt = b.dataset.t;
    if (d != null) { if (!on) power(true); digit(d); } else if (tt) transport(tt); else action(a); }));
  seek.addEventListener('input', () => transport('seek', seek.value / 1000)); seek.addEventListener('touchstart', e => e.stopPropagation(), { passive: true });
  function action(a) {
    if (a === 'power') power(!on); else if (a === 'input') { if (!on) power(true); cycleInput(); } else if (a === 'guide') guide(!guideOpen);
    else if (a === 'last') tune(lastIdx, 'last'); else if (a === 'enter') enterDigits(); else if (a === 'chup') { if (!on) power(true); tune(chIdx + 1, 'up'); } else if (a === 'chdn') { if (!on) power(true); tune(chIdx - 1, 'down'); }
    else if (a === 'volup') volume(5); else if (a === 'voldn') volume(-5); else if (a === 'mute') mute(); else if (a === 'next') nextSource();
    else if (a === 'site') siteMode(true); else if (a === 'tab') { const s = pic && pic.info && pic.info.site; const u = s ? s.url : (pic && pic.node && pic.node.src); if (u) window.open(u, '_blank', 'noopener'); else toast('Nothing to open in a tab on this channel'); }
    else if (a === 'sound') enableTVSound(); else if (a === 'picture') {fillPicture=!fillPicture;store.set('tv:pictureFill',fillPicture);updatePicture();} else if (a === 'full') fullscreen(); else if (a === 'alt') openAlt(); else if (a === 'pick') pickMine(); else if (a === 'mini') P.classList.toggle('mini'); else if (a === 'down') holdRemote(false);
  }
  function syncSeek() { const v = pic && (pic.kind === 'video' ? pic.video : (pic.node && pic.node.tagName === 'VIDEO' ? pic.node : null)) || (input !== 'tv' && inputs[input].media && inputs[input].media());
    if (v && v.duration && isFinite(v.duration)) { seek.disabled = false; if (document.activeElement !== seek) seek.value = Math.round(v.currentTime / v.duration * 1000); } else seek.disabled = true; }
  function updateRemote(quick) {
    updatePicture();
    const c = ch(); const s = c && c.sources[srcIdx];
    lcd.innerHTML = !on ? 'TV OFF' : (digits ? `CH ${digits}-` : (input === 'tv' ? `CH ${String(c.num).padStart(2, '0')} ${c.name}` : inputs[input].label)) + `<br>${muted ? 'MUTE' : 'VOL ' + vol}${input === 'tv' && s ? ' · ' + (TYPE_LABEL[s.type] || s.type) : ''}`;
    const altB = P.querySelector('#rsRAlt'); if (altB) { const a = c && c.alt; altB.disabled = !a; altB.textContent = a ? `Free on ${a.service} ↗` : 'No free link'; }
    if (!quick) { const siteBtn = P.querySelector('[data-a=site]'); siteBtn.disabled = !(pic && pic.kind === 'dom'); }
    if (guideOpen) renderGuide();
  }
  function holdRemote(v) {
    remote.held = v; remoteG.visible = !v; P.hidden = !v; if (!v) { guide(false); siteMode(false); remote.cursor = false; }
    ctx.click(0.15); updateRemote(); if (v) toast(isMobile ? 'Remote in hand — tap its buttons' : 'Remote in hand — Tab to use the mouse on it, R to put it down');
  }
  // free the mouse to click the remote (PC); clicking the room grabs it again
  hooks.busy.push(() => remote.cursor || siteOn || guideOpen || cardOn || fsOn);
  hooks.seat.push(() => siteOn);
  ctx.renderer.domElement.addEventListener('mousedown', () => { if (remote.cursor && !siteOn) { remote.cursor = false; guide(false); ctx.recapture(); } });
  function freeCursor() { remote.cursor = true; ctx.releaseCursor(); }

  // ---------------------------------------------------------------- "use the site" mode (click into the site's own channel buttons)
  let siteOn = false; const SB = el('div', { id: 'rsSiteBar', class: 'rs-panel rs-ui', hidden: true });
  SB.append(el('span', {}, 'You\'re using the website on the TV.'), tap(el('button', {}, '◀ Back to remote'), () => siteMode(false)));
  document.body.appendChild(SB);
  function siteMode(v) {
    if (v && !(pic && pic.kind === 'dom' && proj)) { toast('This channel has nothing to click into'); return; }
    if (v === siteOn) return; siteOn = v; SB.hidden = !v; if (proj) proj.el.classList.toggle('live', v);
    if (v) { ctx.releaseCursor(); for (const k in ctx.keys) ctx.keys[k] = false; toast('Click inside the TV picture to use the site. “Back to remote” when you\'re done.', 4000); }
    else if (!remote.cursor && !guideOpen) ctx.recapture();
  }

  // ---------------------------------------------------------------- channel guide
  let guideOpen = false; const G = el('div', { id: 'rsGuide', class: 'rs-panel rs-ui', hidden: true }); document.body.appendChild(G);
  function renderGuide() {
    G.innerHTML = `<button class="rs-x" data-x>✕</button><h3>ROSE STREET CABLE — GUIDE</h3><table>${chList.map((c, i) => `<tr data-i="${i}" class="${i === chIdx && input === 'tv' ? 'cur' : ''}"><td>${String(c.num).padStart(2, '0')}</td><td>${c.name}${c.official ? '<br><small>' + c.official + '</small>' : ''}${c.custom ? ' <button data-del="' + c.num + '">remove</button>' : ''}</td><td class="t">${[...new Set(c.sources.map(s => TYPE_LABEL[s.type] || s.type))].join(' → ')}</td></tr>`).join('')}
      ${Object.entries(inputs).filter(([k, v]) => k !== 'tv').map(([k, v]) => `<tr data-in="${k}" class="${input === k ? 'cur' : ''}"><td>IN</td><td>${v.label}${v.available() ? '' : ' (nothing plugged in)'}</td><td class="t">input</td></tr>`).join('')}</table>
      <p class="rs-note" style="max-width:none">Add a channel on this device only — paste a YouTube link or a website address:</p>
      <div class="rs-row"><input id="rsAddCh" placeholder="https://www.youtube.com/watch?v=… or https://…"><button data-add>Add</button></div>`;
    G.querySelectorAll('tr[data-i]').forEach(r => tap(r, e => { if (e.target.dataset.del) return; if (!on) power(true); tune(+r.dataset.i, 'guide'); guide(false); }));
    G.querySelectorAll('tr[data-in]').forEach(r => tap(r, () => { if (!on) power(true); if (inputs[r.dataset.in].available()) setInput(r.dataset.in); else toast('Plug something into ' + inputs[r.dataset.in].label + ' first'); }));
    G.querySelectorAll('[data-del]').forEach(b => tap(b, () => { const n = +b.dataset.del; store.set('tv:custom', store.get('tv:custom', []).filter(c => c.num !== n)); const cur = ch().num; chList = chList.filter(c => c.num !== n); chIdx = Math.max(0, chList.findIndex(c => c.num === cur)); renderGuide(); }));
    tap(G.querySelector('[data-x]'), () => guide(false));
    const inp = G.querySelector('#rsAddCh'); inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') addCustom(inp.value); }); inp.addEventListener('keyup', e => e.stopPropagation());
    tap(G.querySelector('[data-add]'), () => addCustom(inp.value));
  }
  function addCustom(str) {
    str = (str || '').trim(); if (!str) return; const id = ytIdFrom(str); let src;
    if (id) src = { type: 'youtube', ids: [id] }; else if (/^https?:\/\//.test(str)) src = { type: 'site', url: str, verified: false }; else { toast('That isn\'t a YouTube link or a web address'); return; }
    const num = Math.max(20, ...chList.map(c => c.num)) + 1, c = { num, name: id ? 'My YouTube ' + num : new URL(str).hostname.replace(/^www\./, ''), sources: [src, { type: 'builtin', pattern: 'bars' }] };
    store.set('tv:custom', [...store.get('tv:custom', []), c]); chList.push({ ...c, custom: true }); toast(`Added channel ${num}`); if (!on) power(true); tune(chList.length - 1, 'guide'); renderGuide();
  }
  function guide(v) { guideOpen = v; G.hidden = !v; if (v) { renderGuide(); ctx.releaseCursor(); } else if (!siteOn && !remote.cursor) ctx.recapture(); }

  // ---------------------------------------------------------------- keyboard while holding the remote (PC)
  const typing = () => /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '');
  hooks.keydown.push(e => {
    if (!remote.held || ctx.sitting || typing() || hooks.seat.some(f => f())) return false;
    const c = e.code;
    if (/^Digit\d$/.test(c)) { if (!on) power(true); digit(c.slice(5)); return true; }
    const map = { BracketRight: () => action('chup'), BracketLeft: () => action('chdn'), Equal: () => volume(5), Minus: () => volume(-5), KeyN: mute, KeyP: () => power(!on), KeyG: () => guide(!guideOpen), Enter: enterDigits, KeyR: () => holdRemote(false), Tab: () => (remote.cursor ? (remote.cursor = false, ctx.recapture()) : freeCursor()) };
    if (map[c]) { e.preventDefault(); if (!e.repeat) map[c](); return true; }
    if (c === 'Escape' && (fsOn || guideOpen || siteOn || cardOn)) { fullscreen(false, true); guide(false); siteMode(false); hideCard(); return true; }
    return false;
  });

  // ---------------------------------------------------------------- API for other parts (discs, consoles)
  const api = {
    get on() { return on; }, power, tune, setInput, cycleInput, msg: msgOn, showVideo, showDom, showCanvas, clearPic, drawStatic,
    get input() { return input; }, get yt() { return ytInfo; }, get fullscreen() { return fsOn; }, setFullscreen: fullscreen, get volume() { return effVol(); }, applyVolume,
    registerInput(name, def) { if (isGameInput(name)) return; inputs[name] = { available: () => true, ...def }; updateRemote(); },
    channels: () => chList.map(c => ({ num: c.num, name: c.name, types: c.sources.map(s => s.type) })),
  };
  ctx.tvApi = api;
  Object.assign(ctx.api, { tvChannel(n) { const i = chList.findIndex(c => c.num === +n); if (i < 0) return false; if (!on) power(true); tune(i, 'api'); return true; }, tvChannels: api.channels, tvYT: () => ytInfo, tvFullscreen: v => { fullscreen(v === undefined ? !fsOn : !!v); return fsOn; }, tvPower(v) { power(!!v, 'api'); return on; } });
  updateRemote();
  return api;
}
