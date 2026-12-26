// Shared building kit for the Clements St scene: noise, seeded randomness, procedural textures,
// and a geometry batcher that merges everything static into one mesh per material.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
export { THREE, mergeGeometries, mergeVertices };

// ------------------------------------------------------------ randomness + noise
let _seed = 1013;
export function seed(s) { _seed = s; }
export function rnd() { _seed = (_seed * 16807) % 2147483647; return (_seed - 1) / 2147483646; }
export const R = (a, b) => a + (b - a) * rnd();
export const pick = a => a[(rnd() * a.length) | 0];
function hash3(x, y, z) { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); }
const sm = t => t * t * (3 - 2 * t), L = (a, b, t) => a + (b - a) * t;
export function vnoise(x, y, z = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), u = sm(x - xi), v = sm(y - yi), w = sm(z - zi), c = (i, j, k) => hash3(xi + i, yi + j, zi + k);
  return L(L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v), L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w) * 2 - 1;
}
export function fbm(x, y, z = 0, oct = 4) { let a = 0, f = 1, s = .5, t = 0; for (let i = 0; i < oct; i++) { a += vnoise(x * f, y * f, z * f) * s; t += s; f *= 2.03; s *= .5; } return a / t; }
// periodic 2D noise so pixel textures tile without seams (period p lattice cells)
function hash2p(x, y, px, py) { x = ((x % px) + px) % px; y = ((y % py) + py) % py; return hash3(x, y, 7.3); }
// px / py = how many lattice cells fit across the tile in x / y (use the same multipliers as the coordinates)
export function pnoise(x, y, px, py = px) { const xi = Math.floor(x), yi = Math.floor(y), u = sm(x - xi), v = sm(y - yi); return L(L(hash2p(xi, yi, px, py), hash2p(xi + 1, yi, px, py), u), L(hash2p(xi, yi + 1, px, py), hash2p(xi + 1, yi + 1, px, py), u), v) * 2 - 1; }
export function pfbm(x, y, px, oct = 4, py = px) { let a = 0, f = 1, s = .5, t = 0; for (let i = 0; i < oct; i++) { a += pnoise(x * f, y * f, Math.round(px * f), Math.round(py * f)) * s; t += s; f *= 2; s *= .5; } return a / t; }

// ------------------------------------------------------------ canvases + textures
export function canvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
export function tex(c, { repeat = [1, 1], srgb = true, aniso = 16 } = {}) {
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}
// draw something so it wraps across the tile edges (for seamless speckles)
export function wrapped(w, h, x, y, r, fn) { for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { if (x + dx + r < 0 || x + dx - r > w || y + dy + r < 0 || y + dy - r > h) continue; fn(x + dx, y + dy); } }
// per-pixel fill: fn(u,v) -> [r,g,b,(a)] 0..255
export function pixels(c, fn) {
  const g = c.getContext('2d'), w = c.width, h = c.height, im = g.getImageData(0, 0, w, h), d = im.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 4, p = fn(x / w, y / h, x, y); d[o] = p[0]; d[o + 1] = p[1]; d[o + 2] = p[2]; d[o + 3] = p.length > 3 ? p[3] : 255; }
  g.putImageData(im, 0, 0); return c;
}
// tangent-space normal map from a grayscale height canvas (wraps at the edges)
export function normalFromHeight(hc, strength = 2) {
  const w = hc.width, h = hc.height, src = hc.getContext('2d').getImageData(0, 0, w, h).data, out = canvas(w, h), g = out.getContext('2d'), im = g.createImageData(w, h), d = im.data;
  const H = (x, y) => src[((((y + h) % h) * w + ((x + w) % w)) * 4)] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength, l = Math.hypot(dx, dy, 1), o = (y * w + x) * 4;
    d[o] = (-dx / l * .5 + .5) * 255; d[o + 1] = (dy / l * .5 + .5) * 255; d[o + 2] = (1 / l * .5 + .5) * 255; d[o + 3] = 255;
  }
  g.putImageData(im, 0, 0); return tex(out, { srgb: false });
}

// ------------------------------------------------------------ transforms
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
export function mtx(x, y, z, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) { return new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.set(sx, sy, sz)); }
export const UP = new THREE.Vector3(0, 1, 0);

