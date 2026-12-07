// Part 2 — Game consoles you plug in yourself (EmuVR style).
// The consoles sit on the low stand beside the Big TV. Nothing shows until YOU pick up a console's cable and plug it
// into the TV's input; then the TV switches to that console. Unplug and the TV goes back to the channels.
// The emulator (PCSX2 for PS2, etc.) runs on your own PC. Its picture reaches the TV either by
//   (1) "Show my emulator window" — the browser's own window sharing, no install, or
//   (2) the optional local bridge (tools/bridge/bridge.py) that also sends your keys back as a virtual controller.
// Both are off until you click them, and the bridge only listens on 127.0.0.1 (never the internet).
import { el, toast, tap, store } from './common.js';
import { getStand } from './media-stand.js';

// add more consoles here: shelf 'middle' or 'bottom', x across the stand (-0.25..0.25)
const CONSOLES = [
  { id: 'ps2', name: 'PlayStation 2', emu: 'PCSX2', shelf: 'middle', x: 0, w: 0.30, h: 0.078, d: 0.18, color: 0x101114, accent: 0x2a52c9, jack: 1 },
  { id: 'ps1', name: 'PlayStation', emu: 'DuckStation', shelf: 'bottom', x: 0.115, w: 0.24, h: 0.06, d: 0.19, color: 0xb9b8b3, accent: 0x6b6b6b, jack: 2 },
  { id: 'snes', name: 'Super Nintendo', emu: 'bsnes / Snes9x', shelf: 'bottom', x: -0.13, w: 0.2, h: 0.07, d: 0.2, color: 0xc4c2bd, accent: 0x5b3e8a, jack: 3 },
];

