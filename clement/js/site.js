// The lot and the street around 1013 Clements St: lawn, sidewalks, Clements + Bank streets, fences and gates,
// the utility pole, garage, the west neighbour (from the photo) and filler houses down the block (placeholders).
import { THREE, mtx, mergedMesh, lathe, R, rnd, seed, fbm, canvas, tex } from './kit.js';
import { dhWindow, gableRoof, FACE, H, WING } from './house.js';

export const SITE = { FENCE_Z: 0, SIDEWALK: [1.5, 3.0], CURB: 4.45, STREET_C: 8.45, STREET_HALF: 4, STREET_Y: -.13, LOT_W: -11, LOT_E: 20, LOT_BACK: -34, BANK_X: -32, GATE: [3.35, 8.75], PG: [-3.55, -2.45] };
const S = SITE;
export function siteGround(x, z) {
  if (z > S.CURB + .1 && z < S.STREET_C + S.STREET_HALF + .2) return S.STREET_Y;
  if (x > S.BANK_X - 4 && x < S.BANK_X + 4) return S.STREET_Y;
  if ((z > S.SIDEWALK[0] && z < S.SIDEWALK[1]) || (z > 14.45 && z < 15.95)) return .05;
  return 0;
}

export function buildSite(ctx, trees) {
  const { k, M, low } = ctx, noGrass = ctx.noGrass;
  const NG = (x0, z0, x1, z1) => noGrass.push([Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)]);

  // ---- ground: a detailed patch over the yard (vertex-coloured: worn, shaded, dry patches) + a big plain one beyond
  const shadeAt = (x, z) => { let s = 0; for (const t of trees) { if (t.kind !== 'oak') continue; const d = Math.hypot(x - t.x, z - t.z) / (t.s * 6.5); if (d < 1) s = Math.max(s, (1 - d) * (1 - d)); } return s; };
  const groundColour = (x, z) => {
    const n = fbm(x * .12, z * .12, 1.7, 4), n2 = fbm(x * .6, z * .6, 4.1, 3), sh = shadeAt(x, z);
    let r = 1 + n * .22, g = 1 + n * .18, b = 1 + n * .1;
    if (n2 > .25) { r *= 1.12; g *= 1.04; b *= .82; }                  // dry, yellowed patches
    const dirt = Math.min(1, sh * 1.35 + Math.max(0, n2 - .1) * sh * 2);  // bare dirt + leaf litter under the oaks
    r = r * (1 - dirt) + .92 * dirt; g = g * (1 - dirt) + .72 * dirt; b = b * (1 - dirt) + .5 * dirt;
    const f = 1 - sh * .25; return [r * f, g * f, b * f];
  };
  const groundMesh = (w, d, cx, cz, seg, y) => { const g = new THREE.PlaneGeometry(w, d, Math.round(w / seg), Math.round(d / seg)); g.rotateX(-Math.PI / 2); g.translate(cx, y, cz);
    const p = g.attributes.position, col = new Float32Array(p.count * 3), uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { const [r, gg, b] = groundColour(p.getX(i), p.getZ(i)); col.set([r, gg, b], i * 3); uv[i * 2] = p.getX(i); uv[i * 2 + 1] = -p.getZ(i); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const m = new THREE.Mesh(g, M.grass); m.receiveShadow = true; ctx.scene.add(m); return m; };
  groundMesh(76, 60, -4, -12, low ? 1 : .5, 0);
  groundMesh(700, 700, 0, 0, 14, -.025);

  const flat = (x0, z0, x1, z1, y, mat, th = .05) => k.bx(x0, y - th, z0, x1, y, z1, mat);
  // gravel drive + court, steel edging
  flat(3.3, -21.4, 8.7, -.05, .03, M.gravel); flat(8.7, -15.5, 14.5, -3.2, .028, M.gravel); flat(2.2, -21.4, 3.3, -9.7, .029, M.gravel);
  NG(2.2, -21.4, 14.5, 0); for (const x of [3.28, 8.72]) k.bx(x - .01, 0, -21.4, x + .01, .05, -.05, M.iron);
  // sidewalks (one slab = 1.5 m, matching the joints), driveway apron, the far sidewalk
  flat(-90, S.SIDEWALK[0], 90, S.SIDEWALK[1], .05, M.concrete, .15); flat(-90, 14.45, 90, 15.95, .05, M.concrete, .15);
  flat(3.3, 0, 8.7, S.SIDEWALK[0], .04, M.concrete, .12); flat(3.3, S.SIDEWALK[1], 8.7, S.CURB, .04, M.concrete, .12);
  NG(-90, S.SIDEWALK[0], 90, S.SIDEWALK[1]); NG(-90, 14.45, 90, 15.95); NG(3.3, 0, 8.7, S.CURB);
  // front walk from the picket gate to the steps (estimate)
  flat(S.PG[0], -2.7, S.PG[1], 0, .035, M.concrete, .1); flat(S.PG[0], 0, S.PG[1], S.SIDEWALK[0], .035, M.concrete, .1); NG(S.PG[0], -2.7, S.PG[1], S.SIDEWALK[0]);
  // Clements St: asphalt, concrete gutter pans, curbs; a storm drain
  const far = S.STREET_C + S.STREET_HALF;
  flat(-260, S.CURB + .55, 260, far - .4, S.STREET_Y, M.asphalt, .1);
  for (const [a, b] of [[S.CURB + .15, S.CURB + .55], [far - .4, far]]) flat(-260, a, 260, b, S.STREET_Y + .005, M.curb, .1);
  k.bx(-260, S.STREET_Y - .1, S.CURB, 260, .03, S.CURB + .15, M.curb); k.bx(-260, S.STREET_Y - .1, far, 260, .03, far + .15, M.curb);
  NG(-260, S.CURB, 260, far + .15);
  k.bx(12.2, S.STREET_Y - .02, S.CURB - .02, 13.4, .035, S.CURB + .02, M.black); k.bx(12.2, S.STREET_Y + .006, S.CURB + .15, 13.4, S.STREET_Y + .012, S.CURB + .55, M.iron);
  // faded centre line
  const yl = new THREE.MeshStandardMaterial({ color: 0xc9b25a, roughness: .9 }); for (let x = -260; x < 260; x += 6) if (x + 3 < S.BANK_X - 4.2 || x > S.BANK_X + 4.2) k.bx(x, S.STREET_Y + .001, S.STREET_C - .06, x + 3, S.STREET_Y + .004, S.STREET_C + .06, yl);
  // Bank St (cross street to the west)
  for (const [z0, z1] of [[-260, S.CURB + .15], [far + .15, 260]]) { flat(S.BANK_X - 3.6, z0, S.BANK_X + 3.6, z1, S.STREET_Y, M.asphalt, .1); for (const s of [-1, 1]) flat(S.BANK_X + s * 3.8 - .2, z0, S.BANK_X + s * 3.8 + .2, z1, S.STREET_Y + .005, M.curb, .1); }
  flat(S.BANK_X - 4, S.CURB + .15, S.BANK_X + 4, far + .15, S.STREET_Y, M.asphalt, .1);
  for (const s of [-1, 1]) { k.bx(S.BANK_X + s * 4.08 - .08, S.STREET_Y - .1, -260, S.BANK_X + s * 4.08 + .08, .03, S.CURB, M.curb); k.bx(S.BANK_X + s * 4.08 - .08, S.STREET_Y - .1, far + .15, S.BANK_X + s * 4.08 + .08, .03, 260, M.curb); flat(S.BANK_X + s * 5.5 - .75, -90, S.BANK_X + s * 5.5 + .75, S.CURB, .05, M.concrete, .15); }
  NG(S.BANK_X - 6.3, -260, S.BANK_X + 6.3, 260);

  // ---- white picket fence along the sidewalk, with a little gate (estimate) and the iron driveway gate (photo)
  const pk = new THREE.Shape([[-.036, 0], [.036, 0], [.036, .95], [.018, 1.0], [0, 1.04], [-.018, 1.0], [-.036, .95]].map(p => new THREE.Vector2(...p)));
  const picketGeo = new THREE.ExtrudeGeometry(pk, { depth: .022, bevelEnabled: true, bevelSize: .004, bevelThickness: .004, bevelSegments: 1 });
  const FZ = S.FENCE_Z, [PGa, PGb] = S.PG, [GA, GB] = S.GATE;
  const picketRun = (xa, xb) => { for (let x = xa + .06; x < xb - .03; x += .125) k.add(picketGeo, M.trim, { matrix: mtx(x, .03, FZ, 0, R(-.008, .008), R(-.01, .01)) });
    for (const y of [.2, .78]) k.bx(xa, y, FZ - .075, xb, y + .085, FZ - .007, M.trim); };
  const fpost = x => { k.bx(x - .045, 0, FZ - .11, x + .045, 1.13, FZ - .01, M.trim); k.bx(x - .065, 1.13, FZ - .13, x + .065, 1.17, FZ + .01, M.trim); k.add(new THREE.ConeGeometry(.06, .08, 4), M.trim, { matrix: mtx(x, 1.21, FZ - .06, Math.PI / 4) }); };
  const runs = [[-27.5, PGa], [PGb, 3.15]];
  for (const [a, b] of runs) { const n = Math.max(1, Math.round((b - a) / 2.4)); for (let i = 0; i < n; i++) picketRun(a + (b - a) * i / n, a + (b - a) * (i + 1) / n); for (let i = 0; i <= n; i++) fpost(a + (b - a) * i / n); }
  for (const x of [PGa, PGb]) k.bx(x - .055, 0, FZ - .12, x + .055, 1.24, FZ, M.trim);
  k.segC(-27.5, FZ - .05, PGa - .05, FZ - .05, .07); k.segC(PGb + .05, FZ - .05, 3.15, FZ - .05, .07); NG(-27.5, FZ - .15, 3.2, FZ + .05);
  const pgate = new THREE.Group(); pgate.position.set(PGa + .06, 0, FZ - .04); ctx.scene.add(pgate);
  { const gw = PGb - PGa - .12, g = []; for (let x = .06; x < gw - .02; x += .125) g.push([picketGeo, mtx(x, .05, 0)]);
    for (const y of [.22, .74]) g.push([new THREE.BoxGeometry(gw, .085, .05), mtx(gw / 2, y, -.035)]);
    g.push([new THREE.BoxGeometry(.065, Math.hypot(gw - .1, .5), .045), mtx(gw / 2, .52, -.035, 0, 0, -Math.atan2(gw - .1, .5))]);
    pgate.add(mergedMesh(g, M.trim)); const latch = new THREE.Mesh(new THREE.BoxGeometry(.08, .03, .03), M.black); latch.position.set(gw - .02, .8, -.06); pgate.add(latch); }
  const pgC = k.segC(PGa, FZ - .05, PGb, FZ - .05, .07);
  // iron gate
  for (const x of [GA, GB]) { k.bx(x - .07, 0, FZ - .07, x + .07, 2.05, FZ + .07, M.iron); k.bx(x - .09, 2.05, FZ - .09, x + .09, 2.09, FZ + .09, M.iron); k.add(new THREE.SphereGeometry(.065, 12, 10), M.iron, { matrix: mtx(x, 2.16, FZ) }); k.add(new THREE.ConeGeometry(.03, .12, 8), M.iron, { matrix: mtx(x, 2.26, FZ) }); k.circC(x, FZ, .12); }
  k.segC(3.15, FZ - .05, GA, FZ - .05, .07);
  const gateLeaf = sign => {
    const hx = sign > 0 ? GA : GB, W = GB - GA, len = W / 2 - .03, g = [];
    const yLow = wx => 1.22 + .46 * Math.sin(Math.PI * (wx - GA) / W), yUp = wx => yLow(wx) + .27, Lw = lx => hx + sign * lx;
    const bar = (lx, y0, y1, r = .011) => g.push([new THREE.CylinderGeometry(r, r, y1 - y0, 6), mtx(sign * lx, (y0 + y1) / 2, 0)]);
    g.push([new THREE.BoxGeometry(len, .045, .04), mtx(sign * (len / 2 + .08), .12, 0)]); g.push([new THREE.BoxGeometry(len, .035, .035), mtx(sign * (len / 2 + .08), .95, 0)]);
    bar(.1, .1, yUp(Lw(.1)) + .02, .022); bar(len + .06, .1, yUp(Lw(len + .06)) + .02, .022);
    for (let lx = .2; lx < len; lx += .12) { bar(lx, .12, yLow(Lw(lx))); if (((lx / .12) | 0) % 2) { g.push([new THREE.ConeGeometry(.022, .08, 6), mtx(sign * lx, yUp(Lw(lx)) + .055, 0)]); bar(lx, yLow(Lw(lx)), yUp(Lw(lx)) + .02); } }
    for (const f of [yLow, yUp]) { const pts = []; for (let i = 0; i <= 16; i++) { const lx = .1 + (len - .04) * i / 16; pts.push(new THREE.Vector3(sign * lx, f(Lw(lx)), 0)); } g.push([new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, .017, 5), null]); }
    for (let lx = .22; lx < len - .05; lx += .225) g.push([new THREE.TorusGeometry(.095, .011, 5, 16), mtx(sign * lx, (yLow(Lw(lx)) + yUp(Lw(lx))) / 2, 0)]);
    for (let lx = .25; lx < len - .1; lx += .3) g.push([new THREE.TorusGeometry(.1, .01, 5, 14), mtx(sign * lx, .53, 0)]);
    for (const y of [.35, 1.6]) g.push([new THREE.CylinderGeometry(.03, .03, .08, 8), mtx(0, y, 0)]);   // hinge barrels
    if (sign < 0) { bar(len + .02, -.02, .45, .014); g.push([new THREE.BoxGeometry(.06, .05, .05), mtx(sign * (len + .02), 1.0, .03)]); }
    const piv = new THREE.Group(); piv.position.set(hx, 0, FZ); piv.add(mergedMesh(g, M.iron)); ctx.scene.add(piv);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(len, 1.6, .12), new THREE.MeshBasicMaterial({ visible: false })); hit.position.set(sign * (len / 2 + .08), .85, 0); piv.add(hit); return piv;
  };
  const leafL = gateLeaf(1), leafR = gateLeaf(-1), gateC = k.segC(GA + .1, FZ, GB - .1, FZ, .07);
  // tall privacy fence east of the gate (brick base pier at the corner), and wood fences round the rest of the lot
  k.bx(GB + .08, 0, FZ - .22, GB + .58, .55, FZ + .22, M.brick); k.bx(GB + .05, .55, FZ - .25, GB + .61, .6, FZ + .25, M.concrete); k.rectC(GB + .08, FZ - .22, GB + .58, FZ + .22);
  const woodFence = (xa, za, xb, zb, h = 1.9) => { const dx = xb - xa, dz = zb - za, len = Math.hypot(dx, dz), ry = -Math.atan2(dz, dx), cx = (xa + xb) / 2, cz = (za + zb) / 2, nx = -dz / len, nz = dx / len;
    k.add(new THREE.BoxGeometry(len, h, .02), M.fence, { matrix: mtx(cx, h / 2 + .03, cz, ry) });
    for (const y of [.35, h - .3]) k.add(new THREE.BoxGeometry(len, .09, .04), M.fence, { matrix: mtx(cx - nx * .04, y, cz - nz * .04, ry) });
    const n = Math.max(1, Math.round(len / 2.4)); for (let i = 0; i <= n; i++) { const t = i / n; k.add(new THREE.BoxGeometry(.09, h + .08, .09), M.fence, { matrix: mtx(xa + dx * t - nx * .07, (h + .08) / 2, za + dz * t - nz * .07, ry) }); }
    k.segC(xa, za, xb, zb, .08); NG(Math.min(xa, xb) - .15, Math.min(za, zb) - .15, Math.max(xa, xb) + .15, Math.max(za, zb) + .15); };
  woodFence(GB + .58, FZ, S.LOT_E, FZ); woodFence(S.LOT_E, FZ, S.LOT_E, S.LOT_BACK); woodFence(S.LOT_E, S.LOT_BACK, S.LOT_W, S.LOT_BACK, 1.8); woodFence(S.LOT_W, S.LOT_BACK, S.LOT_W, -.2, 1.8);

  // ---- utility pole at the fence line, crossarm, insulators, a transformer, wires along the street + a drop to the house
  const POLE = { x: 2.65, z: .55, h: 10.6 };
  const pole = (x, z, h, xf = false) => { k.cyl(x, 0, z, .17, .12, h, M.pole, 12); k.bx(x - .055, h - .55, z - 1.1, x + .055, h - .42, z + 1.1, M.pole);
    for (const dz of [-.95, -.35, .35, .95]) { k.cyl(x, h - .42, z + dz, .035, .03, .06, M.galv, 8); k.add(lathe([[.03, 0], [.05, .02], [.04, .05], [.055, .07], [.03, .12]], 10), M.white, { matrix: mtx(x, h - .36, z + dz), uv: false }); }
    for (const dz of [-.7, .7]) k.beam(new THREE.Vector3(x, h - 1.1, z), new THREE.Vector3(x, h - .5, z + dz * .9), .03, .03, M.galv);
    if (xf) { k.cyl(x - .32, h - 2.6, z, .23, .23, .8, M.galv, 16); k.cyl(x - .32, h - 1.8, z, .23, .2, .06, M.galv, 16); k.bx(x - .15, h - 2.3, z - .05, x - .05, h - 2.1, z + .05, M.galv); }
    k.bx(x - .06, 2.4, z + .1, x + .06, 2.52, z + .17, M.galv); k.circC(x, z, .2); };
  pole(POLE.x, POLE.z, POLE.h, true); pole(POLE.x - 42, POLE.z, POLE.h); pole(POLE.x + 42, POLE.z, POLE.h);
  { const wm = new THREE.LineBasicMaterial({ color: 0x141414 }); const wire = (a, b, sag) => { const pts = []; for (let i = 0; i <= 28; i++) { const t = i / 28; pts.push(new THREE.Vector3().lerpVectors(a, b, t).add(new THREE.Vector3(0, -sag * 4 * t * (1 - t), 0))); } ctx.scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wm)); };
    for (const px of [POLE.x - 42, POLE.x]) for (const dz of [-.95, -.35, .95]) wire(new THREE.Vector3(px, POLE.h - .3, POLE.z + dz), new THREE.Vector3(px + 42, POLE.h - .3, POLE.z + dz), 1.1);
    for (const px of [POLE.x - 42, POLE.x]) for (const y of [POLE.h - 2.9, POLE.h - 3.3]) wire(new THREE.Vector3(px, y, POLE.z), new THREE.Vector3(px + 42, y, POLE.z), .9);
    wire(new THREE.Vector3(POLE.x - .3, POLE.h - 2.0, POLE.z), new THREE.Vector3(WING.x1 + .07, H.eave + .5, -10.4), .55);
    wire(new THREE.Vector3(POLE.x, POLE.h - 2.9, POLE.z), new THREE.Vector3(-30, POLE.h - 2.9 - .6, POLE.z), .8); }

  // ---- no-parking sign (photo) + corner street signs at Bank St + a storm drain already placed above
  const npTex = canvas(128); { const g = npTex.getContext('2d'); g.fillStyle = '#f7f7f2'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#c21d1d'; g.lineWidth = 9; g.beginPath(); g.arc(64, 64, 46, 0, 7); g.stroke(); g.fillStyle = '#111'; g.font = 'bold 64px Arial'; g.textAlign = 'center'; g.fillText('P', 64, 86); g.beginPath(); g.moveTo(32, 32); g.lineTo(96, 96); g.stroke(); }
  { const x = -10.2, z = 3.75; k.cyl(x, 0, z, .025, .025, 2.35, M.galv, 6); k.circC(x, z, .06); const s = new THREE.Mesh(new THREE.BoxGeometry(.42, .42, .01), [M.galv, M.galv, M.galv, M.galv, new THREE.MeshStandardMaterial({ map: tex(npTex), roughness: .5 }), M.galv]); s.position.set(x, 2.08, z + .03); s.castShadow = true; ctx.scene.add(s); }
  const signMat = t => { const c = canvas(256, 56), g = c.getContext('2d'); g.fillStyle = '#1f5a34'; g.fillRect(0, 0, 256, 56); g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(4, 4, 248, 48); g.fillStyle = '#fff'; g.font = 'bold 34px Arial'; g.textAlign = 'center'; g.fillText(t, 128, 40); return new THREE.MeshStandardMaterial({ map: tex(c), roughness: .5 }); };
  { const x = S.BANK_X + 6.6, z = 3.6; k.cyl(x, 0, z, .035, .035, 3.0, M.galv, 8); k.circC(x, z, .07); const a = signMat('CLEMENTS ST'), b = signMat('BANK ST');
    const s1 = new THREE.Mesh(new THREE.BoxGeometry(.9, .2, .02), [M.galv, M.galv, M.galv, M.galv, a, a]); s1.position.set(x, 2.95, z); ctx.scene.add(s1);
    const s2 = new THREE.Mesh(new THREE.BoxGeometry(.9, .2, .02), [M.galv, M.galv, M.galv, M.galv, b, b]); s2.position.set(x, 2.72, z); s2.rotation.y = Math.PI / 2; ctx.scene.add(s2); }

  // ---- detached garage at the back of the drive
  { const g = { x0: 2.0, x1: 8.4, z0: -21.6, z1: -28.2, eave: 2.8, ridge: 4.5 };
    k.bx(g.x0, .1, g.z1, g.x1, g.eave, g.z0, M.siding); k.bx(g.x0 - .05, 0, g.z1 - .05, g.x1 + .05, .12, g.z0 + .05, M.concrete); k.rectC(g.x0, g.z1, g.x1, g.z0); NG(g.x0 - .2, g.z1 - .2, g.x1 + .2, g.z0 + .2);
    gableRoof(k, M, { x0: g.x0, x1: g.x1, z0: g.z0, z1: g.z1, eave: g.eave, ridge: g.ridge, over: .3 });
    const f = k.frame(5.2, 0, g.z0, 0), dw = 4.4, dh = 2.25;
    f(-dw / 2, .12, .005, dw / 2, dh, .035, M.garageDoor); for (let i = 1; i < 4; i++) f(-dw / 2, .12 + i * (dh - .12) / 4 - .012, .035, dw / 2, .12 + i * (dh - .12) / 4 + .012, .045, M.trim);
    for (let i = 0; i < 4; i++) { const u = -dw / 2 + dw * (i + .5) / 4; for (let j = 0; j < 4; j++) { if (j === 3) { f.geo(new THREE.PlaneGeometry(.7, .3), M.crawl, mtx(u, .12 + 3.5 * (dh - .12) / 4, .037)); f.geo(new THREE.PlaneGeometry(.7, .3), M.glass, mtx(u, .12 + 3.5 * (dh - .12) / 4, .045)); }
      else f(u - .42, .12 + (j + .2) * (dh - .12) / 4, .035, u + .42, .12 + (j + .8) * (dh - .12) / 4, .05, M.garageDoor); } }
    f(-dw / 2 - .12, 0, 0, -dw / 2, dh + .02, .09, M.trim); f(dw / 2, 0, 0, dw / 2 + .12, dh + .02, .09, M.trim); f(-dw / 2 - .14, dh, 0, dw / 2 + .14, dh + .16, .09, M.trim);
    for (const x of [g.x0, g.x1]) for (const z of [g.z0, g.z1]) k.bx(x - .06, .1, z - .06, x + .06, g.eave, z + .06, M.trim);
    dhWindow(k, M, { x: g.x1, z: -24.9, y: 1.0, w: .7, h: 1.0, face: 'x', crown: false, simple: true }); }

  // ---- picnic table on the back lawn (photo)
  { const x = 17.7, z = -10.4; for (let i = 0; i < 5; i++) k.bx(x - .95, .72, z - .4 + i * .165, x + .95, .77, z - .4 + i * .165 + .14, M.fence);
    for (const dz of [-.66, .66]) for (let i = 0; i < 2; i++) k.bx(x - .95, .42, z + dz - .14 + i * .145, x + .95, .46, z + dz - .14 + i * .145 + .13, M.fence);
    for (const dx of [-.7, .7]) for (const s of [-1, 1]) k.add(new THREE.BoxGeometry(.08, .86, .1), M.fence, { matrix: mtx(x + dx, .4, z + s * .3, 0, s * .45) });
    k.rectC(x - .97, z - .85, x + .97, z + .85); }

  // ---- the houses around it
  // west neighbour (corner lot), from the photo: two storeys, white siding, blue trim, front gable
  genericHouse(ctx, { x: -20.5, z: -6.4, w: 10, d: 12.6, storeys: 2, facing: 'z', siding: M.sidingTint[0], trim: M.blue, porch: true, seed: 3 });
  // filler: houses down the block and across the street (generic, so the street isn't empty; not the real ones)
  seed(77);
  const across = [-58, -44, -15, 2.5, 19, 36, 53, 70];
  for (const x of across) genericHouse(ctx, { x, z: 21.5 + R(0, 2.5), w: R(8, 11), d: R(10, 14), storeys: rnd() < .45 ? 2 : 1, facing: '-z', siding: M.sidingTint[(rnd() * 6) | 0], trim: M.trimTint[(rnd() * 6) | 0], porch: rnd() < .8, seed: (rnd() * 1e5) | 0 });
  for (const x of [29, 47, 64]) genericHouse(ctx, { x, z: -6.5 - R(0, 2), w: R(8, 10.5), d: R(11, 14), storeys: rnd() < .5 ? 2 : 1, facing: 'z', siding: M.sidingTint[(rnd() * 6) | 0], trim: M.trimTint[(rnd() * 6) | 0], porch: true, seed: (rnd() * 1e5) | 0 });
  for (const x of [-48, -64]) genericHouse(ctx, { x, z: -6.5, w: R(8, 10), d: 12, storeys: rnd() < .5 ? 2 : 1, facing: 'z', siding: M.sidingTint[(rnd() * 6) | 0], trim: M.trimTint[(rnd() * 6) | 0], porch: true, seed: (rnd() * 1e5) | 0 });

  // ---- west side yard (photo, 2026): a cross fence from the house to the west fence closes off the back, with a wood gate
  //      that has a little see-through window in it
  const XG0 = -8.45, XG1 = H.x0 - .05, ZG = -12.7;
  woodFence(S.LOT_W, ZG, XG0 - .05, ZG);
  const bgate = new THREE.Group(); bgate.position.set(XG0, 0, ZG); ctx.scene.add(bgate);
  { const L = XG1 - XG0, mk = (w, h, d, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; bgate.add(o); };
    mk(L, .78, .025, L / 2, .42, 0, M.fence); mk(L, .62, .025, L / 2, 1.62, 0, M.fence); mk(.45, .3, .025, .3, 1.16, 0, M.fence); mk(L - .95, .3, .025, L / 2 + .5, 1.16, 0, M.fence);
    for (const y of [.3, 1.0, 1.6]) mk(L, .09, .045, L / 2, y, -.035, M.fence); mk(.09, 1.9, .05, .05, .98, -.035, M.fence); mk(.09, 1.9, .05, L - .05, .98, -.035, M.fence);
    mk(.1, 2.0, .1, -.06, 1.0, 0, M.fence); }
  k.bx(XG1 - .02, 0, ZG - .05, XG1 + .05, 2.0, ZG + .05, M.fence);
  const bgC = k.segC(XG0, ZG, XG1, ZG, .07); let bgOpen = false, bT = 0;
  ctx.thing('back_gate', 'Side yard gate', bgate, { verb: () => bgOpen ? 'Close' : 'Open', isOn: () => bgOpen, toggle() { bgOpen = !bgOpen; ctx.sfx.latch(); } });
  ctx.anims.push(dt => { const t = bgOpen ? 1 : 0, n = bT + (t - bT) * Math.min(1, dt * 3.5); bT = Math.abs(n - t) < .002 ? t : n; bgate.rotation.y = -bT * 1.45; bgC.active = bT < .15; return Math.abs(bT - t) > .002; });

  // ---- interactables: gates
  let pgOpen = false, gateOpen = false, gT = 0, pT = 0;
  ctx.thing('front_gate', 'Front gate', pgate, { verb: () => pgOpen ? 'Close' : 'Open', isOn: () => pgOpen, toggle() { pgOpen = !pgOpen; ctx.sfx.latch(); } });
  ctx.thing('driveway_gate', 'Driveway gate', leafL, { verb: () => gateOpen ? 'Close' : 'Open', isOn: () => gateOpen, toggle() { gateOpen = !gateOpen; ctx.sfx.ironGate(); } });
  leafR.traverse(o => { if (o.isMesh) { o.userData.thing = 'driveway_gate'; ctx.pickables.push(o); } });
  ctx.anims.push(dt => { let moving = false; const e = (c, t) => { const n = c + (t - c) * Math.min(1, dt * 3.5); if (Math.abs(n - t) > .002) moving = true; return Math.abs(n - t) < .002 ? t : n; };
    gT = e(gT, gateOpen ? 1 : 0); leafL.rotation.y = gT * 1.4; leafR.rotation.y = -gT * 1.4; gateC.active = gT < .15;
    pT = e(pT, pgOpen ? 1 : 0); pgate.rotation.y = pT * 1.5; pgC.active = pT < .15; return moving; });
}

