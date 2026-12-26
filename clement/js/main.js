// Clements St walk-through: renderer, sky, light, post-processing, controls, sound and the Jarvis/N.O.V.A. API.
import { THREE, Kit } from './kit.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { makeMaterials } from './materials.js';
import { buildHouse, houseGround, inHouse, H, WING, PORCH, UP, stairY, upstairsAt } from './house.js';
import { createPC, PCW, PCH } from './pc.js';
import { createEditor } from './editor.js';
import { createAssistant } from './assistant.js';
import { buildSite, siteGround, SITE } from './site.js';
import { buildYard, yardGround } from './yard.js';
import { buildPlants, TREES } from './plants.js';

const Q = new URLSearchParams(location.search);
const isMobile = Q.has('desktop') ? false : (Q.has('mobile') || /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) || (matchMedia('(pointer:coarse)').matches && !matchMedia('(pointer:fine)').matches));
document.documentElement.classList.toggle('mobile', isMobile);
const LOW = isMobile && !Q.has('hq'), EYE = 1.65;
const setStatus = t => { const g = document.getElementById('go'); if (g) g.textContent = t; };
const nextFrame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));

// ------------------------------------------------------------ renderer / scene
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: Q.has('capture') });
let PR = Math.min(devicePixelRatio, parseFloat(Q.get('pr') || (LOW ? '1.5' : '1.5')));
renderer.setPixelRatio(PR); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; const EXPO = parseFloat(Q.get('exposure') || '0.66'); renderer.toneMappingExposure = EXPO; let indoor = 0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcad9e6, 60, 240);
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, .05, 1500);
const rig = new THREE.Group(); rig.add(camera); scene.add(rig);

// sun: a November afternoon from the south-west, behind you as you face the house from the street
const SUN = new THREE.Vector3(-.62, .56, .55).normalize();
const sky = new Sky(); sky.scale.setScalar(1200); const su = sky.material.uniforms;
su.turbidity.value = 3.2; su.rayleigh.value = 1.25; su.mieCoefficient.value = .004; su.mieDirectionalG.value = .85; su.sunPosition.value.copy(SUN); scene.add(sky);
const pmrem = new THREE.PMREMGenerator(renderer);
{ const s2 = new THREE.Scene(), sk2 = new Sky(); sk2.scale.setScalar(1000); for (const key of Object.keys(su)) sk2.material.uniforms[key].value = su[key].value; s2.add(sk2);
  s2.add(new THREE.Mesh(new THREE.CircleGeometry(900, 24).rotateX(-Math.PI / 2).translate(0, -2, 0), new THREE.MeshBasicMaterial({ color: 0x3a4a2a })));   // a green ground in the reflections
  scene.environment = pmrem.fromScene(s2, .02).texture; scene.environmentIntensity = .5; }
const hemi = new THREE.HemisphereLight(0xc4dcf4, 0x6a7448, 1.05); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff0d8, 3.2);
const SC = new THREE.Vector3(2, 0, -11);   // shadow box centre: the lot
sun.position.copy(SUN).multiplyScalar(80).add(SC); sun.target.position.copy(SC); scene.add(sun, sun.target);
sun.castShadow = true; { const s = LOW ? 2048 : 4096; sun.shadow.mapSize.set(s, s); }
Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 34, bottom: -34, near: 20, far: 160 }); sun.shadow.camera.updateProjectionMatrix();
sun.shadow.bias = -.0003; sun.shadow.normalBias = .035;
let shadowsOn = !Q.has('noshadows');

// ------------------------------------------------------------ build
const things = {}, pickables = [], anims = [];
const toastEl = document.getElementById('toast'); let toastT = 0;
function toast(m, ms = 3400) { toastEl.textContent = m; toastEl.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('show'), ms); }
function thing(id, label, node, { verb, toggle, isOn = () => false, state }) { things[id] = { id, label, node, verb, toggle, isOn, state: state || (() => isOn() ? 'open' : 'closed') }; node.traverse(o => { if (o.isMesh) { o.userData.thing = id; pickables.push(o); } }); return things[id]; }
function unthing(id) { const t = things[id]; if (!t) return; for (let i = pickables.length - 1; i >= 0; i--) if (pickables[i].userData.thing === id) pickables.splice(i, 1); delete things[id]; }
const sfx = {};
const k = new Kit(scene, { low: LOW });
setStatus('PAINTING…'); await nextFrame();
const M = makeMaterials({ low: LOW, ultra: !LOW && !Q.has('tex512') });
k.noShadow = new Set([M.gravel, M.concrete, M.asphalt, M.curb, M.crawl, M.mulch, M.lattice, M.interiors[0], M.interiors[1], M.interiors[2], M.interiors[3], M.glass, M.screen, M.lace]);
const ctx = { k, M, scene, low: LOW, things, pickables, anims, thing, toast, sfx, plantRequests: [], noGrass: [] };
setStatus('BUILDING THE HOUSE…'); await nextFrame();
buildHouse(ctx);
setStatus('LAYING OUT THE YARD…'); await nextFrame();
buildSite(ctx, TREES);
buildYard(ctx);
setStatus('PLANTING…'); await nextFrame();
const windUpdate = buildPlants(ctx);
const staticMeshes = k.flush();
// clouds
{ const t = M.T.clouds; t.repeat.set(3, 1); const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 16, 0, Math.PI * 2, 0, Math.PI * .5), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: false, side: THREE.BackSide, opacity: .9 }));
  dome.renderOrder = -1; scene.add(dome); anims.push(dt => { t.offset.x += dt * .0016; return false; }); }
