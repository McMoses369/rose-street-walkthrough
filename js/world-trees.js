// Procedural neighborhood trees for Rose Street.
// Branching, a coarser far LOD, and wind on the outer wood come from the same family of ideas
// as procedural tree generators (for example cosmo_tree_gen). The meshes and shader are original.
export function addTrees(ctx, { THREE, root, isMobile, wind, trees, collide }) {
  const sides = isMobile ? 5 : 6;
  const oakHi = buildOak(THREE, sides, isMobile ? 2 : 3, 1);
  const oakLo = buildOak(THREE, 4, 2, 2);
  const pineHi = buildPine(THREE, sides, !isMobile, 3);
  const pineLo = buildPine(THREE, 4, false, 4);
  const bark = barkMat(THREE, wind);
  const leaf = leafMat(THREE, wind);
  const buckets = {
    oakHi: { geo: oakHi.geo, list: [] },
    oakLo: { geo: oakLo.geo, list: [] },
    pineHi: { geo: pineHi.geo, list: [] },
    pineLo: { geo: pineLo.geo, list: [] },
  };
  const leafSpots = [];
  const up = new THREE.Vector3(0, 1, 0);
  const q = new THREE.Quaternion();
  const m = new THREE.Matrix4();
  let seed = 907;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  trees.forEach(([x, z, s, kind]) => {
    const far = Math.hypot(x, z) > 30 || Math.abs(z) > 26 || isMobile && Math.hypot(x, z) > 18;
    const key = (kind === 'pine' ? 'pine' : 'oak') + (far ? 'Lo' : 'Hi');
    const arch = key.startsWith('pine') ? (far ? pineLo : pineHi) : (far ? oakLo : oakHi);
    const yaw = rnd() * Math.PI * 2;
    q.setFromAxisAngle(up, yaw);
    buckets[key].list.push({ x, y: 0, z, s, q: q.clone() });
    const sc = s;
    arch.leaves.forEach(lf => {
      const lp = lf.p.clone().multiplyScalar(sc).applyQuaternion(q);
      const base = { x: x + lp.x, y: lp.y, z: z + lp.z, s: lf.s * sc * (1.15 + rnd() * 0.35), yaw: rnd() * 6.28, tilt: rnd() * 0.6, c: 0.82 + rnd() * 0.35 };
      leafSpots.push(base);
      if (!isMobile) leafSpots.push({ ...base, yaw: base.yaw + Math.PI / 2, tilt: base.tilt + 0.4, s: base.s * 0.92 });
    });
    if (collide && Math.abs(z) < 26 && Math.abs(x) < 44) collide(x, z, 0.28 * s);
  });

  let trunks = 0;
  for (const key of Object.keys(buckets)) {
    const b = buckets[key];
    if (!b.list.length) continue;
    const inst = new THREE.InstancedMesh(b.geo, bark, b.list.length);
    inst.name = 'RoseTrees';
    inst.frustumCulled = false;
    inst.castShadow = !isMobile;
    inst.receiveShadow = true;
    b.list.forEach((t, i) => {
      inst.setMatrixAt(i, m.compose(new THREE.Vector3(t.x, t.y, t.z), t.q, new THREE.Vector3(t.s, t.s, t.s)));
    });
    inst.instanceMatrix.needsUpdate = true;
    root.add(inst);
    trunks += b.list.length;
  }

  const card = new THREE.PlaneGeometry(1.7, 1.85);
  card.translate(0, 0.55, 0);
  const leaves = new THREE.InstancedMesh(card, leaf, Math.max(1, leafSpots.length));
  leaves.name = 'RoseFoliage';
  leaves.frustumCulled = false;
  leaves.castShadow = false;
  leaves.receiveShadow = true;
  const col = new THREE.Color();
  const eq = new THREE.Quaternion();
  const eu = new THREE.Euler();
  leafSpots.forEach((lf, i) => {
    eu.set(0.15, lf.yaw, lf.tilt * 0.25);
    eq.setFromEuler(eu);
    leaves.setMatrixAt(i, m.compose(new THREE.Vector3(lf.x, lf.y, lf.z), eq, new THREE.Vector3(lf.s, lf.s, lf.s)));
    leaves.setColorAt(i, col.setRGB(0.55 * lf.c, 0.78 * lf.c, 0.32 * lf.c));
  });
  leaves.count = leafSpots.length;
  leaves.instanceMatrix.needsUpdate = true;
  if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
  if (leafSpots.length) root.add(leaves);
  return { trunks, leaves: leafSpots.length };
}

function rng(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

function buildOak(THREE, sides, depth, seed) {
  const rand = rng(1000 + seed * 17);
  const parts = [], leaves = [];
  const add = (a, b, r0, r1, f0, f1) => parts.push(cylinder(THREE, a, b, r0, r1, f0, f1, sides));
  add(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 2.35, 0), 0.26, 0.15, 0, 0.12);
  function limb(origin, dir, len, rad, flex, level) {
    const end = origin.clone().addScaledVector(dir, len);
    add(origin, end, rad, Math.max(0.02, rad * 0.58), flex, Math.min(1, flex + 0.24));
    if (level >= depth) { leaves.push({ p: end, s: 1.05 }); return; }
    if (level >= 1) leaves.push({ p: end, s: 0.72 });
    const kids = level >= depth - 1 ? 2 : 3;
    for (let i = 0; i < kids; i++) {
      const yaw = rand() * Math.PI * 2;
      const up = 0.22 + rand() * 0.7;
      const nd = new THREE.Vector3(Math.cos(yaw), up, Math.sin(yaw));
      nd.addScaledVector(dir, 0.45).normalize();
      limb(end, nd, len * (0.58 + rand() * 0.1), rad * 0.62, Math.min(0.95, flex + 0.2), level + 1);
    }
  }
  limb(new THREE.Vector3(0, 2.05, 0), new THREE.Vector3(0.05, 1, 0.02).normalize(), 1.7, 0.11, 0.18, 0);
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * Math.PI * 2 + 0.6;
    const dir = new THREE.Vector3(Math.cos(a) * 0.85, 0.55, Math.sin(a) * 0.85).normalize();
    limb(new THREE.Vector3(0, 1.85, 0), dir, 2.15, 0.12, 0.2, 0);
  }
  return { geo: mergeParts(THREE, parts), leaves };
}

