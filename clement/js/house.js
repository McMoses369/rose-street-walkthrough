// 1013 Clements St: the house. Two storeys, lap siding, hunter-green trim, steep front gable,
// a wrap-around porch with plain square posts, spindle frieze and small brackets, a balcony with square pickets on the porch roof.
// Read off the Nov 2013 street photos; every dimension is an estimate (see LAYOUT.md).
import { THREE, mtx, lathe, mergedMesh, R, rnd, canvas, tex } from './kit.js';
import { buildItem } from './furniture.js';

export const H = { x0: -6.6, x1: 2.2, zf: -6.2, zb: -19, floor: .62, eave: 6.25, ridge: 12.1 };
// the back of the main block is a lower 1½-storey section with its own gable facing west (photo, 2026)
export const REAR = { z0: -13.6, eave: 3.75, ridge: 6.55 };
export const LIV = { x0: -2.35, oA: -.6, oB: 1.3, cx: -.1 };
export const KIT = { z: -15.9, dA: -1.65, dB: -.75, runX: -3.0, rangeX: -4.55 };
// upstairs (2026 photos): a straight stair up the east side of the den, a bedroom (west front), a teal sitting room (east front), a bath, a hall
// the stair climbs east along the back wall of the dining room (photo): bottom by the west wall, top on a landing; the master bedroom is straight
// ahead, the teal room to the left (back), the lavender bedroom to the right (front)
export const UP = { F2: 3.62, CU: 6.2, x0: -5.7, x1: -2.19, z0: -11.54, z1: -10.6, T: .234, zb: -13.6 };
UP.R = (UP.F2 - .62) / 16;
export function stairY(x, z) { if (x < UP.x0 || x > UP.x1 || z < UP.z0 || z > UP.z1) return null; const i = Math.floor((x - UP.x0) / UP.T) + 1; return i >= 16 ? UP.F2 : .62 + i * UP.R; }
export function upstairsAt(x, z) { return x > H.x0 && x < H.x1 && z > UP.zb - .05 && z < H.zf; }
export const WING = { x0: 2.2, x1: 5.6, zf: -9.45, zb: -19.4, ridge: 9.4 };
export const PORCH = { x0: -6.95, x1: 4.45, zf: -3.6, zh: -6.2, wrapX0: 2.2, wrapZ: -9.45, y: .62, deck: 3.05 };
export const STEPS = { x0: -3.85, x1: -2.15, z0: -3.6, z1: -2.7 };
export const inPorch = (x, z) => (x > PORCH.x0 && x < PORCH.x1 && z > PORCH.zh - .05 && z < PORCH.zf) || (x > PORCH.wrapX0 - .05 && x < PORCH.x1 && z > PORCH.wrapZ && z <= PORCH.zh);
// ground floor inside the main block (inner faces of the walls) and the partition between front room and kitchen
export const IN = { x0: H.x0 + .16, x1: H.x1 - .16, zf: H.zf - .16, zb: H.zb + .16, part: -11.6, ceil: H.floor + 2.85 };
export const inHouse = (x, z) => x > IN.x0 - .02 && x < IN.x1 + .02 && z > IN.zb - .02 && z < IN.zf + .17;
export function houseGround(x, z) {
  if (inHouse(x, z)) return H.floor;
  if (x > STEPS.x0 && x < STEPS.x1 && z > STEPS.z0 - .02 && z < STEPS.z1) return z > -3.0 ? .155 : z > -3.3 ? .31 : .465;
  if (inPorch(x, z)) return PORCH.y; return null;
}
export const FACE = { z: 0, x: Math.PI / 2, '-x': -Math.PI / 2, '-z': Math.PI };

// ------------------------------------------------------------ turned spindle profile (r, y)
const spindleProfile = h => [[.011, 0], [.016, h * .1], [.009, h * .2], [.013, h * .35], [.018, h * .5], [.013, h * .65], [.009, h * .8], [.016, h * .9], [.011, h]];

// ------------------------------------------------------------ windows (double-hung, recessed sashes, rooms behind the glass)
export function dhWindow(k, M, { x, y, z, face = 'z', w = .9, h = 1.7, lites = [2, 1], shutters = false, crown = true, simple = false, interior = -1, trim = M.trim, shutterMat = M.green }) {
  const f = k.frame(x, y, z, FACE[face]), cw = .11, D = .1;
  const ii = interior >= 0 ? interior : Math.floor(rnd() * M.interiors.length);
  f.geo(new THREE.PlaneGeometry(w, h), M.interiors[ii], mtx(0, h / 2, .008), { uv: false });
  // sashes: top sash sits back, bottom sash forward, meeting rail in the middle
  const sash = (v0, v1, s0, bottomRail) => {
    f(-w / 2, v0, s0, -w / 2 + .05, v1, s0 + .03, trim); f(w / 2 - .05, v0, s0, w / 2, v1, s0 + .03, trim);
    f(-w / 2, v1 - .05, s0, w / 2, v1, s0 + .03, trim); f(-w / 2, v0, s0, w / 2, v0 + bottomRail, s0 + .03, trim);
    const [cols, rows] = lites; for (let i = 1; i < cols; i++) { const u = -w / 2 + w * i / cols; f(u - .01, v0, s0 + .005, u + .01, v1, s0 + .025, trim); }
    for (let j = 1; j < rows; j++) { const v = v0 + (v1 - v0) * j / rows; f(-w / 2, v - .01, s0 + .005, w / 2, v + .01, s0 + .025, trim); }
    f.geo(new THREE.PlaneGeometry(w - .08, v1 - v0 - .08), M.glass, mtx(0, (v0 + v1) / 2, s0 + .016));
  };
  sash(h / 2 - .02, h, .016, .04); sash(0, h / 2 + .02, .045, .08);
  // casing (deep enough that the sashes read as recessed), head with a little cornice, sill + apron
  f(-w / 2 - cw, -.02, 0, -w / 2, h + .01, D, trim); f(w / 2, -.02, 0, w / 2 + cw, h + .01, D, trim);
  if (crown) { f(-w / 2 - cw - .02, h, 0, w / 2 + cw + .02, h + .17, D, trim); f(-w / 2 - cw - .06, h + .17, 0, w / 2 + cw + .06, h + .21, D + .035, trim); f(-w / 2 - cw - .09, h + .21, 0, w / 2 + cw + .09, h + .245, D + .055, trim); }
  else f(-w / 2 - cw, h, 0, w / 2 + cw, h + .12, D, trim);
  f(-w / 2 - cw - .07, -.06, 0, w / 2 + cw + .07, 0, D + .05, trim); f(-w / 2 - cw + .02, -.19, 0, w / 2 + cw - .02, -.06, .05, trim);
  if (shutters) for (const side of [-1, 1]) {
    const sw = w / 2 + .05, u0 = side < 0 ? -w / 2 - cw - .025 - sw : w / 2 + cw + .025, u1 = u0 + sw;
    f(u0, -.02, .01, u0 + .05, h + .01, .05, shutterMat); f(u1 - .05, -.02, .01, u1, h + .01, .05, shutterMat);
    f(u0, h - .06, .01, u1, h + .01, .05, shutterMat); f(u0, -.02, .01, u1, .06, .05, shutterMat); f(u0, h * .48, .01, u1, h * .52, .05, shutterMat);
    if (simple || k.low) f(u0 + .05, .06, .015, u1 - .05, h - .06, .035, shutterMat);
    else for (let v = .1; v < h - .08; v += .055) { if (Math.abs(v - h / 2) < .04) continue; f.geo(new THREE.BoxGeometry(sw - .1, .05, .008), shutterMat, mtx((u0 + u1) / 2, v, .03, 0, -.55)); }
    for (const v of [.18, h - .2]) f(side < 0 ? u1 - .01 : u0 - .04, v, .05, side < 0 ? u1 + .04 : u0 + .01, v + .03, .06, M.black);  // hinges
    f(side < 0 ? u0 - .05 : u1, .3, .02, side < 0 ? u0 : u1 + .05, .34, .05, M.black);                                          // shutter dog
  }
}

// ------------------------------------------------------------ gable roof with thickness, rake boards, gutters, ridge cap
export function gableRoof(k, M, { x0, x1, z0, z1, eave, ridge, along = 'z', over = .38, front = true, back = true, gutters = true, frontFill = null, backFill = null, endX = true }) {
  if (along === 'z') {
    const xm = (x0 + x1) / 2, xa = x0 - over, xb = x1 + over, za = z0 + over, zb = z1 - over, slope = (ridge - eave) / ((x1 - x0) / 2), ya = eave - over * slope;
    const uvL = p => [p[2], Math.hypot(p[0] - xa, p[1] - ya)], uvR = p => [-p[2], Math.hypot(p[0] - xb, p[1] - ya)];
    const t = .07, th = t * Math.hypot(1, slope); // slab thickness, vertical
    k.poly([[xa, ya, za], [xm, ridge, za], [xm, ridge, zb], [xa, ya, zb]], M.shingle, uvL);
    k.poly([[xb, ya, zb], [xm, ridge, zb], [xm, ridge, za], [xb, ya, za]], M.shingle, uvR);
    k.poly([[xa, ya - th, zb], [xm, ridge - th, zb], [xm, ridge - th, za], [xa, ya - th, za]], M.ceiling, uvL);
    k.poly([[xb, ya - th, za], [xm, ridge - th, za], [xm, ridge - th, zb], [xb, ya - th, zb]], M.ceiling, uvR);
    for (const z of [za, zb]) { k.poly([[xa, ya, z], [xa, ya - th, z], [xm, ridge - th, z], [xm, ridge, z]], M.black); k.poly([[xm, ridge, z], [xm, ridge - th, z], [xb, ya - th, z], [xb, ya, z]], M.black); }
    // ridge cap shingles
    for (let z = zb; z < za - .01; z += .3) { const z2 = Math.min(za, z + .32); for (const s of [-1, 1]) k.beam(new THREE.Vector3(xm, ridge + .02, (z + z2) / 2), new THREE.Vector3(xm + s * .17, ridge + .02 - .17 * slope, (z + z2) / 2), z2 - z, .025, M.shingle); }
    // fascia (green) along the eaves, rake boards up the gables, white bed moulding under them
    for (const [x, s] of [[xa, -1], [xb, 1]]) { k.bx(Math.min(x, x + s * .04), ya - .24, zb, Math.max(x, x + s * .04), ya + .02, za, M.green); k.bx(Math.min(x, x + s * .05), ya + .005, zb, Math.max(x, x + s * .05), ya + .025, za, M.black); }
    for (const [z, dz, on] of [[za, 1, front], [zb, -1, back]]) {
      if (!on) continue;
      for (const [p, q] of [[[xa, ya], [xm, ridge]], [[xm, ridge], [xb, ya]]]) {
        k.beam(new THREE.Vector3(p[0], p[1] - .1, z + dz * .03), new THREE.Vector3(q[0], q[1] - .1, z + dz * .03), .06, .26, M.green);
        const st = p[0] === xa ? [xa + .35, ya - .3 + .35 * slope] : [xm, ridge - .34], en = q[0] === xb ? [xb - .35, ya - .3 + .35 * slope] : [xm, ridge - .34];
        k.beam(new THREE.Vector3(st[0], st[1], z - dz * .02), new THREE.Vector3(en[0], en[1], z - dz * .02), .04, .1, M.trim);
      }
    }
    // gable walls (siding, or something special on the front)
    k.poly([[x0, eave, z0], [x1, eave, z0], [xm, ridge - .05, z0]], frontFill || M.siding, p => [p[0], p[1]]);
    k.poly([[x1, eave, z1], [x0, eave, z1], [xm, ridge - .05, z1]], backFill || M.siding, p => [-p[0], p[1]]);
    if (gutters) for (const [x, s] of [[xa, -1], [xb, 1]]) gutter(k, M, new THREE.Vector3(x + s * .06, ya - .2, za), new THREE.Vector3(x + s * .06, ya - .2, zb), s, 'z');
    return { xa, xb, za, zb, ya };
  } else { // ridge along x, gable end at x1
    const zm = (z0 + z1) / 2, za = z0 + over, zb = z1 - over, xa = x0, xb = x1 + over, slope = (ridge - eave) / ((z0 - z1) / 2), ya = eave - over * slope, th = .07 * Math.hypot(1, slope);
    const uvF = p => [p[0], Math.hypot(p[2] - za, p[1] - ya)], uvB = p => [-p[0], Math.hypot(p[2] - zb, p[1] - ya)];
    k.poly([[xb, ya, za], [xb, ridge, zm], [xa, ridge, zm], [xa, ya, za]], M.shingle, uvF);
    k.poly([[xa, ya, zb], [xa, ridge, zm], [xb, ridge, zm], [xb, ya, zb]], M.shingle, uvB);
    k.poly([[xa, ya - th, za], [xa, ridge - th, zm], [xb, ridge - th, zm], [xb, ya - th, za]], M.ceiling, uvF);
    k.poly([[xb, ya - th, zb], [xb, ridge - th, zm], [xa, ridge - th, zm], [xa, ya - th, zb]], M.ceiling, uvB);
    k.poly([[xb, ya, za], [xb, ya - th, za], [xb, ridge - th, zm], [xb, ridge, zm]], M.black); k.poly([[xb, ridge, zm], [xb, ridge - th, zm], [xb, ya - th, zb], [xb, ya, zb]], M.black);
    for (let x = xa; x < xb - .01; x += .3) { const x2 = Math.min(xb, x + .32); for (const s of [-1, 1]) k.beam(new THREE.Vector3((x + x2) / 2, ridge + .02, zm), new THREE.Vector3((x + x2) / 2, ridge + .02 - .17 * slope, zm + s * .17), x2 - x, .025, M.shingle); }
    for (const [z, s] of [[za, 1], [zb, -1]]) k.bx(xa, ya - .24, Math.min(z, z + s * .04), xb, ya + .02, Math.max(z, z + s * .04), M.green);
    if (endX) { k.poly([[x1, eave, z0], [x1, eave, z1], [x1, ridge - .05, zm]], M.siding, p => [-p[2], p[1]]);
      for (const [p, q] of [[[za, ya], [zm, ridge]], [[zm, ridge], [zb, ya]]]) k.beam(new THREE.Vector3(xb + .03, p[1] - .1, p[0]), new THREE.Vector3(xb + .03, q[1] - .1, q[0]), .06, .26, M.green); }
    if (gutters) for (const [z, s] of [[za, 1], [zb, -1]]) gutter(k, M, new THREE.Vector3(xa, ya - .2, z + s * .06), new THREE.Vector3(xb, ya - .2, z + s * .06), s, 'x');
    return { xa, xb, za, zb, ya };
  }
}
// K-style gutter along an eave; s = which side is "outward"
function gutter(k, M, a, b, s, axis) {
  const o = axis === 'z' ? new THREE.Vector3(s, 0, 0) : new THREE.Vector3(0, 0, s);
  k.beam(a.clone().addScaledVector(o, .06), b.clone().addScaledVector(o, .06), .12, .015, M.trim);                     // bottom
  k.beam(a.clone().addScaledVector(o, .12).add(new THREE.Vector3(0, .06, 0)), b.clone().addScaledVector(o, .12).add(new THREE.Vector3(0, .06, 0)), .018, .13, M.trim); // front face
  k.beam(a.clone().addScaledVector(o, .1).add(new THREE.Vector3(0, .13, 0)), b.clone().addScaledVector(o, .1).add(new THREE.Vector3(0, .13, 0)), .04, .018, M.trim);   // top bead
}
function downspout(k, M, x, z, yTop, out, toWall) {
  // yTop: gutter bottom. out: [dx,dz] kick-out direction at the bottom; toWall: [dx,dz] offset back to the wall at the top
  const [wx, wz] = toWall; k.beam(new THREE.Vector3(x, yTop, z), new THREE.Vector3(x + wx, yTop - .35, z + wz), .07, .055, M.trim);
  k.bx(x + wx - .035, .32, z + wz - .028, x + wx + .035, yTop - .33, z + wz + .028, M.trim);
  for (let y = 1.2; y < yTop - .5; y += 1.6) k.bx(x + wx - .045, y, z + wz - .04, x + wx + .045, y + .03, z + wz + .04, M.trim);  // straps
  k.beam(new THREE.Vector3(x + wx, .34, z + wz), new THREE.Vector3(x + wx + out[0] * .3, .1, z + wz + out[1] * .3), .07, .055, M.trim);
  k.bx(x + wx + out[0] * .45 - .15, 0, z + wz + out[1] * .45 - .15, x + wx + out[0] * .45 + .15, .04, z + wz + out[1] * .45 + .15, M.concrete);
}
// lattice skirt panel between two points (with a dark crawlspace behind it)
function skirt(k, M, xa, za, xb, zb, h, inward) {
  const dx = xb - xa, dz = zb - za, len = Math.hypot(dx, dz), ry = -Math.atan2(dz, dx), cx = (xa + xb) / 2, cz = (za + zb) / 2;
  k.add(new THREE.PlaneGeometry(len, h - .14), M.lattice, { matrix: mtx(cx, (h - .14) / 2 + .02, cz, ry) });
  k.add(new THREE.PlaneGeometry(len, h), M.crawl, { matrix: mtx(cx + inward[0] * .25, h / 2, cz + inward[1] * .25, ry) });
  k.add(new THREE.BoxGeometry(len, .12, .03), M.green, { matrix: mtx(cx, h - .06, cz, ry) });
}