const colliders = k.colliders;
function setShadows(on) { shadowsOn = on; sun.castShadow = on; renderer.shadowMap.needsUpdate = true; scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => m.needsUpdate = true); }); }
renderer.shadowMap.needsUpdate = true;
const baseGround = (x, z) => { const h = houseGround(x, z); if (h !== null) return h; const y = yardGround(x, z); return y !== null ? y : siteGround(x, z); };
let editor = null, level = 0;   // 0 = ground floor, 1 = upstairs (the stair in the den switches between them)
const groundAt = (x, z) => { const s = stairY(x, z); if (s !== null) return s; if (level === 1 && upstairsAt(x, z)) return UP.F2; return editor ? editor.groundAt(x, z) : baseGround(x, z); };

// ------------------------------------------------------------ post: ambient occlusion on desktop (contact shadows under eaves, in the porch, at the ground)
let composer = null, gtao = null; const foliage = []; scene.traverse(o => { if (o.userData.foliage) foliage.push(o); });
const wantAO = Q.has('ao') ? Q.get('ao') !== '0' : !isMobile;
if (wantAO) {
  try {
    const rt = new THREE.WebGLRenderTarget(innerWidth * PR, innerHeight * PR, { type: THREE.HalfFloatType, samples: 4 });
    composer = new EffectComposer(renderer, rt); composer.setPixelRatio(PR); composer.setSize(innerWidth, innerHeight);
    composer.addPass(new RenderPass(scene, camera));
    gtao = new GTAOPass(scene, camera, innerWidth, innerHeight);
    gtao.updateGtaoMaterial({ radius: .6, distanceExponent: 1.4, thickness: 1.2, scale: 1.1, samples: 12, distanceFallOff: 1 });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 12 });
    gtao.blendIntensity = .85;
    // leaf cards would show up as solid squares in the AO normal pass, so hide them for it
    const orig = gtao.render.bind(gtao); gtao.render = (...a) => { foliage.forEach(o => o.visible = false); sky.visible = false; orig(...a); foliage.forEach(o => o.visible = true); sky.visible = true; };
    composer.addPass(gtao); composer.addPass(new OutputPass());
  } catch (e) { console.warn('[clement-street] AO off:', e); composer = null; }
}

// ------------------------------------------------------------ audio (all synthesized: breeze, birds, gate + door sounds)
let AC = null, master = null, soundOn = true, ambient = null;
function audio() { if (!AC) { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = .7; master.connect(AC.destination); }
  if (AC.state !== 'running') AC.resume(); if (!AC._u) { AC._u = 1; try { const b = AC.createBuffer(1, 1, 22050), s = AC.createBufferSource(); s.buffer = b; s.connect(AC.destination); s.start(0); } catch (e) {} } return AC; }
