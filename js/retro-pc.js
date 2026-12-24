// Part 3 — Papa's beige PC with a CRT monitor on a small black plastic computer desk with metal rails,
// and a black office chair you sit in (same sit-down idea as the piano).
// Placement: living room, east wall, right by Window AC 1 — pulled out ~30 cm because the AC sticks out of the
// window above it, and squeezed between the Big TV and side table 3 (see DESK below to move it).
// On the monitor: DOS games through js-dos (loaded only when you sit down), a web browser screen, the Wayback Machine,
// and your own DOS programs from your device.
import { el, toast, tap, store, ProjectedScreen } from './common.js';
import { pickFiles } from './local-files.js';

// --- where it goes (metres, same coordinates as assets/scene_meta.json). Desk front faces -x (toward the room).
const DESK = { x: 3.78, z: -0.65, w: 0.54, d: 0.40, h: 0.74 };   // x 3.58..3.98, z -0.92..-0.38
const CHAIR = { x: 3.27, z: -0.65 };
const CRT_SCALE = 1.30;   // monitor size (1 = the old 15-inch CRT). 1.30 keeps the tube on the desk and clear of the wall.
const SCREEN = { w: 0.32, h: 0.245 };   // glass, a larger share of the bezel so the picture itself is bigger
const JSDOS = 'https://v8.js-dos.com/latest/';
// Built-in programs: only games that are legal to host or link (freeware / shareware episodes the authors allow
// anyone to share). Bundles load from the js-dos CDN, never from this repo. Add your own in js/retro-pc-games.json.
const GAMES_URL = new URL('./retro-pc-games.json', import.meta.url).href;

