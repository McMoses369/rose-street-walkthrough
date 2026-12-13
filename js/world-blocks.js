// Blockout primitives from the layout editor, built into the yard when the house is rebuilt.
export function addBlockout(ctx, { THREE, root, blocks }) {
  if (!blocks || !blocks.length) return { count: 0 };
  const group = new THREE.Group();
  group.name = 'Blockout';
  root.add(group);
  blocks.forEach((b, i) => {
    const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(b.color), roughness: 0.72, metalness: 0.04 });
    let mesh;
    if (b.kind === 'cyl') {
      mesh = new THREE.Mesh(new THREE.CylinderGeometry(b.w / 2, b.w / 2, b.h, 16), mat);
      mesh.position.y = b.h / 2;
    } else if (b.kind === 'ramp') {
      mesh = new THREE.Mesh(wedge(THREE, b.w, b.h, b.d), mat);
    } else {
      mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), mat);
      mesh.position.y = b.h / 2;
    }
    mesh.castShadow = mesh.receiveShadow = true;
    const holder = new THREE.Group();
    holder.position.set(b.x, b.y, b.z);
    holder.rotation.y = THREE.MathUtils.degToRad(b.rot || 0);
    holder.add(mesh);
    holder.name = b.name || 'Block';
    group.add(holder);
    if (b.kind !== 'plank' && b.h + b.y > 0.45) {
      const th = holder.rotation.y, hw = b.w / 2, hd = (b.kind === 'cyl' ? b.w : b.d) / 2;
      const c = Math.cos(th), s = Math.sin(th);
      const corners = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([lx, lz]) => [b.x + lx * c + lz * s, b.z - lx * s + lz * c]);
      ctx.addCollider('block' + i, corners);
    }
  });
  return { count: blocks.length };
}

function wedge(THREE, w, h, d) {
  const hw = w / 2, hd = d / 2;
  const pos = new Float32Array([
    -hw, 0, -hd, hw, 0, -hd, hw, 0, hd, -hw, 0, hd,
    -hw, h, -hd, hw, h, -hd,
  ]);
  const idx = [
    0, 2, 1, 0, 3, 2,
    0, 1, 5, 0, 5, 4,
    4, 5, 2, 4, 2, 3,
    0, 4, 3,
    1, 2, 5,
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