function noise(sec) { const b = AC.createBuffer(1, AC.sampleRate * sec, AC.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = (l + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.5; } return b; }
function startAmbient() {
  if (ambient) return; audio(); const s = AC.createBufferSource(); s.buffer = noise(4); s.loop = true; const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500; const g = AC.createGain(); g.gain.value = 0;
  s.connect(f).connect(g).connect(master); s.start(); g.gain.linearRampToValueAtTime(.22, AC.currentTime + 2);
  const lfo = AC.createOscillator(), lg = AC.createGain(); lfo.frequency.value = .07; lg.gain.value = .1; lfo.connect(lg).connect(g.gain); lfo.start();
  const chirp = () => { if (soundOn && AC) { const t = AC.currentTime, n = 2 + (Math.random() * 4 | 0), base = 2600 + Math.random() * 1800;
      for (let i = 0; i < n; i++) { const o = AC.createOscillator(), og = AC.createGain(), p = AC.createStereoPanner ? AC.createStereoPanner() : null, t0 = t + i * (.09 + Math.random() * .05);
        o.frequency.setValueAtTime(base, t0); o.frequency.exponentialRampToValueAtTime(base * (1.2 + Math.random() * .5), t0 + .06); og.gain.setValueAtTime(0, t0); og.gain.linearRampToValueAtTime(.05, t0 + .01); og.gain.exponentialRampToValueAtTime(.0005, t0 + .08);
        if (p) { p.pan.value = Math.random() * 2 - 1; o.connect(og).connect(p).connect(master); } else o.connect(og).connect(master); o.start(t0); o.stop(t0 + .1); } }
    setTimeout(chirp, 1500 + Math.random() * 5000); };
  chirp(); ambient = { g };
}
function setSound(on) { soundOn = on; audio(); master.gain.linearRampToValueAtTime(on ? .7 : 0, AC.currentTime + .2); if (on) startAmbient(); syncSoundBtn(); }
function burst(freq, dur, gain, type = 'bandpass', q = 4) { if (!soundOn) return; audio(); const s = AC.createBufferSource(); s.buffer = noise(dur + .05); const f = AC.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = AC.createGain(); const t = AC.currentTime; g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f).connect(g).connect(master); s.start(); }
function tone(f0, f1, dur, gain, type = 'sawtooth') { if (!soundOn) return; audio(); const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .05); g.gain.linearRampToValueAtTime(0, t + dur); const lp = AC.createBiquadFilter(); lp.frequency.value = 1400; o.connect(lp).connect(g).connect(master); o.start(); o.stop(t + dur + .05); }
sfx.latch = () => { burst(2400, .06, .5); setTimeout(() => burst(900, .12, .25), 60); };
sfx.creak = () => { tone(380, 520, .5, .05); burst(1800, .08, .3); };
sfx.knock = () => [0, 180, 360].forEach(d => setTimeout(() => burst(260, .1, 1.2, 'lowpass', 1), d));
sfx.click = () => burst(3800, .025, .25, 'highpass', 1);
sfx.thud = () => { tone(180, 60, .35, .08, 'square'); };
sfx.chime = () => { if (!soundOn) return; audio(); [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => { const o = AC.createOscillator(), g2 = AC.createGain(), t = AC.currentTime; o.type = 'triangle'; o.frequency.value = f; g2.gain.setValueAtTime(0, t); g2.gain.linearRampToValueAtTime(.06, t + .03); g2.gain.exponentialRampToValueAtTime(.0005, t + 1.4); o.connect(g2).connect(master); o.start(); o.stop(t + 1.5); }, i * 140)); };
sfx.ironGate = () => { burst(3200, .5, .25, 'bandpass', 18); tone(700, 980, .8, .03, 'square'); setTimeout(() => burst(1400, .15, .5), 750); };

// ------------------------------------------------------------ API (same shape as Rose Street, for Jarvis / N.O.V.A.)
const listeners = {};
function emit(type, data = {}) { (listeners[type] || []).concat(listeners['*'] || []).forEach(fn => { try { fn({ type, ...data }); } catch (e) {} });
  try { const msg = { source: 'clement-street', type, ...data }; if (window.parent !== window) window.parent.postMessage(msg, '*'); if (window.opener) window.opener.postMessage(msg, '*'); } catch (e) {} }
let yaw = THREE.MathUtils.degToRad(parseFloat(Q.get('yaw') || '8')), pitch = parseFloat(Q.get('pitch') || '0.08');
const api = {
  on(t, fn) { (listeners[t] ||= []).push(fn); }, list() { return Object.values(things).map(t => ({ id: t.id, kind: 'interactable', label: t.label, state: t.state() })); },
  interact(id, source = 'api') { const t = things[id]; if (!t) return false; t.toggle(source); emit('interact', { id, label: t.label, state: t.state(), source }); return t.state(); },
  teleport(x, z, yawDeg = 0) { rig.position.set(x, 0, z); yaw = THREE.MathUtils.degToRad(yawDeg); applyLook(); }, pose() { return { x: +rig.position.x.toFixed(2), z: +rig.position.z.toFixed(2), yawDeg: +THREE.MathUtils.radToDeg(yaw).toFixed(1) }; },
  stats() { return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, textures: renderer.info.memory.textures, ao: !!composer }; },
  layout: { get: () => JSON.parse(JSON.stringify(editor.items())), set: list => editor.setItems(list), reset: () => editor.reset(), build: on => on ? enterBuild() : exitBuild() },
  computer: { open: app => pc.open(app), state: () => ({ power: pc.power, sitting: mode === 'pc' }), stand: () => exitPC() },
  site: { address: '1013 Clements St, Lake Charles, LA 70601', lat: 30.228822, lon: -93.206893, faces: 'south', block: { south: 'Clements St', west: 'Bank St', east: 'Louisiana Ave', north: 'S Division St' } },
};
window.clementStreet = api; if (Q.has('debug')) Object.assign(window, { __scene: scene, __camera: camera, __THREE: THREE });
window.addEventListener('message', ev => { const m = ev.data; if (!m || m.target !== 'clement-street') return; let r = null;
  if (m.cmd === 'list') r = api.list(); else if (m.cmd === 'interact') r = api.interact(m.id, 'postMessage'); else if (m.cmd === 'teleport') r = api.teleport(m.x, m.z, m.yawDeg); else if (m.cmd === 'pose') r = api.pose();
  try { ev.source && ev.source.postMessage({ source: 'clement-street', type: 'reply', cmd: m.cmd, reqId: m.reqId, result: r }, '*'); } catch (e) {} });