export default async function initRetroPC(ctx) {
  const { THREE, isMobile, hooks } = ctx;
  const M = (c, r = .5, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const blackPlastic = M(0x121212, .45), rail = M(0x5d6066, .35, .85), beige = M(0xd9cfb6, .6), beige2 = M(0xc9bea2, .65), dark = M(0x1a1a1a, .7);
  const root = new THREE.Group(); root.name = 'RetroPC';
  const add = (parent, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const Box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

  // ---------------------------------------------------------------- desk (local frame: +x = toward the wall, z across)
  const desk = new THREE.Group(); desk.name = 'PC_Desk'; root.add(desk);
  const { w: DW, d: DD, h: DH } = DESK;
  add(desk, Box(DD, 0.025, DW), blackPlastic, 0, DH - 0.0125, 0);                                // top
  add(desk, Box(DD - 0.02, 0.012, DW - 0.06), blackPlastic, 0.0, 0.1, 0);                         // lower shelf
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(desk, Box(0.022, DH - 0.025, 0.022), rail, sx * (DD / 2 - 0.02), (DH - 0.025) / 2, sz * (DW / 2 - 0.02));
  for (const sz of [-1, 1]) { add(desk, Box(DD - 0.04, 0.018, 0.018), rail, 0, 0.1, sz * (DW / 2 - 0.02)); add(desk, Box(DD - 0.04, 0.018, 0.018), rail, 0, DH - 0.06, sz * (DW / 2 - 0.02)); }
  add(desk, Box(0.018, 0.018, DW - 0.04), rail, DD / 2 - 0.02, 0.35, 0);                          // back rail
  const trayG = new THREE.Group(); desk.add(trayG); trayG.position.set(-0.06, DH - 0.075, 0);     // pull-out keyboard tray
  add(trayG, Box(0.26, 0.012, DW - 0.08), blackPlastic, 0, 0, 0);
  for (const sz of [-1, 1]) add(trayG, Box(0.3, 0.02, 0.012), rail, 0.04, 0.012, sz * (DW / 2 - 0.05));
  // ---------------------------------------------------------------- beige desktop case + CRT + keyboard + mouse
  const caseG = new THREE.Group(); desk.add(caseG); caseG.position.set(0.02, DH, 0);
  add(caseG, Box(0.36, 0.13, 0.42), beige, 0, 0.065, 0);
  add(caseG, Box(0.004, 0.11, 0.4), beige2, -0.182, 0.065, 0);
  add(caseG, Box(0.006, 0.02, 0.15), dark, -0.185, 0.095, 0.1);                                    // floppy slot
  add(caseG, Box(0.006, 0.035, 0.15), M(0xcfc5ab, .5), -0.185, 0.045, 0.1);                       // CD drive
  const pwrLedM = new THREE.MeshStandardMaterial({ color: 0x113311, emissive: 0x000000 }); add(caseG, Box(0.004, 0.008, 0.008), pwrLedM, -0.185, 0.03, -0.15);
  const crt = new THREE.Group(); desk.add(crt); crt.position.set(0.05, DH + 0.13, 0); crt.scale.setScalar(CRT_SCALE);   // 17-inch class tube
  add(crt, Box(0.1, 0.012, 0.22), beige2, 0.02, 0.006, 0);                                          // swivel base
  add(crt, Box(0.08, 0.34, 0.37), beige, -0.13, 0.19, 0);                                           // front bezel block
  const back = add(crt, new THREE.CylinderGeometry(0.12, 0.17, 0.26, 4, 1), beige2, 0.04, 0.19, 0); back.rotation.z = Math.PI / 2; back.rotation.y = Math.PI / 4; back.scale.set(1, 1, 1.25);
  const crtCv = el('canvas'); crtCv.width = 640; crtCv.height = 480; const ccx = crtCv.getContext('2d'); const crtTex = new THREE.CanvasTexture(crtCv); crtTex.colorSpace = THREE.SRGBColorSpace;
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x050805, roughness: .15, metalness: .1, emissive: 0xffffff, emissiveMap: crtTex, emissiveIntensity: 0 });
  const glass = add(crt, new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), glassMat, -0.171, 0.2, 0); glass.rotation.y = -Math.PI / 2; glass.castShadow = false; glass.name = 'PC_Screen';
  const kb = new THREE.Group(); trayG.add(kb); kb.position.set(-0.03, 0.006, 0);
  const kbCv = el('canvas'); kbCv.width = 256; kbCv.height = 96; const kcx = kbCv.getContext('2d'); kcx.fillStyle = '#d8cfb8'; kcx.fillRect(0, 0, 256, 96);
  for (let r = 0; r < 5; r++) for (let k = 0; k < 15; k++) { kcx.fillStyle = r === 4 && k > 3 && k < 11 ? '#efe7d4' : '#f2ecdc'; if (r === 4 && k > 4 && k < 11) continue; kcx.fillRect(6 + k * 16.5, 8 + r * 17, 14, 14); kcx.strokeStyle = '#9d9480'; kcx.strokeRect(6 + k * 16.5, 8 + r * 17, 14, 14); }
  kcx.fillStyle = '#f2ecdc'; kcx.fillRect(6 + 4 * 16.5, 8 + 4 * 17, 16.5 * 7 - 2, 14);
  const kbTex = new THREE.CanvasTexture(kbCv); kbTex.colorSpace = THREE.SRGBColorSpace; kbTex.center.set(.5, .5); kbTex.rotation = Math.PI / 2;
  add(kb, Box(0.16, 0.025, 0.44), [beige, beige, new THREE.MeshStandardMaterial({ map: kbTex, roughness: .6 }), beige, beige, beige], 0, 0.0125, 0);
  // mouse + mouse pad to the right of the keyboard, and the keyboard cord running back to the case
  add(trayG, Box(0.2, 0.004, 0.17), M(0x1b2a55, .9), -0.02, 0.008, -(DW / 2 - 0.1));
  add(trayG, Box(0.1, 0.025, 0.06), beige, -0.03, 0.019, -(DW / 2 - 0.1));
  const cord = new THREE.CatmullRomCurve3([new THREE.Vector3(0.05, 0.015, 0.04), new THREE.Vector3(0.12, -0.02, 0.08), new THREE.Vector3(0.2, 0.08, 0.06)]);
  trayG.add(new THREE.Mesh(new THREE.TubeGeometry(cord, 12, 0.003, 5), dark));
  kb.position.z = 0.04;

  // ---------------------------------------------------------------- black office chair (faces +x, the desk)
  const chair = new THREE.Group(); chair.name = 'PC_Chair';
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, leg = add(chair, Box(0.28, 0.03, 0.04), blackPlastic, Math.cos(a) * 0.14, 0.06, Math.sin(a) * 0.14); leg.rotation.y = -a;
    add(chair, new THREE.SphereGeometry(0.024, 10, 8), dark, Math.cos(a) * 0.28, 0.024, Math.sin(a) * 0.28); }
  add(chair, new THREE.CylinderGeometry(0.025, 0.03, 0.34, 12), rail, 0, 0.24, 0);
  add(chair, new THREE.CylinderGeometry(0.045, 0.045, 0.1, 12), blackPlastic, 0, 0.12, 0);
  add(chair, new THREE.BoxGeometry(0.46, 0.08, 0.46), M(0x161616, .8), 0, 0.46, 0);   // seat
  add(chair, Box(0.05, 0.3, 0.06), blackPlastic, -0.2, 0.62, 0);                                    // back post
  const backrest = add(chair, Box(0.07, 0.42, 0.42), M(0x161616, .8), -0.24, 0.86, 0); backrest.rotation.z = -0.08;
  for (const s of [-1, 1]) { add(chair, Box(0.03, 0.16, 0.03), blackPlastic, 0, 0.56, s * 0.22); add(chair, Box(0.24, 0.03, 0.06), blackPlastic, 0.0, 0.64, s * 0.22); }
  chair.position.set(CHAIR.x, 0, CHAIR.z); root.add(chair);
  desk.position.set(DESK.x, 0, DESK.z);
  ctx.scene.add(root);
  ctx.addCollider('PC_Desk', [[DESK.x - DD / 2 - 0.02, DESK.z - DW / 2], [DESK.x + DD / 2, DESK.z - DW / 2], [DESK.x + DD / 2, DESK.z + DW / 2], [DESK.x - DD / 2 - 0.02, DESK.z + DW / 2]]);
  ctx.addCollider('PC_Chair', [[CHAIR.x - 0.24, CHAIR.z - 0.26], [CHAIR.x + 0.24, CHAIR.z - 0.26], [CHAIR.x + 0.24, CHAIR.z + 0.26], [CHAIR.x - 0.24, CHAIR.z + 0.26]]);
  ctx.shadowRefresh();

  // ---------------------------------------------------------------- idle screen (DOS prompt) drawn on the glass
  let pcOn = false, bootT = 0, needBoot = true;
  function drawIdle(t) {
    ccx.fillStyle = '#000'; ccx.fillRect(0, 0, 640, 480); ccx.fillStyle = '#c8c8c8'; ccx.font = '22px "Courier New", monospace';
    const lines = ['Rose Street PC  640K OK', '', 'C:\\> dir /w', ' GAMES      WINDOWS    DOS', ' PAPA       AUTOEXEC.BAT', '', 'C:\\> ' + (Math.floor(t * 2) % 2 ? '_' : ' ')];
    lines.slice(0, Math.min(lines.length, 1 + Math.floor(t * 3))).forEach((l, i) => ccx.fillText(l, 22, 40 + i * 32));
    ccx.fillStyle = 'rgba(0,0,0,.22)'; for (let y = 0; y < 480; y += 3) ccx.fillRect(0, y, 640, 1); crtTex.needsUpdate = true;
  }
  function power(v) { pcOn = v; if (!v) needBoot = true; glassMat.emissiveIntensity = v ? 1.1 : 0; pwrLedM.emissive.set(v ? 0x22ff44 : 0); pwrLedM.emissiveIntensity = v ? 2 : 0; bootT = 0; if (v) drawIdle(0); ctx.click(0.2); }
  let acc = 0; ctx.anims.push({ update(dt) { if (!pcOn || seated) return true; bootT += dt; acc += dt; if (acc > 0.25) { acc = 0; drawIdle(bootT); } return true; } });

  // ---------------------------------------------------------------- the projected monitor (what you use while seated)
  glass.userData.front = new THREE.Vector3(-1, 0, 0);
  const cornersFn = () => { glass.updateWorldMatrix(true, false); const hw = SCREEN.w / 2, hh = SCREEN.h / 2; return [[-hw, hh], [hw, hh], [-hw, -hh], [hw, -hh]].map(([x, y]) => new THREE.Vector3(x, y, 0.001).applyMatrix4(glass.matrixWorld)); };
  const scr = new ProjectedScreen(ctx, () => cornersFn(), { w: 960, h: 720, maxDist: 6 });
  const shell = el('div', { style: 'position:absolute;inset:0;background:#008080;font:16px "MS Sans Serif",Tahoma,system-ui;color:#000;overflow:hidden' });

  let seated = false, preSit = null, app = null, dosProps = null, jsdosLoaded = null, games = null, pcLock = false;
  function loadJsDos() {
    if (jsdosLoaded) return jsdosLoaded;
    jsdosLoaded = new Promise((res, rej) => { const l = el('link', { rel: 'stylesheet', href: JSDOS + 'js-dos.css' }); document.head.appendChild(l);
      const s = el('script', { src: JSDOS + 'js-dos.js' }); s.onload = () => res(window.Dos); s.onerror = () => { jsdosLoaded = null; rej(new Error('js-dos could not load (offline?)')); }; document.head.appendChild(s); });
    return jsdosLoaded;
  }
  async function loadGames() { if (games) return games; try { games = (await (await fetch(GAMES_URL)).json()).games || []; } catch (e) { games = []; } return games; }
  const win = (title, body) => `<div style="position:absolute;inset:16px;background:#c0c0c0;border:2px outset #fff;display:flex;flex-direction:column">
    <div style="background:#000080;color:#fff;font-weight:bold;padding:4px 8px;display:flex;justify-content:space-between"><span>${title}</span><span data-home style="cursor:pointer;border:2px outset #fff;background:#c0c0c0;color:#000;padding:0 6px">▾</span></div>
    <div style="flex:1;position:relative;overflow:auto;padding:10px">${body}</div></div>`;
  const icon = (id, label, glyph) => `<div data-app="${id}" style="display:inline-flex;flex-direction:column;align-items:center;width:120px;margin:14px;cursor:pointer;text-align:center"><div style="font-size:46px">${glyph}</div><span style="background:#fff;padding:1px 4px">${label}</span></div>`;
  function home() {
    stopDos(); app = 'home';
    shell.innerHTML = win('Program Manager — Rose Street PC', icon('dos', 'DOS Games', '🕹️') + icon('web', 'Web Browser', '🌐') + icon('wayback', 'Wayback Machine', '🕰️') + icon('mine', 'My Programs', '💾')
      + `<p style="font-size:13px;margin:10px 14px">${isMobile ? 'Tap an icon. Drag on a game screen to move its mouse, tap to click. ⌨ opens a keyboard.' : 'Click an icon. In a game, click the screen to trap your mouse inside the monitor; Esc frees it, Esc again stands you up.'}</p>`);
    wire();
  }
  function wire() {
    shell.querySelectorAll('[data-app]').forEach(a => tap(a, () => openApp(a.dataset.app)));
    const h = shell.querySelector('[data-home]'); h && tap(h, home);
  }
  async function openApp(id) {
    if (id === 'dos') {
      const list = await loadGames(); app = 'dos';
      shell.innerHTML = win('DOS Games', `<p style="margin-top:0;font-size:14px">Free to share: freeware and shareware episodes the authors allowed anyone to copy. They load from the js-dos service when you start them.</p>
        ${list.map((g, i) => `<div data-g="${i}" style="display:flex;gap:10px;align-items:center;background:#fff;border:2px inset #fff;padding:8px;margin:6px 0;cursor:pointer"><b style="min-width:200px">${g.name}</b><span style="font-size:13px">${g.why}</span></div>`).join('') || '<p>No game list found.</p>'}`);
      wire(); shell.querySelectorAll('[data-g]').forEach(r => tap(r, () => runDos(list[+r.dataset.g].url, list[+r.dataset.g].name)));
    } else if (id === 'web' || id === 'wayback') {
      app = id; const way = id === 'wayback', last = store.get('pc:url', 'https://www.youtube.com/watch?v=');
      shell.innerHTML = win(way ? 'Wayback Machine — the old web' : 'Web Browser', `<div style="display:flex;gap:6px;margin-bottom:6px">${way ? `<select data-year style="font:inherit">${[1996, 1997, 1998, 1999, 2000, 2001, 2003, 2005, 2008].map(y => `<option ${y === 1998 ? 'selected' : ''}>${y}</option>`).join('')}</select>` : ''}
        <input data-url style="flex:1;font:inherit;padding:4px;border:2px inset #fff" value="${way ? 'yahoo.com' : ''}" placeholder="${way ? 'a web address, e.g. espn.com' : 'type an address or paste a YouTube link'}"><button data-go style="font:inherit">Go</button><button data-tab style="font:inherit">↗</button></div>
        <div style="position:absolute;left:10px;right:10px;top:48px;bottom:30px;background:#fff;border:2px inset #fff"><iframe data-frame style="width:100%;height:100%;border:0" referrerpolicy="no-referrer" allow="autoplay; encrypted-media; fullscreen"></iframe></div>
        <div data-hint style="position:absolute;left:10px;right:10px;bottom:6px;font-size:12px">If a page stays blank, that site doesn't allow being shown inside another page — press ↗ to open it in a new tab.</div>`);
      wire(); const inp = shell.querySelector('[data-url]'), fr = shell.querySelector('[data-frame]'), yr = shell.querySelector('[data-year]');
      const go = () => { let u = inp.value.trim(); if (!u) return; const yt = u.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/);
        if (way) u = `https://web.archive.org/web/${yr.value}0101000000*/`.replace('*/', '/') + u.replace(/^https?:\/\//, '');
        else if (yt) u = `https://www.youtube-nocookie.com/embed/${yt[1]}?autoplay=1&playsinline=1`;
        else if (!/^https?:\/\//.test(u)) u = /\s/.test(u) || !/\./.test(u) ? 'https://web.archive.org/web/*/' + encodeURIComponent(u) : 'https://' + u;
        fr.src = u; fr.dataset.u = u; if (!way) store.set('pc:url', inp.value.trim()); };
      inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') go(); if (e.key === 'Escape') inp.blur(); }); inp.addEventListener('keyup', e => e.stopPropagation());
      tap(shell.querySelector('[data-go]'), go); tap(shell.querySelector('[data-tab]'), () => { const u = fr.dataset.u || inp.value; if (u) window.open(u, '_blank', 'noopener'); });
      if (way) go(); else setTimeout(() => inp.focus(), 50);
    } else if (id === 'mine') {
      app = 'mine';
      shell.innerHTML = win('My Programs', `<p style="margin-top:0">Run your own DOS programs from this device. Nothing is uploaded — the file is opened only in this browser.</p>
        <p>Use a <b>.jsdos</b> bundle (make one from a DOS game folder at <i>dos.zone</i> “studio”, or with js-dos tools) or a <b>.zip</b> of a DOS program.</p><button data-pick style="font:inherit;padding:6px 12px">💾 Open a program…</button>
        <p style="font-size:13px">Keep your own copies in <b>my-games/pc/</b> on your PC. Don't put copyrighted games in the website repo.</p>`);
      wire(); tap(shell.querySelector('[data-pick]'), async () => { const [f] = await pickFiles('.jsdos,.zip', false); if (f) runDos(URL.createObjectURL(f), f.name, true); });
    }
  }
  async function runDos(url, name, blob) {
    app = 'dos-run'; shell.innerHTML = win(name, '<div data-dos style="position:absolute;inset:0;background:#000"></div>'); wire();
    const box = shell.querySelector('[data-dos]'); box.innerHTML = '<p style="color:#ccc;padding:20px;font-family:monospace">Loading DOS…</p>';
    try { const Dos = await loadJsDos(); if (app !== 'dos-run') return; box.innerHTML = '';
      dosProps = Dos(box, { url, autoStart: true, kiosk: true, noCloud: true, mouseCapture: false, theme: 'dark' }); dosProps._blob = blob ? url : null;
      if (!isMobile) box.addEventListener('mousedown', () => { if (document.pointerLockElement !== box) { box.requestPointerLock?.(); } });
    } catch (e) { box.innerHTML = `<p style="color:#f88;padding:20px;font-family:monospace">${e.message}</p>`; }
  }
  function stopDos() { if (dosProps) { try { dosProps.stop && dosProps.stop(); } catch (e) {} if (dosProps._blob) URL.revokeObjectURL(dosProps._blob); dosProps = null; } if (document.pointerLockElement && document.pointerLockElement !== ctx.renderer.domElement) document.exitPointerLock(); }

  // ---------------------------------------------------------------- retro desktop (shared with the standalone retro-pc/ page)
  // desktop.js draws the DOS boot, the teal desktop, icons, Start menu, taskbar clock and windows.
  const DESKTOP_JS = new URL('../retro-pc/desktop.js', import.meta.url).href;
  const RETRO_BASE = new URL('../retro-pc/', import.meta.url).href;
  let desktop = null, desktopLoading = null;
  function loadDesktopScript() {
    if (window.RetroDesktop) return Promise.resolve(window.RetroDesktop);
    if (desktopLoading) return desktopLoading;
    desktopLoading = new Promise((res, rej) => { const s = el('script', { src: DESKTOP_JS }); s.onload = () => res(window.RetroDesktop); s.onerror = () => { desktopLoading = null; rej(new Error('retro desktop could not load')); }; document.head.appendChild(s); });
    return desktopLoading;
  }
  function showDesktop() {
    loadDesktopScript().then(RD => {
      if (!desktop) { shell.innerHTML = ''; desktop = RD.mount(shell, { base: RETRO_BASE, mobile: isMobile, boot: false, dosGamesUrl: GAMES_URL }); }
      if (needBoot) { needBoot = false; desktop.boot(); }
    }).catch(e => { shell.innerHTML = `<p style="color:#fff;padding:20px;font-family:monospace">${e.message}</p>`; });
  }

  // ---------------------------------------------------------------- sitting down / standing up
  const hud = el('div', { id: 'rsPcHud', class: 'rs-panel rs-ui', hidden: true }); document.body.appendChild(hud);
  const tip = el('div', { class: 'rs-note', style: 'width:100%;text-align:center;max-width:none' });
  // Views while seated: 'fill' sits the camera on the glass normal so the tube is dead-on and fills the free area;
  // 'seat' is the view from the chair. Saved per device.
  let view = store.get('pc:view', 'fill');
  const viewBtn = tap(el('button', {}), () => { view = view === 'fill' ? 'seat' : 'fill'; store.set('pc:view', view); placeCam(); });
  // Full screen: the desktop leaves the 3D monitor and fills the whole phone/browser (best for tapping). Default on phones.
  const fullBox = el('div', { id: 'rsPcFull', class: 'rs-ui', hidden: true }); document.body.appendChild(fullBox);
  let full = store.get('pc:full', isMobile);
  const fullBtn = tap(el('button', {}), () => { full = !full; store.set('pc:full', full); applyMode(); });
  function applyMode() {
    if (!seated) return;
    if (full) { scr.show(false); scr.set(null); scr.el.classList.remove('live'); fullBox.append(shell); fullBox.hidden = false; }
    else { fullBox.hidden = true; scr.set(shell); scr.show(true); scr.el.classList.add('live'); }
    placeCam(); requestAnimationFrame(placeCam);
  }
  hud.append(tip, fullBtn, viewBtn, tap(el('button', {}, '↻ Reboot'), () => { if (desktop) desktop.boot(); }), tap(el('button', {}, '⌨ Keyboard'), () => toggleKb()), tap(el('button', {}, 'Stand up'), () => stand()));
  function clearFrame() { try { ctx.camera.clearViewOffset(); } catch (e) {} }
  function syncChrome() {
    const kbH = kbPanel.hidden ? 0 : kbPanel.offsetHeight;
    document.documentElement.style.setProperty('--pc-kb-h', kbH + 'px');
    document.body.classList.toggle('pc-kb', kbH > 0);
    tip.hidden = view === 'fill' && !pcLock;
    viewBtn.textContent = view === 'fill' ? (isMobile ? '🪑 Chair' : '🪑 Chair view') : '🔍 Close-up';
    viewBtn.hidden = full;
    fullBtn.textContent = full ? '🖥️ In room' : '⛶ Full screen';
    fullBox.style.bottom = `calc(${(hud.offsetHeight || 44) + kbH + 14}px + env(safe-area-inset-bottom))`;
  }
  function placeCam() {
    syncChrome();
    const sp = new THREE.Vector3(); glass.getWorldPosition(sp);
    const cam = ctx.camera;
    if (view !== 'fill') {
      clearFrame();
      ctx.rig.position.set(CHAIR.x - 0.14, 0, CHAIR.z); ctx.setEye(1.18);
      const dx = sp.x - ctx.rig.position.x, dz = sp.z - ctx.rig.position.z;
      ctx.setLook(Math.atan2(-dx, -dz), Math.atan2(sp.y - 1.18, Math.hypot(dx, dz)));
      fitScreenPixels();
      return;
    }
    const c = cornersFn();
    const center = c[0].clone().add(c[3]).multiplyScalar(0.5);
    const sw = c[0].distanceTo(c[1]), sh = c[0].distanceTo(c[2]);
    clearFrame();
    const W = innerWidth, H = innerHeight;
    cam.aspect = W / Math.max(1, H);
    const topGap = 6, hudH = hud.offsetHeight || 48, kbH = kbPanel.hidden ? 0 : kbPanel.offsetHeight;
    const bottomGap = hudH + kbH + 10;
    const usable = Math.max(90, H - topGap - bottomGap);
    const usableFrac = Math.min(0.96, usable / H);
    const tv = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2);
    const th = tv * cam.aspect;
    const pad = 0.94;
    const d = Math.max(sh / (2 * tv * usableFrac * pad), sw / (2 * th * pad), 0.18);
    // camera sits on the glass normal (-X, into the room) and looks straight at the center of the tube
    ctx.rig.position.set(center.x - d, 0, center.z);
    ctx.setEye(center.y);
    ctx.setLook(-Math.PI / 2, 0);
    const freeMid = topGap + usable / 2;
    const shift = H / 2 - freeMid;
    if (Math.abs(shift) > 1) cam.setViewOffset(W, H, 0, shift, W, H);
    else cam.updateProjectionMatrix();
    fitScreenPixels();
  }
  function fitScreenPixels() {
    const cam = ctx.camera, cs = cornersFn();
    const pts = cs.map(p => { const v = p.clone().project(cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; });
    const w = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]);
    const h = Math.hypot(pts[2][0] - pts[0][0], pts[2][1] - pts[0][1]);
    if (w > 40 && h > 30) scr.resize(Math.max(320, Math.min(1400, w)), Math.max(240, Math.min(1050, h)));
  }
  addEventListener('resize', () => { if (seated) setTimeout(placeCam, 80); });
  if (window.visualViewport) visualViewport.addEventListener('resize', () => { if (seated) setTimeout(placeCam, 80); });
  function sit() {
    if (seated) return; if (ctx.sitting) ctx.stand(false); seated = true; for (const k in ctx.keys) ctx.keys[k] = false;
    const look = ctx.getLook(); preSit = { x: ctx.rig.position.x, z: ctx.rig.position.z, ...look };
    if (!pcOn) power(true); ctx.releaseCursor(); hud.hidden = false; document.documentElement.classList.add('pc-seated'); showDesktop();
    applyMode();
    tip.textContent = isMobile ? 'Tap the screen to use the PC.' : 'Click the screen. Keys go to the PC (WASD won\'t walk). In a game, click to trap the mouse — Esc frees it, Esc again stands up.';
    ctx.emit('sit', { instrument: 'pc' });
  }
  function stand() {
    if (!seated) return; stopDos(); seated = false; clearFrame(); scr.show(false); scr.set(null); scr.el.classList.remove('live'); fullBox.hidden = true; shell.remove(); document.documentElement.classList.remove('pc-seated'); hud.hidden = true; kbPanel.hidden = true; document.body.classList.remove('pc-kb');
    if (preSit) { ctx.rig.position.set(preSit.x, 0, preSit.z); ctx.setLook(preSit.yaw, preSit.pitch); } ctx.setEye(ctx.eye); drawIdle(bootT);
    ctx.recapture(); ctx.emit('stand', { instrument: 'pc' });
  }
  hooks.seat.push(() => seated); hooks.busy.push(() => seated);
  const typing = () => /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '');
  hooks.keydown.push(e => {
    if (!seated) return false;
    if (e.code === 'Escape') { if (document.pointerLockElement) return true; if (typing()) { document.activeElement.blur(); return true; } stand(); return true; }
    return true;   // everything else goes to the PC (js-dos / the address bar), not to walking
  });
  hooks.keyup.push(() => seated);
  document.addEventListener('pointerlockchange', () => { pcLock = !!document.pointerLockElement && document.pointerLockElement !== ctx.renderer.domElement;
    if (seated) { tip.textContent = pcLock ? 'Mouse is inside the monitor — Esc to free it.' : (isMobile ? 'Tap the screen to use the PC.' : 'Esc again to stand up. Click the game to grab the mouse.'); placeCam(); } });

  // ---------------------------------------------------------------- on-screen keyboard (phones; same look as the piano keys)
  const kbPanel = el('div', { id: 'rsPcKb', class: 'rs-panel rs-ui', hidden: true }); document.body.appendChild(kbPanel);
  const ROWS = [['Esc', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '⌫'], ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'], ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', '⏎'], ['⇧', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', '.', '/'], ['Ctrl', 'Alt', 'Space', '←', '↑', '↓', '→']];
  const CODE = { Esc: ['Escape', 'Escape', 27], '⌫': ['Backspace', 'Backspace', 8], '⏎': ['Enter', 'Enter', 13], '⇧': ['ShiftLeft', 'Shift', 16], Ctrl: ['ControlLeft', 'Control', 17], Alt: ['AltLeft', 'Alt', 18], Space: ['Space', ' ', 32], '←': ['ArrowLeft', 'ArrowLeft', 37], '↑': ['ArrowUp', 'ArrowUp', 38], '→': ['ArrowRight', 'ArrowRight', 39], '↓': ['ArrowDown', 'ArrowDown', 40], '.': ['Period', '.', 190], '/': ['Slash', '/', 191] };
  ROWS.forEach(r => { const row = el('div', { class: 'krow' }); r.forEach(k => { const b = el('button', { style: k === 'Space' ? 'max-width:200px;flex:4' : '' }, k);
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); sendKey(k, true); }); b.addEventListener('pointerup', e => { e.preventDefault(); sendKey(k, false); }); b.addEventListener('touchstart', e => e.stopPropagation(), { passive: true }); row.append(b); }); kbPanel.append(row); });
  let lastField = null;   // the PC text box tapped last, so the on-screen keys still type there after tapping ⌨
  shell.addEventListener('focusin', e => { if (/INPUT|TEXTAREA/.test(e.target.tagName)) lastField = e.target; });
  function sendKey(k, down) {
    const [code, key, keyCode] = CODE[k] || (/\d/.test(k) ? ['Digit' + k, k, 48 + +k] : ['Key' + k, k.toLowerCase(), k.charCodeAt(0)]);
    const inp = shell.querySelector('[data-url]');
    if (app !== 'dos-run' && inp) { if (!down) return; if (key === 'Backspace') inp.value = inp.value.slice(0, -1); else if (key === 'Enter') shell.querySelector('[data-go]').click(); else if (key.length === 1) inp.value += key; return; }
    let ae = document.activeElement;
    if (!(ae && shell.contains(ae)) && lastField && shell.contains(lastField)) ae = lastField;
    // typing into a text box on the PC desktop itself (Notes, the Start menu search…)
    if (ae && shell.contains(ae) && /INPUT|TEXTAREA/.test(ae.tagName)) { if (!down) return;
      if (key === 'Backspace') ae.value = ae.value.slice(0, -1); else if (key === 'Enter') { if (ae.tagName === 'TEXTAREA') ae.value += '\n'; else ae.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true })); } else if (key.length === 1) ae.value += key; else return;
      ae.dispatchEvent(new Event('input', { bubbles: true })); return; }
    let doc = document, target = (ae && shell.contains(ae)) ? ae : (shell.querySelector('canvas') || document);
    const wins = [...shell.querySelectorAll('.rd-win:not(.min)')].sort((a, b) => (+b.style.zIndex) - (+a.style.zIndex));
    const fr = wins.length && wins[0].querySelector('iframe');
    try { if (fr && fr.contentDocument) { doc = fr.contentDocument; target = doc.activeElement && /INPUT|TEXTAREA/.test(doc.activeElement.tagName) ? doc.activeElement : doc; } } catch (e) {}
    const inp2 = doc.querySelector && doc.querySelector('[data-url]');
    if (inp2 && doc !== document) { if (!down) return; if (key === 'Backspace') inp2.value = inp2.value.slice(0, -1); else if (key === 'Enter') { const g = doc.querySelector('[data-go]'); g && g.click(); } else if (key.length === 1) inp2.value += key; return; }
    const fire = (node) => {
      const ev = new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key, bubbles: true, cancelable: true });
      try { Object.defineProperty(ev, 'keyCode', { get: () => keyCode }); Object.defineProperty(ev, 'which', { get: () => keyCode }); } catch (e) {}
      node.dispatchEvent(ev);
    };
    fire(target);
    try { if (fr && fr.contentWindow && fr.contentWindow !== target) fire(fr.contentWindow); } catch (e) {}
  }
  function toggleKb() { kbPanel.hidden = !kbPanel.hidden; if (seated) requestAnimationFrame(placeCam); }

  ctx.registerThing('pc', { kind: 'computer', label: "Papa's computer", node: root, isOn: () => seated, state: () => seated ? 'in use' : (pcOn ? 'on' : 'off'),
    verb: () => seated ? 'Stand up' : 'Sit down at the computer', toggle(source) { if (source === 'api' || source === 'postMessage') { power(!pcOn); return; } seated ? stand() : sit(); } });
  ctx.api.sitPC = () => { sit(); return true; };
  return { sit, stand, power };
}
