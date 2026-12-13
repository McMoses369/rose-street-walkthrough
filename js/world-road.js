// The street outside 2207 Rose Street: a crowned asphalt roadway, lane markings, and cars
// that follow the lanes. Lane layout and traffic are the useful parts of a road generator,
// rebuilt here for the existing street instead of importing a Godot addon.
export function addRoad(ctx, { THREE, root, isMobile, EXT, wetMats }) {
  const st = EXT.street;
  const z0 = st[0], z1 = st[1], width = z1 - z0, zc = (z0 + z1) / 2;
  const geo = new THREE.PlaneGeometry(144, width, 36, 8);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, zc);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    const u = (z - zc) / (width / 2);
    pos.setY(i, -0.128 + Math.max(0, 1 - u * u) * 0.022);
  }
  geo.computeVertexNormals();
  const asphalt = asphaltMat(THREE);
  wetMats.push(asphalt);
  const road = new THREE.Mesh(geo, asphalt);
  road.name = 'RoseRoad';
  road.receiveShadow = true;
  road.castShadow = false;
  root.add(road);

  const paint = (hex, em) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.55, emissive: em, emissiveIntensity: 0.2 });
  const yellow = paint(0xe0c34a, 0x4a3c10);
  const white = paint(0xe7e4dc, 0x222222);
  const dash = new THREE.BoxGeometry(2.15, 0.012, 0.13);
  for (let x = -68; x <= 68; x += 4.4) {
    const m = new THREE.Mesh(dash, yellow);
    m.position.set(x, -0.102, zc);
    m.receiveShadow = true;
    m.castShadow = false;
    root.add(m);
  }
  // near edge breaks for the driveway mouths; the far edge runs the length of the block
  const gaps = [[-22.0, -18.2], [-5.8, 9.2]];
  const edgeY = -0.116;
  const seg = (x0, x1, z) => {
    if (x1 - x0 < 0.4) return;
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.012, 0.12), white);
    m.position.set((x0 + x1) / 2, edgeY, z);
    m.receiveShadow = true;
    m.castShadow = false;
    root.add(m);
  };
  let a = -70;
  gaps.sort((p, q) => p[0] - q[0]).forEach(([g0, g1]) => { seg(a, g0, z0 + 0.28); a = g1; });
  seg(a, 70, z0 + 0.28);
  seg(-70, 70, z1 - 0.28);

  const cars = addTraffic(ctx, THREE, root, isMobile, zc, width);
  return cars;
}

function asphaltMat(THREE) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#3c3e42'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5000; i++) {
    const v = 40 + Math.random() * 50;
    g.fillStyle = `rgba(${v},${v},${v + 4},${0.15 + Math.random() * 0.35})`;
    g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
  g.strokeStyle = 'rgba(20,20,22,.45)';
  g.lineWidth = 1;
  for (let i = 0; i < 7; i++) {
    g.beginPath();
    let x = Math.random() * 256, y = Math.random() * 256;
    g.moveTo(x, y);
    for (let k = 0; k < 4; k++) { x += (Math.random() - 0.5) * 80; y += (Math.random() - 0.5) * 40; g.lineTo(x, y); }
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(144 / 3.2, 7.3 / 3.2);
  return new THREE.MeshStandardMaterial({ map: tex, color: 0xb9b8b4, roughness: 0.92, metalness: 0.02 });
}