// ------------------------------------------------------------ the computer + build mode
let mode = 'walk', pcCtx = null, walkFov = 70, editorCapture = false;
const pc = createPC({ sfx, onExit: () => exitPC() });
const pcKeys = document.getElementById('pcKeys'), bExit = document.getElementById('bExit'), bBuild = document.getElementById('bBuild'), modeTip = document.getElementById('modeTip');
editor = createEditor({ scene, M, camera, dom: renderer.domElement, colliders, baseGround, toast, isMobile, thing, unthing, pcScreenMat: pc.screenMat,
  standY: () => groundAt(rig.position.x, rig.position.z), onChange: () => { renderer.shadowMap.needsUpdate = true; if (editor) emit('layout', { count: editor.items().length }); },
  onUsePC: (it, group) => enterPC(group), exit: () => exitBuild() });
// the live builder: talk or type while you walk
for (const [k, v] of Object.entries(M)) if (v && v.isMaterial && !v.name) v.name = k;
let assistant = null;
try { assistant = createAssistant({ scene, camera, editor, M, toast, isMobile, groundAt: (x, z) => groundAt(x, z), level: () => level, changed: () => { renderer.shadowMap.needsUpdate = true; },
  refocus: () => { if (!isMobile && mode === 'walk' && started) renderer.domElement.requestPointerLock?.(); },
  snap: () => { try { if (composer && (!gtao || gtao.enabled)) composer.render(0); else renderer.render(scene, camera); const src = renderer.domElement, c = document.createElement('canvas'), k = Math.min(1, 768 / src.width);
    c.width = src.width * k; c.height = src.height * k; c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .75); } catch (e) { return null; } } });
  api.builder = { say: t => assistant.run(t) }; } catch (e) { console.warn('[clement-street] builder off:', e); }
const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
function pcFov() { const d = pcCtx.d, aspect = camera.aspect; const vH = 2 * Math.atan(.17 / d), vW = 2 * Math.atan(Math.tan(Math.atan(.21 / d)) / aspect); return THREE.MathUtils.radToDeg(Math.max(vH, vW)); }
function enterPC(group) { if (mode !== 'walk') return; const scr = group.userData.screen; scr.updateWorldMatrix(true, false);
  const c = new THREE.Vector3().setFromMatrixPosition(scr.matrixWorld), n = new THREE.Vector3(0, 0, 1).applyQuaternion(group.getWorldQuaternion(new THREE.Quaternion())), d = .5;
  pcCtx = { scr, d, t: 0, dir: 1, from: { x: rig.position.x, z: rig.position.z, yaw, pitch, eye: eyeY, fov: camera.fov }, to: { x: c.x + n.x * d, z: c.z + n.z * d, yaw: Math.atan2(n.x, n.z), pitch: 0, eye: c.y } };
  // shortest turn
  while (pcCtx.to.yaw - yaw > Math.PI) pcCtx.to.yaw -= Math.PI * 2; while (pcCtx.to.yaw - yaw < -Math.PI) pcCtx.to.yaw += Math.PI * 2;
  mode = 'pc'; pcCtx.to.fov = pcFov(); if (document.pointerLockElement) document.exitPointerLock(); pc.touch = isMobile; if (pc.power !== 'on') pc.boot(); sfx.creak && burst(600, .12, .2, 'lowpass', 1);
  helper.visible = false; labelEl.style.display = 'none'; document.documentElement.classList.add('pcmode'); modeTip.textContent = isMobile ? 'Tap the screen to use the computer. EXIT to stand up.' : 'Your mouse and keyboard now drive the computer. Esc to stand up.'; emit('pc', { state: 'sit' }); }
function exitPC() { if (mode !== 'pc' || !pcCtx || pcCtx.dir < 0) return; pcCtx.dir = -1; pcCtx.t = 1; renderer.domElement.style.cursor = ''; pcKeys.blur(); document.documentElement.classList.remove('pcmode'); emit('pc', { state: 'stand' }); }
function pcTween(dt) { const P = pcCtx; P.t = Math.max(0, Math.min(1, P.t + dt / .7 * P.dir)); const k = ease(P.t), a = P.from, b = P.to;
  rig.position.x = a.x + (b.x - a.x) * k; rig.position.z = a.z + (b.z - a.z) * k; yaw = a.yaw + (b.yaw - a.yaw) * k; pitch = a.pitch + (b.pitch - a.pitch) * k; eyeY = a.eye + (b.eye - a.eye) * k; camera.fov = a.fov + (b.fov - a.fov) * k; camera.updateProjectionMatrix(); applyLook();
  if (P.dir < 0 && P.t <= 0) { mode = 'walk'; pcCtx = null; camera.fov = walkFov; camera.updateProjectionMatrix(); if (!isMobile) { renderer.domElement.requestPointerLock?.(); toast('Click to look around again.', 1600); } } }
