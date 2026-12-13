// Atmosphere for the Rose Street exterior: Louisiana June sky and sun, sunset / night / rain modes, outdoor sound
// (birds, cicadas, wind, distant neighborhood, crickets at night, rain), sitting in the carport chairs,
// the "June 2014 — Rose Street" camera, and the optional Rose Street Memory Mode.
// Choices are remembered per device (localStorage); memories are stored on this device only (IndexedDB).
import { Sky } from 'three/addons/objects/Sky.js';
import { el, tap, toast, store } from './common.js';
import { idbGet, idbSet } from './local-files.js';

export default async function initAtmos(ctx, ext) {
  const { THREE, scene, isMobile, hooks, renderer, camera, rig } = ctx;
  const { EXT } = ext, H = EXT.house;

  // ================================================================ lights + sky
  const sun = new THREE.DirectionalLight(0xfff1dc, 0); const sunTarget = new THREE.Object3D(); sunTarget.position.set(-3, 0, 5); scene.add(sunTarget); sun.target = sunTarget; scene.add(sun);
  let shadows = !isMobile || ctx.Q.has('shadows');
  function setShadows(on, size = 2048) { shadows = on; sun.castShadow = on; if (sun.shadow.map && sun.shadow.mapSize.x !== size) { sun.shadow.map.dispose(); sun.shadow.map = null; } sun.shadow.mapSize.set(size, size); ctx.shadowRefresh(); }
  { sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = -34; sc.right = 34; sc.top = 30; sc.bottom = -30; sc.near = 1; sc.far = 160; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.04; sun.shadow.radius = 2; }
  if (shadows) { sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = -34; sc.right = 34; sc.top = 30; sc.bottom = -30; sc.near = 1; sc.far = 160; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.04; sun.shadow.radius = 2; }
  const hemi = new THREE.HemisphereLight(0xbfd8ff, 0x6b7a4a, 0); scene.add(hemi);
  // the house's own night lights (kept exactly for night mode)
  const oldHemi = scene.children.find(o => o.isHemisphereLight && o !== hemi), oldMoon = scene.children.find(o => o.isDirectionalLight && o !== sun);
  const oldHemiI = oldHemi ? oldHemi.intensity : 0, oldMoonI = oldMoon ? oldMoon.intensity : 0, oldBg = scene.background ? scene.background.clone() : new THREE.Color(0x070b16);
  const sky = new Sky(); sky.scale.setScalar(300); sky.material.uniforms.skyGain = { value: 0.55 };
  sky.material.fragmentShader = 'uniform float skyGain;\n' + sky.material.fragmentShader.replace('gl_FragColor = vec4( retColor, 1.0 );', 'gl_FragColor = vec4( retColor * skyGain, 1.0 );');
  scene.add(sky);
  // stars for night
  const starGeo = new THREE.BufferGeometry(), sp = [];
  for (let i = 0; i < 1400; i++) { const u = Math.random(), v = Math.random() * 0.48 + 0.02, th = u * Math.PI * 2, ph = Math.acos(1 - v); sp.push(Math.sin(ph) * Math.cos(th) * 260, Math.cos(ph) * 260, Math.sin(ph) * Math.sin(th) * 260); }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xdfe6ff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85 })); stars.visible = false; scene.add(stars);
  // environment map from the sky, used only by outdoor materials (the interior keeps its own)
  const pmrem = new THREE.PMREMGenerator(renderer); const envScene = new THREE.Scene(); const envSky = new Sky(); envSky.scale.setScalar(50); envScene.add(envSky);
  let envRT = null;
  function makeEnv(u, gain) { for (const k of ['turbidity', 'rayleigh', 'mieCoefficient', 'mieDirectionalG']) envSky.material.uniforms[k].value = u[k]; envSky.material.uniforms.sunPosition.value.copy(u.sunPosition);
    const old = envRT; envRT = pmrem.fromScene(envScene, 0.02); if (old) old.dispose(); ext.mats.forEach(m => { m.envMap = envRT.texture; m.envMapIntensity = gain * (m.userData.envBoost || 1); m.needsUpdate = true; }); }

  // ================================================================ presets
  const dir = (az, el) => { const a = THREE.MathUtils.degToRad(az), e = THREE.MathUtils.degToRad(el); return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); };
  const PRESETS = {
    day:    { label: 'Day', sun: [dir(25, 58), 0xfff0d8, 2.3], hemi: [0xb6cdea, 0x5e5a40, 0.6], sky: { turbidity: 3.5, rayleigh: 1.9, mieCoefficient: 0.004, mieDirectionalG: 0.8 }, gain: 0.4, fog: [0xbccde0, 45, 260], env: 0.38, lights: false, stars: false },
    sunset: { label: 'Sunset', sun: [dir(-70, 6), 0xffa25c, 2.0], hemi: [0xffb98e, 0x4a3a2a, 0.42], sky: { turbidity: 8, rayleigh: 2.4, mieCoefficient: 0.006, mieDirectionalG: 0.86 }, gain: 0.55, fog: [0xd9a785, 35, 220], env: 0.4, lights: true, stars: false },
    night:  { label: 'Night', sun: null, hemi: null, sky: null, fog: [0x070b16, 30, 160], env: 0.06, lights: true, stars: true },
    rain:   { label: 'Rain', sun: [dir(10, 70), 0xd5dbe4, 0.3], hemi: [0x9aa4b0, 0x3c4438, 0.62], sky: { turbidity: 20, rayleigh: 0.25, mieCoefficient: 0.05, mieDirectionalG: 0.6 }, gain: 0.32, fog: [0x8a929a, 14, 120], env: 0.45, lights: true, stars: false, rain: true },
    memory: { label: 'Memory', sun: [dir(-48, 24), 0xffc98a, 2.3], hemi: [0xffe0b8, 0x6a5a3a, 0.62], sky: { turbidity: 7, rayleigh: 1.9, mieCoefficient: 0.006, mieDirectionalG: 0.84 }, gain: 0.52, fog: [0xe6c7a2, 40, 230], env: 0.5, lights: false, stars: false },
  };
  // ---------------------------------------------------------------- the real sun path: any hour of a June day in north Louisiana
  // (latitude ~32.5°, the solstice). Which way the front of the house faces is a setting (default east: provisional).
  const LAT = THREE.MathUtils.degToRad(32.5), DEC = THREE.MathUtils.degToRad(23.44);
  const lerp = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const colAt = (stops, e) => { let i = 0; while (i < stops.length - 2 && e > stops[i + 1][0]) i++; const [e0, c0] = stops[i], [e1, c1] = stops[i + 1]; return new THREE.Color(c0).lerp(new THREE.Color(c1), sm(e0, e1, e)).getHex(); };
  let facing = store.get('outside:facing', 90);   // compass direction the front of the house looks toward
  function sunAt(h) {   // h = local solar hour → { d: direction to the sun, e: elevation in degrees }
    const ha = THREE.MathUtils.degToRad((h - 12) * 15), se = Math.sin(LAT) * Math.sin(DEC) + Math.cos(LAT) * Math.cos(DEC) * Math.cos(ha), e = Math.asin(se);
    let az = Math.acos(Math.max(-1, Math.min(1, (Math.sin(DEC) - Math.sin(e) * Math.sin(LAT)) / (Math.cos(e) * Math.cos(LAT))))); if (ha > 0) az = 2 * Math.PI - az;   // from north, clockwise
    const r = az - THREE.MathUtils.degToRad(facing);   // the street side (+z) looks toward `facing`
    return { d: new THREE.Vector3(-Math.sin(r) * Math.cos(e), Math.sin(e), Math.cos(r) * Math.cos(e)).normalize(), e: THREE.MathUtils.radToDeg(e) };
  }
  function presetAt(h, label) {
    const { d, e } = sunAt(h);
    if (e < -7) return { ...PRESETS.night, label: label || 'Night', hour: h };
    const lo = 1 - sm(0, 25, e);   // 1 near the horizon, 0 high up
    const dd = e < 1 ? new THREE.Vector3(d.x, Math.max(d.y, 0.02), d.z).normalize() : d;
    return {
      label: label || 'Clock', hour: h, elev: e,
      sun: [dd, colAt([[-1, 0xff5a1e], [3, 0xff8a3c], [9, 0xffb878], [22, 0xffe4c4], [50, 0xfff3e4]], e), 2.1 * sm(-1, 5, e) + 0.75 * sm(5, 45, e)],
      hemi: [colAt([[-7, 0x1b2444], [-1, 0x6a5a8a], [4, 0xffae86], [16, 0xc9d4e8], [40, 0xb6cdea]], e), colAt([[-7, 0x0e0c0a], [6, 0x4a3a2a], [30, 0x5e5a40]], e), 0.14 + 0.5 * sm(-8, 12, e)],
      sky: { turbidity: lerp(3.4, 8.5, lo), rayleigh: lerp(1.8, 2.6, lo) * (e < 0 ? 1.2 : 1), mieCoefficient: lerp(0.0035, 0.007, lo), mieDirectionalG: lerp(0.8, 0.88, lo) },
      skySun: d, gain: lerp(0.4, 0.56, lo) * (0.25 + 0.75 * sm(-7, 2, e)),
      fog: [colAt([[-7, 0x0c1020], [-1, 0x5a5070], [3, 0xd99a74], [14, 0xd6d2cc], [35, 0xbccde0]], e), 40, 240 + 60 * sm(0, 30, e)],
      env: 0.12 + 0.3 * sm(-6, 15, e), lights: e < 4, stars: e < -3,
    };
  }
  const remakeSunrise = () => { PRESETS.sunrise = presetAt(5.7, 'Sunrise'); }; remakeSunrise();   // about 20 minutes after the sun comes up (it rises ~4:56 solar time here in June)
  let hour = store.get('outside:hour', 7.5), live = store.get('outside:live', false);
  const nowHour = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };
  let mode = ctx.Q.get('time') || store.get('outside:time', 'day');
  if (/^\d+(\.\d+)?$/.test(mode)) { hour = parseFloat(mode); mode = 'clock'; }
  if ((!PRESETS[mode] && mode !== 'clock') || mode === 'memory') mode = 'day';
  let memory = false, cur = null, base = { sun: 0, hemi: 0 };
  function apply(name) {
    const p = name === 'clock' ? presetAt(live ? nowHour() : hour) : PRESETS[name]; cur = p;
    if (p.sun) { const [d, c, i] = p.sun; sun.position.copy(sunTarget.position).addScaledVector(d, 80); sun.color.set(c); base.sun = i; } else base.sun = 0;
    if (p.hemi) { hemi.color.set(p.hemi[0]); hemi.groundColor.set(p.hemi[1]); base.hemi = p.hemi[2]; } else base.hemi = 0;
    const night = !p.sky; sky.visible = !night; stars.visible = !!p.stars;
    if (oldHemi) oldHemi.intensity = night ? oldHemiI : 0; if (oldMoon) oldMoon.intensity = night ? oldMoonI : 0;
    scene.background = night ? oldBg.clone() : null;
    if (p.sky) { const u = sky.material.uniforms; for (const k in p.sky) u[k].value = p.sky[k]; u.sunPosition.value.copy(p.skySun || p.sun[0]); u.skyGain.value = p.gain; makeEnv({ ...p.sky, sunPosition: p.skySun || p.sun[0] }, p.env); }
    else ext.mats.forEach(m => { m.envMapIntensity = p.env; });
    scene.fog = new THREE.Fog(p.fog[0], p.fog[1], p.fog[2]);
    const lightsOn = p.lights; if (ext.lights.porch.manual == null) ext.lights.porch.set(lightsOn); ext.lights.street.set(lightsOn); if (ext.traffic) ext.traffic.setLights(lightsOn);
    rain.visible = !!p.rain; ext.wetMats.forEach(m => { if (!m.userData.dry) m.userData.dry = { r: m.roughness, c: m.color.clone() }; m.roughness = p.rain ? 0.32 : m.userData.dry.r; m.color.copy(m.userData.dry.c).multiplyScalar(p.rain ? 0.72 : 1); });
    adapt(true); ctx.shadowRefresh(); audioMode(); syncPanel();
  }
  function setMode(name, save = true) { if ((!PRESETS[name] && name !== 'clock') || name === 'memory') return; mode = name; if (save) store.set('outside:time', name); if (!memory) apply(name); else syncPanel(); ctx.emit('outside', { time: name }); }

  // ================================================================ rain (falls only outside, not under roofs)
  const RN = isMobile ? 1500 : 5000, rp = new Float32Array(RN * 6);
  for (let i = 0; i < RN; i++) { const x = (Math.random() - 0.5) * 36, y = Math.random() * 14, z = (Math.random() - 0.5) * 36; rp.set([x, y, z, x + 0.02, y + 0.42, z + 0.01], i * 6); }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  const rainMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, cam: { value: new THREE.Vector3() }, house: { value: new THREE.Vector4(H.x0 - 0.45, H.z0 - 0.45, H.x1 + 0.45, H.z1 + 0.45) }, cp: { value: new THREE.Vector4(EXT.carport.x0, H.z1, EXT.carport.x1, EXT.carport.zFront) } },
    vertexShader: `uniform float t; uniform vec3 cam; varying vec3 wp; void main(){ vec3 p = position; p.y = mod(p.y - t * 9.0, 14.0) - 1.0; p.xz += cam.xz - mod(cam.xz, 1.0); wp = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform vec4 house; uniform vec4 cp; varying vec3 wp; void main(){ if (wp.y < -0.1) discard; if (wp.x > house.x && wp.x < house.z && wp.z > house.y && wp.z < house.w && wp.y < 4.7) discard; if (wp.x > cp.x && wp.x < cp.z && wp.z > cp.y && wp.z < cp.w && wp.y < 2.5) discard; gl_FragColor = vec4(0.75, 0.8, 0.88, 0.35); }` });
  const rain = new THREE.LineSegments(rg, rainMat); rain.frustumCulled = false; rain.visible = false; scene.add(rain);

  // ================================================================ inside/outside adaptation
  // Phones run without shadows, so sunlight would pass through walls: when you're inside it eases off,
  // like eyes adjusting when you step in from the yard.
  let k = 0;
  function adapt(snap) {
    const p = rig.position, want = ext.inside(p.x, p.z) ? 1 : 0; k = snap ? want : k + (want - k) * 0.06;
    sun.intensity = base.sun * (shadows ? 1 : 1 - 0.85 * k); hemi.intensity = base.hemi * (1 - 0.62 * k);
    if (bus) { bus.lp.frequency.value = 900 + (1 - k) * 15000; bus.g.gain.value = (0.3 + 0.7 * (1 - k)) * (memory ? 0.8 : 1); }
  }
  ctx.anims.push({ update(dt) { adapt(false); if (rain.visible) { rainMat.uniforms.t.value += dt; camera.getWorldPosition(rainMat.uniforms.cam.value); } return true; } });

  // ================================================================ outdoor sound
  let bus = null, loops = {}, timers = [];
  const AC = () => ctx.AC;
  function noiseLoop(freq, type = 'bandpass', brown = false, q = 1) { const A = AC(), s = A.createBufferSource(); s.buffer = ctx.noiseBuffer(4, brown); s.loop = true; const f = A.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = A.createGain(); g.gain.value = 0; s.connect(f).connect(g).connect(bus.in); s.start(); return { s, f, g, stop() { g.gain.setTargetAtTime(0, A.currentTime, 0.4); setTimeout(() => s.stop(), 2000); } }; }
  function initAudio() {
    if (bus || !ctx.AC) return; const A = AC();
    bus = { in: A.createGain(), lp: A.createBiquadFilter(), g: A.createGain() }; bus.lp.type = 'lowpass'; bus.lp.frequency.value = 16000; bus.in.connect(bus.lp).connect(bus.g).connect(ctx.master);
    loops.wind = noiseLoop(380, 'lowpass', true, 0.5); loops.cicada = noiseLoop(4800, 'bandpass', false, 7); loops.rain = noiseLoop(2600, 'highpass', false, 0.4); loops.rainLow = noiseLoop(300, 'lowpass', true, 0.5);
    // cicada buzz: fast tremolo on a narrow band
    const lfo = A.createOscillator(), lg = A.createGain(); lfo.frequency.value = 34; lg.gain.value = 0.5; lfo.connect(lg).connect(loops.cicada.g.gain); lfo.start(); loops.cicadaLfo = lfo;
    adapt(true); audioMode(); schedule();
  }
  const isDayish = () => memory || mode === 'day' || mode === 'sunset';
  function audioMode() {
    if (!bus) return; const A = AC(), t = A.currentTime, set = (l, v) => l.g.gain.setTargetAtTime(v, t, 1.2);
    const rainy = !memory && mode === 'rain', night = !memory && mode === 'night';
    set(loops.wind, rainy ? 0.05 : 0.035); set(loops.rain, rainy ? 0.06 : 0); set(loops.rainLow, rainy ? 0.08 : 0);
    set(loops.cicada, (mode === 'day' && !memory) ? 0.012 : memory ? 0.006 : mode === 'sunset' ? 0.008 : 0);
  }
  function chirp(pan) {   // one songbird phrase
    const A = AC(), t0 = A.currentTime + 0.05, o = A.createOscillator(), g = A.createGain(), p = A.createStereoPanner(); p.pan.value = pan; o.type = 'sine'; g.gain.value = 0; o.connect(g).connect(p).connect(bus.in);
    const base = 2600 + Math.random() * 2200, notes = 2 + (Math.random() * 5 | 0);
    for (let i = 0; i < notes; i++) { const a = t0 + i * (0.09 + Math.random() * 0.06); o.frequency.setValueAtTime(base * (0.9 + Math.random() * 0.3), a); o.frequency.exponentialRampToValueAtTime(base * (1.15 + Math.random() * 0.4), a + 0.06); g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(0.018, a + 0.01); g.gain.linearRampToValueAtTime(0, a + 0.07); }
    o.start(t0); o.stop(t0 + notes * 0.16 + 0.1);
  }
  function cricket() { const A = AC(), t0 = A.currentTime + Math.random() * 0.3, o = A.createOscillator(), g = A.createGain(), p = A.createStereoPanner(); p.pan.value = Math.random() * 2 - 1; o.frequency.value = 4200 + Math.random() * 600; g.gain.value = 0; o.connect(g).connect(p).connect(bus.in);
    for (let i = 0; i < 4; i++) { const a = t0 + i * 0.06; g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(0.008, a + 0.01); g.gain.linearRampToValueAtTime(0, a + 0.045); } o.start(t0); o.stop(t0 + 0.3); }
  function swell(freq, dur, peak, brown = true, sweep = 0) { const A = AC(), l = noiseLoop(freq, 'lowpass', brown, 0.7), t = A.currentTime; l.g.gain.setValueAtTime(0, t); l.g.gain.linearRampToValueAtTime(peak, t + dur * 0.5); l.g.gain.linearRampToValueAtTime(0, t + dur); if (sweep) { l.f.frequency.setValueAtTime(freq, t); l.f.frequency.linearRampToValueAtTime(freq + sweep, t + dur * 0.5); l.f.frequency.linearRampToValueAtTime(freq, t + dur); } setTimeout(() => l.s.stop(), dur * 1000 + 300); }
  function bark() { const A = AC(), t0 = A.currentTime; for (let i = 0; i < 2 + (Math.random() * 2 | 0); i++) { const b = A.createBufferSource(); b.buffer = ctx.noiseBuffer(0.12); const f = A.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700 + Math.random() * 200; f.Q.value = 3; const g = A.createGain(); g.gain.value = 0.05; b.connect(f).connect(g).connect(bus.in); b.start(t0 + i * 0.32); } }
  function schedule() {
    const every = (ms, fn) => timers.push(setInterval(() => { if (bus && ctx.soundOn && ctx.started) fn(); }, ms));
    every(1300, () => { if (isDayish() && mode !== 'rain' && Math.random() < (memory ? 0.55 : 0.45)) chirp(Math.random() * 1.6 - 0.8); });
    every(700, () => { if (!memory && mode === 'night' && Math.random() < 0.7) cricket(); });
    every(9000, () => { if (!memory && Math.random() < 0.3) swell(500, 6, 0.05, true, 600); });          // a car going by a street over
    every(23000, () => { if (!memory && mode !== 'rain' && Math.random() < 0.35) bark(); });              // a dog down the block
    every(7000, () => { if (Math.random() < 0.4) swell(260, 5 + Math.random() * 4, memory ? 0.03 : 0.05, true, 200); });   // wind gusts
    every(41000, () => { if (!memory && mode === 'rain' && Math.random() < 0.6) swell(70, 7, 0.18, true, 60); });            // distant thunder
  }
  setInterval(() => { if (ctx.started && ctx.soundOn && !bus) initAudio(); }, 800);

  // ================================================================ sitting in the carport chairs
  let seated = null, preSit = null;
  function sit(c) {
    if (seated || ctx.sitting) return; seated = c; preSit = { x: rig.position.x, z: rig.position.z, ...ctx.getLook() }; for (const k2 in ctx.keys) ctx.keys[k2] = false;
    rig.position.set(c.x - Math.sin(c.yaw) * 0.02, 0, c.z - Math.cos(c.yaw) * 0.02); ctx.setEye(1.12); ctx.setLook(c.yaw + Math.PI, -0.06);   // look out at the yard and the street
    standBtn.hidden = false; toast(isMobile ? 'Sitting under the carport. Drag to look around.' : 'Sitting under the carport. Look around — E or Esc to stand up.'); ctx.emit('outside', { sit: c.id });
  }
  function stand() { if (!seated) return; const c = seated; seated = null; standBtn.hidden = true; rig.position.set(c.x - Math.sin(c.yaw + Math.PI) * 0.65, 0, c.z - Math.cos(c.yaw + Math.PI) * 0.65); ctx.setEye(ctx.eye); ctx.emit('outside', { stand: c.id }); }
  hooks.seat.push(() => !!seated || cine.on); hooks.busy.push(() => !!seated || cine.on);
  hooks.keydown.push(e => {
    if (cine.on) { stopCine(); return true; }
    if (seated) { if (['KeyE', 'Escape', 'KeyW', 'KeyS', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) { e.preventDefault(); stand(); } return true; }
    if (e.code === 'KeyO' && !ctx.sitting && !e.repeat && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName || '')) { panel(P.hidden); return true; }
    return false;
  });
  ext.chairs.forEach((c, i) => ctx.registerThing('carport_chair_' + (i + 1), { kind: 'seat', label: 'Chair under the carport', node: c.node, isOn: () => seated === c, state: () => seated === c ? 'sitting' : 'empty', verb: () => 'Sit down', toggle() { seated === c ? stand() : sit(c); } }));
  const standBtn = el('button', { class: 'rs-ui rs-btn', id: 'rsStand', hidden: true, style: 'position:fixed;left:50%;bottom:calc(18px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:8' }, 'Stand up'); document.body.appendChild(standBtn); tap(standBtn, () => stand());

  // ================================================================ letterbox + the June 2014 camera
  const bars = el('div', { class: 'rs-letterbox', hidden: true }, el('i'), el('i'), el('div', { class: 'cap' })); document.body.appendChild(bars);
  const style = el('style', {}, `.rs-letterbox{position:fixed;inset:0;pointer-events:none;z-index:4}.rs-letterbox i{position:absolute;background:#000;transition:all .8s}.rs-letterbox .cap{position:absolute;left:50%;transform:translateX(-50%);bottom:12%;font:600 15px Georgia,serif;letter-spacing:.12em;color:#f5e9d2;text-shadow:0 2px 8px #000;opacity:0;transition:opacity 1.2s}
    #rsMemFx{position:fixed;inset:0;pointer-events:none;z-index:3;background:radial-gradient(ellipse at center,rgba(0,0,0,0) 55%,rgba(40,22,8,.55) 100%);mix-blend-mode:multiply}
    #rsMemFx b{position:absolute;inset:-50%;opacity:.09;background-size:160px 160px;animation:rsgrain .9s steps(6) infinite}
    @keyframes rsgrain{0%{transform:translate(0,0)}20%{transform:translate(-5%,3%)}40%{transform:translate(4%,-6%)}60%{transform:translate(-3%,5%)}80%{transform:translate(6%,2%)}100%{transform:translate(0,0)}}
    #rsOutBtn{position:fixed;z-index:6;right:calc(12px + env(safe-area-inset-right));top:calc(12px + env(safe-area-inset-top));width:44px;height:44px;border-radius:50%;font-size:20px;padding:0}
    .mobile #rsOutBtn{right:calc(122px + env(safe-area-inset-right))} .sitting #rsOutBtn{display:none}
    .rs-mark{position:fixed;z-index:5;transform:translate(-50%,-100%);pointer-events:auto}`);
  document.head.appendChild(style);
  function letterbox(on, caption) {
    bars.hidden = !on; const [t, b] = bars.querySelectorAll('i'), cap = bars.querySelector('.cap');
    if (on) { const W = innerWidth, Hh = innerHeight, A = 2000 / 923; if (W / Hh < A) { const vis = W / A, bar = (Hh - vis) / 2; Object.assign(t.style, { left: 0, right: 0, top: 0, height: bar + 'px', width: '' }); Object.assign(b.style, { left: 0, right: 0, bottom: 0, height: bar + 'px', top: '', width: '' }); }
      else { const vis = Hh * A, bar = (W - vis) / 2; Object.assign(t.style, { top: 0, bottom: 0, left: 0, width: bar + 'px', height: '' }); Object.assign(b.style, { top: 0, bottom: 0, right: 0, width: bar + 'px', height: '', left: '' }); }
      cap.textContent = caption || ''; cap.style.opacity = 0; if (caption) setTimeout(() => cap.style.opacity = 1, 300); setTimeout(() => cap.style.opacity = 0, 5200); }
  }
  let photoView = null;
  function june2014() {
    if (seated) stand(); if (memory) setMemory(false); setMode('day');
    const c = EXT.photoCam; rig.position.set(c.x, 0, c.z); ctx.setLook(THREE.MathUtils.degToRad(c.yawDeg), THREE.MathUtils.degToRad(c.pitchDeg)); ctx.setEye(c.h);
    const a = innerWidth / innerHeight, A = 2000 / 923, hf = THREE.MathUtils.degToRad(c.hfov), eff = Math.min(a, A);
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(hf / 2) / eff)) * (a < A ? 1 : 1); camera.updateProjectionMatrix();
    photoView = { x: rig.position.x, z: rig.position.z }; letterbox(true, 'June 2014 — Rose Street'); ctx.emit('outside', { camera: 'june2014' });
  }
  function endPhotoView() { if (!photoView) return; photoView = null; letterbox(false); dispatchEvent(new Event('resize')); ctx.setEye(ctx.eye); }
  ctx.anims.push({ update() { if (photoView && (Math.abs(rig.position.x - photoView.x) > 0.01 || Math.abs(rig.position.z - photoView.z) > 0.01)) endPhotoView(); return true; } });
  addEventListener('resize', () => { if (photoView) setTimeout(() => { if (photoView) { const c = EXT.photoCam, a = innerWidth / innerHeight, A = 2000 / 923; camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(c.hfov) / 2) / Math.min(a, A))); camera.updateProjectionMatrix(); letterbox(true); } }, 50); });

  // ================================================================ cinematic approach (from across the street up to the screen door)
  const cine = { on: false, t: 0, dur: 30 };
  const path = new THREE.CatmullRomCurve3([[-1.5, 1.65, 24.5], [-2.2, 1.66, 21.0], [-3.0, 1.66, 16.5], [-3.9, 1.66, 12.0], [-4.3, 1.66, 8.2], [-4.36, 1.65, 5.2]].map(p => new THREE.Vector3(...p)));
  const lookAt = new THREE.CatmullRomCurve3([[-2.0, 2.2, 3.7], [-2.6, 2.0, 3.7], [-3.4, 1.9, 3.7], [-4.2, 1.7, 3.7], [-4.36, 1.55, 3.7]].map(p => new THREE.Vector3(...p)));
  function startCine() { if (seated) stand(); endPhotoView(); cine.on = true; cine.t = 0; panel(false); letterbox(true, memory ? '2207 Rose Street' : ''); if (!memory && mode === 'night') setMode('day', false); ctx.releaseCursor(); }
  function stopCine() { if (!cine.on) return; cine.on = false; letterbox(false); ctx.setEye(ctx.eye); ctx.recapture(); }
  ctx.anims.push({ update(dt) { if (!cine.on) return true; cine.t += dt; const u = Math.min(1, cine.t / cine.dur), e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
    const p = path.getPointAt(e), l = lookAt.getPointAt(e); rig.position.set(p.x, 0, p.z); ctx.setEye(p.y); const dx = l.x - p.x, dz = l.z - p.z, dy = l.y - p.y; ctx.setLook(Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz)));
    if (u >= 1) stopCine(); return true; } });
  addEventListener('pointerdown', () => { if (cine.on && cine.t > 0.4) stopCine(); }, true);

  // ================================================================ Rose Street Memory Mode
  const fx = el('div', { id: 'rsMemFx', hidden: true }, el('b')); document.body.appendChild(fx);
  { const c = document.createElement('canvas'); c.width = c.height = 160; const x = c.getContext('2d'), d = x.createImageData(160, 160); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); fx.firstChild.style.backgroundImage = `url(${c.toDataURL()})`; }
  let pad = null;
  function setMemory(on) {
    memory = on; store.set('outside:memory', on); fx.hidden = !on;
    renderer.domElement.style.filter = on ? 'sepia(.26) saturate(1.1) contrast(1.05) brightness(1.04) hue-rotate(-6deg)' : '';
    apply(on ? 'memory' : mode); markers.forEach(m => m.node.visible = on); renderMarks();
    // a very quiet warm chord under the yard sounds
    if (on && bus && !pad) { const A = AC(); pad = { g: A.createGain(), o: [] }; pad.g.gain.value = 0; pad.g.connect(bus.in); [196, 246.9, 293.7, 392].forEach((f, i) => { const o = A.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.detune.value = (i - 1.5) * 4; o.connect(pad.g); o.start(); pad.o.push(o); }); pad.g.gain.setTargetAtTime(0.006, A.currentTime, 3); }
    if (!on && pad) { const p2 = pad; pad = null; p2.g.gain.setTargetAtTime(0, AC().currentTime, 1); setTimeout(() => p2.o.forEach(o => o.stop()), 4000); }
    ctx.emit('outside', { memory: on }); syncPanel();
  }
  // memory markers: a soft light where something happened, with a note and a photo from this device
  const markers = []; const markTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,240,200,1)'); g.addColorStop(0.3, 'rgba(255,200,120,.7)'); g.addColorStop(1, 'rgba(255,180,90,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  async function loadMarks() { const list = (await idbGet('memories')) || []; list.forEach(addMarkNode); }
  function addMarkNode(m) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: markTex, transparent: true, depthWrite: false, fog: false })); s.scale.set(0.45, 0.45, 0.45); s.position.set(m.x, 1.25, m.z); s.visible = memory; scene.add(s);
    const hit = new THREE.Mesh(new THREE.SphereGeometry(0.25, 8, 6), new THREE.MeshBasicMaterial({ visible: false })); s.add(hit);
    const mk = { ...m, node: s }; markers.push(mk); let t = Math.random() * 6; ctx.anims.push({ update(dt) { t += dt; s.position.y = 1.25 + Math.sin(t) * 0.05; s.material.opacity = 0.75 + Math.sin(t * 1.7) * 0.2; return markers.includes(mk); } });
    ctx.registerThing('memory_' + m.id, { kind: 'memory', label: m.title || 'A memory', node: s, isOn: () => false, state: () => 'memory', verb: () => 'Remember', toggle() { if (memory) showMark(mk); } });
  }
  async function saveMarks() { await idbSet('memories', markers.map(({ node, ...m }) => m)); }
  const MV = el('div', { class: 'rs-panel rs-ui', hidden: true, style: 'left:50%;top:50%;transform:translate(-50%,-50%);width:min(380px,92vw);max-height:86vh;overflow:auto' }); document.body.appendChild(MV);
  let mvOpen = false; hooks.busy.push(() => mvOpen || !P.hidden);
  function closeMV() { mvOpen = false; MV.hidden = true; ctx.recapture(); }
  function showMark(m) {
    mvOpen = true; MV.hidden = false; ctx.releaseCursor(); MV.innerHTML = '';
    const img = el('img', { style: 'width:100%;border-radius:8px;margin:6px 0;display:none' }); if (m.photo) { img.src = URL.createObjectURL(m.photo); img.style.display = 'block'; }
    MV.append(el('button', { class: 'rs-x' }, '✕'), el('h3', {}, m.title || 'A memory'), img, el('div', { class: 'rs-note', style: 'white-space:pre-wrap;max-width:none' }, m.note || ''), el('div', { class: 'rs-row' }, el('button', { 'data-del': 1 }, 'Remove this memory')));
    tap(MV.querySelector('.rs-x'), closeMV);
    tap(MV.querySelector('[data-del]'), async () => { const i = markers.indexOf(m); if (i >= 0) { markers.splice(i, 1); scene.remove(m.node); delete ctx.things['memory_' + m.id]; await saveMarks(); } closeMV(); toast('Memory removed from this device'); });
  }
  function addMemoryForm() {
    mvOpen = true; MV.hidden = false; ctx.releaseCursor(); MV.innerHTML = ''; let photo = null;
    const title = el('input', { placeholder: 'What happened here?', style: 'width:100%;box-sizing:border-box;padding:7px;border-radius:7px;border:1px solid #b89a60;background:#1d120a;color:#f3e6cf;font:14px system-ui' });
    const note = el('textarea', { placeholder: 'Write it down while you remember…', rows: 5, style: 'width:100%;box-sizing:border-box;padding:7px;border-radius:7px;border:1px solid #b89a60;background:#1d120a;color:#f3e6cf;font:14px system-ui;margin-top:6px' });
    const file = el('input', { type: 'file', accept: 'image/*', style: 'display:none' }); file.addEventListener('change', () => { photo = file.files[0] || null; pick.textContent = photo ? '📷 ' + photo.name : '📷 Add a photo'; });
    const pick = el('button', {}, '📷 Add a photo');
    MV.append(el('button', { class: 'rs-x' }, '✕'), el('h3', {}, 'Leave a memory here'), title, note, file, el('div', { class: 'rs-row' }, pick, el('button', { 'data-save': 1 }, 'Save memory')), el('div', { class: 'rs-note' }, 'Saved on this device only. Nothing is uploaded.'));
    tap(MV.querySelector('.rs-x'), closeMV); tap(pick, () => file.click());
    tap(MV.querySelector('[data-save]'), async () => { const p = rig.position, f = new THREE.Vector3(); camera.getWorldDirection(f); const m = { id: Date.now().toString(36), x: p.x + f.x * 0.9, z: p.z + f.z * 0.9, title: title.value.trim(), note: note.value, photo }; addMarkNode(m); await saveMarks(); closeMV(); toast('Memory saved here'); });
    setTimeout(() => title.focus(), 50);
  }
  function renderMarks() {}
  hooks.keydown.push(e => { if (mvOpen) { if (e.code === 'Escape') closeMV(); return e.code === 'Escape' || /INPUT|TEXTAREA/.test(document.activeElement?.tagName || ''); } return false; });
  loadMarks();

  // ================================================================ outdoor panel
  const btn = el('button', { class: 'rs-ui rs-btn', id: 'rsOutBtn', title: 'Outside: time of day, Memory Mode, camera (O)' }, '☀'); document.body.appendChild(btn);
  const P = el('div', { class: 'rs-panel rs-ui', hidden: true, style: 'right:calc(10px + env(safe-area-inset-right));top:calc(64px + env(safe-area-inset-top));width:min(300px,92vw);max-height:80vh;overflow:auto' }); document.body.appendChild(P);
  function panel(v) { P.hidden = !v; if (v) { ctx.releaseCursor(); syncPanel(); } else if (!mvOpen) ctx.recapture(); }
  tap(btn, () => panel(P.hidden));
  function syncPanel() {
    if (P.hidden) return; P.innerHTML = '';
    P.append(el('button', { class: 'rs-x' }, '✕'), el('h3', {}, '2207 Rose Street — outside'),
      el('div', { class: 'rs-row' }, ...['sunrise', 'day', 'sunset', 'night', 'rain'].map(m => el('button', { 'data-m': m, class: mode === m && !memory ? 'on' : '' }, PRESETS[m].label))),
      el('div', { class: 'rs-row', style: 'align-items:center;gap:8px' }, el('span', {}, '🕒'), el('input', { type: 'range', min: 4.5, max: 21.5, step: 0.05, value: live ? nowHour() : hour, 'data-hour': 1, style: 'flex:1' }), el('b', { 'data-hl': 1, style: 'min-width:64px;text-align:right' }, fmtH(live ? nowHour() : hour))),
      el('div', { class: 'rs-row', style: 'align-items:center;gap:4px' }, el('span', { style: 'font-size:12px;opacity:.85' }, 'Front faces'), ...[['N', 0], ['E', 90], ['S', 180], ['W', 270]].map(([n, a]) => el('button', { 'data-face': a, class: facing === a ? 'on' : '', style: 'padding:4px 9px' }, n))),
      el('label', { class: 'rs-row', style: 'align-items:center;gap:6px;cursor:pointer' }, (() => { const c = el('input', { type: 'checkbox', 'data-live': 1 }); c.checked = live && mode === 'clock'; return c; })(), 'Match the real time of day'),
      el('div', { class: 'rs-row' }, el('button', { 'data-mem': 1, class: memory ? 'on' : '' }, memory ? '✦ Memory Mode on' : '✦ Memory Mode'), memory ? el('button', { 'data-add': 1 }, '＋ Leave a memory here') : null),
      el('div', { class: 'rs-row' }, el('button', { 'data-cam': 1 }, '📷 June 2014 — Rose Street'), el('button', { 'data-cine': 1 }, '▶ Walk up to the house')),
      el('div', { class: 'rs-row' }, el('button', { 'data-go': 'carport' }, 'Go to the carport'), el('button', { 'data-go': 'in' }, 'Back inside')),
      el('div', { class: 'rs-row' }, el('button', { 'data-lapse': 1 }, lapse ? '■ Stop the time-lapse' : '🌅 Watch the sun come up'), el('button', { 'data-gfx': 1 }, '✨ Graphics: ' + (ext.gfx ? ext.gfx.label() : '…'))),
      el('div', { class: 'rs-row' }, el('button', { 'data-lay': 1 }, '📐 Layout editor')),
      el('div', { class: 'rs-note' }, isMobile ? 'Open the front door, then the screen door, to walk outside.' : 'O opens this panel. Open the front door, then the screen door, to walk outside.'));
    tap(P.querySelector('.rs-x'), () => panel(false));
    P.querySelectorAll('[data-m]').forEach(b => tap(b, () => { if (memory) setMemory(false); setMode(b.dataset.m); }));
    P.querySelectorAll('[data-face]').forEach(b => tap(b, () => { facing = +b.dataset.face; store.set('outside:facing', facing); remakeSunrise(); if (!memory && (mode === 'clock' || mode === 'sunrise')) apply(mode); syncPanel(); }));
    const hs = P.querySelector('[data-hour]'), hl = P.querySelector('[data-hl]'); let tq = 0;
    hs.addEventListener('input', () => { hour = +hs.value; live = false; store.set('outside:live', false); store.set('outside:hour', hour); hl.textContent = fmtH(hour); if (memory) setMemory(false);
      const now = performance.now(); if (now - tq > 120) { tq = now; mode = 'clock'; apply('clock'); } });
    hs.addEventListener('change', () => { setMode('clock'); });
    P.querySelector('[data-live]').addEventListener('change', e => { live = e.target.checked; store.set('outside:live', live); if (live) { if (memory) setMemory(false); setMode('clock'); } });
    tap(P.querySelector('[data-mem]'), () => setMemory(!memory)); const ad = P.querySelector('[data-add]'); if (ad) tap(ad, () => { panel(false); addMemoryForm(); });
    tap(P.querySelector('[data-lapse]'), () => { sunriseLapse(); syncPanel(); }); tap(P.querySelector('[data-gfx]'), () => { if (ext.gfx) { ext.gfx.next(); syncPanel(); } });
    tap(P.querySelector('[data-lay]'), () => { panel(false); if (ext.openLayout) ext.openLayout(); else toast('The layout editor is still loading'); });
    tap(P.querySelector('[data-cam]'), () => { panel(false); june2014(); }); tap(P.querySelector('[data-cine]'), () => startCine());
    P.querySelectorAll('[data-go]').forEach(b => tap(b, () => { panel(false); if (seated) stand(); endPhotoView(); if (b.dataset.go === 'in') ctx.api.teleport(ctx.meta.spawn.x, ctx.meta.spawn.z, ctx.meta.spawn.yawDeg); else ctx.api.teleport(-4.6, 6.4, 180, -4); }));
  }
  hooks.keydown.push(e => { if (!P.hidden && e.code === 'Escape') { panel(false); return true; } return false; });

  // ================================================================ start
  function fmtH(h) { const H2 = Math.floor(h), m = Math.round((h - H2) * 60) % 60, hh = ((H2 + 11) % 12) + 1; return hh + ':' + String(m).padStart(2, '0') + (H2 < 12 ? ' am' : ' pm'); }
  setInterval(() => { if (live && mode === 'clock' && !memory) apply('clock'); }, 60000);   // real time: move the sun once a minute
  apply(mode);
  if (store.get('outside:memory', false) || ctx.Q.has('memory')) setMemory(true);
  if (ctx.Q.get('view') === 'june2014') setTimeout(june2014, 300);
  Object.assign(ctx.api, {
    outside: {
      time: (m) => { if (typeof m === 'number') { hour = m; live = false; setMode('clock'); } else if (m) setMode(m); return memory ? 'memory' : mode === 'clock' ? hour : mode; },
      sun: () => cur && cur.elev, memory: (on) => { if (on != null) setMemory(!!on); return memory; },
      camera: (name) => { if (name === 'june2014') june2014(); return !!photoView; }, approach: () => { startCine(); return true; }, stopApproach: () => stopCine(),
      sit: (n) => { const c = ext.chairs[(n || 1) - 1]; if (c) sit(c); return !!seated; }, stand: () => { stand(); return true; }, panel: (v) => { panel(v !== false); return !P.hidden; },
      inside: () => ext.inside(rig.position.x, rig.position.z), memories: () => markers.map(m => ({ title: m.title, x: m.x, z: m.z })),
    },
  });
  // a sunrise time-lapse: 4:40 → 8:00 in about 40 seconds
  let lapse = null;
  function sunriseLapse() { if (lapse) { clearInterval(lapse); lapse = null; return false; } if (memory) setMemory(false); hour = 4.65; live = false; mode = 'clock';
    lapse = setInterval(() => { hour += 0.025; apply('clock'); if (hour >= 8) { clearInterval(lapse); lapse = null; store.set('outside:hour', hour); store.set('outside:time', 'clock'); } }, 300); return true; }
  return { apply, setMode, setMemory, june2014, startCine, sun, sunTarget, hemi, sky, setShadows, sunriseLapse, get preset() { return cur; }, get shadows() { return shadows; }, get indoorK() { return k; } };
}
