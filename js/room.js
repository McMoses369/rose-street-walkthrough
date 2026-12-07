// Part 5 — Room details for the front room + living room.
//  * Table lamps get real pull cords: they swing and click when you pull them.
//  * Both window ACs open a control panel: power, temperature, fan speed, mode, swing louvers, sleep timer.
//    The hum follows the fan speed and each room's temperature really moves (cooling, open windows, outdoors).
//  * Windows 1, 3 and 4 open (the lower sash slides up). Open windows let in night air, crickets and moonlight,
//    and the sheers move in the breeze. Window 2 holds an AC, so it stays shut.
//  * Two ceiling fans: the living-room fan and a second one over the domino table in the front room.
//    Each has a speed chain (off / low / med / high), a light chain, a four-bulb light kit and a breeze sound.
// Settings are kept per device only (localStorage).
import { el, tap, toast, store } from './common.js';

export default function initRoom(ctx) {
  const { THREE, things, isMobile, hooks, anims, scene } = ctx;
  const live = new Set();   // things that need sound only after the visit has started
  const now = () => (ctx.AC ? ctx.AC.currentTime : 0);
  const ramp = (g, v, t = 0.5) => { if (!g || !ctx.AC) return; g.gain.cancelScheduledValues(now()); g.gain.setValueAtTime(g.gain.value, now()); g.gain.linearRampToValueAtTime(v, now() + t); };
  const wbox = o => new THREE.Box3().setFromObject(o);

  // ================================================================ shared room climate
  // Fahrenheit, because that's what Papa's AC dials said.
  const OUTSIDE = 82;
  const climate = { living: store.get('room:temp:living', 80), front: store.get('room:temp:front', 80) };
  const roomOf = (x) => (x > -0.9 ? 'living' : 'front');   // the arch between the rooms is around x = -0.9
  const acs = {}, windows = {}, fans = {};
  function feelsLike(room) { let f = climate[room]; for (const k in fans) if (fans[k].room === room && fans[k].speed) f -= [0, 1.5, 2.5, 3.5][fans[k].speed]; return f; }

  // ================================================================ 1) lamp pull cords
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xc9a14a, metalness: 1, roughness: .3 });
  const cordMat = new THREE.MeshStandardMaterial({ color: 0xc8b896, roughness: .9 });
  function pullSound() {
    if (!ctx.soundOn || !ctx.AC) return; const AC = ctx.AC;
    // the little "zip-tick" of a lamp switch chain: a short rattle and then a clack
    [0, 0.045].forEach((dt, i) => { const s = AC.createBufferSource(); s.buffer = ctx.noiseBuffer(0.025); const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = i ? 3800 : 1700; f.Q.value = 4;
      const g = AC.createGain(); g.gain.value = i ? 0.35 : 0.18; s.connect(f).connect(g).connect(ctx.master); s.start(AC.currentTime + dt); });
  }
  for (const id of ['lamp1', 'lamp2', 'lamp3', 'lamppiano']) {
    const t = things[id]; if (!t) continue;
    const shade = t.node.getObjectByName(id === 'lamppiano' ? 'LampShade_piano' : 'LampShade_' + id.slice(4));
    const sb = wbox(shade || t.node), c = sb.getCenter(new THREE.Vector3());
    // hang the cord on the side that faces the middle of the room, so you can see it
    const dir = new THREE.Vector3(-c.x * 0.3, 0, -c.z).setY(0); if (dir.lengthSq() < 1e-4) dir.set(0, 0, -1); dir.normalize();
    const r = Math.min(sb.max.x - sb.min.x, sb.max.z - sb.min.z) * (id === 'lamppiano' ? 0.32 : 0.28);
    const len = id === 'lamppiano' ? 0.12 : 0.17, top = new THREE.Vector3(c.x + dir.x * r, sb.min.y + 0.03, c.z + dir.z * r);
    const pivot = new THREE.Group(); pivot.position.copy(top);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, len, 5), cordMat); cord.position.y = -len / 2;
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.009, 10, 8), brassMat); bead.position.y = -len - 0.006;
    const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.007, 0.022, 8), brassMat); tassel.position.y = -len - 0.024;
    pivot.add(cord, bead, tassel); scene.add(pivot); t.node.attach(pivot);   // child of the lamp, so clicking the cord pulls the lamp
    [cord, bead, tassel].forEach(m => { m.castShadow = false; if (!ctx.pickables.includes(m)) ctx.pickables.push(m); });
    // damped pendulum
    let ang = 0, vel = 0; const ax = new THREE.Vector3(dir.z, 0, -dir.x);
    const q0 = pivot.quaternion.clone();
    anims.push({ update(dt) { if (Math.abs(ang) < 1e-4 && Math.abs(vel) < 1e-4) return true; vel += (-38 * ang - 2.2 * vel) * dt; ang += vel * dt;
      pivot.quaternion.copy(q0).multiply(new THREE.Quaternion().setFromAxisAngle(ax, ang)); return true; } });
    const orig = t.toggle.bind(t);
    t.toggle = (src) => { vel += 2.6; pivot.position.y -= 0.012; setTimeout(() => pivot.position.y += 0.012, 120); pullSound(); orig(src); };
    t.verb = () => (t.isOn() ? 'Pull the cord — off' : 'Pull the cord — on');
  }

  // ================================================================ 2) the window ACs
  const MODES = ['cool', 'fan', 'auto'], FAN = ['', 'low', 'med', 'high'], SLEEP = [0, 1, 2, 4, 8];
  for (const id of ['Window_AC_1', 'Window_AC_2']) {
    const t = things[id]; if (!t) continue;
    const node = t.node, body = node.getObjectByName(id + '_ApplianceWhitePlastic') || node, panelMesh = node.getObjectByName(id + '_BlackPlastic'), grille = node.getObjectByName(id + '_GreyPlastic');
    const bb = wbox(body), center = bb.getCenter(new THREE.Vector3());
    const pc = panelMesh ? wbox(panelMesh).getCenter(new THREE.Vector3()) : center.clone().add(new THREE.Vector3(-0.3, 0, 0));
    // which way the unit faces the room: the control strip sticks out on the front
    const dx = pc.x - center.x, dz = pc.z - center.z;
    const n = Math.abs(dx) > Math.abs(dz) ? new THREE.Vector3(Math.sign(dx), 0, 0) : new THREE.Vector3(0, 0, Math.sign(dz));
    const side = new THREE.Vector3(-n.z, 0, n.x);   // horizontal along the face
    const faceAt = v => (n.x ? (n.x > 0 ? bb.max.x : bb.min.x) : (n.z > 0 ? bb.max.z : bb.min.z)) + 0 * v;
    const yaw = Math.atan2(n.x, n.z);
    // LED readout on the control strip
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; const cx = cv.getContext('2d');
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const led = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.0375), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    const pb = panelMesh ? wbox(panelMesh) : bb;
    led.position.copy(pc).setY(pb.max.y - 0.05); if (n.x) led.position.x = faceAt() + n.x * 0.004; else led.position.z = faceAt() + n.z * 0.004;
    if (panelMesh) { if (n.x) led.position.x = (n.x > 0 ? pb.max.x : pb.min.x) + n.x * 0.003; else led.position.z = (n.z > 0 ? pb.max.z : pb.min.z) + n.z * 0.003; }
    led.rotation.y = yaw; scene.add(led); node.attach(led);
    // swing louvers across the top of the grille
    const gb = grille ? wbox(grille) : bb, gc = gb.getCenter(new THREE.Vector3());
    const gw = n.x ? (gb.max.z - gb.min.z) : (gb.max.x - gb.min.x);
    const louverMat = new THREE.MeshStandardMaterial({ color: 0xe6e1d6, roughness: .55 });
    const louvers = [];
    for (let i = 0; i < 4; i++) {
      const p = new THREE.Group(); const slat = new THREE.Mesh(new THREE.BoxGeometry(gw * 0.92, 0.004, 0.03), louverMat); slat.position.z = 0.012; p.add(slat);
      p.position.copy(gc).setY(gb.max.y - 0.02 - i * 0.026); const f = (n.x ? (n.x > 0 ? gb.max.x : gb.min.x) : (n.z > 0 ? gb.max.z : gb.min.z)); if (n.x) p.position.x = f + n.x * 0.004; else p.position.z = f + n.z * 0.004;
      p.rotation.order = 'YXZ'; p.rotation.y = yaw; p.rotation.x = 0.35; scene.add(p); node.attach(p); louvers.push(p); slat.castShadow = false;
    }
    const room = roomOf(center.x);
    const saved = store.get('ac:' + id, {});
    const st = { id, room, power: false, set: saved.set ?? 70, fan: saved.fan ?? 2, mode: saved.mode ?? 'cool', swing: !!saved.swing, sleep: 0, sleepEnd: 0, cooling: false, hum: null, comp: null, louverT: 0 };
    acs[id] = st;
    const save = () => store.set('ac:' + id, { set: st.set, fan: st.fan, mode: st.mode, swing: st.swing });
    function drawLED() {
      cx.fillStyle = '#0d0605'; cx.fillRect(0, 0, 128, 64);
      if (!st.power) { cx.fillStyle = '#3a0d08'; cx.font = 'bold 34px "Courier New",monospace'; cx.fillText('--', 40, 44); tex.needsUpdate = true; return; }
      cx.fillStyle = '#ff5a3c'; cx.shadowColor = '#f30'; cx.shadowBlur = 8; cx.font = 'bold 36px "Courier New",monospace';
      const showRoom = (performance.now() / 1000 % 6) > 4.5; cx.fillText(String(Math.round(showRoom ? climate[room] : st.set)).padStart(2, ' '), 14, 44);
      cx.font = 'bold 13px monospace'; cx.fillText(showRoom ? 'ROOM' : 'SET', 70, 22); cx.fillText(FAN[st.fan].toUpperCase(), 70, 38); cx.fillText(st.mode.toUpperCase() + (st.sleep ? ' z' : ''), 70, 54); cx.shadowBlur = 0; tex.needsUpdate = true;
    }
    function sound() {
      const want = st.power && ctx.soundOn && ctx.started;
      if (!want) { if (st.hum) { st.hum.stop(); st.hum = null; } if (st.comp) { st.comp.stop(); st.comp = null; } return; }
      if (!st.hum) st.hum = ctx.loopNoise(300, 0.01);
      ramp(st.hum, [0, 0.05, 0.085, 0.13][st.fan]); if (st.hum.f) st.hum.f.frequency.value = [0, 260, 380, 560][st.fan];
      if (st.cooling && !st.comp) st.comp = ctx.loopNoise(95, 0.05); else if (!st.cooling && st.comp) { st.comp.stop(); st.comp = null; }
    }
    function power(on) { st.power = on; if (!on) { st.sleep = 0; st.cooling = false; } ctx.click(0.3); sound(); drawLED(); render(); ctx.emit('ac', { id, power: on }); }
    st.apply = () => { save(); sound(); drawLED(); render(); };
    st.power_ = power; st.draw = drawLED; st.sound = sound;
    // the 3D louvers follow swing; the panel opens when you click the unit
    anims.push({ update(dt) {
      if (st.power && st.swing) { st.louverT += dt; louvers.forEach(p => p.rotation.x = 0.35 + 0.4 * Math.sin(st.louverT * 0.9)); }
      return true; } });
    t.isOn = () => st.power; t.state = () => (st.power ? `on · ${st.mode} · ${FAN[st.fan]} · set ${st.set}°` : 'off');
    t.verb = () => 'Open the controls';
    t.toggle = (src) => { if (src === 'api') power(!st.power); else openPanel(id); };
    drawLED();
  }
  // AC control panel (one panel, for whichever unit you clicked)
  let cur = null, panelOpen = false;
  const P = el('div', { class: 'rs-panel rs-ui', id: 'rsAC', hidden: true, style: 'left:calc(10px + env(safe-area-inset-left));top:calc(10px + env(safe-area-inset-top));width:min(318px,92vw);max-height:calc(100vh - 20px);overflow:auto' });
  document.body.appendChild(P);
  function openPanel(id) { cur = acs[id]; panelOpen = true; P.hidden = false; ctx.click(0.15); ctx.releaseCursor(); render(); ctx.emit('acpanel', { id, open: true }); }
  function closePanel() { if (!panelOpen) return; panelOpen = false; P.hidden = true; ctx.recapture(); ctx.emit('acpanel', { id: cur && cur.id, open: false }); }
  hooks.busy.push(() => panelOpen);
  hooks.keydown.push(e => {
    if (!panelOpen) return false;
    if (e.code === 'Escape' || e.code === 'KeyE') { closePanel(); e.preventDefault(); return true; }
    if (e.code === 'ArrowUp' || e.code === 'Equal') { setTemp(1); return true; } if (e.code === 'ArrowDown' || e.code === 'Minus') { setTemp(-1); return true; }
    if (e.code === 'KeyP') { cur.power_(!cur.power); return true; } if (e.code === 'KeyF') { cur.fan = cur.fan % 3 + 1; cur.apply(); return true; }
    return false;
  });
  function setTemp(d) { if (!cur) return; cur.set = Math.max(60, Math.min(86, cur.set + d)); ctx.click(0.08); cur.apply(); }
  function render() {
    if (!panelOpen || !cur) return; const s = cur; const rm = s.room === 'living' ? 'Living room' : 'Front room';
    const left = s.sleep ? Math.max(0, Math.ceil((s.sleepEnd - performance.now()) / 60000)) : 0;
    P.innerHTML = '';
    P.append(
      el('button', { class: 'rs-x', 'data-x': 1 }, '✕'),
      el('h3', {}, (s.id === 'Window_AC_1' ? 'Window AC 1' : 'Window AC 2') + ' · ' + rm),
      el('div', { class: 'rs-row', style: 'justify-content:space-between' },
        el('div', {}, el('div', { class: 'rs-led', 'data-led': 1 }, s.power ? s.set + '°F' : '--'), el('div', { class: 'rs-note' }, 'set temp')),
        el('div', {}, el('div', { class: 'rs-led', 'data-room': 1, style: 'color:#7fe0ff;text-shadow:0 0 6px #0af;background:#04131a' }, climate[s.room].toFixed(1) + '°'), el('div', { class: 'rs-note', 'data-feel': 1 }, 'room now · feels ' + feelsLike(s.room).toFixed(0) + '°'))),
      el('div', { class: 'rs-row' }, el('button', { 'data-pw': 1, class: s.power ? 'on' : '' }, s.power ? '⏻ ON' : '⏻ OFF'),
        el('div', { class: 'rs-dialbox' }, el('div', { class: 'rs-dial', 'data-tdial': 1, title: 'Left half: cooler · right half: warmer' }, el('i', { style: `transform:rotate(${(s.set - 73) * 9}deg)` })), 'temp'),
        el('div', { class: 'rs-dialbox' }, el('div', { class: 'rs-dial', 'data-fdial': 1, title: 'Fan speed' }, el('i', { style: `transform:rotate(${(s.fan - 2) * 60}deg)` })), 'fan ' + FAN[s.fan]),
        el('div', { style: 'display:flex;flex-direction:column;gap:4px' }, el('button', { 'data-t': 1 }, '▲ warmer'), el('button', { 'data-t': -1 }, '▼ cooler'))),
      el('div', { class: 'rs-row' }, 'Fan', ...[1, 2, 3].map(f => el('button', { 'data-fan': f, class: s.fan === f ? 'on' : '' }, FAN[f]))),
      el('div', { class: 'rs-row' }, 'Mode', ...MODES.map(m => el('button', { 'data-mode': m, class: s.mode === m ? 'on' : '' }, m))),
      el('div', { class: 'rs-row' }, el('button', { 'data-swing': 1, class: s.swing ? 'on' : '' }, '↕ Swing ' + (s.swing ? 'on' : 'off')),
        el('button', { 'data-sleep': 1, class: s.sleep ? 'on' : '' }, '☾ Sleep ' + (s.sleep ? `${s.sleep}h (${left} min left)` : 'off'))),
      el('div', { class: 'rs-note' }, s.power ? (s.cooling ? 'Compressor running — cooling the ' + rm.toLowerCase() + '.' : s.mode === 'fan' ? 'Fan only — moving air, not cooling.' : 'At set temperature — fan only until it warms up.') : 'Unit is off.'),
      el('div', { class: 'rs-note', style: 'opacity:.6' }, isMobile ? 'Tap ✕ to close.' : '↑/↓ temp · F fan · P power · Esc close'));
    const q = s2 => P.querySelector(s2);
    tap(q('[data-x]'), closePanel); tap(q('[data-pw]'), () => s.power_(!s.power));
    P.querySelectorAll('[data-t]').forEach(b => tap(b, () => setTemp(+b.dataset.t)));
    tap(q('[data-tdial]'), e => { const r = e.currentTarget.getBoundingClientRect(); setTemp(e.clientX < r.left + r.width / 2 ? -1 : 1); });
    tap(q('[data-fdial]'), () => { s.fan = s.fan % 3 + 1; ctx.click(0.1); s.apply(); });
    P.querySelectorAll('[data-fan]').forEach(b => tap(b, () => { s.fan = +b.dataset.fan; ctx.click(0.1); s.apply(); }));
    P.querySelectorAll('[data-mode]').forEach(b => tap(b, () => { s.mode = b.dataset.mode; ctx.click(0.1); s.apply(); }));
    tap(q('[data-swing]'), () => { s.swing = !s.swing; ctx.click(0.1); s.apply(); });
    tap(q('[data-sleep]'), () => { if (!s.power) s.power_(true); const i = (SLEEP.indexOf(s.sleep) + 1) % SLEEP.length; s.sleep = SLEEP[i]; s.sleepEnd = performance.now() + s.sleep * 3600e3; ctx.click(0.1); s.apply(); });
  }

  // ================================================================ 3) windows that open
  const glassMats = [];
  const night = { snd: null, crickets: null, timer: 0 };
  for (const n of [1, 3, 4]) {
    const win = ctx.byName('Window_' + n), glass = ctx.byName('Window_' + n + '_WindowGlass'), wood = ctx.byName('Window_' + n + '_WindowWood');
    if (!win || !glass || !wood) continue;
    ctx.renderer.localClippingEnabled = true;
    const gb = wbox(glass), wb = wbox(wood);
    const alongZ = (gb.max.z - gb.min.z) > (gb.max.x - gb.min.x);
    const W = alongZ ? gb.max.z - gb.min.z : gb.max.x - gb.min.x, H = gb.max.y - gb.min.y, y0 = gb.min.y, c = gb.getCenter(new THREE.Vector3());
    const inward = alongZ ? new THREE.Vector3(c.x > 0 ? -1 : 1, 0, 0) : new THREE.Vector3(0, 0, c.z > 0 ? -1 : 1);
    // own copy of the glass material, clipped below the moving sash
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -y0 + 0.001);
    glass.material = glass.material.clone(); glass.material.clippingPlanes = [plane]; glassMats.push(glass.material);
    // lower sash: a painted wooden frame that slides up in front of the top pane
    const woodMat = wood.material, sashH = H / 2 + 0.02, rail = 0.035;
    const sash = new THREE.Group(), mk = (w, h, x, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.03), woodMat); m.position.set(x, y, 0); m.castShadow = false; sash.add(m); return m; };
    mk(W, rail, 0, rail / 2); mk(W, rail * 0.8, 0, sashH - rail * 0.4); mk(rail * 0.8, sashH, -W / 2 + rail * 0.4, sashH / 2); mk(rail * 0.8, sashH, W / 2 - rail * 0.4, sashH / 2);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.012, 0.02), brassMat); handle.position.set(0, rail * 0.3, 0.025); sash.add(handle);
    const base = c.clone().setY(y0).addScaledVector(inward, (alongZ ? (wb.max.x - wb.min.x) : (wb.max.z - wb.min.z)) * 0.25 + 0.012);
    sash.position.copy(base); sash.rotation.y = Math.atan2(inward.x, inward.z); scene.add(sash); win.attach(sash);
    const sashBase = sash.position.clone();
    // moonlight that comes in when it's open (desktop; phones skip the extra light)
    let moon = null; if (!isMobile) { moon = new THREE.PointLight(0x9fb4ff, 0, 4.5, 2); moon.position.copy(c).addScaledVector(inward, 0.5).setY(y0 + H * 0.4); moon.castShadow = false; scene.add(moon); }
    const sheers = [], curtains = ctx.byName('Curtains_Window_' + n);
    if (curtains) curtains.children.forEach(ch => { if (ch.userData.role === 'sheer') sheers.push({ o: ch, p: ch.position.clone(), r: ch.rotation.y }); });
    const w = { n, open: 0, target: 0, room: roomOf(c.x), sash, plane, sheers, moon, inward, t: Math.random() * 10 };
    windows[n] = w;
    ctx.registerThing('window_' + n, { kind: 'window', label: 'Window ' + n, node: win, isOn: () => w.target > 0, state: () => (w.target > 0 ? 'open' : 'closed'),
      verb: () => (w.target > 0 ? 'Close the window' : 'Open the window'),
      toggle() { w.target = w.target > 0 ? 0 : 1; slideSound(); ctx.emit('window', { id: n, open: w.target > 0 }); nightAir(); } });
    anims.push({ update(dt) {
      if (Math.abs(w.open - w.target) > 1e-3) { w.open += Math.sign(w.target - w.open) * Math.min(Math.abs(w.target - w.open), dt / 1.4);
        const lift = w.open * (H / 2 - 0.02); sash.position.y = sashBase.y + lift; plane.constant = -(y0 + lift) + 0.001; if (moon) moon.intensity = w.open * 0.9; ctx.shadowRefresh(); }
      if (w.open > 0.02 && sheers.length) { w.t += dt; const breeze = w.open * (0.012 + 0.01 * Math.sin(w.t * 0.37));
        sheers.forEach((s, i) => { s.o.position.copy(s.p).addScaledVector(inward, breeze * (1 + Math.sin(w.t * 1.3 + i * 2.1))); s.o.rotation.y = s.r + breeze * 0.6 * Math.sin(w.t * 0.9 + i); }); }
      return true; } });
  }
  function slideSound() {
    if (!ctx.soundOn || !ctx.AC) return; const AC = ctx.AC, s = AC.createBufferSource(); s.buffer = ctx.noiseBuffer(0.9, true); const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 1.4;
    const g = AC.createGain(); g.gain.setValueAtTime(0, AC.currentTime); g.gain.linearRampToValueAtTime(0.22, AC.currentTime + 0.1); g.gain.linearRampToValueAtTime(0, AC.currentTime + 0.9); s.connect(f).connect(g).connect(ctx.master); s.start();
  }
  // night air through open windows: soft wind plus crickets, louder the more windows are open
  function nightAir() {
    const open = Object.values(windows).reduce((a, w) => a + (w.target > 0 ? 1 : 0), 0), want = open > 0 && ctx.soundOn && ctx.started;
    if (!want) { if (night.snd) { night.snd.stop(); night.snd = null; } clearInterval(night.timer); night.timer = 0; return; }
    if (!night.snd) night.snd = ctx.loopNoise(700, 0.02, true);
    ramp(night.snd, 0.025 + 0.02 * open, 1.2);
    if (!night.timer) night.timer = setInterval(() => { if (ctx.soundOn) cricket(Object.values(windows).filter(w => w.target > 0).length); }, 900);
  }
  function cricket(open) {
    if (!open || !ctx.AC || Math.random() < 0.25) return; const AC = ctx.AC, t0 = AC.currentTime + Math.random() * 0.4, o = AC.createOscillator(), g = AC.createGain();
    o.frequency.value = 4300 + Math.random() * 500; g.gain.value = 0; o.connect(g).connect(ctx.master);
    const v = 0.006 + 0.004 * open; for (let k = 0; k < 3; k++) { const a = t0 + k * 0.07; g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(v, a + 0.012); g.gain.linearRampToValueAtTime(0, a + 0.05); }
    o.start(t0); o.stop(t0 + 0.3);
  }

  // ================================================================ 4) two ceiling fans
  const fan1 = things.fan;
  if (fan1) {
    const proto = fan1.node;
    // second fan over the domino table in the front room (the model only has the living-room one)
    const dom = ctx.byName('Domino_table'), dpos = dom ? wbox(dom).getCenter(new THREE.Vector3()) : new THREE.Vector3(-3.48, 0, -0.84);
    const fan2Node = proto.clone(true); fan2Node.name = 'CeilingFan_2'; fan2Node.userData = { id: 'fan2', label: 'Ceiling fan (front room)' };
    proto.updateMatrixWorld(true); const wp = proto.getWorldPosition(new THREE.Vector3());
    fan2Node.position.set(dpos.x, wp.y, dpos.z); scene.add(fan2Node); fan2Node.updateMatrixWorld(true);
    setupFan('fan', proto, 'Ceiling fan (living room)', fan1);
    setupFan('fan2', fan2Node, 'Ceiling fan (front room)', null);
  }
  function setupFan(id, node, label, existing) {
    const blades = node.getObjectByName('FanBlades'), bowl = node.getObjectByName('CeilingFan_FrostedGlass');
    const bladeY = blades ? wbox(blades).min.y : wbox(node).min.y + 0.1;
    const cx = node.getWorldPosition(new THREE.Vector3());
    if (bowl) bowl.visible = false;   // the single bowl becomes a four-bulb light kit
    const kit = new THREE.Group(); kit.position.set(cx.x, bladeY - 0.02, cx.z); scene.add(kit);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.09, 20), brassMat); hub.position.y = -0.045; kit.add(hub);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), brassMat); cap.position.y = -0.1; kit.add(cap);
    const glassMat = new THREE.MeshStandardMaterial({ color: 0xf3ead8, roughness: .35, transparent: true, opacity: .82, emissive: new THREE.Color(1, .82, .55), emissiveIntensity: 0, side: THREE.DoubleSide });
    const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff6e0, emissive: new THREE.Color(1, .85, .6), emissiveIntensity: 0 });
    // tulip shade, bell opening down
    const pts = []; for (let i = 0; i <= 10; i++) { const a = i / 10; pts.push(new THREE.Vector2(0.018 + 0.05 * Math.sin(a * 1.45) + 0.008 * a * a, -a * 0.085)); }
    const tulip = new THREE.LatheGeometry(pts, 18);
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + Math.PI / 4, arm = new THREE.Group(); arm.rotation.y = a; kit.add(arm);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.13, 6), brassMat); rod.rotation.z = Math.PI / 2; rod.position.set(0.09, -0.06, 0); arm.add(rod);
      const elbow = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.04, 6), brassMat); elbow.position.set(0.155, -0.08, 0); arm.add(elbow);
      const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.016, 0.025, 12), brassMat); socket.position.set(0.155, -0.105, 0); arm.add(socket);
      const shade = new THREE.Mesh(tulip, glassMat); shade.position.set(0.155, -0.112, 0); arm.add(shade);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 8), bulbMat); bulb.position.set(0.155, -0.14, 0); arm.add(bulb);
    }
    kit.traverse(o => { if (o.isMesh) o.castShadow = false; });
    const light = new THREE.PointLight(0xffd9a8, 0, 0, 2); light.position.y = -0.16; light.castShadow = false; kit.add(light);
    // two pull chains: speed and light
    const chains = {};
    for (const [k, dx] of [['speed', 0.03], ['light', -0.03]]) {
      const p = new THREE.Group(); p.position.set(dx, -0.12, 0); kit.add(p);
      const len = 0.24, ch = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0018, len, 4), brassMat); ch.position.y = -len / 2; p.add(ch);
      const pull = new THREE.Mesh(k === 'light' ? new THREE.SphereGeometry(0.014, 10, 8) : new THREE.CylinderGeometry(0.008, 0.012, 0.035, 10), k === 'light' ? new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: .4 }) : brassMat);
      pull.position.y = -len - 0.015; p.add(pull);
      // a slightly fatter invisible grab target so the chain is easy to click/tap from the floor
      const grab = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, len + 0.04, 6), new THREE.MeshBasicMaterial({ visible: false })); grab.position.y = -len / 2 - 0.02; p.add(grab);
      chains[k] = { p, ang: 0, vel: 0 };
    }
    node.attach(kit);   // the kit is part of the fan, so clicking the fan body still works
    const room = roomOf(cx.x);
    const f = { id, room, speed: 0, rot: 0, light: false, snd: null };
    fans[id] = f;
    function fanSound() {
      const want = f.speed > 0 && ctx.soundOn && ctx.started;
      if (!want) { if (f.snd) { f.snd.stop(); f.snd = null; } return; }
      if (!f.snd) f.snd = ctx.loopNoise(220, 0.01, true);
      ramp(f.snd, [0, 0.03, 0.05, 0.08][f.speed]);
    }
    f.sound = fanSound;
    const chainPull = (c) => { c.vel += 3.2; pullSound(); };
    function setSpeed(s) { f.speed = s; chainPull(chains.speed); fanSound(); ctx.emit('fan', { id, speed: FAN[s] || 'off' }); }
    function setLight(on) { f.light = on; chainPull(chains.light); light.intensity = on ? 7 : 0; glassMat.emissiveIntensity = on ? 0.9 : 0; bulbMat.emissiveIntensity = on ? 5 : 0; ctx.shadowRefresh(); ctx.emit('fan', { id, light: on }); }
    anims.push({ update(dt) {
      const target = [0, 2.6, 4.6, 7.2][f.speed]; f.rot += (target - f.rot) * Math.min(1, dt * 0.7); if (blades && f.rot > 0.01) blades.rotation.y += f.rot * dt;
      for (const k in chains) { const c = chains[k]; if (Math.abs(c.ang) < 1e-4 && Math.abs(c.vel) < 1e-4 && f.rot < 0.3) continue;
        // chains wobble a little in the fan's own draft
        c.vel += (-30 * c.ang - 1.8 * c.vel + (f.rot > 0.3 ? Math.sin(performance.now() / 260 + (k === 'light' ? 1 : 0)) * f.rot * 0.05 : 0)) * dt; c.ang += c.vel * dt; c.p.rotation.z = c.ang; c.p.rotation.x = c.ang * 0.4; }
      return true; } });
    const speedThing = {
      kind: 'fan', label, node, isOn: () => f.speed > 0, state: () => (f.speed ? FAN[f.speed] : 'off') + (f.light ? ' · light on' : ''),
      verb: () => 'Pull the fan chain — ' + (FAN[(f.speed + 1) % 4] || 'off'),
      toggle() { setSpeed((f.speed + 1) % 4); },
    };
    if (existing) { Object.assign(existing, speedThing); existing.label = label; } else ctx.registerThing(id, speedThing);
    // the light chain is its own thing so you can pull it separately
    ctx.registerThing(id + '_light', { kind: 'light', label: label.replace('Ceiling fan', 'Fan light'), node: chains.light.p, isOn: () => f.light, state: () => (f.light ? 'on' : 'off'),
      verb: () => (f.light ? 'Pull the light chain — off' : 'Pull the light chain — on'), toggle() { setLight(!f.light); } });
    f.setSpeed = setSpeed; f.setLight = setLight;
  }

  // ================================================================ climate tick (1 s)
  let saveT = 0;
  setInterval(() => {
    for (const room of ['living', 'front']) {
      let T = climate[room];
      const openW = Object.values(windows).filter(w => w.room === room).reduce((a, w) => a + w.open, 0);
      T += (OUTSIDE - T) * (0.0015 + 0.004 * openW);            // the house drifts toward the weather; open windows faster
      for (const s of Object.values(acs)) {
        if (s.room !== room || !s.power) continue;
        if (s.sleep && performance.now() > s.sleepEnd) { s.power_(false); toast((s.id === 'Window_AC_1' ? 'Window AC 1' : 'Window AC 2') + ': sleep timer finished, unit off'); continue; }
        const wantCool = s.mode === 'cool' ? T > s.set - 0.5 : s.mode === 'auto' ? (s.cooling ? T > s.set - 0.5 : T > s.set + 1) : false;
        if (wantCool !== s.cooling) { s.cooling = wantCool; s.sound(); }
        if (s.cooling) T -= [0, 0.035, 0.055, 0.08][s.fan] * (openW > 0 ? 0.5 : 1);
      }
      climate[room] = Math.round(Math.max(58, Math.min(95, T)) * 1000) / 1000;
    }
    Object.values(acs).forEach(s => s.draw());
    if (panelOpen && cur) { // refresh just the live readouts (rebuilding would yank buttons from under the pointer)
      const q = k => P.querySelector(k), r = q('[data-room]'), f = q('[data-feel]'), sl = q('[data-sleep]');
      if (r) r.textContent = climate[cur.room].toFixed(1) + '°'; if (f) f.textContent = 'room now · feels ' + feelsLike(cur.room).toFixed(0) + '°';
      if (sl && cur.sleep) sl.textContent = '☾ Sleep ' + cur.sleep + 'h (' + Math.max(0, Math.ceil((cur.sleepEnd - performance.now()) / 60000)) + ' min left)'; }
    if (++saveT % 15 === 0) { store.set('room:temp:living', climate.living); store.set('room:temp:front', climate.front); }
  }, 1000);
  // sounds that were waiting for the first click / for sound to come back on
  ctx.api.on && ctx.api.on('start', () => { Object.values(acs).forEach(s => s.sound()); Object.values(fans).forEach(f => f.sound()); nightAir(); });
  let lastSound = ctx.soundOn;
  setInterval(() => { if (ctx.soundOn !== lastSound || ctx.started && !live.has('go')) { lastSound = ctx.soundOn; if (ctx.started) live.add('go'); Object.values(acs).forEach(s => s.sound()); Object.values(fans).forEach(f => f.sound()); nightAir(); } }, 700);

  // ---------------------------------------------------------------- API for automation / tests
  Object.assign(ctx.api, {
    roomTemp: (room) => (room ? climate[room] : { ...climate }),
    ac: (id, opts) => { const s = acs[id]; if (!s) return null; if (opts) { if ('power' in opts && !!opts.power !== s.power) s.power_(!!opts.power); for (const k of ['set', 'fan', 'mode', 'swing']) if (k in opts) s[k] = opts[k]; if ('sleep' in opts) { s.sleep = opts.sleep; s.sleepEnd = performance.now() + s.sleep * 3600e3; } s.apply(); }
      return { power: s.power, set: s.set, fan: FAN[s.fan], mode: s.mode, swing: s.swing, sleep: s.sleep, cooling: s.cooling, room: climate[s.room] }; },
    acPanel: (id) => { if (id) openPanel(id); else closePanel(); return panelOpen; },
    fan: (id, opts) => { const f = fans[id]; if (!f) return null; if (opts) { if ('speed' in opts) { const s = typeof opts.speed === 'number' ? opts.speed : Math.max(0, FAN.indexOf(opts.speed)); f.setSpeed(s); } if ('light' in opts) f.setLight(!!opts.light); }
      return { speed: FAN[f.speed] || 'off', light: f.light }; },
    window: (n, open) => { const w = windows[n]; if (!w) return null; if (open != null && (w.target > 0) !== !!open) ctx.api.interact('window_' + n); return w.target > 0 ? 'open' : 'closed'; },
  });
  return { acs, windows, fans, climate };
}
