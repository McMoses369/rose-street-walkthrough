// The low black stand on the side of the Big TV (between the TV and the electric piano).
// The disc player and the game consoles sit on it; the TV's input jacks are on the TV's side panel.
let stand = null;
export function getStand(ctx) {
  if (stand) return stand;
  const { THREE } = ctx, g = new THREE.Group(); g.name = 'MediaStand';
  const W = 0.5, D = 0.34, H = 0.5, black = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: .45, metalness: .1 }), chrome = new THREE.MeshStandardMaterial({ color: 0x9a9a9a, roughness: .3, metalness: .9 });
  const box = (w, h, d, x, y, z, m = black) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y + h / 2, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  [0.02, 0.21, H - 0.022].forEach(y => box(W, 0.022, D, 0, y, 0));            // three shelves
  for (const sx of [-1, 1]) box(0.022, H, D, sx * (W / 2 - 0.011), 0, 0);      // sides
  box(W, H - 0.04, 0.012, 0, 0.02, -D / 2 + 0.006);                             // back (against the wall side)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const f = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, .02, 8), chrome); f.position.set(sx * (W / 2 - .03), .01, sz * (D / 2 - .03)); g.add(f); }
  // centre of the stand, facing the room (+z); x 2.58..3.08, z -2.03..-1.69
  g.position.set(2.83, 0, -1.86); ctx.scene.add(g);
  ctx.addCollider('MediaStand', [[2.57, -1.68], [3.09, -1.68], [3.09, -2.04], [2.57, -2.04]]);
  // the TV's input panel (A/V jacks) on the TV's side, facing the stand
  const panel = new THREE.Group(); panel.name = 'TV_Inputs';
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.008), new THREE.MeshStandardMaterial({ color: 0x222224, roughness: .6 })); panel.add(plate);
  const jackCols = [0xf2d44a, 0xf4f4f4, 0xd23a2a]; const jacks = [];
  for (let r = 0; r < 2; r++) for (let i = 0; i < 3; i++) { const j = new THREE.Mesh(new THREE.CylinderGeometry(.007, .007, .012, 10), new THREE.MeshStandardMaterial({ color: jackCols[i], roughness: .4, metalness: .3 })); j.rotation.x = Math.PI / 2; j.position.set(-0.045 + i * 0.045, 0.022 - r * 0.044, 0.008); panel.add(j); jacks.push(j); }
  // TV side runs from (3.085,-1.779) to (3.311,-2.005); put the plate on it, facing out (toward -x,-z)
  panel.position.set(3.17, 0.3, -1.875); panel.rotation.y = -Math.PI * 0.75; ctx.scene.add(panel);
  ctx.shadowRefresh();
  stand = { group: g, W, D, H, shelves: { bottom: 0.042, middle: 0.231, top: H }, panel, jacks,
    // world position of the n-th input jack (0 = AV1 for the disc player, 1.. = games)
    jackWorld(n) { const p = new THREE.Vector3(); jacks[[1, 0, 2, 4, 3, 5][n % 6]].getWorldPosition(p); return p; },
    toWorld(x, y, z) { return g.localToWorld(new THREE.Vector3(x, y, z)); } };
  return stand;
}