// ============================================================ the house
export function buildHouse(ctx) {
  const { k, M } = ctx, low = k.low, PF = H.floor;
  // ---- walls (siding) + foundation skirt with brick piers
  // the main block is hollow now (12 cm siding walls + 4 cm interior finish); the wing stays solid
  const DXo = -3.0, DWo = .94, DHo = 2.12;
  k.bx(H.x0, PF, H.zf - .12, DXo - DWo / 2, H.eave, H.zf, M.siding); k.bx(DXo + DWo / 2, PF, H.zf - .12, H.x1, H.eave, H.zf, M.siding); k.bx(DXo - DWo / 2, PF + DHo, H.zf - .12, DXo + DWo / 2, H.eave, H.zf, M.siding);
  k.bx(H.x0, PF, H.zb, H.x1, REAR.eave, H.zb + .12, M.siding); k.bx(H.x0, PF, REAR.z0, H.x0 + .12, H.eave, H.zf, M.siding); k.bx(H.x0, PF, H.zb, H.x0 + .12, REAR.eave, REAR.z0, M.siding);
  k.bx(H.x0, REAR.eave - .2, REAR.z0 - .12, H.x1, H.eave, REAR.z0, M.siding);   // the two-storey block's back wall, above the rear roof k.bx(H.x1 - .12, PF, H.zb, H.x1, H.eave, H.zf, M.siding);
  k.bx(WING.x0 - .01, PF, WING.zb, WING.x1, H.eave, WING.zf, M.siding);
  k.segC(H.x0, H.zf - .08, DXo - DWo / 2, H.zf - .08); k.segC(DXo + DWo / 2, H.zf - .08, H.x1, H.zf - .08); k.segC(H.x0, H.zb + .08, H.x1, H.zb + .08);
  k.segC(H.x0 + .08, H.zb, H.x0 + .08, H.zf); k.segC(H.x1 - .08, H.zb, H.x1 - .08, H.zf); k.rectC(WING.x0, WING.zb, WING.x1, WING.zf);
  const doorC = k.rectC(DXo - DWo / 2, H.zf - .16, DXo + DWo / 2, H.zf + .02);
  { const n0 = k.colliders.length; buildInterior(ctx); k.colliders.slice(n0).forEach(c => c.level = 0); }
  { const n0 = k.colliders.length; buildUpstairs(ctx); k.colliders.slice(n0).forEach(c => { if (c.level === undefined) c.level = 1; else if (c.level === 'both') delete c.level; }); }
  k.bx(H.x0 + .3, 0, H.zb + .3, H.x1 - .3, PF, H.zf - .3, M.crawl); k.bx(H.x1 - .31, 0, WING.zb + .3, WING.x1 - .3, PF, WING.zf - .3, M.crawl);
  const pier = (x, z) => k.bx(x - .2, 0, z - .2, x + .2, PF, z + .2, M.brick);
  for (const z of [H.zf, -10.5, -14.8, H.zb]) pier(H.x0 + .1, z === H.zf ? z - .1 : z);
  for (const x of [H.x0 + .1, -3.5, -.6]) pier(x, H.zb + .1);
  for (const z of [WING.zf - .1, -14.4, WING.zb + .1]) pier(WING.x1 - .1, z);
  pier(WING.x1 - .1, WING.zb + .1); pier(3.9, WING.zb + .1);
  skirt(k, M, H.x0 - .01, H.zf - .3, H.x0 - .01, H.zb + .3, PF, [1, 0]);
  skirt(k, M, H.x0 + .3, H.zb - .01, WING.x1 - .3, WING.zb - .01, PF, [0, 1]);
  skirt(k, M, WING.x1 + .01, WING.zf - .3, WING.x1 + .01, WING.zb + .3, PF, [-1, 0]);
  skirt(k, M, PORCH.x1, WING.zf + .01, WING.x1 - .02, WING.zf + .01, PF, [0, -1]);   // the wing front, east of the wrap porch
  // ---- trim: water table, corner boards, frieze under the eaves
  const wt = (x0, z0, x1, z1) => k.bx(x0, PF, z0, x1, PF + .2, z1, M.trim);
  wt(H.x0 - .03, H.zb, H.x0 + .01, H.zf); wt(H.x0, H.zb - .03, WING.x1, H.zb + .01); wt(WING.x1 - .01, WING.zb, WING.x1 + .03, WING.zf);
  wt(WING.x0, WING.zb - .03, WING.x1, WING.zb + .01); wt(H.x0, H.zf - .01, H.x1, H.zf + .03); wt(WING.x0, WING.zf - .01, WING.x1, WING.zf + .03); wt(H.x1 - .01, WING.zf, H.x1 + .03, H.zf);
  for (const [x, z, sx, sz] of [[H.x0, H.zf, -1, 1], [H.x1, H.zf, 1, 1], [H.x0, H.zb, -1, -1], [WING.x1, WING.zf, 1, 1], [WING.x1, WING.zb, 1, -1], [H.x1, WING.zf, 1, 1]]) {
    const top = x === H.x0 && z === H.zb ? REAR.eave : H.eave;
    k.bx(Math.min(x, x + sx * .03), PF, Math.min(z, z - sz * .14), Math.max(x, x + sx * .03), top, Math.max(z, z - sz * .14), M.trim);
    k.bx(Math.min(x, x - sx * .14), PF, Math.min(z, z + sz * .03), Math.max(x, x - sx * .14), top, Math.max(z, z + sz * .03), M.trim);
  }
  k.bx(H.x0 - .03, H.eave - .3, REAR.z0, H.x0, H.eave, H.zf, M.trim); k.bx(WING.x1, H.eave - .3, WING.zb, WING.x1 + .03, H.eave, WING.zf, M.trim);
  k.bx(WING.x0, H.eave - .3, WING.zf, WING.x1, H.eave, WING.zf + .03, M.trim); k.bx(WING.x0, H.eave - .3, WING.zb - .03, WING.x1, H.eave, WING.zb, M.trim);
  k.bx(H.x1, H.eave - .3, WING.zf, H.x1 + .03, H.eave, H.zf, M.trim);
  // ---- roofs
  const main = gableRoof(k, M, { x0: H.x0, x1: H.x1, z0: H.zf, z1: REAR.z0, eave: H.eave, ridge: H.ridge, frontFill: M.gableBoard });
  // rear section: ridge running east-west, gable facing west, butting into the wing on the east
  { const z0 = REAR.z0, z1 = H.zb, zm = (z0 + z1) / 2, ov = .32, xa = H.x0 - ov, xb = H.x1, za = z0 + ov, zb = z1 - ov, sl = (REAR.ridge - REAR.eave) / ((z0 - z1) / 2), ya = REAR.eave - ov * sl, th = .07 * Math.hypot(1, sl);
    const uvF = p => [p[0], Math.hypot(p[2] - za, p[1] - ya)], uvB = p => [-p[0], Math.hypot(p[2] - zb, p[1] - ya)];
    k.poly([[xa, ya, za], [xb, ya, za], [xb, REAR.ridge, zm], [xa, REAR.ridge, zm]], M.shingle, uvF); k.poly([[xb, ya, zb], [xa, ya, zb], [xa, REAR.ridge, zm], [xb, REAR.ridge, zm]], M.shingle, uvB);
    k.poly([[xa, REAR.ridge - th, zm], [xb, REAR.ridge - th, zm], [xb, ya - th, za], [xa, ya - th, za]], M.ceiling, uvF); k.poly([[xb, REAR.ridge - th, zm], [xa, REAR.ridge - th, zm], [xa, ya - th, zb], [xb, ya - th, zb]], M.ceiling, uvB);
    k.poly([[xa, ya, za], [xa, REAR.ridge, zm], [xa, REAR.ridge - th, zm], [xa, ya - th, za]], M.black); k.poly([[xa, REAR.ridge, zm], [xa, ya, zb], [xa, ya - th, zb], [xa, REAR.ridge - th, zm]], M.black);
    k.poly([[H.x0, REAR.eave, z1], [H.x0, REAR.eave, z0], [H.x0, REAR.ridge - .05, zm]], M.siding, p => [p[2], p[1]]);          // the west gable wall
    for (const [p, q] of [[[za, ya], [zm, REAR.ridge]], [[zm, REAR.ridge], [zb, ya]]]) { k.beam(new THREE.Vector3(xa - .03, p[1] - .1, p[0]), new THREE.Vector3(xa - .03, q[1] - .1, q[0]), .06, .24, M.green); }
    for (const [z, s] of [[za, 1], [zb, -1]]) { k.bx(xa, ya - .22, Math.min(z, z + s * .04), xb, ya + .02, Math.max(z, z + s * .04), M.green); gutter(k, M, new THREE.Vector3(xa, ya - .2, z + s * .06), new THREE.Vector3(xb, ya - .2, z + s * .06), s, 'x'); }
    for (let x = xa; x < xb - .01; x += .3) { const x2 = Math.min(xb, x + .32); for (const sd of [-1, 1]) k.beam(new THREE.Vector3((x + x2) / 2, REAR.ridge + .02, zm), new THREE.Vector3((x + x2) / 2, REAR.ridge + .02 - .17 * sl, zm + sd * .17), x2 - x, .025, M.shingle); }
    k.bx(H.x0 - .03, REAR.eave - .3, z1, H.x0, REAR.eave, z0, M.trim); k.bx(H.x0, REAR.eave - .3, z1 - .03, H.x1, REAR.eave, z1, M.trim); }
  gableRoof(k, M, { x0: WING.x0, x1: WING.x1, z0: WING.zf, z1: WING.zb, eave: H.eave, ridge: WING.ridge, along: 'x', over: .32 });
  downspout(k, M, main.xa - .14, main.za - .05, main.ya - .2, [0, 1], [.1, 0]);
  downspout(k, M, WING.x1 + .3, WING.zf + .45, H.eave - .33 * 0 - .55, [1, 0], [-.22, -.2]);
  downspout(k, M, WING.x1 + .3, WING.zb - .45, H.eave - .55, [1, 0], [-.22, .2]);
  // a plumbing vent and two roof vents (west slope)
  { const sl = (H.ridge - H.eave) / ((H.x1 - H.x0) / 2), yAt = x => H.eave + (x - H.x0) * sl;
    k.cyl(-4.6, yAt(-4.6) - .1, -13, .045, .045, .55, M.black, 10); k.cyl(-4.6, yAt(-4.6) - .02, -13, .09, .09, .04, M.black, 10);
    for (const z of [-10]) { const x = -3.3, f = k.frame(x, yAt(x) + .05, z, 0); k.add(new THREE.BoxGeometry(.4, .14, .4), M.black, { matrix: mtx(x, yAt(x) + .07, z, 0, 0, -Math.atan(sl)) }); } }
  // ---- front gable (photo): dark green boards, a thin white inset outline, a white band along its base
  { const zf = H.zf + .03, xm = (H.x0 + H.x1) / 2, GB = H.eave + .62, y0 = GB + .36, ins = .5, top = H.ridge - .7;
    // the window wall rises above the side eaves, so the bottom of the gable face is sided up to the white band
    { const half = y => (H.x1 - H.x0) / 2 * (H.ridge - y) / (H.ridge - H.eave) - .02;
      k.poly([[xm - half(H.eave), H.eave, zf - .01], [xm + half(H.eave), H.eave, zf - .01], [xm + half(GB), GB, zf - .01], [xm - half(GB), GB, zf - .01]], M.siding, p => [p[0], p[1]]); }
    const pts = [[H.x0 + ins, y0], [H.x1 - ins, y0], [xm, top]];
    for (let i = 0; i < 3; i++) { const p = pts[i], q = pts[(i + 1) % 3]; k.beam(new THREE.Vector3(p[0], p[1], zf), new THREE.Vector3(q[0], q[1], zf), .04, .07, M.trim); }
    k.bx(xm - .16, H.ridge - .55, zf - .02, xm + .16, H.ridge - .25, zf + .05, M.trim);
    { const half = y => (H.x1 - H.x0) / 2 * (H.ridge - y) / (H.ridge - H.eave); k.bx(xm - half(GB + .2), GB, zf - .03, xm + half(GB + .2), GB + .2, zf + .05, M.trim); k.bx(xm - half(GB + .26) - .02, GB + .2, zf - .03, xm + half(GB + .26) + .02, GB + .26, zf + .09, M.trim); } }

  // ---- windows
  const W = (o) => dhWindow(k, M, o);
  W({ x: -5.35, z: H.zf, y: PF + .72, w: .92, h: 1.85, shutters: true, interior: 0 });
  W({ x: -.55, z: H.zf, y: PF + .72, w: .92, h: 1.85, shutters: true, interior: 3 });
  W({ x: H.x1, z: -7.95, y: PF + .72, w: .82, h: 1.75, face: 'x', interior: 1 });
  W({ x: 3.9, z: WING.zf, y: PF + .72, w: .82, h: 1.75, interior: 2 });
  W({ x: 3.9, z: WING.zf, y: 3.95, w: .8, h: 1.55 });
  W({ x: H.x1, z: -7.95, y: 3.95, w: .8, h: 1.55, face: 'x' });
  for (const z of [-12, -16.6]) { W({ x: WING.x1, z, y: PF + .72, w: .82, h: 1.75, face: 'x' }); W({ x: WING.x1, z, y: 3.95, w: .8, h: 1.55, face: 'x' }); }
  // the wing's east wall (photo, 2026): a band of dark green shingles under the windows between white boards, white board skirting below it
  { const sh = M.green, x = WING.x1;
    k.bx(x + .01, PF + .1, WING.zb + .05, x + .03, PF + .64, WING.zf - .05, sh); for (let y = PF + .16; y < PF + .62; y += .11) k.bx(x + .03, y, WING.zb + .05, x + .036, y + .012, WING.zf - .05, M.greenDark); for (let z = WING.zb + .45; z < WING.zf - .2; z += 1.05) k.bx(x + .03, PF + .1, z - .03, x + .045, PF + .64, z + .03, M.trim); k.bx(x + .01, PF + .64, WING.zb + .05, x + .05, PF + .7, WING.zf - .05, M.trim); k.bx(x + .01, PF + .02, WING.zb + .05, x + .05, PF + .1, WING.zf - .05, M.trim);
    k.bx(x + .012, .06, WING.zb + .05, x + .022, PF + .02, WING.zf - .05, M.trim); for (let z = WING.zb + .2; z < WING.zf - .1; z += .14) k.bx(x + .022, .06, z - .006, x + .028, PF + .02, z + .006, M.siding); }
  // octagon window high on the wing's front wall (photo)
  { const ox = 5.0, oy = 4.95, oz = WING.zf + .02; k.add(new THREE.CircleGeometry(.3, 8), M.glass, { matrix: mtx(ox, oy, oz + .005, 0, 0, Math.PI / 8) }); k.add(new THREE.TorusGeometry(.32, .045, 4, 8), M.green, { matrix: mtx(ox, oy, oz + .02, 0, 0, Math.PI / 8) });
    k.add(new THREE.TorusGeometry(.4, .04, 4, 8), M.trim, { matrix: mtx(ox, oy, oz + .015, 0, 0, Math.PI / 8) }); }
  // window air conditioner in the upstairs window behind the balcony (photo)
  { const ax = 3.9, ay = 3.95 + .05, az = WING.zf; k.bx(ax - .3, ay, az - .05, ax + .3, ay + .4, az + .42, M.trim); for (let y = ay + .06; y < ay + .36; y += .04) k.bx(ax - .26, y, az + .42, ax + .26, y + .015, az + .425, M.galv); k.bx(ax - .4, ay + .4, az - .02, ax + .4, ay + .44, az + .02, M.trim); }
  // west side (photo, 2026): no shutters; tall narrow pair upstairs at the front, a round vent, a window with an AC unit;
  // the rear section has a window with an AC unit, a back door with a floodlight, and a small window up in its gable with another AC
  for (const z of [-8.6, -12.8]) W({ x: H.x0, z, y: PF + .72, w: .82, h: 1.75, face: '-x' }); W({ x: H.x0, z: -17, y: PF + 1.08, w: .82, h: 1.35, face: '-x' });
  for (const z of [-7.25, -8.55]) W({ x: H.x0, z, y: 3.75, w: .6, h: 1.85, face: '-x' });
  W({ x: H.x0, z: -12.3, y: 3.95, w: .8, h: 1.55, face: '-x' }); W({ x: H.x0, z: -17.1, y: 4.25, w: .62, h: .95, face: '-x', crown: false });
  { const f = k.frame(H.x0, 4.75, -10.3, FACE['-x']); f.geo(new THREE.CircleGeometry(.2, 20), M.black, mtx(0, 0, .015)); f.geo(new THREE.TorusGeometry(.22, .04, 6, 20), M.trim, mtx(0, 0, .03)); for (let i = -2; i <= 2; i++) f(-.17, i * .07 - .012, .02, .17, i * .07 + .012, .035, M.trim); }
  const ac = (z, y, w = .62) => { const f = k.frame(H.x0, y, z, FACE['-x']); f(-w / 2, 0, -.05, w / 2, .4, .45, M.trim); for (let yy = .06; yy < .36; yy += .04) f(-w / 2 + .04, yy, .45, w / 2 - .04, yy + .015, .455, M.galv); f(-w / 2 - .06, .4, -.02, w / 2 + .06, .44, .03, M.trim); };
  ac(-12.3, 3.98); ac(-12.8, PF + .74, .66); ac(-17.1, 4.27, .5);
  { const f = k.frame(H.x0, PF, -15.2, FACE['-x']); f(-.42, 0, .005, .42, 2.05, .05, M.greenDark); f(-.3, 1.15, .05, .3, 1.85, .055, M.glass); f(-.55, 0, 0, -.42, 2.2, .1, M.trim); f(.42, 0, 0, .55, 2.2, .1, M.trim); f(-.57, 2.05, 0, .57, 2.25, .1, M.trim);
    f.geo(new THREE.SphereGeometry(.03, 10, 8), M.brass, mtx(.33, .98, .08));
    f(-.6, -PF, .1, .6, -.05, 1.1, M.concrete); f(-.6, -PF, 1.1, .6, -.36, 1.42, M.concrete); k.rectC(H.x0 - 1.42, -15.8, H.x0, -14.6);
    for (const dz of [-.12, .12]) f.geo(new THREE.CylinderGeometry(.06, .05, .12, 12), M.trim, mtx(-.9 + dz, 2.55, .12, 0, Math.PI / 2.4)); f(-1.0, 2.5, 0, -.8, 2.62, .06, M.trim); }
  { const f = k.frame(IN.x0, PF, -15.2, FACE.x); f(-.42, 0, 0, .42, 2.05, .04, M.doorWood); f(-.52, 0, -.01, -.42, 2.15, .06, M.trim); f(.42, 0, -.01, .52, 2.15, .06, M.trim); f(-.52, 2.05, -.01, .52, 2.15, .06, M.trim); }   // inside face of the back door
  for (const x of [-5, -1.5, 3.9]) W({ x, z: x > 2.2 ? WING.zb : H.zb, y: PF + .72, w: .82, h: 1.75, face: '-z' });
  W({ x: 3.9, z: WING.zb, y: 3.95, w: .8, h: 1.55, face: '-z' });   // the rear section is 1½ storeys: no upstairs windows on its back wall
  // the wing's west gable end shows above the lower rear roof now
  { const x = WING.x0 - .02, zm = (WING.zf + WING.zb) / 2, pts = [[x, H.eave, WING.zb], [x, H.eave, WING.zf], [x, WING.ridge - .05, zm]];
    k.poly(pts, M.siding, p => [p[2], p[1]]); k.poly([pts[1], pts[0], pts[2]], M.siding, p => [p[2], p[1]]);
    k.bx(x - .03, H.eave - .3, REAR.z0, x, H.eave, WING.zb, M.trim); }
  // upstairs front (photo): three big single-light windows side by side, a dark glass door just right of them
  { const uw = 1.16, n = 3, hh = 3.05, tw = n * uw, cx = -2.75, f = k.frame(cx, 3.6, H.zf, 0);
    for (let i = 0; i < n; i++) { const u = -tw / 2 + uw * (i + .5);
      f.geo(new THREE.PlaneGeometry(uw - .1, hh - .1), M.interiors[[0, 3, 1][i]], mtx(u, hh / 2, .006), { uv: false });
      f.geo(new THREE.PlaneGeometry(uw - .1, hh - .1), M.glass, mtx(u, hh / 2, .03));
      f(u - uw / 2 + .05, .02, -.07, u + uw / 2 - .05, .07, .04, M.trim); f(u - uw / 2 + .05, hh - .07, -.07, u + uw / 2 - .05, hh - .02, .04, M.trim); }
    for (let i = 0; i <= n; i++) { const u = -tw / 2 + uw * i; f(u - .07, -.02, -.07, u + .07, hh, .1, M.trim); }
    f(-tw / 2 - .1, hh, 0, tw / 2 + .1, hh + .16, .1, M.trim);
    f(-tw / 2 - .12, -.08, 0, tw / 2 + .12, -.01, .15, M.trim); }
  { const x = -.62, f = k.frame(x, PORCH.deck + .42, H.zf, 0), w = .9, h = 2.75;
    f.geo(new THREE.PlaneGeometry(w - .16, h - .3), M.interiors[2], mtx(0, h / 2 + .08, .006), { uv: false });
    f.geo(new THREE.PlaneGeometry(w - .16, h - .3), M.glass, mtx(0, h / 2 + .08, .035));
    f(-w / 2, 0, -.06, -w / 2 + .08, h, .04, M.greenDark); f(w / 2 - .08, 0, -.06, w / 2, h, .04, M.greenDark); f(-w / 2, 0, -.06, w / 2, .23, .04, M.greenDark); f(-w / 2, h - .07, -.06, w / 2, h, .04, M.greenDark);
    f(-w / 2 - .11, 0, 0, -w / 2, h + .02, .1, M.trim); f(w / 2, 0, 0, w / 2 + .11, h + .02, .1, M.trim); f(-w / 2 - .13, h, 0, w / 2 + .13, h + .16, .1, M.trim);
    k.add(new THREE.SphereGeometry(.028, 10, 8), M.brass, { matrix: mtx(x + w / 2 - .12, PORCH.deck + 1.4, H.zf + .06) }); }

  // ---- porch: floor, skirt, steps, beds
  const P = PORCH, Y = P.y;
  const floorTop = (x0, z0, x1, z1) => { k.bx(x0, Y - .045, z0, x1, Y, z1, M.floor); k.bx(x0 + .05, Y - .3, z0 + .05, x1 - .05, Y - .045, z1 - .05, M.crawl); };
  floorTop(P.x0, P.zh, P.x1, P.zf); floorTop(P.wrapX0, P.wrapZ, P.x1, P.zh);
  k.bx(P.x0 - .02, Y - .2, P.zf - .03, P.x1 + .02, Y - .04, P.zf + .02, M.green); k.bx(P.x1 - .03, Y - .2, P.wrapZ, P.x1 + .02, Y - .04, P.zf, M.green); k.bx(P.x0 - .02, Y - .2, P.zh, P.x0 + .03, Y - .04, P.zf, M.green);
  skirt(k, M, P.x0 + .06, P.zf + .005, STEPS.x0, P.zf + .005, Y - .2, [0, -1]); skirt(k, M, STEPS.x1, P.zf + .005, P.x1 - .06, P.zf + .005, Y - .2, [0, -1]);
  skirt(k, M, P.x0 - .005, P.zf - .06, P.x0 - .005, P.zh, Y - .2, [1, 0]); skirt(k, M, P.x1 + .005, P.zf - .06, P.x1 + .005, P.wrapZ + .05, Y - .2, [-1, 0]);
  k.segC(P.x0, P.zf, STEPS.x0 - .03, P.zf, .06); k.segC(STEPS.x1 + .03, P.zf, P.x1, P.zf, .06); k.segC(P.x0, P.zf, P.x0, P.zh, .06); k.segC(P.x1, P.zf, P.x1, P.wrapZ, .06);
  k.segC(STEPS.x0 - .03, P.zf, STEPS.x0 - .03, STEPS.z1 + .02, .05); k.segC(STEPS.x1 + .03, P.zf, STEPS.x1 + .03, STEPS.z1 + .02, .05);
  for (let i = 0; i < 3; i++) { const z1 = STEPS.z1 - i * .3, y = .155 * (i + 1);
    k.bx(STEPS.x0 + .04, y - .155, z1 - .3, STEPS.x1 - .04, y - .035, z1 - .02, M.trim);                      // riser
    k.bx(STEPS.x0, y - .035, z1 - .3, STEPS.x1, y, z1 + .025, M.floor); }                                      // tread with nosing
  for (const x of [STEPS.x0 - .02, STEPS.x1 + .02]) k.poly([[x, 0, STEPS.z1 + .02], [x, 0, P.zf], [x, Y - .02, P.zf], [x, .2, STEPS.z1 + .02]], M.trim, p => [p[2], p[1]]);
  for (const x of [STEPS.x0 - .045, STEPS.x1 - .005]) k.bx(x, 0, STEPS.z1 - .02, x + .05, .26, STEPS.z1 + .03, M.trim);
  for (const [a, b] of [[P.x0, STEPS.x0 - .1], [STEPS.x1 + .1, P.x1]]) { k.bx(a, 0, P.zf + .02, b, .1, P.zf + .66, M.mulch); k.bx(a, 0, P.zf + .66, b, .14, P.zf + .76, M.brick); k.bx(a - .1, 0, P.zf, a, .14, P.zf + .76, M.brick); }
  for (const [x, z] of [[-6.4, -3.25], [-5.6, -3.2], [-4.6, -3.25], [-1.6, -3.2], [-.6, -3.25], [.5, -3.2], [1.6, -3.25], [2.8, -3.2], [3.9, -3.25]]) ctx.plantRequests.push({ kind: 'shrub', x, y: .12, z, r: R(.35, .48) });
  // ---- turned posts, frieze with spindles, cut-out brackets
  const POSTS = [[-6.82, -3.74], [-4.05, -3.74], [-2.0, -3.74], [.95, -3.74], [4.32, -3.74], [4.32, -6.3], [4.32, -7.9], [4.32, -9.32]];
  const D = P.deck;
  for (const [x, z] of POSTS) {
    k.bx(x - .06, Y, z - .06, x + .06, D, z + .06, M.trim);                                                     // plain square post
    k.bx(x - .085, Y, z - .085, x + .085, Y + .22, z + .085, M.trim); k.bx(x - .095, Y + .22, z - .095, x + .095, Y + .25, z + .095, M.trim);
    k.bx(x - .08, D - .34, z - .08, x + .08, D - .31, z + .08, M.trim);
    k.circC(x, z, .1);
  }
  k.bx(P.x0, D, P.zh, P.x1, D + .03, P.zf, M.ceiling); k.bx(P.wrapX0, D, P.wrapZ, P.x1, D + .03, P.zh, M.ceiling);
  k.bx(P.x0 - .04, D - .02, P.zf - .045, P.x1 + .04, D + .38, P.zf + .045, M.green); k.bx(P.x1 - .045, D - .02, P.wrapZ, P.x1 + .045, D + .38, P.zf, M.green); k.bx(P.x0 - .045, D - .02, P.zh, P.x0 + .045, D + .38, P.zf, M.green);
  k.bx(P.x0 - .06, D + .38, P.zf - .07, P.x1 + .06, D + .42, P.zf + .07, M.trim); k.bx(P.x1 - .07, D + .38, P.wrapZ, P.x1 + .07, D + .42, P.zf, M.trim);
  k.bx(P.x0 - .02, D - .08, P.zh, P.x1, D, P.zh + .06, M.trim);  // ledger at the wall
  const spGeo = lathe(spindleProfile(.2), low ? 6 : 8);
  const shape = new THREE.Shape(); { const Lb = .42; shape.moveTo(0, 0); shape.lineTo(Lb, 0); shape.lineTo(Lb, -.035); shape.absarc(0, 0, Lb - .035, -.06, -Math.PI / 2 + .06, true); shape.lineTo(.035, -Lb); shape.lineTo(0, -Lb); shape.lineTo(0, 0);
    for (const [cx, cy, r] of [[.2, -.09, .045], [.09, -.2, .045], [.27, -.22, .03], [.06, -.06, .025]]) { const hole = new THREE.Path(); hole.absarc(cx, cy, r, 0, Math.PI * 2, true); shape.holes.push(hole); }
    const ring = new THREE.Path(); ring.absarc(0, 0, .33, -.12, -Math.PI / 2 + .12, true); ring.absarc(0, 0, .29, -Math.PI / 2 + .14, -.14, false); shape.holes.push(ring); }
  const brGeo = new THREE.ExtrudeGeometry(shape, { depth: .03, bevelEnabled: false, curveSegments: low ? 6 : 12 }); brGeo.translate(0, 0, -.015);
  const runs = []; for (let i = 0; i < 4; i++) runs.push([POSTS[i], POSTS[i + 1]]); for (let i = 4; i < 7; i++) runs.push([POSTS[i], POSTS[i + 1]]);
  const yT = D - .02, yB = D - .3;
  for (const [a, b] of runs) {
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len, ry = -Math.atan2(dz, dx);
    const s0 = .09, s1 = len - .09;
    for (const y of [yT - .04, yB]) k.add(new THREE.BoxGeometry(s1 - s0, .045, .05), M.trim, { matrix: mtx(a[0] + ux * len / 2, y + .022, a[1] + uz * len / 2, ry) });
    for (let s = s0 + .07; s < s1 - .03; s += .08) k.add(spGeo, M.trim, { matrix: mtx(a[0] + ux * s, yB + .045, a[1] + uz * s), uv: false });
    k.add(brGeo, M.trim, { matrix: mtx(a[0] + ux * s0, yB - .005, a[1] + uz * s0, ry) });
    k.add(brGeo, M.trim, { matrix: mtx(b[0] - ux * s0, yB - .005, b[1] - uz * s0, ry + Math.PI) });
  }
  // ---- the balcony on the porch roof: painted deck, turned balusters, handrail, square newels with caps
  const BY = D + .42;
  const balGeo = new THREE.BoxGeometry(.038, .74, .038); balGeo.translate(0, .37, 0);
  const rail = (xa, za, xb, zb) => { const dx = xb - xa, dz = zb - za, len = Math.hypot(dx, dz), ry = -Math.atan2(dz, dx), cx = (xa + xb) / 2, cz = (za + zb) / 2;
    k.add(new THREE.BoxGeometry(len, .055, .09), M.trim, { matrix: mtx(cx, BY + .06, cz, ry) });
    k.add(new THREE.BoxGeometry(len, .06, .1), M.trim, { matrix: mtx(cx, BY + .86, cz, ry) }); k.add(new THREE.BoxGeometry(len, .025, .13), M.trim, { matrix: mtx(cx, BY + .9, cz, ry) });
    const n = Math.floor(len / .125); for (let i = 1; i < n; i++) { const t = i / n; k.add(balGeo, M.trim, { matrix: mtx(xa + dx * t, BY + .09, za + dz * t), uv: false }); } };
  for (let i = 0; i < 7; i++) rail(...POSTS[i], ...POSTS[i + 1]);
  rail(P.x0 + .08, -3.74, P.x0 + .08, H.zf - .05); rail(P.wrapX0 + .05, P.wrapZ + .08, 4.32, P.wrapZ + .08);
  const newel = (x, z) => { k.bx(x - .07, BY, z - .07, x + .07, BY + .98, z + .07, M.trim); k.bx(x - .09, BY + .98, z - .09, x + .09, BY + 1.03, z + .09, M.trim); };
  for (const [x, z] of POSTS) newel(x, z); newel(P.x0 + .08, H.zf - .05);
  k.bx(P.x0 + .05, D + .38, P.zh + .02, P.x1 - .05, D + .42, P.zf - .05, M.floor); k.bx(P.wrapX0 + .02, D + .38, P.wrapZ + .05, P.x1 - .05, D + .42, P.zh + .02, M.floor);
  // porch ceiling details: a flush light by the door
  k.add(new THREE.SphereGeometry(.13, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xf6f2e6, roughness: .3, emissive: 0x332a18 }), { matrix: mtx(-3.0, D - .06, -4.9, 0, Math.PI) });
  k.cyl(-3.0, D - .06, -4.9, .15, .15, .05, M.brass, 16);

  // ---- front door, screen door, transom, lantern, mailbox, numbers
  const DX = -3.0, DW = .94, DH = 2.12, hingeX = DX - DW / 2;
  { const f = k.frame(DX, PF, H.zf, 0);
    f(-DW / 2 - .13, 0, 0, -DW / 2, DH + .42, .1, M.trim); f(DW / 2, 0, 0, DW / 2 + .13, DH + .42, .1, M.trim);
    f(-DW / 2, DH, 0, DW / 2, DH + .06, .1, M.trim);                                                        // transom bar
    f.geo(new THREE.PlaneGeometry(DW, .34), M.interiors[0], mtx(0, DH + .23, .008), { uv: false }); f.geo(new THREE.PlaneGeometry(DW, .34), M.glass, mtx(0, DH + .23, .03));
    f(-DW / 2 - .15, DH + .42, 0, DW / 2 + .15, DH + .6, .1, M.trim); f(-DW / 2 - .2, DH + .6, 0, DW / 2 + .2, DH + .65, .14, M.trim); f(-DW / 2 - .23, DH + .65, 0, DW / 2 + .23, DH + .69, .17, M.trim);
    f(-DW / 2 - .02, -.02, 0, DW / 2 + .02, .01, .12, M.brass);                                              // threshold
    f.geo(new THREE.PlaneGeometry(DW, DH), M.crawl, mtx(0, DH / 2, .004)); }
  const door = new THREE.Group(); door.position.set(hingeX, PF, H.zf + .025); ctx.scene.add(door);
  { const g = [], gb = [], W2 = DW - .01;
    const B = (x0, y0, z0, x1, y1, z1, arr = g) => arr.push([new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mtx((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)]);
    B(0, 0, 0, .12, DH, .045); B(W2 - .12, 0, 0, W2, DH, .045); B(.12, DH - .12, 0, W2 - .12, DH, .045); B(.12, 0, 0, W2 - .12, .22, .045); B(.12, .92, 0, W2 - .12, 1.04, .045); B(.12, .55, .005, W2 - .12, .6, .04);
    for (const [x0, x1] of [[.16, W2 / 2 - .03], [W2 / 2 + .03, W2 - .16]]) for (const [y0, y1] of [[.26, .52], [.63, .88]]) { B(x0, y0, .01, x1, y1, .052); B(x0 + .04, y0 + .04, .05, x1 - .04, y1 - .04, .062); }
    B(.12, .22, .005, W2 - .12, .92, .03);
    const dm = mergedMesh(g, M.trim); door.add(dm);
    B(.06, .03, .045, W2 - .06, .22, .05, gb); const kick = mergedMesh(gb, M.brass); door.add(kick);
    const lace = new THREE.Mesh(new THREE.PlaneGeometry(W2 - .24, DH - 1.16 - .12), M.trim); lace.position.set(W2 / 2, 1.04 + (DH - 1.16) / 2, .022); door.add(lace);
    // (photo, 2026) white outside, maroon inside, a tall oval of leaded glass
    const maroon = ctx.M.maroon || (ctx.M.maroon = new THREE.MeshStandardMaterial({ color: 0x5a1820, roughness: .45 }));
    const mi = new THREE.Mesh(new THREE.BoxGeometry(W2, DH, .01), maroon); mi.position.set(W2 / 2, DH / 2, -.006); door.add(mi);
    for (const zz of [-.013, .066]) { const ov = new THREE.Mesh(new THREE.CircleGeometry(.2, 28), M.lace); ov.scale.set(1, 1.7, 1); ov.position.set(W2 / 2, 1.42, zz); if (zz < 0) ov.rotation.y = Math.PI; door.add(ov);
      const rg = new THREE.Mesh(new THREE.TorusGeometry(.205, .02, 6, 28), M.trim); rg.scale.set(1, 1.7, 1); rg.position.set(W2 / 2, 1.42, zz + (zz < 0 ? -.004 : .004)); door.add(rg); }
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(W2 - .24, DH - 1.16 - .12), M.glass); gl.position.set(W2 / 2, 1.04 + (DH - 1.16) / 2, .04); door.add(gl);
    for (const [y, r] of [[.98, .032], [1.12, .022]]) { const kn = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), M.brass); kn.position.set(W2 - .09, y, .08); door.add(kn); const pl = new THREE.Mesh(new THREE.BoxGeometry(.05, .14, .01), M.brass); pl.position.set(W2 - .09, y, .05); door.add(pl); }
    door.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); }
  // screen door: green frame, turned-spindle band, corner brackets, brass "1013"
  const screen = new THREE.Group(); screen.position.set(hingeX, PF, H.zf + .125); ctx.scene.add(screen);
  { const g = [], W2 = DW - .01, B = (x0, y0, x1, y1, z0 = 0, z1 = .035) => g.push([new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mtx((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)]);
    B(0, 0, .085, DH); B(W2 - .085, 0, W2, DH); B(.085, DH - .09, W2 - .085, DH); B(.085, 0, W2 - .085, .2); B(.085, .9, W2 - .085, .97); B(.085, 1.17, W2 - .085, 1.24);
    for (let x = .13; x < W2 - .1; x += .07) g.push([lathe(spindleProfile(.2), 6), mtx(x, .97, .018)]);
    const fr = mergedMesh(g, M.green); screen.add(fr);
    for (const [x, ry] of [[.085, 0], [W2 - .085, Math.PI]]) { const b = new THREE.Mesh(brGeo, M.green); b.scale.set(.55, .55, .8); b.position.set(x, DH - .09, .018); b.rotation.y = ry; b.castShadow = true; screen.add(b); }
    for (const [y0, y1] of [[.2, .9], [1.24, DH - .09]]) { const s = new THREE.Mesh(new THREE.PlaneGeometry(W2 - .17, y1 - y0), M.screen); s.position.set(W2 / 2, (y0 + y1) / 2, .015); screen.add(s); }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(.38, .03, .03), M.brass); bar.position.set(W2 - .3, 1.05, .06); screen.add(bar);
    const nc = canvas(64, 320), ng = nc.getContext('2d'); ng.fillStyle = '#d9b45a'; ng.font = 'bold 66px Georgia'; ng.textAlign = 'center'; ng.shadowColor = 'rgba(0,0,0,.6)'; ng.shadowBlur = 3; ['1', '0', '1', '3'].forEach((c, i) => ng.fillText(c, 32, 70 + i * 76));
    const num = new THREE.Mesh(new THREE.PlaneGeometry(.065, .34), new THREE.MeshStandardMaterial({ map: tex(nc), transparent: true, metalness: .6, roughness: .35 })); num.position.set(.0425, 1.5, .037); screen.add(num);
    for (const y of [.25, DH - .3]) { const hg = new THREE.Mesh(new THREE.BoxGeometry(.03, .1, .045), M.black); hg.position.set(-.01, y, .02); screen.add(hg); }
    screen.traverse(o => { if (o.isMesh) o.receiveShadow = true; }); }
  // wall lantern (left of the door) and a black mailbox (right of the door)
  { const x = -4.0, y = PF + 1.8, z = H.zf; k.bx(x - .06, y - .1, z, x + .06, y + .12, z + .03, M.black); k.bx(x - .015, y - .01, z, x + .015, y + .02, z + .14, M.black);
    k.bx(x - .1, y - .22, z + .1, x + .1, y - .19, z + .3, M.black); k.add(new THREE.ConeGeometry(.15, .14, 4), M.black, { matrix: mtx(x, y + .05, z + .2, Math.PI / 4) });
    for (const [dx, dz] of [[-.09, .11], [.09, .11], [-.09, .29], [.09, .29]]) k.bx(x + dx - .01, y - .2, z + dz - .01, x + dx + .01, y - .02, z + dz + .01, M.black);
    k.add(new THREE.BoxGeometry(.17, .17, .17), new THREE.MeshStandardMaterial({ color: 0xf3e9c8, roughness: .2, transparent: true, opacity: .55, emissive: 0x3a2a10 }), { matrix: mtx(x, y - .11, z + .2) }); }
  const mailLid = new THREE.Group(); mailLid.position.set(-1.98, PF + 1.42, H.zf + .13); ctx.scene.add(mailLid);
  { k.bx(-2.16, PF + 1.06, H.zf, -1.8, PF + 1.42, H.zf + .13, M.black); const lid = new THREE.Mesh(new THREE.BoxGeometry(.38, .03, .16), M.black); lid.position.set(0, .015, -.065); lid.castShadow = true; mailLid.add(lid);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(.38, .06, .02), M.black); lip.position.set(0, -.015, .0); mailLid.add(lip); }
  // ---- side door on the wrap porch (photo, 2026: white, oval leaded glass, dark green casing, stained-glass transom)
  const side = new THREE.Group(); side.position.set(H.x1 + .02, PF, -6.58); ctx.scene.add(side);
  { const g = [[new THREE.BoxGeometry(.05, 2.08, .9), mtx(0, 1.04, -.45)]]; const d = mergedMesh(g, M.trim); side.add(d);
    const ov = new THREE.Mesh(new THREE.CircleGeometry(.2, 28), M.glass); ov.scale.set(1, 1.55, 1); ov.rotation.y = Math.PI / 2; ov.position.set(.03, 1.42, -.45); side.add(ov);
    const ovi = new THREE.Mesh(new THREE.CircleGeometry(.2, 28), M.lace); ovi.scale.set(1, 1.55, 1); ovi.rotation.y = Math.PI / 2; ovi.position.set(.027, 1.42, -.45); side.add(ovi);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.205, .02, 6, 28), M.trim); ring.scale.set(1, 1.55, 1); ring.rotation.y = Math.PI / 2; ring.position.set(.035, 1.42, -.45); side.add(ring);
    const kn = new THREE.Mesh(new THREE.SphereGeometry(.03, 12, 8), M.brass); kn.position.set(.06, .98, -.82); side.add(kn); }
  { const f = k.frame(H.x1, PF, -7.03, FACE.x); f(-.6, 0, 0, -.45, 2.55, .1, M.green); f(.45, 0, 0, .6, 2.55, .1, M.green); f(-.6, 2.08, 0, .6, 2.14, .1, M.green); f(-.62, 2.5, 0, .62, 2.62, .1, M.green); f(-.66, 2.62, 0, .66, 2.66, .14, M.green);
    const c = canvas(180, 72), g = c.getContext('2d'); g.fillStyle = '#5a2418'; g.fillRect(0, 0, 180, 72);
    const cols = ['#c9a43a', '#7a1f1a', '#2f5a7a', '#d9c98a', '#4a6a30']; for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) { g.fillStyle = cols[(i + j * 2) % cols.length]; g.beginPath(); const x = 10 + i * 20, y = 9 + j * 18; g.moveTo(x, y - 8); g.lineTo(x + 9, y); g.lineTo(x, y + 8); g.lineTo(x - 9, y); g.closePath(); g.fill(); }
    g.strokeStyle = '#1a1410'; g.lineWidth = 2; g.strokeRect(1, 1, 178, 70); const tt = new THREE.CanvasTexture(c); tt.colorSpace = THREE.SRGBColorSpace;
    f.geo(new THREE.PlaneGeometry(.9, .36), new THREE.MeshStandardMaterial({ map: tt, roughness: .15, emissive: 0x2a1408, emissiveMap: tt }), mtx(0, 2.32, .02)); }
  // porch bench + rocker are movable items now (see furniture.js / editor.js)
  for (const [x, z, y, r] of [[-4.15, -3.38, Y, .2], [-1.75, -3.38, Y, .2], [-3.62, -2.84, .155, .16], [1.7, -4.05, Y, .22], [3.95, -4.05, Y, .22]]) {
    k.add(lathe([[r * .7, 0], [r * .75, .02], [r, r * 1.6], [r * 1.08, r * 1.65], [r * 1.08, r * 1.8], [r * .95, r * 1.8], [r * .9, r * 1.7]], 16), M.terracotta, { matrix: mtx(x, y, z), uv: false });
    k.add(new THREE.CylinderGeometry(r * .9, r * .9, .02, 16), M.soil, { matrix: mtx(x, y + r * 1.66, z) });
    ctx.plantRequests.push({ kind: 'potted', x, y: y + r * 1.7, z, r: r * 1.6 }); }
  // ---- the east side: electric meter + conduit to the service drop, AC condenser, hose bib, back stoop
  { const x = WING.x1, z = -10.4; k.bx(x, 1.3, z - .15, x + .14, 1.75, z + .15, M.galv); k.add(new THREE.CylinderGeometry(.09, .09, .09, 20), M.glass, { matrix: mtx(x + .18, 1.56, z, 0, 0, Math.PI / 2) });
    k.add(new THREE.CylinderGeometry(.095, .095, .06, 20), M.galv, { matrix: mtx(x + .15, 1.56, z, 0, 0, Math.PI / 2) });
    k.cyl(x + .07, 1.75, z, .025, .025, H.eave - 1.75 + .4, M.galv, 8); k.cyl(x + .07, H.eave + .4, z, .04, .06, .16, M.black, 8); }
  { const x = 6.25, z = -13.4; k.bx(x - .38, 0, z - .38, x + .38, .08, z + .38, M.concrete); k.bx(x - .33, .08, z - .33, x + .33, .82, z + .33, M.condenser);
    for (let y = .14; y < .78; y += .04) for (const [dx, dz, w, d] of [[-.335, 0, .01, .62], [.335, 0, .01, .62], [0, -.335, .62, .01], [0, .335, .62, .01]]) k.bx(x + dx - w / 2, y, z + dz - d / 2, x + dx + w / 2, y + .015, z + dz + d / 2, M.black);
    k.add(new THREE.CircleGeometry(.26, 24), M.black, { matrix: mtx(x, .825, z, 0, -Math.PI / 2) }); for (let a = 0; a < 3.14; a += .52) k.add(new THREE.BoxGeometry(.54, .01, .015), M.galv, { matrix: mtx(x, .83, z, a) });
    k.beam(new THREE.Vector3(x - .33, .5, z - .2), new THREE.Vector3(WING.x1 + .03, .5, z - .2), .03, .03, M.black); k.beam(new THREE.Vector3(WING.x1 + .03, .5, z - .2), new THREE.Vector3(WING.x1 + .03, 1.2, z - .2), .03, .03, M.black);
    k.rectC(x - .4, z - .4, x + .4, z + .4); }
  { const x = WING.x1, z = -11.3; k.cyl(x + .05, .52, z, .02, .02, .06, M.brass, 8); k.add(new THREE.TorusGeometry(.2, .035, 6, 20), M.rubber, { matrix: mtx(x + .1, .32, z, Math.PI / 2) }); k.add(new THREE.TorusGeometry(.15, .035, 6, 20), M.rubber, { matrix: mtx(x + .1, .32, z, Math.PI / 2 + .2) }); }
  { const f = k.frame(3.9, PF, WING.zb, FACE['-z']); f(-.45, 0, .01, .45, 2.05, .05, M.trim); f(-.58, 0, 0, -.45, 2.2, .1, M.trim); f(.45, 0, 0, .58, 2.2, .1, M.trim); f(-.6, 2.1, 0, .6, 2.3, .1, M.trim);
    k.bx(3.2, 0, WING.zb - 1.0, 4.6, PF - .05, WING.zb, M.concrete); k.bx(3.3, 0, WING.zb - 1.32, 4.5, .28, WING.zb - 1.0, M.concrete); k.rectC(3.2, WING.zb - 1.0, 4.6, WING.zb); }

  // ---- porch swing on the east end of the front porch, facing the drive (photo, 2026): dark green slats on chains; push it
  const swing = new THREE.Group(), SWX = 3.72, SWZ = -4.95, SWT = PORCH.deck - .06, SWL = SWT - (PF + .46); swing.position.set(SWX, SWT, SWZ); ctx.scene.add(swing);
  { const parts = [], B = (w, h, d, x, y, z, rz = 0) => { parts.push([new THREE.BoxGeometry(w, h, d), mtx(x, y, z, 0, 0, rz)]); };
    for (let i = 0; i < 6; i++) B(.075, .025, 1.4, -.2 + i * .085, -SWL, 0);                          // seat slats
    for (let i = 0; i < 5; i++) B(.02, .075, 1.4, -.27 - .02 * i, -SWL + .1 + i * .09, 0, .18);          // back slats (leaning back)
    for (const z of [-.68, .68]) { B(.5, .04, .05, 0, -SWL + .22, z); B(.05, .24, .05, .22, -SWL + .1, z); B(.5, .06, .06, 0, -SWL - .04, z); }
    const m = mergedMesh(parts, M.greenDark); swing.add(m);
    const chain = new THREE.MeshStandardMaterial({ color: 0x55585a, roughness: .5, metalness: .7 });
    for (const z of [-.66, .66]) for (const x of [-.22, .2]) { const len = Math.hypot(SWL - .04, x), c = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, len, 4), chain); c.position.set(x / 2, -(SWL - .04) / 2, z); c.rotation.z = Math.atan2(x, SWL - .04); swing.add(c); }
    k.bx(SWX - .05, SWT, SWZ - .75, SWX + .05, SWT + .06, SWZ + .75, M.trim); k.rectC(SWX - .32, SWZ - .75, SWX + .28, SWZ + .75); }
  let swingAmp = .015, swingT = 0;
  ctx.thing('porch_swing', 'Porch swing', swing, { verb: () => 'Push', toggle() { swingAmp = .32; ctx.sfx.creak(); }, state: () => swingAmp > .05 ? 'swinging' : 'still' });
  ctx.anims.push(dt => { swingT += dt; swingAmp = Math.max(.015, swingAmp * Math.exp(-dt * .25)); swing.rotation.z = Math.sin(swingT * 2.1) * swingAmp; return swingAmp > .05; });

  // ---- interactables
  let doorOpen = false, mailOpen = false, doorT = 0, mailT = 0;
  ctx.thing('front_door', 'Front door', door, { verb: () => doorOpen ? 'Close' : 'Open', isOn: () => doorOpen, toggle() { doorOpen = !doorOpen; doorC.active = !doorOpen; ctx.sfx.creak(); } });
  ctx.thing('screen_door', 'Screen door (1013)', screen, { verb: () => doorOpen ? 'Close' : 'Open', isOn: () => doorOpen, toggle() { ctx.things.front_door.toggle(); } });
  ctx.thing('side_door', 'Side door', side, { verb: () => 'Knock on', toggle() { ctx.sfx.knock(); ctx.toast('Nobody answers this one. Use the front door.'); } });
  ctx.thing('mailbox', 'Mailbox', mailLid, { verb: () => mailOpen ? 'Close' : 'Open', isOn: () => mailOpen, toggle() { mailOpen = !mailOpen; ctx.sfx.latch(); if (mailOpen) ctx.toast('Empty.'); } });
  ctx.anims.push(dt => { let moving = false; const e = (c, t) => { const n = c + (t - c) * Math.min(1, dt * 4); if (Math.abs(n - t) > .002) moving = true; return Math.abs(n - t) < .002 ? t : n; };
    doorT = e(doorT, doorOpen ? 1 : 0); door.rotation.y = doorT * 1.25; screen.rotation.y = -doorT * 1.65; mailT = e(mailT, mailOpen ? 1 : 0); mailLid.rotation.x = -mailT * 1.4; return moving; });
}

