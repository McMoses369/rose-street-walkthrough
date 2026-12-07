// Consoles you plug in yourself. The picture comes from a local bridge on this PC, off unless you turn it on.
import { box, add, cyl } from './geom.js';

const BRIDGE = 'http://127.0.0.1:47832';
const CONSOLES = [
  { id: 'ps2', label: 'PS2', color: 0x141414, w: 0.32, h: 0.09, d: 0.24, note: 'PCSX2 on this PC. BIOS and games stay in consoles/bios and consoles/games.' },
  { id: 'ps1', label: 'PS1', color: 0x9a9aa0, w: 0.26, h: 0.06, d: 0.18, note: 'Room for a PS1. Same bridge, your own files.' },
  { id: 'snes', label: 'SNES', color: 0x6a6278, w: 0.22, h: 0.04, d: 0.16, note: 'Room for an SNES. Same bridge, your own files.' },
  { id: 'arcade', label: 'Arcade', color: 0x6e3030, w: 0.18, h: 0.22, d: 0.16, note: 'A small cabinet for an arcade machine on this PC.' },
];

export function bootConsoles(ctx) {
  const { THREE } = ctx;
  if (!ctx.tv || !ctx.pendingTV) return;
  const anchor = ctx.findAnchors(ctx.pendingTV, 'tv')[0];
  const a = anchor.getWorldPosition(new THREE.Vector3());

  const stand = new THREE.Group();
  stand.name = 'ConsoleStand';
  const wood = box(THREE, 0.95, 0.06, 0.42, 0x5a3a22, { roughness: 0.72 });
  stand.add(wood);
  stand.position.set(2.4, 0.03, -0.95);
  stand.rotation.y = -0.4;
  ctx.scene.add(stand);

  const held = { id: null };
  let plugged = null;
  let focused = false;
  let bridgeOn = false;
  try { bridgeOn = localStorage.getItem('rose-bridge') === '1'; } catch (e) {}
  const frame = new Image();
  let frameOk = false;
  let poll = 0;

  CONSOLES.forEach((c, i) => {
    const g = new THREE.Group();
    g.name = c.id;
    const body = box(THREE, c.w, c.h, c.d, c.color, { roughness: 0.48, metalness: 0.15 });
    g.add(body);
    add(g, box(THREE, c.w * 0.55, 0.008, 0.012, 0x222222, { roughness: 0.3 }), 0, c.h / 2 + 0.004, c.d * 0.2);
    const cable = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6),
      new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.6 }),
    );
    cable.rotation.z = Math.PI / 2;
    cable.position.set(c.w / 2 + 0.06, 0, 0);
    cable.userData.cable = c.id;
    g.add(cable);
    g.position.set(-0.34 + (i % 2) * 0.42, c.h / 2 + 0.03, (i < 2 ? -0.08 : 0.12));
    g.userData.console = c.id;
    stand.add(g);
    c.group = g;
    c.cable = cable;
  });
  stand.traverse(o => { if (o.isMesh) ctx.pickables.push(o); });
  ctx.addCollider([
    [stand.position.x - 0.5, stand.position.z - 0.28],
    [stand.position.x + 0.5, stand.position.z - 0.28],
    [stand.position.x + 0.5, stand.position.z + 0.28],
    [stand.position.x - 0.5, stand.position.z + 0.28],
  ], 'consoles');

  if (ctx.tv.remoteNode) {
    ctx.tv.remoteNode.position.set(stand.position.x + 0.42, 0.1, stand.position.z + 0.05);
    ctx.tv.remoteNode.rotation.y = -0.6;
  }

  const jack = new THREE.Group();
  const jackMesh = cyl(THREE, 0.02, 0.02, 0.04, 0xc6a15a, { metalness: 0.7, roughness: 0.3, seg: 10 });
  jackMesh.rotation.x = Math.PI / 2;
  jack.add(jackMesh);
  jack.position.set(a.x + 0.05, 0.55, a.z - 0.28);
  ctx.scene.add(jack);
  jack.traverse(o => { if (o.isMesh) ctx.pickables.push(o); });

  const plugLine = new THREE.Line(
    new THREE.BufferGeometry(),
    new THREE.LineBasicMaterial({ color: 0x1a1a1a }),
  );
  ctx.scene.add(plugLine);

  const panel = document.createElement('div');
  panel.id = 'consolePanel';
  panel.className = 'rose-ui';
  panel.style.cssText = 'position:fixed;left:16px;bottom:16px;width:min(340px,92vw);display:none;background:rgba(16,11,7,.94);border:1px solid #d8b67a;border-radius:8px;padding:12px;';
  panel.innerHTML = `
    <h2 id="conTitle" style="font:500 16px Georgia,serif;letter-spacing:.12em;margin:0 0 6px">CONSOLE</h2>
    <p id="conBody" class="note" style="margin:0 0 8px;font-size:13px;line-height:1.4"></p>
    <label style="display:flex;gap:8px;align-items:center;font-size:13px"><input id="conBridge" type="checkbox"> Enable local PC bridge</label>
    <p class="note" style="opacity:.75;font-size:12px">Off unless you check this. It only talks to 127.0.0.1 on this computer. Run tools/console-bridge/bridge.mjs there. Phones cannot run it.</p>
    <button type="button" id="conFocus" class="rose-btn">Send keys to the emulator</button>
    <button type="button" id="conClose" class="rose-btn">Close</button>`;
  document.body.appendChild(panel);
  const bridgeBox = panel.querySelector('#conBridge');
  bridgeBox.checked = bridgeOn && !ctx.isMobile;
  panel.addEventListener('pointerdown', e => e.stopPropagation());
  panel.querySelector('#conClose').addEventListener('click', e => { e.stopPropagation(); panel.style.display = 'none'; });
  panel.querySelector('#conFocus').addEventListener('click', e => { e.stopPropagation(); focused = true; ctx.tv.note('Keys go to the emulator. Esc returns them to you.'); });
  bridgeBox.addEventListener('change', () => {
    bridgeOn = bridgeBox.checked && !ctx.isMobile;
    try { localStorage.setItem('rose-bridge', bridgeOn ? '1' : '0'); } catch (e) {}
    if (!bridgeOn) stopPoll();
    else if (plugged) startPoll();
    paintMessage();
  });

  function consoleById(id) { return CONSOLES.find(c => c.id === id); }

  function showPanel(c) {
    panel.style.display = 'block';
    panel.querySelector('#conTitle').textContent = c.label;
    const phone = ctx.isMobile ? ' This console plays on a PC, with the emulator running on that computer.' : '';
    panel.querySelector('#conBody').textContent = c.note + phone + (plugged === c.id ? ' Cable is plugged into the TV.' : held.id === c.id ? ' Cable in hand. Click the gold jack on the set.' : ' Click the cable to pick it up.');
    bridgeBox.checked = bridgeOn;
    bridgeBox.disabled = !!ctx.isMobile;
  }

  function updateCable() {
    const c = plugged && consoleById(plugged);
    if (!c) { plugLine.visible = false; return; }
    const from = new THREE.Vector3();
    c.cable.getWorldPosition(from);
    const to = new THREE.Vector3();
    jack.getWorldPosition(to);
    const mid = from.clone().lerp(to, 0.5); mid.y = Math.min(from.y, to.y) - 0.15;
    const curve = new THREE.CatmullRomCurve3([from, mid, to]);
    plugLine.geometry.dispose();
    plugLine.geometry = new THREE.BufferGeometry().setFromPoints(curve.getPoints(24));
    plugLine.visible = true;
  }

  function paintMessage() {
    const c = plugged && consoleById(plugged);
    if (!c) return;
    if (ctx.isMobile) {
      ctx.tv.card(c.label, 'This console plays on a PC, with the emulator running on that computer.');
      return;
    }
    if (!bridgeOn) {
      ctx.tv.card(c.label, 'Cable is in. The bridge is off. Open the console panel and enable it only on this PC. Nothing is exposed to the internet.');
      return;
    }
    if (!frameOk) ctx.tv.card(c.label, 'Bridge on, waiting for a picture from 127.0.0.1. Start tools/console-bridge and share the emulator window.');
  }

  function startPoll() {
    stopPoll();
    if (!bridgeOn || ctx.isMobile || !plugged) return;
    const tick = () => {
      frame.src = BRIDGE + '/frame.jpg?t=' + Date.now();
    };
    frame.onload = () => { frameOk = true; };
    frame.onerror = () => { frameOk = false; paintMessage(); };
    tick();
    poll = setInterval(tick, 140);
  }
  function stopPoll() {
    if (poll) clearInterval(poll);
    poll = 0;
    frameOk = false;
  }

  ctx.anims.push({
    update() {
      if (plugged && bridgeOn && frameOk && frame.naturalWidth && ctx.tv.input() === plugged) {
        try { ctx.tv.context.drawImage(frame, 0, 0, 320, 240); ctx.tv.texture.needsUpdate = true; } catch (e) { frameOk = false; }
      }
      return true;
    },
  });

  function plug(id) {
    plugged = id;
    held.id = null;
    focused = false;
    const c = consoleById(id);
    CONSOLES.forEach(spec => {
      if (spec.input) spec.input.plugged = () => plugged === spec.id;
    });
    ctx.tv.setInput(id);
    updateCable();
    paintMessage();
    showPanel(c);
    if (bridgeOn && !ctx.isMobile) startPoll();
    ctx.emit('console', { id, plugged: true });
  }
  function unplug() {
    const id = plugged;
    plugged = null;
    focused = false;
    stopPoll();
    plugLine.visible = false;
    if (id && ctx.tv.input() === id) ctx.tv.setInput('tuner');
    ctx.emit('console', { id, plugged: false });
  }

  CONSOLES.forEach(c => {
    const spec = {
      label: c.label,
      idle: 'Plug the cable into the gold jack on the TV.',
      plugged: () => plugged === c.id,
      unplugged: 'Pick up the ' + c.label + ' cable, then click the gold jack.',
      activate() { paintMessage(); },
      deactivate() {},
      draw(cx2, w, h) {
        if (bridgeOn && frameOk && frame.naturalWidth) {
          try { cx2.drawImage(frame, 0, 0, w, h); return; } catch (e) {}
        }
        cx2.fillStyle = '#100c08'; cx2.fillRect(0, 0, w, h);
        cx2.fillStyle = '#f3e6cf'; cx2.font = '20px Georgia, serif';
        cx2.fillText(c.label, 16, 40);
        cx2.font = '14px sans-serif';
        const msg = ctx.isMobile
          ? 'This console plays on a PC only.'
          : (bridgeOn ? 'Waiting for the local bridge…' : 'Bridge is off.');
        cx2.fillText(msg, 16, 72);
      },
    };
    c.input = spec;
    ctx.tv.addInput(c.id, spec);
    ctx.register(c.id, {
      kind: 'console', label: c.label, node: c.group,
      isOn: () => plugged === c.id,
      state: () => plugged === c.id ? 'plugged in' : held.id === c.id ? 'cable in hand' : 'unplugged',
      verb: () => plugged === c.id ? 'Unplug' : held.id === c.id ? 'Cable in hand' : 'Pick up cable',
      toggle() {
        if (plugged === c.id) { unplug(); return; }
        if (held.id === c.id) { showPanel(c); return; }
        if (plugged) unplug();
        held.id = c.id;
        showPanel(c);
        ctx.tv.note(c.label + ' cable in hand. Click the gold jack on the TV.');
      },
    });
  });

  ctx.register('tvjack', {
    kind: 'jack', label: 'TV input jack', node: jack,
    isOn: () => !!plugged,
    state: () => plugged ? plugged + ' plugged in' : 'open',
    verb: () => held.id ? 'Plug in ' + held.id.toUpperCase() : plugged ? 'Unplug' : 'Input jack',
    toggle() {
      if (held.id) { plug(held.id); return; }
      if (plugged) { unplug(); return; }
      ctx.tv.note('Pick up a console cable first.');
    },
  });

  ctx.onKey((e) => {
    if (!focused || !plugged || !bridgeOn || ctx.isMobile) return false;
    if (e.code === 'Escape') { focused = false; ctx.tv.note('Keys are yours again.'); e.preventDefault(); return true; }
    fetch(BRIDGE + '/input', {
      method: 'POST', mode: 'cors',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: e.code, key: e.key, down: true }),
    }).catch(() => {});
    e.preventDefault();
    return true;
  }, (e) => {
    if (!focused || !plugged || !bridgeOn || ctx.isMobile) return false;
    fetch(BRIDGE + '/input', {
      method: 'POST', mode: 'cors',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: e.code, key: e.key, down: false }),
    }).catch(() => {});
    return true;
  });

  ctx.extendApi({
    plugConsole: (id) => { if (consoleById(id)) plug(id); },
    unplugConsole: unplug,
    consoleState: () => ({ plugged, held: held.id, bridge: bridgeOn }),
  });
  updateCable();
}
