// Build mode: move, turn, add and delete furniture; draw new walls (with or without a doorway);
// extend the house with new rooms or decks. Everything is saved on this device and can be exported as a file.
import { THREE, mergeGeometries } from './kit.js';
import { CATALOG, CATS, buildItem } from './furniture.js';
import { IN, H, UP } from './house.js';

const KEY = 'clement-layout-v5', GRID = .25, snap = v => Math.round(v / GRID) * GRID, uid = () => Math.random().toString(36).slice(2, 9);
const P = IN.part + .06, PF = H.floor;   // front face of the partition, house floor height

// the starting layout: a lived-in front room, a kitchen, and the bench + rocker on the porch (all estimates)
export const DEFAULTS = () => [
  // the dining room (west front room, where the front door opens), from the 2026 photos
  { type: 'dining_cloth_table', x: -4.45, z: -8.45, rot: 0 }, ...[[-5.05, -7.7, Math.PI], [-3.85, -7.7, Math.PI], [-5.05, -9.2, 0], [-3.85, -9.2, 0], [-5.7, -8.45, Math.PI / 2], [-3.2, -8.45, -Math.PI / 2]].map(([x, z, rot]) => ({ type: 'dining_chair_dark', x, z, rot })),
  { type: 'china_cabinet', x: -6.2, z: -9.1, rot: Math.PI / 2 }, { type: 'curio_bonnet', x: -6.18, z: -6.95, rot: Math.PI / 2 },
  { type: 'desk_pc', x: -5.2, z: P - .48, rot: Math.PI }, { type: 'office_chair', x: -5.1, z: P - 1.2, rot: .25 },
  // the living room, from the 2026 photos (east front room)
  { type: 'rug_floral', x: -.25, z: -8.55, rot: 0 }, { type: 'recliner_sofa', x: -.35, z: -6.9, rot: Math.PI }, { type: 'oval_table', x: -.35, z: -8.4, rot: 0 },
  { type: 'side_table', x: -1.85, z: -6.7, rot: Math.PI }, { type: 'curio', x: -2.03, z: -7.75, rot: Math.PI / 2 }, { type: 'leather_chair', x: 1.62, z: -8.3, rot: -Math.PI / 2 },
  { type: 'console_tv', x: -1.45, z: P + .3, rot: 0 }, { type: 'xmas_tree', x: 1.45, z: P + .75, rot: 0 },
  // the den behind the living room, and the kitchen at the very back (2026 photos)
  { type: 'rug', x: -3.4, z: -13.75, rot: 0 }, { type: 'sofa', x: -3.4, z: -15.35, rot: 0 }, { type: 'coffee_table', x: -3.4, z: -14.2, rot: 0 }, { type: 'side_table', x: -5.95, z: -15.45, rot: 0 },
  { type: 'fridge', x: -2.58, z: -16.34, rot: Math.PI }, { type: 'kitchen_cart', x: -4.5, z: -17.75, rot: 0 },
  { type: 'dining_table', x: .4, z: -17.6, rot: 0 }, ...[[0, -16.85, Math.PI], [.8, -16.85, Math.PI], [0, -18.35, 0], [.8, -18.35, 0]].map(([x, z, rot]) => ({ type: 'dining_chair', x, z, rot })),
  { type: 'porch_bench', x: .2, z: -5.72, rot: 0 }, { type: 'rocker', x: 3.55, z: -8.3, rot: -Math.PI / 2 + .3 },
].map(i => ({ id: uid(), ...i }));

