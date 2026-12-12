// Part 8: ✨ realism — daylight that comes in through the windows, sunbeams, a sun flare, eyes that adjust between
// the yard and the house, sharper shadows, and (on Ultra) extra-sharp shadows + a soft glow on bright lights.
// Three quality levels, remembered per device: Phone (no extra cost), High (shadows + window daylight),
// Ultra (everything, for a strong PC). Pick it in the ☀ panel → ✨ Graphics. ?gfx=phone|high|ultra overrides.
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { Lensflare, LensflareElement } from 'three/addons/objects/Lensflare.js';
import { store } from './common.js';
import { labelTexture } from './exterior-tex.js';

export default async function initRealism(ctx) {
  const ext = ctx.exterior, A = ext && ext.atmos; if (!A) return null;
  const { THREE, scene, renderer, camera, rig, isMobile } = ctx;
  const LEVELS = ['phone', 'high', 'ultra'], NAMES = { phone: 'Phone', high: 'High', ultra: 'Ultra' };
  let q = ctx.Q.get('gfx') || store.get('gfx:quality', isMobile ? 'phone' : 'high'); if (!LEVELS.includes(q)) q = 'high';
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const sunDir = new THREE.Vector3(), tmp = new THREE.Vector3();
  const elev = () => { const p = A.preset; return p && p.sun ? (p.elev != null ? p.elev : THREE.MathUtils.radToDeg(Math.asin(p.sun[0].y))) : -20; };
  const daylight = () => sm(-6, 15, elev());

  // ---------------------------------------------------------------- the living room's windows (from the model)
  const wins = [];
  for (const n of ['Window_1', 'Window_2', 'Window_3', 'Window_4']) {
    const o = ctx.byName(n); if (!o) continue; const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3());
    const front = s.x > s.z;   // front-wall windows are wide in x; the east ones are wide in z
    wins.push({ name: n, c, w: front ? s.x : s.z, h: s.y, inward: front ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(-1, 0, 0), b });
  }

  // window glass and sheer curtains let the sun through (so sunlight lands on the floor instead of stopping at the glass)
  ctx.world.traverse(o => { if (!o.isMesh) return; const m = [].concat(o.material)[0]; if (/glass|sheer|pane/i.test(o.name + ' ' + (m && m.name)) || (m && m.transparent && m.opacity < 0.9)) o.castShadow = false; });
  // the walk-in rooms' windows get daylight too (no sunbeams: their blinds are drawn)
  const roomWins = (ext.rooms && ext.rooms.windows) || [];
  // ---------------------------------------------------------------- 1) daylight through the windows (soft area lights, High/Ultra)
  RectAreaLightUniformsLib.init();
  const fills = [...wins, ...roomWins].map(w => { const l = new THREE.RectAreaLight(0xdfe8ff, 0, w.w * 0.95, w.h * 0.9); l.position.copy(w.c).addScaledVector(w.inward, 0.12); l.lookAt(tmp.copy(l.position).add(w.inward)); l.visible = false; scene.add(l); return l; });

  // ---------------------------------------------------------------- 2) sunbeams: a soft shaft of light from each window the sun shines on
  const beamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { col: { value: new THREE.Color(0xffd9a0) }, k: { value: 0 }, t: { value: 0 } },
    vertexShader: 'attribute float along; attribute vec2 uvq; varying float va; varying vec2 vq; varying vec3 wp; void main(){ va = along; vq = uvq; vec4 p = modelMatrix * vec4(position,1.0); wp = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `uniform vec3 col; uniform float k; uniform float t; varying float va; varying vec2 vq; varying vec3 wp;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))) * 43758.5453); }
      void main(){ float edge = smoothstep(0.0, 0.3, vq.x) * smoothstep(1.0, 0.7, vq.x) * vq.y;
        float fall = (1.0 - va) * (1.0 - va) * smoothstep(0.0, 0.08, va); float dust = 0.85 + 0.15 * sin(wp.x * 7.0 + t * 0.6) * sin(wp.y * 9.0 - t * 0.4) * sin(wp.z * 8.0 + t * 0.5);
        gl_FragColor = vec4(col * k * edge * fall * dust * 0.55, 1.0); }`,
  });
  const beams = wins.map(w => { const g = new THREE.BufferGeometry(); const m = new THREE.Mesh(g, beamMat); m.frustumCulled = false; m.visible = false; m.renderOrder = 5; scene.add(m); return { w, g, m }; });
  function buildBeam(B) {   // a box-like volume swept from the window opening along the sunlight, down to the floor
    const w = B.w, L = sunDir.clone().negate(), out = w.inward.clone().negate(), facing = sunDir.dot(out);
    if (facing < 0.08 || sunDir.y < 0.02) { B.m.visible = false; return; }
    const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), w.inward).normalize(), hw = w.w * 0.46, hh = w.h * 0.44;
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => w.c.clone().addScaledVector(right, a * hw).add(new THREE.Vector3(0, b * hh, 0)).addScaledVector(w.inward, 0.1));
    const len = Math.min(7, (w.c.y - w.h * 0.44 + 0.2) / Math.max(0.05, -L.y));   // until the bottom of the beam reaches the floor
    const ends = corners.map(p => p.clone().addScaledVector(L, len));
    const pos = [], along = [], uvq = [], quad = (a, b, c, d, ua, ub) => { for (const [p, al, u] of [[a, 0, ua[0]], [b, 0, ua[1]], [c, 1, ub[1]], [a, 0, ua[0]], [c, 1, ub[1]], [d, 1, ub[0]]]) { pos.push(p.x, p.y, p.z); along.push(al); uvq.push(...u); } };
    // soft-edged sheets inside the beam, three each way, so it reads as a hazy volume from any side with no hard outline
    const M2 = [[0, 1], [1, 1]];
    for (const f of [0.25, 0.5, 0.75]) {
      quad(corners[0].clone().lerp(corners[3], f), corners[1].clone().lerp(corners[2], f), ends[1].clone().lerp(ends[2], f), ends[0].clone().lerp(ends[3], f), M2, M2);
      quad(corners[0].clone().lerp(corners[1], f), corners[3].clone().lerp(corners[2], f), ends[3].clone().lerp(ends[2], f), ends[0].clone().lerp(ends[1], f), M2, M2); }
    B.g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); B.g.setAttribute('along', new THREE.Float32BufferAttribute(along, 1)); B.g.setAttribute('uvq', new THREE.Float32BufferAttribute(uvq, 2));
    B.g.computeBoundingSphere(); B.m.visible = true; B.facing = facing;
  }

  // ---------------------------------------------------------------- 3) the sun's glare when you look toward it outside
  const glow = labelTexture(THREE, 128, 128, (x, w, h) => { const g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.2, 'rgba(255,240,210,.55)'); g.addColorStop(1, 'rgba(255,220,170,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
  const ring = labelTexture(THREE, 128, 128, (x, w, h) => { const g = x.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(160,200,255,0)'); g.addColorStop(0.7, 'rgba(160,220,255,.35)'); g.addColorStop(1, 'rgba(160,200,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
  const flareLight = new THREE.PointLight(0xffffff, 0, 1); const flare = new Lensflare();
  flare.addElement(new LensflareElement(glow, isMobile ? 260 : 420, 0, new THREE.Color(0xfff1d8)));
  flare.addElement(new LensflareElement(ring, 70, 0.55)); flare.addElement(new LensflareElement(ring, 110, 0.8)); flare.addElement(new LensflareElement(glow, 50, 1.0, new THREE.Color(0xa8c8ff)));
  flareLight.add(flare); scene.add(flareLight);

  // ---------------------------------------------------------------- 4) Ultra: a soft glow on bright lights and the sun (loaded only when chosen)
  let composer = null, inFx = false, fxLoading = null;
  async function loadFx() {
    if (composer || fxLoading) return fxLoading; fxLoading = (async () => {
      const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }] = await Promise.all(['postprocessing/EffectComposer.js', 'postprocessing/RenderPass.js', 'postprocessing/UnrealBloomPass.js', 'postprocessing/OutputPass.js'].map(f => import('three/addons/' + f)));
      const size = renderer.getSize(new THREE.Vector2());
      composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera));
      composer.addPass(new UnrealBloomPass(size, 0.28, 0.5, 0.92)); composer.addPass(new OutputPass());
      addEventListener('resize', () => { if (composer) { const s2 = renderer.getSize(new THREE.Vector2()); composer.setSize(s2.x, s2.y); } });
    })(); return fxLoading;
  }
  const baseRender = renderer.render.bind(renderer);
  renderer.render = function (sc, cam) {
    if (q === 'ultra' && composer && !inFx && sc === scene && cam === camera && !renderer.xr.isPresenting) { inFx = true; try { composer.render(); } finally { inFx = false; } return; }
    return baseRender(sc, cam);
  };

  // ---------------------------------------------------------------- quality levels
  const baseExposure = renderer.toneMappingExposure;
  function setQuality(next, save = true) {
    q = next; if (save) store.set('gfx:quality', q);
    A.setShadows(q !== 'phone', q === 'ultra' ? 4096 : 2048);
    renderer.setPixelRatio(Math.min(devicePixelRatio, q === 'ultra' ? 2 : q === 'high' ? 1.5 : 1.25));
    if (q === 'ultra') loadFx().then(() => { const s2 = renderer.getSize(new THREE.Vector2()); composer && composer.setSize(s2.x, s2.y); });
    lastKey = ''; refresh(); ctx.shadowRefresh();
  }

  // ---------------------------------------------------------------- follow the time of day
  let lastKey = '';
  function refresh() {
    const p = A.preset, up = !!(p && p.sun) && elev() > -1;
    if (p && p.sun) sunDir.copy(p.sun[0]).normalize(); else sunDir.set(0, -1, 0);
    const key = sunDir.toArray().map(v => v.toFixed(3)).join() + q + (p && p.label);
    if (key === lastKey) return; lastKey = key;
    const day = daylight(), hemiCol = p && p.hemi ? new THREE.Color(p.hemi[0]) : new THREE.Color(0x223355), sunCol = p && p.sun ? new THREE.Color(p.sun[1]) : new THREE.Color(0);
    const rainy = p && p.rain;
    const allW = [...wins, ...roomWins];
    fills.forEach((l, i) => { const w = allW[i], blind = i >= wins.length; const lit = Math.max(0, sunDir.dot(w.inward.clone().negate())) * (up ? 1 : 0);
      l.visible = q !== 'phone' && day > 0.01; l.color.copy(hemiCol).lerp(new THREE.Color(0xffffff), 0.35).lerp(sunCol, 0.45 * lit); l.intensity = ((rainy ? 1.2 : 2.2) * day + 3.5 * lit * day * (rainy ? 0.2 : 1)) * (blind ? 0.6 : 1); });
    beamMat.uniforms.col.value.copy(sunCol).lerp(new THREE.Color(0xffffff), 0.25);
    beams.forEach(B => { if (!up || rainy || q === 'phone' && isMobile && !A.shadows) { B.m.visible = false; return; } buildBeam(B); });
    beamMat.uniforms.k.value = up && !rainy ? sm(-1, 6, elev()) * (1.25 - 0.6 * sm(20, 60, elev())) * (q === 'ultra' ? 0.45 : 1) : 0;
    flareLight.visible = up && !rainy;
  }

  // ---------------------------------------------------------------- every frame: eyes adjusting, the flare following the sun
  let expo = baseExposure;
  ctx.anims.push({ update(dt) {
    refresh(); beamMat.uniforms.t.value += dt;
    const k = A.indoorK, day = daylight(), up = flareLight.visible;
    // bright day outside reads a touch darker, a sunny room a touch brighter: like your eyes adjusting at the door
    const target = baseExposure * (1 + day * (0.18 * k - 0.1 * (1 - k)));
    expo += (target - expo) * Math.min(1, dt * 1.5); renderer.toneMappingExposure = expo;
    if (up) { camera.getWorldPosition(tmp); flareLight.position.copy(tmp).addScaledVector(sunDir, 240); flare.visible = k < 0.6 && q !== 'ultra'; }   // on Ultra the bloom pass gives the glare (the flare can't read back the post-processing buffer)
    return true; } });

  setQuality(q, false);
  ext.gfx = { label: () => NAMES[q], next: () => { setQuality(LEVELS[(LEVELS.indexOf(q) + 1) % LEVELS.length]); ctx.emit && ctx.emit('gfx', { quality: q }); }, set: v => LEVELS.includes(v) && setQuality(v), get: () => q };
  ctx.api.graphics = (v) => { if (v) ext.gfx.set(v); return q; };
  return ext.gfx;
}