// ------------------------------------------------------------ the batcher
export class Kit {
  constructor(scene, { low = false } = {}) { this.scene = scene; this.low = low; this.batch = new Map(); this.colliders = []; this.noShadow = new Set(); }
  // world-space planar UVs in metres, so every texture keeps one scale on every face
  static worldUV(geo) {
    const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); let u, v;
      if (ay >= ax && ay >= az) { u = p.getX(i); v = -p.getZ(i); } else if (ax >= az) { u = -p.getZ(i) * Math.sign(n.getX(i) || 1); v = p.getY(i); } else { u = p.getX(i) * Math.sign(n.getZ(i) || 1); v = p.getY(i); }
      uv[i * 2] = u; uv[i * 2 + 1] = v; }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return geo;
  }
  add(geo, mat, { uv = true, matrix = null } = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone(); if (matrix) g.applyMatrix4(matrix);
    if (!g.attributes.normal) g.computeVertexNormals(); if (uv || !g.attributes.uv) Kit.worldUV(g);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.clearGroups(); (this.batch.get(mat) || this.batch.set(mat, []).get(mat)).push(g); return g;
  }
  // box by world min/max corners
  bx(x0, y0, z0, x1, y1, z1, mat) { return this.add(new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)), mat, { matrix: mtx((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2) }); }
  // a local frame: u = right, v = up, s = out of the wall. Returns a box function in that frame.
  frame(x, y, z, ry = 0) {
    const F = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), k = this;
    const f = (u0, v0, s0, u1, v1, s1, mat) => k.add(new THREE.BoxGeometry(Math.abs(u1 - u0), Math.abs(v1 - v0), Math.abs(s1 - s0)), mat, { matrix: F.clone().multiply(mtx((u0 + u1) / 2, (v0 + v1) / 2, (s0 + s1) / 2)) });
    f.geo = (geo, mat, local = new THREE.Matrix4(), opts = {}) => k.add(geo, mat, { matrix: F.clone().multiply(local), ...opts });
    f.matrix = F; f.point = (u, v, s) => new THREE.Vector3(u, v, s).applyMatrix4(F); return f;
  }
  cyl(x, y0, z, r0, r1, h, mat, seg = 12, open = false) { return this.add(new THREE.CylinderGeometry(r1, r0, h, seg, 1, open), mat, { matrix: mtx(x, y0 + h / 2, z) }); }
  // cylinder from a to b (keeps its own wrap-around UVs, scaled to metres)
  limb(a, b, r0, r1, mat, seg = 8, open = true) {
    const d = new THREE.Vector3().subVectors(b, a), len = d.length(); const g = new THREE.CylinderGeometry(r1, r0, len, seg, Math.max(1, Math.round(len / 1.2)), open);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(.5, (r0 + r1) * 3.14), uv.getY(i) * len);
    const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), new THREE.Vector3(1, 1, 1));
    return this.add(g, mat, { matrix: m, uv: false });
  }
  // flat polygon (convex, ordered) with explicit uv function
  poly(points, mat, uvFn) {
    const pos = [], uvs = []; for (let i = 1; i < points.length - 1; i++) for (const p of [points[0], points[i], points[i + 1]]) { pos.push(p[0], p[1], p[2]); const t = uvFn ? uvFn(p) : [p[0], p[1]]; uvs.push(t[0], t[1]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.computeVertexNormals();
    return this.add(g, mat, { uv: false });
  }
  // a beam (box) between two points with a given cross-section, rolled so its "up" stays near world up
  beam(a, b, w, h, mat) {
    const d = new THREE.Vector3().subVectors(b, a), len = d.length(), dir = d.clone().normalize();
    const side = new THREE.Vector3().crossVectors(dir, Math.abs(dir.y) > .95 ? new THREE.Vector3(1, 0, 0) : UP).normalize(), up = new THREE.Vector3().crossVectors(side, dir);
    const m = new THREE.Matrix4().makeBasis(dir, up, side).setPosition(a.clone().add(b).multiplyScalar(.5));
    return this.add(new THREE.BoxGeometry(len, h, w), mat, { matrix: m });
  }
  // colliders: convex polygons in x/z the player cannot walk into
  rectC(x0, z0, x1, z1) { const c = { poly: [[Math.min(x0, x1), Math.min(z0, z1)], [Math.max(x0, x1), Math.min(z0, z1)], [Math.max(x0, x1), Math.max(z0, z1)], [Math.min(x0, x1), Math.max(z0, z1)]], active: true }; this.colliders.push(c); return c; }
  segC(xa, za, xb, zb, t = .08) { const dx = xb - xa, dz = zb - za, l = Math.hypot(dx, dz), nx = -dz / l * t, nz = dx / l * t; const c = { poly: [[xa + nx, za + nz], [xb + nx, zb + nz], [xb - nx, zb - nz], [xa - nx, za - nz]], active: true }; this.colliders.push(c); return c; }
  circC(x, z, r) { const p = []; for (let i = 0; i < 8; i++) p.push([x + Math.cos(i / 8 * 6.283) * r, z + Math.sin(i / 8 * 6.283) * r]); const c = { poly: p, active: true }; this.colliders.push(c); return c; }
  // merge each material's geometry into one mesh
  flush() {
    const meshes = [];
    for (const [mat, geos] of this.batch) {
      // split very large batches so a single buffer never gets huge
      for (let i = 0; i < geos.length; i += 6000) {
        const part = geos.slice(i, i + 6000), ranges = [0]; for (const g of part) ranges.push(ranges[ranges.length - 1] + (g.index ? g.index.count : g.attributes.position.count) / 3);
        const m = new THREE.Mesh(mergeGeometries(part), mat); m.userData.ranges = ranges;   // where each source piece starts (triangles), for the live builder
        m.castShadow = !this.noShadow.has(mat); m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); this.scene.add(m); meshes.push(m);
      }
    }
    this.batch.clear(); return meshes;
  }
}
// a small group of geometries merged into one movable mesh (gates, doors)
export function mergedMesh(parts, mat) {
  const gs = parts.map(([g, m]) => { let x = g.index ? g.toNonIndexed() : g.clone(); if (m) x.applyMatrix4(m); if (!x.attributes.uv) Kit.worldUV(x); for (const k of Object.keys(x.attributes)) if (!['position', 'normal', 'uv'].includes(k)) x.deleteAttribute(k); x.clearGroups(); return x; });
  const mesh = new THREE.Mesh(mergeGeometries(gs), mat); mesh.castShadow = true; mesh.receiveShadow = true; return mesh;
}
// lathe profile helper: pts = [[r,y],...]
export function lathe(pts, seg = 12) { return new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(0.0001, r), y)), seg); }