const pcRay = new THREE.Raycaster(), pcNdc = new THREE.Vector2();
function pcPointer(type, e) { if (!pcCtx || pcCtx.t < 1) return; const r = renderer.domElement.getBoundingClientRect(); pcNdc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); pcRay.setFromCamera(pcNdc, camera);
  const h = pcRay.intersectObject(pcCtx.scr, false)[0]; if (h && h.uv) { pc.pointer(type, h.uv.x * PCW, (1 - h.uv.y) * PCH, e.button); renderer.domElement.style.cursor = 'none'; } else { renderer.domElement.style.cursor = 'default'; if (type === 'up') pc.pointer('up', pc.state.mx, pc.state.my, e.button); }
  if (type === 'down' && isMobile) { if (pc.wantsText()) pcKeys.focus(); else pcKeys.blur(); } }
function enterBuild() { if (mode !== 'walk') return; mode = 'build'; if (document.pointerLockElement) document.exitPointerLock(); editor.setOn(true); helper.visible = false; labelEl.style.display = 'none'; document.documentElement.classList.add('buildmode'); emit('build', { on: true }); }
function exitBuild() { if (mode !== 'build') return; editor.setOn(false); mode = 'walk'; document.documentElement.classList.remove('buildmode'); if (!isMobile) { renderer.domElement.requestPointerLock?.(); } emit('build', { on: false }); }
const cvs = renderer.domElement;
cvs.addEventListener('pointerdown', e => { if (mode === 'pc') { pcPointer('down', e); e.preventDefault(); } else if (mode === 'build') { editorCapture = editor.pdown(e); } });
addEventListener('pointermove', e => { if (mode === 'pc') pcPointer('move', e); else if (mode === 'build') editor.pmove(e); });
addEventListener('pointerup', e => { if (mode === 'pc') pcPointer('up', e); else if (mode === 'build') { editor.pup(e); editorCapture = false; } });
cvs.addEventListener('wheel', e => { if (mode === 'pc') { pc.wheel(e.deltaY); e.preventDefault(); } else if (mode === 'build' && editor.wheel(e)) e.preventDefault(); }, { passive: false });
cvs.addEventListener('contextmenu', e => e.preventDefault());
pcKeys.addEventListener('input', () => { for (const ch of pcKeys.value) pc.key({ key: ch, preventDefault() {} }); pcKeys.value = ''; });
if (bExit) bExit.addEventListener('click', e => { e.stopPropagation(); if (mode === 'pc') exitPC(); else if (mode === 'build') exitBuild(); });
if (bBuild) { const fb = e => { e.preventDefault(); e.stopPropagation(); if (mode === 'walk') enterBuild(); else if (mode === 'build') exitBuild(); }; bBuild.addEventListener('click', fb); bBuild.addEventListener('touchend', fb, { passive: false }); }

// ------------------------------------------------------------ controls
function closestOnPoly(px, pz, poly) { let inside = true, best = Infinity, bx = 0, bz = 0;
  for (let i = 0; i < poly.length; i++) { const [ax, az] = poly[i], [cx, cz] = poly[(i + 1) % poly.length], ex = cx - ax, ez = cz - az; if (ex * (pz - az) - ez * (px - ax) < 0) inside = false;
    let t = ((px - ax) * ex + (pz - az) * ez) / (ex * ex + ez * ez); t = Math.max(0, Math.min(1, t)); const qx = ax + ex * t, qz = az + ez * t, d = (px - qx) ** 2 + (pz - qz) ** 2; if (d < best) { best = d; bx = qx; bz = qz; } }
  return { inside, x: bx, z: bz, d: Math.sqrt(best) }; }
colliders.forEach(c => { let a = 0; c.poly.forEach(([x1, z1], i) => { const [x2, z2] = c.poly[(i + 1) % c.poly.length]; a += x1 * z2 - x2 * z1; }); if (a < 0) c.poly.reverse(); });
const RAD = .24, BOUNDS = { minX: -45, maxX: 30, minZ: -33.6, maxZ: 18 };
function collide(p) { for (let it = 0; it < 3; it++) for (const c of colliders) { if (!c.active) continue; if (c.level !== undefined && c.level !== level) continue; if (level === 1 && c.item) continue; const r = closestOnPoly(p.x, p.z, c.poly);
    if (r.inside) { const dx = r.x - p.x, dz = r.z - p.z, l = Math.hypot(dx, dz) || 1; p.x = r.x + dx / l * RAD; p.z = r.z + dz / l * RAD; }
    else if (r.d < RAD) { const dx = p.x - r.x, dz = p.z - r.z, l = r.d || 1; p.x = r.x + dx / l * RAD; p.z = r.z + dz / l * RAD; } }
  p.x = Math.max(BOUNDS.minX, Math.min(BOUNDS.maxX, p.x)); p.z = Math.max(BOUNDS.minZ, Math.min(BOUNDS.maxZ, p.z)); }
