// Part 6 — The outside of 2207 Rose Street, as it looked in June 2014.
// Built in code around the existing interior (nothing inside is changed): brick shell, gable roof, the white metal carport
// on three brick columns, the front yard, driveway, sidewalk, storm drain, street, both neighbors, trees and the utility pole.
// Atmosphere (time of day, weather, sound, Memory Mode, camera presets) lives in exterior-atmos.js.
//
// Layout (confirmed by the family): standing in the street, the carport covers the front of the rooms that are built
// inside. Under it, left to right: the front door (screen door, little step), the long window behind the piano (Cowboys
// signs, the sitting area), and the window behind the two-seat couch at the far right. Left of the carport is the bedroom
// wing with the two window-unit windows, the hose and the bucket. The sage neighbor is on the left, the tan one on the right.
// Everything that came from the photo is in EXT below, so measurements can be corrected without touching the code.
import { makeTextures, labelTexture } from './exterior-tex.js';
import { loadLayout, layoutBuilt, segEnd, outAt } from './layout.js';

export const EXT = {
  house: { x0: -16.6, x1: 4.41, z0: -3.72, z1: 3.72, wallTop: 2.49, roofAtWall: 2.85, ridge: 5.0, eaveOv: 0.42, rakeOv: 0.3 },
  door: { x0: -4.83, x1: -3.89, h: 2.1 },                     // measured from the model at load time
  carport: { x0: -6.9, x1: 5.1, zFront: 9.05, hBack: 2.47, hFront: 2.3, colZ: 8.75, cols: [-6.5, -0.8, 4.65], colW: 0.42, colD: 0.46 },
  number: '2207', numberColumn: 1,                             // white digits, top to bottom, on the middle column
  cowboysX: -2.95,                                             // Cowboys fan sign in the long window behind the piano (Window 4)
  wingWindows: [-13.6, -9.17],                                 // the bedroom wing's two front windows, each with a window unit (photo)
  stoop: { x0: -5.12, x1: -3.6, d: 0.9 },                      // the little step in front of the door (provisional size)
  sidewalk: [9.7, 10.9], curb: 12.7, street: [12.85, 20.15], farWalk: [22.1, 23.3],
  bounds: { minX: -44, maxX: 44, minZ: -9, maxZ: 26 },
  photoCam: { x: -6.2, z: 15.8, h: 2.3, yawDeg: 0, pitchDeg: -3, hfov: 116 },   // "June 2014 — Rose Street"
};