export default async function initConsoles(ctx) {
  const { THREE, isMobile, tvApi, hooks } = ctx; if (!tvApi) return null;
  const stand = getStand(ctx);
  let plugged = null, busyPanel = false;
  const items = {};

  for (const c of CONSOLES) {
    const g = new THREE.Group(); g.name = 'Console_' + c.id;
    const body = new THREE.Mesh(new THREE.BoxGeometry(c.w, c.h, c.d), new THREE.MeshStandardMaterial({ color: c.color, roughness: .45, metalness: .15 })); body.position.y = c.h / 2; body.castShadow = true; g.add(body);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(c.w * 0.9, c.h * 0.12, 0.003), new THREE.MeshStandardMaterial({ color: c.accent, roughness: .4, emissive: c.accent, emissiveIntensity: .15 })); strip.position.set(0, c.h * 0.6, c.d / 2 + 0.002); g.add(strip);
    const ledM = new THREE.MeshStandardMaterial({ color: 0x331111, emissive: 0x000000 }); const led = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.006, 0.003), ledM); led.position.set(c.w / 2 - 0.02, c.h * 0.3, c.d / 2 + 0.002); g.add(led);
    if (c.id === 'snes') for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.008, 0.02), new THREE.MeshStandardMaterial({ color: 0x8c7ab8 })); b.position.set(s * 0.05, c.h + 0.004, 0.04); g.add(b); }
    const y = stand.shelves[c.shelf]; g.position.copy(stand.toWorld(c.x, y, 0.0)); ctx.scene.add(g);
    // cable: from the back of the console; loose plug lying on the floor in front of the stand until plugged in
    const plug = new THREE.Group(); const pm = new THREE.MeshStandardMaterial({ color: 0xf2d44a, roughness: .4, metalness: .3 });
    const ph = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.045, 10), pm); ph.rotation.x = Math.PI / 2; plug.add(ph);
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.02, 8), new THREE.MeshStandardMaterial({ color: 0xcccccc, metalness: .9, roughness: .2 })); tip.rotation.x = Math.PI / 2; tip.position.z = -0.03; plug.add(tip);
    plug.name = 'Cable_' + c.id; ctx.scene.add(plug);
    const cableMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: .7 }); let cable = null;
    const loosePos = stand.toWorld(c.x * 0.8, 0.012, 0.3 + 0.05 * CONSOLES.indexOf(c)), backPos = stand.toWorld(c.x, y + c.h * 0.5, -0.1);
    const it = items[c.id] = { c, g, plug, ledM, t: 0, state: 0 };
    function drawCable(k) {   // k: 0 loose on the floor, 1 plugged into the TV
      const jack = stand.jackWorld(c.jack), out = jack.clone().add(new THREE.Vector3(-0.05, 0, -0.05));
      const end = loosePos.clone().lerp(out, k); end.y = THREE.MathUtils.lerp(0.012, jack.y, k) + Math.sin(k * Math.PI) * 0.25;
      plug.position.copy(end); plug.lookAt(k > 0.5 ? jack : end.clone().add(new THREE.Vector3(0.3, 0, 1)));
      if (k >= 1) plug.position.copy(jack.clone().lerp(out, 0.45));
      const mid1 = backPos.clone().add(new THREE.Vector3(0, -0.05, -0.12)), mid2 = new THREE.Vector3((backPos.x + end.x) / 2, Math.max(0.03, Math.min(backPos.y, end.y) - 0.05), (backPos.z + end.z) / 2 + 0.1 * (1 - k));
      const curve = new THREE.CatmullRomCurve3([backPos, mid1, mid2, plug.position.clone()]);
      if (cable) { cable.geometry.dispose(); ctx.scene.remove(cable); } cable = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.004, 6), cableMat); ctx.scene.add(cable); it.cable = cable;
    }
    it.draw = drawCable; drawCable(0);
    ctx.registerThing('console_' + c.id, { kind: 'console', label: c.name, node: g, isOn: () => plugged === c.id, state: () => plugged === c.id ? 'plugged into the TV' : 'unplugged',
      verb: () => plugged === c.id ? 'Unplug the cable' : 'Plug the cable into the TV', toggle() { togglePlug(c.id); } });
    ctx.registerThing('cable_' + c.id, { kind: 'cable', label: c.name + ' cable', node: plug, isOn: () => plugged === c.id, state: () => plugged === c.id ? 'plugged in' : 'loose',
      verb: () => plugged === c.id ? 'Unplug' : 'Plug into the TV', toggle() { togglePlug(c.id); } });
    tvApi.registerInput('game_' + c.id, { label: 'GAME ' + c.id.toUpperCase(), available: () => plugged === c.id,
      activate: () => startGame(c), deactivate: () => stopGame(), draw: (cx, W, H, t) => drawGame(c, cx, W, H, t), media: () => null });
  }
  ctx.shadowRefresh();

  function togglePlug(id) {
    ctx.audio();
    if (plugged === id) { unplug(id); return; }
    if (plugged) unplug(plugged, true);
    const it = items[id]; plugged = id; ctx.click(0.25);
    ctx.tween(0.9, e => it.draw(e), () => { it.draw(1); ctx.click(0.35); it.ledM.emissive.set(0x22ff44); it.ledM.emissiveIntensity = 2;
      if (!tvApi.on) tvApi.power(true); setTimeout(() => tvApi.setInput('game_' + id), tvApi.on ? 0 : 1100); toast(`${it.c.name} plugged into the TV`); });
    ctx.emit('console', { plugged: id });
  }
  function unplug(id, quiet) {
    const it = items[id]; if (plugged === id) plugged = null; it.ledM.emissive.set(0x000000);
    ctx.tween(0.7, e => it.draw(1 - e), () => it.draw(0)); if (!quiet) ctx.click(0.2);
    if (tvApi.input === 'game_' + id) tvApi.setInput('tv'); panel(false); ctx.emit('console', { unplugged: id });
  }

  // ---------------------------------------------------------------- the picture: shared window or bridge stream
  let stream = null, svideo = null, ws = null, frame = null, playing = false, wsState = 'off';
  const decode = typeof createImageBitmap === 'function';
  function drawGame(c, cx, W, H, t) {
    if (svideo && svideo.readyState >= 2) { cx.fillStyle = '#000'; cx.fillRect(0, 0, W, H); const a = svideo.videoWidth / svideo.videoHeight, h = Math.min(H, W / a), w = h * a; cx.drawImage(svideo, (W - w) / 2, (H - h) / 2, w, h); return; }
    if (frame) { cx.fillStyle = '#000'; cx.fillRect(0, 0, W, H); const a = frame.width / frame.height, h = Math.min(H, W / a), w = h * a; cx.drawImage(frame, (W - w) / 2, (H - h) / 2, w, h); return; }
    cx.fillStyle = '#05060a'; cx.fillRect(0, 0, W, H); cx.fillStyle = '#7da0ff'; cx.font = `bold ${H * .07}px Arial`; cx.fillText(c.name.toUpperCase(), W * .07, H * .2);
    cx.fillStyle = '#ddd'; cx.font = `${H * .045}px Arial`;
    const lines = isMobile ? ['Consoles work on a PC only.', `The emulator (${c.emu}) runs on your Windows PC`, 'and its picture is sent to this TV.', 'Open Rose Street on your PC to play.']
      : [`Start ${c.emu} on this PC, then on the panel:`, '• "Show my emulator window" (no install), or', '• "Connect bridge" (also sends your keys).', wsState === 'connecting' ? 'Connecting to the bridge…' : wsState === 'error' ? 'Bridge not found on this PC (is bridge.py running?)' : ''];
    lines.forEach((l, i) => cx.fillText(l, W * .07, H * (.36 + i * .1)));
    if (Math.floor(t * 2) % 2) { cx.fillStyle = '#5f5'; cx.fillText('● NO VIDEO SIGNAL', W * .07, H * .85); }
  }
  function startGame(c) { if (isMobile) { toast('Consoles work on a PC only — the emulator runs on your PC', 4000); return; } panel(true, c); }
  function stopGame() { endShare(); disconnect(); setPlaying(false); }
  async function shareWindow() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) { toast('This browser can\'t share a window. Use Chrome or Edge on your PC, or the bridge.'); return; }
    try { stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30, displaySurface: 'window' }, audio: true, selfBrowserSurface: 'exclude', preferCurrentTab: false });
      svideo = el('video', { playsinline: true, muted: true }); svideo.muted = true; svideo.srcObject = stream; await svideo.play().catch(() => {});
      stream.getVideoTracks()[0].addEventListener('ended', () => { endShare(); toast('Window sharing stopped'); }); toast('Showing your emulator window on the TV. Click the emulator window to play with your controller.', 5000);
      renderPanel(); } catch (e) { toast('Window sharing was cancelled'); }
  }
  function endShare() { if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; if (svideo) svideo.srcObject = null; svideo = null; renderPanel(); }

  // bridge: ws://127.0.0.1:<port>, JPEG frames in, key events out. Off until you press Connect.
  function connect() {
    const port = store.get('bridge:port', 8765), code = store.get('bridge:code', '');
    disconnect(); wsState = 'connecting'; renderPanel();
    try { ws = new WebSocket(`ws://127.0.0.1:${port}/?code=${encodeURIComponent(code)}`); } catch (e) { wsState = 'error'; renderPanel(); return; }
    ws.binaryType = 'arraybuffer';
    ws.onopen = () => { wsState = 'on'; ws.send(JSON.stringify({ t: 'hello', console: plugged, w: 640 })); renderPanel(); toast('Bridge connected'); };
    ws.onmessage = async ev => { if (typeof ev.data === 'string') { let m; try { m = JSON.parse(ev.data); } catch (e) { return; } if (m.t === 'games') { games = m.games || []; renderPanel(); } if (m.t === 'error') toast('Bridge: ' + m.msg, 5000); if (m.t === 'auth') { toast('The bridge wants its pairing code (shown in the bridge window).', 5000); } return; }
      const blob = new Blob([ev.data], { type: 'image/jpeg' }); if (decode) { const bmp = await createImageBitmap(blob).catch(() => null); if (bmp) { frame && frame.close && frame.close(); frame = bmp; } } };
    ws.onerror = () => { wsState = 'error'; renderPanel(); }; ws.onclose = () => { if (wsState === 'on') toast('Bridge disconnected'); if (wsState !== 'error') wsState = 'off'; frame = null; setPlaying(false); renderPanel(); };
  }
  function disconnect() { if (ws) { ws.onclose = null; try { ws.close(); } catch (e) {} } ws = null; frame = null; if (wsState !== 'error') wsState = 'off'; }
  let games = [];
  function setPlaying(v) { playing = v && wsState === 'on'; for (const k in ctx.keys) ctx.keys[k] = false; renderPanel(); if (playing) { ctx.releaseCursor(); toast('Playing: your keys go to the console. Esc to stop.', 4000); } }
  const send = o => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); };
  hooks.keydown.push(e => { if (!playing) return false; if (e.code === 'Escape') { setPlaying(false); return true; } e.preventDefault(); if (!e.repeat) send({ t: 'key', code: e.code, down: true }); return true; });
  hooks.keyup.push(e => { if (!playing) return false; e.preventDefault(); send({ t: 'key', code: e.code, down: false }); return true; });
  hooks.seat.push(() => playing);
  hooks.busy.push(() => busyPanel || playing);

  // ---------------------------------------------------------------- console panel (PC)
  const P = el('div', { class: 'rs-panel rs-ui', hidden: true, style: 'left:calc(10px + env(safe-area-inset-left));top:calc(10px + env(safe-area-inset-top));width:min(330px,92vw)' }); document.body.appendChild(P);
  let pc = null;
  function panel(v, c) { if (c) pc = c; busyPanel = v; P.hidden = !v; if (v) { ctx.releaseCursor(); renderPanel(); } else if (!playing) ctx.recapture(); }
  function renderPanel() {
    if (P.hidden || !pc) return; const c = pc;
    P.innerHTML = `<button class="rs-x" data-x>✕</button><h3>${c.name} → TV</h3>
      <div class="rs-note">The game runs in ${c.emu} on this PC. Your games and BIOS stay in your own folder (see <b>my-games/README.md</b>) — nothing is downloaded or uploaded.</div>
      <div class="rs-row"><button data-share>${stream ? '■ Stop showing window' : '🖥 Show my emulator window'}</button></div>
      <div class="rs-row"><button data-bridge>${wsState === 'on' ? '■ Disconnect bridge' : '🔌 Connect bridge'}</button><span class="rs-note">${{ off: 'off', connecting: 'connecting…', on: 'connected', error: 'not found — start tools/bridge/bridge.py' }[wsState]}</span></div>
      ${wsState === 'on' ? `<div class="rs-row"><button data-play class="${playing ? 'on' : ''}">${playing ? 'Playing (Esc stops)' : '🎮 Play with my keyboard'}</button></div>
        ${games.length ? `<div class="rs-note">Start a game from your folder:</div><div class="rs-row">${games.slice(0, 12).map((g, i) => `<button data-game="${i}">${String(g).replace(/[<&]/g, '')}</button>`).join('')}</div>` : ''}` : ''}
      <details><summary class="rs-note">Bridge settings</summary><div class="rs-row">Port <input data-port type="number" value="${store.get('bridge:port', 8765)}" style="width:80px"> Code <input data-code value="${store.get('bridge:code', '')}" style="width:90px"></div></details>
      <div class="rs-note">A real controller plugged into this PC works straight in ${c.emu} (turn on “background input” in its controller settings).</div>
      <div class="rs-row"><button data-unplug>Unplug cable</button><button data-close>Back to the room</button></div>`;
    const q = s => P.querySelector(s);
    tap(q('[data-x]'), () => panel(false)); tap(q('[data-close]'), () => panel(false)); tap(q('[data-unplug]'), () => unplug(c.id));
    tap(q('[data-share]'), () => stream ? endShare() : shareWindow());
    tap(q('[data-bridge]'), () => wsState === 'on' ? (disconnect(), renderPanel()) : connect());
    q('[data-play]') && tap(q('[data-play]'), () => setPlaying(!playing));
    P.querySelectorAll('[data-game]').forEach(b => tap(b, () => send({ t: 'launch', console: c.id, game: games[+b.dataset.game] })));
    for (const [sel, key] of [['[data-port]', 'bridge:port'], ['[data-code]', 'bridge:code']]) { const i = q(sel); i.addEventListener('keydown', e => e.stopPropagation()); i.addEventListener('change', () => store.set(key, sel === '[data-port]' ? +i.value : i.value)); }
  }
  hooks.keydown.push(e => { if (busyPanel && e.code === 'Escape') { panel(false); return true; } return false; });
  ctx.api.consoles = () => CONSOLES.map(c => ({ id: c.id, name: c.name, plugged: plugged === c.id }));
  return { togglePlug, get plugged() { return plugged; } };
}