rig.position.set(parseFloat(Q.get('x') || '-.5'), 0, parseFloat(Q.get('z') || '6.4')); if (Q.get('level') === '1') level = 1;
let eyeY = EYE + groundAt(rig.position.x, rig.position.z); camera.position.y = eyeY;
function applyLook() { rig.rotation.set(0, yaw, 0); camera.rotation.set(pitch, 0, 0); } applyLook();
const keys = {}; let locked = false, started = false;
const overlay = document.getElementById('overlay'), go = document.getElementById('go'), labelEl = document.getElementById('label'), infoEl = document.getElementById('info');
const infoOpen = () => infoEl.style.display === 'block';
function showInfo(on) { infoEl.style.display = on ? 'block' : 'none'; if (on && document.pointerLockElement) document.exitPointerLock(); if (!on && started && !isMobile) renderer.domElement.requestPointerLock?.(); }
document.getElementById('infoClose').addEventListener('click', e => { e.stopPropagation(); showInfo(false); });
function start() { if (!started) { started = true; setSound(true); emit('enter', api.pose()); } audio(); if (!isMobile) renderer.domElement.requestPointerLock?.(); overlay.style.display = 'none'; document.documentElement.classList.add('playing'); }
overlay.addEventListener('click', e => { if (e.target.id === 'toRose') return; start(); });
if (isMobile) overlay.addEventListener('touchend', e => { if (e.target.id === 'toRose') return; e.preventDefault(); start(); }, { passive: false });
if (!isMobile) document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === renderer.domElement; if (!locked && !infoOpen() && !Q.has('capture') && mode === 'walk' && !(assistant && assistant.typing())) overlay.style.display = 'flex'; });
document.addEventListener('mousemove', e => { if (mode === 'build' && (e.buttons & 2)) { yaw -= e.movementX * .003; pitch = Math.max(-1.35, Math.min(1.35, pitch - e.movementY * .003)); applyLook(); return; } if (!locked || mode !== 'walk') return; yaw -= e.movementX * .0022; pitch = Math.max(-1.35, Math.min(1.35, pitch - e.movementY * .0022)); applyLook(); });
addEventListener('keydown', e => { if (infoOpen()) { if (e.code === 'Escape' || e.code === 'KeyI') showInfo(false); return; }
  if (mode === 'pc') { if (e.code === 'Escape') { exitPC(); return; } if (e.target === pcKeys && e.key.length === 1) return; if (pc.key(e) || ['Backspace', 'Tab', ' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) e.preventDefault(); return; }
  if (mode === 'build') { if (e.target && e.target.tagName === 'SELECT') return; if (editor.key(e)) { e.preventDefault(); return; } if (e.code === 'KeyB' || e.code === 'Escape') { exitBuild(); return; } keys[e.code] = true; return; }
  if (e.code === 'KeyB' && started) { enterBuild(); return; }
  if (started && assistant && assistant.key(e)) return;
  keys[e.code] = true; if (e.code === 'KeyE') tryInteract(); if (e.code === 'KeyM') setSound(!soundOn); if (e.code === 'KeyQ') setShadows(!shadowsOn); if (e.code === 'KeyI') showInfo(true);
  if (e.code === 'KeyO' && gtao) { gtao.enabled = !gtao.enabled; toast('Ambient occlusion ' + (gtao.enabled ? 'on' : 'off'), 1200); } });
addEventListener('keyup', e => { keys[e.code] = false; });
renderer.domElement.addEventListener('mousedown', e => { if (mode !== 'walk') return; if (locked && e.button === 0) tryInteract(); else if (!locked && started && !isMobile && e.button === 0 && overlay.style.display === 'none' && !infoOpen()) renderer.domElement.requestPointerLock?.(); });
function fitView() { const w = innerWidth, h = innerHeight; camera.aspect = w / h; walkFov = camera.aspect >= 1 ? 70 : Math.min(98, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(78) / 2) / camera.aspect))); if (mode === 'walk') camera.fov = walkFov; else if (mode === 'pc' && pcCtx) camera.fov = pcFov(); camera.updateProjectionMatrix(); renderer.setSize(w, h); if (composer) { composer.setSize(w, h); gtao.setSize(w, h); } }
addEventListener('resize', fitView); addEventListener('orientationchange', () => setTimeout(fitView, 250)); fitView(); if (window.visualViewport) visualViewport.addEventListener('resize', fitView);
const ray = new THREE.Raycaster(); ray.far = 4.2; let hoverId = null; const helper = new THREE.BoxHelper(undefined, 0xbfe9cc); helper.visible = false; helper.material.transparent = true; helper.material.opacity = .55; scene.add(helper);
function idAt(origin, dir) { ray.set(origin, dir); for (const x of ray.intersectObjects(pickables, false)) { if (x.object.userData.thing) return x.object.userData.thing; } return null; }
function tryInteract(id = hoverId, source = 'user') { if (id) api.interact(id, source); }
const ndc = new THREE.Vector2(); let tapId = null, tapUntil = 0, tapX = 0, tapY = 0;
function tapAt(cx, cy) { ndc.set(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); const f = ray.far; ray.far = 6; let id = null; for (const x of ray.intersectObjects(pickables, false)) { id = x.object.userData.thing; if (id) break; } ray.far = f; if (!id) return; tapId = id; tapX = cx; tapY = cy; tapUntil = performance.now() + 2400; api.interact(id, 'touch'); }
const tmpV = new THREE.Vector3(), tmpD = new THREE.Vector3();
function updateHover() { if (infoOpen() || mode !== 'walk') { helper.visible = false; labelEl.style.display = 'none'; return; }
  camera.getWorldPosition(tmpV); camera.getWorldDirection(tmpD); const centerId = idAt(tmpV, tmpD); const tapped = isMobile && tapId && performance.now() < tapUntil; const id = tapped ? tapId : centerId;
  if (id !== hoverId) { hoverId = id; emit('hover', { id }); } if (isMobile) bUse.classList.toggle('ready', !!centerId);
  if (id) { const t = things[id]; helper.setFromObject(t.node); helper.visible = true; labelEl.style.display = 'block'; labelEl.textContent = `${t.verb()} · ${t.label}` + (isMobile ? '' : '  [E]');
    if (tapped) { labelEl.style.left = Math.max(80, Math.min(innerWidth - 80, tapX)) + 'px'; labelEl.style.top = Math.max(60, tapY - 54) + 'px'; } else { labelEl.style.left = ''; labelEl.style.top = ''; } }
  else { helper.visible = false; labelEl.style.display = 'none'; } }