// ============================================================ the ground floor inside (layout is an estimate: a front room and a kitchen behind it)
function buildUpstairs(ctx) {
  const { k, M } = ctx, F2 = UP.F2, CU = UP.CU, C = IN.ceil, ZB = UP.zb, X0 = IN.x0, X1 = IN.x1, ZF = IN.zf;
  const paint = (c) => new THREE.MeshStandardMaterial({ map: M.T.plaster, normalMap: M.T.plasterN, color: c, roughness: .9 });
  const lav = ctx.M.lav || (ctx.M.lav = paint(0xb9bccd)), teal = ctx.M.teal || (ctx.M.teal = paint(0x8cbcb2)), gold = ctx.M.goldPaint || (ctx.M.goldPaint = paint(0xb89a64)), cream = ctx.M.cream,
    blue = ctx.M.mBlue || (ctx.M.mBlue = paint(0xc9d3dc)), dark = ctx.M.hallDark || (ctx.M.hallDark = paint(0x3a3430));
  const lam = ctx.M.lam || (ctx.M.lam = new THREE.MeshStandardMaterial({ map: M.hardwood.map, normalMap: M.hardwood.normalMap, color: 0xa0583a, roughness: .45 }));
  // upstairs floor with the stairwell, ceiling
  k.bx(X0, C + .04, ZB, X1, F2, UP.z0, lam); k.bx(X0, C + .04, UP.z1, X1, F2, ZF, lam); k.bx(X0, C + .04, UP.z0, UP.x0, F2, UP.z1, lam); k.bx(UP.x1, C + .04, UP.z0, X1, F2, UP.z1, lam);
  k.bx(X0, CU, ZB, X1, CU + .04, ZF, M.ceilingIn);
  // the stair: white risers and stringer, wood nosings, a patterned runner, a wall rail on the left, white balusters on the open (north) side
  const runner = ctx.M.runner || (ctx.M.runner = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#c8bc9a'; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(70,60,40,${.4 + Math.random() * .4})`; g.beginPath(); g.ellipse(Math.random() * 128, Math.random() * 128, 3 + Math.random() * 6, 2 + Math.random() * 3, Math.random() * 3, 0, 7); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return new THREE.MeshStandardMaterial({ map: t, roughness: 1 }); })());
  const zm = (UP.z0 + UP.z1) / 2;
  for (let i = 1; i <= 15; i++) { const xa = UP.x0 + (i - 1) * UP.T, xb = xa + UP.T, y = .62 + i * UP.R;
    k.bx(xa, .62, UP.z0, xb, y - .03, UP.z1, M.trim); k.bx(xa - .02, y - .03, UP.z0, xb, y, UP.z1 + .02, M.hardwood); k.bx(xa - .025, y, zm - .3, xb, y + .012, zm + .3, runner); }
  k.beam(new THREE.Vector3(UP.x0, .62 + 1.0, UP.z0 + .07), new THREE.Vector3(UP.x1, F2 + 1.0, UP.z0 + .07), .06, .05, M.wood);
  k.beam(new THREE.Vector3(UP.x0 + .1, .62 + .95, UP.z1 - .02), new THREE.Vector3(UP.x1, F2 + .95, UP.z1 - .02), .06, .06, M.trim);
  for (let i = 1; i <= 15; i++) { const x = UP.x0 + (i - .5) * UP.T, y = .62 + i * UP.R; k.cyl(x, y, UP.z1 - .02, .018, .018, .9, M.trim, 6); }
  k.bx(UP.x0 - .02, .62, UP.z1 - .08, UP.x0 + .1, .62 + 1.1, UP.z1 + .04, M.trim);
  { const c = k.segC(UP.x0 + .26, UP.z1, UP.x1, UP.z1, .05); c.level = 'both'; }
  k.segC(UP.x0, UP.z0, UP.x0, UP.z1, .05);                           // upstairs: the west end of the stairwell
  // rooms: right (front, lavender), left (back, teal), master straight ahead (east), a bath at the back of the master side, a narrow hall
  const DH = F2 + 2.1, T = .05;
  const wall = (axis, c, a0, a1, doors, mNeg, mPos) => { let a = a0; const seg = (u0, u1, y0, y1) => { if (u1 - u0 < .01) return; if (axis === 'x') { k.bx(u0, y0, c - T, u1, y1, c, mNeg); k.bx(u0, y0, c, u1, y1, c + T, mPos); } else { k.bx(c - T, y0, u0, c, y1, u1, mNeg); k.bx(c, y0, u0, c + T, y1, u1, mPos); } };
    const col = (u0, u1) => { if (u1 - u0 < .01) return; axis === 'x' ? k.segC(u0, c, u1, c, .07) : k.segC(c, u0, c, u1, .07); };
    for (const [d0, d1] of [...doors, [a1, a1]]) { seg(a, d0, F2, CU); col(a, d0); if (d1 > d0) { seg(d0, d1, DH, CU); for (const u of [d0, d1]) axis === 'x' ? k.bx(u - .05, F2, c - .08, u + .05, DH + .06, c + .08, M.trim) : k.bx(c - .08, F2, u - .05, c + .08, DH + .06, u + .05, M.trim);
        axis === 'x' ? k.bx(d0 - .08, DH, c - .08, d1 + .08, DH + .12, c + .08, M.trim) : k.bx(c - .08, DH, d0 - .08, c + .08, DH + .12, d1 + .08, M.trim); } a = d1; } };
  const RZ = -10.45, LZ = -11.65, MX = -1.0, HX = -2.0, BZ = -11.9;
  wall('x', RZ, X0, MX, [[-2.15, -1.3]], dark, lav);                 // right room's back wall, door off the landing
  wall('x', LZ, X0, HX, [], teal, dark);                              // left room's front wall
  wall('z', HX, ZB, LZ, [[-12.75, -11.95]], teal, dark);              // left room's door off the hall
  wall('z', MX, ZB, ZF, [[-13.3, -12.5], [-11.45, -10.65]], dark, blue);  // master door straight ahead at the top; bath door further back
  wall('x', BZ, MX, X1, [], gold, blue);                               // bath | master
  // outer walls, inside finish
  const fin = (x0, z0, x1, z1, m) => k.bx(x0, F2, z0, x1, CU, z1, m);
  fin(X0 - .04, RZ, X0, ZF, lav); fin(X0 - .04, ZB, X0, LZ, teal); fin(X0, ZF, MX, ZF + .04, lav); fin(MX, ZF, X1, ZF + .04, blue); fin(X1, BZ, X1 + .04, ZF, blue); fin(X1, ZB, X1 + .04, BZ, gold);
  fin(X0, ZB, HX, ZB + .04, teal); fin(HX, ZB, MX, ZB + .04, dark); fin(MX, ZB, X1, ZB + .04, gold); k.segC(X0, ZB + .06, X1, ZB + .06, .07);
  for (const [x0, z0, x1, z1] of [[X0, ZF - .05, X1, ZF], [X0, ZB, X1, ZB + .05]]) { k.bx(x0, F2, z0, x1, F2 + .12, z1, M.trim); k.bx(x0, CU - .1, z0, x1, CU, z1, M.trim); }
  // windows seen from inside
  const iw2 = (x, z, ry, w, y0, h, cur) => { const f = k.frame(x, 0, z, ry); f.geo(new THREE.PlaneGeometry(w, h), M.daylight, mtx(0, y0 + h / 2, .003), { uv: false });
    f(-w / 2 - .1, y0 - .02, 0, -w / 2, y0 + h + .1, .03, M.trim); f(w / 2, y0 - .02, 0, w / 2 + .1, y0 + h + .1, .03, M.trim); f(-w / 2 - .12, y0 + h, 0, w / 2 + .12, y0 + h + .14, .035, M.trim); f(-w / 2 - .13, y0 - .05, 0, w / 2 + .13, y0, .09, M.trim);
    f(-w / 2, y0 + h / 2 - .02, 0, w / 2, y0 + h / 2 + .02, .04, M.trim);
    if (cur) { f(-w / 2 - .3, y0 + h + .2, .1, w / 2 + .3, y0 + h + .23, .13, M.galv); for (const sd of [-1, 1]) for (let i = 0; i < 4; i++) { const u = sd * (w / 2 + .1 - i * .07); f(u - .04, F2 + .05, .08 + (i % 2) * .03, u + .04, y0 + h + .2, .1 + (i % 2) * .03, cur); } } };
  const drape = ctx.M.drape || (ctx.M.drape = new THREE.MeshStandardMaterial({ color: 0xd8ccae, roughness: .95, map: M.T.fabric, transparent: true, opacity: .9 }));
  const lace = ctx.M.lace2 || (ctx.M.lace2 = new THREE.MeshStandardMaterial({ color: 0xeef0ec, roughness: .95, transparent: true, opacity: .7, side: THREE.DoubleSide }));
  for (const z of [-7.25, -8.55]) iw2(X0, z, Math.PI / 2, .6, 3.75, 1.85, drape);
  for (let i = 0; i < 3; i++) iw2(-2.75 - 1.16 + i * 1.16, ZF, Math.PI, .98, F2 + .1, CU - F2 - .35, drape);
  iw2(-.55, ZF, Math.PI, .72, F2 + .05, 2.3, drape); iw2(X0, -12.3, Math.PI / 2, .8, 3.95, 1.55, lace);
  // lights
  for (const [x, z] of [[-3.7, -8.4], [.5, -8.8], [-4.2, -12.6], [-1.5, -11.0], [.5, -12.75]]) { k.cyl(x, CU - .03, z, .16, .16, .03, M.brass, 20); k.add(new THREE.SphereGeometry(.2, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), ctx.M.bulb, { matrix: mtx(x, CU - .03, z) });
    const L = new THREE.PointLight(0xffe6c4, ctx.low ? 7 : 10, 9, 1.6); L.position.set(x, CU - .35, z); ctx.scene.add(L); (ctx.indoorLights ||= []).push(L); }
  // furniture (fixed, built from the catalogue)
  const put = (type, x, z, rot, w, d) => { const g = buildItem(type, M); if (!g) return; g.position.set(x, F2, z); g.rotation.y = rot; ctx.scene.add(g); if (w) { const c = Math.abs(Math.cos(rot)), s = Math.abs(Math.sin(rot)), hw = (w * c + d * s) / 2, hd = (w * s + d * c) / 2; k.rectC(x - hw, z - hd, x + hw, z + hd); } };
  // right room (front, west): light wood bed between the two west windows, tall dresser, white wardrobe, wicker chair
  put('bed_light', X0 + 1.1, -7.9, Math.PI / 2, 1.6, 2.15); put('dresser_tall', -1.5, ZF - .3, Math.PI, .85, .48); put('wardrobe', -4.0, RZ + .35, 0, 1.0, .58); put('wicker_chair', X0 + .45, -9.85, Math.PI / 2 - .4, .6, .6);
  // left room (back, west): desk with the camera monitor by the window with the AC, plaid futon, shelves, the little electric stove
  put('desk_cams', X0 + .38, -13.0, Math.PI / 2, 1.2, .62); put('office_chair', X0 + 1.05, -12.9, -Math.PI / 2 + .2); put('futon', -3.9, LZ - .48, Math.PI, 1.9, .9); put('stove_heater', HX - .35, -13.2, -Math.PI / 2, .5, .4); put('cd_rack', HX - .25, LZ - .3, Math.PI, .35, .3);
  // master (east): a bed and a chest
  put('bed', .55, -8.2, Math.PI / 2 * 0, 1.5, 2.1); put('chest_drawers', X1 - .27, -10.6, -Math.PI / 2, 1.0, .5); put('side_table', -.5, -7.0, 0, .5, .5);
  // bath (back of the master side): tub under the slope, shower curtain, white vanity, toilet
  put('tub', .55, ZB + .42, -Math.PI / 2, .75, 1.6); put('vanity', X1 - .3, -12.3, -Math.PI / 2, .7, .5); put('toilet', MX + .35, -12.2, Math.PI / 2, .45, .7);
  { const y = CU - .8; k.poly([[MX, y, ZB], [X1, y, ZB], [X1, CU, ZB + 1.0], [MX, CU, ZB + 1.0]], M.ceilingIn); k.poly([[MX, CU, ZB + 1.0], [X1, CU, ZB + 1.0], [X1, y, ZB], [MX, y, ZB]], gold); }
}

function buildInterior(ctx) {
  const { k, M } = ctx, PF = H.floor, C = IN.ceil, P = IN.part;
  const dpaper = ctx.M.dpaper || (ctx.M.dpaper = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d');
    g.fillStyle = '#d99aa6'; g.fillRect(0, 0, 256, 512); g.fillStyle = '#7a6448'; g.fillRect(0, 118, 256, 394);
    for (let i = 0; i < 2200; i++) { g.fillStyle = `rgba(${60 + Math.random() * 80},${50 + Math.random() * 50},${30 + Math.random() * 40},.35)`; g.fillRect(Math.random() * 256, 118 + Math.random() * 394, 4 + Math.random() * 8, 3 + Math.random() * 6); }
    g.fillStyle = '#5a4a36'; g.fillRect(0, 100, 256, 30); for (let x = 8; x < 256; x += 22) { g.fillStyle = '#c89aa0'; g.beginPath(); g.arc(x, 115, 7, 0, 7); g.fill(); g.fillStyle = '#6a7a4a'; g.fillRect(x + 6, 112, 8, 4); }
    g.fillStyle = '#f4f0e8'; g.fillRect(0, 96, 256, 5); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.set(1 / 1.2, 1 / (IN.ceil - H.floor)); t.offset.set(0, -H.floor / (IN.ceil - H.floor)); return new THREE.MeshStandardMaterial({ map: t, roughness: .85 }); })());
  const cream = ctx.M.cream || (ctx.M.cream = new THREE.MeshStandardMaterial({ map: M.T.plaster, normalMap: M.T.plasterN, color: 0xf1e7cc, roughness: .92 }));
  // floors: oak in the front room, checker vinyl in the kitchen
  k.bx(IN.x0, PF - .03, P, IN.x1, PF + .002, IN.zf, M.hardwood); k.bx(IN.x0, PF - .03, IN.zb, IN.x1, PF + .002, P, M.hardwood);
  k.bx(-3.47, PF - .03, IN.zf, -2.53, PF + .002, H.zf - .01, M.hardwood);                       // threshold in the doorway
  k.bx(IN.x0, C, IN.zb, IN.x1, C + .04, UP.z0, M.ceilingIn); k.bx(IN.x0, C, UP.z1, IN.x1, C + .04, IN.zf, M.ceilingIn); k.bx(IN.x0, C, UP.z0, UP.x0, C + .04, UP.z1, M.ceilingIn); k.bx(UP.x1, C, UP.z0, IN.x1, C + .04, UP.z1, M.ceilingIn);
  // interior finish on the outer walls (wallpaper front, sage plaster kitchen), door gap kept open
  k.bx(IN.x0 - .04, PF, P, IN.x0, C, IN.zf, dpaper); k.bx(IN.x0 - .04, PF, IN.zb, IN.x0, C, P, cream);
  const XL = LIV.x0;
  k.bx(IN.x1, PF, P, IN.x1 + .04, C, IN.zf, cream); k.bx(IN.x1, PF, IN.zb, IN.x1 + .04, C, P, cream);
  k.bx(IN.x0, PF, IN.zb - .04, IN.x1, C, IN.zb, cream);
  k.bx(IN.x0, PF, IN.zf, -3.47, C, IN.zf + .04, dpaper); k.bx(-2.53, PF, IN.zf, XL, C, IN.zf + .04, dpaper); k.bx(XL, PF, IN.zf, IN.x1, C, IN.zf + .04, cream); k.bx(-3.47, PF + 2.12, IN.zf, -2.53, C, IN.zf + .04, dpaper);
  // partition with a wide cased opening; wallpaper on the front side, plaster on the kitchen side
  // (photo, 2026) the living room is the east front room: cream walls, a wide cased opening to the back, the side door on its east wall
  const oA = LIV.oA, oB = LIV.oB, oH = PF + 2.3;
  for (const [x0, x1] of [[IN.x0, oA], [oB, IN.x1]]) { k.bx(x0, PF, P - .06, x1, C, P, cream); k.segC(x0, P, x1, P, .07); }
  k.bx(IN.x0, PF, P, XL, C, P + .06, dpaper); k.bx(XL, PF, P, oA, C, P + .06, cream); k.bx(oB, PF, P, IN.x1, C, P + .06, cream);
  k.bx(oA, oH, P - .06, oB, C, P, cream); k.bx(oA, oH, P, oB, C, P + .06, cream);
  // partition between the front parlor (west, where the front door opens) and the living room, with a doorway at its back end
  { const dA = P + .3, dB = P + 1.25, dH = PF + 2.15;
    k.bx(XL - .06, PF, dB, XL, C, IN.zf, dpaper); k.bx(XL, PF, dB, XL + .06, C, IN.zf, cream); k.bx(XL - .06, PF, P + .06, XL, C, dA, dpaper); k.bx(XL, PF, P + .06, XL + .06, C, dA, cream);
    k.bx(XL - .06, dH, dA, XL, C, dB, dpaper); k.bx(XL, dH, dA, XL + .06, C, dB, cream); k.segC(XL, dB, XL, IN.zf, .07); k.segC(XL, P, XL, dA, .07);
    for (const z of [dA, dB]) k.bx(XL - .1, PF, z - .06, XL + .1, dH + .08, z + .06, M.trim); k.bx(XL - .1, dH, dA - .08, XL + .1, dH + .14, dB + .08, M.trim);
    for (const sd of [-1, 1]) { const x = XL + sd * .07; k.bx(Math.min(x, x + sd * .04), PF, dB, Math.max(x, x + sd * .04), PF + .14, IN.zf, M.trim); k.bx(Math.min(x, x + sd * .04), PF, P + .06, Math.max(x, x + sd * .04), PF + .14, dA, M.trim);
      k.bx(Math.min(x, x + sd * .05), C - .1, P + .06, Math.max(x, x + sd * .05), C, IN.zf, M.trim); } }
  for (const x of [oA, oB]) k.bx(x - .07, PF, P - .1, x + .07, oH + .1, P + .1, M.trim); k.bx(oA - .1, oH, P - .1, oB + .1, oH + .16, P + .1, M.trim);
  k.bx(oA, oH - .02, P - .06, oB, oH, P + .06, M.trim);
  // baseboards, chair rail (front room), crown moulding all round
  const run = (xa, za, xb, zb, y0, y1, d, mat = M.trim) => { if (xa === xb) k.bx(xa - d, y0, Math.min(za, zb), xa + d, y1, Math.max(za, zb), mat); else k.bx(Math.min(xa, xb), y0, za - d, Math.max(xa, xb), y1, za + d, mat); };
  const ring = (y0, y1, d, front = true, back = true) => {
    if (front) { run(IN.x0, P + .06, IN.x0, IN.zf, y0, y1, d); run(IN.x1, P + .06, IN.x1, IN.zf, y0, y1, d); run(IN.x0, IN.zf, -3.55, IN.zf, y0, y1, d); run(-2.45, IN.zf, IN.x1, IN.zf, y0, y1, d); run(IN.x0, P + .06, oA - .07, P + .06, y0, y1, d); run(oB + .07, P + .06, IN.x1, P + .06, y0, y1, d); }
    if (back) { run(IN.x0, IN.zb, IN.x0, P - .06, y0, y1, d); run(IN.x1, IN.zb, IN.x1, P - .06, y0, y1, d); run(IN.x0, IN.zb, IN.x1, IN.zb, y0, y1, d); run(IN.x0, P - .06, oA - .07, P - .06, y0, y1, d); run(oB + .07, P - .06, IN.x1, P - .06, y0, y1, d); } };
  ring(PF, PF + .14, .05); ring(C - .1, C, .06);
  // inside door casing
  for (const x of [-3.55, -2.45]) k.bx(x - .04, PF, IN.zf - .02, x + .04, PF + 2.2, IN.zf + .04, M.trim); k.bx(-3.6, PF + 2.12, IN.zf - .02, -2.4, PF + 2.3, IN.zf + .04, M.trim);
  // windows seen from inside: casing, sill, a meeting rail, daylight behind, curtains on a rod
  const iw = (x, z, ry, w, y0, h, curtain) => { const f = k.frame(x, 0, z, ry);
    f.geo(new THREE.PlaneGeometry(w, h), M.daylight, mtx(0, y0 + h / 2, .002), { uv: false });
    f(-w / 2 - .1, y0 - .02, 0, -w / 2, y0 + h + .1, .03, M.trim); f(w / 2, y0 - .02, 0, w / 2 + .1, y0 + h + .1, .03, M.trim); f(-w / 2 - .12, y0 + h, 0, w / 2 + .12, y0 + h + .14, .035, M.trim);
    f(-w / 2 - .13, y0 - .05, 0, w / 2 + .13, y0, .09, M.trim); f(-w / 2 - .08, y0 - .16, 0, w / 2 + .08, y0 - .05, .025, M.trim);
    f(-w / 2, y0 + h / 2 - .025, 0, w / 2, y0 + h / 2 + .025, .04, M.trim); f(-.012, y0 + h / 2, 0, .012, y0 + h, .02, M.trim); f(-w / 2, y0, 0, -w / 2 + .05, y0 + h, .02, M.trim); f(w / 2 - .05, y0, 0, w / 2, y0 + h, .02, M.trim);
    if (curtain) { f(-w / 2 - .3, y0 + h + .2, .1, w / 2 + .3, y0 + h + .23, .13, M.brass);
      for (const sd of [-1, 1]) for (let i = 0; i < 5; i++) { const u = sd * (w / 2 + .12 - i * .065); f(u - .04, y0 - .12, .08 + (i % 2) * .03, u + .04, y0 + h + .2, .1 + (i % 2) * .03, curtain); } } };
  const cur = ctx.M.curtain || (ctx.M.curtain = new THREE.MeshStandardMaterial({ color: 0xb0161c, roughness: .9, map: M.T.fabric })), sheer = ctx.M.sheer || (ctx.M.sheer = new THREE.MeshStandardMaterial({ color: 0xf0ead8, roughness: .95, map: M.T.fabric }));
  for (const x of [-5.35, -.55]) iw(x, IN.zf, Math.PI, .92, PF + .72, 1.85, cur);
  iw(IN.x1, -7.95, -Math.PI / 2, .82, PF + .72, 1.75, cur);
  iw(IN.x0, -8.6, Math.PI / 2, .82, PF + .72, 1.75, cur);
  iw(IN.x0, -12.8, Math.PI / 2, .82, PF + .72, 1.75, sheer); iw(IN.x0, -17, Math.PI / 2, .82, PF + 1.08, 1.35, null);
  for (const x of [-5, -1.5]) iw(x, IN.zb, 0, .82, PF + .72, 1.75, sheer);
  // living room: the inside of the side door (white, oval leaded glass, a transom with a valance), framed pictures, a crystal chandelier
  { const f = k.frame(IN.x1, PF, -7.03, -Math.PI / 2); f(-.45, 0, 0, .45, 2.08, .04, M.trim); f(-.55, 0, -.01, -.45, 2.2, .06, M.trim); f(.45, 0, -.01, .55, 2.2, .06, M.trim); f(-.55, 2.08, -.01, .55, 2.2, .06, M.trim);
    const ov = new THREE.CircleGeometry(.2, 28); ov.scale(1, 1.55, 1); f.geo(ov, M.lace, mtx(0, 1.42, .045)); const rg = new THREE.TorusGeometry(.205, .02, 6, 28); rg.scale(1, 1.55, 1); f.geo(rg, M.trim, mtx(0, 1.42, .05));
    for (const y of [.35, 1.0]) f(-.33, y, .04, .33, y + .5, .055, M.trim); f.geo(new THREE.SphereGeometry(.03, 10, 8), M.brass, mtx(-.36, .98, .07));
    f(-.5, 2.2, -.01, .5, 2.55, .02, M.daylight); f(-.55, 2.2, 0, .55, 2.6, .05, M.trim); f(-.58, 2.4, .05, .58, 2.62, .12, ctx.M.curtain || M.trim); }
  { const art = (x, z, ry, w, h, hue) => { const c = document.createElement('canvas'); c.width = 128; c.height = 96; const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 96); gr.addColorStop(0, `hsl(${hue},40%,70%)`); gr.addColorStop(1, `hsl(${hue + 60},35%,35%)`); g.fillStyle = gr; g.fillRect(0, 0, 128, 96);
      for (let i = 0; i < 40; i++) { g.fillStyle = `hsla(${hue + Math.random() * 90},40%,${30 + Math.random() * 40}%,.6)`; g.fillRect(Math.random() * 128, 40 + Math.random() * 56, 4 + Math.random() * 14, 3 + Math.random() * 8); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const f = k.frame(x, 0, z, ry); f(-w / 2 - .06, PF + 1.55 - .06, 0, w / 2 + .06, PF + 1.55 + h + .06, .035, ctx.M.goldFrame || (ctx.M.goldFrame = new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: .8, roughness: .35 })));
      f.geo(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: .7 }), mtx(0, PF + 1.55 + h / 2, .037)); };
    art(.9, IN.zf, Math.PI, .8, .6, 190); art(XL + .06, -9.35, Math.PI / 2, .7, .9, 120); art(XL + .06, -10.45, Math.PI / 2, .3, .38, 0); }
  { const x = LIV.cx, z = -8.75, y = C - .02, cr = ctx.M.crystal || (ctx.M.crystal = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .02, metalness: .1, transparent: true, opacity: .55, emissive: 0xfff0d0, emissiveIntensity: .35 }));
    k.cyl(x, y - .05, z, .1, .1, .05, M.brass, 16); k.cyl(x, y - .55, z, .015, .015, .5, M.brass, 8); k.cyl(x, y - .7, z, .05, .16, .15, M.brass, 16);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, ax = x + Math.cos(a) * .38, az = z + Math.sin(a) * .38;
      k.beam(new THREE.Vector3(x, y - .65, z), new THREE.Vector3(ax, y - .72, az), .02, .02, M.brass); k.cyl(ax, y - .72, az, .045, .045, .04, M.brass, 10); k.cyl(ax, y - .68, az, .015, .015, .12, ctx.M.bulb || M.trim, 8);
      for (let j = 0; j < 5; j++) { const b = a + (j - 2) * .2, r = .3 + (j % 2) * .06; k.cyl(x + Math.cos(b) * r, y - .66 - .18 - (j % 3) * .06, z + Math.sin(b) * r, .012, .022, .16 + (j % 3) * .06, cr, 6); } }
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; k.cyl(x + Math.cos(a) * .14, y - 1.02, z + Math.sin(a) * .14, .01, .02, .3, cr, 6); } }
  // ---- (photo, 2026) the kitchen is at the very back: an L of stained raised-panel cabinets to the ceiling, granite, a pressed-tin backsplash,
  //      the range with a microwave over it on the partition wall, the sink under the window on the west wall. The den sits between it and the living room.
  { const KZ = KIT.z, dA = KIT.dA, dB = KIT.dB, dH = PF + 2.15;
    k.bx(IN.x0, PF, KZ - .06, dA, C, KZ + .06, cream); k.bx(dB, PF, KZ - .06, IN.x1, C, KZ + .06, cream); k.bx(dA, dH, KZ - .06, dB, C, KZ + .06, cream); k.segC(IN.x0, KZ, dA, KZ, .07); k.segC(dB, KZ, IN.x1, KZ, .07);
    for (const x of [dA, dB]) k.bx(x - .06, PF, KZ - .1, x + .06, dH + .08, KZ + .1, M.trim); k.bx(dA - .08, dH, KZ - .1, dB + .08, dH + .14, KZ + .1, M.trim);
    const KM = ctx.M.kit || (ctx.M.kit = (() => { const std = o => new THREE.MeshStandardMaterial(o), cv = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
      const gran = cv(256, 256, g => { g.fillStyle = '#5a4a3a'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 2600; i++) { g.fillStyle = ['#2a2018', '#8a7458', '#c8b494', '#1a1410', '#6a5a46'][i % 5]; const r = Math.random() * 2.4 + .4; g.fillRect(Math.random() * 256, Math.random() * 256, r, r); } });
      const tin = cv(128, 128, g => { g.fillStyle = '#8a6e3c'; g.fillRect(0, 0, 128, 128); for (const [x, y] of [[0, 0], [64, 0], [0, 64], [64, 64]]) { g.strokeStyle = '#c9a65e'; g.lineWidth = 3; g.strokeRect(x + 4, y + 4, 56, 56); g.beginPath(); g.arc(x + 32, y + 32, 16, 0, 7); g.stroke(); g.fillStyle = '#5a4424'; for (let a = 0; a < 8; a++) { g.beginPath(); g.ellipse(x + 32 + Math.cos(a * .785) * 10, y + 32 + Math.sin(a * .785) * 10, 5, 2.5, a * .785, 0, 7); g.fill(); } g.fillStyle = '#d8b870'; g.beginPath(); g.arc(x + 32, y + 32, 4, 0, 7); g.fill(); } });
      tin.repeat.set(4, 2); gran.repeat.set(3, 1);
      return { cab: std({ normalMap: M.T.woodN, color: 0x9a5a2c, roughness: .42 }), gran: std({ map: gran, roughness: .25, metalness: .05 }), tin: std({ map: tin, roughness: .35, metalness: .55 }),
        steel: std({ color: 0xc9ccd0, roughness: .28, metalness: .9 }), glass: std({ color: 0x0b0c0e, roughness: .08, metalness: .4 }), led: std({ color: 0xffffff, emissive: 0xfff4e0, emissiveIntensity: 2 }),
        valance: std({ map: cv(64, 16, g => { for (let i = 0; i < 16; i++) { g.fillStyle = ['#7a2228', '#c8b06a', '#3f5a32', '#e8dcc0'][i % 4]; g.fillRect(i * 4, 0, 4, 16); } }), roughness: .9 }) }; })());
    const run = (f, L, gaps = [], upperGaps = []) => { // f: frame on the wall, u along the wall 0..L, s out from the wall
      const inGap = (u, gs) => gs.some(([a, b]) => u > a + .01 && u < b - .01), segs = (gs) => { const out = []; let a = 0; for (const [g0, g1] of [...gs].sort((p, q) => p[0] - q[0])) { if (g0 > a) out.push([a, g0]); a = g1; } if (a < L) out.push([a, L]); return out; };
      for (const [a, b] of segs(gaps)) { f(a, PF, 0, b, PF + .1, .54, M.black); f(a, PF + .1, 0, b, PF + .88, .58, KM.cab); f(a, PF + .88, 0, b, PF + .92, .64, KM.gran);
        const n = Math.max(1, Math.round((b - a) / .5)); for (let i = 0; i < n; i++) { const u0 = a + (b - a) * i / n, u1 = a + (b - a) * (i + 1) / n;
          f(u0 + .01, PF + .14, .58, u1 - .01, PF + .68, .6, KM.cab); f(u0 + .07, PF + .2, .6, u1 - .07, PF + .62, .615, KM.cab); f(u0 + .01, PF + .7, .58, u1 - .01, PF + .86, .6, KM.cab); f(u0 + .06, PF + .73, .6, u1 - .06, PF + .83, .61, KM.cab); } }
      for (const [a, b] of segs(upperGaps)) f(a, PF + .92, 0, b, PF + 1.46, .012, KM.tin); for (const [a, b] of upperGaps) f(a, PF + .92, 0, b, PF + 1.06, .012, KM.tin);
      for (const [a, b] of segs(upperGaps)) { f(a, PF + 1.46, 0, b, C, .34, KM.cab); f(a, PF + 1.44, .22, b, PF + 1.46, .3, KM.led); f(a - .02, C - .1, 0, b + .02, C, .38, KM.cab);
        const n = Math.max(1, Math.round((b - a) / .45)); for (let i = 0; i < n; i++) { const u0 = a + (b - a) * i / n, u1 = a + (b - a) * (i + 1) / n;
          for (const [y0, y1] of [[PF + 1.5, PF + 2.25], [PF + 2.29, C - .14]]) { f(u0 + .01, y0, .34, u1 - .01, y1, .36, KM.cab); f(u0 + .06, y0 + .06, .36, u1 - .06, y1 - .06, .375, KM.cab); } } } };
    // partition wall: range + microwave
    { const L = KIT.runX - IN.x0, f = k.frame(KIT.runX, 0, KZ - .06, Math.PI), r0 = KIT.runX - KIT.rangeX - .38, r1 = r0 + .76;
      run(f, L, [[r0, r1]], [[r0, r1]]);
      f(r0, PF, 0, r1, PF + .92, .64, KM.steel); f(r0 + .04, PF + .2, .64, r1 - .04, PF + .66, .645, KM.glass); f(r0 + .06, PF + .7, .645, r1 - .06, PF + .72, .67, KM.steel); f(r0 + .01, PF + .92, .02, r1 - .01, PF + .945, .62, M.black);
      for (let i = 0; i < 5; i++) f.geo(new THREE.CylinderGeometry(.025, .025, .03, 12), M.black, mtx(r0 + .12 + i * .13, PF + .82, .66, 0, Math.PI / 2));
      for (const [du, ds] of [[.2, .18], [.56, .18], [.2, .44], [.56, .44]]) f.geo(new THREE.TorusGeometry(.08, .012, 4, 16), M.black, mtx(r0 + du, PF + .955, ds, 0, Math.PI / 2));
      f(r0, PF + .92, 0, r1, PF + 1.02, .05, KM.steel); f(r0, PF + 1.58, 0, r1, PF + 1.98, .4, KM.steel); f(r0 + .04, PF + 1.62, .4, r1 - .2, PF + 1.94, .405, KM.glass); f(r1 - .17, PF + 1.64, .4, r1 - .04, PF + 1.92, .405, M.black);
      f(r0, PF + 1.98, 0, r1, C, .34, KM.cab); for (const [y0, y1] of [[PF + 2.02, C - .14]]) { f(r0 + .01, y0, .34, r1 - .01, y1, .36, KM.cab); f(r0 + .06, y0 + .06, .36, r1 - .06, y1 - .06, .375, KM.cab); } f(r0 - .02, C - .1, 0, r1 + .02, C, .38, KM.cab);
      k.rectC(IN.x0, KZ - .7, KIT.runX, KZ); }
    // west wall: sink under the window
    { const z0 = KZ - .06 - .64, L = z0 - IN.zb, f = k.frame(IN.x0, 0, z0, Math.PI / 2), wu = z0 - (-17);
      run(f, L, [], [[wu - .55, wu + .55]]);
      f(wu - .36, PF + .921, .1, wu + .36, PF + .926, .52, KM.steel); f(wu - .3, PF + .926, .14, wu + .3, PF + .928, .48, M.black);
      f.geo(new THREE.CylinderGeometry(.018, .018, .38, 10), KM.steel, mtx(wu, PF + 1.11, .06)); f.geo(new THREE.TorusGeometry(.1, .018, 6, 16, Math.PI), KM.steel, mtx(wu, PF + 1.3, .16, Math.PI / 2));
      f(wu - .52, PF + 2.25, .02, wu + .52, PF + 2.6, .1, KM.valance);
      k.rectC(IN.x0, IN.zb, IN.x0 + .66, z0); }
    // a little light over the stove side
    const L = new THREE.PointLight(0xfff0dc, ctx.low ? 6 : 8, 7, 1.6); L.position.set(-4.4, C - .4, (KZ + IN.zb) / 2); ctx.scene.add(L); (ctx.indoorLights ||= []).push(L); }
  // ceiling lights (one per room) + warm point lights
  { const x = -4.4, z = -9.0, y = C - .02, cr = ctx.M.crystal; k.cyl(x, y - .06, z, .12, .12, .06, M.brass, 16); k.cyl(x, y - .4, z, .012, .012, .34, M.brass, 8);
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; k.beam(new THREE.Vector3(x, y - .38, z), new THREE.Vector3(x + Math.cos(a) * .32, y - .5, z + Math.sin(a) * .32), .012, .012, M.brass);
      for (let j = 0; j < 3; j++) k.cyl(x + Math.cos(a) * (.32 - j * .07), y - .78 + j * .05, z + Math.sin(a) * (.32 - j * .07), .01, .026, .2, cr, 6); }
    k.cyl(x, y - .62, z, .2, .2, .03, M.brass, 20); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; k.cyl(x + Math.cos(a) * .12, y - .95, z + Math.sin(a) * .12, .01, .025, .3, cr, 6); }
    const L = new THREE.PointLight(0xffe2b8, ctx.low ? 9 : 12, 11, 1.6); L.position.set(x, C - 1.0, z); ctx.scene.add(L); (ctx.indoorLights ||= []).push(L); }
  for (const [x, z] of [[LIV.cx, -8.75], [-2.2, -13.6], [-.6, -17.5]]) { if (x === LIV.cx) { const L = new THREE.PointLight(0xffe2b8, ctx.low ? 9 : 12, 11, 1.6); L.position.set(x, C - 1.1, z); ctx.scene.add(L); (ctx.indoorLights ||= []).push(L); continue; } k.cyl(x, C - .03, z, .16, .16, .03, M.brass, 20);
    k.add(new THREE.SphereGeometry(.24, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), ctx.M.bulb || (ctx.M.bulb = new THREE.MeshStandardMaterial({ color: 0xfff4dc, emissive: 0xffd9a0, emissiveIntensity: 2.2, roughness: .4 })), { matrix: mtx(x, C - .03, z), uv: false });
    const L = new THREE.PointLight(0xffd6a6, ctx.low ? 9 : 12, 11, 1.6); L.position.set(x, C - .35, z); ctx.scene.add(L); (ctx.indoorLights ||= []).push(L); }
}
