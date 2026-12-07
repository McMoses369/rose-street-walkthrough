// Beige PC, CRT, and chair. js-dos loads only after you sit down.
import { box, add, cyl } from './geom.js';

const GAMES = [
  {
    id: 'snake',
    file: 'ROSESNKE.COM',
    url: 'pc/dos/rose-snake.com',
    title: 'Rose Snake',
    why: 'Original game written for this room. Source is pc/dos/rose-snake.asm. CC0, so it is legal to host.',
  },
  {
    id: 'paddle',
    file: 'ROSEPADL.COM',
    url: 'pc/dos/rose-paddle.com',
    title: 'Rose Paddle',
    why: 'Original game written for this room. Source is pc/dos/rose-paddle.asm. CC0, so it is legal to host.',
  },
];

const DOS_URL = 'https://v8.js-dos.com/latest/js-dos.js';

function loadScript(src) {
  return new Promise((resolve, reject) => {
    if (window.Dos) { resolve(); return; }
    const s = document.createElement('script');
    s.src = src; s.onload = () => resolve(); s.onerror = () => reject(new Error('js-dos'));
    document.head.appendChild(s);
  });
}

async function unzip(buf) {
  const view = new DataView(buf);
  const files = [];
  let o = 0;
  while (o + 30 < buf.byteLength && view.getUint32(o, true) === 0x04034b50) {
    const method = view.getUint16(o + 8, true);
    const compSize = view.getUint32(o + 18, true);
    const nameLen = view.getUint16(o + 26, true);
    const extra = view.getUint16(o + 28, true);
    const name = new TextDecoder().decode(new Uint8Array(buf, o + 30, nameLen));
    const start = o + 30 + nameLen + extra;
    const raw = new Uint8Array(buf, start, compSize);
    let data = raw;
    if (method === 8 && typeof DecompressionStream === 'function') {
      data = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    } else if (method !== 0) { o = start + compSize; continue; }
    if (name && !name.endsWith('/')) files.push({ path: name, contents: data });
    o = start + compSize;
  }
  return files;
}