function addTraffic(ctx, THREE, root, isMobile, zc, width) {
  const lanes = [
    { z: zc - width * 0.23, dir: 1 },
    { z: zc + width * 0.23, dir: -1 },
  ];
  const colors = [0x1d3f73, 0x7a2430, 0xe6e2d8, 0x2f5a34, 0xc4b48a, 0x2a2c30];
  const n = isMobile ? 3 : 6;
  const geos = sharedGeos(THREE);
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfff3d2, emissive: 0xffe4a8, emissiveIntensity: 0.4, roughness: 0.25 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0x4a1010, emissive: 0xff2a12, emissiveIntensity: 0.55, roughness: 0.4 });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xffe7b8, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const tailGlow = new THREE.MeshBasicMaterial({ color: 0xff4422, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1a2834, roughness: 0.08, metalness: 0.45 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.85 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.35, metalness: 0.7 });
  const cars = [];
  for (let i = 0; i < n; i++) {
    const lane = lanes[i % 2];
    const color = colors[i % colors.length];
    const truck = i === 4 && !isMobile;
    const group = buildCar(THREE, geos, { color, truck, headMat, tailMat, glowMat, tailGlow, glassMat, rubber, chrome });
    group.name = 'RoseTraffic';
    const x = -60 + (i % 3) * 22 + (lane.dir < 0 ? 10 : 0);
    group.position.set(x, -0.105, lane.z);
    group.rotation.y = lane.dir > 0 ? 0 : Math.PI;
    root.add(group);
    cars.push({ group, lane, x, z: lane.z, dir: lane.dir, speed: 5.2 + (i % 3) * 0.7, cruise: 5.4 + (i % 4) * 0.55, wheels: group.userData.wheels });
  }

  let night = false;
  const span = 148;
  const camV = new THREE.Vector3();
  const wrap = (x) => ((x + 74) % span + span) % span - 74;
  ctx.anims.push({
    update(dt) {
      const cam = ctx.camera.getWorldPosition(camV);
      for (const car of cars) {
        let target = car.cruise;
        let best = 1e9, ahead = null;
        for (const o of cars) {
          if (o === car || o.lane !== car.lane) continue;
          let gap = (o.x - car.x) * car.dir;
          if (gap < 0) gap += span;
          if (gap < best) { best = gap; ahead = o; }
        }
        if (ahead && best < 11) target = Math.min(target, Math.max(2.2, ahead.speed * (best < 6 ? 0.55 : 0.9)));
        // ease off if the walker is standing in this lane
        const along = (cam.x - car.x) * car.dir;
        if (along > 0 && along < 8 && Math.abs(cam.z - car.z) < 1.1) target = Math.min(target, 1.2);
        car.speed += (target - car.speed) * Math.min(1, dt * 1.3);
        car.x = wrap(car.x + car.dir * car.speed * dt);
        car.group.position.x = car.x;
        car.group.position.z = car.z;
        const spin = car.speed * dt * 3.2;
        car.wheels.forEach(w => { w.rotation.z -= car.dir * spin; });
      }
      return true;
    },
  });

  function setLights(on) {
    night = !!on;
    headMat.emissiveIntensity = night ? 2.8 : 1.05;
    tailMat.emissiveIntensity = night ? 2.6 : 0.85;
    glowMat.opacity = night ? 0.62 : 0.28;
    tailGlow.opacity = night ? 0.5 : 0.22;
  }
  return { setLights, cars, get night() { return night; } };
}

function sharedGeos(THREE) {
  return {
    body: new THREE.BoxGeometry(1.9, 0.42, 0.78),
    cab: new THREE.BoxGeometry(0.98, 0.36, 0.72),
    bed: new THREE.BoxGeometry(0.7, 0.28, 0.76),
    wheel: new THREE.CylinderGeometry(0.17, 0.17, 0.1, 12),
    glass: new THREE.BoxGeometry(0.9, 0.26, 0.66),
    lamp: new THREE.BoxGeometry(0.1, 0.08, 0.14),
    glow: new THREE.PlaneGeometry(0.28, 0.2),
    bumper: new THREE.BoxGeometry(0.08, 0.12, 0.8),
  };
}

function buildCar(THREE, geos, mats) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: mats.color, roughness: 0.45, metalness: 0.35 });
  const add = (geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = false;
    m.receiveShadow = true;
    g.add(m);
    return m;
  };
  add(geos.body, bodyMat, 0, 0.42, 0);
  if (mats.truck) add(geos.bed, bodyMat, -0.15, 0.62, 0);
  add(geos.cab, bodyMat, mats.truck ? 0.45 : 0.05, 0.78, 0);
  add(geos.glass, mats.glassMat, mats.truck ? 0.48 : 0.08, 0.8, 0);
  add(geos.bumper, mats.chrome, 0.98, 0.28, 0);
  add(geos.bumper, mats.chrome, -0.98, 0.28, 0);
  const wheels = [];
  for (const [x, z] of [[0.62, 0.38], [0.62, -0.38], [-0.62, 0.38], [-0.62, -0.38]]) {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.17, z);
    const w = new THREE.Mesh(geos.wheel, mats.rubber);
    w.rotation.x = Math.PI / 2;
    w.castShadow = false;
    pivot.add(w);
    g.add(pivot);
    wheels.push(pivot);
  }
  for (const z of [-0.26, 0.26]) {
    add(geos.lamp, mats.headMat, 0.96, 0.4, z);
    const glow = new THREE.Mesh(geos.glow, mats.glowMat);
    glow.position.set(1.05, 0.4, z);
    glow.rotation.y = Math.PI / 2;
    g.add(glow);
    add(geos.lamp, mats.tailMat, -0.96, 0.42, z);
    const tg = new THREE.Mesh(geos.glow, mats.tailGlow);
    tg.position.set(-1.04, 0.42, z);
    tg.rotation.y = Math.PI / 2;
    g.add(tg);
  }
  g.userData.wheels = wheels;
  return g;
}
