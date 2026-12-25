// Trees, shrubs, grass and fallen leaves. Foliage is made of thousands of alpha-cut leaf cards
// (one instanced draw per kind) that cast dappled shadows and sway a little in the breeze.
import { THREE, mtx, R, rnd, seed, pick } from './kit.js';

// placements (from the photos; positions estimated). s = size
export const TREES = [
  { kind: 'cedar', x: -4.7, z: -1.55, h: 16 },                        // tall red-barked tree in front of the porch
  { kind: 'oak', x: 11.4, z: -2.9, s: 1.15, sign: true },             // big trunk just inside the gate (white sign on it)
  { kind: 'oak', x: 8.2, z: -6.4, s: .85 }, { kind: 'oak', x: 9.0, z: -7.4, s: .7 },
  { kind: 'oak', x: 15.8, z: -10.5, s: 1.0 }, { kind: 'oak', x: 13.5, z: -20, s: 1.05 }, { kind: 'oak', x: 11.1, z: -16.4, s: .62 }, { kind: 'oak', x: -8.5, z: -22.5, s: .8 }, { kind: 'oak', x: -14, z: -26, s: .9 },
  { kind: 'myrtle', x: -6.6, z: .75, h: 3.8 }, { kind: 'myrtle', x: -9.1, z: .8, h: 4.2 }, { kind: 'myrtle', x: -13.2, z: .85, h: 3.6 }, { kind: 'myrtle', x: -17.0, z: .8, h: 3.9 },
  // down the block / across the street (generic)
  ...[[-25, 17.6, .9], [10, 18.2, 1.0], [28, 17.6, .95], [45, 18, .9], [-50, 18, 1], [62, 18, .9], [36, -2.5, 1.0], [-52, -2.5, .9], [-40, -20, 1.1], [30, -24, 1.1]].map(([x, z, s]) => ({ kind: 'oak', x, z, s, far: true })),
];

