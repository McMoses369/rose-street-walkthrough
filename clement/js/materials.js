// Procedural PBR textures + materials for the Clements St scene. Everything is drawn at load time
// (no image downloads). Each surface with relief gets a matching normal map.
import { THREE, canvas, tex, pixels, normalFromHeight, wrapped, pfbm, pnoise, rnd, R, pick } from './kit.js';

const S = 512;
function both(w, h, draw) { const c = canvas(w, h), hc = canvas(w, h); const g = c.getContext('2d'), hg = hc.getContext('2d'); draw(g, hg, w, h, c, hc); return [c, hc]; }
const clamp = v => Math.max(0, Math.min(255, v));
const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16); return `rgb(${clamp((n >> 16) * f)},${clamp(((n >> 8) & 255) * f)},${clamp((n & 255) * f)})`; };

export function makeMaterials({ low = false, ultra = false } = {}) {
  const N = low ? 256 : ultra ? 1024 : S, T = {};

  // ---- painted lap siding: 8 courses per metre (~5" exposure), soft paint grain, a hard shadow lip at each course
  { const [c, hc] = both(N, N, (g, hg, w, h, c, hc) => { const ch = h / 8;
      pixels(c, (u, v) => { const k = 238 + pfbm(u * 6, v * 40, 6, 4, 40) * 6 + pnoise(u * 90, v * 8, 90, 8) * 2; const lip = ((v * 8) % 1) > .93 ? -26 : 0; return [k + lip, k - 1 + lip, k - 7 + lip]; });
      for (let i = 0; i < 8; i++) { const gr = hg.createLinearGradient(0, i * ch, 0, (i + 1) * ch); gr.addColorStop(0, '#2a2a2a'); gr.addColorStop(.9, '#e8e8e8'); gr.addColorStop(.935, '#ffffff'); gr.addColorStop(.95, '#000000'); gr.addColorStop(1, '#141414'); hg.fillStyle = gr; hg.fillRect(0, i * ch, w, ch); }
      // faint dirt streaks under each lip
      g.globalAlpha = .05; for (let i = 0; i < 40; i++) { g.fillStyle = '#6b6252'; const x = R(0, w), y = R(0, h); wrapped(w, h, x, y, 30, (xx, yy) => g.fillRect(xx, yy, R(2, 8), R(10, 40))); } g.globalAlpha = 1; });
    T.siding = tex(c); T.sidingN = normalFromHeight(hc, 5); }

  // ---- 3-tab asphalt shingles: 7 courses/metre, staggered keyways, granules, per-tab tone
  { const [c, hc] = both(N, N, (g, hg, w, h, c, hc) => { const rows = 7, rh = h / rows, tw = w / 3;
      const tone = []; for (let r = 0; r < rows; r++) for (let t = 0; t < 4; t++) tone.push(R(.82, 1.12));
      pixels(c, (u, v, x, y) => { const r = Math.floor(v * rows), off = (r % 2) * tw / 2, t = Math.floor(((x + off) % w) / tw), f = tone[r * 4 + t], gr = (rnd() - .5) * 40 + pnoise(u * 60, v * 60, 60) * 8;
        const inRow = (v * rows) % 1, edge = inRow > .9 ? .55 : 1; const k = (54 + gr) * f * edge; return [k, k + 1, k + 4]; });
      hg.fillStyle = '#000'; hg.fillRect(0, 0, w, h);
      for (let r = 0; r < rows; r++) { const off = (r % 2) * tw / 2; const gr = hg.createLinearGradient(0, r * rh, 0, (r + 1) * rh); gr.addColorStop(0, '#303030'); gr.addColorStop(.88, '#d0d0d0'); gr.addColorStop(.9, '#ffffff'); gr.addColorStop(1, '#ffffff'); hg.fillStyle = gr; hg.fillRect(0, r * rh, w, rh);
        g.fillStyle = 'rgba(8,8,10,.85)'; hg.fillStyle = '#101010'; for (let x = -tw; x < w + tw; x += tw) { const kx = x + off; g.fillRect(kx - 2, r * rh + rh * .45, 4, rh * .55); hg.fillRect(kx - 2, r * rh + rh * .45, 4, rh * .55); } } });
    T.shingle = tex(c); T.shingleN = normalFromHeight(hc, 4); }

  // ---- beadboard (porch ceiling): 0.1 m boards with a V-groove and bead
  { const [c, hc] = both(N, N, (g, hg, w, h, c, hc) => { pixels(c, (u, v) => { const k = 238 + pfbm(u * 4, v * 30, 4, 4, 30) * 5; return [k - 6, k - 1, k + 2]; });
      pixels(hc, u => { const p = (u * 10) % 1; const k = p < .04 ? 30 : p < .1 ? 150 + Math.sin((p - .04) / .06 * Math.PI) * 100 : 200; return [k, k, k]; }); });
    T.bead = tex(c); T.beadN = normalFromHeight(hc, 3); }

  // ---- porch floor: painted tongue-and-groove boards running toward the street, worn paths
  { const [c, hc] = both(N, N, (g, hg, w, h, c, hc) => { const nb = 13;
      pixels(c, (u, v) => { const b = Math.floor(u * nb), p = (u * nb) % 1, wear = Math.max(0, pfbm(u * 3, v * 3, 3) * 1.6 - .2), grain = pnoise(u * nb * 2, v * 50 + b * 7, nb * 2, 50) * 6;
        const base = [36, 86, 62].map((x, i) => x + grain + wear * [70, 50, 40][i]); if (p < .05) return base.map(x => x * .45); return base; });
      pixels(hc, (u, v) => { const p = (u * 13) % 1; const k = p < .05 ? 20 : 210 + pnoise(u * 13, v * 4, 13, 4) * 30; return [k, k, k]; }); });
    T.floor = tex(c); T.floorN = normalFromHeight(hc, 3); }

  // ---- paint grain for trim (very subtle, just enough not to look like plastic)
  { const c = pixels(canvas(256), (u, v) => { const k = 244 + pfbm(u * 8, v * 8, 8) * 7 + pnoise(u * 120, v * 3, 120, 3) * 3; return [k, k, k]; });
    const hc = pixels(canvas(256), (u, v) => { const k = 128 + pnoise(u * 120, v * 3, 120, 3) * 20 + pfbm(u * 20, v * 20, 20) * 15; return [k, k, k]; });
    T.paint = tex(c, { repeat: [1, 1] }); T.paintN = normalFromHeight(hc, 1); }

  // ---- red brick, 0.6 m tile: 3 bricks x 8 courses, recessed light mortar
  { const [c, hc] = both(N, N, (g, hg, w, h, c, hc) => { g.fillStyle = '#a49c8e'; g.fillRect(0, 0, w, h); hg.fillStyle = '#202020'; hg.fillRect(0, 0, w, h); const bw = w / 3, bh = h / 8, m = Math.max(2, w / 128);
      for (let r = 0; r < 8; r++) for (let i = -1; i < 4; i++) { const x = i * bw + (r % 2) * bw / 2; const hue = R(4, 16), l = R(28, 40); g.fillStyle = `hsl(${hue},${R(42, 58)}%,${l}%)`; g.fillRect(x + m, r * bh + m, bw - 2 * m, bh - 2 * m);
        for (let k = 0; k < 40; k++) { g.fillStyle = `hsla(${hue},40%,${l + R(-10, 10)}%,.5)`; g.fillRect(x + m + R(0, bw - 2 * m), r * bh + m + R(0, bh - 2 * m), R(1, 4), R(1, 3)); }
        hg.fillStyle = `rgb(${R(200, 240)},${R(200, 240)},${R(200, 240)})`; hg.fillRect(x + m, r * bh + m, bw - 2 * m, bh - 2 * m); } });
    T.brick = tex(c); T.brickN = normalFromHeight(hc, 3); }

  // ---- concrete sidewalk slab (1.5 m): stains, broom lines, tooled joint at the edges, one hairline crack
  { const [c, hc] = both(N, N, (g, hg, w, h, c, hc) => {
      pixels(c, (u, v, x, y) => { const e = Math.min(u, v, 1 - u, 1 - v); const k = 182 + pfbm(u * 5, v * 5, 5) * 18 + pnoise(u * 160, v * 6, 160, 6) * 4 + (rnd() - .5) * 10 - (e < .01 ? 60 : 0); return [k, k - 2, k - 7]; });
      pixels(hc, (u, v) => { const e = Math.min(u, v, 1 - u, 1 - v); const k = e < .012 ? 20 : 180 + pnoise(u * 160, v * 6, 160, 6) * 25 + (rnd() - .5) * 30; return [k, k, k]; });
      g.strokeStyle = 'rgba(70,66,60,.55)'; g.lineWidth = 1.2; g.beginPath(); let x = R(.2, .8) * w, y = 0; g.moveTo(x, y); while (y < h * .6) { x += R(-6, 6); y += R(4, 10); g.lineTo(x, y); } g.stroke(); });
    T.concrete = tex(c); T.concreteN = normalFromHeight(hc, 2); }

  // ---- old asphalt (4 m tile): aggregate, tar patches, cracks
  { const [c, hc] = both(N, N, (g, hg, w, h, c, hc) => {
      pixels(c, (u, v) => { const k = 72 + pfbm(u * 6, v * 6, 6) * 14 + (rnd() - .5) * 26; return [k, k, k + 2]; });
      pixels(hc, () => { const k = 128 + (rnd() - .5) * 120; return [k, k, k]; });
      for (let i = 0; i < 3; i++) { g.fillStyle = 'rgba(30,30,32,.55)'; const x = R(0, w), y = R(0, h); wrapped(w, h, x, y, 80, (xx, yy) => { g.beginPath(); g.ellipse(xx, yy, R(30, 80), R(15, 40), R(0, 3), 0, 7); g.fill(); }); }
      g.strokeStyle = 'rgba(20,20,22,.8)'; g.lineWidth = 1.5; for (let i = 0; i < 4; i++) { g.beginPath(); let x = R(0, w), y = R(0, h); g.moveTo(x, y); for (let k = 0; k < 20; k++) { x += R(-10, 10); y += R(-10, 10); g.lineTo(x, y); } g.stroke(); } });
    T.asphalt = tex(c); T.asphaltN = normalFromHeight(hc, 1.2); }

  // ---- gravel (1 m): thousands of shaded pebbles
  { const [c, hc] = both(N, N, (g, hg, w, h, c, hc) => { g.fillStyle = '#6d6558'; g.fillRect(0, 0, w, h); hg.fillStyle = '#000'; hg.fillRect(0, 0, w, h);
      const cols = ['#d8d0c0', '#a39886', '#c9bfa9', '#8f8574', '#e6e0d4', '#b5ab98', '#cfc6b2', '#9a8f7c'], n = low ? 2500 : 9000, sc = N / 512;
      for (let i = 0; i < n; i++) { const x = R(0, w), y = R(0, h), r = R(1.6, 4.8) * sc, a = R(0, 3), col = pick(cols);
        wrapped(w, h, x, y, r + 2, (xx, yy) => { g.fillStyle = 'rgba(30,26,20,.5)'; g.beginPath(); g.ellipse(xx + r * .3, yy + r * .35, r, r * .75, a, 0, 7); g.fill();
          g.fillStyle = col; g.beginPath(); g.ellipse(xx, yy, r, r * .75, a, 0, 7); g.fill();
          const gr = hg.createRadialGradient(xx, yy, 0, xx, yy, r); gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#333'); hg.fillStyle = gr; hg.beginPath(); hg.ellipse(xx, yy, r, r * .75, a, 0, 7); hg.fill(); }); } });
    T.gravel = tex(c); T.gravelN = normalFromHeight(hc, 3); }

  // ---- lawn base (3 m): blades + clover-ish patches (the ground mesh adds big patchiness with vertex colours)
  { const c = canvas(N), g = c.getContext('2d'); pixels(c, (u, v) => { const n = pfbm(u * 8, v * 8, 8); return [96 + n * 30, 128 + n * 30, 62 + n * 18]; });
    g.lineWidth = 1.2; for (let i = 0; i < (low ? 6000 : 22000); i++) { const x = R(0, c.width), y = R(0, c.height); g.strokeStyle = pick(['#5c7a34', '#7d9a48', '#94ad58', '#4a6a2a', '#a8a868', '#6f8c3e']); g.globalAlpha = R(.35, .85); g.beginPath(); g.moveTo(x, y); g.lineTo(x + R(-3, 3), y - R(4, 11)); g.stroke(); } g.globalAlpha = 1;
    T.grass = tex(c); }

  // ---- barks
  const bark = (base, dark, light, stretch, str) => { const [c, hc] = both(256, 512, () => {}); const ky = Math.max(1, Math.round(6 / stretch));
    pixels(hc, (u, v) => { const n = pfbm(u * 6, v * ky, 6, 5, ky); const f = Math.pow(Math.abs(Math.sin((u * 6 + n * 1.4) * Math.PI)), .6); const k = 40 + f * 200; return [k, k, k]; });
    const hd = hc.getContext('2d').getImageData(0, 0, 256, 512).data;
    pixels(c, (u, v, x, y) => { const hgt = hd[(y * 256 + x) * 4] / 255, n = pnoise(u * 30, v * 60, 30, 60) * .1; const t = Math.min(1, Math.max(0, hgt + n)); return [0, 1, 2].map(i => dark[i] + (light[i] - dark[i]) * t); });
    return [tex(c), normalFromHeight(hc, str)]; };
  [T.oakBark, T.oakBarkN] = bark(0, [38, 32, 27], [112, 100, 88], 3, 4);
  [T.cedarBark, T.cedarBarkN] = bark(0, [70, 34, 22], [168, 104, 74], 8, 3);
  [T.myrtleBark, T.myrtleBarkN] = bark(0, [120, 104, 88], [196, 180, 160], 1.2, 1);

  // ---- weathered fence boards (1.8 m tile): grey-brown cedar, grain, nail heads
  { const [c, hc] = both(N, N, (g, hg, w, h, c, hc) => { const nb = 12;
      const tone = Array.from({ length: nb }, () => R(.8, 1.15));
      pixels(c, (u, v) => { const b = Math.floor(u * nb), p = (u * nb) % 1, gr = pnoise(u * nb * 3 + b, v * 30, nb * 3, 30) * 14 + pfbm(u * 2, v * 4, 2, 4, 4) * 12; const f = tone[b] * (p < .03 ? .4 : 1); return [(118 + gr) * f, (100 + gr) * f, (82 + gr) * f]; });
      pixels(hc, (u, v) => { const p = (u * 12) % 1; const k = p < .03 ? 10 : 160 + pnoise(u * 36, v * 30, 36, 30) * 50; return [k, k, k]; }); });
    T.fence = tex(c); T.fenceN = normalFromHeight(hc, 3); }

  // ---- lattice skirt with real holes (alpha), 0.5 m tile
  { const c = canvas(256), g = c.getContext('2d'); g.clearRect(0, 0, 256, 256); g.lineCap = 'butt';
    for (const dir of [1, -1]) for (let i = -4; i < 8; i++) { g.strokeStyle = dir > 0 ? '#e9ece6' : '#ffffff'; g.lineWidth = 26; g.beginPath(); if (dir > 0) { g.moveTo(i * 64, 0); g.lineTo(i * 64 + 256, 256); } else { g.moveTo(i * 64 + 256, 0); g.lineTo(i * 64, 256); } g.stroke(); }
    T.lattice = tex(c); }

  // ---- foliage cards (alpha). Leaves drawn light + neutral so per-instance colour does the tinting.
  const leafCard = (n, size, drawLeaf, w = 512, h = 512) => { const c = canvas(w, h), g = c.getContext('2d');
    g.strokeStyle = 'rgba(90,80,64,.9)'; g.lineWidth = 2; const twigs = [];
    for (let i = 0; i < 6; i++) { const x0 = w / 2 + R(-30, 30), y0 = h * .95; let x = x0, y = y0; const a = R(-1.2, 1.2) - Math.PI / 2; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 10; k++) { x += Math.cos(a + R(-.3, .3)) * h * .07; y += Math.sin(a + R(-.3, .3)) * h * .07; g.lineTo(x, y); twigs.push([x, y]); } g.stroke(); }
    for (let i = 0; i < n; i++) { const [tx, ty] = pick(twigs); const x = tx + R(-size * 2, size * 2), y = ty + R(-size * 2, size * 2); const dx = x - w / 2, dy = y - h / 2; if (dx * dx / (w * w * .2) + dy * dy / (h * h * .2) > 1) continue; drawLeaf(g, x, y, size * R(.7, 1.2), R(0, 6.28)); }
    return tex(c, { aniso: 4 }); };
  const ovalLeaf = (g, x, y, s, a) => { const l = R(150, 235); g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = `rgb(${l * .86},${l},${l * .78})`; g.beginPath(); g.moveTo(-s, 0); g.quadraticCurveTo(0, -s * .55, s, 0); g.quadraticCurveTo(0, s * .55, -s, 0); g.fill();
    g.strokeStyle = `rgba(0,0,0,.18)`; g.lineWidth = 1; g.beginPath(); g.moveTo(-s, 0); g.lineTo(s, 0); g.stroke(); g.restore(); };
  T.leafOak = leafCard(low ? 260 : 520, 13, ovalLeaf);
  T.leafBroad = leafCard(low ? 160 : 300, 22, ovalLeaf);
  T.leafCedar = leafCard(low ? 900 : 1800, 6, (g, x, y, s, a) => { const l = R(150, 230); g.strokeStyle = `rgb(${l * .82},${l},${l * .86})`; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * s * 2.2, y + Math.sin(a) * s * 2.2); g.stroke(); });
  // grass tuft card
  { const c = canvas(256, 128), g = c.getContext('2d'); for (let i = 0; i < 70; i++) { const x = R(10, 246), hgt = R(50, 125), lean = R(-25, 25), wdt = R(2.5, 5); const gr = g.createLinearGradient(0, 128, 0, 128 - hgt); gr.addColorStop(0, '#5e6e44'); gr.addColorStop(1, pick(['#e4ecc4', '#d6e2b0', '#eef0cc', '#c8d49e'])); g.fillStyle = gr;
      g.beginPath(); g.moveTo(x - wdt, 128); g.quadraticCurveTo(x + lean * .3, 128 - hgt * .6, x + lean, 128 - hgt); g.quadraticCurveTo(x + lean * .3 + wdt * .3, 128 - hgt * .6, x + wdt, 128); g.fill(); }
    T.grassCard = tex(c, { aniso: 4 }); }
  // fallen leaves card (lying flat on the ground)
  T.fallen = leafCard(70, 14, (g, x, y, s, a) => { ovalLeaf(g, x, y, s, a); }, 256, 256);
  // window interiors: lace, a half-pulled shade, blinds, drapes (dim rooms behind the glass)
  T.interiors = [0, 1, 2, 3].map(kind => { const c = canvas(256, 384), g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 384); gr.addColorStop(0, '#2c2620'); gr.addColorStop(1, '#141210'); g.fillStyle = gr; g.fillRect(0, 0, 256, 384);
    g.fillStyle = 'rgba(80,66,50,.6)'; g.fillRect(R(20, 140), R(180, 260), R(60, 110), 200);   // furniture silhouette
    if (kind === 0) { g.fillStyle = 'rgba(236,230,214,.62)'; g.fillRect(0, 0, 256, 384); g.strokeStyle = 'rgba(255,255,255,.4)'; for (let i = 0; i < 260; i++) { g.beginPath(); g.arc(R(0, 256), R(0, 384), R(3, 12), 0, 7); g.stroke(); } }
    if (kind === 1) { g.fillStyle = '#d9cfb6'; g.fillRect(0, 0, 256, R(120, 200)); g.fillStyle = '#b9ad92'; g.fillRect(0, 0, 256, 8); g.strokeStyle = '#8a7f68'; g.beginPath(); g.arc(128, 214, 8, 0, 7); g.stroke(); }
    if (kind === 2) { for (let y = 0; y < 384; y += 11) { g.fillStyle = '#e4e0d6'; g.fillRect(0, y, 256, 8); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, y + 8, 256, 1); } }
    if (kind === 3) { for (const s of [0, 1]) { const x0 = s ? 256 - 70 : 0; for (let i = 0; i < 7; i++) { g.fillStyle = `hsl(${pick([350, 30, 200])},30%,${R(22, 34)}%)`; g.fillRect(x0 + i * 10, 0, 10, 384); } } g.fillStyle = 'rgba(236,230,214,.35)'; g.fillRect(70, 0, 116, 384); }
    return tex(c, { aniso: 2 }); });
  // clouds for the sky dome
  { const c = canvas(low ? 512 : 1024, low ? 256 : 512); pixels(c, (u, v) => { const n = pfbm(u * 6, v * 3, 6, 5, 3), m = Math.max(0, n * 1.8 + .05 - Math.abs(v - .5) * .3); const a = Math.min(1, m * 1.6) * 255; const l = 240 + n * 15; return [l, l, l + 4, a]; });
    T.clouds = tex(c, { srgb: true }); }

  // ------------------------------------------------------------ interior surfaces
  // oak strip flooring (1.2 m tile): 8 strips, staggered butt joints, grain, satin finish
  { const [c, hc] = both(N, N, (g, hg, w, h, c, hc) => { const nb = 8, bw = w / nb, tone = Array.from({ length: nb * 3 }, () => R(.82, 1.12)), cut = Array.from({ length: nb }, () => R(.1, .9));
      pixels(c, (u, v) => { const b = Math.floor(u * nb), p = (u * nb) % 1, seg = v < cut[b] ? 0 : 1, f = tone[b * 3 + seg];
        const gr = pnoise(u * nb * 2 + b * 3.1, v * 40, nb * 2, 40) * 16 + pfbm(u * nb, v * 6 + b, nb, 3, 6) * 18 + Math.sin((v * 90 + pnoise(u * nb, v * 8, nb, 8) * 4) * 1.3) * 5;
        const edge = p < .03 || p > .97 || Math.abs(v - cut[b]) < .004 ? .5 : 1; return [(150 + gr) * f * edge, (102 + gr * .8) * f * edge, (62 + gr * .5) * f * edge]; });
      pixels(hc, (u, v) => { const b = Math.floor(u * 8), p = (u * 8) % 1; const k = p < .03 || p > .97 || Math.abs(v - cut[b]) < .004 ? 30 : 200 + pnoise(u * 16, v * 40, 16, 40) * 25; return [k, k, k]; }); });
    T.hardwood = tex(c, { aniso: 16 }); T.hardwoodN = normalFromHeight(hc, 2); }
  // wallpaper (0.6 m tile): cream with a faded rose-and-stripe pattern, slightly aged
  { const c = canvas(N), g = c.getContext('2d'), w = N; pixels(c, (u, v) => { const k = 226 + pfbm(u * 4, v * 4, 4) * 8; const st = ((u * 12) % 1) < .08 ? -10 : 0; return [k + st, k - 8 + st, k - 26 + st]; });
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const x = (i + (j % 2) * .5) * w / 6 + w / 24, y = j * w / 6 + w / 12; g.save(); g.translate(x % w, y);
      g.fillStyle = 'rgba(160,82,84,.32)'; for (let a = 0; a < 5; a++) { g.beginPath(); g.ellipse(Math.cos(a * 1.256) * w / 90, Math.sin(a * 1.256) * w / 90, w / 70, w / 110, a * 1.256, 0, 7); g.fill(); }
      g.fillStyle = 'rgba(84,110,70,.3)'; g.beginPath(); g.ellipse(-w / 50, w / 40, w / 60, w / 160, -.6, 0, 7); g.fill(); g.beginPath(); g.ellipse(w / 50, w / 40, w / 60, w / 160, .6, 0, 7); g.fill(); g.restore(); }
    T.wallpaper = tex(c, { aniso: 8 }); }
  // smooth plaster with a faint trowel texture
  { const [c, hc] = both(256, 256, (g, hg, w, h, c, hc) => { pixels(c, (u, v) => { const k = 236 + pfbm(u * 6, v * 6, 6, 4) * 7; return [k, k - 2, k - 6]; }); pixels(hc, (u, v) => { const k = 128 + pfbm(u * 10, v * 10, 10, 4) * 40; return [k, k, k]; }); });
    T.plaster = tex(c); T.plasterN = normalFromHeight(hc, .8); }
  // checker vinyl for the kitchen (0.6 m tile = 2x2 tiles)
  { const c = canvas(256); pixels(c, (u, v) => { const ch = (Math.floor(u * 2) + Math.floor(v * 2)) % 2, n = pfbm(u * 8, v * 8, 8) * 6, e = (u * 2) % 1 < .01 || (v * 2) % 1 < .01 ? -30 : 0; const k = ch ? 232 + n : 58 + n; return [k + e, k + e, k + e + (ch ? -6 : 4)]; }); T.vinyl = tex(c); }
  // upholstery weave
  { const [c, hc] = both(256, 256, (g, hg, w, h, c, hc) => { pixels(c, (u, v) => { const k = 200 + (Math.sin(u * 256) * Math.sin(v * 256)) * 16 + pfbm(u * 8, v * 8, 8) * 14; return [k, k, k]; }); pixels(hc, (u, v) => { const k = 128 + Math.sin(u * 400) * 60 * (Math.sin(v * 400) > 0 ? 1 : -1); return [k, k, k]; }); });
    T.fabric = tex(c); T.fabricN = normalFromHeight(hc, 1.2); }
  // furniture wood (walnut-ish, 1 m tile)
  { const [c, hc] = both(N / 2, N / 2, (g, hg, w, h, c, hc) => { pixels(c, (u, v) => { const n = pfbm(u * 3, v * 18, 3, 4, 18), r = Math.sin((u * 26 + n * 3) * Math.PI) * .5 + .5, k = 1 + n * .25 - r * .18; return [128 * k, 80 * k, 48 * k]; });
      pixels(hc, (u, v) => { const n = pfbm(u * 3, v * 18, 3, 4, 18); const k = 128 + Math.sin((u * 26 + n * 3) * Math.PI) * 30; return [k, k, k]; }); });
    T.wood = tex(c); T.woodN = normalFromHeight(hc, 1); }
  // daylight seen through an inside window: soft sky, trees, a bright haze (unlit)
  { const c = canvas(256, 384), g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 384); gr.addColorStop(0, '#dbe9f4'); gr.addColorStop(.5, '#eef3f0'); gr.addColorStop(.62, '#a8b98e'); gr.addColorStop(1, '#6f8458'); g.fillStyle = gr; g.fillRect(0, 0, 256, 384);
    g.globalAlpha = .45; for (let i = 0; i < 70; i++) { g.fillStyle = pick(['#5d7a44', '#78925a', '#4c6838']); g.beginPath(); g.arc(R(0, 256), R(120, 260), R(14, 40), 0, 7); g.fill(); } g.globalAlpha = 1;
    const hz = g.createRadialGradient(128, 160, 10, 128, 160, 260); hz.addColorStop(0, 'rgba(255,252,240,.55)'); hz.addColorStop(1, 'rgba(255,252,240,0)'); g.fillStyle = hz; g.fillRect(0, 0, 256, 384);
    T.daylight = tex(c, { aniso: 2 }); }

  // ------------------------------------------------------------ materials
  const std = o => new THREE.MeshStandardMaterial(o), rep = (t, x, y = x) => { const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; return c; };
  const paint = (color, rough = .55) => std({ color, map: T.paint, normalMap: T.paintN, normalScale: new THREE.Vector2(.4, .4), roughness: rough });
  const M = {
    T,
    siding: std({ map: T.siding, normalMap: T.sidingN, normalScale: new THREE.Vector2(1.2, 1.2), roughness: .78, color: 0xffffff }),
    trim: paint(0xf4f3ee, .5), green: paint(0x1b4433, .45), greenDark: paint(0x153528, .5), black: paint(0x1a1b1c, .5),
    gableBoard: std({ map: T.bead, normalMap: T.beadN, color: 0x1f4a37, roughness: .55 }),
    floor: std({ map: T.floor, normalMap: T.floorN, roughness: .55 }),
    ceiling: std({ map: rep(T.bead, 1), normalMap: rep(T.beadN, 1), color: 0xeef3f1, roughness: .7 }),
    shingle: std({ map: T.shingle, normalMap: T.shingleN, normalScale: new THREE.Vector2(1.3, 1.3), roughness: .92 }),
    brick: std({ map: rep(T.brick, 1 / .6), normalMap: rep(T.brickN, 1 / .6), roughness: .95 }),
    concrete: std({ map: rep(T.concrete, 1 / 1.5), normalMap: rep(T.concreteN, 1 / 1.5), roughness: .95 }),
    asphalt: std({ map: rep(T.asphalt, 1 / 4), normalMap: rep(T.asphaltN, 1 / 4), roughness: .95 }),
    gravel: std({ map: T.gravel, normalMap: T.gravelN, normalScale: new THREE.Vector2(1.4, 1.4), roughness: 1 }),
    curb: std({ map: rep(T.concrete, 1 / 1.5), normalMap: rep(T.concreteN, 1 / 1.5), color: 0xd8d4cc, roughness: .9 }),
    grass: std({ map: rep(T.grass, 1 / 3), roughness: 1, vertexColors: true }),
    oakBark: std({ map: T.oakBark, normalMap: T.oakBarkN, roughness: 1 }),
    cedarBark: std({ map: T.cedarBark, normalMap: T.cedarBarkN, roughness: 1 }),
    myrtleBark: std({ map: T.myrtleBark, normalMap: T.myrtleBarkN, roughness: .8 }),
    fence: std({ map: rep(T.fence, 1 / 1.8), normalMap: rep(T.fenceN, 1 / 1.8), roughness: .95 }),
    lattice: std({ map: rep(T.lattice, 2), color: 0x2a5a42, alphaTest: .5, side: THREE.DoubleSide, roughness: .7 }),
    crawl: std({ color: 0x0c0b0a, roughness: 1 }),
    iron: std({ color: 0x18191b, roughness: .42, metalness: .65 }),
    galv: std({ color: 0x9a9fa2, roughness: .45, metalness: .8 }),
    pole: std({ map: rep(T.fence, 1 / 2), color: 0x9a8a78, roughness: 1 }),
    soil: std({ color: 0x3a2c20, roughness: 1 }),
    mulch: std({ map: rep(T.gravel, 2), color: 0x6a4630, roughness: 1 }),
    glass: std({ color: 0x0b0f14, roughness: .03, metalness: 1, transparent: true, opacity: .26, envMapIntensity: 1.6, depthWrite: false }),
    doorWood: paint(0x6e3420, .45), brass: std({ color: 0xc9a24a, roughness: .3, metalness: 1 }),
    terracotta: std({ color: 0xa65a38, roughness: .9 }), cushion: std({ color: 0x7c2a26, roughness: .95 }),
    screen: std({ color: 0x0b0d0c, roughness: .9, transparent: true, opacity: .42, depthWrite: false, side: THREE.DoubleSide }),
    lace: std({ color: 0xebe6d8, roughness: .95, transparent: true, opacity: .82 }),
    garageDoor: paint(0xf2f0ea, .5), condenser: std({ color: 0xb9b6ad, roughness: .55, metalness: .2 }),
    sign: std({ color: 0xf6f6f2, roughness: .6 }), white: paint(0xf4f3ee, .5), blue: paint(0x2c4f7a, .5),
    rubber: std({ color: 0x1d4a2a, roughness: .7 }),
    // interior
    hardwood: std({ map: rep(T.hardwood, 1 / 1.2), normalMap: rep(T.hardwoodN, 1 / 1.2), normalScale: new THREE.Vector2(.6, .6), roughness: .38, envMapIntensity: .7 }),
    wallpaper: std({ map: rep(T.wallpaper, 1 / .6), roughness: .85 }),
    plaster: std({ map: T.plaster, normalMap: T.plasterN, color: 0xf3efe4, roughness: .9 }),
    plasterGreen: std({ map: T.plaster, normalMap: T.plasterN, color: 0xc9d6c2, roughness: .9 }),
    vinyl: std({ map: rep(T.vinyl, 1 / .6), roughness: .35 }),
    ceilingIn: std({ map: T.plaster, normalMap: T.plasterN, color: 0xfbf8f0, roughness: .95 }),
    daylight: new THREE.MeshBasicMaterial({ map: T.daylight, toneMapped: true, color: 0xffffff }),
    fabric: std({ map: T.fabric, normalMap: T.fabricN, color: 0x7a3b2e, roughness: .95 }),
    wood: std({ map: T.wood, normalMap: T.woodN, roughness: .5 }),
  };
  M.interiors = T.interiors.map(t => std({ map: t, roughness: .9, color: 0x9a9a9a }));
  // painted siding in other colours for the houses down the street
  M.sidingTint = [0xfffdf6, 0xf2e6c2, 0xd8e2cf, 0xd2e0ea, 0xeadfcf, 0xf4d9c6].map(c => std({ map: T.siding, normalMap: T.sidingN, normalScale: new THREE.Vector2(1.2, 1.2), roughness: .78, color: c }));
  M.trimTint = [0x2c4f7a, 0x5a2a22, 0x2f4a3a, 0x4a4a4a, 0xf4f3ee, 0x6b5a3a].map(c => paint(c, .5));
  return M;
}
