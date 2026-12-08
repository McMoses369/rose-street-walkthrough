// Part 7: "as photographed" layout.
// The June 2014 street photo is the mirror image of the house model: from the street the carport and
// front door are on the RIGHT and the two front windows with window units are on the LEFT.
// Rather than rebuild the rooms (and every coordinate the other parts use), the picture is shown
// mirrored left-to-right. All positions, colliders and saved settings stay exactly as they were.
// Input follows the screen (index.html reads ctx.mirror.on). Things that must never look backwards
// are flipped back on their own: piano keys and pedals, the family photos, the wall clock, and
// every canvas texture that carries writing (TV, disc player, PC screen, signs, house numbers).
// Switch it in the outside panel (☀ / O), or with ?mirror=0 / ?mirror=1. It's remembered per device.
// VR shows the model as built (there's no mirrored view in a headset).
import { store } from './common.js';

export default function initMirror(ctx) {
  const { THREE, scene, world, renderer, Q } = ctx;
  const M = ctx.mirror || (ctx.mirror = { on: false });

  // --- whole objects flipped back across their own width (or a host object's) -------------------
  const reflected = new Set();
  const groups = [];
  const localBox = (o) => {
    const inv = new THREE.Matrix4().copy(o.matrixWorld).invert(), box = new THREE.Box3(), tmp = new THREE.Box3(), m = new THREE.Matrix4();
    o.traverse(c => { if (c.isMesh && c.visible !== false) { if (!c.geometry.boundingBox) c.geometry.computeBoundingBox(); tmp.copy(c.geometry.boundingBox).applyMatrix4(m.multiplyMatrices(inv, c.matrixWorld)); box.union(tmp); } });
    return box;
  };
  // reflection plane: through the host's centre, normal = whichever of its local X / Z is longer (its width)
  function planeOf(host) {
    host.updateWorldMatrix(true, true);
    const b = localBox(host); if (b.isEmpty()) return null;
    const s = b.getSize(new THREE.Vector3()), axis = s.x >= s.z ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
    const c = b.getCenter(new THREE.Vector3()).applyMatrix4(host.matrixWorld);
    const n = axis.transformDirection(host.matrixWorld).normalize();
    // R = I - 2 n n^T about point c
    const R = new THREE.Matrix4().set(
      1 - 2 * n.x * n.x, -2 * n.x * n.y, -2 * n.x * n.z, 0,
      -2 * n.y * n.x, 1 - 2 * n.y * n.y, -2 * n.y * n.z, 0,
      -2 * n.z * n.x, -2 * n.z * n.y, 1 - 2 * n.z * n.z, 0, 0, 0, 0, 1);
    return new THREE.Matrix4().makeTranslation(c.x, c.y, c.z).multiply(R).multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z));
  }
  function reflect(o, P) {
    o.updateWorldMatrix(true, false);
    const W = new THREE.Matrix4().multiplyMatrices(P, o.matrixWorld);
    const L = o.parent ? new THREE.Matrix4().copy(o.parent.matrixWorld).invert().multiply(W) : W;
    L.decompose(o.position, o.quaternion, o.scale); o.updateMatrixWorld(true);
  }
  function addGroup(host, extras = []) {
    if (!host || reflected.has(host)) return;
    const objs = [host, ...extras.filter(Boolean)]; objs.forEach(o => reflected.add(o));
    groups.push({ host, objs, P: null });
  }
  const byName = n => world.getObjectByName(n) || scene.getObjectByName(n);
  const piano = byName('Piano');
  addGroup(piano, ['soft', 'sost', 'sustain'].map(id => byName('Pedal_' + id)).concat(scene.children.filter(o => o.isMesh && o.userData.pedalPlinth)));
  addGroup(byName('Electric_piano'));
  addGroup(byName('WallClock'));
  // photos that aren't riding along with the piano
  world.traverse(o => { if (/^Photo_\d+$/.test(o.name)) { let p = o.parent, inPiano = false; while (p) { if (p === piano) inPiano = true; p = p.parent; } if (!inPiano) addGroup(o); } });

  // --- canvas textures with writing on them: flip their u so they read correctly -----------------
  const insideReflected = (o) => { for (let p = o; p; p = p.parent) if (reflected.has(p)) return true; return false; };
  const flippedTex = new Set();
  function collectTextures() {
    const out = new Set();
    scene.traverse(o => {
      if (!(o.isMesh || o.isSprite) || insideReflected(o)) return;
      for (const m of [].concat(o.material)) for (const k of ['map', 'emissiveMap']) { const t = m && m[k]; if (t && t.isCanvasTexture && !t.userData.noMirror) out.add(t); }
    });
    return out;
  }
  function flipTex(t) {
    if (Math.abs(Math.sin(t.rotation)) > 0.7) { t.center.y = 0.5; t.repeat.y *= -1; } else { t.center.x = 0.5; t.repeat.x *= -1; }
    t.needsUpdate = true;
  }

  function set(on, save = true) {
    on = !!on && !renderer.xr.isPresenting;
    if (save) store.set('mirror', on);
    if (on === M.on) return M.on;
    for (const g of groups) { if (!g.P) g.P = planeOf(g.host); if (g.P) g.objs.forEach(o => reflect(o, g.P)); }   // a reflection is its own inverse
    if (on) { for (const t of collectTextures()) { flipTex(t); flippedTex.add(t); } }
    else { for (const t of flippedTex) flipTex(t); flippedTex.clear(); }
    M.on = on;
    renderer.domElement.style.transform = on ? 'scaleX(-1)' : '';
    if (ctx.shadowRefresh) ctx.shadowRefresh();
    ctx.emit && ctx.emit('mirror', { on });
    return on;
  }
  // textures made later (a new label, a channel overlay) get caught up every couple of seconds
  setInterval(() => { if (!M.on) return; for (const t of collectTextures()) if (!flippedTex.has(t)) { flipTex(t); flippedTex.add(t); } }, 2000);

  let beforeXR = null;
  renderer.xr.addEventListener('sessionstart', () => { beforeXR = M.on; set(false, false); });
  renderer.xr.addEventListener('sessionend', () => { if (beforeXR) set(true, false); beforeXR = null; });

  ctx.setMirror = set;
  ctx.api.mirror = (on) => on === undefined ? M.on : set(on);
  const q = Q.get('mirror'), want = q != null ? q !== '0' : store.get('mirror', true);
  set(want, q == null ? false : true);
  return { set, get on() { return M.on; } };
}