// ------------------------------------------------------------ a generic old Lake Charles house (for the filler + the neighbour)
// x = centre of the front, z = front wall line, facing = which way the front faces ('z' = south, '-z' = north)
export function genericHouse(ctx, { x, z, w, d, storeys = 1, facing = 'z', siding, trim, porch = true, seed: sd = 1 }) {
  const { k, M } = ctx; seed(sd); const ry = FACE[facing], f = k.frame(x, 0, z, ry), PF = .6, wallH = storeys === 2 ? 5.9 : 3.3, rise = w * R(.42, .6), ridge = wallH + rise;
  // body: local u across the front, s = out of the front (toward the street), back at s = -d
  f(-w / 2, 0, -d, w / 2, PF, 0, M.crawl); f(-w / 2, PF, -d, w / 2, wallH, 0, siding);
  for (const u of [-w / 2 + .1, w / 2 - .1]) for (const s of [-.1, -d / 2, -d + .1]) f(u - .18, 0, s - .18, u + .18, PF, s + .18, M.brick);
  for (const u of [-w / 2, w / 2]) f(u - .07, PF, -.07, u + .07, wallH, .02, trim); f(-w / 2 - .02, wallH - .25, -.02, w / 2 + .02, wallH, .03, trim);
  // front gable roof (ridge runs front to back), built in the local frame
  const ov = .35, slope = rise / (w / 2), ya = wallH - ov * slope, poly = (pts, mat, uvFn) => { const pos = [], uvs = []; for (let i = 1; i < pts.length - 1; i++) for (const p of [pts[0], pts[i], pts[i + 1]]) { pos.push(...p); uvs.push(...uvFn(p)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.computeVertexNormals(); f.geo(g, mat, new THREE.Matrix4(), { uv: false }); };
  const ua = -w / 2 - ov, ub = w / 2 + ov, sa = ov, sb = -d - ov;
  poly([[ua, ya, sa], [0, ridge, sa], [0, ridge, sb], [ua, ya, sb]], M.shingle, p => [p[2], Math.hypot(p[0] - ua, p[1] - ya)]);
  poly([[ub, ya, sb], [0, ridge, sb], [0, ridge, sa], [ub, ya, sa]], M.shingle, p => [-p[2], Math.hypot(p[0] - ub, p[1] - ya)]);
  poly([[ua, ya - .08, sb], [0, ridge - .08, sb], [0, ridge - .08, sa], [ua, ya - .08, sa]], M.ceiling, p => [p[2], p[1]]);
  poly([[ub, ya - .08, sa], [0, ridge - .08, sa], [0, ridge - .08, sb], [ub, ya - .08, sb]], M.ceiling, p => [p[2], p[1]]);
  poly([[-w / 2, wallH, 0], [w / 2, wallH, 0], [0, ridge - .05, 0]], siding, p => [p[0], p[1]]); poly([[w / 2, wallH, -d], [-w / 2, wallH, -d], [0, ridge - .05, -d]], siding, p => [-p[0], p[1]]);
  for (const [p, q] of [[[ua, ya], [0, ridge]], [[0, ridge], [ub, ya]]]) { const a = f.point(p[0], p[1] - .1, sa + .02), b = f.point(q[0], q[1] - .1, sa + .02); k.beam(a, b, .06, .24, trim); }
  for (const u of [ua, ub]) f(u - .03, ya - .22, sb, u + .03, ya + .02, sa, trim);
  // windows: front (both floors), sides; positions in world via the frame
  const win = (u, v, s, face2, ww = .85, hh = 1.6) => { const p = f.point(u, v, s); dhWindow(k, M, { x: p.x, y: p.y, z: p.z, face: face2, w: ww, h: hh, simple: true, shutters: rnd() < .4, trim: M.trim, shutterMat: trim }); };
  const fr = { z: 'z', '-z': '-z', x: 'x', '-x': '-x' }[facing], sideR = { z: 'x', '-z': '-x', x: '-z', '-x': 'z' }[facing], sideL = { z: '-x', '-z': 'x', x: 'z', '-x': '-z' }[facing];
  const doorU = R(-w * .15, w * .15);
  for (const u of [-w * .32, w * .32]) win(u, PF + .75, 0, fr);
  if (storeys === 2) for (const u of [-w * .3, 0, w * .3]) win(u, 3.75, 0, fr, .8, 1.45); else win(0, wallH + .5, 0, fr, .7, .9);
  for (const s of [-d * .25, -d * .7]) { win(w / 2, PF + .75, s, sideR); win(-w / 2, PF + .75, s, sideL); if (storeys === 2) { win(w / 2, 3.75, s, sideR, .8, 1.45); win(-w / 2, 3.75, s, sideL, .8, 1.45); } }
  // front door
  f(doorU - .45, PF, .005, doorU + .45, PF + 2.1, .04, trim); f(doorU - .57, PF, 0, doorU - .45, PF + 2.22, .09, M.trim); f(doorU + .45, PF, 0, doorU + .57, PF + 2.22, .09, M.trim); f(doorU - .6, PF + 2.1, 0, doorU + .6, PF + 2.3, .09, M.trim);
  // porch: floor, square posts, shed roof, steps
  if (porch) { const pd = 2.4, ph = 3.0;
    f(-w / 2 - .1, PF - .1, 0, w / 2 + .1, PF, pd, M.floor); f(-w / 2 - .1, 0, pd - .03, w / 2 + .1, PF - .1, pd, M.lattice);
    for (const u of [-w / 2, -w / 6, w / 6, w / 2]) { f(u - .07, PF, pd - .2, u + .07, ph, pd - .06, M.trim); }
    f(-w / 2 - .15, ph, -.05, w / 2 + .15, ph + .25, pd + .1, trim); f(-w / 2 - .2, ph + .25, -.05, w / 2 + .2, ph + .3, pd + .25, M.shingle);
    for (let i = 0; i < 3; i++) f(doorU - .7, (PF / 3) * i, pd + .3 * (2 - i), doorU + .7, (PF / 3) * (i + 1), pd + .3 * (3 - i), M.concrete); }
  // collider in world space
  const c = [[-w / 2 - .1, -d], [w / 2 + .1, -d], [w / 2 + .1, porch ? 2.4 : 0], [-w / 2 - .1, porch ? 2.4 : 0]].map(([u, s]) => f.point(u, 0, s));
  const xs = c.map(p => p.x), zs = c.map(p => p.z); k.rectC(Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)); ctx.noGrass.push([Math.min(...xs) - .3, Math.min(...zs) - .3, Math.max(...xs) + .3, Math.max(...zs) + .3]);
}