// upstairs rooms, from the 2026 photos; y is the upstairs floor
const P2 = Math.PI / 2;
export const UPSTAIRS = () => [
  ['bed_light', -5.34, -7.9, P2], ['dresser_tall', -1.5, -6.66, Math.PI], ['wardrobe', -4.0, -10.1, 0], ['wicker_chair', -5.99, -9.85, P2 - .4],      // right room
  ['desk_cams', -6.06, -13.0, P2], ['office_chair', -5.39, -12.9, -P2 + .2], ['futon', -3.9, -12.13, Math.PI], ['stove_heater', -2.35, -13.2, -P2], ['cd_rack', -2.25, -11.95, Math.PI],  // left room
  ['bed', .55, -8.2, 0], ['chest_drawers', 1.77, -10.6, -P2], ['side_table', -.5, -7.0, 0],                                                       // master
  ['tub', .55, -13.18, -P2], ['vanity', 1.74, -12.3, -P2], ['toilet', -.65, -12.2, P2],                                                           // bath
].map(([type, x, z, rot]) => ({ type, x, z, rot, y: UP.F2 }));
const levelOf = it => ((it.y || 0) > 2.5 ? 1 : 0);
export function createEditor(env) {
  const { scene, M, camera, dom, colliders, baseGround, toast, isMobile, onChange, thing, unthing, pcScreenMat, onUsePC } = env;
  let items = [];
  const live = new Map();    // id -> { group, cols: [], thingId }
  const undo = [];

  // ---------------------------------------------------------- floors added by rooms + decks
  // front steps for a raised room: a run of treads outside its door, from the floor down to the ground
  function stepsOf(it) { if (it.type !== 'room' || !(it.y > .2)) return null; const x0 = Math.min(it.x0, it.x1), x1 = Math.max(it.x0, it.x1), z0 = Math.min(it.z0, it.z1), z1 = Math.max(it.z0, it.z1);
    const side = it.door || 's', n = Math.max(2, Math.ceil(it.y / .19) - 1), run = .28, w = 1.2, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const o = { s: [cx, z1, 0, 1], n: [cx, z0, 0, -1], e: [x1, cz, 1, 0], w: [x0, cz, -1, 0] }[side]; return { px: o[0], pz: o[1], dx: o[2], dz: o[3], n, run, w, y: it.y }; }
  function stepHeight(st, x, z) { const along = (x - st.px) * st.dx + (z - st.pz) * st.dz, across = Math.abs((x - st.px) * st.dz - (z - st.pz) * st.dx);
    if (along < 0 || along > st.n * st.run || across > st.w / 2) return null; const k = Math.floor(along / st.run); return st.y * (st.n - k) / (st.n + 1); }
  function floorAt(x, z) { let best = null; for (const it of items) { const st = stepsOf(it); if (st) { const h = stepHeight(st, x, z); if (h !== null) best = Math.max(best ?? -1, h); } if ((it.type === 'room' || it.type === 'deck') && x > Math.min(it.x0, it.x1) && x < Math.max(it.x0, it.x1) && z > Math.min(it.z0, it.z1) && z < Math.max(it.z0, it.z1)) best = Math.max(best ?? -1, it.y); } return best; }
  const groundAt = (x, z) => { const f = floorAt(x, z); return f !== null ? f : baseGround(x, z); };

  // ---------------------------------------------------------- colliders
  const orient = poly => { let a = 0; poly.forEach(([x1, z1], i) => { const [x2, z2] = poly[(i + 1) % poly.length]; a += x1 * z2 - x2 * z1; }); if (a < 0) poly.reverse(); return poly; };
  const segPoly = (xa, za, xb, zb, t) => { const dx = xb - xa, dz = zb - za, l = Math.hypot(dx, dz) || 1, nx = -dz / l * t, nz = dx / l * t; return orient([[xa + nx, za + nz], [xb + nx, zb + nz], [xb - nx, zb - nz], [xa - nx, za - nz]]); };
  const rectPoly = (x, z, w, d, rot) => { const c = Math.cos(rot), s = Math.sin(rot); return orient([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([u, v]) => [x + u * c + v * s, z - u * s + v * c])); };

  // ---------------------------------------------------------- structures (walls, rooms, decks) built straight in world space
  const BOX = (w, h, d, x, y, z, ry = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.applyMatrix4(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z)); return g; };
  function worldUV(g) { const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); let u, v; if (ay >= ax && ay >= az) { u = p.getX(i); v = -p.getZ(i); } else if (ax >= az) { u = -p.getZ(i) * Math.sign(n.getX(i) || 1); v = p.getY(i); } else { u = p.getX(i) * Math.sign(n.getZ(i) || 1); v = p.getY(i); } uv[i * 2] = u; uv[i * 2 + 1] = v; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g; }
  function meshes(parts) { const by = new Map(); for (const [g, m] of parts) { const x = worldUV(g.index ? g.toNonIndexed() : g); (by.get(m) || by.set(m, []).get(m)).push(x); } const grp = new THREE.Group(); for (const [m, gs] of by) { const mesh = new THREE.Mesh(mergeGeometries(gs), m); mesh.castShadow = mesh.receiveShadow = true; grp.add(mesh); } return grp; }
  const FIN = { siding: () => M.siding, plaster: () => M.plaster, paper: () => M.wallpaper, brick: () => M.brick, green: () => M.plasterGreen };
  // a straight wall from a to b; optional doorway in the middle; returns parts + collider polys
  function wallParts(xa, za, xb, zb, y, h, fin, door, outFin) {
    const L = Math.hypot(xb - xa, zb - za), ry = -Math.atan2(zb - za, xb - xa), cx = (xa + xb) / 2, cz = (za + zb) / 2, ux = (xb - xa) / L, uz = (zb - za) / L, T = .14, parts = [], cols = [];
    const nx = -uz, nz = ux, mat = FIN[fin] ? FIN[fin]() : M.plaster, matO = outFin && FIN[outFin] ? FIN[outFin]() : mat;
    const seg = (s0, s1, y0, y1) => { if (s1 - s0 < .01) return; const m = (s0 + s1) / 2, px = xa + ux * m, pz = za + uz * m;
      parts.push([BOX(s1 - s0, y1 - y0, T / 2, px + nx * T / 4, y0 + (y1 - y0) / 2, pz + nz * T / 4, ry), matO]); parts.push([BOX(s1 - s0, y1 - y0, T / 2, px - nx * T / 4, y0 + (y1 - y0) / 2, pz - nz * T / 4, ry), mat]); };
    const dw = Math.min(.95, L - .3), dh = Math.min(2.1, h - .1), d0 = (L - dw) / 2, d1 = d0 + dw;
    if (door && L > 1.1) { seg(0, d0, y, y + h); seg(d1, L, y, y + h); seg(d0, d1, y + dh, y + h);
      for (const s of [d0, d1]) parts.push([BOX(.08, dh + .08, T + .04, xa + ux * s, y + (dh + .08) / 2, za + uz * s, ry), M.trim]); parts.push([BOX(dw + .16, .1, T + .04, xa + ux * (d0 + dw / 2), y + dh + .05, za + uz * (d0 + dw / 2), ry), M.trim]);
      cols.push(segPoly(xa, za, xa + ux * d0, za + uz * d0, T / 2 + .01), segPoly(xa + ux * d1, za + uz * d1, xb, zb, T / 2 + .01)); }
    else { seg(0, L, y, y + h); cols.push(segPoly(xa, za, xb, zb, T / 2 + .01)); }
    parts.push([BOX(L + .02, .05, T + .04, cx, y + h + .025, cz, ry), M.trim]);                        // cap
    for (const sd of [1, -1]) parts.push([BOX(L, .12, .02, cx + nx * sd * (T / 2 + .01), y + .06, cz + nz * sd * (T / 2 + .01), ry), M.trim]);   // baseboards
    return { parts, cols };
  }
  function buildStructure(it) {
    const parts = [], cols = [];
    if (it.type === 'wall') { const r = wallParts(it.xa, it.za, it.xb, it.zb, it.y, it.h || 2.7, it.fin || 'plaster', it.door, it.outFin); parts.push(...r.parts); cols.push(...r.cols); }
    else { const x0 = Math.min(it.x0, it.x1), x1 = Math.max(it.x0, it.x1), z0 = Math.min(it.z0, it.z1), z1 = Math.max(it.z0, it.z1), y = it.y;
      // floor slab with brick piers / skirt when raised
      parts.push([BOX(x1 - x0, .12, z1 - z0, (x0 + x1) / 2, y - .06, (z0 + z1) / 2), it.type === 'deck' ? M.floor : M.hardwood]);
      if (y > .2) { parts.push([BOX(x1 - x0 - .1, y - .12, z1 - z0 - .1, (x0 + x1) / 2, (y - .12) / 2, (z0 + z1) / 2), M.crawl]); for (const [px, pz] of [[x0 + .15, z0 + .15], [x1 - .15, z0 + .15], [x0 + .15, z1 - .15], [x1 - .15, z1 - .15]]) parts.push([BOX(.3, y - .12, .3, px, (y - .12) / 2, pz), M.brick]); }
      if (it.type === 'deck') { parts.push([BOX(x1 - x0 + .04, .16, .04, (x0 + x1) / 2, y - .08, z1 + .02), M.green], [BOX(x1 - x0 + .04, .16, .04, (x0 + x1) / 2, y - .08, z0 - .02), M.green]);
        if (it.rail) for (const [a, b] of [[[x0, z0], [x1, z0]], [[x0, z0], [x0, z1]], [[x1, z0], [x1, z1]]]) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / .12)); for (let i = 0; i <= n; i++) parts.push([BOX(.04, .8, .04, a[0] + (b[0] - a[0]) * i / n, y + .4, a[1] + (b[1] - a[1]) * i / n), M.trim]); parts.push([BOX(Math.abs(b[0] - a[0]) + .08, .06, Math.abs(b[1] - a[1]) + .08, (a[0] + b[0]) / 2, y + .83, (a[1] + b[1]) / 2), M.trim]); cols.push(segPoly(a[0], a[1], b[0], b[1], .06)); } }
      else { const h = it.h || 2.7, side = it.door || 's', sides = { s: [[x0, z1], [x1, z1]], n: [[x1, z0], [x0, z0]], e: [[x1, z1], [x1, z0]], w: [[x0, z0], [x0, z1]] };
        for (const [k, [a, b]] of Object.entries(sides)) { const r = wallParts(a[0], a[1], b[0], b[1], y, h, 'plaster', k === side, 'siding'); parts.push(...r.parts); cols.push(...r.cols);
          if (k !== side) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > 1.6) { const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = -uz, nz = ux, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, ry = -Math.atan2(b[1] - a[1], b[0] - a[0]);
              for (const sd of [1, -1]) { parts.push([BOX(.86, 1.4, .02, mx + nx * sd * .075, y + 1.55, mz + nz * sd * .075, ry), sd > 0 ? M.interiors[(Math.abs(x0 * 3 + z0) | 0) % 4] : M.daylight]);
                for (const [w, hh, ox, oy] of [[1.02, .08, 0, .8], [1.02, .1, 0, 2.29], [.08, 1.5, -.47, 1.55], [.08, 1.5, .47, 1.55], [.04, 1.4, 0, 1.55], [.86, .04, 0, 1.55]]) parts.push([BOX(w, hh, .04, mx + nx * sd * .085 + ux * ox, y + oy, mz + nz * sd * .085 + uz * ox, ry), M.trim]); } } } }
        // ceiling + a gently sloped shingle roof (falls toward +z), fascia and a light
        parts.push([BOX(x1 - x0 - .14, .03, z1 - z0 - .14, (x0 + x1) / 2, y + h - .015, (z0 + z1) / 2), M.ceilingIn]);
        const ov = .35, rise = .35, L = z1 - z0 + ov * 2, ang = Math.atan2(rise, L), roof = new THREE.BoxGeometry(x1 - x0 + ov * 2, .1, Math.hypot(L, rise));
        roof.applyMatrix4(new THREE.Matrix4().makeRotationX(ang).setPosition((x0 + x1) / 2, y + h + .12 + rise / 2, (z0 + z1) / 2)); parts.push([roof, M.shingle]);
        for (const [zz, yy] of [[z0 - ov, y + h + .12 + rise], [z1 + ov, y + h + .12]]) parts.push([BOX(x1 - x0 + ov * 2, .2, .04, (x0 + x1) / 2, yy - .05, zz), M.trim]);
        parts.push([BOX(.35, .05, .35, (x0 + x1) / 2, y + h - .05, (z0 + z1) / 2), M.bulb || M.trim]);
        const st = stepsOf(it); if (st) for (let k = 0; k < st.n; k++) { const top = st.y * (st.n - k) / (st.n + 1), a0 = (k + .5) * st.run, sx = st.dz ? st.w : st.run, sz = st.dz ? st.run : st.w;
          parts.push([BOX(sx, top, sz, st.px + st.dx * a0, top / 2, st.pz + st.dz * a0), M.trim]); parts.push([BOX(sx + .02, .03, sz + .02, st.px + st.dx * a0, top - .015, st.pz + st.dz * a0), M.floor]); } } }
    const g = meshes(parts); return { group: g, cols };
  }

  // ---------------------------------------------------------- spawning
  // 'custom' things are made by the AI builder out of simple shapes: parts [{ shape: box|cyl|sphere|cone, w, h, d, x, y, z, color, rx, ry, rz, glow, opacity }] in metres,
  // relative to the item's base centre, front facing +z
  const CMAT = new Map();
  function cmat(color, glow, opacity, rough) { const k = [color, glow, opacity, rough].join('|'); if (!CMAT.has(k)) { const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(color || '#bbbbbb'), roughness: rough ?? .6, metalness: 0 });
      if (glow) { m.emissive = new THREE.Color(color || '#ffffff'); m.emissiveIntensity = 1.2; } if (opacity !== undefined && opacity < 1) { m.transparent = true; m.opacity = Math.max(.08, opacity); m.depthWrite = false; } CMAT.set(k, m); } return CMAT.get(k); }
  function buildCustom(it) { const g = new THREE.Group();
    for (const p of (it.parts || []).slice(0, 80)) { const w = clampN(p.w, .3), h = clampN(p.h, .3), d = clampN(p.d, w); let geo;
      if (p.shape === 'cyl' || p.shape === 'cylinder') geo = new THREE.CylinderGeometry(w / 2, w / 2, h, 20); else if (p.shape === 'sphere') geo = new THREE.SphereGeometry(w / 2, 20, 14); else if (p.shape === 'cone') geo = new THREE.ConeGeometry(w / 2, h, 20); else geo = new THREE.BoxGeometry(w, h, d);
      const m = new THREE.Mesh(geo, cmat(p.color, p.glow, p.opacity, p.rough)); m.position.set(+p.x || 0, (+p.y || 0) + (p.shape === 'sphere' ? w / 2 : h / 2), +p.z || 0);
      m.rotation.set(THREE.MathUtils.degToRad(+p.rx || 0), THREE.MathUtils.degToRad(+p.ry || 0), THREE.MathUtils.degToRad(+p.rz || 0)); m.castShadow = m.receiveShadow = true; g.add(m); }
    return g; }
  const clampN = (v, dflt) => Math.max(.005, Math.min(20, Number.isFinite(+v) && +v > 0 ? +v : dflt));
  function sizeOf(it) { if (it.type !== 'custom') return CATALOG[it.type]; if (!it._size) { const b = new THREE.Box3().setFromObject(buildCustom({ parts: it.parts })), v = b.getSize(new THREE.Vector3()); Object.defineProperty(it, '_size', { value: { w: Math.max(.1, v.x), d: Math.max(.1, v.z), h: v.y, solid: it.solid !== false && v.y > .15 && v.x * v.z > .02 }, enumerable: false, writable: true }); } return it._size; }
  function tint(group, color) { const c = new THREE.Color(color); group.traverse(o => { if (o.isMesh && o.material && !o.material.emissiveMap) { o.material = o.material.clone(); o.material.color = o.material.color.clone().lerp(c, .85); if (o.material.map && o.material.map.isCanvasTexture !== true) o.material.map = null; } }); }
  function spawn(it) { despawn(it.id); let group, cols = [];
    if (it.type === 'wall' || it.type === 'room' || it.type === 'deck') ({ group, cols } = buildStructure(it));
    else { const c = sizeOf(it); if (!c) return; group = it.type === 'custom' ? buildCustom(it) : buildItem(it.type, M, { screenMat: pcScreenMat }); if (it.y === undefined) it.y = groundAt(it.x, it.z);
      const sc = it.scale || 1; group.scale.setScalar(sc); if (it.color) tint(group, it.color);
      group.position.set(it.x, it.y, it.z); group.rotation.y = it.rot || 0; if (c.solid) cols.push(rectPoly(it.x, it.z, c.w * sc * .92, c.d * sc * .92, it.rot || 0)); }
    group.userData.itemId = it.id; group.traverse(o => { o.userData.itemId = it.id; }); scene.add(group);
    const lv = it.type === 'wall' || it.type === 'room' || it.type === 'deck' ? undefined : levelOf(it); const cs = cols.map(poly => { const c = { poly, active: true, item: it.id, level: lv }; colliders.push(c); return c; });
    let thingId = null; if (it.type === 'desk_pc') { thingId = 'computer_' + it.id; thing(thingId, 'Computer', group, { verb: () => 'Sit at', toggle: () => onUsePC(it, group), state: () => 'ready' }); }
    live.set(it.id, { group, cols: cs, thingId }); }
  function despawn(id) { const L = live.get(id); if (!L) return; scene.remove(L.group); L.group.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
    for (const c of L.cols) { const i = colliders.indexOf(c); if (i >= 0) colliders.splice(i, 1); } if (L.thingId) unthing(L.thingId); live.delete(id); }
  function changed(save = true) { if (save) { try { localStorage.setItem(KEY, JSON.stringify(items)); } catch (e) {} } onChange && onChange(); }
  function pushUndo() { undo.push(JSON.stringify(items)); if (undo.length > 40) undo.shift(); }
  function setAll(list, save = true) { for (const id of [...live.keys()]) despawn(id); items = list.map(i => ({ ...i, id: i.id || uid() })); for (const it of items) spawn(it); changed(save); }
  function load() { let saved = null; try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {} let list = Array.isArray(saved) ? saved : [...DEFAULTS(), ...UPSTAIRS()]; try { if (Array.isArray(saved) && !localStorage.getItem(KEY + '-up')) list = [...saved, ...UPSTAIRS()]; localStorage.setItem(KEY + '-up', '1'); } catch (e) {} setAll(list, !!saved); }

  // ---------------------------------------------------------- build-mode UI
  let on = false, tool = 'select', addType = null, sel = null, drag = null, draw = null, ghost = null, cat = 'Living', fin = 'plaster', wallH = 2.7;
  const helper = new THREE.BoxHelper(undefined, 0xffd24a); helper.visible = false; scene.add(helper);
  const panel = document.createElement('div'); panel.id = 'build'; document.body.appendChild(panel);
  const ghostMat = new THREE.MeshBasicMaterial({ color: 0x7dffb0, transparent: true, opacity: .35, depthWrite: false });
  function ui() {
    const T = (id, label, tip) => `<button data-tool="${id}" class="${tool === id ? 'on' : ''}" title="${tip || ''}">${label}</button>`;
    panel.innerHTML = `<div class="hint" id="bHint"></div>
      <div class="row">${T('select', '✋ Move', 'Click a thing to select it, drag to move it')}${T('wall', '▭ Wall', 'Click start, click end')}${T('walldoor', '🚪 Wall + door', 'A wall with a doorway in the middle')}${T('room', '⌂ Room', 'Drag out a new room (extension) with a door')}${T('deck', '▦ Deck', 'Drag out a deck / floor platform')}
        <span class="sep"></span><select id="bFin" title="Wall finish">${['plaster', 'paper', 'green', 'siding', 'brick'].map(f => `<option value="${f}" ${f === fin ? 'selected' : ''}>${{ plaster: 'Plaster', paper: 'Wallpaper', green: 'Sage plaster', siding: 'Siding', brick: 'Brick' }[f]}</option>`).join('')}</select>
        <select id="bH" title="Wall height">${[[1.0, 'Half wall'], [2.7, 'Full wall'], [3.4, 'Tall wall']].map(([v, l]) => `<option value="${v}" ${v === wallH ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="row cats">${CATS.map(c => `<button data-cat="${c}" class="${c === cat ? 'on' : ''}">${c}</button>`).join('')}</div>
      <div class="row items">${Object.entries(CATALOG).filter(([, c]) => c.cat === cat).map(([k, c]) => `<button data-add="${k}" class="${tool === 'add' && addType === k ? 'on' : ''}">${c.label}</button>`).join('')}</div>
      <div class="row">${sel ? `<b>${label(sel)}</b> <button data-act="rotL">⟲</button><button data-act="rotR">⟳</button><button data-act="dup">Copy</button><button data-act="del">Delete</button><span class="sep"></span>` : ''}
        <button data-act="undo">Undo</button><button data-act="reset">Reset layout</button><button data-act="export">Save file</button><button data-act="import">Load file</button><button data-act="done" class="done">Done</button></div>`;
    hint(); }
  const label = it => it.type === 'wall' ? 'Wall' : it.type === 'room' ? 'Room' : it.type === 'deck' ? 'Deck' : it.type === 'custom' ? (it.label || 'Custom thing') : (CATALOG[it.type] || {}).label || it.type;
  function hint(t) { const el = panel.querySelector('#bHint'); if (!el) return; el.textContent = t || ({ select: isMobile ? 'Tap something to select it, drag it to move. Joystick walks.' : 'Click a thing to select it, drag to move. Wheel or R turns it. Delete removes it. Right-drag looks around, WASD walks.',
      wall: draw ? 'Click where the wall ends.' : 'Click where the wall starts (snaps to a 25 cm grid).', walldoor: draw ? 'Click where the wall ends.' : 'Click where the wall starts. It gets a doorway in the middle.',
      room: draw ? 'Click the opposite corner.' : 'Click one corner of the new room. Its door faces you; its floor matches where you stand.', deck: draw ? 'Click the opposite corner.' : 'Click one corner of the deck.', add: `Click to place the ${label({ type: addType })}. R turns it first.` }[tool]); }
  panel.addEventListener('pointerdown', e => e.stopPropagation()); panel.addEventListener('touchstart', e => e.stopPropagation(), { passive: true });
  panel.addEventListener('change', e => { if (e.target.id === 'bFin') { fin = e.target.value; if (sel && sel.type === 'wall') { pushUndo(); sel.fin = fin; spawn(sel); select(sel); changed(); } } if (e.target.id === 'bH') { wallH = +e.target.value; if (sel && sel.type === 'wall') { pushUndo(); sel.h = wallH; spawn(sel); select(sel); changed(); } } });
  panel.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; e.stopPropagation();
    if (b.dataset.tool) { setTool(b.dataset.tool); } else if (b.dataset.cat) { cat = b.dataset.cat; ui(); } else if (b.dataset.add) { setTool('add', b.dataset.add); }
    else if (b.dataset.act) act(b.dataset.act); });
  function setTool(t, type = null) { tool = t; addType = type; draw = null; clearGhost(); if (t !== 'select') select(null); else ui(); if (t === 'add') makeGhost(); ui(); }
  function act(a) {
    if (a === 'rotL' || a === 'rotR') rotate(a === 'rotL' ? 1 : -1);
    else if (a === 'dup' && sel) { pushUndo(); const c = { ...sel, id: uid() }; if (c.x !== undefined) { c.x += .5; c.z += .5; } if (c.xa !== undefined) { c.xa += .5; c.xb += .5; c.za += .5; c.zb += .5; } if (c.x0 !== undefined) { c.x0 += .5; c.x1 += .5; c.z0 += .5; c.z1 += .5; } items.push(c); spawn(c); select(c); changed(); }
    else if (a === 'del' && sel) { pushUndo(); despawn(sel.id); items = items.filter(i => i !== sel); select(null); changed(); }
    else if (a === 'undo') { if (!undo.length) { toast('Nothing to undo.', 1200); return; } setAll(JSON.parse(undo.pop())); select(null); }
    else if (a === 'reset') { if (confirm('Put everything back to the starting layout? Your changes will be lost.')) { pushUndo(); setAll([...DEFAULTS(), ...UPSTAIRS()]); select(null); } }
    else if (a === 'export') { const blob = new Blob([JSON.stringify({ kind: 'clement-layout', version: 1, items }, null, 1)], { type: 'application/json' }); const a2 = document.createElement('a'); a2.href = URL.createObjectURL(blob); a2.download = 'clements-layout.json'; a2.click(); setTimeout(() => URL.revokeObjectURL(a2.href), 2000); }
    else if (a === 'import') { const f = document.createElement('input'); f.type = 'file'; f.accept = '.json,application/json'; f.onchange = () => { const r = new FileReader(); r.onload = () => { try { const d = JSON.parse(r.result); const list = Array.isArray(d) ? d : d.items; if (!Array.isArray(list)) throw 0; pushUndo(); setAll(list); toast('Layout loaded.'); } catch (e) { toast('That file isn\'t a layout from this page.'); } }; r.readAsText(f.files[0]); }; f.click(); }
    else if (a === 'done') env.exit(); }
  function rotate(dir) { if (tool === 'add' && ghost) { ghost.rotation.y += dir * Math.PI / 12; return; } if (!sel) return; pushUndo();
    if (sel.rot !== undefined || CATALOG[sel.type] || sel.type === 'custom') { sel.rot = (sel.rot || 0) + dir * Math.PI / 12; }
    else if (sel.type === 'wall') { const cx = (sel.xa + sel.xb) / 2, cz = (sel.za + sel.zb) / 2, a = dir * Math.PI / 12, c = Math.cos(a), s = Math.sin(a); for (const [kx, kz] of [['xa', 'za'], ['xb', 'zb']]) { const dx = sel[kx] - cx, dz = sel[kz] - cz; sel[kx] = cx + dx * c + dz * s; sel[kz] = cz - dx * s + dz * c; } }
    else if (sel.type === 'room') { const o = ['s', 'e', 'n', 'w'], i = o.indexOf(sel.door || 's'); sel.door = o[(i + (dir > 0 ? 1 : 3)) % 4]; toast('Door moved to the ' + { s: 'south', e: 'east', n: 'north', w: 'west' }[sel.door] + ' side.', 1200); }
    spawn(sel); select(sel); changed(); }
  function select(it) { sel = it; if (it && live.get(it.id)) { helper.setFromObject(live.get(it.id).group); helper.visible = true; } else helper.visible = false; ui(); }
  function clearGhost() { if (ghost) { scene.remove(ghost); ghost.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); ghost = null; } }
  function makeGhost() { clearGhost(); ghost = buildItem(addType, M, {}); ghost.traverse(o => { if (o.isMesh) { o.material = ghostMat; o.castShadow = false; } }); ghost.visible = false; scene.add(ghost); }
  function drawGhost(it) { clearGhost(); if (!it) return; const { group } = buildStructure(it); group.traverse(o => { if (o.isMesh) { o.material = ghostMat; o.castShadow = false; } }); ghost = group; scene.add(ghost); }

  // ---------------------------------------------------------- pointer
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(), hit = new THREE.Vector3();
  function groundPoint(cx, cy, y) { const r = dom.getBoundingClientRect(); ndc.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); plane.set(new THREE.Vector3(0, 1, 0), -y); return ray.ray.intersectPlane(plane, hit) ? hit.clone() : null; }
  function itemAt(cx, cy) { const r = dom.getBoundingClientRect(); ndc.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); const objs = [...live.values()].map(l => l.group);
    for (const x of ray.intersectObjects(objs, true)) { if (x.distance > 30) break; const id = x.object.userData.itemId; const it = id && items.find(i => i.id === id); if (it && sameLevel(it)) return it; } return null; }
  const sameLevel = it => !env.level || it.x === undefined || levelOf(it) === env.level();
  const standY = () => env.standY();
  let downAt = null;
  function pdown(e) { if (!on || e.button === 2) return false; const cx = e.clientX, cy = e.clientY; downAt = { x: cx, y: cy };
    if (tool === 'select') { const it = itemAt(cx, cy); select(it); if (it) { const y = it.y ?? standY(), p = groundPoint(cx, cy, y); drag = { it, start: p, orig: JSON.parse(JSON.stringify(it)), y, moved: false }; return true; } return false; }
    const y = standY(), p = groundPoint(cx, cy, y); if (!p) return false;
    if (tool === 'add') { pushUndo(); const it = { id: uid(), type: addType, x: snap(p.x), z: snap(p.z), rot: ghost ? ghost.rotation.y : 0 }; it.y = standY() > 2.5 ? standY() : groundAt(it.x, it.z); items.push(it); spawn(it); changed(); toast(`${label(it)} placed. Pick another or switch to Move.`, 1600); return true; }
    if (!draw) { draw = { x: snap(p.x), z: snap(p.z), y }; hint(); return true; }
    const x2 = snap(p.x), z2 = snap(p.z); pushUndo(); let it;
    if (tool === 'wall' || tool === 'walldoor') { if (Math.hypot(x2 - draw.x, z2 - draw.z) < .3) { draw = null; hint(); return true; } it = { id: uid(), type: 'wall', xa: draw.x, za: draw.z, xb: x2, zb: z2, y: draw.y, h: wallH, fin, door: tool === 'walldoor' }; }
    else { if (Math.abs(x2 - draw.x) < .9 || Math.abs(z2 - draw.z) < .9) { toast('Make it at least 1 m each way.', 1400); return true; }
      const cam = camera.getWorldPosition(new THREE.Vector3()), mx = (draw.x + x2) / 2, mz = (draw.z + z2) / 2, dx = cam.x - mx, dz = cam.z - mz;
      const door = Math.abs(dx) / Math.abs(x2 - draw.x) > Math.abs(dz) / Math.abs(z2 - draw.z) ? (dx > 0 ? 'e' : 'w') : (dz > 0 ? 's' : 'n');
      it = { id: uid(), type: tool, x0: draw.x, z0: draw.z, x1: x2, z1: z2, y: Math.max(.12, draw.y), h: 2.7, door, rail: tool === 'deck' && draw.y > .3 }; }
    items.push(it); spawn(it); draw = null; clearGhost(); changed(); hint(); return true; }
  function pmove(e) { if (!on) return; const cx = e.clientX, cy = e.clientY;
    if (drag) { const p = groundPoint(cx, cy, drag.y); if (!p || !drag.start) return; const dx = snap(p.x - drag.start.x), dz = snap(p.z - drag.start.z); if (!drag.moved && Math.hypot(cx - downAt.x, cy - downAt.y) < 4) return; if (!drag.moved) { pushUndo(); drag.moved = true; }
      const it = drag.it, o = drag.orig; if (o.x !== undefined) { it.x = o.x + dx; it.z = o.z + dz; it.y = (it.type in CATALOG || it.type === 'custom') ? (it.y > 2.5 ? it.y : groundAt(it.x, it.z)) : it.y; } if (o.xa !== undefined) { it.xa = o.xa + dx; it.xb = o.xb + dx; it.za = o.za + dz; it.zb = o.zb + dz; } if (o.x0 !== undefined) { it.x0 = o.x0 + dx; it.x1 = o.x1 + dx; it.z0 = o.z0 + dz; it.z1 = o.z1 + dz; }
      if ((CATALOG[it.type] || it.type === 'custom') && live.get(it.id)) { const L = live.get(it.id); L.group.position.set(it.x, it.y, it.z); } else spawn(it); helper.setFromObject(live.get(it.id).group); return; }
    if (tool === 'add' && ghost) { const p = groundPoint(cx, cy, standY()); if (p) { ghost.visible = true; ghost.position.set(snap(p.x), standY() > 2.5 ? standY() : groundAt(snap(p.x), snap(p.z)), snap(p.z)); } }
    else if (draw) { const p = groundPoint(cx, cy, draw.y); if (!p) return; const x2 = snap(p.x), z2 = snap(p.z);
      if (tool === 'wall' || tool === 'walldoor') { if (Math.hypot(x2 - draw.x, z2 - draw.z) > .3) drawGhost({ type: 'wall', xa: draw.x, za: draw.z, xb: x2, zb: z2, y: draw.y, h: wallH, fin, door: tool === 'walldoor' }); hint(`Length ${Math.hypot(x2 - draw.x, z2 - draw.z).toFixed(2)} m. Click to finish, Esc to cancel.`); }
      else if (Math.abs(x2 - draw.x) > .5 && Math.abs(z2 - draw.z) > .5) { drawGhost({ type: tool, x0: draw.x, z0: draw.z, x1: x2, z1: z2, y: Math.max(.12, draw.y), h: 2.7, door: 's' }); hint(`${Math.abs(x2 - draw.x).toFixed(2)} × ${Math.abs(z2 - draw.z).toFixed(2)} m. Click to finish, Esc to cancel.`); } } }
  function pup() { if (drag) { const it = drag.it; if (drag.moved) { if (CATALOG[it.type] || it.type === 'custom') spawn(it); select(it); changed(); } drag = null; } }
  function key(e) { if (!on) return false;
    if (e.code === 'KeyR') { rotate(e.shiftKey ? -1 : 1); return true; }
    if (e.code === 'Delete' || e.code === 'Backspace') { act('del'); return true; }
    if (e.code === 'KeyZ' && (e.ctrlKey || e.metaKey)) { act('undo'); return true; }
    if (e.code === 'KeyD' && (e.ctrlKey || e.metaKey)) { act('dup'); e.preventDefault(); return true; }
    if (e.code === 'Escape') { if (draw) { draw = null; clearGhost(); hint(); return true; } if (tool !== 'select') { setTool('select'); return true; } if (sel) { select(null); return true; } return false; }
    return false; }
  function wheel(e) { if (!on) return false; if (sel || (tool === 'add' && ghost)) { rotate(e.deltaY > 0 ? -1 : 1); return true; } return false; }

  function setOn(v) { on = v; panel.style.display = v ? 'block' : 'none'; if (!v) { select(null); clearGhost(); draw = null; drag = null; tool = 'select'; } else ui(); }
  load();
  return { groundAt, floorAt, setOn, get on() { return on; }, get capturing() { return !!(drag || draw || tool === 'add'); }, pdown, pmove, pup, key, wheel, items: () => items,
    setItems: list => { pushUndo(); setAll(list); },
    // used by the AI builder (assistant.js)
    ai: { add(it) { pushUndo(); it.id = it.id || uid(); items.push(it); spawn(it); changed(); return it; },
      update(id, patch) { const it = items.find(i => i.id === id); if (!it) return null; pushUndo(); Object.assign(it, patch); if ('parts' in patch) it._size = undefined; spawn(it); changed(); return it; },
      remove(id) { const it = items.find(i => i.id === id); if (!it) return false; pushUndo(); despawn(id); items = items.filter(i => i !== it); if (sel === it) select(null); changed(); return true; },
      undo() { if (!undo.length) return false; setAll(JSON.parse(undo.pop())); select(null); return true; }, label, size: sizeOf,
      hit(raycaster) { const objs = [...live.values()].map(l => l.group); for (const x of raycaster.intersectObjects(objs, true)) { if (x.distance > 25) break; const id = x.object.userData.itemId; const it = id && items.find(i => i.id === id); if (it && sameLevel(it)) return it; } return null; }, sameLevel,
      group: id => (live.get(id) || {}).group }, reset: () => { pushUndo(); setAll([...DEFAULTS(), ...UPSTAIRS()]); }, inRoom: (x, z) => floorAt(x, z) !== null && items.some(i => i.type === 'room' && x > Math.min(i.x0, i.x1) && x < Math.max(i.x0, i.x1) && z > Math.min(i.z0, i.z1) && z < Math.max(i.z0, i.z1)) };
}