function buildPine(THREE, sides, full, seed) {
  const rand = rng(4000 + seed * 13);
  const parts = [], leaves = [];
  const add = (a, b, r0, r1, f0, f1) => parts.push(cylinder(THREE, a, b, r0, r1, f0, f1, sides));
  const top = 10.4;
  add(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, top, 0), 0.24, 0.045, 0, 0.2);
  const step = full ? 0.85 : 1.45;
  for (let y = 2.3; y < top - 0.6; y += step) {
    const len = (top - y) * 0.26 + 0.45;
    const n = full ? 5 : 4;
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2 + y * 0.7 + rand() * 0.2;
      const dir = new THREE.Vector3(Math.cos(a), -0.22 - rand() * 0.12, Math.sin(a)).normalize();
      const origin = new THREE.Vector3(0, y, 0);
      const end = origin.clone().addScaledVector(dir, len);
      const flex = 0.15 + (y / top) * 0.45;
      add(origin, end, 0.045 * (1.2 - y / top), 0.02, flex, Math.min(1, flex + 0.35));
      leaves.push({ p: end, s: 0.85 + (top - y) * 0.04 });
      if (full) leaves.push({ p: origin.clone().lerp(end, 0.55), s: 0.6 });
    }
  }
  leaves.push({ p: new THREE.Vector3(0, top, 0), s: 1.1 });
  return { geo: mergeParts(THREE, parts), leaves };
}

function cylinder(THREE, a, b, r0, r1, f0, f1, sides) {
  const dir = b.clone().sub(a);
  const len = Math.max(0.05, dir.length());
  dir.multiplyScalar(1 / len);
  const geo = new THREE.CylinderGeometry(Math.max(0.01, r1), Math.max(0.012, r0), len, sides, 1);
  geo.translate(0, len / 2, 0);
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  const mat = new THREE.Matrix4().compose(a, quat, new THREE.Vector3(1, 1, 1));
  geo.applyMatrix4(mat);
  const pos = geo.attributes.position;
  const flex = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const t = ((pos.getX(i) - a.x) * dir.x + (pos.getY(i) - a.y) * dir.y + (pos.getZ(i) - a.z) * dir.z) / len;
    const k = Math.max(0, Math.min(1, t));
    flex[i] = f0 + (f1 - f0) * k;
  }
  geo.setAttribute('aFlex', new THREE.BufferAttribute(flex, 1));
  return geo.index ? geo.toNonIndexed() : geo;
}

function mergeParts(THREE, parts) {
  let n = 0;
  parts.forEach(g => { n += g.attributes.position.count; });
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), flex = new Float32Array(n);
  let o = 0;
  for (const g of parts) {
    const c = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    uv.set(g.attributes.uv.array, o * 2);
    flex.set(g.attributes.aFlex.array, o);
    o += c;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setAttribute('aFlex', new THREE.BufferAttribute(flex, 1));
  return out;
}

function barkMat(THREE, wind) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#6d5138'; g.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 90; i++) {
    g.strokeStyle = i % 3 ? '#5a4030' : '#8a6a4c';
    g.lineWidth = 1 + (i % 3);
    g.beginPath();
    const x = (i * 17) % 128;
    g.moveTo(x, 0);
    g.bezierCurveTo(x + 6, 80, x - 8, 160, x + 2, 256);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  const mat = new THREE.MeshStandardMaterial({ map: tex, color: 0xc8b09a, roughness: 0.95 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = wind;
    sh.vertexShader = 'uniform float uTime;\nattribute float aFlex;\n' + sh.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec4 wpT = modelMatrix * instanceMatrix * vec4(position, 1.0);
      #else
        vec4 wpT = modelMatrix * vec4(position, 1.0);
      #endif
      float sway = sin(uTime * 0.95 + wpT.x * 0.13 + wpT.z * 0.11) * 0.75
                 + sin(uTime * 1.8 + wpT.y * 0.2) * 0.25;
      float f = aFlex * aFlex;
      transformed.x += sway * f * 0.22;
      transformed.z += sway * f * 0.14;`);
  };
  return mat;
}

function leafMat(THREE, wind) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 64, 64);
  g.fillStyle = '#2f6a2c';
    g.beginPath(); g.ellipse(32, 34, 22, 28, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#4e9a40';
  g.beginPath(); g.ellipse(30, 28, 14, 18, -0.4, 0, Math.PI * 2); g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({
    map: tex, alphaTest: 0.45, roughness: 0.85, side: THREE.DoubleSide, color: 0xffffff,
  });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = wind;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec4 wpL = modelMatrix * instanceMatrix * vec4(position, 1.0);
        float sy = max(length(instanceMatrix[1].xyz), 0.0001);
      #else
        vec4 wpL = modelMatrix * vec4(position, 1.0);
        float sy = 1.0;
      #endif
      float h = clamp(uv.y, 0.0, 1.0);
      float flutter = sin(uTime * 1.6 + wpL.x * 0.35 + wpL.z * 0.28) * 0.7
                    + sin(uTime * 2.8 + wpL.y) * 0.3;
      transformed.x += flutter * h * h * 0.16 / sy;
      transformed.z += flutter * h * 0.08;`);
  };
  return mat;
}