export default async function initExterior(ctx) {
  const { THREE, scene, isMobile } = ctx;
  if (ctx.Q.has('noexterior')) return null;
  // the shape of the house comes from the layout (📐 Layout editor); the walk-through rooms themselves never move
  const { L: LAY, fellBack } = loadLayout(ctx.Q);
  if (fellBack) import('./common.js').then(m => m.toast('The last layout change stopped the house from loading, so the last good layout is back.', 5000));
  Object.assign(EXT.house, { x0: LAY.houseX0 });
  Object.assign(EXT.carport, { x0: LAY.carport.x0, x1: LAY.carport.x1, cols: LAY.carport.cols, zFront: EXT.house.z1 + LAY.carport.depth, colZ: EXT.house.z1 + LAY.carport.depth - 0.3 });
  EXT.stoop = LAY.stoop; EXT.wingWindows = LAY.wingWindows;
  const H = EXT.house, C = EXT.carport;
  const FZ = (x) => H.z1 + outAt(LAY, x);                        // the brick face of the front wall at x
  const roofS = (H.ridge - H.roofAtWall) / H.z1, eaveY0 = H.roofAtWall - H.eaveOv * roofS, PB = 0.12;
  // wall height for a part that stands out: full height under the overhang, otherwise tucked under the roof extension
  const segTop = (out) => out <= H.eaveOv - 0.02 ? H.wallTop : eaveY0 - (out - H.eaveOv) * PB - 0.11;
  const T = makeTextures(THREE, { hi: !isMobile });
  const root = new THREE.Group(); root.name = 'RoseStreetExterior'; scene.add(root);
  const extMats = [], colliders = [], wetMats = [];
  const things = {};

  // ---------------------------------------------------------------- helpers
  const mt = (t) => { const c = t.clone(); c.needsUpdate = true; c.repeat.set(1 / t.userData.m[0], 1 / t.userData.m[1]); return c; };  // texture in meter UVs
  const M = (o) => { const m = new THREE.MeshStandardMaterial(o); extMats.push(m); return m; };
  const planeM = (w, h) => { const g = new THREE.PlaneGeometry(w, h); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h); return g; };
  const boxM = (w, h, d) => { const g = new THREE.BoxGeometry(w, h, d); const uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0], uv.getY(i) * dims[f][1]); } return g; };
  const add = (g, m, p = {}, parent = root) => { const o = new THREE.Mesh(g, m); o.position.set(p.x || 0, p.y || 0, p.z || 0); o.rotation.set(p.rx || 0, p.ry || 0, p.rz || 0, p.order || 'XYZ');
    o.castShadow = p.cast !== false; o.receiveShadow = p.recv !== false; parent.add(o); return o; };
  const box = (w, h, d, m, p, parent) => add(boxM(w, h, d), m, p, parent);
  const collide = (id, poly) => colliders.push(ctx.addCollider('ext_' + id, poly));
  const rectC = (id, x0, z0, x1, z1) => collide(id, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
  const circC = (id, x, z, r) => collide(id, Array.from({ length: 8 }, (_, i) => [x + Math.cos(i * Math.PI / 4) * r, z + Math.sin(i * Math.PI / 4) * r]));
  let seed = 69; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  // ---------------------------------------------------------------- materials
  const brick = M({ map: mt(T.brick), bumpMap: mt(T.brickBump), bumpScale: 1.6, roughness: 0.93, color: 0xc4ada0 });
  const shingle = M({ map: mt(T.shingle), bumpMap: mt(T.shingleBump), bumpScale: 1.2, roughness: 0.95 });
  const metal = M({ map: mt(T.metal), bumpMap: mt(T.metalBump), bumpScale: 2.5, roughness: 0.5, metalness: 0.25, color: 0xd6d4ce, side: THREE.DoubleSide });
  const trim = M({ color: 0xece9e0, roughness: 0.62 });
  const fascia = M({ color: 0xd9d6cc, roughness: 0.7 });
  const soffit = M({ color: 0xcfcabe, roughness: 0.85 });
  const gableSiding = M({ map: mt(T.siding), bumpMap: mt(T.sidingBump), bumpScale: 1, color: 0x8a7a68, roughness: 0.85 });
  const drive = M({ map: mt(T.drive), bumpMap: mt(T.driveBump), bumpScale: 0.8, roughness: 0.9, color: 0xb4b0a8 });
  const slab = M({ map: mt(T.slab), bumpMap: mt(T.slabBump), bumpScale: 0.8, roughness: 0.88, color: 0xaaa69e });
  const walk = M({ map: mt(T.walk), bumpMap: mt(T.walkBump), bumpScale: 0.8, roughness: 0.9, color: 0xb8b4ac });
  const street = M({ map: mt(T.street), bumpMap: mt(T.streetBump), bumpScale: 0.6, roughness: 0.92, color: 0xa8a49c });
  const curbMat = M({ map: mt(T.walk), roughness: 0.9, color: 0xc4c0b8 });
  wetMats.push(drive, slab, walk, street, curbMat);
  const grassMat = M({ map: mt(T.grass), roughness: 1, vertexColors: true });
  const darkGlass = M({ color: 0x10161c, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.55, envMapIntensity: 1.4 });
  const ironMat = M({ color: 0x1d1b19, roughness: 0.55, metalness: 0.6 });
  const darkMetal = M({ color: 0x2a2622, roughness: 0.5, metalness: 0.5 });

  // the model's own night grass and porch slab are replaced by the real yard
  ['Exterior_NightGrass', 'Exterior_PorchConcrete'].forEach(n => { const o = ctx.byName(n); if (o) o.visible = false; });

  // ---------------------------------------------------------------- house shell (brick) with openings
  const wb = n => { const o = ctx.byName(n); return o ? new THREE.Box3().setFromObject(o) : null; };
  const dl = wb('DoorLeaf_Front_door_DarkWood'); if (dl) { EXT.door.h = Math.min(2.2, dl.max.y + 0.04); }
  const g3 = wb('Window_3_WindowGlass'), g4 = wb('Window_4_WindowGlass'), g1 = wb('Window_1_WindowGlass');
  const g2 = wb('Window_2_WindowGlass'), ac1 = wb('Window_AC_1_ApplianceWhitePlastic'), ac2 = wb('Window_AC_2_ApplianceWhitePlastic');
  if (g2 && ac1) g2.union(ac1);
  const pad = 0.035;
  // wall frames: local x = u along the wall, local z = outward
  function wallFrame(side) {
    const g = new THREE.Group(); const e = 0.004;
    if (side === 'front') { g.position.set(0, 0, H.z1 + e); }
    if (side === 'back') { g.position.set(0, 0, H.z0 - e); g.rotation.y = Math.PI; }
    if (side === 'east') { g.position.set(H.x1 + e, 0, 0); g.rotation.y = Math.PI / 2; }
    if (side === 'west') { g.position.set(H.x0 - e, 0, 0); g.rotation.y = -Math.PI / 2; }
    root.add(g); return g;
  }
  const toU = { front: (x, z) => x, back: (x, z) => -x, east: (x, z) => -z, west: (x, z) => z };
  function opening(side, bb, kind) {   // world box -> u/y rect on that wall
    const a = toU[side](bb.min.x, bb.min.z), b = toU[side](bb.max.x, bb.max.z);
    return { u0: Math.min(a, b) - pad, u1: Math.max(a, b) + pad, y0: bb.min.y - pad, y1: bb.max.y + pad, kind };
  }
  const walls = {
    front: { u: [H.x0, H.x1], holes: [] }, back: { u: [-H.x1, -H.x0], holes: [] },
    east: { u: [-H.z1, -H.z0], holes: [] }, west: { u: [H.z0, H.z1], holes: [] },
  };
  walls.front.holes.push({ u0: EXT.door.x0, u1: EXT.door.x1, y0: -0.08, y1: EXT.door.h, kind: 'door' });
  if (g3) walls.front.holes.push(opening('front', g3, 'real'));
  if (g4) walls.front.holes.push(opening('front', g4, 'real'));
  for (const x of EXT.wingWindows) walls.front.holes.push({ u0: x - 0.46, u1: x + 0.46, y0: 0.98, y1: 2.1, kind: 'blind' });
  if (g1) walls.east.holes.push(opening('east', g1, 'real'));
  if (g2) walls.east.holes.push(opening('east', g2, 'real'));
  if (ac2) walls.back.holes.push(opening('back', ac2, 'real'));
  // back-room windows the interior doesn't have yet (provisional: curtains drawn)
  walls.back.holes.push({ u0: 7.1, u1: 8.0, y0: 0.98, y1: 2.08, kind: 'blind' });
  walls.west.holes.push({ u0: -2.3, u1: -1.4, y0: 0.98, y1: 2.08, kind: 'blind' }, { u0: 1.2, u1: 2.1, y0: 0.98, y1: 2.08, kind: 'blind' });

  const curtainTex = labelTexture(THREE, 128, 256, (x, w, h) => { const g = x.createLinearGradient(0, 0, w, 0); for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, i % 2 ? '#bfae8e' : '#e2d4b6'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(0, 0, w, 10); });
  const curtainMat = M({ map: curtainTex, roughness: 1, emissive: 0x2a2418, emissiveIntensity: 0.4 });
  // the front wall is built in parts (from the layout), each standing out by its own amount
  const frontHoles = walls.front.holes; delete walls.front;
  const wallList = Object.entries(walls).map(([side, w]) => ({ g: wallFrame(side), u: w.u, holes: w.holes, top: H.wallTop, extra: 0 }));
  LAY.front.forEach((sg, i) => { const x1 = segEnd(LAY, i), g = new THREE.Group(); g.position.set(0, 0, H.z1 + sg.out + 0.004); root.add(g); const top = segTop(sg.out);
    const hs = frontHoles.filter(h => (h.u0 + h.u1) / 2 >= sg.x0 && (h.u0 + h.u1) / 2 < x1).map(h => ({ ...h, u0: Math.max(h.u0, sg.x0 + 0.06), u1: Math.min(h.u1, x1 - 0.06), y1: h.kind === 'blind' ? Math.min(h.y1, top - 0.12) : h.y1 }));
    wallList.push({ g, u: [sg.x0, x1], holes: hs, top, extra: sg.out }); });
  for (const w of wallList) {
    const g = w.g, shape = new THREE.Shape();
    shape.moveTo(w.u[0], -0.08); shape.lineTo(w.u[1], -0.08); shape.lineTo(w.u[1], w.top); shape.lineTo(w.u[0], w.top); shape.closePath();
    for (const h of w.holes) { const p = new THREE.Path(); p.moveTo(h.u0, h.y0); p.lineTo(h.u0, h.y1); p.lineTo(h.u1, h.y1); p.lineTo(h.u1, h.y0); p.closePath(); shape.holes.push(p); }
    add(new THREE.ShapeGeometry(shape), brick, {}, g);
    for (const h of w.holes) {
      const cw = h.u1 - h.u0, ch = h.y1 - h.y0, cx = (h.u0 + h.u1) / 2, cy = (h.y0 + h.y1) / 2, depth = h.kind === 'blind' ? 0.3 : 0.13 + w.extra;   // blind windows stay shallow (rooms are built behind them)
      // jambs + head close the gap between the brick and the window/door frame
      box(0.035, ch, depth, trim, { x: h.u0 + 0.0175, y: cy, z: -depth / 2 }, g); box(0.035, ch, depth, trim, { x: h.u1 - 0.0175, y: cy, z: -depth / 2 }, g);
      box(cw, 0.035, depth, trim, { x: cx, y: h.y1 - 0.0175, z: -depth / 2 }, g);
      // white brick-mould trim on the face
      box(cw + 0.1, 0.05, 0.025, trim, { x: cx, y: h.y1 + 0.025, z: 0.012 }, g);
      box(0.05, ch, 0.025, trim, { x: h.u0 - 0.025, y: cy, z: 0.012 }, g); box(0.05, ch, 0.025, trim, { x: h.u1 + 0.025, y: cy, z: 0.012 }, g);
      if (h.kind !== 'door') {
        const sill = box(cw + 0.14, 0.07, 0.15, brick, { x: cx, y: h.y0 - 0.03, z: 0.04, rx: 0.18 }, g); sill.castShadow = true;
        box(cw, 0.035, depth, trim, { x: cx, y: h.y0 + 0.0175, z: -depth / 2 }, g);
      }
      if (h.kind === 'blind') {
        add(planeM(cw - 0.06, ch - 0.06), curtainMat, { x: cx, y: cy, z: -0.3 + 0.01 }, g);
        add(planeM(cw - 0.06, ch - 0.06), darkGlass, { x: cx, y: cy, z: -0.05, cast: false }, g);
        box(cw - 0.06, 0.03, 0.03, trim, { x: cx, y: cy, z: -0.05 }, g);   // meeting rail
      }
    }
  }
  // stair-step crack in the mortar under the front window by the hose (visible in the 2014 photo) — provisional detail
  {
    const crack = labelTexture(THREE, 128, 256, (x) => { x.clearRect(0, 0, 128, 256); x.strokeStyle = 'rgba(25,18,14,.85)'; x.lineWidth = 3; x.beginPath(); let px = 20, py = 0; x.moveTo(px, py); while (py < 250) { py += 14; x.lineTo(px, py); px += 9; x.lineTo(px, py); } x.stroke(); });
    add(new THREE.PlaneGeometry(0.4, 0.8), M({ map: crack, transparent: true, depthWrite: false, roughness: 1 }), { x: EXT.wingWindows[1] + 0.6, y: 0.45, z: FZ(EXT.wingWindows[1] + 0.6) + 0.008, cast: false });
  }
  // ---------------------------------------------------------------- Cowboys fan signs hanging in the long window behind the piano
  if (g4) {
    const star = (x, cx, cy, ro, ri, rot = -Math.PI / 2) => { x.beginPath(); for (let i = 0; i < 10; i++) { const a = rot + i * Math.PI / 5, r = i % 2 ? ri : ro; x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } x.closePath(); };
    const arcText = (x, txt, cx, cy, r, mid, inward, size) => { x.save(); x.font = `900 ${size}px Arial Black, Arial`; x.textAlign = 'center'; x.textBaseline = 'middle';
      const ws = [...txt].map(c => x.measureText(c).width + size * 0.08), tot = ws.reduce((p, q) => p + q, 0); let a = mid - (inward ? -1 : 1) * tot / r / 2;
      [...txt].forEach((c, i) => { const da = ws[i] / r; a += (inward ? -1 : 1) * da / 2; x.save(); x.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r); x.rotate(a + (inward ? -Math.PI / 2 : Math.PI / 2)); x.fillText(c, 0, 0); x.restore(); a += (inward ? -1 : 1) * da / 2; }); x.restore(); };
    // 1) the round star sign
    const roundTex = labelTexture(THREE, 512, 512, (x, w, h) => {
      x.clearRect(0, 0, w, h); const c = w / 2;
      let g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#f4f6f8'); g.addColorStop(0.5, '#9aa3ab'); g.addColorStop(1, '#e6eaee');
      x.fillStyle = g; x.beginPath(); x.arc(c, c, 250, 0, 7); x.fill();                                  // silver rim
      x.fillStyle = '#0a1f44'; x.beginPath(); x.arc(c, c, 232, 0, 7); x.fill();                          // navy field
      x.strokeStyle = '#c9d0d6'; x.lineWidth = 5; x.beginPath(); x.arc(c, c, 168, 0, 7); x.stroke();      // inner silver ring
      x.fillStyle = '#e9edf0'; arcText(x, 'DALLAS', c, c, 200, -Math.PI / 2, false, 46); arcText(x, 'COWBOYS', c, c, 200, Math.PI / 2, true, 46);
      for (const s of [-1, 1]) { x.fillStyle = '#c9d0d6'; star(x, c + s * 200, c, 13, 5.5); x.fill(); }
      x.fillStyle = '#ffffff'; star(x, c, c + 6, 150, 60); x.fill();                                      // white outline star
      g = x.createLinearGradient(c - 120, c - 120, c + 120, c + 120); g.addColorStop(0, '#2a5bb3'); g.addColorStop(1, '#0b2f73');
      x.fillStyle = g; star(x, c, c + 6, 128, 51); x.fill();                                              // blue star
      x.fillStyle = 'rgba(255,255,255,.18)'; x.beginPath(); x.ellipse(c - 70, c - 120, 150, 60, -0.5, 0, 7); x.fill();   // a bit of shine on the plastic
    });
    // 2) a felt pennant
    const pennTex = labelTexture(THREE, 512, 160, (x, w, h) => {
      x.clearRect(0, 0, w, h); x.fillStyle = '#0a1f44'; x.beginPath(); x.moveTo(0, 0); x.lineTo(w, h / 2); x.lineTo(0, h); x.closePath(); x.fill();
      x.fillStyle = '#d7dde2'; x.fillRect(0, 0, 34, h);
      x.fillStyle = '#ffffff'; star(x, 82, h / 2, 34, 14); x.fill(); x.fillStyle = '#2a5bb3'; star(x, 82, h / 2, 27, 11); x.fill();
      x.fillStyle = '#e9edf0'; x.font = '900 52px Arial Black, Arial'; x.textBaseline = 'middle'; x.fillText('COWBOYS', 128, h / 2 + 2);
    });
    // 3) the little "fan" card propped in the corner of the glass
    const fanTex = labelTexture(THREE, 320, 160, (x, w, h) => {
      x.fillStyle = '#f2f3f4'; x.fillRect(0, 0, w, h); x.fillStyle = '#0a1f44'; x.fillRect(8, 8, w - 16, h - 16);
      x.fillStyle = '#ffffff'; star(x, 58, h / 2, 40, 16); x.fill(); x.fillStyle = '#2a5bb3'; star(x, 58, h / 2, 32, 13); x.fill();
      x.fillStyle = '#e9edf0'; x.textAlign = 'center'; x.font = '900 38px Arial Black, Arial'; x.fillText('COWBOYS', 200, 66); x.font = 'bold 30px Arial'; x.fillStyle = '#c9d0d6'; x.fillText('FAN', 200, 112);
    });
    const backMat = M({ color: 0xbfc3c6, roughness: 0.7 });
    const sign = (tex, w, h, x, y, rz = 0, z = H.z1 - 0.004) => { const gS = new THREE.Group(); gS.position.set(x, y, z); gS.rotation.z = rz; root.add(gS);
      add(new THREE.PlaneGeometry(w, h), M({ map: tex, transparent: true, alphaTest: 0.05, roughness: 0.45, metalness: 0.05 }), { z: 0.002, cast: false }, gS);
      add(new THREE.PlaneGeometry(w, h), M({ map: tex, transparent: true, alphaTest: 0.05, color: 0x2a2c30, roughness: 0.8 }), { ry: Math.PI, cast: false }, gS);   // plain back, seen from inside
      return gS; };
    const top = g4.max.y - 0.12, sx = EXT.cowboysX;
    sign(roundTex, 0.62, 0.62, sx, top - 0.44);
    // hung from the top of the window on two little cords + suction cups
    const cord = M({ color: 0xe8e2d0, roughness: 0.9 });
    for (const s2 of [-1, 1]) { const x0 = sx + s2 * 0.2, y0 = top - 0.2; const len = Math.hypot(0.1, top - y0 + 0.08); add(new THREE.CylinderGeometry(0.003, 0.003, len, 4), cord, { x: (x0 + sx + s2 * 0.1) / 2, y: (y0 + top) / 2 + 0.04, z: H.z1 - 0.006, rz: s2 * 0.35, cast: false });
      add(new THREE.CylinderGeometry(0.018, 0.012, 0.01, 10), M({ color: 0xdfe6ea, transparent: true, opacity: 0.6, roughness: 0.2 }), { x: sx + s2 * 0.1, y: top + 0.06, z: H.z1 - 0.01, rx: Math.PI / 2, cast: false }); }
    sign(pennTex, 0.95, 0.3, sx + 0.95, top - 0.18, -0.12);
    sign(fanTex, 0.34, 0.17, Math.min(g4.max.x - 0.3, sx + 2.2), g4.min.y + 0.2, 0.04);
  }
  // foundation lip
  // foundation lip along each part, the brick returns where a part stands out, and colliders for the parts that stand out
  {
    const lip = M({ color: 0x8f8b84, roughness: 0.95 });
    LAY.front.forEach((sg, i) => { const x1 = segEnd(LAY, i); box(x1 - sg.x0 + 0.02, 0.1, 0.06, lip, { x: (sg.x0 + x1) / 2, y: -0.04, z: H.z1 + sg.out + 0.03 }); if (sg.out > 0.04) rectC('bump' + i, sg.x0, H.z1 - 0.01, x1, H.z1 + sg.out + 0.01); });
    for (let i = 0; i <= LAY.front.length; i++) {
      const x = i < LAY.front.length ? LAY.front[i].x0 : H.x1, a = i ? LAY.front[i - 1].out : 0, b = i < LAY.front.length ? LAY.front[i].out : 0; if (Math.abs(a - b) < 0.02) continue;
      const fwd = Math.max(a, b), lo = Math.min(a, b), top = segTop(fwd), face = b > a ? -1 : 1;
      add(planeM(fwd - lo, top + 0.08), brick, { x: x + face * 0.004, y: (top - 0.08) / 2, z: H.z1 + lo + (fwd - lo) / 2, ry: face * Math.PI / 2 });
      box(0.06, 0.1, fwd - lo, lip, { x: x + face * 0.03, y: -0.04, z: H.z1 + lo + (fwd - lo) / 2 });
    }
  }
  // ---------------------------------------------------------------- gable roof
  {
    const s = (H.ridge - H.roofAtWall) / H.z1, eaveZ = H.z1 + H.eaveOv, eaveY = H.roofAtWall - H.eaveOv * s;
    const L = Math.hypot(eaveZ, H.ridge - eaveY), ang = Math.atan2(H.ridge - eaveY, eaveZ), W = H.x1 - H.x0 + H.rakeOv * 2, cx = (H.x0 + H.x1) / 2, th = 0.1;
    const mats = [fascia, fascia, shingle, soffit, fascia, fascia];
    const slope = (xa, xb, dir) => { const o = new THREE.Mesh(boxM(xb - xa, th, L), mats); o.castShadow = o.receiveShadow = true;
      const nY = Math.cos(ang), nZ = Math.sin(ang) * dir; o.position.set((xa + xb) / 2, (H.ridge + eaveY) / 2 - nY * th / 2, dir * eaveZ / 2 - nZ * th / 2); o.rotation.x = dir * ang; root.add(o); };
    // back slope: one piece
    slope(H.x0 - H.rakeOv, H.x1 + H.rakeOv, -1);
    box(W, 0.18, 0.03, fascia, { x: cx, y: eaveY - 0.09, z: -(eaveZ + 0.015) }); box(W, 0.02, H.eaveOv, soffit, { x: cx, y: H.wallTop, z: -(H.z1 + H.eaveOv / 2) });
    const cheekMat = M({ color: 0xd9d6cc, roughness: 0.7, side: THREE.DoubleSide });
    // front slope: one piece per wall part; a part that stands out past the overhang gets the roof carried out over it at a gentler pitch
    LAY.front.forEach((sg, i) => {
      const xa = i ? sg.x0 : H.x0 - H.rakeOv, xb = i + 1 < LAY.front.length ? LAY.front[i + 1].x0 : H.x1 + H.rakeOv, w = xb - xa, mx = (xa + xb) / 2;
      slope(xa, xb, 1);
      if (sg.out <= H.eaveOv - 0.02) {
        box(w, 0.18, 0.03, fascia, { x: mx, y: eaveY - 0.09, z: eaveZ + 0.015 });
        if (H.eaveOv - sg.out > 0.03) box(w, 0.02, H.eaveOv - sg.out, soffit, { x: mx, y: H.wallTop, z: H.z1 + sg.out + (H.eaveOv - sg.out) / 2 });
      } else {
        const ze = H.z1 + sg.out + 0.3, len = ze - eaveZ, a2 = Math.atan(PB), y1 = eaveY - len * PB;
        const ext = new THREE.Mesh(boxM(w, th, Math.hypot(len, len * PB)), mats); ext.castShadow = ext.receiveShadow = true;
        ext.position.set(mx, (eaveY + y1) / 2 - Math.cos(a2) * th / 2, (eaveZ + ze) / 2 - Math.sin(a2) * th / 2); ext.rotation.x = a2; root.add(ext);
        box(w, 0.18, 0.03, fascia, { x: mx, y: y1 - 0.09, z: ze + 0.015 });
        box(w, 0.02, 0.3, soffit, { x: mx, y: segTop(sg.out), z: H.z1 + sg.out + 0.15 });
        // close the open sides of the carried-out roof where the next part doesn't come out as far
        for (const [xe, nb, sgn] of [[xa, i ? LAY.front[i - 1].out : -1, -1], [xb, i + 1 < LAY.front.length ? LAY.front[i + 1].out : -1, 1]]) {
          if (nb >= sg.out - 0.02) continue; const za = nb > H.eaveOv - 0.02 ? H.z1 + nb + 0.3 : eaveZ, zl = ze - za; if (zl < 0.05) continue;
          const tri = new THREE.Shape(); tri.moveTo(0, 0); tri.lineTo(zl, -zl * PB); tri.lineTo(zl, -zl * PB - 0.18); tri.lineTo(0, -0.18); tri.closePath();
          add(new THREE.ShapeGeometry(tri), cheekMat, { x: xe + sgn * 0.002, y: eaveY - (za - eaveZ) * PB, z: za, ry: -Math.PI / 2 });
        }
      }
    });
    box(W, 0.07, 0.26, shingle, { x: cx, y: H.ridge + 0.02, z: 0 });   // ridge cap
    // gable ends: brick below, painted siding in the triangle, rake boards along the roof edge
    for (const side of ['east', 'west']) {
      const g = wallFrame(side), sh = new THREE.Shape(), z = H.z1;
      sh.moveTo(-z, H.wallTop - 0.01); sh.lineTo(z, H.wallTop - 0.01); sh.lineTo(z, H.roofAtWall - 0.02); sh.lineTo(0, H.ridge - 0.04); sh.lineTo(-z, H.roofAtWall - 0.02); sh.closePath();
      add(new THREE.ShapeGeometry(sh), gableSiding, { z: 0.002 }, g);
      for (const d of [1, -1]) { const rk = box(L + 0.05, 0.16, 0.03, fascia, { x: d * eaveZ / 2, y: (H.ridge + eaveY) / 2 - 0.08, z: H.rakeOv - 0.015, rz: -d * ang }, g); }
      box(0.15, 0.18, 0.02, M({ color: 0x3a342e, roughness: 0.8 }), { x: 0, y: H.ridge - 0.7, z: 0.01 }, g);   // attic vent
    }
    // ceiling over the back-room part (keeps the sky out of the little halls)
    add(planeM(-5.26 - H.x0, H.z1 * 2), M({ color: 0xd8d2c4, roughness: 1 }), { x: (H.x0 - 5.26) / 2, y: 2.64, z: 0, rx: Math.PI / 2, cast: false });
    // satellite dish peeking over the ridge at the carport end
    const dish = new THREE.Group(); dish.position.set(H.x1 - 1.0, H.ridge - 0.25, -0.9); root.add(dish);
    add(new THREE.CylinderGeometry(0.02, 0.02, 0.7, 6), darkMetal, { y: 0.3 }, dish);
    add(new THREE.SphereGeometry(0.33, 18, 8, 0, Math.PI * 2, 0, 0.6), M({ color: 0xc9c9c4, roughness: 0.5, side: THREE.DoubleSide }), { y: 0.72, z: 0.1, rx: -1.1 }, dish);
    add(new THREE.CylinderGeometry(0.012, 0.012, 0.4, 5), darkMetal, { y: 0.8, z: 0.28, rx: -0.4 }, dish);
  }
  // ---------------------------------------------------------------- colliders for the part of the house the interior doesn't have
  rectC('backrooms', H.x0, H.z0, -6.92, H.z1);
  rectC('frontwall_w', -6.92, 3.6, -5.26, H.z1 + 0.02); rectC('backwall_w', -6.92, H.z0 - 0.02, -5.26, -3.6);

  // ---------------------------------------------------------------- the carport
  const carport = new THREE.Group(); root.add(carport);
  {
    const W = C.x1 - C.x0, D = C.zFront - H.z1, cx = (C.x0 + C.x1) / 2, cz = (H.z1 + C.zFront) / 2;
    const tilt = Math.atan2(C.hBack - C.hFront, D);
    const rf = new THREE.Mesh(boxM(W, 0.03, D / Math.cos(tilt)), [trim, trim, metal, metal, trim, trim]); rf.position.set(cx, (C.hBack + C.hFront) / 2, cz); rf.rotation.x = tilt; rf.castShadow = rf.receiveShadow = true; carport.add(rf);
    box(W + 0.04, 0.14, 0.04, trim, { x: cx, y: C.hFront - 0.04, z: C.zFront });   // front fascia
    for (const x of [C.x0, C.x1]) box(0.04, 0.12, D, trim, { x, y: (C.hBack + C.hFront) / 2 - 0.05, z: cz, rx: tilt });
    const beamY = C.hFront - 0.04 - 0.1;
    box(W - 0.1, 0.18, 0.12, trim, { x: cx, y: beamY, z: C.colZ });                  // header across the columns
    for (const z of [5.0, 6.4, 7.7]) box(W - 0.1, 0.08, 0.05, trim, { x: cx, y: C.hBack - (z - H.z1) * Math.tan(tilt) - 0.07, z });
    box(W, 0.12, 0.05, trim, { x: cx, y: C.hBack - 0.08, z: H.z1 + 0.03 });          // ledger on the house
    if (C.x1 > H.x1) box(0.1, C.hBack - 0.1, 0.1, trim, { x: C.x1 - 0.12, y: (C.hBack - 0.1) / 2, z: H.z1 + 0.08 });   // post where it runs past the house
    const colH = beamY - 0.09 + 0.025;
    const capMat = M({ color: 0xb9b3a8, roughness: 0.9 });
    C.cols.forEach((x, i) => {
      box(C.colW, colH, C.colD, brick, { x, y: colH / 2 - 0.025, z: C.colZ });
      box(C.colW + 0.06, 0.06, C.colD + 0.06, capMat, { x, y: colH - 0.02, z: C.colZ });
      rectC('col' + i, x - C.colW / 2, C.colZ - C.colD / 2, x + C.colW / 2, C.colZ + C.colD / 2);
    });
    // house numbers 2207, white, stacked on the middle column's street face
    const digitMat = ch => M({ map: labelTexture(THREE, 64, 96, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#f4f2ec'; x.font = 'bold 84px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, w / 2, h / 2 + 4); }), transparent: true, roughness: 0.5 });
    const xc = C.cols[EXT.numberColumn];
    [...EXT.number].forEach((ch, i) => add(new THREE.PlaneGeometry(0.11, 0.16), digitMat(ch), { x: xc, y: 1.62 - i * 0.18, z: C.colZ + C.colD / 2 + 0.004, cast: false }));
    // concrete slab under the carport, running back to the house
    // (slopes down from the house so the door has a real step: 0.16 at the wall, flush with the drive at the front)
    const sl = C.zFront + 0.65 - H.z1; add(planeM(W, Math.hypot(sl, 0.135)), slab, { x: cx, y: -0.16 + 0.0675, z: (H.z1 + C.zFront + 0.65) / 2, rx: -Math.PI / 2 - Math.atan2(0.135, sl), cast: false });
    // the little step in front of the door: a top step at the threshold and a wider one that wraps around it
    const S = EXT.stoop, SZ = FZ((S.x0 + S.x1) / 2), stoneM = M({ map: mt(T.walk), bumpMap: mt(T.walkBump), bumpScale: 0.8, roughness: 0.88, color: 0xbdb8ae }); wetMats.push(stoneM);
    box(S.x1 - S.x0 + 0.5, 0.09, S.d + 0.3, stoneM, { x: (S.x0 + S.x1) / 2, y: -0.125, z: SZ + (S.d + 0.3) / 2 });
    box(S.x1 - S.x0, 0.09, S.d, stoneM, { x: (S.x0 + S.x1) / 2, y: -0.045, z: SZ + S.d / 2 });
    box(S.x1 - S.x0 + 0.02, 0.012, 0.03, M({ color: 0x9d988f, roughness: 0.9 }), { x: (S.x0 + S.x1) / 2, y: 0.0, z: SZ + S.d - 0.012 });   // worn nosing
  }
  // ---------------------------------------------------------------- lights by the door + under the carport
  const lights = {};
  {
    const lantern = new THREE.Group(); lantern.position.set(EXT.door.x0 - 0.3, 1.86, FZ(EXT.door.x0 - 0.3) + 0.09); root.add(lantern);
    box(0.12, 0.2, 0.02, ironMat, { z: -0.07 }, lantern);
    const glassL = M({ color: 0xf6e7c4, emissive: 0xffc57a, emissiveIntensity: 0, transparent: true, opacity: 0.7, roughness: 0.2 });
    add(new THREE.CylinderGeometry(0.06, 0.05, 0.2, 6), glassL, {}, lantern); add(new THREE.ConeGeometry(0.085, 0.08, 6), ironMat, { y: 0.14 }, lantern); box(0.1, 0.02, 0.1, ironMat, { y: -0.11 }, lantern);
    const lp = new THREE.PointLight(0xffc27a, 0, 7, 2); lp.position.set(0, 0, 0.12); lantern.add(lp);
    const dome = M({ color: 0xf2efe6, emissive: 0xffe0b0, emissiveIntensity: 0, roughness: 0.4 });
    const cl = new THREE.Group(); cl.position.set((C.x0 + C.x1) / 2 - 0.3, C.hBack - (6.2 - H.z1) * Math.tan(Math.atan2(C.hBack - C.hFront, C.zFront - H.z1)) - 0.1, 6.2); root.add(cl);
    add(new THREE.SphereGeometry(0.13, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), dome, {}, cl);
    let cp = null; if (!isMobile) { cp = new THREE.SpotLight(0xffd59a, 0, 12, 1.2, 0.7, 1.6); cp.position.set(0, -0.05, 0); const tg = new THREE.Object3D(); tg.position.set(0, -3, 0); cl.add(tg); cp.target = tg; cl.add(cp); }
    let on = false, manual = null;
    const apply = () => { lp.intensity = on ? 2.2 : 0; glassL.emissiveIntensity = on ? 2.5 : 0; dome.emissiveIntensity = on ? 1.6 : 0; if (cp) cp.intensity = on ? 7 : 0; };
    lights.porch = { set(v, user) { on = v; if (user) manual = v; apply(); }, get on() { return on; }, get manual() { return manual; } };
    things.porch_light = ctx.registerThing('porch_light', { kind: 'light', label: 'Porch light', node: lantern, isOn: () => on, state: () => on ? 'on' : 'off', verb: () => on ? 'Turn off the porch light' : 'Turn on the porch light', toggle() { ctx.click(); lights.porch.set(!on, true); } });
  }
  // ---------------------------------------------------------------- the screen door (opens out into the carport, springs shut)
  {
    const D = EXT.door, w = D.x1 - D.x0 - 0.02, h = D.h - 0.04, DZ = FZ((D.x0 + D.x1) / 2);
    const pivot = new THREE.Group(); pivot.position.set(D.x1 - 0.01, 0, DZ + 0.035); root.add(pivot);
    const frame = M({ color: 0x24201c, roughness: 0.45, metalness: 0.55 });
    const screen = M({ color: 0x0c0c0c, transparent: true, opacity: 0.58, roughness: 0.9, side: THREE.DoubleSide, depthWrite: false });
    const leaf = new THREE.Group(); leaf.position.x = -w / 2; pivot.add(leaf);
    box(w, 0.06, 0.035, frame, { y: h - 0.03 }, leaf); box(w, 0.06, 0.035, frame, { y: 0.03 }, leaf); box(0.05, h, 0.035, frame, { x: -w / 2 + 0.025, y: h / 2 }, leaf); box(0.05, h, 0.035, frame, { x: w / 2 - 0.025, y: h / 2 }, leaf);
    box(w, 0.08, 0.04, frame, { y: 1.0 }, leaf); box(w - 0.08, 0.32, 0.01, frame, { y: 0.2 }, leaf);   // push bar + kick plate
    add(new THREE.PlaneGeometry(w - 0.08, h - 0.5), screen, { y: (h + 0.4) / 2 + 0.05, cast: false }, leaf);
    box(0.03, 0.12, 0.05, M({ color: 0x8a7a5a, metalness: 0.8, roughness: 0.3 }), { x: -w / 2 + 0.1, y: 1.0, z: 0.04 }, leaf);   // handle
    const shut = ctx.addCollider('ext_screen_shut', [[D.x0, DZ + 0.01], [D.x1, DZ + 0.01], [D.x1, DZ + 0.07], [D.x0, DZ + 0.07]]);
    const opened = ctx.addCollider('ext_screen_open', [[D.x1 - 0.05, DZ + 0.05], [D.x1 + 0.01, DZ + 0.05], [D.x1 + 0.01, DZ + w + 0.06], [D.x1 - 0.05, DZ + w + 0.06]]); opened.active = false;
    let open = false, cur = 0, shutTimer = 0;
    const sound = (o) => {
      if (!ctx.soundOn || !ctx.AC) return; const A = ctx.AC, t = A.currentTime;
      if (o) { const s = A.createOscillator(), g = A.createGain(), f = A.createBiquadFilter(); s.type = 'sawtooth'; s.frequency.setValueAtTime(420, t); s.frequency.linearRampToValueAtTime(260, t + 0.5); f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 6; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + 0.05); g.gain.linearRampToValueAtTime(0, t + 0.55); s.connect(f).connect(g).connect(ctx.master); s.start(t); s.stop(t + 0.6); }
      else [0, 0.12].forEach((d, i) => { const b = A.createBufferSource(); b.buffer = ctx.noiseBuffer(0.06); const f = A.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = i ? 900 : 650; const g = A.createGain(); g.gain.value = i ? 0.25 : 0.55; b.connect(f).connect(g).connect(ctx.master); b.start(t + 0.3 + d); });
    };
    function set(v) {
      if (v === open) return; open = v; sound(v); shut.active = true; const from = cur, to = v ? 1 : 0;
      ctx.tween(v ? 0.7 : 0.45, e => { cur = from + (to - from) * (v ? e : e * e); pivot.rotation.y = cur * 1.62; ctx.shadowRefresh(); }, () => { shut.active = !open; opened.active = open; });
      clearTimeout(shutTimer); if (v) armShut();
    }
    // like the real one it swings shut on its spring, once nobody is standing in the doorway
    const armShut = () => { shutTimer = setTimeout(() => { const p = ctx.rig.position; if (Math.hypot(p.x - (D.x0 + D.x1) / 2, p.z - DZ) < 1.6) armShut(); else set(false); }, 9000); };
    things.screen_door = ctx.registerThing('screen_door', { kind: 'door', label: 'Screen door', node: pivot, isOn: () => open, state: () => open ? 'open' : 'closed', verb: () => open ? 'Close the screen door' : 'Open the screen door', toggle() { set(!open); } });
  }
  // ---------------------------------------------------------------- outdoor chairs + table under the carport
  const chairs = [];
  {
    const chairMat = M({ color: 0x2b2520, roughness: 0.55, metalness: 0.45 });
    const mkChair = (x, z, yaw, id) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = yaw; root.add(g);
      for (const [lx, lz] of [[-0.24, -0.22], [0.24, -0.22], [-0.24, 0.24], [0.24, 0.24]]) add(new THREE.CylinderGeometry(0.014, 0.014, 0.44, 6), chairMat, { x: lx, y: 0.22, z: lz }, g);
      for (let i = 0; i < 5; i++) box(0.5, 0.02, 0.07, chairMat, { y: 0.45, z: -0.2 + i * 0.1 }, g);
      for (let i = 0; i < 4; i++) box(0.5, 0.06, 0.02, chairMat, { y: 0.6 + i * 0.1, z: -0.27 - i * 0.025, rx: -0.2 }, g);
      for (const lx of [-0.26, 0.26]) { add(new THREE.CylinderGeometry(0.014, 0.014, 0.62, 6), chairMat, { x: lx, y: 0.74, z: -0.29, rx: -0.2 }, g); box(0.05, 0.025, 0.5, chairMat, { x: lx, y: 0.66, z: 0.0 }, g); add(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 6), chairMat, { x: lx, y: 0.55, z: 0.22 }, g); }
      rectC(id, x - 0.3, z - 0.3, x + 0.3, z + 0.3);
      chairs.push({ id, x, z, yaw, node: g });
      return g;
    };
    // facing the street, like they sat to talk and watch the road
    // the sitting area: in front of the long window behind the piano, beside the door
    const SA = LAY.sitting, saZ = Math.max(SA.z, FZ(SA.x) + 0.75);
    mkChair(SA.x - 0.72, saZ, 0.12, 'chair1'); mkChair(SA.x, saZ - 0.06, 0.0, 'chair2'); mkChair(SA.x + 0.72, saZ + 0.02, -0.12, 'chair3');
    const tbl = new THREE.Group(); tbl.position.set(SA.x + 1.43, 0, saZ - 0.16); root.add(tbl);
    add(new THREE.CylinderGeometry(0.3, 0.3, 0.025, 20), chairMat, { y: 0.6 }, tbl); add(new THREE.CylinderGeometry(0.02, 0.02, 0.6, 6), chairMat, { y: 0.3 }, tbl); add(new THREE.CylinderGeometry(0.2, 0.22, 0.02, 16), chairMat, { y: 0.01 }, tbl);
    add(new THREE.CylinderGeometry(0.035, 0.03, 0.12, 12), M({ color: 0xb02020, roughness: 0.4 }), { x: 0.08, y: 0.67, z: 0.05 }, tbl);   // a cup someone left
    circC('table', SA.x + 1.43, saZ - 0.16, 0.32);
    // white ice chest by the table (the white shape next to the chairs in the photo)
    const chest = new THREE.Group(); chest.position.set(SA.x + 2.08, 0, saZ - 0.58); chest.rotation.y = 0.1; root.add(chest);
    const chestW = M({ color: 0xecebe6, roughness: 0.5 }), chestB = M({ color: 0x3a63a8, roughness: 0.5 });
    box(0.62, 0.36, 0.4, chestW, { y: 0.2 }, chest); box(0.64, 0.06, 0.42, chestB, { y: 0.41 }, chest); box(0.26, 0.03, 0.04, chestW, { y: 0.45 }, chest);
    rectC('chest', SA.x + 1.75, saZ - 0.8, SA.x + 2.41, saZ - 0.36);
  }
  // ---------------------------------------------------------------- yard: lawn, driveway, sidewalk, strip, curb, storm drain, street
  {
    const lawn = (x0, z0, x1, z1) => {
      const w = x1 - x0, d = z1 - z0, sx = Math.max(2, Math.round(w / 2)), sz = Math.max(2, Math.round(d / 2));
      const g = new THREE.PlaneGeometry(w, d, sx, sz); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, -0.07, (z0 + z1) / 2);
      const pos = g.attributes.pos || g.attributes.position, uv = g.attributes.uv, col = new Float32Array(pos.count * 3);
      const n2 = (x, z) => Math.sin(x * 0.31 + Math.sin(z * 0.23) * 2) * Math.cos(z * 0.27 + Math.sin(x * 0.17) * 1.6);
      for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i); pos.setY(i, -0.07 + n2(x * 3, z * 3) * 0.01);
        uv.setXY(i, x, z); const dry = Math.max(0, n2(x, z) * 0.5 + n2(x * 2.3, z * 1.9) * 0.35); col[i * 3] = 0.78 + dry * 0.32; col[i * 3 + 1] = 0.8 + dry * 0.1; col[i * 3 + 2] = 0.7 + dry * 0.12; }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
      const m = new THREE.Mesh(g, grassMat); m.receiveShadow = true; root.add(m); return m;
    };
    // (no grass under the carport slab, which sits lower than the lawn by the door)
    lawn(-70, -45, C.x0, EXT.curb); lawn(C.x1, -45, 70, EXT.curb); lawn(C.x0, -45, C.x1, H.z1); lawn(C.x0, C.zFront + 0.6, C.x1, EXT.curb); lawn(-70, EXT.street[1] + 0.15, 70, 60);
    // driveway: house -> sidewalk under the carport, then the apron down to the street
    const dx0 = C.x0, dx1 = C.x1, dw = dx1 - dx0;
    add(planeM(dw, EXT.sidewalk[0] - (C.zFront + 0.65)), drive, { x: (dx0 + dx1) / 2, y: -0.025, z: (C.zFront + 0.65 + EXT.sidewalk[0]) / 2, rx: -Math.PI / 2, cast: false });
    const apL = EXT.street[0] - EXT.sidewalk[1], apron = add(planeM(dw + 0.6, Math.hypot(apL, 0.1)), drive, { x: (dx0 + dx1) / 2, y: -0.075, z: (EXT.sidewalk[1] + EXT.street[0]) / 2, rx: -Math.PI / 2 + Math.atan2(0.1, apL), cast: false });
    // the neighbor's driveway on the carport side (photo: right) and on the other side
    // the sage neighbor's worn drive in front of its carport (left), the tan neighbor's drive running up beside ours (right)
    add(planeM(3.4, 9.0), drive, { x: -20.1, y: -0.026, z: 5.2, rx: -Math.PI / 2, cast: false });
    add(planeM(3.4, EXT.street[0] - EXT.sidewalk[1]), drive, { x: -20.1, y: -0.07, z: (EXT.sidewalk[1] + EXT.street[0]) / 2, rx: -Math.PI / 2 + 0.05, cast: false });
    add(planeM(3.6, 12.0), drive, { x: 7.3, y: -0.027, z: 3.7, rx: -Math.PI / 2, cast: false });
    add(planeM(3.6, EXT.street[0] - EXT.sidewalk[1]), drive, { x: 7.3, y: -0.07, z: (EXT.sidewalk[1] + EXT.street[0]) / 2, rx: -Math.PI / 2 + 0.05, cast: false });
    // public sidewalk along the whole street (both sides)
    const sw = EXT.sidewalk, fw = EXT.farWalk;
    add(planeM(140, sw[1] - sw[0]), walk, { x: 0, y: -0.022, z: (sw[0] + sw[1]) / 2, rx: -Math.PI / 2, cast: false });
    add(planeM(140, fw[1] - fw[0]), walk, { x: 0, y: -0.022, z: (fw[0] + fw[1]) / 2, rx: -Math.PI / 2, cast: false });
    // the street (concrete roadway) and both curbs; curb cuts at the driveways
    const st = EXT.street; add(planeM(140, st[1] - st[0]), street, { x: 0, y: -0.13, z: (st[0] + st[1]) / 2, rx: -Math.PI / 2, cast: false });
    const cuts = [[dx0 - 0.3, 9.1], [-21.8, -18.4]];
    const curbRun = (z, dir, withCuts) => {
      let segs = [[-70, 70]]; if (withCuts) { segs = []; let a = -70; for (const [c0, c1] of cuts.sort((p, q) => p[0] - q[0])) { segs.push([a, c0]); a = c1; } segs.push([a, 70]); }
      for (const [a, b] of segs) { box(b - a, 0.12, 0.15, curbMat, { x: (a + b) / 2, y: -0.075, z: z + dir * 0.075, cast: false }); }
    };
    curbRun(EXT.curb, 1, true); curbRun(st[1], 1, false);
    // curbside storm drain: cast-iron grate in the strip with an inlet in the curb face
    const grate = labelTexture(THREE, 256, 128, (x, w, h) => { x.fillStyle = '#2b2622'; x.fillRect(0, 0, w, h); x.fillStyle = '#4a4038'; x.fillRect(6, 6, w - 12, h - 12); x.fillStyle = '#16120f'; for (let i = 0; i < 11; i++) x.fillRect(16 + i * 21, 16, 10, h - 32); x.strokeStyle = '#5e5248'; x.lineWidth = 6; x.beginPath(); x.arc(w / 2, h / 2, 34, 0, 7); x.stroke(); x.fillStyle = 'rgba(120,70,40,.25)'; x.fillRect(0, h - 30, w, 30); });
    add(new THREE.PlaneGeometry(1.0, 0.5), M({ map: grate, roughness: 0.7, metalness: 0.5 }), { x: -8.2, y: -0.055, z: EXT.curb - 0.3, rx: -Math.PI / 2, cast: false });
    box(1.15, 0.03, 0.62, curbMat, { x: -8.2, y: -0.072, z: EXT.curb - 0.3, cast: false });
    add(new THREE.PlaneGeometry(0.9, 0.08), M({ color: 0x050505 }), { x: -8.2, y: -0.1, z: EXT.curb + 0.151, cast: false });
    // water meter lid in the lawn
    box(0.4, 0.02, 0.28, M({ color: 0x55504a, roughness: 0.8 }), { x: -12.6, y: -0.055, z: 8.0, cast: false });
  }
  // ---------------------------------------------------------------- front-window AC units, hose reel, blue bucket
  {
    const acMat = M({ color: 0xd9d4c6, roughness: 0.55, metalness: 0.2 }), finTex = labelTexture(THREE, 128, 64, (x, w, h) => { x.fillStyle = '#8a8478'; x.fillRect(0, 0, w, h); x.fillStyle = '#5c574e'; for (let i = 0; i < w; i += 4) x.fillRect(i, 0, 2, h); });
    const fins = M({ map: finTex, roughness: 0.6, metalness: 0.4 });
    for (const [n, wx] of EXT.wingWindows.entries()) {
      const gb = { min: { x: wx - 0.46, y: 0.98 }, max: { x: wx + 0.46 } }; const cx = wx, y0 = 0.98;
      const g = new THREE.Group(); g.position.set(cx, y0, FZ(cx)); root.add(g);
      box(0.62, 0.4, 0.5, [acMat, acMat, acMat, acMat, fins, acMat], { y: 0.2, z: 0.25 }, g);
      for (const sx of [-0.311, 0.311]) add(new THREE.PlaneGeometry(0.4, 0.2), fins, { x: sx, y: 0.25, z: 0.3, ry: Math.sign(sx) * Math.PI / 2, cast: false }, g);
      box(0.05, 0.04, 0.4, ironMat, { x: -0.2, y: -0.03, z: 0.2 }, g); box(0.05, 0.04, 0.4, ironMat, { x: 0.2, y: -0.03, z: 0.2 }, g);
      if (gb.max.x - gb.min.x > 0.7) { const wing = (gb.max.x - gb.min.x - 0.62) / 2; for (const s of [-1, 1]) box(wing, 0.38, 0.02, acMat, { x: s * (0.31 + wing / 2), y: 0.2, z: 0.02 }, g); }
      rectC('frontac' + n, cx - 0.32, FZ(cx), cx + 0.32, FZ(cx) + 0.52);
    }
    // green hose reel cart under the front window, the hose wandering across the grass
    const reel = new THREE.Group(); const wingDz = FZ(EXT.wingWindows[0]) - H.z1; reel.position.set(EXT.wingWindows[0] + 0.15, 0, 4.05 + wingDz); root.add(reel);
    const green = M({ color: 0x2f7d36, roughness: 0.5 }), cart = M({ color: 0x3f4a3c, roughness: 0.5, metalness: 0.3 });
    for (const s of [-1, 1]) { add(new THREE.TorusGeometry(0.13, 0.025, 6, 18), M({ color: 0x1b1b1b, roughness: 0.9 }), { x: s * 0.24, y: 0.14, ry: Math.PI / 2 }, reel); add(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 16), cart, { x: s * 0.17, y: 0.38, rz: Math.PI / 2 }, reel); }
    add(new THREE.CylinderGeometry(0.15, 0.15, 0.32, 16), green, { y: 0.38, rz: Math.PI / 2 }, reel);
    add(new THREE.CylinderGeometry(0.012, 0.012, 0.9, 6), cart, { x: -0.18, y: 0.5, z: -0.12, rx: -0.3 }, reel); add(new THREE.CylinderGeometry(0.012, 0.012, 0.9, 6), cart, { x: 0.18, y: 0.5, z: -0.12, rx: -0.3 }, reel);
    add(new THREE.CylinderGeometry(0.014, 0.014, 0.4, 6), cart, { y: 0.92, z: -0.25, rz: Math.PI / 2 }, reel);
    rectC('reel', EXT.wingWindows[0] - 0.15, 3.8 + wingDz, EXT.wingWindows[0] + 0.45, 4.3 + wingDz);
    const pts = [[-13.45, 0.3, 4.1], [-13.2, -0.03, 4.5], [-12.3, -0.04, 4.95], [-11.0, -0.04, 5.15], [-9.8, -0.04, 4.9], [-9.4, -0.04, 4.4], [-10.2, -0.04, 4.2], [-11.2, -0.04, 4.45], [-11.9, -0.04, 4.3]].map(p => new THREE.Vector3(p[0] + EXT.wingWindows[0] + 13.6, p[1], p[2] + wingDz));
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 90, 0.011, 6), green, { cast: false });
    const bucket = new THREE.Group(); bucket.position.set(EXT.wingWindows[0] + 0.88, -0.03, 3.98 + wingDz); root.add(bucket);
    const blue = M({ color: 0x2161c9, roughness: 0.45, side: THREE.DoubleSide });
    add(new THREE.CylinderGeometry(0.15, 0.12, 0.3, 18, 1, true), blue, { y: 0.15 }, bucket); add(new THREE.CircleGeometry(0.12, 18), blue, { y: 0.005, rx: -Math.PI / 2 }, bucket);
    add(new THREE.TorusGeometry(0.15, 0.006, 4, 18, Math.PI), darkMetal, { y: 0.3, rx: 0 }, bucket);
  }
  // ---------------------------------------------------------------- things in the photo beside the right-hand neighbor
  {
    // black kettle grill on its legs near the neighbor's front corner
    const grill = new THREE.Group(); grill.position.set(10.1, 0, 0.1); root.add(grill);
    const blk = M({ color: 0x18181a, roughness: 0.35, metalness: 0.6 });
    const bowl = add(new THREE.SphereGeometry(0.29, 18, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), blk, { y: 0.78 }, grill); bowl.material.side = THREE.DoubleSide;
    add(new THREE.SphereGeometry(0.29, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2.4), blk, { y: 0.8 }, grill);
    add(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 8), blk, { y: 1.08 }, grill);
    for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3; add(new THREE.CylinderGeometry(0.012, 0.012, 0.6, 6), M({ color: 0x9a9a9c, metalness: 0.8, roughness: 0.3 }), { x: Math.cos(a) * 0.17, y: 0.27, z: Math.sin(a) * 0.17, rx: Math.sin(a) * 0.2, rz: -Math.cos(a) * 0.2 }, grill); }
    circC('grill', 10.1, 0.1, 0.3);
    // two roll-out trash carts along the side of the house
    const can = (x, z, hex) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = Math.PI / 2 + 0.08; root.add(g); const m = M({ color: hex, roughness: 0.7 });
      box(0.58, 0.95, 0.68, m, { y: 0.48 }, g); box(0.62, 0.05, 0.74, m, { y: 0.98, z: 0.02 }, g);
      for (const sx of [-0.25, 0.25]) add(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 12), blk, { x: sx, y: 0.1, z: -0.36, rz: Math.PI / 2 }, g);
      rectC('can' + x + z, x - 0.36, z - 0.32, x + 0.36, z + 0.32); };
    can(9.0, -1.6, 0x4f5a52); can(9.0, -2.4, 0x3d4a62);
    // electric meter + a window unit hanging off the neighbor's side wall
    const gray = M({ color: 0x9ea19f, roughness: 0.5, metalness: 0.4 });
    box(0.06, 0.36, 0.26, gray, { x: 9.57, y: 1.45, z: -3.4 }); add(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 16), M({ color: 0xd8dde0, roughness: 0.15, transparent: true, opacity: 0.8 }), { x: 9.52, y: 1.5, z: -3.4, rz: Math.PI / 2 });
    box(0.55, 0.38, 0.6, M({ color: 0xd2cfc4, roughness: 0.55 }), { x: 9.32, y: 1.4, z: -5.6 });
    // a plastic bottle somebody dropped in the street (it's in the photo)
    add(new THREE.CylinderGeometry(0.035, 0.035, 0.2, 10), M({ color: 0xcfe3f2, roughness: 0.1, transparent: true, opacity: 0.75 }), { x: -5.9, y: -0.095, z: 14.7, rz: Math.PI / 2, ry: 0.5, cast: false });
    add(new THREE.CylinderGeometry(0.018, 0.018, 0.03, 8), M({ color: 0x2a62c8, roughness: 0.4 }), { x: -5.81, y: -0.095, z: 14.66, rz: Math.PI / 2, ry: 0.5, cast: false });
  }

  // ---------------------------------------------------------------- neighbors + the rest of the block
  const sidings = {}; const sidingMat = (hex) => sidings[hex] || (sidings[hex] = M({ map: mt(T.siding), bumpMap: mt(T.sidingBump), bumpScale: 1, color: hex, roughness: 0.82 }));
  const roofs = {}; const roofMat = (hex) => roofs[hex] || (roofs[hex] = M({ map: mt(T.shingle), bumpMap: mt(T.shingleBump), bumpScale: 1.2, color: hex, roughness: 0.95 }));
  const winTex = labelTexture(THREE, 128, 192, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#46576a'); g.addColorStop(0.45, '#1b2430'); g.addColorStop(0.55, '#2e3a48'); g.addColorStop(1, '#111820'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(230,220,200,.55)'; x.fillRect(10, 10, w - 20, h * 0.35);   // blinds half down
    x.fillStyle = 'rgba(0,0,0,.2)'; for (let y = 12; y < h * 0.45; y += 6) x.fillRect(10, y, w - 20, 2);
    x.strokeStyle = '#f2f0ea'; x.lineWidth = 10; x.strokeRect(5, 5, w - 10, h - 10); x.lineWidth = 8; x.beginPath(); x.moveTo(0, h / 2); x.lineTo(w, h / 2); x.stroke(); x.lineWidth = 3; x.beginPath(); x.moveTo(w / 2, 0); x.lineTo(w / 2, h); x.stroke();
  });
  const winMat = M({ map: winTex, roughness: 0.25, metalness: 0.1, envMapIntensity: 1.2 });
  const doorTex = (security) => labelTexture(THREE, 96, 192, (x, w, h) => { x.fillStyle = '#f1efe8'; x.fillRect(0, 0, w, h); x.strokeStyle = '#cfccc2'; x.lineWidth = 4; for (const [a, b, c, d] of [[12, 12, 30, 50], [54, 12, 30, 50], [12, 74, 30, 50], [54, 74, 30, 50], [12, 136, 30, 46], [54, 136, 30, 46]]) x.strokeRect(a, b, c, d); x.fillStyle = '#b89a50'; x.beginPath(); x.arc(80, 100, 4, 0, 7); x.fill();
    if (security) { x.strokeStyle = '#141414'; x.lineWidth = 6; x.strokeRect(3, 3, w - 6, h - 6); x.lineWidth = 3; for (let i = 14; i < w; i += 14) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); } x.beginPath(); x.moveTo(0, h * 0.5); x.lineTo(w, h * 0.5); x.stroke(); x.beginPath(); x.arc(w / 2, h * 0.3, 18, 0, 7); x.stroke(); } });
  const doorMats = { plain: M({ map: doorTex(false), roughness: 0.5 }), security: M({ map: doorTex(true), roughness: 0.5 }) };
  const shutterMat = M({ color: 0x1c1d1f, roughness: 0.6 });
  const pierMat = M({ map: mt(T.brick), roughness: 0.95 });
  // generic raised house with lap siding, facing +z (facing -1 turns it to face the street from the far side)
  function house(o) {
    const g = new THREE.Group(); root.add(g);
    const w = o.x1 - o.x0, d = o.depth, fy = o.floorY ?? 0.45, wh = o.wallH ?? 2.6, cx = (o.x0 + o.x1) / 2;
    g.position.set(cx, 0, o.zf); if (o.facing === -1) g.rotation.y = Math.PI;
    const sm = sidingMat(o.siding), rm = roofMat(o.roof);
    // body: four walls (local: front at z=0, back at z=-d)
    box(w, wh, d, [sm, sm, rm, rm, sm, sm], { y: fy + wh / 2, z: -d / 2 }, g);
    // skirting / piers
    box(w - 0.1, fy, d - 0.1, pierMat, { y: fy / 2, z: -d / 2 }, g);
    // roof
    const ov = 0.35, pitch = o.pitch ?? 0.5;
    if (o.roofType === 'front') {   // ridge runs front-to-back, gable faces the street
      const run = w / 2 + ov, rise = (w / 2) * pitch, L = Math.hypot(run, rise + ov * pitch), ang = Math.atan2(rise, w / 2);
      for (const s of [1, -1]) { const rf = box(L, 0.1, d + ov * 2, [rm, rm, rm, M({ color: 0xcfcabe }), rm, rm], { x: s * (run / 2 - 0.05), y: fy + wh + rise / 2 - 0.08, z: -d / 2, rz: -s * ang }, g); }
      const tri = new THREE.Shape(); tri.moveTo(-w / 2, 0); tri.lineTo(w / 2, 0); tri.lineTo(0, rise); tri.closePath();
      for (const z of [0.002, -d - 0.002]) { const m = add(new THREE.ShapeGeometry(tri), sm, { y: fy + wh, z }, g); if (z < 0) m.rotation.y = Math.PI; }
    } else {
      const run = d / 2 + ov, rise = (d / 2) * pitch, L = Math.hypot(run, rise + ov * pitch), ang = Math.atan2(rise, d / 2);
      for (const s of [1, -1]) box(w + ov * 2, 0.1, L, [rm, rm, rm, M({ color: 0xcfcabe }), rm, rm], { y: fy + wh + rise / 2 - 0.08, z: -d / 2 + s * (run / 2 - 0.05), rx: s * ang }, g);
      const tri = new THREE.Shape(); tri.moveTo(-d / 2, 0); tri.lineTo(d / 2, 0); tri.lineTo(0, rise); tri.closePath();
      for (const s of [1, -1]) add(new THREE.ShapeGeometry(tri), sm, { x: s * (w / 2 + 0.002), y: fy + wh, z: -d / 2, ry: s * Math.PI / 2 }, g);
    }
    // windows, shutters, door, steps, portico
    for (const wn of o.windows || []) {
      const ww = wn.w ?? 0.8, whh = wn.h ?? 1.2, y = fy + (wn.y ?? 1.45);
      for (let k = 0; k < (wn.pair ? 2 : 1); k++) { const x = wn.x - cx + (wn.pair ? (k - 0.5) * (ww + 0.06) : 0); add(new THREE.PlaneGeometry(ww, whh), winMat, { x, y, z: 0.012, cast: false }, g); box(ww + 0.12, 0.05, 0.05, trim, { x, y: y - whh / 2 - 0.03, z: 0.03 }, g); }
      if (wn.shutters) { const span = wn.pair ? ww * 2 + 0.06 : ww; for (const s of [-1, 1]) box(0.3, whh, 0.03, shutterMat, { x: wn.x - cx + s * (span / 2 + 0.17), y, z: 0.02 }, g); }
    }
    if (o.door) { const dd = o.door; add(new THREE.PlaneGeometry(0.9, 2.05), doorMats[dd.security ? 'security' : 'plain'], { x: dd.x - cx, y: fy + 1.025, z: 0.012, cast: false }, g);
      for (let i = 0; i < Math.ceil(fy / 0.18); i++) box(1.3, 0.18, 0.3, M({ map: mt(T.walk), roughness: 0.9 }), { x: dd.x - cx, y: fy - 0.09 - i * 0.18, z: 0.15 + i * 0.3 }, g);
      if (dd.portico) { const pw = 1.5; const tri = new THREE.Shape(); tri.moveTo(-pw / 2, 0); tri.lineTo(pw / 2, 0); tri.lineTo(0, 0.45); tri.closePath(); add(new THREE.ShapeGeometry(tri), trim, { x: dd.x - cx, y: fy + 2.25, z: 0.65 }, g);
        for (const s of [-1, 1]) { box(0.85, 0.05, 0.7, rm, { x: dd.x - cx + s * 0.36, y: fy + 2.47, z: 0.33, rz: -s * 0.55 }, g); box(0.06, 0.4, 0.06, trim, { x: dd.x - cx + s * 0.7, y: fy + 2.05, z: 0.6, rz: s * 0.6 }, g); } } }
    if (o.carport) { const cp = o.carport, cw = cp.x1 - cp.x0, ccx = (cp.x0 + cp.x1) / 2 - cx, ch = cp.h ?? 2.5;
      box(cw + 0.3, 0.12, cp.depth + 0.3, [trim, trim, rm, M({ color: 0xd8d4c8 }), trim, trim], { x: ccx, y: ch, z: -cp.depth / 2 + 0.3 }, g);
      for (const px of [cp.x0 + 0.1, cp.x1 - 0.1]) for (const pz of [0.15, -cp.depth + 0.3]) box(0.1, ch, 0.1, trim, { x: px - cx, y: ch / 2, z: pz }, g);
      if (o.facing !== -1) for (const px of [cp.x0 + 0.1]) { circC('ncp' + px, px, o.zf + 0.15, 0.12); circC('ncpb' + px, px, o.zf - cp.depth + 0.3, 0.12); } }
    // footprint collider (front-facing houses on our side only; the far side is beyond the walkable area)
    if (o.facing !== -1) rectC('house' + o.x0, o.x0, o.zf - d, o.x1, o.zf + (o.door ? 0.3 + Math.ceil(fy / 0.18) * 0.3 : 0.05));
    return g;
  }
  // left neighbor (sage siding, side gable, iron security door, its carport on the side next to Papa's bedroom wing)
  house({ x0: -32.4, x1: -22.6, zf: 1.2, depth: 8.6, siding: 0x8f9a80, roof: 0x55575a, pitch: 0.42, roofType: 'side', floorY: 0.5,
    windows: [{ x: -30.4, pair: true, w: 0.75, shutters: true }, { x: -24.6, pair: true, w: 0.75, shutters: true }], door: { x: -27.6, security: true, portico: true }, carport: { x0: -22.6, x1: -17.6, depth: 6, h: 2.45 } });
  // right neighbor, past the carport (tan siding, front gable facing the street, white door under a small gable portico)
  house({ x0: 9.6, x1: 20.6, zf: -1.0, depth: 11, siding: 0xcbbd9f, roof: 0x625a51, pitch: 0.55, roofType: 'front', floorY: 0.55,
    windows: [{ x: 11.2, w: 0.8, shutters: true }, { x: 14.6, w: 0.85, h: 1.35, shutters: true }], door: { x: 18.2, portico: true } });
  // the rest of the block, both sides of the street (provisional: plausible, not from photos)
  const palette = [0xe6e1d4, 0xc9c1ad, 0xa9b4a0, 0xd8cfb4, 0xb7c0c7, 0xe8dcb8, 0x9fa894, 0xd0c3a8];
  const roofsP = [0x4b4a48, 0x5d554c, 0x3f4144, 0x6a6157];
  const others = [{ x0: 25.5, x1: 35, zf: 0.5 }, { x0: 40.5, x1: 50, zf: 1.5 }, { x0: -46.5, x1: -37, zf: 0.8 }, { x0: -61, x1: -51, zf: 1 }];
  others.forEach((o, i) => house({ ...o, depth: 9, siding: palette[i % 8], roof: roofsP[i % 4], pitch: 0.45 + (i % 2) * 0.1, roofType: i % 2 ? 'front' : 'side', floorY: 0.45,
    windows: [{ x: o.x0 + 2, pair: i % 2 === 0, w: 0.75, shutters: i % 3 === 0 }, { x: o.x1 - 2.2, w: 0.8, shutters: i % 3 === 0 }], door: { x: (o.x0 + o.x1) / 2, security: i === 2 } }));
  for (let i = 0; i < 8; i++) { const x0 = -60 + i * 16 + (i % 3) * 1.5, w = 9 + (i % 3);
    house({ x0, x1: x0 + w, zf: 29.5 + (i % 2), facing: -1, depth: 9, siding: palette[(i + 3) % 8], roof: roofsP[(i + 1) % 4], pitch: 0.42 + (i % 3) * 0.06, roofType: i % 3 === 1 ? 'front' : 'side', floorY: 0.45,
      windows: [{ x: x0 + 2, pair: true, w: 0.7 }, { x: x0 + w - 2, w: 0.8, shutters: i % 2 === 0 }], door: { x: x0 + w / 2 } }); }

  // ---------------------------------------------------------------- utility pole + wires
  {
    const wood = M({ map: mt(T.bark), color: 0x8a7560, roughness: 0.95 });
    const pole = (x, z) => { const g = new THREE.Group(); g.position.set(x, 0, z); root.add(g);
      add(new THREE.CylinderGeometry(0.12, 0.16, 9.5, 10), wood, { y: 4.75 }, g); box(2.2, 0.12, 0.12, wood, { y: 8.7 }, g);
      for (const s of [-0.9, 0, 0.9]) add(new THREE.CylinderGeometry(0.04, 0.05, 0.14, 8), M({ color: 0x5d7a6a, roughness: 0.3 }), { x: s, y: 8.84 }, g);
      add(new THREE.CylinderGeometry(0.22, 0.22, 0.7, 12), M({ color: 0x8e9396, roughness: 0.5, metalness: 0.4 }), { x: 0.3, y: 7.6 }, g);
      return g; };
    const xs = [-30, 9.7, 50], z = 11.8, wires = new THREE.Group(); root.add(wires);
    xs.forEach((x, i) => { pole(x, z); circC('pole' + i, x, z, 0.2); });
    const wireMat = new THREE.LineBasicMaterial({ color: 0x1a1a1a });
    for (let i = 0; i < xs.length - 1; i++) for (const s of [-0.9, 0, 0.9]) { const pts = []; for (let k = 0; k <= 20; k++) { const t = k / 20; pts.push(new THREE.Vector3(xs[i] + (xs[i + 1] - xs[i]) * t, 8.9 - Math.sin(t * Math.PI) * 0.8, z + s)); } wires.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireMat)); }
    // service drop to the house
    const drop = []; for (let k = 0; k <= 16; k++) { const t = k / 16; drop.push(new THREE.Vector3(9.7 + (H.x1 - 0.4 - 9.7) * t, 8.0 - t * 4.6 - Math.sin(t * Math.PI) * 0.5, 11.8 + (1.5 - 11.8) * t)); } wires.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(drop), wireMat));
    // street light on the pole (on at night)
    const arm = box(1.4, 0.06, 0.06, darkMetal, { x: 9.7, y: 7.4, z: z + 0.7, ry: Math.PI / 2 });
    const headMat = M({ color: 0x9a9fa3, emissive: 0xffd9a0, emissiveIntensity: 0, roughness: 0.4 });
    box(0.45, 0.12, 0.22, headMat, { x: 9.7, y: 7.36, z: z + 1.4 });
    let sl = null; if (!isMobile) { sl = new THREE.SpotLight(0xffd7a0, 0, 26, 1.0, 0.6, 1.4); sl.position.set(9.7, 7.2, z + 1.4); const tg = new THREE.Object3D(); tg.position.set(9.7, 0, z + 2.5); root.add(tg); sl.target = tg; root.add(sl); }
    lights.street = { set(v) { headMat.emissiveIntensity = v ? 3 : 0; if (sl) sl.intensity = v ? 40 : 0; } };
  }
  // ---------------------------------------------------------------- trees (instanced canopies that sway) + waving grass
  const wind = { value: 0 };
  const swayShader = (amp) => (sh) => { sh.uniforms.uTime = wind;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec4 wpS = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
      #else
        vec4 wpS = modelMatrix * vec4(transformed, 1.0);
      #endif
      float sw = sin(uTime * 1.1 + wpS.x * 0.21 + wpS.z * 0.17) * 0.6 + sin(uTime * 2.7 + wpS.y * 1.3 + wpS.x * 0.5) * 0.25;
      transformed.x += sw * ${amp.toFixed(3)} * ${amp > 0.05 ? '1.0' : 'uv.y'}; transformed.z += sw * ${(amp * 0.6).toFixed(3)} * ${amp > 0.05 ? '1.0' : 'uv.y'};`); };
  {
    const leafMat = M({ map: mt(T.leaves), roughness: 0.9, color: 0xa9b898 });
    leafMat.onBeforeCompile = swayShader(0.07);
    const barkMat = M({ map: mt(T.bark), roughness: 0.95 });
    const puffGeo = new THREE.IcosahedronGeometry(1, 2); { const p = puffGeo.attributes.position, uv = puffGeo.attributes.uv; for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i); const n = 1 + 0.18 * Math.sin(v.x * 5.1 + v.y * 3.3) * Math.cos(v.z * 4.7); v.multiplyScalar(n); p.setXYZ(i, v.x, v.y, v.z); uv.setXY(i, uv.getX(i) * 7, uv.getY(i) * 5); } puffGeo.computeVertexNormals(); }
    const puffs = []; const trunkGeo = new THREE.CylinderGeometry(0.16, 0.3, 1, 8); { const uv = trunkGeo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.5, uv.getY(i) * 4); }
    const tree = (x, z, s = 1, kind = 'oak') => {
      const h = (kind === 'pine' ? 11 : 6.5) * s; const t = add(trunkGeo, barkMat, { x, y: h * (kind === 'pine' ? 0.5 : 0.45), z }); t.scale.set(s * (kind === 'pine' ? 0.8 : 1.2), h * (kind === 'pine' ? 1 : 0.9), s * (kind === 'pine' ? 0.8 : 1.2));
      const n = kind === 'pine' ? 16 : 30;
      for (let i = 0; i < n; i++) { const a = rnd() * 6.28, r = (kind === 'pine' ? 1.5 : 3.2) * s * Math.sqrt(rnd()), y = kind === 'pine' ? h * (0.72 + rnd() * 0.36) : h * (0.72 + rnd() * 0.6) - (r / s) * 0.35;
        puffs.push({ x: x + Math.cos(a) * r, y, z: z + Math.sin(a) * r, s: (kind === 'pine' ? 0.8 + rnd() * 0.5 : 1.2 + rnd() * 0.9) * s, c: 0.7 + rnd() * 0.4 }); }
      if (Math.abs(z) < 26 && Math.abs(x) < 44) circC('tree' + x.toFixed(1) + z.toFixed(1), x, z, 0.32 * s);
    };
    // mature trees behind the houses and along the block (photo: oaks and tall pines over the rooftops)
    [[-3, -10, 1.3, 'pine'], [3.5, -13, 1.1, 'oak'], [-12, -11, 1.4, 'oak'], [22.5, -6, 1.5, 'oak'], [22, -12, 1.2, 'pine'], [-20, -14, 1.3, 'oak'], [8.5, -18, 1.2, 'pine'], [-30, -9, 1.2, 'oak'],
     [30, -6, 1.3, 'oak'], [-6, -20, 1.4, 'oak'], [-40, -14, 1.3, 'pine'], [40, -12, 1.2, 'oak'], [0, -25, 1.5, 'oak'], [18, -22, 1.4, 'oak'], [-25, -24, 1.4, 'pine'], [22.4, 2.6, 0.9, 'oak'],
     [-36, 38, 1.2, 'oak'], [-12, 40, 1.4, 'oak'], [10, 39, 1.3, 'pine'], [28, 41, 1.3, 'oak'], [46, 36, 1.2, 'oak'], [-52, 30, 1.1, 'oak'], [52, 4, 1.2, 'oak'], [-58, -2, 1.3, 'oak']].forEach(t => tree(...t));
    const inst = new THREE.InstancedMesh(puffGeo, leafMat, puffs.length); const mm = new THREE.Matrix4(), col = new THREE.Color();
    puffs.forEach((p, i) => { mm.compose(new THREE.Vector3(p.x, p.y, p.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(), rnd() * 6, rnd())), new THREE.Vector3(p.s, p.s * 0.8, p.s)); inst.setMatrixAt(i, mm); inst.setColorAt(i, col.setRGB(p.c * 0.95, p.c, p.c * 0.85)); });
    inst.castShadow = true; inst.receiveShadow = true; root.add(inst);
    // waving grass tufts in the yards (fewer on phones)
    const bladeMat = M({ map: T.blade, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 1, color: 0x9aae84 }); bladeMat.onBeforeCompile = swayShader(0.04);
    const tuft = new THREE.PlaneGeometry(0.26, 0.13); tuft.translate(0, 0.065, 0); const t2 = tuft.clone().rotateY(Math.PI / 2); const tg = mergeGeos(THREE, [tuft, t2]);
    const N = isMobile ? 1200 : 5000, tufts = new THREE.InstancedMesh(tg, bladeMat, N); let k = 0;
    const onConcrete = (x, z) => (x > C.x0 - 0.3 && x < C.x1 + 0.3 && z > H.z1 && z < EXT.curb) || (z > EXT.sidewalk[0] - 0.1 && z < EXT.sidewalk[1] + 0.1) || (x > H.x0 - 0.1 && x < H.x1 + 0.1 && z > H.z0 - 0.1 && z < FZ(x) + 0.25) || (x > -21.9 && x < -18.3 && z > 0 && z < EXT.curb) || (x > 5.4 && x < 9.2 && z > -2.5 && z < EXT.curb) || z > EXT.curb - 0.05;
    for (let tries = 0; k < N && tries < N * 6; tries++) { const x = -26 + rnd() * 52, z = -8 + rnd() * 20.6; if (onConcrete(x, z)) continue; mm.compose(new THREE.Vector3(x, -0.06, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rnd() * 6.28, 0)), new THREE.Vector3(0.7 + rnd() * 0.6, 0.6 + rnd() * 0.7, 0.7 + rnd() * 0.6)); tufts.setMatrixAt(k++, mm); }
    tufts.count = k; tufts.castShadow = false; tufts.receiveShadow = true; root.add(tufts);
  }
  ctx.anims.push({ update(dt) { wind.value += dt; return true; } });

  // ---------------------------------------------------------------- inside: parts of the front wall that come into the room (layout)
  if (LAY.insideBumps.length) {
    let wallMat = null; ctx.world.traverse(o => { if (!wallMat && o.isMesh && /WallLivingRoom/.test(o.name)) wallMat = [].concat(o.material)[0]; });
    const bm = wallMat ? wallMat.clone() : new THREE.MeshStandardMaterial({ color: 0xd8b48a, roughness: 0.8 });
    if (bm.map) { bm.map = bm.map.clone(); bm.map.wrapS = bm.map.wrapT = THREE.RepeatWrapping; bm.map.repeat.set(1 / 1.2, 1 / 2.6); bm.map.needsUpdate = true; }
    const base = new THREE.MeshStandardMaterial({ color: 0xece6da, roughness: 0.6 });
    const zIn = 3.6, mounted = [];
    ctx.world.traverse(o => { if (/^(Photo_\d+|WallClock|Lamp_sconce\d|RoundGoldMirror)$/.test(o.name)) mounted.push(o); });
    LAY.insideBumps.forEach((b, i) => {
      const w = b.x1 - b.x0, cx = (b.x0 + b.x1) / 2, z = zIn - b.depth / 2;
      const m = new THREE.Mesh(boxM(w, 2.6, b.depth), bm); m.position.set(cx, 1.3, z); m.castShadow = m.receiveShadow = true; ctx.world.add(m);
      for (const [bw, bd, bx, bz] of [[w + 0.02, 0.02, cx, zIn - b.depth - 0.01], [0.02, b.depth, b.x0 - 0.01, z], [0.02, b.depth, b.x1 + 0.01, z]]) { const k = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.1, bd), base); k.position.set(bx, 0.05, bz); ctx.world.add(k); }
      ctx.addCollider('ext_insidebump' + i, [[b.x0, zIn - b.depth], [b.x1, zIn - b.depth], [b.x1, zIn + 0.02], [b.x0, zIn + 0.02]]);
      // whatever hangs on that stretch of wall (the clock, photos) moves out onto the bump
      for (const o of mounted) { const bb = new THREE.Box3().setFromObject(o), mx = (bb.min.x + bb.max.x) / 2; if (mx > b.x0 && mx < b.x1 && bb.max.z > zIn - 0.25 && bb.max.z - bb.min.z < 0.3) { const d = bb.max.z - (zIn - b.depth) + 0.005, wp = o.getWorldPosition(new THREE.Vector3()), tp = wp.clone(); tp.z -= d; if (o.parent) { o.parent.worldToLocal(wp); o.parent.worldToLocal(tp); } o.position.add(tp.sub(wp)); o.updateMatrixWorld(true); } }
    });
  }

  // ---------------------------------------------------------------- walkable area, far plane
  Object.assign(ctx.meta.bounds, EXT.bounds);
  ctx.camera.far = 340; ctx.camera.updateProjectionMatrix();
  ctx.shadowRefresh();

  const inside = (x, z) => x > H.x0 && x < H.x1 && z > H.z0 && z < FZ(x);
  const underCarport = (x, z) => x > C.x0 && x < C.x1 && z > H.z1 && z < C.zFront;
  const ext = { EXT, LAY, FZ, root, mats: extMats, wetMats, lights, chairs, things, inside, underCarport, colliders };
  ctx.exterior = ext;
  // atmosphere (sky, sun, weather, sound, Memory Mode, camera presets, outdoor UI)
  try { const atm = await import('./exterior-atmos.js'); ext.atmos = await atm.default(ctx, ext); } catch (e) { console.error('[rose-street] exterior atmosphere failed', e); }
  layoutBuilt(LAY);   // this layout loads fine: remember it as the last good one
  return ext;
}

// tiny geometry merge (positions, normals, uvs; non-indexed output) so the grass tuft is one draw
function mergeGeos(THREE, geos) {
  const parts = geos.map(g => g.index ? g.toNonIndexed() : g); const n = parts.reduce((a, g) => a + g.attributes.position.count, 0);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let o = 0;
  for (const g of parts) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); uv.set(g.attributes.uv.array, o * 2); o += g.attributes.position.count; }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return out;
}
