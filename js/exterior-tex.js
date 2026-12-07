// Procedural textures for the Rose Street exterior: brick, shingles, corrugated metal, concrete, grass, siding, bark, leaves.
// All of them are drawn on canvases at load time, so there are no image files to download and they stay small on phones.
// Every texture covers a known size in meters (tex.userData.m = [w, h]) so geometry can tile it at the right scale.

export function makeTextures(THREE, { hi = true } = {}) {
  const S = hi ? 1 : 0.5;   // phones get half-resolution canvases
  let seed = 2207;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.round(w * S); c.height = Math.round(h * S); const x = c.getContext('2d'); x.scale(S, S); return [c, x]; };
  const tex = (c, m, color = true) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (color) t.colorSpace = THREE.SRGBColorSpace; t.userData.m = m; return t; };
  const speckle = (x, w, h, n, a, cols) => { for (let i = 0; i < n; i++) { x.fillStyle = cols[(rnd() * cols.length) | 0]; x.globalAlpha = a * rnd(); const s = 1 + rnd() * 2.5; x.fillRect(rnd() * w, rnd() * h, s, s); } x.globalAlpha = 1; };
  const blotch = (x, w, h, n, rMin, rMax, col, a) => { for (let i = 0; i < n; i++) { const cx = rnd() * w, cy = rnd() * h, r = rMin + rnd() * (rMax - rMin); const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); x.globalAlpha = a * (0.4 + rnd() * 0.6); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); } x.globalAlpha = 1; };
  const out = {};

  // ---------------------------------------------------------------- aged red-brown brick (running bond), 2.4 m x 1.2 m
  {
    const W = 2048, H = 1024, pxm = W / 2.4, bw = 0.194 * pxm, bh = 0.057 * pxm, mort = 0.0105 * pxm, course = bh + mort;
    const [c, x] = canvas(W, H), [cb, xb] = canvas(W, H);
    x.fillStyle = '#8f8678'; x.fillRect(0, 0, W, H); xb.fillStyle = '#202020'; xb.fillRect(0, 0, W, H);
    speckle(x, W, H, 9000, 0.5, ['#a59d8e', '#6e665a', '#b8afa0']);
    const tones = ['#7b3a2a', '#6e3324', '#874534', '#5d2b20', '#8c4a36', '#733829', '#62301f', '#94523c', '#4f2a24'];
    for (let r = 0, y = 0; y < H; r++, y += course) {
      const off = (r % 2) * (bw + mort) / 2;
      for (let bx = -bw; bx < W + bw; bx += bw + mort) {
        const X = bx + off, col = tones[(rnd() * tones.length) | 0];
        x.fillStyle = col; x.fillRect(X, y, bw, bh);
        // face variation: darker fired ends, light chips, soot
        const g = x.createLinearGradient(X, 0, X + bw, 0); g.addColorStop(0, 'rgba(30,10,5,' + (0.1 + rnd() * 0.2) + ')'); g.addColorStop(0.5, 'rgba(255,220,190,' + rnd() * 0.06 + ')'); g.addColorStop(1, 'rgba(30,10,5,' + (0.1 + rnd() * 0.2) + ')');
        x.fillStyle = g; x.fillRect(X, y, bw, bh);
        for (let k = 0; k < 14; k++) { x.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,.18)' : 'rgba(255,215,190,.12)'; x.fillRect(X + rnd() * bw, y + rnd() * bh, 1 + rnd() * 3, 1 + rnd() * 2); }
        xb.fillStyle = 'rgb(' + (185 + rnd() * 50 | 0) + ',' + (185 + rnd() * 50 | 0) + ',' + (185 + rnd() * 50 | 0) + ')'; xb.fillRect(X + 1, y + 1, bw - 2, bh - 2);
      }
    }
    // weathering: rain streaks under the eaves, dirt near the ground
    for (let i = 0; i < 40; i++) { const sx = rnd() * W; const g = x.createLinearGradient(0, 0, 0, H * 0.5); g.addColorStop(0, 'rgba(20,15,10,.18)'); g.addColorStop(1, 'rgba(20,15,10,0)'); x.fillStyle = g; x.fillRect(sx, 0, 4 + rnd() * 20, H * 0.5); }
    blotch(x, W, H, 30, 40, 160, 'rgba(40,30,20,.5)', 0.25);
    out.brick = tex(c, [2.4, 1.2]); out.brickBump = tex(cb, [2.4, 1.2], false);
  }
  // ---------------------------------------------------------------- weathered dark gray-brown 3-tab shingles, 2 m x 2 m
  {
    const W = 1024, H = 1024, pxm = W / 2, tab = 0.333 * pxm, exp = 0.14 * pxm;
    const [c, x] = canvas(W, H), [cb, xb] = canvas(W, H);
    x.fillStyle = '#4a4540'; x.fillRect(0, 0, W, H); xb.fillStyle = '#808080'; xb.fillRect(0, 0, W, H);
    for (let r = 0, y = 0; y < H; r++, y += exp) {
      const off = (r % 2) * tab / 2;
      for (let tx = -tab; tx < W + tab; tx += tab) {
        const v = 58 + rnd() * 26, X = tx + off; x.fillStyle = `rgb(${v + 8 | 0},${v + 2 | 0},${v - 6 | 0})`; x.fillRect(X, y, tab - 2, exp - 3);
        speckle(x, 0, 0, 0, 0, ['#000']);
        for (let k = 0; k < 60; k++) { x.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,.25)' : 'rgba(200,190,170,.18)'; x.fillRect(X + rnd() * tab, y + rnd() * exp, 1.5, 1.5); }
        x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(X, y + exp - 4, tab, 4);   // shadow line under each course
        xb.fillStyle = 'rgb(' + (150 + rnd() * 40 | 0) + ',0,0)'; xb.fillRect(X, y, tab - 2, exp - 4); xb.fillStyle = '#202020'; xb.fillRect(X, y + exp - 4, tab, 4); xb.fillRect(X + tab - 2, y, 2, exp);
      }
    }
    // the dark algae streaks Louisiana roofs get
    for (let i = 0; i < 22; i++) { const sx = rnd() * W, w = 20 + rnd() * 70; const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(15,15,12,0)'); g.addColorStop(0.3 + rnd() * 0.4, 'rgba(15,15,12,.35)'); g.addColorStop(1, 'rgba(15,15,12,.1)'); x.fillStyle = g; x.fillRect(sx, 0, w, H); }
    out.shingle = tex(c, [2, 2]); out.shingleBump = tex(cb, [2, 2], false);
  }
  // ---------------------------------------------------------------- white corrugated metal, ribs run along v, 1.0 m x 1.0 m
  {
    const W = 512, H = 512, pitch = W / 13;
    const [c, x] = canvas(W, H), [cb, xb] = canvas(W, H);
    for (let i = 0; i < 14; i++) {
      const g = x.createLinearGradient(i * pitch, 0, (i + 1) * pitch, 0); g.addColorStop(0, '#d9d9d4'); g.addColorStop(0.35, '#f4f4f0'); g.addColorStop(0.7, '#c9c9c3'); g.addColorStop(1, '#d9d9d4'); x.fillStyle = g; x.fillRect(i * pitch, 0, pitch + 1, H);
      const gb = xb.createLinearGradient(i * pitch, 0, (i + 1) * pitch, 0); gb.addColorStop(0, '#000'); gb.addColorStop(0.5, '#fff'); gb.addColorStop(1, '#000'); xb.fillStyle = gb; xb.fillRect(i * pitch, 0, pitch + 1, H);
    }
    blotch(x, W, H, 18, 20, 90, 'rgba(120,100,70,.5)', 0.2);   // dust, a little rust
    for (let i = 0; i < 10; i++) { x.fillStyle = 'rgba(130,90,50,.12)'; x.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 4, 30 + rnd() * 100); }
    out.metal = tex(c, [1, 1]); out.metalBump = tex(cb, [1, 1], false);
  }
  // ---------------------------------------------------------------- concrete (driveway / sidewalk / street) with stains + cracks
  const concrete = (W, H, m, base, joints, opts = {}) => {
    const [c, x] = canvas(W, H), [cb, xb] = canvas(W, H);
    x.fillStyle = base; x.fillRect(0, 0, W, H); xb.fillStyle = '#9a9a9a'; xb.fillRect(0, 0, W, H);
    speckle(x, W, H, W * H / 60, 0.35, ['#7f7c76', '#cfccc4', '#8e8a82', '#a8a49b']);
    speckle(xb, W, H, W * H / 50, 0.5, ['#707070', '#c0c0c0']);
    blotch(x, W, H, opts.stains || 20, 30, 160, 'rgba(70,65,55,.6)', 0.35);
    blotch(x, W, H, 10, 60, 220, 'rgba(230,226,215,.5)', 0.25);
    if (opts.oil) blotch(x, W, H, opts.oil, 25, 90, 'rgba(25,22,18,.85)', 0.5);
    // cracks: wandering hairlines
    x.strokeStyle = 'rgba(35,32,28,.75)'; xb.strokeStyle = '#202020';
    for (let i = 0; i < (opts.cracks ?? 6); i++) {
      let px = rnd() * W, py = rnd() * H, a = rnd() * 6.28; x.lineWidth = 1 + rnd() * 1.5; xb.lineWidth = 2; x.beginPath(); xb.beginPath(); x.moveTo(px, py); xb.moveTo(px, py);
      for (let k = 0; k < 40; k++) { a += (rnd() - 0.5) * 0.9; px += Math.cos(a) * 9; py += Math.sin(a) * 9; x.lineTo(px, py); xb.lineTo(px, py); }
      x.stroke(); xb.stroke();
    }
    // control joints (tooled grooves) at the slab edges of the tile
    if (joints) { x.fillStyle = 'rgba(40,38,34,.8)'; xb.fillStyle = '#101010'; if (joints.includes('x')) { x.fillRect(0, 0, W, 3); xb.fillRect(0, 0, W, 4); } if (joints.includes('y')) { x.fillRect(0, 0, 3, H); xb.fillRect(0, 0, 4, H); } }
    return [tex(c, m), tex(cb, m, false)];
  };
  [out.drive, out.driveBump] = concrete(1024, 1024, [3, 3], '#aeaaa1', 'xy', { oil: 0, cracks: 9, stains: 26 });
  [out.slab, out.slabBump] = concrete(1024, 1024, [3, 3], '#a19d94', 'xy', { oil: 7, cracks: 7, stains: 30 });   // under the carport: oil spots from the cars
  [out.walk, out.walkBump] = concrete(768, 768, [1.5, 1.5], '#b4b0a6', 'xy', { cracks: 3, stains: 12 });
  [out.street, out.streetBump] = concrete(1024, 1024, [4.5, 3.65], '#a7a49c', 'xy', { cracks: 8, stains: 24 });
  // ---------------------------------------------------------------- lawn: patchy St. Augustine / centipede with dry sandy spots, 6 m x 6 m
  {
    const W = 1024, H = 1024; const [c, x] = canvas(W, H);
    x.fillStyle = '#5b7034'; x.fillRect(0, 0, W, H);
    blotch(x, W, H, 50, 40, 180, 'rgba(70,95,38,.9)', 0.6);
    blotch(x, W, H, 26, 30, 140, 'rgba(150,140,90,.9)', 0.55);   // dry patches
    blotch(x, W, H, 10, 20, 90, 'rgba(185,170,125,.9)', 0.5);    // sandy bare spots
    for (let i = 0; i < 26000; i++) { const g = rnd(); x.strokeStyle = g < 0.5 ? `rgba(${40 + rnd() * 40 | 0},${85 + rnd() * 50 | 0},${25 + rnd() * 25 | 0},.8)` : g < 0.8 ? `rgba(${95 + rnd() * 40 | 0},${110 + rnd() * 30 | 0},${50 + rnd() * 20 | 0},.7)` : `rgba(${150 + rnd() * 40 | 0},${140 + rnd() * 30 | 0},${90 + rnd() * 20 | 0},.6)`;
      const px = rnd() * W, py = rnd() * H, a = -1.57 + (rnd() - 0.5) * 1.2, l = 3 + rnd() * 6; x.lineWidth = 1; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); }
    out.grass = tex(c, [6, 6]);
  }
  // grass blade card (alpha) for the waving tufts
  {
    const [c, x] = canvas(128, 128); x.clearRect(0, 0, 128, 128);
    for (let i = 0; i < 26; i++) { const bx = 10 + rnd() * 108, h = 50 + rnd() * 75, lean = (rnd() - 0.5) * 30; x.strokeStyle = `rgb(${55 + rnd() * 60 | 0},${95 + rnd() * 55 | 0},${30 + rnd() * 25 | 0})`; x.lineWidth = 2 + rnd() * 2; x.beginPath(); x.moveTo(bx, 128); x.quadraticCurveTo(bx + lean * 0.3, 128 - h * 0.6, bx + lean, 128 - h); x.stroke(); }
    out.blade = tex(c, [1, 1]); out.blade.wrapS = out.blade.wrapT = THREE.ClampToEdgeWrapping;
  }
  // ---------------------------------------------------------------- lap siding (white, tinted by material color), 2 m x 2 m
  {
    const W = 512, H = 512, lap = H / 11; const [c, x] = canvas(W, H), [cb, xb] = canvas(W, H);
    for (let i = 0; i < 12; i++) { const g = x.createLinearGradient(0, i * lap, 0, (i + 1) * lap); g.addColorStop(0, '#d6d6d6'); g.addColorStop(0.85, '#f6f6f6'); g.addColorStop(1, '#8a8a8a'); x.fillStyle = g; x.fillRect(0, i * lap, W, lap);
      const gb = xb.createLinearGradient(0, i * lap, 0, (i + 1) * lap); gb.addColorStop(0, '#404040'); gb.addColorStop(0.9, '#ffffff'); gb.addColorStop(1, '#000'); xb.fillStyle = gb; xb.fillRect(0, i * lap, W, lap); }
    blotch(x, W, H, 14, 30, 120, 'rgba(90,100,70,.4)', 0.2);   // mildew
    out.siding = tex(c, [2, 2]); out.sidingBump = tex(cb, [2, 2], false);
  }
  // ---------------------------------------------------------------- bark + leaves
  {
    const [c, x] = canvas(256, 512); x.fillStyle = '#4a3c30'; x.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 90; i++) { x.strokeStyle = rnd() < 0.5 ? 'rgba(25,18,12,.7)' : 'rgba(120,105,90,.35)'; x.lineWidth = 2 + rnd() * 5; const sx = rnd() * 256; x.beginPath(); x.moveTo(sx, 0); for (let y = 0; y < 512; y += 32) x.lineTo(sx + (rnd() - 0.5) * 14, y); x.stroke(); }
    out.bark = tex(c, [1, 2]);
    const [c2, x2] = canvas(512, 512); x2.fillStyle = '#2f4a22'; x2.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 5200; i++) { const g = rnd(); x2.fillStyle = g < 0.4 ? '#203818' : g < 0.75 ? '#3f6a2c' : g < 0.93 ? '#5c8a3a' : '#7da24c'; const px = rnd() * 512, py = rnd() * 512, s = 3 + rnd() * 7; x2.beginPath(); x2.ellipse(px, py, s, s * 0.55, rnd() * 3, 0, 6.28); x2.fill(); }
    out.leaves = tex(c2, [2, 2]);
  }
  return out;
}

// a texture clone tiled for a surface w x h meters (the canvas is shared, only repeat differs)
export function tile(t, w, h, rot = 0) {
  const c = t.clone(); c.needsUpdate = true; const [mw, mh] = t.userData.m; c.repeat.set(w / mw, h / mh); c.rotation = rot; c.userData = t.userData; return c;
}

// small picture textures drawn on demand: house numbers, the Cowboys sign, window panes for neighbors, a door
export function labelTexture(THREE, w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