// touch
const bUse = document.getElementById('bUse'), bSound = document.getElementById('bSound'), bHelp = document.getElementById('bHelp'), bInfo = document.getElementById('bInfo'), joyEl = document.getElementById('joy'), joyKnob = joyEl.firstElementChild;
function syncSoundBtn() { const w = document.getElementById('wave'); if (w) w.style.display = soundOn ? '' : 'none'; bSound.style.opacity = soundOn ? 1 : .6; }
const joy = { id: null, cx: 0, cy: 0, x: 0, y: 0, t0: 0, moved: 0 }, look = { id: null, lx: 0, ly: 0, t0: 0, sx: 0, sy: 0, moved: 0 }, JOY_R = 52;
const placeJoy = (x, y) => { joyEl.style.left = x + 'px'; joyEl.style.top = y + 'px'; }, homeJoy = () => { placeJoy(90, innerHeight - 90); joyKnob.style.transform = ''; joyEl.style.opacity = .7; };
function btn(el, fn) { el.addEventListener('touchend', e => { e.preventDefault(); e.stopPropagation(); fn(); }, { passive: false }); el.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); }, { passive: false }); el.addEventListener('click', fn); }
if (isMobile) {
  homeJoy(); addEventListener('resize', () => { if (joy.id === null) homeJoy(); });
  btn(bUse, () => { audio(); tryInteract(hoverId, 'touch'); }); btn(bSound, () => setSound(!soundOn)); btn(bInfo, () => showInfo(true));
  btn(bHelp, () => { overlay.style.display = 'flex'; document.documentElement.classList.remove('playing'); });
  const inUI = t => t.target && t.target.closest && (t.target.closest('#overlay') || t.target.closest('.tbtn') || t.target.closest('#info') || t.target.closest('#ai'));
  document.addEventListener('touchstart', e => { if (overlay.style.display !== 'none' || infoOpen() || mode === 'pc' || (mode === 'build' && editorCapture)) return;
    for (const t of e.changedTouches) { if (inUI(t)) continue; e.preventDefault();
      if (joy.id === null && t.clientX < innerWidth * .46) { Object.assign(joy, { id: t.identifier, cx: t.clientX, cy: t.clientY, x: 0, y: 0, t0: e.timeStamp, moved: 0 }); placeJoy(joy.cx, joy.cy); joyEl.style.opacity = 1; }
      else if (look.id === null) Object.assign(look, { id: t.identifier, lx: t.clientX, sx: t.clientX, ly: t.clientY, sy: t.clientY, t0: e.timeStamp, moved: 0 }); } }, { passive: false });
  document.addEventListener('touchmove', e => { if (overlay.style.display !== 'none' || infoOpen() || mode === 'pc') return; e.preventDefault(); if (mode === 'build' && editorCapture) return;
    for (const t of e.changedTouches) {
      if (t.identifier === joy.id) { let dx = t.clientX - joy.cx, dy = t.clientY - joy.cy; const l = Math.hypot(dx, dy); joy.moved = Math.max(joy.moved, l); if (l > JOY_R) { dx *= JOY_R / l; dy *= JOY_R / l; } joy.x = dx / JOY_R; joy.y = dy / JOY_R; joyKnob.style.transform = `translate(${dx}px,${dy}px)`; }
      else if (t.identifier === look.id) { const dx = t.clientX - look.lx, dy = t.clientY - look.ly; look.lx = t.clientX; look.ly = t.clientY; look.moved = Math.max(look.moved, Math.hypot(t.clientX - look.sx, t.clientY - look.sy)); yaw -= dx * .0052; pitch = Math.max(-1.35, Math.min(1.35, pitch - dy * .0046)); applyLook(); } } }, { passive: false });
  const endTouch = e => { for (const t of e.changedTouches) {
      if (t.identifier === joy.id) { if (joy.moved < 12 && e.timeStamp - joy.t0 < 350) { audio(); tapAt(t.clientX, t.clientY); } joy.id = null; joy.x = joy.y = 0; homeJoy(); }
      else if (t.identifier === look.id) { if (look.moved < 12 && e.timeStamp - look.t0 < 350) { audio(); tapAt(t.clientX, t.clientY); } look.id = null; } } };
  document.addEventListener('touchend', endTouch, { passive: false }); document.addEventListener('touchcancel', endTouch, { passive: false });
  document.addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('contextmenu', e => e.preventDefault());
}

