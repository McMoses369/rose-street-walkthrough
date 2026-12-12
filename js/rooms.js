// Part 6b: the rooms behind the living room's three doors — closet, hallway, kitchen, bathroom and the bedrooms.
// Built from the room boxes and doorways in the Layout editor (📐), so moving a box there and pressing
// "Build it" moves the room here. Every wall gets the doorways that sit on it; the living room's own
// doors (Door 1-3) always open into whatever room is behind them. Furniture is simple and provisional:
// beds, a kitchen run, a tub and so on, placed against the wall with the most room, away from doorways.
// Nothing in the living room is touched; the little 1.5 m halls behind the three doors are hidden only
// when a room covers them.
import { FIXED, FIXED_DOORS, outAt } from './layout.js';
import { labelTexture } from './exterior-tex.js';

export default function initRooms(ctx) {
  const ext = ctx.exterior; if (!ext) return null;
  const { THREE, isMobile } = ctx, LAY = ext.LAY;
  if (!LAY.buildRooms || !LAY.rooms.length) return null;

  const H = 2.63, T = 0.05, SHELL = 0.32;            // ceiling, wall half (each room builds its own skin), outer wall depth
  const root = new THREE.Group(); root.name = 'Rooms'; ctx.scene.add(root);
  const M = o => new THREE.MeshStandardMaterial({ roughness: 0.85, ...o });
  const geoBox = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const add = (geo, mat, p = {}, parent = root) => { const m = new THREE.Mesh(geo, mat); m.position.set(p.x || 0, p.y || 0, p.z || 0); if (p.ry) m.rotation.y = p.ry; if (p.rx) m.rotation.x = p.rx; if (p.rz) m.rotation.z = p.rz; m.castShadow = false; m.receiveShadow = !isMobile && p.recv !== false; parent.add(m); return m; };
  const box = (w, h, d, mat, p, parent) => add(geoBox(w, h, d), mat, p, parent);

  // ---------------------------------------------------------------- materials
  let wood = null, trim = null, ceilM = null;
  ctx.world.traverse(o => { if (!o.isMesh) return; const m = [].concat(o.material)[0];
    if (!wood && /WoodFloor/.test(o.name)) wood = m; if (!trim && /WhiteTrim/.test(o.name)) trim = m; if (!ceilM && /Ceiling/.test(o.name)) ceilM = m; });
  const tiled = (src, fallback) => { const m = src ? src.clone() : M(fallback); if (m.map) { m.map = m.map.clone(); m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping; m.map.needsUpdate = true; } return m; };
  const woodM = tiled(wood, { color: 0x9a6a3e }), trimM = trim || M({ color: 0xf2efe6, roughness: 0.5 }), ceilingM = M({ color: 0xf1ede5, roughness: 1 });   // flat white paint
  const canvasTex = (w, h, draw, rep = 1) => { const t = labelTexture(THREE, w, h, draw); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.userData.rep = rep; return t; };
  const carpetTex = canvasTex(128, 128, (x, w, h) => { x.fillStyle = '#8b8378'; x.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { const v = 110 + Math.random() * 60 | 0; x.fillStyle = `rgba(${v},${v - 6},${v - 14},.5)`; x.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5); } }, 0.6);
  const tileTex = canvasTex(128, 128, (x, w, h) => { x.fillStyle = '#d9d4c8'; x.fillRect(0, 0, w, h); x.fillStyle = '#b9b2a4'; x.fillRect(0, 0, w / 2, h / 2); x.fillRect(w / 2, h / 2, w / 2, h / 2); x.strokeStyle = 'rgba(80,70,60,.35)'; x.lineWidth = 2; x.strokeRect(0, 0, w, h); x.strokeRect(0, 0, w / 2, h / 2); }, 0.6);
  const carpetM = M({ map: carpetTex, roughness: 1 }), tileM = M({ map: tileTex, roughness: 0.55 });
  const paint = { bed: [0xb9c6cf, 0xd6c7a8, 0xc3b5c9, 0xc9d3b8], hall: 0xd8cbb2, closet: 0xd2c6ae, kitchen: 0xe3d8a6, bath: 0xb8d3cf, other: 0xd5cab5 };
  const kindOf = n => /bed/i.test(n) ? 'bed' : /hall/i.test(n) ? 'hall' : /closet/i.test(n) ? 'closet' : /kitchen/i.test(n) ? 'kitchen' : /bath/i.test(n) ? 'bath' : 'other';
  const floorFor = k => k === 'bed' ? carpetM : (k === 'kitchen' || k === 'bath') ? tileM : woodM;
  // floor plane whose UVs are in meters, so one shared texture tiles evenly on every room
  const floorGeo = (w, d, mat) => { const g = new THREE.PlaneGeometry(w, d); const rep = mat.map && mat.map.userData.rep ? mat.map.userData.rep : 1.2; const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / rep, uv.getY(i) * d / rep); return g; };

  // ---------------------------------------------------------------- which part of each room box can be built
  const xMin = LAY.houseX0 + SHELL, xMax = FIXED.interiorX0, zMin = FIXED.back + SHELL;
  // Under the main roof the ceiling is 2.63 m up to about z 3.85. A wall part that stands out past the roof overhang has
  // the roof carried out over it, so rooms there run to that wall and get a lower ceiling (a bulkhead) in the front strip.
  const ZB = 3.85, EAVE_Z = FIXED.front + FIXED.eaveOv, EAVE_Y = 2.607;
  const bandH = z => Math.min(H, EAVE_Y - 0.1 - Math.max(0, z - EAVE_Z) * 0.12 - 0.04);
  const frontZ = (x0, x1) => { let z = 99; for (let x = x0; x <= x1 + 1e-6; x += 0.25) { const o = outAt(LAY, Math.min(x, x1)); z = Math.min(z, o > FIXED.eaveOv - 0.02 ? FIXED.front + o - SHELL : FIXED.inner); } return z; };
  const rooms = [];
  LAY.rooms.forEach((r, i) => {
    if ((r.x0 + r.x1) / 2 > xMax) return;                           // that's the living room side
    const x0 = Math.max(r.x0, xMin), x1 = Math.min(r.x1, xMax), z0 = Math.max(r.z0, zMin), z1 = Math.min(r.z1, frontZ(x0, x1));
    if (x1 - x0 < 0.6 || z1 - z0 < 0.6) return;
    rooms.push({ i, name: r.name, kind: kindOf(r.name), x0, x1, z0, z1, shellX0: x0 <= xMin + 0.01, shellZ0: z0 <= zMin + 0.01, shellZ1: Math.abs(z1 - frontZ(x0, x1)) < 0.01 });
  });
  if (!rooms.length) return null;
  let bedN = 0; rooms.forEach(r => { r.paint = r.kind === 'bed' ? paint.bed[bedN++ % paint.bed.length] : paint[r.kind]; });

  // the four walls of a room as edges; u runs along each edge so that a thing built facing +z sits with its back on the wall
  function edges(r) {
    return [
      { side: 'z0', len: r.x1 - r.x0, at: u => [r.x0 + u, r.z0], ry: 0, line: r.z0, axis: 'z', lo: r.x0, hi: r.x1, toU: c => c - r.x0 },
      { side: 'x1', len: r.z1 - r.z0, at: u => [r.x1, r.z0 + u], ry: -Math.PI / 2, line: r.x1, axis: 'x', lo: r.z0, hi: r.z1, toU: c => c - r.z0 },
      { side: 'z1', len: r.x1 - r.x0, at: u => [r.x1 - u, r.z1], ry: Math.PI, line: r.z1, axis: 'z', lo: r.x0, hi: r.x1, toU: c => r.x1 - c },
      { side: 'x0', len: r.z1 - r.z0, at: u => [r.x0, r.z1 - u], ry: Math.PI / 2, line: r.x0, axis: 'x', lo: r.z0, hi: r.z1, toU: c => r.z1 - c },
    ];
  }
  const allDoors = [...LAY.doors, ...FIXED_DOORS];
  function openingsOn(e) {   // doorways on this edge, as [u0, u1]
    const out = [];
    for (const d of allDoors) {
      const along = e.axis === 'z' ? d.x : d.z, across = e.axis === 'z' ? d.z : d.x;
      if (Math.abs(across - e.line) > 0.3 || along < e.lo + 0.1 || along > e.hi - 0.1) continue;
      const a = e.toU(along - d.w / 2), b = e.toU(along + d.w / 2);
      out.push([Math.max(0.06, Math.min(a, b)), Math.min(e.len - 0.06, Math.max(a, b))]);
    }
    return out.filter(o => o[1] - o[0] > 0.3).sort((a, b) => a[0] - b[0]);
  }
  // windows of the outer walls (they match the blind windows the outside of the house shows)
  function windowsOn(r, e) {
    const out = [];
    if (e.side === 'z1' && r.shellZ1) for (const x of LAY.wingWindows) if (x > r.x0 + 0.5 && x < r.x1 - 0.5) out.push(e.toU(x));
    if (e.side === 'x0' && r.shellX0) for (const z of [-1.85, 1.65]) if (z > r.z0 + 0.5 && z < r.z1 - 0.5) out.push(e.toU(z));
    if (e.side === 'z0' && r.shellZ0) for (const x of [-7.55]) if (x > r.x0 + 0.5 && x < r.x1 - 0.5) out.push(e.toU(x));
    return out;
  }

  const woodDark = M({ color: 0x5a3a24, roughness: 0.7 }), woodMid = M({ color: 0x8a5f3c, roughness: 0.7 }), white = M({ color: 0xf1efe9, roughness: 0.5 }), steel = M({ color: 0xc9ccd0, metalness: 0.6, roughness: 0.35 }), black = M({ color: 0x1d1d1f, roughness: 0.5 });
  const bedColors = [0x3e5a8a, 0x8a3e4a, 0x4f7a52, 0x6a4f8a];
  // ---------------------------------------------------------------- build each room
  const blindTex = labelTexture(THREE, 64, 128, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#dfe9f2'); g.addColorStop(1, '#f6efe0'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(255,255,255,.85)'; for (let y = 0; y < h * 0.55; y += 6) x.fillRect(0, y, w, 4); x.fillStyle = 'rgba(120,110,95,.25)'; for (let y = 4; y < h * 0.55; y += 6) x.fillRect(0, y, w, 1); });
  const glassM = M({ map: blindTex, emissive: 0xffffff, emissiveMap: blindTex, emissiveIntensity: 0.55, roughness: 0.3 });
  const curtainTex = labelTexture(THREE, 64, 128, (x, w, h) => { const g = x.createLinearGradient(0, 0, w, 0); for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, i % 2 ? '#7d5a44' : '#a07a5c'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
  const curtainM = M({ map: curtainTex, roughness: 1 });
  const fixtureM = M({ color: 0xfff6e2, emissive: 0xfff0d0, emissiveIntensity: 1.2, roughness: 0.4 });
  const wallMats = new Map(); const wallMat = c => { if (!wallMats.has(c)) wallMats.set(c, M({ color: c, roughness: 0.92 })); return wallMats.get(c); };

  const roomWins = [];
  for (const r of rooms) {
    const g = new THREE.Group(); g.name = 'Room_' + r.name.replace(/\W+/g, '_'); root.add(g); r.g = g;
    const w = r.x1 - r.x0, d = r.z1 - r.z0, cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2, wm = wallMat(r.paint);
    const fm = floorFor(r.kind); add(floorGeo(w, d, fm), fm, { x: cx, y: 0.002, z: cz, rx: -Math.PI / 2 }, g);
    const zM = Math.min(r.z1, ZB), hb = r.z1 > ZB ? bandH(r.z1) : H; r.hb = hb;
    add(new THREE.PlaneGeometry(w, zM - r.z0), ceilingM, { x: cx, y: H - 0.005, z: (r.z0 + zM) / 2, rx: Math.PI / 2, recv: false }, g);
    if (r.z1 > ZB) {   // the lower ceiling in the front strip + the bulkhead face where it steps down
      add(new THREE.PlaneGeometry(w, r.z1 - ZB), ceilingM, { x: cx, y: hb - 0.005, z: (ZB + r.z1) / 2, rx: Math.PI / 2, recv: false }, g);
      add(new THREE.PlaneGeometry(w, H - hb), wallMat(0xece6d8), { x: cx, y: (H + hb) / 2, z: ZB, ry: Math.PI, recv: false }, g);
    }
    add(new THREE.CylinderGeometry(0.17, 0.2, 0.06, 16), fixtureM, { x: cx, y: H - 0.04, z: (r.z0 + zM) / 2, recv: false }, g);   // ceiling light
    r.edges = edges(r);
    for (const e of r.edges) {
      const ops = openingsOn(e); e.ops = ops; e.wins = windowsOn(r, e);
      const piece = (u0, u1, y0, y1) => { if (u1 - u0 < 0.01) return;
        // in the front strip the wall stops at the lower ceiling: split a side wall where the strip starts
        if (r.z1 > ZB) { const za = e.at(u0)[1], zb = e.at(u1)[1];
          if (e.side === 'z1') { y1 = Math.min(y1, hb); if (y1 - y0 < 0.01) return; }
          else if (e.axis === 'x' && (za - ZB) * (zb - ZB) < 0) { const um = u0 + (u1 - u0) * (ZB - za) / (zb - za); piece(u0, um, y0, y1); piece(um, u1, y0, y1); return; }
          else if (e.axis === 'x' && Math.min(za, zb) >= ZB - 1e-6) { y1 = Math.min(y1, hb); if (y1 - y0 < 0.01) return; } }
        const [ax, az] = e.at((u0 + u1) / 2);
        const gx = ax + Math.sin(e.ry) * T / 2, gz = az + Math.cos(e.ry) * T / 2;   // pushed half a skin into the room
        box(u1 - u0, y1 - y0, T, wm, { x: gx, y: (y0 + y1) / 2, z: gz, ry: e.ry }, g); };
      let u = 0; const solids = [];
      for (const [a, b] of ops) { solids.push([u, a]); piece(a, b, 2.05, H); u = b; } solids.push([u, e.len]);
      for (const [a, b] of solids) { piece(a, b, 0, H);
        // baseboard + a collider for the solid part of the wall
        if (b - a > 0.02) { const [ax, az] = e.at((a + b) / 2); box(b - a, 0.09, 0.015, trimM, { x: ax + Math.sin(e.ry) * (T + 0.008), y: 0.045, z: az + Math.cos(e.ry) * (T + 0.008), ry: e.ry, recv: false }, g);
          const [p0x, p0z] = e.at(a), [p1x, p1z] = e.at(b), nx = Math.sin(e.ry) * T, nz = Math.cos(e.ry) * T;
          ctx.addCollider('room_' + r.i + '_' + e.side + '_' + a.toFixed(2), [[p0x, p0z], [p1x, p1z], [p1x + nx, p1z + nz], [p0x + nx, p0z + nz]]); } }
      // door casing around each doorway
      for (const [a, b] of ops) { for (const uu of [a, b]) { const [ax, az] = e.at(uu); box(0.06, 2.08, 0.02, trimM, { x: ax + Math.sin(e.ry) * (T + 0.01), y: 1.04, z: az + Math.cos(e.ry) * (T + 0.01), ry: e.ry, recv: false }, g); }
        const [ax, az] = e.at((a + b) / 2); box(b - a + 0.12, 0.06, 0.02, trimM, { x: ax + Math.sin(e.ry) * (T + 0.01), y: 2.08, z: az + Math.cos(e.ry) * (T + 0.01), ry: e.ry, recv: false }, g); }
      // windows: frame, a bright pane with mini blinds half down, curtains each side
      for (const wu of e.wins) { const W = new THREE.Group(); const [ax, az] = e.at(wu); roomWins.push({ c: new THREE.Vector3(ax + Math.sin(e.ry) * 0.1, 1.53, az + Math.cos(e.ry) * 0.1), w: 0.86, h: 1.06, inward: new THREE.Vector3(Math.sin(e.ry), 0, Math.cos(e.ry)) }); W.position.set(ax + Math.sin(e.ry) * (T + 0.005), 0, az + Math.cos(e.ry) * (T + 0.005)); W.rotation.y = e.ry; g.add(W);
        add(new THREE.PlaneGeometry(0.86, 1.06), glassM, { y: 1.53, recv: false }, W);
        for (const s of [-1, 1]) box(0.05, 1.16, 0.03, trimM, { x: s * 0.455, y: 1.53, z: 0.01, recv: false }, W);
        box(0.96, 0.05, 0.03, trimM, { y: 2.085, z: 0.01, recv: false }, W); box(1.02, 0.04, 0.12, trimM, { y: 0.97, z: 0.05, recv: false }, W);
        box(1.5, 0.02, 0.02, M({ color: 0x3a2c22, metalness: 0.4, roughness: 0.5 }), { y: 2.2, z: 0.07, recv: false }, W);
        for (const s of [-1, 1]) box(0.3, 1.5, 0.03, curtainM, { x: s * 0.6, y: 1.43, z: 0.07, recv: false }, W); }
    }
    furnish(r, g);
  }

  // ---------------------------------------------------------------- furniture (provisional, placed by room name)
  // the longest stretch of wall with no doorway (and, for tall things, no window) in a room
  function bestWall(r, need, avoidWin = true, skip = null) {
    let best = null;
    for (const e of r.edges) { if (e === skip) continue;
      const blocks = [...e.ops.map(([a, b]) => [a - 0.15, b + 0.15]), ...(avoidWin ? e.wins.map(u => [u - 0.62, u + 0.62]) : [])].sort((a, b) => a[0] - b[0]);
      let u = 0.05; const free = []; for (const [a, b] of blocks) { if (a > u) free.push([u, a]); u = Math.max(u, b); } if (e.len - 0.05 > u) free.push([u, e.len - 0.05]);
      for (const [a, b] of free) if (b - a >= need && (!best || b - a > best.b - best.a)) best = { e, a, b }; }
    return best;
  }
  function place(r, spot, u, depthOff, parent) { const G = new THREE.Group(); const [ax, az] = spot.e.at(u); G.position.set(ax + Math.sin(spot.e.ry) * (T + depthOff), 0, az + Math.cos(spot.e.ry) * (T + depthOff)); G.rotation.y = spot.e.ry; parent.add(G); return G; }
  function footprint(r, G, w, d, id) {   // collider for a thing placed with place(): w wide (local x), d deep (local +z)
    G.updateMatrixWorld(true); const pts = [[-w / 2, 0], [w / 2, 0], [w / 2, d], [-w / 2, d]].map(([x, z]) => { const v = new THREE.Vector3(x, 0, z).applyMatrix4(G.matrixWorld); return [v.x, v.z]; });
    ctx.addCollider('room_' + r.i + '_' + id, pts);
  }
  function furnish(r, g) {
    if (r.kind === 'bed') {
      const s = bestWall(r, 1.7); if (!s) return; const bw = Math.min(1.45, s.b - s.a - 0.25), u = (s.a + s.b) / 2;
      const B = place(r, s, u, 0, g), cover = M({ color: bedColors[r.i % bedColors.length], roughness: 0.95 });
      box(bw + 0.08, 1.05, 0.06, woodDark, { y: 0.525, z: 0.03 }, B);                    // headboard
      box(bw, 0.3, 1.95, woodDark, { y: 0.2, z: 1.0 }, B);                                // frame
      box(bw - 0.04, 0.22, 1.9, white, { y: 0.45, z: 1.0 }, B);                           // mattress
      box(bw + 0.02, 0.06, 1.55, cover, { y: 0.58, z: 1.2 }, B);                          // blanket
      for (const sx of [-1, 1]) box(bw / 2 - 0.08, 0.12, 0.38, white, { x: sx * bw / 4, y: 0.62, z: 0.28 }, B);   // pillows
      footprint(r, B, bw + 0.08, 2.0, 'bed');
      if (s.b - s.a > bw + 1.0) { const N = place(r, s, u + bw / 2 + 0.33, 0, g); box(0.45, 0.55, 0.4, woodMid, { y: 0.275, z: 0.2 }, N); box(0.18, 0.25, 0.18, M({ color: 0xe8d8b0, emissive: 0xffe0a0, emissiveIntensity: 0.4 }), { y: 0.72, z: 0.2 }, N); footprint(r, N, 0.45, 0.4, 'stand'); }
      const s2 = bestWall(r, 1.2, true, s.e); if (s2) { const D = place(r, s2, (s2.a + s2.b) / 2, 0, g); box(1.1, 0.85, 0.48, woodMid, { y: 0.425, z: 0.24 }, D); for (let k = 0; k < 3; k++) box(1.02, 0.005, 0.01, woodDark, { y: 0.25 + k * 0.27, z: 0.485 }, D); footprint(r, D, 1.1, 0.48, 'dresser'); }
    }
    if (r.kind === 'kitchen') {
      const s = bestWall(r, 2.0); if (!s) return; const run = Math.min(3.8, s.b - s.a), u0 = s.a + (s.b - s.a - run) / 2;
      const F = place(r, s, u0 + 0.4, 0, g); box(0.78, 1.75, 0.72, white, { y: 0.875, z: 0.36 }, F); box(0.02, 0.5, 0.02, steel, { x: 0.32, y: 1.25, z: 0.73 }, F); box(0.74, 0.008, 0.01, M({ color: 0x999999 }), { y: 1.18, z: 0.725 }, F); footprint(r, F, 0.78, 0.72, 'fridge');
      const cr = run - 0.82, C = place(r, s, u0 + 0.82 + cr / 2, 0, g);
      box(cr, 0.86, 0.6, woodMid, { y: 0.43, z: 0.3 }, C); box(cr + 0.02, 0.04, 0.63, M({ color: 0xe6e0d0, roughness: 0.4 }), { y: 0.88, z: 0.315 }, C);
      box(cr, 0.7, 0.34, woodMid, { y: 1.85, z: 0.17 }, C);                                                       // upper cabinets
      const stoveX = cr / 2 - 0.42; if (cr > 1.3) { box(0.76, 0.9, 0.62, white, { x: stoveX, y: 0.45, z: 0.31 }, C); for (const [bx, bz] of [[-0.18, 0.18], [0.18, 0.18], [-0.18, 0.42], [0.18, 0.42]]) add(new THREE.CylinderGeometry(0.08, 0.08, 0.01, 14), black, { x: stoveX + bx, y: 0.905, z: bz }, C); box(0.76, 0.12, 0.04, white, { x: stoveX, y: 0.98, z: 0.02 }, C); }
      const sinkX = -cr / 2 + Math.min(0.7, cr / 3); box(0.6, 0.02, 0.4, steel, { x: sinkX, y: 0.905, z: 0.3 }, C); add(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 8), steel, { x: sinkX, y: 1.05, z: 0.08 }, C); box(0.02, 0.02, 0.16, steel, { x: sinkX, y: 1.19, z: 0.15 }, C);
      footprint(r, C, cr, 0.63, 'counter');
      const w = r.x1 - r.x0, d = r.z1 - r.z0; if (w > 2.6 && d > 2.6) { const T2 = new THREE.Group(); T2.position.set((r.x0 + r.x1) / 2 + 0.3, 0, (r.z0 + r.z1) / 2 + 0.2); g.add(T2); box(0.9, 0.04, 0.9, woodMid, { y: 0.74 }, T2); add(new THREE.CylinderGeometry(0.04, 0.05, 0.72, 8), woodDark, { y: 0.36 }, T2); for (const sx of [-1, 1]) { box(0.42, 0.04, 0.42, woodDark, { x: sx * 0.62, y: 0.45 }, T2); box(0.04, 0.5, 0.42, woodDark, { x: sx * 0.82, y: 0.7 }, T2); } ctx.addCollider('room_' + r.i + '_table', [[T2.position.x - 0.5, T2.position.z - 0.5], [T2.position.x + 0.5, T2.position.z - 0.5], [T2.position.x + 0.5, T2.position.z + 0.5], [T2.position.x - 0.5, T2.position.z + 0.5]]); }
    }
    if (r.kind === 'bath') {
      const s = bestWall(r, 1.5, false); if (!s) return; const tw = Math.min(1.55, s.b - s.a), TB = place(r, s, s.a + tw / 2, 0, g);
      box(tw, 0.55, 0.76, white, { y: 0.275, z: 0.38 }, TB); box(tw - 0.12, 0.02, 0.6, M({ color: 0xcfe3e8, roughness: 0.2 }), { y: 0.5, z: 0.38 }, TB); box(tw, 1.2, 0.02, tileM, { y: 1.15, z: 0.01 }, TB); footprint(r, TB, tw, 0.76, 'tub');
      if (s.b - s.a > tw + 0.5) { const TO = place(r, s, s.a + tw + 0.3, 0, g); box(0.38, 0.38, 0.2, white, { y: 0.6, z: 0.1 }, TO); add(new THREE.CylinderGeometry(0.19, 0.17, 0.4, 14), white, { y: 0.2, z: 0.42 }, TO); footprint(r, TO, 0.4, 0.62, 'toilet'); }
      const s2 = bestWall(r, 0.8, false, s.e); if (s2) { const V = place(r, s2, (s2.a + s2.b) / 2, 0, g); box(0.75, 0.82, 0.48, woodMid, { y: 0.41, z: 0.24 }, V); box(0.77, 0.03, 0.5, white, { y: 0.835, z: 0.25 }, V); box(0.6, 0.7, 0.02, M({ color: 0xb8c8d0, emissive: 0x9fb2bc, emissiveIntensity: 0.35, metalness: 0.2, roughness: 0.1 }), { y: 1.5, z: 0.01 }, V); footprint(r, V, 0.75, 0.48, 'vanity'); }
    }
    if (r.kind === 'closet') {
      const s = bestWall(r, 0.8); if (!s) return; const len = s.b - s.a - 0.06, Cl = place(r, s, (s.a + s.b) / 2, 0, g);
      box(len, 0.025, 0.4, white, { y: 1.75, z: 0.2 }, Cl); add(new THREE.CylinderGeometry(0.014, 0.014, len, 8), steel, { y: 1.62, z: 0.3, rz: Math.PI / 2 }, Cl);
      const cols = [0x2b3d5c, 0x8a2c2c, 0xd9d2c0, 0x3a3a3a, 0x6b4f2e, 0x4a6b4a]; const n = Math.floor(len / 0.11);
      for (let k = 0; k < n; k++) box(0.05, 0.85 + (k % 3) * 0.12, 0.42, M({ color: cols[k % cols.length], roughness: 1 }), { x: -len / 2 + 0.08 + k * 0.11, y: 1.6 - (0.85 + (k % 3) * 0.12) / 2, z: 0.3 }, Cl);
      for (let k = 0; k < Math.min(4, Math.floor(len / 0.4)); k++) box(0.34, 0.24, 0.3, M({ color: 0xb08a5a, roughness: 1 }), { x: -len / 2 + 0.25 + k * 0.4, y: 1.9, z: 0.18 }, Cl);
      footprint(r, Cl, len, 0.45, 'clothes');
    }
  }

  // ---------------------------------------------------------------- replace the little halls the rooms now cover
  const inRoom = (x, z) => rooms.find(r => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1);
  for (const fd of FIXED_DOORS) {
    if (!inRoom(-6.1, fd.z)) continue;
    const hall = ctx.byName('Hall_' + fd.id); if (hall) hall.visible = false;
    for (const c of ctx.colliders) if (c.id === 'Hall_' + fd.id) c.active = false;
  }
  for (const c of ctx.colliders) if (/^ext_(backrooms|frontwall_w|backwall_w)$/.test(c.id)) c.active = false;
  // the solid block behind a wall part that stands out: rooms now fill it (only parts left of the living room)
  LAY.front.forEach((sg, i) => { const x1 = i + 1 < LAY.front.length ? LAY.front[i + 1].x0 : FIXED.x1; if (x1 <= FIXED.interiorX0 + 0.01) for (const c of ctx.colliders) if (c.id === 'ext_bump' + i) c.active = false; });

  // one warm ceiling light that follows you from room to room (cheaper than a light per room)
  const lamp = new THREE.PointLight(0xffe2b8, 0, 0, 2); lamp.castShadow = false; ctx.scene.add(lamp);
  let cur = null;
  const hallR = rooms.find(r => r.kind === 'hall');
  const tick = () => { const p = ctx.rig.position, inLiving = p.x > FIXED.interiorX0 && p.x < FIXED.x1 && p.z > FIXED.back && p.z < FIXED.front;
    const inHouse = ext.inside(p.x, p.z); const r = inRoom(p.x, p.z) || (inHouse && p.x < FIXED.interiorX0 - 0.05 ? cur : inLiving ? hallR || null : null);   // from the living room you see down the lit hallway
    if (r !== cur) { cur = r; if (r) { lamp.position.set((r.x0 + r.x1) / 2, H - 0.25, (r.z0 + r.z1) / 2); lamp.intensity = 4 + 1.2 * Math.max(r.x1 - r.x0, r.z1 - r.z0); } else lamp.intensity = 0; } };
  let acc = 0; ctx.anims.push({ update(dt) { acc += dt; if (acc > 0.2) { acc = 0; tick(); } return true; } });

  const api = { windows: roomWins, rooms: rooms.map(r => ({ name: r.name, x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1 })), goTo(name) { const r = rooms.find(q => q.name.toLowerCase() === String(name).toLowerCase()); if (r) ctx.api.teleport((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2, 0, 0); return !!r; } };
  ctx.api.rooms = api; ext.rooms = api;
  return api;
}
