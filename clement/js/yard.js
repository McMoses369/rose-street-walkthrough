// The big fenced side/back yard east of the drive, from the December 2026 photos: a white playset with a green slide
// and swings, two painted benches, a round raised flower bed with a stump, criss-cross concrete walks to a birdbath,
// a prickly-pear bed under the trees, sago palms along the fence, a covered deck with a green canopy, a flagpole,
// and the cell tower that shows over the back fence. Positions are paced out from the photos (estimates).
import { THREE, mtx, lathe, R, canvas } from './kit.js';

export const DECK = { x0: 9.4, x1: 14.6, z0: -31.8, z1: -27.4, y: .4, open: [11.4, 12.6] };
// walkable heights the yard adds (the deck and its step); null = not here
export function yardGround(x, z) {
  const D = DECK;
  if (x > D.x0 && x < D.x1 && z > D.z0 && z < D.z1) return D.y;
  if (x > D.open[0] && x < D.open[1] && z >= D.z1 && z < D.z1 + .38) return D.y / 2;
  return null;
}

export function buildYard(ctx) {
  const { k, M, scene, low } = ctx, NG = (x0, z0, x1, z1) => ctx.noGrass.push([Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)]);
  const P = (c, r = .6, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const Y = { navy: P(0x1e2a3a, .7), slide: P(0x1f5a3a, .35), seat: P(0x1a1a1a, .6), block: P(0x8a6a52, .95), red: P(0xb32020, .4, .3), cactus: P(0x5a7a44, .9),
    sago: null, flagCloth: null, canopy: P(0x1d4a35, .45, .3), chairWhite: P(0xf1efe8, .4, .2), stone: P(0xd9d6cf, .8) };

  // ---------------------------------------------------------------- the playset (white frame, navy roof, green slide, two swings)
  { const cx = 15.0, cz = -1.85;
    k.bx(13.0, 0, -3.4, 18.6, .04, -.45, M.mulch); NG(12.9, -3.5, 18.7, -.35);
    for (const [x0, z0, x1, z1] of [[13.0, -3.45, 18.6, -3.35], [13.0, -.5, 18.6, -.4], [12.95, -3.45, 13.05, -.4], [18.55, -3.45, 18.65, -.4]]) k.bx(x0, 0, z0, x1, .12, z1, M.fence);   // timber border
    const t0 = cx - .75, t1 = cx + .75, s0 = cz - .75, s1 = cz + .75, deck = 1.5, top = 2.55;
    for (const x of [t0, t1]) for (const z of [s0, s1]) k.bx(x - .05, 0, z - .05, x + .05, top, z + .05, M.trim);
    k.bx(t0, deck - .05, s0, t1, deck, s1, M.fence);                                             // platform
    for (const z of [s0, s1]) { k.bx(t0, deck + .75, z - .03, t1, deck + .82, z + .03, M.trim); for (let x = t0 + .15; x < t1 - .1; x += .15) k.bx(x - .02, deck, z - .015, x + .02, deck + .78, z + .015, M.trim); }
    k.bx(t1 - .03, deck + .75, s0, t1 + .03, deck + .82, s1, M.trim);
    // navy gable roof over the tower, ridge running east-west, with a white gable board
    const rw = .95, rh = .55; for (const sd of [-1, 1]) { const g = new THREE.BoxGeometry(1.75, .03, Math.hypot(rw, rh)); g.applyMatrix4(new THREE.Matrix4().makeRotationX(-sd * Math.atan2(rh, rw)).setPosition(cx, top + rh / 2, cz + sd * rw / 2)); k.add(g, Y.navy); }
    for (const x of [t0 - .02, t1 + .02]) { k.poly([[x, top, cz - rw], [x, top, cz + rw], [x, top + rh, cz]], M.trim); k.poly([[x, top, cz + rw], [x, top, cz - rw], [x, top + rh, cz]], M.trim); }
    // slide: green chute from the platform down to the west
    { const a = new THREE.Vector3(t0, deck, cz), b = new THREE.Vector3(t0 - 2.1, .3, cz), L = a.distanceTo(b), ang = Math.atan2(a.y - b.y, a.x - b.x);
      const sl = new THREE.Group(); sl.position.copy(a).add(b).multiplyScalar(.5); sl.rotation.z = ang;
      const add = (w, h, d, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), Y.slide); m.position.set(0, y, z); m.castShadow = m.receiveShadow = true; sl.add(m); };
      add(L, .03, .52, 0, 0); add(L, .22, .03, .1, .27); add(L, .22, .03, .1, -.27); scene.add(sl);
      k.bx(t0 - 2.3, 0, cz - .3, t0 - 1.9, .3, cz + .3, Y.slide); }
    // ladder up the south side
    for (const x of [cx - .22, cx + .22]) k.beam(new THREE.Vector3(x, 0, s1 + .55), new THREE.Vector3(x, deck, s1), .05, .07, M.trim);
    for (let i = 1; i < 6; i++) { const f = i / 6; k.bx(cx - .22, deck * f - .02, s1 + .55 * (1 - f) - .03, cx + .22, deck * f + .02, s1 + .55 * (1 - f) + .03, M.trim); }
    // swing beam east to an A-frame, two swings
    const bx = t1 + 2.3, by = 2.35; k.bx(t1, by - .06, cz - .06, bx + .1, by + .06, cz + .06, M.trim);
    for (const sd of [-1, 1]) k.beam(new THREE.Vector3(bx, by, cz), new THREE.Vector3(bx + .15, 0, cz + sd * .95), .1, .1, M.trim);
    k.beam(new THREE.Vector3(bx + .08, .9, cz - .6), new THREE.Vector3(bx + .08, .9, cz + .6), .06, .06, M.trim);
    for (const x of [t1 + .75, t1 + 1.55]) { for (const dz of [-.2, .2]) k.cyl(x, .5, cz + dz, .008, .008, by - .5, M.galv, 4); k.bx(x - .12, .45, cz - .22, x + .12, .5, cz + .22, Y.seat); }
    k.rectC(t0 - .05, s0 - .05, t1 + .05, s1 + .6); k.rectC(t0 - 2.3, cz - .3, t0, cz + .3); for (const sd of [-1, 1]) k.circC(bx + .15, cz + sd * .95, .12); }

  // ---------------------------------------------------------------- two painted benches (white seat, dark green legs with a notch)
  const bench = (x, z, ry) => { const f = k.frame(x, 0, z, ry), L = 1.5;
    f(-L / 2, .42, -.13, L / 2, .46, .13, M.trim);
    for (const s of [-1, 1]) { const lx = s * (L / 2 - .2); f(lx - .02, .17, -.12, lx + .02, .42, .12, M.greenDark); f(lx - .02, 0, -.12, lx + .02, .17, -.04, M.greenDark); f(lx - .02, 0, .04, lx + .02, .17, .12, M.greenDark); }
    const c = Math.cos(ry), s2 = Math.sin(ry), pts = [[-L / 2, -.14], [L / 2, -.14], [L / 2, .14], [-L / 2, .14]].map(([u, v]) => [x + u * c + v * s2, z - u * s2 + v * c]);
    k.colliders.push({ poly: pts, active: true }); };
  bench(17.6, -17.6, .12); bench(15.1, -19.4, 1.35);

  // ---------------------------------------------------------------- round raised bed: two courses of tumbled block, a stump, plants, a red shepherd's hook
  { const cx = 17.6, cz = -20.2, r = 1.55, n = 26;
    for (let c = 0; c < 2; c++) for (let i = 0; i < n; i++) { const a = (i + c * .5) / n * Math.PI * 2; k.add(new THREE.BoxGeometry(.36, .12, .2), Y.block, { matrix: mtx(cx + Math.cos(a) * r, .06 + c * .125, cz + Math.sin(a) * r, -a + Math.PI / 2, 0, R(-.03, .03)) }); }
    k.add(new THREE.CylinderGeometry(r - .08, r - .08, .2, 32), M.mulch, { matrix: mtx(cx, .1, cz) }); NG(cx - r - .2, cz - r - .2, cx + r + .2, cz + r + .2);
    k.add(new THREE.CylinderGeometry(.42, .5, .55, 16), M.cedarBark, { matrix: mtx(cx + .35, .45, cz - .3) }); k.add(new THREE.CylinderGeometry(.41, .41, .01, 16), Y.block, { matrix: mtx(cx + .35, .73, cz - .3) });
    for (const [dx, dz, rr] of [[-.7, .3, .45], [-.2, .8, .38], [.6, .7, .35], [-.8, -.6, .4], [.95, -.1, .3]]) ctx.plantRequests.push({ kind: 'shrub', x: cx + dx, y: .15, z: cz + dz, r: rr });
    const hx = cx + 1.05, hz = cz - .9; k.cyl(hx, .2, hz, .012, .012, 1.75, Y.red, 6); k.add(new THREE.TorusGeometry(.12, .012, 5, 12, Math.PI), Y.red, { matrix: mtx(hx - .12, 1.95, hz) });
    // (photo) red and yellow roses, a butterfly garden stake with a glass globe, a blue bird ornament
    { const red = ctx.M.roseR || (ctx.M.roseR = new THREE.MeshStandardMaterial({ color: 0xc0101c, roughness: .6 })), yel = ctx.M.roseY || (ctx.M.roseY = new THREE.MeshStandardMaterial({ color: 0xf2d040, roughness: .6 }));
      for (let i = 0; i < 14; i++) { const [dx, dz] = i < 8 ? [-.7, .3] : [.6, .7], a = i * 2.4, rr = .15 + (i % 3) * .1; k.add(new THREE.SphereGeometry(.045, 8, 6), i < 8 ? red : yel, { matrix: mtx(cx + dx + Math.cos(a) * rr, .55 + (i % 4) * .12, cz + dz + Math.sin(a) * rr) }); }
      const sx = cx - 1.2, sz = cz + .9; k.cyl(sx, 0, sz, .008, .008, 1.2, M.black, 6); k.add(new THREE.SphereGeometry(.07, 14, 10), M.glass, { matrix: mtx(sx, 1.12, sz) });
      for (let i = 0; i < 9; i++) { const a = i * .7, y = .95 + (i % 3) * .12; k.add(new THREE.PlaneGeometry(.09, .06), M.brass, { matrix: mtx(sx + Math.cos(a) * .16, y, sz + Math.sin(a) * .16, -a, 0, .4) }); }
      k.add(new THREE.SphereGeometry(.06, 10, 8), ctx.M.birdBlue || (ctx.M.birdBlue = new THREE.MeshStandardMaterial({ color: 0x2a8ad0, roughness: .4 })), { matrix: mtx(cx - .2, .25, cz + 1.1) }); }
    k.circC(cx, cz, r + .05); }

  // ---------------------------------------------------------------- criss-cross concrete walks to the birdbath
  const bbx = 14.6, bbz = -13.6, ww = .3;
  k.bx(bbx - ww, 0, -24.2, bbx + ww, .035, -8.6, M.concrete); k.bx(9.0, 0, bbz - ww, 19.6, .035, bbz + ww, M.concrete); NG(bbx - ww, -24.2, bbx + ww, -8.6); NG(9.0, bbz - ww, 19.6, bbz + ww);
  { const bath = lathe([[.2, 0], [.2, .05], [.12, .08], [.1, .7], [.14, .78], [.42, .86], [.46, .92], [.4, .94], [.1, .88], [0, .88]], 20); k.add(bath, M.trim, { matrix: mtx(bbx, .035, bbz), uv: false });
    k.add(new THREE.CylinderGeometry(.36, .36, .01, 20), M.glass, { matrix: mtx(bbx, .93, bbz) }); k.add(new THREE.SphereGeometry(.06, 10, 8), M.trim, { matrix: mtx(bbx, 1.0, bbz, 0, 0, 0, 1, 1.3, 1) }); k.circC(bbx, bbz, .3); }

  // ---------------------------------------------------------------- prickly-pear bed under the trees (west of the walk)
  { const cx = 12.2, cz = -17.0; k.add(new THREE.CylinderGeometry(1.7, 1.7, .04, 28), M.mulch, { matrix: mtx(cx, .02, cz, 0, 0, 0, 1, 1, .7) }); NG(cx - 1.8, cz - 1.3, cx + 1.8, cz + 1.3);
    const pad = new THREE.SphereGeometry(1, 10, 7);
    for (let c = 0; c < (low ? 4 : 7); c++) { const px = cx + R(-1.1, 1.1), pz = cz + R(-.6, .6); let y = .12;
      for (let i = 0; i < 5; i++) { const ry = R(0, 6.3), tilt = R(-.5, .5); k.add(pad, Y.cactus, { matrix: mtx(px + R(-.15, .15), y, pz + R(-.15, .15), ry, 0, tilt, .1, .13, .03), uv: false }); y += R(.14, .24); } } }

  // ---------------------------------------------------------------- sago palms along the fences (frond cards with a drawn leaf texture)
  { const c = canvas(64, 256), g = c.getContext('2d'); g.strokeStyle = '#2c4a22'; g.lineWidth = 2;
    for (let y = 18; y < 250; y += 5) { const l = 26 * Math.sin(Math.min(1, (y - 10) / 230) * Math.PI) + 4; g.beginPath(); g.moveTo(32, y); g.lineTo(32 - l, y - 12); g.moveTo(32, y); g.lineTo(32 + l, y - 12); g.stroke(); }
    g.strokeStyle = '#4a5a2a'; g.lineWidth = 3; g.beginPath(); g.moveTo(32, 0); g.lineTo(32, 256); g.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    Y.sago = new THREE.MeshStandardMaterial({ map: t, alphaTest: .5, side: THREE.DoubleSide, roughness: .7 });
    const frond = new THREE.PlaneGeometry(.3, 1); frond.translate(0, .5, 0);
    for (const [x, z, s] of [[19.35, -4.4, 1], [19.35, -8.6, .9], [19.3, -27.6, 1.05], [10.6, -33.3, .95], [16.8, -33.3, .85]]) {
      k.add(new THREE.CylinderGeometry(.13, .18, .3, 10), M.cedarBark, { matrix: mtx(x, .15, z) });
      for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2 + R(-.1, .1), up = R(.55, 1.05); k.add(frond, Y.sago, { matrix: mtx(x, .28, z, a, -(Math.PI / 2 - up) * 1, 0, s, s * R(.85, 1.15), s), uv: false }); }
      k.circC(x, z, .35); } }

  // ---------------------------------------------------------------- a white wrought-iron garden chair by the east fence
  { const x = 19.0, z = -6.4, f = k.frame(x, 0, z, -Math.PI / 2);
    for (const [u, v] of [[-.2, -.2], [.2, -.2], [-.2, .2], [.2, .2]]) f.geo(new THREE.CylinderGeometry(.012, .012, .44, 6), Y.chairWhite, mtx(u, .22, v));
    f.geo(new THREE.CylinderGeometry(.24, .24, .02, 20), Y.chairWhite, mtx(0, .45, 0)); f.geo(new THREE.TorusGeometry(.2, .014, 5, 16, Math.PI), Y.chairWhite, mtx(0, .78, -.2));
    for (const u of [-.2, -.1, 0, .1, .2]) f.geo(new THREE.CylinderGeometry(.01, .01, .4, 5), Y.chairWhite, mtx(u, .66, -.2)); k.circC(x, z, .28); }

  // ---------------------------------------------------------------- covered deck: green boards, white rails and columns, green metal canopy
  { const D = DECK, y = D.y;
    k.bx(D.x0, 0, D.z0, D.x1, y - .03, D.z1, M.crawl); NG(D.x0 - .3, D.z0 - .3, D.x1 + .3, D.z1 + .7);
    for (let x = D.x0; x < D.x1 - .01; x += .14) k.bx(x + .005, y - .03, D.z0, Math.min(D.x1, x + .135), y, D.z1, M.green);
    k.bx(D.x0 - .02, y - .2, D.z1, D.x1 + .02, y - .02, D.z1 + .03, M.green);
    k.bx(D.open[0], 0, D.z1, D.open[1], y / 2, D.z1 + .38, M.green);                           // the step
    const railRun = (xa, za, xb, zb) => { const L = Math.hypot(xb - xa, zb - za), n = Math.max(1, Math.round(L / .11)); for (let i = 0; i <= n; i++) { const t = i / n; k.bx(xa + (xb - xa) * t - .02, y, za + (zb - za) * t - .02, xa + (xb - xa) * t + .02, y + .86, za + (zb - za) * t + .02, M.trim); }
      k.beam(new THREE.Vector3(xa, y + .88, za), new THREE.Vector3(xb, y + .88, zb), .1, .05, M.trim); k.beam(new THREE.Vector3(xa, y + .1, za), new THREE.Vector3(xb, y + .1, zb), .06, .05, M.trim); k.segC(xa, za, xb, zb, .06); };
    railRun(D.x0 + .05, D.z0 + .05, D.x0 + .05, D.z1 - .05); railRun(D.x1 - .05, D.z0 + .05, D.x1 - .05, D.z1 - .05); railRun(D.x0 + .05, D.z0 + .05, D.x1 - .05, D.z0 + .05);
    railRun(D.x0 + .05, D.z1 - .05, D.open[0], D.z1 - .05); railRun(D.open[1], D.z1 - .05, D.x1 - .05, D.z1 - .05);
    const colH = 2.6; for (const [x, z] of [[D.x0 + .1, D.z1 - .1], [D.open[0] - .05, D.z1 - .1], [D.open[1] + .05, D.z1 - .1], [D.x1 - .1, D.z1 - .1]]) {
      k.add(lathe([[.15, 0], [.15, .1], [.11, .14], [.1, colH - .22], [.13, colH - .14], [.16, colH - .04], [.16, colH]], 16), M.trim, { matrix: mtx(x, y, z), uv: false }); k.circC(x, z, .16); }
    // the canopy rides on galvanized posts at the corners, sloping off to the south
    const c0 = D.x0 - .5, c1 = D.x1 + .5, cz0 = D.z0 - .5, cz1 = D.z1 + .7, hN = 3.25, hS = 2.95;
    for (const [x, z, h] of [[c0 + .1, cz0 + .1, hN], [c1 - .1, cz0 + .1, hN], [c0 + .1, cz1 - .1, hS], [c1 - .1, cz1 - .1, hS]]) { k.cyl(x, 0, z, .045, .045, h, M.galv, 8); k.circC(x, z, .08); }
    const roof = new THREE.BoxGeometry(c1 - c0, .05, Math.hypot(cz1 - cz0, hN - hS)); roof.applyMatrix4(new THREE.Matrix4().makeRotationX(Math.atan2(hN - hS, cz1 - cz0)).setPosition((c0 + c1) / 2, (hN + hS) / 2 + .03, (cz0 + cz1) / 2)); k.add(roof, Y.canopy);
    for (let x = c0 + .3; x < c1; x += .45) k.beam(new THREE.Vector3(x, hN + .06, cz0), new THREE.Vector3(x, hS + .06, cz1), .025, .03, Y.canopy);       // ribs
    k.bx(c0, hS - .12, cz1 - .05, c1, hS + .05, cz1, Y.canopy); k.bx(c0, hN - .12, cz0, c1, hN + .05, cz0 + .05, Y.canopy);
    // on the deck: a long bench on the back rail, a glass-top table with four chairs, potted plants
    k.bx(D.x0 + .4, y, D.z0 + .15, D.x0 + 3.2, y + .45, D.z0 + .55, M.greenDark); k.bx(D.x0 + .4, y + .45, D.z0 + .12, D.x0 + 3.2, y + .9, D.z0 + .18, M.greenDark);
    const tx = 12.6, tz = -29.8; k.cyl(tx, y, tz, .03, .03, .7, M.black, 8); k.add(new THREE.CylinderGeometry(.45, .45, .02, 24), M.glass, { matrix: mtx(tx, y + .71, tz) }); k.add(new THREE.TorusGeometry(.45, .015, 5, 24), M.black, { matrix: mtx(tx, y + .71, tz, 0, Math.PI / 2) });
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .4, cxp = tx + Math.cos(a) * .75, czp = tz + Math.sin(a) * .75, f = k.frame(cxp, y, czp, -a - Math.PI / 2);
      f(-.22, .42, -.22, .22, .46, .22, M.black); f(-.22, .46, -.24, .22, .95, -.2, M.black); for (const [u, v] of [[-.2, -.2], [.2, -.2], [-.2, .2], [.2, .2]]) f(u - .015, 0, v - .015, u + .015, .42, v + .015, M.black); }
    k.rectC(tx - 1.0, tz - 1.0, tx + 1.0, tz + 1.0);
    for (const [x, z] of [[D.x1 - .4, D.z1 - .4], [D.x0 + .4, D.z1 - .4]]) { k.add(lathe([[.14, 0], [.18, .3], [.2, .32], [.17, .32]], 14), M.terracotta, { matrix: mtx(x, y, z), uv: false }); ctx.plantRequests.push({ kind: 'potted', x, y: y + .32, z, r: .3 }); } }

  // ---------------------------------------------------------------- flagpole with the flag (it moves in the wind)
  { const x = 14.0, z = -23.9, hP = 7.2; k.cyl(x, 0, z, .07, .04, hP, M.galv, 10); k.add(new THREE.SphereGeometry(.07, 10, 8), M.brass, { matrix: mtx(x, hP + .05, z) }); k.circC(x, z, .12);
    const c = canvas(240, 126), g = c.getContext('2d');
    for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#f5f3ef' : '#b4232c'; g.fillRect(0, i * 126 / 13, 240, 126 / 13 + 1); }
    g.fillStyle = '#2b3a6b'; g.fillRect(0, 0, 96, 68); g.fillStyle = '#f5f3ef'; for (let r = 0; r < 9; r++) for (let q = 0; q < (r % 2 ? 5 : 6); q++) { g.beginPath(); g.arc(8 + q * 16 + (r % 2 ? 8 : 0), 5 + r * 7, 1.8, 0, 7); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const geo = new THREE.PlaneGeometry(1.5, .79, 16, 6); geo.translate(.75, 0, 0); const base = geo.attributes.position.array.slice();
    const flag = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: .8 })); flag.position.set(x + .04, hP - .45, z); flag.rotation.y = -1.1; flag.castShadow = true; scene.add(flag);
    let tm = 0; ctx.anims.push(dt => { tm += dt; const p = geo.attributes.position.array; for (let i = 0; i < p.length; i += 3) { const u = base[i] / 1.5; p[i + 2] = Math.sin(base[i] * 3.2 - tm * 4.2 + base[i + 1] * .8) * .12 * u; p[i + 1] = base[i + 1] - u * u * .08; }
      geo.attributes.position.needsUpdate = true; geo.computeVertexNormals(); return false; }); }

  // ---------------------------------------------------------------- the lattice cell tower that shows over the back fence (beyond the lot)
  { const x = 27, z = -47, H0 = 34, legs = 3, w0 = 2.2, w1 = .7, sec = 10, leg = (i, h) => { const w = w0 + (w1 - w0) * h / H0, a = i / legs * Math.PI * 2 + .3; return new THREE.Vector3(x + Math.cos(a) * w, h, z + Math.sin(a) * w); };
    for (let i = 0; i < legs; i++) { k.beam(leg(i, 0), leg(i, H0), .12, .12, M.galv);
      for (let s = 0; s < sec; s++) { const h0 = H0 * s / sec, h1 = H0 * (s + 1) / sec; k.beam(leg(i, h0), leg((i + 1) % legs, h1), .05, .05, M.galv); k.beam(leg((i + 1) % legs, h0), leg(i, h1), .05, .05, M.galv); k.beam(leg(i, h1), leg((i + 1) % legs, h1), .05, .05, M.galv); } }
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; k.bx(x + Math.cos(a) * 1.1 - .12, H0 - 3.2, z + Math.sin(a) * 1.1 - .12, x + Math.cos(a) * 1.1 + .12, H0 - 1.2, z + Math.sin(a) * 1.1 + .12, M.trim); }
    k.cyl(x, H0, z, .05, .03, 3, M.galv, 6); }
}