export async function bootRetroPc(ctx) {
  const { THREE } = ctx;
  const desk = new THREE.Group();
  desk.name = 'RetroPC';

  const top = box(THREE, 0.78, 0.03, 0.48, 0x1a1a1a, { roughness: 0.35, metalness: 0.25 });
  top.position.y = 0.72;
  desk.add(top);
  // Metal rails and legs, a plain black plastic desk.
  [[-0.34, -0.2], [0.34, -0.2], [-0.34, 0.2], [0.34, 0.2]].forEach(([x, z]) => {
    add(desk, box(THREE, 0.03, 0.72, 0.03, 0x2a2a2a, { metalness: 0.55, roughness: 0.35 }), x, 0.36, z);
  });
  add(desk, box(THREE, 0.7, 0.02, 0.02, 0x3a3a3a, { metalness: 0.6, roughness: 0.3 }), 0, 0.28, -0.2);
  add(desk, box(THREE, 0.7, 0.02, 0.02, 0x3a3a3a, { metalness: 0.6, roughness: 0.3 }), 0, 0.28, 0.2);

  const tower = new THREE.Group();
  add(tower, box(THREE, 0.18, 0.42, 0.4, 0xd8d0c0, { roughness: 0.55 }), 0, 0.21, 0);
  add(tower, box(THREE, 0.16, 0.06, 0.01, 0x222222, { roughness: 0.4 }), 0, 0.32, 0.2);
  add(tower, cyl(THREE, 0.012, 0.012, 0.01, 0x2a8a3a, { emissive: 0x0c3a14, emissiveIntensity: 0.8, seg: 8 }), 0.05, 0.12, 0.2);
  tower.position.set(0.42, 0, 0);
  desk.add(tower);

  const crt = new THREE.Group();
  const shell = box(THREE, 0.42, 0.36, 0.38, 0xe4dcc8, { roughness: 0.5 });
  crt.add(shell);
  const screenCv = document.createElement('canvas');
  screenCv.width = 320; screenCv.height = 200;
  const sx = screenCv.getContext('2d');
  sx.fillStyle = '#06220c'; sx.fillRect(0, 0, 320, 200);
  sx.fillStyle = '#9dffb0'; sx.font = '20px monospace'; sx.fillText('ROSE DOS', 16, 36);
  sx.font = '13px monospace'; sx.fillText('Sit down to play.', 16, 64);
  const screenTex = new THREE.CanvasTexture(screenCv);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.30, 0.22), new THREE.MeshBasicMaterial({ map: screenTex }));
  glass.position.set(0, 0.03, 0.191);
  crt.add(glass);
  add(crt, box(THREE, 0.04, 0.04, 0.04, 0xc8c0b0, { roughness: 0.5 }), 0, -0.22, 0.04);
  crt.position.set(-0.05, 0.92, 0);
  desk.add(crt);
  const glow = new THREE.PointLight(0x88ffaa, 0.35, 1.2, 2);
  glow.position.set(0, 0.02, 0.3);
  crt.add(glow);

  add(desk, box(THREE, 0.46, 0.02, 0.16, 0xd8d4cc, { roughness: 0.45 }), -0.02, 0.75, 0.28);

  const chair = new THREE.Group();
  add(chair, box(THREE, 0.46, 0.06, 0.46, 0x161616, { roughness: 0.6 }), 0, 0.46, 0);
  add(chair, box(THREE, 0.46, 0.46, 0.06, 0x141414, { roughness: 0.6 }), 0, 0.74, -0.2);
  add(chair, cyl(THREE, 0.03, 0.04, 0.4, 0x222222, { metalness: 0.7, roughness: 0.3, seg: 8 }), 0, 0.22, 0);
  [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]].forEach(([x, z]) => {
    const leg = box(THREE, 0.03, 0.06, 0.22, 0x2a2a2a, { metalness: 0.4, roughness: 0.4 });
    leg.position.set(x, 0.03, z);
    chair.add(leg);
  });
  chair.position.set(0, 0, 0.78);
  desk.add(chair);

  // East wall, just north of the big TV and west of the lamp table, facing the wall.
  desk.position.set(3.15, 0, -0.2);
  desk.rotation.y = -Math.PI / 2;
  ctx.scene.add(desk);
  desk.updateMatrixWorld(true);
  desk.traverse(o => { if (o.isMesh) { ctx.pickables.push(o); o.castShadow = true; } });

  const seatPos = new THREE.Vector3();
  chair.getWorldPosition(seatPos);
  const look = new THREE.Vector3();
  glass.getWorldPosition(look);
  ctx.addCollider([
    [2.35, -0.55], [3.45, -0.55], [3.45, 0.2], [2.35, 0.2],
  ], 'retro-pc');

  const hud = document.createElement('div');
  hud.id = 'pcHud';
  hud.className = 'rose-ui';
  hud.innerHTML = `
    <div class="pcbar">
      <button type="button" data-mode="dos">DOS</button>
      <button type="button" data-mode="web">Web</button>
      <button type="button" id="pcKeysBtn">Keyboard</button>
      <button type="button" id="pcStand">Stand up</button>
    </div>
    <p id="pcHint"></p>
    <div id="pcDos"></div>
    <div id="pcWeb">
      <form id="pcGo">
        <input id="pcUrl" type="text" autocomplete="off" spellcheck="false" placeholder="Type an address" aria-label="Address">
        <button type="submit">Go</button>
        <button type="button" id="pcWayback">Wayback</button>
        <button type="button" id="pcNewTab">Open in new tab</button>
      </form>
      <p id="pcWebMsg"></p>
      <iframe id="pcFrame" title="PC browser" referrerpolicy="strict-origin-when-cross-origin"></iframe>
    </div>
    <div id="pcGameList"></div>
    <div id="pcKb"></div>
    <input id="pcFile" type="file" hidden accept=".com,.exe,.zip,.jsdos,.bat">`;
  document.body.appendChild(hud);
  const hint = hud.querySelector('#pcHint');
  const dosBox = hud.querySelector('#pcDos');
  const webBox = hud.querySelector('#pcWeb');
  const frame = hud.querySelector('#pcFrame');
  const urlInput = hud.querySelector('#pcUrl');
  const webMsg = hud.querySelector('#pcWebMsg');
  const kb = hud.querySelector('#pcKb');
  const fileInput = hud.querySelector('#pcFile');
  let mode = 'dos';
  let dosProps = null;
  let dosCi = null;
  let cursor = { x: 160, y: 100 };

  function hintText() {
    const legal = 'Rose Snake and Rose Paddle are original and CC0. Windows 3.x is not included.';
    if (ctx.isMobile) return 'Drag on the screen to move the cursor. Tap to click. Keyboard opens the on-screen keys. ' + legal;
    return 'Click the screen to capture the mouse. Esc lets the mouse go. Esc again stands you up. ' + legal;
  }

  function showMode(next) {
    mode = next;
    dosBox.style.display = next === 'dos' ? 'block' : 'none';
    webBox.style.display = next === 'web' ? 'flex' : 'none';
    hud.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === next));
  }

  function renderGames() {
    const list = hud.querySelector('#pcGameList');
    list.innerHTML = '';
    GAMES.forEach(g => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = g.title;
      b.title = g.why;
      b.addEventListener('click', e => { e.stopPropagation(); startBundled(g); });
      list.appendChild(b);
    });
    const own = document.createElement('button');
    own.type = 'button'; own.textContent = 'My file';
    own.addEventListener('click', e => { e.stopPropagation(); fileInput.click(); });
    list.appendChild(own);
  }

  const rows = ['1234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
  rows.forEach(row => {
    const line = document.createElement('div');
    line.className = 'pcrow';
    for (const ch of row) line.appendChild(keyBtn(ch));
    kb.appendChild(line);
  });
  const arrows = document.createElement('div');
  arrows.className = 'pcrow';
  ;[['Space', ' '], ['Enter', 'Enter'], ['←', 'ArrowLeft'], ['↑', 'ArrowUp'], ['↓', 'ArrowDown'], ['→', 'ArrowRight'], ['Esc', 'Escape']].forEach(([label, code]) => {
    arrows.appendChild(keyBtn(label, code));
  });
  kb.appendChild(arrows);

  function keyBtn(label, name) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label; b.className = 'pckey';
    const key = name || label;
    const down = e => { e.preventDefault(); e.stopPropagation(); sendDosKey(key, true); };
    const up = e => { e.preventDefault(); e.stopPropagation(); sendDosKey(key, false); };
    b.addEventListener('pointerdown', down);
    b.addEventListener('pointerup', up);
    b.addEventListener('pointerleave', up);
    return b;
  }

  function dosKeyCode(name) {
    const map = { ArrowLeft: 263, ArrowRight: 262, ArrowUp: 265, ArrowDown: 264, Enter: 257, Escape: 256, ' ': 32, Backspace: 259 };
    if (map[name]) return map[name];
    if (name.length === 1) return name.toUpperCase().charCodeAt(0);
    return 0;
  }
  function sendDosKey(name, down) {
    const code = dosKeyCode(name);
    if (dosCi && code && dosCi.sendKeyEvent) dosCi.sendKeyEvent(code, down);
  }

  async function stopDos() {
    dosCi = null;
    if (dosProps && dosProps.stop) { try { await dosProps.stop(); } catch (e) {} }
    dosProps = null;
    dosBox.innerHTML = '';
  }

  async function runDos(entries, autoexec) {
    showMode('dos');
    await stopDos();
    webMsg.textContent = '';
    try { await loadScript(DOS_URL); }
    catch (e) { dosBox.textContent = 'The DOS player could not be loaded. Check the network and sit down again.'; return; }
    const host = document.createElement('div');
    host.style.cssText = 'width:100%;height:280px;background:#000';
    dosBox.appendChild(host);
    dosProps = window.Dos(host, {
      dosboxConf: `[cpu]\ncycles=fixed 6000\n[sdl]\nautolock=false\n[autoexec]\n@echo off\nmount c .\nc:\n${autoexec}\n`,
      initFs: entries,
      autoStart: true,
      kiosk: true,
      mouseCapture: false,
      volume: 0.45,
      noCloud: true,
      onEvent(ev, ci) { if (ev === 'ci-ready') dosCi = ci; },
    });
    host.addEventListener('pointerdown', () => {
      if (ctx.isMobile) return;
      try { dosProps.setMouseCapture(true); } catch (e) {}
      const canvas = host.querySelector('canvas');
      if (canvas && canvas.requestPointerLock) canvas.requestPointerLock();
    });
  }

  async function startBundled(game) {
    const buf = new Uint8Array(await (await fetch(game.url)).arrayBuffer());
    hint.textContent = game.why + ' ' + hintText();
    await runDos([{ path: game.file, contents: buf }], game.file);
  }

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files && fileInput.files[0];
    fileInput.value = '';
    if (!file) return;
    const lower = file.name.toLowerCase();
    const buf = new Uint8Array(await file.arrayBuffer());
    if (lower.endsWith('.jsdos')) {
      const blobUrl = URL.createObjectURL(new Blob([buf]));
      showMode('dos');
      await stopDos();
      await loadScript(DOS_URL);
      const host = document.createElement('div');
      host.style.cssText = 'width:100%;height:280px';
      dosBox.appendChild(host);
      dosProps = window.Dos(host, { url: blobUrl, autoStart: true, kiosk: true, mouseCapture: false, onEvent(ev, ci) { if (ev === 'ci-ready') dosCi = ci; } });
      return;
    }
    let entries = [{ path: file.name, contents: buf }];
    let run = file.name;
    if (lower.endsWith('.zip')) {
      entries = await unzip(buf.buffer);
      const exe = entries.find(f => /\.(com|exe|bat)$/i.test(f.path));
      run = exe ? exe.path.split('/').pop() : '';
      if (!run) { dosBox.textContent = 'That zip has no .com or .exe in it.'; return; }
    }
    await runDos(entries, run);
  });

  function toEmbed(raw) {
    try {
      const u = new URL(raw.includes('://') ? raw : 'https://' + raw);
      const host = u.hostname.replace(/^www\./, '');
      if (host === 'youtu.be' || host.endsWith('youtube.com') || host.endsWith('youtube-nocookie.com')) {
        let id = u.searchParams.get('v') || '';
        if (host === 'youtu.be') id = u.pathname.replace(/^\//, '').slice(0, 20);
        const embed = u.pathname.split('/').filter(Boolean);
        if (!id && embed[0] === 'embed') id = embed[1] || '';
        if (id) return { src: 'https://www.youtube-nocookie.com/embed/' + id + '?rel=0', open: 'https://www.youtube.com/watch?v=' + id };
      }
      return { src: u.href, open: u.href };
    } catch (e) { return null; }
  }

  function browse(raw) {
    const dest = toEmbed(raw.trim());
    if (!dest) { webMsg.textContent = 'That address is not one the screen can open.'; return; }
    frame.src = dest.src;
    urlInput.dataset.open = dest.open;
    webMsg.textContent = 'If the page stays blank, it refused to be shown inside the screen. Use Open in new tab.';
  }

  hud.querySelector('#pcGo').addEventListener('submit', e => { e.preventDefault(); browse(urlInput.value); });
  hud.querySelector('#pcWayback').addEventListener('click', e => {
    e.stopPropagation();
    urlInput.value = 'https://web.archive.org/web/1999/http://www.example.com/';
    browse(urlInput.value);
  });
  hud.querySelector('#pcNewTab').addEventListener('click', e => {
    e.stopPropagation();
    const open = urlInput.dataset.open || urlInput.value;
    if (open) window.open(open, '_blank', 'noopener');
  });
  hud.querySelector('#pcStand').addEventListener('click', e => { e.stopPropagation(); leave(); });
  hud.querySelector('#pcKeysBtn').addEventListener('click', e => { e.stopPropagation(); kb.classList.toggle('open'); });
  hud.querySelector('.pcbar').addEventListener('click', e => {
    const b = e.target.closest('[data-mode]');
    if (!b) return;
    e.stopPropagation();
    showMode(b.dataset.mode);
  });
  hud.addEventListener('pointerdown', e => e.stopPropagation());

  // Phone: drag moves a cursor, tap clicks. Desktop uses pointer lock inside js-dos.
  dosBox.addEventListener('pointermove', e => {
    if (!ctx.isMobile || !dosCi || !dosCi.sendMouseMotion) return;
    const r = dosBox.getBoundingClientRect();
    cursor.x = Math.max(0, Math.min(r.width, e.clientX - r.left));
    cursor.y = Math.max(0, Math.min(r.height, e.clientY - r.top));
    dosCi.sendMouseMotion(cursor.x, cursor.y);
  });
  dosBox.addEventListener('pointerdown', e => {
    if (!ctx.isMobile || !dosCi || !dosCi.sendMouseButton) return;
    dosCi.sendMouseButton(0, true);
    setTimeout(() => { try { dosCi.sendMouseButton(0, false); } catch (err) {} }, 40);
  });

  function yawToward(from, to) {
    const dx = to.x - from.x, dz = to.z - from.z;
    return Math.atan2(-dx, -dz);
  }

  function leave(pause) {
    kb.classList.remove('open');
    if (document.pointerLockElement) document.exitPointerLock();
    stopDos();
    frame.src = 'about:blank';
    document.documentElement.classList.remove('sitting-pc');
    ctx.stand(!pause);
    if (pause) {
      const overlay = document.getElementById('overlay');
      if (overlay) overlay.style.display = 'flex';
    }
  }

  function enter() {
    if (!ctx.sitPose) return false;
    const eye = 1.16;
    const pose = {
      x: seatPos.x, z: seatPos.z, eye,
      yaw: yawToward(seatPos, look),
      pitch: Math.atan2(look.y - eye, Math.hypot(look.x - seatPos.x, look.z - seatPos.z)) - 0.05,
    };
    ctx.sitPose('retro-pc', pose);
    document.documentElement.classList.add('sitting-pc');
    hint.textContent = hintText();
    showMode('dos');
    renderGames();
    return true;
  }

  ctx.onKey(e => {
    if (!ctx.getSitting || ctx.getSitting() !== 'retro-pc') return false;
    if (e.target && e.target.closest && e.target.closest('input, textarea')) {
      if (e.code === 'Escape') { e.target.blur(); return true; }
      return false;
    }
    if (e.code === 'Escape') {
      if (document.pointerLockElement) return true;
      leave(true);
      return true;
    }
    if (e.code === 'KeyE' && mode !== 'web') { leave(false); return true; }
    return false;
  });

  ctx.register('retro-pc', {
    kind: 'computer', label: 'Beige PC', node: desk,
    isOn: () => ctx.getSitting && ctx.getSitting() === 'retro-pc',
    state: () => (ctx.getSitting && ctx.getSitting() === 'retro-pc') ? 'in use' : 'off',
    verb: () => (ctx.getSitting && ctx.getSitting() === 'retro-pc') ? 'Stand up' : 'Sit down',
    toggle() { if (ctx.getSitting && ctx.getSitting() === 'retro-pc') leave(); else enter(); },
  });

  ctx.extendApi({
    sitAtPc: enter,
    pcGames: () => GAMES.map(g => ({ id: g.id, title: g.title, why: g.why })),
  });
  showMode('dos');
}
