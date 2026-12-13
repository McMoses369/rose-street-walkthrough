// Per-blade grass for the Rose Street yards.
// The idea (a blade mesh, rooted at the ground, bent by a wind field) comes from wind-swayed
// grass systems such as GodotGrass. This is an original Three.js instanced shader, not a port.
export function addGrass(ctx, { THREE, root, isMobile, wind, zones, blocked }) {
  const segs = isMobile ? 2 : 3;
  const geo = bladeGeo(THREE, segs);
  let total = 0;
  zones.forEach(z => { total += z.n; });
  const mesh = new THREE.InstancedMesh(geo, bladeMat(THREE, wind), total);
  mesh.name = 'RoseGrass';
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  const e = new THREE.Euler();
  const col = new THREE.Color();
  let k = 0, seed = 2207;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  for (const zone of zones) {
    const want = k + zone.n;
    for (let tries = 0; k < want && k < total && tries < zone.n * 14; tries++) {
      const x = zone.x0 + rnd() * (zone.x1 - zone.x0);
      const z = zone.z0 + rnd() * (zone.z1 - zone.z0);
      if (blocked(x, z)) continue;
      const h = (zone.far ? 0.22 : 0.16) + rnd() * (zone.far ? 0.28 : 0.30);
      const w = (0.035 + rnd() * 0.03) * (zone.far ? 1.35 : 1);
      e.set((rnd() - 0.5) * 0.25, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.2);
      q.setFromEuler(e);
      p.set(x, -0.07, z);
      s.set(w, h, h);
      mesh.setMatrixAt(k, m.compose(p, q, s));
      // dry patches vs lush blades, multiplied with the vertex gradient
      const lush = 0.72 + rnd() * 0.45;
      const dry = rnd() < 0.18 ? 0.25 : 0;
      mesh.setColorAt(k, col.setRGB(lush * (0.85 + dry), lush * (1 - dry * 0.35), lush * 0.45));
      k++;
    }
  }
  mesh.count = k;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  if (k) root.add(mesh);
  return { count: k, mesh };
}

function bladeGeo(THREE, segs) {
  const pos = [], uv = [], col = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const w = 0.5 * (1 - t * 0.86);
    const y = t;
    const bend = t * t * 0.18;
    pos.push(-w, y, bend, w, y, bend);
    uv.push(0, t, 1, t);
    const r = 0.32 + t * 0.28, g = 0.42 + t * 0.40, b = 0.12 + t * 0.08;
    col.push(r, g, b, r, g, b);
  }
  for (let i = 0; i < segs; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function bladeMat(THREE, wind) {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 1, metalness: 0, side: THREE.DoubleSide, vertexColors: true,
  });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = wind;
    sh.uniforms.uAmp = { value: 0.16 };
    sh.vertexShader = 'uniform float uTime;\nuniform float uAmp;\n' + sh.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float sx = max(length(instanceMatrix[0].xyz), 0.0001);
        float sz = max(length(instanceMatrix[2].xyz), 0.0001);
        vec4 wpG = modelMatrix * instanceMatrix * vec4(position, 1.0);
      #else
        float sx = 1.0; float sz = 1.0;
        vec4 wpG = modelMatrix * vec4(position, 1.0);
      #endif
      float h = clamp(position.y, 0.0, 1.0);
      float gust = sin(uTime * 1.2 + wpG.x * 0.18 + wpG.z * 0.14) * 0.65
                 + sin(uTime * 2.35 + wpG.x * 0.43 + wpG.z * 0.29) * 0.35;
      float bend = gust * uAmp * h * h;
      transformed.x += bend / sx;
      transformed.z += bend * 0.62 / sz;`);
  };
  return mat;
}