// ------------------------------------------------------------ loop
const clock = new THREE.Clock(), fwd = new THREE.Vector3(), right = new THREE.Vector3(); let lastPose = 0, slowFrames = 0;
renderer.setAnimationLoop(() => {
  const dt = Math.min(Q.has('capture') ? 1 : .05, clock.getDelta()), t = clock.elapsedTime;
  if (!infoOpen() && mode !== 'pc') { const sp = (keys.ShiftLeft || keys.ShiftRight ? 3.2 : isMobile ? 1.9 : 1.7) * dt; let mx = 0, mz = 0;
    if (keys.KeyW || keys.ArrowUp) mz -= 1; if (keys.KeyS || keys.ArrowDown) mz += 1; if (keys.KeyA || keys.ArrowLeft) mx -= 1; if (keys.KeyD || keys.ArrowRight) mx += 1;
    if (isMobile && joy.id !== null) { mx += joy.x; mz += joy.y; }
    if (mx || mz) { const l = Math.max(1, Math.hypot(mx, mz)); fwd.set(-Math.sin(yaw), 0, -Math.cos(yaw)); right.set(Math.cos(yaw), 0, -Math.sin(yaw));
      const p = { x: rig.position.x + (fwd.x * -mz + right.x * mx) / l * sp, z: rig.position.z + (fwd.z * -mz + right.z * mx) / l * sp }; collide(p); rig.position.x = p.x; rig.position.z = p.z; { const sy = stairY(p.x, p.z); if (sy !== null) level = sy > 2.1 ? 1 : 0; else if (level === 1 && !upstairsAt(p.x, p.z)) level = 0; }
      if (t - lastPose > .5) { lastPose = t; emit('move', api.pose()); } } }
  if (mode !== 'pc') eyeY += (EYE + groundAt(rig.position.x, rig.position.z) - eyeY) * Math.min(1, dt * 9); camera.position.y = eyeY + (mode !== 'pc' && (keys.KeyW || joy.id !== null) ? Math.sin(t * 9) * .01 : 0);
  let moving = false; for (const a of anims) if (a(dt)) moving = true;
  if (moving && shadowsOn) renderer.shadowMap.needsUpdate = true;
  windUpdate(t); updateHover();
  // stepping indoors: less sky light, eyes adjust (exposure up), lamps matter more
  { const inside = inHouse(rig.position.x, rig.position.z) || editor.inRoom(rig.position.x, rig.position.z) ? 1 : 0; indoor += (inside - indoor) * Math.min(1, dt * 2.5);
    hemi.intensity = 1.05 - .62 * indoor; renderer.toneMappingExposure = EXPO + .3 * indoor; scene.environmentIntensity = .5 - .25 * indoor; }
  if (mode === 'pc' && pcCtx) { pcTween(dt); camera.position.y = eyeY; }
  pc.update(dt, mode === 'pc' && pcCtx && pcCtx.t >= 1);
  if (composer && (!gtao || gtao.enabled)) composer.render(dt); else renderer.render(scene, camera);
  // phones: if it's struggling, lower the resolution a step (once)
  if (isMobile && !Q.has('pr')) { slowFrames = dt > .045 ? slowFrames + 1 : Math.max(0, slowFrames - 1); if (slowFrames > 90 && PR > 1) { PR = Math.max(1, PR - .25); renderer.setPixelRatio(PR); slowFrames = 0; } }
});
go.textContent = isMobile ? 'TAP TO WALK UP' : 'CLICK TO WALK UP';
console.log('[clement-street] ready', api.stats());