const V = (x, y, z) => new THREE.Vector3(x, y, z);
function windMaterial(mat, amp, tipOnly = false) {
  mat.userData.uniforms = { uTime: { value: 0 } };
  mat.onBeforeCompile = sh => { sh.uniforms.uTime = mat.userData.uniforms.uTime;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      vec3 ip = instanceMatrix[3].xyz; float sc = length(instanceMatrix[0].xyz) + 0.0001;
      float ph = ip.x * 0.35 + ip.z * 0.27 + ip.y * 0.2;
      float sw = sin(uTime * 1.3 + ph) * 0.65 + sin(uTime * 3.1 + ph * 2.3) * 0.3 + sin(uTime * 7.0 + ph * 5.0) * 0.08;
      float k = ${tipOnly ? 'uv.y' : '1.0'};
      transformed += vec3(sw, sw * 0.25, sw * 0.6) * (${amp.toFixed(3)} * k / sc);
      #endif`); };
  mat.customProgramCacheKey = () => 'wind' + amp + tipOnly; return mat;
}

export function buildPlants(ctx) {
  const { k, M, low, scene } = ctx, T = M.T, DENS = low ? .7 : 1;
  seed(4242);
  // instance buffers per foliage kind
  const kinds = {
    oak: { tex: T.leafOak, cards: [], amp: .05 }, broad: { tex: T.leafBroad, cards: [], amp: .04 }, cedar: { tex: T.leafCedar, cards: [], amp: .045 },
  };
  const cores = [];
  const COL = { oak: [0x5a7034, 0x66803a, 0x738c40, 0x51662e, 0x7d9446], myrtle: [0xb0381f, 0xc94e22, 0xd9792a, 0x9a2a1c, 0xb8a03a, 0x6f7a33], cedar: [0x3c5e36, 0x466a40, 0x385438, 0x507446],
    shrub: [0x41682f, 0x4e7838, 0x3a5e2c, 0x5a8442], potted: [0x3f7a34, 0x58913c, 0x2e6a2c], fern: [0x4f8a32, 0x5f9a3a, 0x447a2c], far: [0x5e7438, 0x6a7e3c, 0x546a32] };
  // a cluster of cards on the surface of a sphere, oriented outward so the canopy reads as a lit volume
  function cluster(kind, c, r, n, size, colKey, { core = true, droop = 0, flat = 1 } = {}) {
    const K = kinds[kind]; n = Math.max(3, Math.round(n * DENS));
    for (let i = 0; i < n; i++) {
      const d = V(R(-1, 1), R(-1, 1) * flat, R(-1, 1)); if (d.lengthSq() > 1 || d.lengthSq() < .01) { i--; continue; } d.normalize();
      const p = c.clone().addScaledVector(d, r * R(.45, 1)); p.y -= droop * Math.max(0, -d.y + .3) * r;
      const nrm = d.clone().add(V(R(-.6, .6), R(-.3, .6), R(-.6, .6))).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), nrm).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), R(0, 6.28)));
      const s = size * R(.75, 1.25);
      K.cards.push({ m: new THREE.Matrix4().compose(p, q, V(s, s, s)), c: pick(COL[colKey]) });
    }
    if (core && !low) cores.push({ p: c, r: r * .48, c: pick(COL[colKey]) });
  }
  // a sinuous limb made of short segments; children grow from its end; terminal points become leaf clusters
  function grow(p, dir, len, r, depth, o, mat) {
    const segs = Math.max(2, Math.round(len / 1.3)); let cur = p.clone(); const d = dir.clone();
    for (let i = 0; i < segs; i++) {
      d.add(V(R(-o.wig, o.wig), R(-.08, .14) + o.rise * (depth + 1) * .05, R(-o.wig, o.wig))).normalize();
      const nxt = cur.clone().addScaledVector(d, len / segs), r0 = r * (1 - i / segs * .4), r1 = r * (1 - (i + 1) / segs * .4);
      k.limb(cur, nxt, r0, Math.max(.012, r1), mat, depth < 1 ? (low ? 8 : 10) : depth < 2 ? 6 : 5);
      if (depth >= o.leafDepth - 1 && i > 0) o.leaves.push([nxt.clone(), depth]);
      cur = nxt;
    }
    if (depth >= o.maxDepth || r < .03) { o.leaves.push([cur, depth + 1]); return; }
    const n = depth === 0 ? 3 : 2 + (rnd() < .5 ? 1 : 0);
    for (let j = 0; j < n; j++) { const nd = d.clone().add(V(R(-.9, .9), R(-.1, .7), R(-.9, .9))).normalize(); grow(cur, nd, len * R(.55, .75), r * .58, depth + 1, o, mat); }
  }
  function liveOak(t) {
    const s = t.s, far = !!t.far, base = V(t.x, 0, t.z), tr = .4 * s, th = R(1.8, 2.6) * s;
    const top = V(t.x + R(-.2, .2), th, t.z + R(-.2, .2));
    k.limb(base, top, tr, tr * .82, M.oakBark, low ? 10 : 14); k.circC(t.x, t.z, tr + .05);
    k.add(new THREE.CylinderGeometry(tr * .95, tr * 1.6, .6, low ? 10 : 14, 1, true), M.oakBark, { matrix: mtx(t.x, .3, t.z), uv: false });
    // surface roots
    if (!far) for (let i = 0; i < 4; i++) { const a = i * 1.57 + R(-.4, .4); k.limb(V(t.x + Math.cos(a) * tr * .6, .12, t.z + Math.sin(a) * tr * .6), V(t.x + Math.cos(a) * tr * 2.6, -.04, t.z + Math.sin(a) * tr * 2.6), tr * .32, .03, M.oakBark, 6); }
    const o = { wig: .28, rise: .6, maxDepth: far || low ? 2 : 3, leafDepth: far ? 2 : 3, leaves: [] };
    const n = 4 + ((rnd() * 2) | 0);
    for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R(-.35, .35), el = R(.25, .75); grow(top, V(Math.cos(a), el, Math.sin(a)), R(4.2, 6) * s, tr * .62, 0, o, M.oakBark); }
    for (const [p, dpt] of o.leaves) { const big = dpt > o.maxDepth; if (!big && rnd() < .35) continue; cluster(far ? 'oak' : 'oak', p.clone().add(V(0, R(.2, .6), 0)), R(1.3, 1.9) * Math.min(1.1, s), far ? 22 : 30, R(1.1, 1.5), far ? 'far' : 'oak', { flat: .7, core: !far }); }
    if (t.sign) k.bx(t.x - .2, 1.55, t.z + tr + .02, t.x + .2, 1.85, t.z + tr + .05, M.sign);
  }
  // the yard oaks in the photos are tall water/laurel-oak types: straight trunk to ~6 m, steep limbs, high dense crown
  function uprightOak(t) {
    const s = t.s, tr = .3 * s, th = R(5.5, 7) * s, base = V(t.x, 0, t.z), lean = V(R(-.5, .5), 0, R(-.5, .5));
    const mid = V(t.x + lean.x * .4, th * .5, t.z + lean.z * .4), top = V(t.x + lean.x, th, t.z + lean.z);
    k.limb(base, mid, tr, tr * .9, M.oakBark, low ? 10 : 14); k.limb(mid, top, tr * .9, tr * .72, M.oakBark, low ? 10 : 14); k.circC(t.x, t.z, tr + .05);
    k.add(new THREE.CylinderGeometry(tr * .98, tr * 1.45, .5, low ? 10 : 14, 1, true), M.oakBark, { matrix: mtx(t.x, .25, t.z), uv: false });
    const o = { wig: .2, rise: 1.0, maxDepth: low ? 2 : 3, leafDepth: 2, leaves: [] };
    // a leader that keeps going up, plus 3-4 steep scaffold limbs, plus two lower side limbs off the trunk
    grow(top, V(R(-.15, .15), 1, R(-.15, .15)).normalize(), R(4.5, 6) * s, tr * .6, 0, o, M.oakBark);
    const n = 3 + ((rnd() * 2) | 0);
    for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R(-.4, .4); grow(top, V(Math.cos(a), R(1.1, 1.8), Math.sin(a)).normalize(), R(3.5, 5) * s, tr * .5, 1, o, M.oakBark); }
    for (let i = 0; i < 2; i++) { const a = R(0, 6.28), y = th * R(.72, .92); grow(V(t.x + lean.x * y / th, y, t.z + lean.z * y / th), V(Math.cos(a), R(.5, .9), Math.sin(a)).normalize(), R(2.5, 3.5) * s, tr * .32, 2, o, M.oakBark); }
    for (const [p, dpt] of o.leaves) { if (dpt < 2 && rnd() < .5) continue; cluster('oak', p.clone().add(V(0, R(.1, .5), 0)), R(1.4, 2.0) * Math.min(1.1, s), 30, R(.9, 1.3), 'oak', { flat: .75 }); }
    if (t.sign) k.bx(t.x - .2, 1.55, t.z + tr + .02, t.x + .2, 1.85, t.z + tr + .05, M.sign);
  }
  function cedar(t) {
    const h = t.h, base = V(t.x, 0, t.z), top = V(t.x + .3, h * .82, t.z - .25);
    k.limb(base, top, .52, .14, M.cedarBark, low ? 10 : 14); k.circC(t.x, t.z, .56);
    k.add(new THREE.CylinderGeometry(.5, .8, .6, 14, 1, true), M.cedarBark, { matrix: mtx(t.x, .25, t.z), uv: false });
    for (let i = 0; i < 16; i++) { const y = R(6.5, h * .85), a = R(0, 6.28), f = y / (h * .82), p0 = V(t.x + .3 * f, y, t.z - .25 * f), L2 = R(1, 2.4) * (1.15 - f * .5);
      const p1 = p0.clone().add(V(Math.cos(a) * L2, R(-.2, .8), Math.sin(a) * L2)); k.limb(p0, p1, .07, .02, M.cedarBark, 5);
      cluster('cedar', p1, R(.8, 1.3), 26, R(.8, 1.2), 'cedar', { flat: .8, core: false }); }
    for (let i = 0; i < 10; i++) { const f = R(.55, 1.02), y = 6 + f * (h - 6.5); cluster('cedar', V(t.x + .3 * y / h + R(-.6, .6), y, t.z - .25 * y / h + R(-.6, .6)), R(.9, 1.5) * (1.2 - f * .5), 30, R(.9, 1.3), 'cedar', { core: false }); }
    for (let i = 0; i < 5; i++) { const a = R(0, 6.28), y = R(7.5, 11); k.limb(V(t.x + .1, y - 1, t.z), V(t.x + Math.cos(a) * .9, y, t.z + Math.sin(a) * .9), .05, .02, M.cedarBark, 4); }   // dead twigs low down
  }
  function myrtle(t) {
    for (let i = 0; i < 5; i++) { const a = i * 1.3 + R(-.3, .3), lean = R(.25, .75), mid = V(t.x + Math.cos(a) * lean * .5, t.h * .45, t.z + Math.sin(a) * lean * .5), e = V(t.x + Math.cos(a) * lean, t.h * R(.75, .95), t.z + Math.sin(a) * lean);
      k.limb(V(t.x + Math.cos(a) * .07, 0, t.z + Math.sin(a) * .07), mid, .065, .045, M.myrtleBark, 7); k.limb(mid, e, .045, .02, M.myrtleBark, 6);
      cluster('broad', e.clone().add(V(0, .25, 0)), R(.55, .8), 26, R(.4, .6), 'myrtle', { flat: .8, core: false }); }
    k.circC(t.x, t.z, .25);
  }
  for (const t of TREES) (t.kind === 'oak' ? (t.far ? liveOak : uprightOak) : t.kind === 'cedar' ? cedar : myrtle)(t);
  // shrubs, potted plants, hanging ferns requested by the house
  for (const p of ctx.plantRequests) {
    if (p.kind === 'shrub') { cluster('broad', V(p.x, p.y + p.r * .8, p.z), p.r, 22, .32, 'shrub', { flat: .75 }); }
    if (p.kind === 'potted') cluster('broad', V(p.x, p.y + p.r * .45, p.z), p.r * .55, 12, .22, 'potted', { core: false, flat: .8 });
    if (p.kind === 'fern') cluster('cedar', V(p.x, p.y + .1, p.z), p.r, 30, .42, 'fern', { core: false, droop: 1.2 });
  }
  // more shrubs along the house sides and the west fence
  for (const [x, z, r] of [[-7.4, -4.4, .6], [-7.5, -6.8, .65], [-7.2, -9.5, .55], [-1.2, -1.0, .45], [1.8, -.7, .55], [-10.4, -3.5, .7], [-10.4, -6.5, .6], [6.1, -10.4, .5]]) cluster('broad', V(x, r * .85, z), r, 26, .34, 'shrub', { flat: .8 });

  // ---- build instanced meshes
  const updaters = [];
  for (const [name, K] of Object.entries(kinds)) {
    if (!K.cards.length) continue;
    const mat = windMaterial(new THREE.MeshStandardMaterial({ map: K.tex, alphaTest: .45, side: THREE.DoubleSide, roughness: .85, color: 0xffffff }), K.amp);
    const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, K.cards.length), col = new THREE.Color();
    K.cards.forEach((c, i) => { im.setMatrixAt(i, c.m); im.setColorAt(i, col.setHex(c.c).multiplyScalar(R(.85, 1.15))); });
    im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); im.userData.foliage = true; scene.add(im); updaters.push(mat);
  }
  if (cores.length) { const g = new THREE.IcosahedronGeometry(1, 1), mat = new THREE.MeshStandardMaterial({ map: T.leafOak, roughness: .95, color: 0xffffff }), im = new THREE.InstancedMesh(g, mat, cores.length), col = new THREE.Color();
    cores.forEach((c, i) => { im.setMatrixAt(i, mtx(c.p.x, c.p.y, c.p.z, R(0, 6), R(0, 6), 0, c.r, c.r * .8, c.r)); im.setColorAt(i, col.setHex(c.c).multiplyScalar(.85)); });
    im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); im.userData.foliage = true; scene.add(im); }

  // ---- grass tufts on the lawn (more of them near the front, where you walk)
  const inNoGrass = (x, z) => ctx.noGrass.some(([a, b, c, d]) => x > a && x < c && z > b && z < d);
  const oaks = TREES.filter(t => t.kind === 'oak' && !t.far);
  const shade = (x, z) => { let s = 0; for (const t of oaks) { const d = Math.hypot(x - t.x, z - t.z) / (t.s * 6.5); if (d < 1) s = Math.max(s, (1 - d) * (1 - d)); } return s; };
  { const g = new THREE.BufferGeometry(), pos = [], uv = [], idx = [];
    for (let j = 0; j < 3; j++) { const a = j * Math.PI / 3, cx = Math.cos(a) * .5, cz = Math.sin(a) * .5, b = pos.length / 3;
      pos.push(-cx, 0, -cz, cx, 0, cz, cx, 1, cz, -cx, 1, -cz); uv.push(0, 0, 1, 0, 1, 1, 0, 1); idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    // point the normals up so the tufts light like the lawn under them
    const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
    const want = low ? 4500 : 14000, mats = [], col = new THREE.Color(), list = [];
    let tries = 0; while (list.length < want && tries++ < want * 8) {
      const front = rnd() < .55; const x = front ? R(-27.5, 3.2) : R(-28, 20), z = front ? R(-3.6, 4.4) : R(-33.5, 0);
      if (inNoGrass(x, z)) continue; if (z > -3.6 && z < 0 && x > -7 && x < 4.6 && z < -2.6) continue;
      if (x > -7.1 && x < 5.8 && z < -3.4 && z > -19.6) continue; if (rnd() < shade(x, z) * 1.6) continue;
      list.push([x, z]); }
    const mat = windMaterial(new THREE.MeshStandardMaterial({ map: T.grassCard, alphaTest: .4, side: THREE.DoubleSide, roughness: 1, color: 0xffffff }), .06, true);
    const im = new THREE.InstancedMesh(g, mat, list.length);
    list.forEach(([x, z], i) => { const s = R(.09, .2); im.setMatrixAt(i, mtx(x, 0, z, R(0, 6.28), 0, 0, s * 2, s, s * 2)); im.setColorAt(i, col.setHex(pick([0x86a448, 0x94b050, 0xa0b458, 0xaeb664, 0x7c9a42])).multiplyScalar(R(.95, 1.2))); });
    im.receiveShadow = true; im.castShadow = false; im.computeBoundingSphere(); im.userData.foliage = true; scene.add(im); updaters.push(mat); }

  // ---- fallen leaves: oak litter under the canopies and on the gravel, red myrtle leaves along the sidewalk
  { const list = [], col = new THREE.Color(), n = low ? 1800 : 5000;
    for (let i = 0; i < n; i++) { const t = rnd() < .85 ? pick(oaks) : pick(TREES.filter(t => t.kind === 'myrtle')); const a = R(0, 6.28), rr = Math.sqrt(rnd()) * (t.kind === 'oak' ? t.s * 6.5 : 1.8);
      const x = t.x + Math.cos(a) * rr, z = t.z + Math.sin(a) * rr; if (x > -7 && x < 5.7 && z < -3.5 && z > -19.6) continue; if (z > 4.4 && z < 12.6) { if (rnd() < .85) continue; }
      list.push([x, z, t.kind]); }
    const mat = new THREE.MeshStandardMaterial({ map: T.fallen, alphaTest: .5, side: THREE.DoubleSide, roughness: .95, color: 0xffffff });
    const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, list.length);
    list.forEach(([x, z, kd], i) => { const s = R(.35, .6), y = (z > 4.4 && z < 12.6) ? -.12 : (z > 1.5 && z < 3) || (z > 14.4 && z < 16) ? .057 : .036; im.setMatrixAt(i, mtx(x, y, z, R(0, 6.28), -Math.PI / 2 + R(-.08, .08), 0, s, s, s));
      im.setColorAt(i, col.setHex(kd === 'oak' ? pick([0x8a6a3a, 0x6e5530, 0x9a7a40, 0x5a6a2e, 0xa0763a]) : pick([0xc0462a, 0xd06a2a, 0xa8301e, 0xc9952e]))); });
    im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im); }

  return t => { for (const m of updaters) m.userData.uniforms.uTime.value = t; };
}
