// Movable furniture for the Clements St house and yard. Every piece is built from primitives at load time,
// merged per material, with its origin on the floor at the centre of its footprint and its front facing +z.
import { THREE, mergeGeometries, lathe, canvas, tex } from './kit.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
const at = (x, y, z, ry = 0, rx = 0, rz = 0) => new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s);

// collects geometry per material, then merges it into one mesh per material
class Piece {
  constructor() { this.parts = new Map(); this.extra = []; }
  geo(g, mat, m) { const x = (g.index ? g.toNonIndexed() : g.clone()); if (m) x.applyMatrix4(m); for (const k of Object.keys(x.attributes)) if (!['position', 'normal', 'uv'].includes(k)) x.deleteAttribute(k); x.clearGroups(); (this.parts.get(mat) || this.parts.set(mat, []).get(mat)).push(x); return this; }
  box(w, h, d, mat, x, y, z, ry = 0) { return this.geo(new THREE.BoxGeometry(w, h, d), mat, at(x, y + h / 2, z, ry)); }
  rbox(w, h, d, r, mat, x, y, z, ry = 0, rx = 0) { return this.geo(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2)), mat, at(x, y + h / 2, z, ry, rx)); }
  cyl(r0, r1, h, mat, x, y, z, seg = 16, rx = 0, rz = 0) { return this.geo(new THREE.CylinderGeometry(r1, r0, h, seg), mat, at(x, y + h / 2, z, 0, rx, rz)); }
  leg(x, z, h, r, mat, y = 0) { return this.cyl(r, r * .8, h, mat, x, y, z, 10); }
  done() { const g = new THREE.Group(); for (const [mat, gs] of this.parts) { const mesh = new THREE.Mesh(mergeGeometries(gs), mat); mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh); } for (const o of this.extra) g.add(o); return g; }
}

let MM = null;   // extra materials, made once
function mats(M) {
  if (MM) return MM;
  const std = o => new THREE.MeshStandardMaterial(o);
  const fab = (color) => std({ map: M.T.fabric, normalMap: M.T.fabricN, color, roughness: .95 });
  MM = {
    sofa: fab(0x6e4a3a), chair: fab(0x3f5a48), floral: fab(0x9b6a58), bed: fab(0xe9e2d0), blanket: fab(0x34507a), cushionRed: fab(0x7c2a26),
    oak: std({ map: M.T.wood, normalMap: M.T.woodN, color: 0xe0b88a, roughness: .5 }), walnut: M.wood, white: M.trim, black: M.black,
    beige: std({ color: 0xd9d0b8, roughness: .55 }), beigeDark: std({ color: 0x9f9680, roughness: .6 }), steel: std({ color: 0xc8ccd0, roughness: .3, metalness: .85 }),
    chrome: std({ color: 0xe8eaec, roughness: .12, metalness: 1 }), counter: std({ color: 0xd8cfc0, roughness: .35 }), enamel: std({ color: 0xf6f4ee, roughness: .25 }),
    shade: std({ color: 0xf3e6c8, emissive: 0xffc77a, emissiveIntensity: .9, roughness: .8, side: THREE.DoubleSide }),
    glassTV: std({ color: 0x0c1410, roughness: .08, metalness: .2, emissive: 0x0a1810, emissiveIntensity: .6 }),
    leaf: std({ color: 0x3e6e34, roughness: .7, side: THREE.DoubleSide }), soil: M.soil, terracotta: M.terracotta, brass: M.brass,
    rug: (() => { const c = canvas(512, 340), g = c.getContext('2d'); g.fillStyle = '#7a2a22'; g.fillRect(0, 0, 512, 340); g.strokeStyle = '#d8b46a'; g.lineWidth = 10; g.strokeRect(18, 18, 476, 304); g.strokeStyle = '#1f3a5a'; g.lineWidth = 16; g.strokeRect(40, 40, 432, 260);
      g.fillStyle = '#d8b46a'; for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { g.save(); g.translate(100 + i * 63, 105 + j * 65); g.rotate(Math.PI / 4); g.fillRect(-16, -16, 32, 32); g.fillStyle = '#1f3a5a'; g.fillRect(-7, -7, 14, 14); g.fillStyle = '#d8b46a'; g.restore(); }
      const im = g.getImageData(0, 0, 512, 340); for (let i = 0; i < im.data.length; i += 4) { const n = (Math.random() - .5) * 26; im.data[i] += n; im.data[i + 1] += n; im.data[i + 2] += n; } g.putImageData(im, 0, 0);
      const t = tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return std({ map: t, roughness: 1 }); })(),
    leather: std({ color: 0x6a4632, roughness: .42, normalMap: M.T.fabricN, normalScale: new THREE.Vector2(.25, .25) }), oxblood: std({ color: 0x4c1d1a, roughness: .36 }),
    darkwood: std({ map: M.T.wood, normalMap: M.T.woodN, color: 0x6a3420, roughness: .3 }), gold: std({ color: 0xc9a24a, roughness: .32, metalness: .85 }),
    glassTop: std({ color: 0x2a1a12, roughness: .05, metalness: .3 }), tvOff: std({ color: 0x08090b, roughness: .1, metalness: .4 }),
    photos: (() => { const c = canvas(512, 128), g = c.getContext('2d'); for (let i = 0; i < 8; i++) { const x = i * 64; g.fillStyle = ['#e9e4da', '#c8b89a', '#3a2f2a', '#8fa3b8'][i % 4]; g.fillRect(x, 0, 64, 128);
        g.fillStyle = `hsl(${20 + i * 9},35%,${28 + (i % 3) * 8}%)`; g.beginPath(); g.ellipse(x + 32, 52, 13, 16, 0, 0, 7); g.fill(); g.fillRect(x + 14, 72, 36, 56); g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeRect(x + 2, 2, 60, 124); }
      return std({ map: tex(c), roughness: .3 }); })(),
    rugGreen: (() => { const c = canvas(512, 380), g = c.getContext('2d'); g.fillStyle = '#123a24'; g.fillRect(0, 0, 512, 380);
      const flower = (x, y, r, col) => { g.fillStyle = col; for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(x + Math.cos(i) * r * .55, y + Math.sin(i) * r * .55, r * .45, r * .3, i, 0, 7); g.fill(); } g.fillStyle = '#e8dcc0'; g.beginPath(); g.arc(x, y, r * .28, 0, 7); g.fill(); };
      g.strokeStyle = '#e8dcc0'; g.lineWidth = 10; g.strokeRect(16, 16, 480, 348); g.lineWidth = 3; g.strokeRect(46, 46, 420, 288);
      for (let x = 30; x < 500; x += 34) { flower(x, 31, 9, '#6b3a22'); flower(x, 349, 9, '#6b3a22'); } for (let y = 64; y < 330; y += 34) { flower(31, y, 9, '#6b3a22'); flower(481, y, 9, '#6b3a22'); }
      g.fillStyle = '#e8dcc0'; g.beginPath(); g.ellipse(256, 190, 110, 82, 0, 0, 7); g.fill(); g.fillStyle = '#123a24'; g.beginPath(); g.ellipse(256, 190, 96, 70, 0, 0, 7); g.fill();
      for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; flower(256 + Math.cos(a) * 70, 190 + Math.sin(a) * 50, 13, i % 2 ? '#7a4a2a' : '#c9b48a'); } flower(256, 190, 26, '#6b3a22');
      for (const [x, y] of [[110, 100], [400, 100], [110, 280], [400, 280], [160, 190], [352, 190]]) flower(x, y, 18, '#5a3220');
      const im = g.getImageData(0, 0, 512, 380); for (let i = 0; i < im.data.length; i += 4) { const n = (Math.random() - .5) * 20; im.data[i] += n; im.data[i + 1] += n; im.data[i + 2] += n; } g.putImageData(im, 0, 0);
      const t = tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return std({ map: t, roughness: 1 }); })(),
    lights: [0xff3030, 0x30ff50, 0x3080ff, 0xffc040, 0xffffff].map(c => std({ color: c, emissive: c, emissiveIntensity: 2.4, roughness: .4 })),
    needles: std({ color: 0x1d3d22, roughness: .9, side: THREE.DoubleSide }),
    wrap: [0x1f7a3a, 0xc02a2a, 0x2a5ac0, 0xe8e2d2].map(c => std({ color: c, roughness: .6 })),
    cloth: (() => { const c = canvas(512, 320), g = c.getContext('2d'); g.fillStyle = '#f4f0e6'; g.fillRect(0, 0, 512, 320); g.fillStyle = '#1f4a2a'; g.fillRect(0, 0, 512, 14); g.fillRect(0, 306, 512, 14); g.fillRect(0, 0, 14, 320); g.fillRect(498, 0, 14, 320);
      const poin = (x, y, r) => { for (let i = 0; i < 6; i++) { const a = i * 1.047; g.fillStyle = '#b0141c'; g.beginPath(); g.ellipse(x + Math.cos(a) * r * .5, y + Math.sin(a) * r * .5, r * .55, r * .2, a, 0, 7); g.fill(); } g.fillStyle = '#e8c040'; g.beginPath(); g.arc(x, y, r * .15, 0, 7); g.fill(); g.fillStyle = '#2f6a34'; g.fillRect(x + r * .5, y + r * .3, r * .5, r * .15); };
      for (let x = 30; x < 500; x += 44) { poin(x, 38, 18); poin(x + 20, 282, 18); } for (let y = 80; y < 260; y += 44) { poin(36, y, 16); poin(476, y, 16); } g.strokeStyle = '#b0141c'; g.lineWidth = 3; g.strokeRect(70, 70, 372, 180);
      return std({ map: tex(c), roughness: .9, side: THREE.DoubleSide }); })(),
    glassCab: std({ color: 0xdfe8ee, roughness: .05, metalness: .1, transparent: true, opacity: .22 }), china: std({ color: 0xf6f2ea, roughness: .25 }), cabLight: std({ color: 0xfff2d8, emissive: 0xffe2b0, emissiveIntensity: 1.2 }),
    greyWood: std({ normalMap: M.T.woodN, color: 0xcdc5b8, roughness: .55 }), wicker: std({ color: 0x6a5a44, roughness: .9, map: M.T.fabric, side: THREE.DoubleSide }),
    blanketGreen: fab(0x45503e), bedSheet: fab(0xe8d8a8), curtainSh: fab(0x8a7a6a),
    comforter: (() => { const c = canvas(256, 256), g = c.getContext('2d'); g.fillStyle = '#f2ece4'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 90; i++) { const x = (i % 9) * 30 + (i / 9 % 2) * 15, y = Math.floor(i / 9) * 26; g.fillStyle = ['#b8342a', '#d8783a', '#8a2a2a'][i % 3]; g.beginPath(); g.ellipse(x, y, 5, 10, .5, 0, 7); g.fill(); }
      const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return std({ map: t, roughness: .9 }); })(),
    plaid: (() => { const c = canvas(128, 128), g = c.getContext('2d'); g.fillStyle = '#263256'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 128; i += 32) { g.fillStyle = 'rgba(160,40,40,.8)'; g.fillRect(i + 4, 0, 4, 128); g.fillRect(0, i + 4, 128, 4); g.fillStyle = 'rgba(40,110,70,.7)'; g.fillRect(i + 18, 0, 8, 128); g.fillRect(0, i + 18, 128, 8); g.fillStyle = 'rgba(230,220,200,.6)'; g.fillRect(i + 12, 0, 2, 128); g.fillRect(0, i + 12, 128, 2); }
      const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); return std({ map: t, roughness: .95 }); })(),
    camGrid: (() => { const c = canvas(256, 150), g = c.getContext('2d'); for (let i = 0; i < 4; i++) { const x = (i % 2) * 128, y = Math.floor(i / 2) * 75; g.fillStyle = ['#7a7a5a', '#8a8070', '#6a7a6a', '#908a7a'][i]; g.fillRect(x, y, 128, 75);
        g.fillStyle = '#5a6a4a'; g.fillRect(x, y + 45, 128, 30); g.fillStyle = '#c0c0c8'; g.fillRect(x + 50 + i * 8, y + 40, 26, 14); g.strokeStyle = '#111'; g.strokeRect(x, y, 128, 75); } g.fillStyle = '#fff'; g.font = '9px monospace'; g.fillText('CAM 1  CAM 2  CAM 3  CAM 4', 4, 10);
      return std({ map: tex(c), emissive: 0xffffff, emissiveMap: tex(c), emissiveIntensity: .8 }); })(),
    books: (() => { const c = canvas(256, 64), g = c.getContext('2d'); let x = 0; while (x < 256) { const w = 6 + Math.random() * 10; g.fillStyle = `hsl(${[0, 25, 45, 120, 200, 220, 280][Math.random() * 7 | 0]},${30 + Math.random() * 30}%,${22 + Math.random() * 30}%)`; g.fillRect(x, 64 - (44 + Math.random() * 20), w - 1, 64); g.fillStyle = 'rgba(230,200,120,.6)'; g.fillRect(x + 1, 20 + Math.random() * 10, w - 3, 2); x += w; }
      const t = tex(c); t.wrapS = THREE.RepeatWrapping; return std({ map: t, roughness: .8, transparent: false }); })(),
  };
  return MM;
}

// ------------------------------------------------------------ the catalogue
// w/d: footprint (m). solid: blocks walking. cat: palette group.
export const CATALOG = {
  sofa: { label: 'Sofa', cat: 'Living', w: 2.1, d: .92, solid: true, build(M, A) { const p = new Piece(); const W = 2.1, D = .92;
      p.rbox(W, .32, D, .05, A.sofa, 0, .12, 0); p.rbox(W, .58, .24, .08, A.sofa, 0, .38, -D / 2 + .12, 0, -.08);
      for (const s of [-1, 1]) p.rbox(.22, .58, D, .08, A.sofa, s * (W / 2 - .11), .12, 0);
      for (let i = 0; i < 3; i++) { const x = -W / 2 + .22 + (W - .44) * (i + .5) / 3; p.rbox((W - .44) / 3 - .02, .16, D - .3, .07, A.sofa, x, .44, .1); p.rbox((W - .44) / 3 - .04, .42, .16, .07, A.sofa, x, .56, -D / 2 + .3, 0, -.15); }
      for (const [x, z] of [[-W / 2 + .1, -D / 2 + .1], [W / 2 - .1, -D / 2 + .1], [-W / 2 + .1, D / 2 - .1], [W / 2 - .1, D / 2 - .1]]) p.leg(x, z, .12, .03, A.walnut);
      p.rbox(.42, .38, .14, .06, A.floral, -W / 2 + .45, .6, -D / 2 + .38, .3, -.2); return p.done(); } },
  armchair: { label: 'Armchair', cat: 'Living', w: .95, d: .9, solid: true, build(M, A) { const p = new Piece(); p.rbox(.95, .3, .88, .05, A.chair, 0, .14, 0); p.rbox(.95, .62, .2, .08, A.chair, 0, .4, -.34, 0, -.1);
      for (const s of [-1, 1]) p.rbox(.18, .52, .88, .07, A.chair, s * .385, .14, 0); p.rbox(.6, .14, .62, .06, A.chair, 0, .44, .08);
      for (const [x, z] of [[-.4, -.36], [.4, -.36], [-.4, .36], [.4, .36]]) p.leg(x, z, .14, .025, A.walnut); return p.done(); } },
  recliner: { label: 'Recliner', cat: 'Living', w: .95, d: 1.0, solid: true, build(M, A) { const p = new Piece(); p.rbox(.9, .34, .9, .08, A.sofa, 0, .08, 0); p.rbox(.9, .8, .26, .1, A.sofa, 0, .3, -.36, 0, -.18); for (const s of [-1, 1]) p.rbox(.2, .56, .9, .08, A.sofa, s * .38, .1, 0); p.rbox(.52, .18, .6, .08, A.sofa, 0, .42, .06); p.box(.86, .08, .06, A.walnut, 0, 0, .42); return p.done(); } },
  coffee_table: { label: 'Coffee table', cat: 'Living', w: 1.2, d: .6, solid: true, build(M, A) { const p = new Piece(); p.rbox(1.2, .05, .6, .015, A.walnut, 0, .4, 0); p.box(1.06, .03, .48, A.walnut, 0, .12, 0);
      for (const [x, z] of [[-.55, -.25], [.55, -.25], [-.55, .25], [.55, .25]]) p.box(.05, .4, .05, A.walnut, x, 0, z); p.box(.3, .04, .22, A.books, .25, .45, .05, .2); p.box(.26, .03, .2, A.books, .24, .49, .04, .4); return p.done(); } },
  side_table: { label: 'Side table + lamp', cat: 'Living', w: .5, d: .5, solid: true, build(M, A) { const p = new Piece(); p.box(.5, .04, .5, A.walnut, 0, .58, 0); p.box(.44, .03, .44, A.walnut, 0, .2, 0); for (const [x, z] of [[-.22, -.22], [.22, -.22], [-.22, .22], [.22, .22]]) p.box(.04, .58, .04, A.walnut, x, 0, z);
      p.geo(lathe([[.0, 0], [.09, 0], [.1, .03], [.06, .08], [.1, .2], [.08, .3], [.03, .34], [.015, .42]], 16), A.brass, at(0, .62, 0)); p.geo(new THREE.CylinderGeometry(.11, .19, .24, 20, 1, true), A.shade, at(0, 1.08, 0)); return p.done(); } },
  floor_lamp: { label: 'Floor lamp', cat: 'Living', w: .4, d: .4, solid: true, build(M, A) { const p = new Piece(); p.cyl(.17, .17, .03, A.brass, 0, 0, 0, 24); p.cyl(.015, .015, 1.5, A.brass, 0, .03, 0, 10); p.geo(new THREE.CylinderGeometry(.15, .24, .3, 24, 1, true), A.shade, at(0, 1.6, 0)); return p.done(); } },
  tv_crt: { label: 'TV (tube) on a stand', cat: 'Living', w: 1.0, d: .5, solid: true, build(M, A) { const p = new Piece(); p.box(1, .5, .48, A.walnut, 0, 0, 0); p.box(.92, .02, .44, A.black, 0, .2, .02);
      p.rbox(.74, .56, .5, .04, A.black, 0, .5, -.02); p.rbox(.54, .44, .3, .06, A.black, 0, .55, -.3); p.geo(new THREE.PlaneGeometry(.6, .44).translate(0, 0, 0), A.glassTV, at(0, .79, .232)); p.box(.06, .06, .02, A.steel, .3, .58, .23); return p.done(); } },
  bookshelf: { label: 'Bookshelf', cat: 'Living', w: 1.0, d: .34, solid: true, build(M, A) { const p = new Piece(); p.box(1, 1.9, .03, A.walnut, 0, 0, -.155); for (const s of [-1, 1]) p.box(.03, 1.9, .34, A.walnut, s * .485, 0, 0);
      for (let i = 0; i < 6; i++) p.box(.94, .025, .32, A.walnut, 0, i * .37, 0); p.box(1.02, .05, .36, A.walnut, 0, 1.9, 0);
      for (let i = 0; i < 5; i++) p.geo(new THREE.PlaneGeometry(.92, .3), A.books, at(0, i * .37 + .17, .1)); return p.done(); } },
  recliner_sofa: { label: 'Leather recliner sofa', cat: 'Living', w: 2.3, d: 1.0, solid: true, build(M, A) { const p = new Piece(), W = 2.3, D = 1.0;
      p.rbox(W, .3, D - .1, .06, A.leather, 0, .08, .02); for (const s of [-1, 1]) p.rbox(.3, .62, D, .12, A.leather, s * (W / 2 - .15), .06, 0);
      for (let i = 0; i < 3; i++) { const x = -W / 2 + .3 + (W - .6) * (i + .5) / 3, w = (W - .6) / 3 - .02; p.rbox(w, .18, D - .32, .08, A.leather, x, .38, .12); p.rbox(w, .62, .3, .12, A.leather, x, .4, -D / 2 + .17, 0, -.1); p.rbox(w - .06, .2, .22, .09, A.leather, x, .86, -D / 2 + .22, 0, -.15); p.box(w - .02, .12, .04, A.leather, x, .1, D / 2 - .06); }
      return p.done(); } },
  leather_chair: { label: 'Leather armchair', cat: 'Living', w: .78, d: .82, solid: true, build(M, A) { const p = new Piece();
      p.rbox(.7, .14, .7, .05, A.oxblood, 0, .42, .03); p.rbox(.66, .62, .14, .06, A.oxblood, 0, .5, -.32, 0, -.12);
      for (const s of [-1, 1]) { p.box(.06, .05, .72, A.darkwood, s * .37, .66, 0); p.cyl(.025, .02, .24, A.darkwood, s * .37, .42, .3, 10); p.leg(s * .33, .3, .42, .03, A.darkwood); p.leg(s * .33, -.3, .42, .03, A.darkwood); }
      p.box(.66, .08, .66, A.darkwood, 0, .34, 0); p.rbox(.42, .4, .12, .05, A.floral, 0, .58, -.22, 0, -.15); return p.done(); } },
  curio: { label: 'Curio shelf + photos', cat: 'Living', w: .95, d: .45, solid: true, build(M, A) { const p = new Piece();
      for (const [x, z] of [[-.45, -.2], [.45, -.2], [-.32, .14], [.32, .14], [0, .21]]) p.cyl(.022, .022, 1.95, A.darkwood, x, 0, z, 10);
      const shelf = new THREE.CylinderGeometry(.48, .48, .025, 32, 1, false, -Math.PI / 2, Math.PI); for (let i = 0; i < 6; i++) p.geo(shelf, A.darkwood, at(0, .08 + i * .36, -.22));
      for (let i = 1; i < 6; i++) for (let j = 0; j < 3; j++) { const x = (j - 1) * .26 + (i % 2) * .05, w = .14 + ((i + j) % 3) * .03, h = .18 + ((i * j) % 2) * .05; p.box(w, h, .015, A.gold, x, .105 + i * .36, -.1 + (j === 1 ? .08 : 0), (j - 1) * .3);
        p.geo(new THREE.PlaneGeometry(w - .03, h - .03), A.photos, at(x, .105 + i * .36 + h / 2, -.1 + (j === 1 ? .08 : 0) + .009, (j - 1) * .3)); }
      return p.done(); } },
  console_tv: { label: 'Console table + wall TV', cat: 'Living', w: 1.6, d: .45, solid: true, build(M, A) { const p = new Piece();
      p.box(1.6, .05, .44, A.darkwood, 0, .8, 0); p.box(1.5, .14, .4, A.darkwood, 0, .66, 0);
      for (const [x, z] of [[-.72, -.17], [.72, -.17], [-.72, .17], [.72, .17]]) p.geo(lathe([[.05, 0], [.035, .06], [.03, .2], [.05, .45], [.035, .62], [.045, .66]], 10), A.darkwood, at(x, 0, z));
      p.box(1.4, .02, .34, A.darkwood, 0, .08, 0); for (let i = 0; i < 2; i++) p.geo(new THREE.PlaneGeometry(.62, .19), A.books, at(-.35 + i * .66, .19, .02));
      p.box(.48, .3, .28, A.walnut, -.15, .85, 0); p.geo(new THREE.CircleGeometry(.08, 20), A.brass, at(-.15, 1.0, .141)); p.box(.36, .06, .005, A.black, -.15, .9, .141);
      p.box(.22, .09, .16, A.black, -.58, .85, 0); p.cyl(.06, .07, .26, A.white, .25, .85, 0, 14); p.box(.3, .12, .2, A.blanket, .5, .85, 0);
      p.box(1.22, .72, .05, A.black, 0, 1.38, -.2); p.geo(new THREE.PlaneGeometry(1.18, .68), A.tvOff, at(0, 1.74, -.174));
      p.box(.62, .5, .02, A.gold, 0, 2.2, -.21); p.geo(new THREE.PlaneGeometry(.56, .44), A.photos, at(0, 2.45, -.199)); return p.done(); } },
  xmas_tree: { label: 'Christmas tree', cat: 'Living', w: 1.1, d: 1.1, solid: true, build(M, A) { const p = new Piece();
      p.cyl(.04, .04, .4, A.walnut, 0, 0, 0, 8);
      for (let i = 0; i < 7; i++) { const y = .25 + i * .3, r = .58 * (1 - i / 7.5); p.geo(new THREE.ConeGeometry(r, .55, 14, 1, true), A.needles, at(0, y + .27, 0)); }
      let n = 0; for (let i = 0; i < 150; i++) { const t = Math.random(), y = .3 + t * 2.05, r = .58 * (1 - (y - .25) / 2.25) * .95 + .02, a = Math.random() * 7; p.geo(new THREE.SphereGeometry(.018, 5, 4), A.lights[n++ % 5], at(Math.cos(a) * r, y, Math.sin(a) * r)); }
      for (let i = 0; i < 18; i++) { const y = .4 + Math.random() * 1.8, r = .58 * (1 - (y - .25) / 2.25) * .9, a = Math.random() * 7; p.geo(new THREE.SphereGeometry(.035, 10, 8), A.wrap[i % 3], at(Math.cos(a) * r, y, Math.sin(a) * r)); }
      p.geo(new THREE.OctahedronGeometry(.08), A.lights[3], at(0, 2.45, 0));
      for (let i = 0; i < 6; i++) { const a = i * 1.1, w = .22 + (i % 3) * .08; p.box(w, .14 + (i % 2) * .1, w * .8, A.wrap[i % 4], Math.cos(a) * .5, 0, Math.sin(a) * .5, a); }
      return p.done(); } },
  rug_floral: { label: 'Green floral rug', cat: 'Living', w: 3.0, d: 2.2, solid: false, build(M, A) { const p = new Piece(); p.geo(new THREE.BoxGeometry(3.0, .012, 2.2), A.rugGreen, at(0, .006, 0)); const g = p.done(); g.children.forEach(m => m.castShadow = false); return g; } },
  oval_table: { label: 'Oval coffee table', cat: 'Living', w: 1.3, d: .7, solid: true, build(M, A) { const p = new Piece(); const top = new THREE.CylinderGeometry(.65, .65, .04, 36); top.scale(1, 1, .54);
      p.geo(top, A.darkwood, at(0, .44, 0)); const gl = new THREE.CylinderGeometry(.56, .56, .01, 36); gl.scale(1, 1, .52); p.geo(gl, A.glassTop, at(0, .466, 0));
      for (const [x, z] of [[-.45, -.18], [.45, -.18], [-.45, .18], [.45, .18]]) p.geo(lathe([[.04, 0], [.025, .05], [.02, .2], [.035, .35], [.03, .42]], 10), A.darkwood, at(x, 0, z));
      p.box(.9, .02, .36, A.darkwood, 0, .12, 0); return p.done(); } },
  kitchen_cart: { label: 'Kitchen cart', cat: 'Kitchen', w: .95, d: .6, solid: true, build(M, A) { const p = new Piece();
      p.box(.95, .05, .6, A.oak, 0, .86, 0); p.box(.6, .012, .4, A.enamel, .1, .91, 0); for (const [x, z] of [[-.43, -.26], [.43, -.26], [-.43, .26], [.43, .26]]) p.box(.05, .86, .05, A.white, x, 0, z);
      p.box(.9, .03, .55, A.white, 0, .2, 0); p.box(.86, .12, .02, A.white, 0, .7, .28); return p.done(); } },
  dining_cloth_table: { label: 'Dining table + tablecloth', cat: 'Kitchen', w: 1.9, d: 1.05, solid: true, build(M, A) { const p = new Piece();
      p.box(1.9, .04, 1.05, A.darkwood, 0, .72, 0); for (const [x, z] of [[-.85, -.42], [.85, -.42], [-.85, .42], [.85, .42]]) p.box(.07, .72, .07, A.darkwood, x, 0, z);
      p.box(2.1, .006, 1.25, A.cloth, 0, .762, 0); for (const sd of [-1, 1]) { p.box(2.1, .22, .006, A.cloth, 0, .55, sd * .625); p.box(.006, .22, 1.25, A.cloth, sd * 1.05, .55, 0); }
      p.cyl(.16, .16, .1, A.china, -.5, .768, .1, 20); p.cyl(.12, .14, .08, A.walnut, -.5, .868, .1, 20); p.box(.36, .05, .26, A.galv || A.steel, .2, .768, -.15); p.cyl(.12, .12, .01, A.china, .5, .768, .3, 16); p.cyl(.12, .12, .01, A.china, -.1, .768, .35, 16);
      return p.done(); } },
  dining_chair_dark: { label: 'Dining chair (dark)', cat: 'Kitchen', w: .48, d: .5, solid: true, build(M, A) { const p = new Piece(); p.box(.46, .05, .46, A.darkwood, 0, .44, 0); p.rbox(.42, .05, .42, .02, A.beige, 0, .49, .01);
      for (const [x, z] of [[-.2, -.2], [.2, -.2], [-.2, .2], [.2, .2]]) p.box(.04, .44, .04, A.darkwood, x, 0, z); for (const x of [-.2, .2]) p.box(.045, .58, .045, A.darkwood, x, .49, -.21, 0);
      p.box(.42, .4, .03, A.darkwood, 0, .6, -.215); p.box(.12, .08, .035, A.beige, 0, .84, -.215); return p.done(); } },
  china_cabinet: { label: 'China cabinet (lighted)', cat: 'Living', w: 1.2, d: .45, solid: true, build(M, A) { const p = new Piece(); const W = 1.2, H = 2.0, D = .45;
      p.box(W, .12, D, A.darkwood, 0, 0, 0); p.box(W + .06, .12, D + .04, A.darkwood, 0, H - .12, 0); p.box(W, H - .24, .03, A.cabLight, 0, .12, -D / 2 + .02);
      for (const s of [-1, 1]) p.box(.05, H - .24, D, A.darkwood, s * (W / 2 - .025), .12, 0); p.box(W - .1, H - .24, .01, A.glassCab, 0, .12, D / 2 - .01); p.box(.03, H - .24, .02, A.darkwood, 0, .12, D / 2 - .01);
      for (let i = 0; i < 4; i++) { const y = .5 + i * .38; p.box(W - .1, .012, D - .08, A.glassCab, 0, y, 0); for (let j = 0; j < 5; j++) { const x = -.42 + j * .21; if ((i + j) % 2) p.cyl(.05, .06, .14, A.china, x, y + .012, -.04, 12); else p.cyl(.04, .03, .2, j % 3 ? A.glassCab : A.cushionRed, x, y + .012, .02, 10); } }
      return p.done(); } },
  curio_bonnet: { label: 'Curio cabinet (bonnet top)', cat: 'Living', w: .75, d: .4, solid: true, build(M, A) { const p = new Piece(); const W = .75, H = 1.85, D = .4;
      p.box(W, .1, D, A.darkwood, 0, 0, 0); for (const s of [-1, 1]) p.box(.04, H - .1, D, A.darkwood, s * (W / 2 - .02), .1, 0); p.box(W, .1, D, A.darkwood, 0, H, 0); p.box(W - .08, H - .1, .02, A.darkwood, 0, .1, -D / 2 + .01);
      p.box(W - .08, H - .1, .01, A.glassCab, 0, .1, D / 2 - .01); for (const s of [-1, 1]) p.box(.01, H - .1, D - .04, A.glassCab, s * (W / 2 - .002), .1, 0);
      for (const s of [-1, 1]) p.box(.24, .16, .04, A.darkwood, s * .2, H + .1, D / 2 - .03, s * .25); p.cyl(.03, .03, .1, A.darkwood, 0, H + .1, D / 2 - .03, 10);
      for (let i = 0; i < 4; i++) { const y = .35 + i * .38; p.box(W - .1, .01, D - .06, A.glassCab, 0, y, 0); for (let j = 0; j < 3; j++) p.cyl(.03, .045, .18, A.glassCab, -.2 + j * .2, y + .01, 0, 10); } return p.done(); } },
  chest_drawers: { label: 'Chest of drawers', cat: 'Bedroom', w: 1.0, d: .5, solid: true, build(M, A) { const p = new Piece(); p.box(1.0, 1.05, .5, A.darkwood, 0, .06, 0); p.box(1.04, .03, .54, A.darkwood, 0, 1.11, 0);
      for (let i = 0; i < 4; i++) { p.box(.94, .22, .02, A.darkwood, 0, .1 + i * .25, .255); for (const x of [-.28, .28]) p.box(.1, .03, .02, A.brass, x, .2 + i * .25, .27); } return p.done(); } },
  bed_light: { label: 'Bed (light wood)', cat: 'Bedroom', w: 1.6, d: 2.15, solid: true, build(M, A) { const p = new Piece();
      p.box(1.62, .3, 2.1, A.greyWood, 0, .06, 0); p.rbox(1.52, .26, 2.0, .06, A.bed, 0, .36, .02); p.rbox(1.58, .08, 1.5, .04, A.comforter, .02, .6, .26); p.box(1.6, .5, .02, A.comforter, .02, .14, 1.02); p.box(.02, .5, 1.5, A.blanketGreen, -.8, .14, .26);
      for (const s of [-1, 1]) p.rbox(.62, .14, .36, .06, A.bedSheet, s * .36, .6, -.78); p.box(1.68, 1.25, .07, A.greyWood, 0, 0, -1.06); for (let i = 0; i < 3; i++) p.box(1.5, .015, .01, A.black, 0, .55 + i * .22, -1.02);
      p.box(1.66, .45, .05, A.greyWood, 0, 0, 1.06); return p.done(); } },
  dresser_tall: { label: 'Tall dresser', cat: 'Bedroom', w: .85, d: .48, solid: true, build(M, A) { const p = new Piece(); p.box(.85, 1.3, .48, A.greyWood, 0, .05, 0); p.box(.89, .03, .5, A.greyWood, 0, 1.35, 0);
      for (let i = 0; i < 5; i++) { p.box(.79, .23, .015, A.greyWood, 0, .1 + i * .25, .245); p.box(.3, .02, .02, A.black, 0, .2 + i * .25, .26); } p.box(.22, .26, .06, A.white, -.2, 1.38, 0); return p.done(); } },
  wardrobe: { label: 'Wardrobe', cat: 'Bedroom', w: 1.0, d: .58, solid: true, build(M, A) { const p = new Piece(); p.box(1.0, 2.0, .58, A.white, 0, 0, 0); p.box(.005, 1.9, .01, A.black, 0, .05, .29);
      for (const x of [-.06, .06]) p.cyl(.02, .02, .14, A.steel, x, 1.0, .3, 8); return p.done(); } },
  wicker_chair: { label: 'Wicker chair', cat: 'Bedroom', w: .6, d: .6, solid: true, build(M, A) { const p = new Piece(); p.geo(lathe([[.0, .42], [.26, .42], [.3, .5], [.28, .9], [.26, .9], [.24, .5], [0, .46]], 18), A.wicker, new THREE.Matrix4().makeTranslation(0, 0, 0));
      for (const [x, z] of [[-.2, -.2], [.2, -.2], [-.2, .2], [.2, .2]]) p.cyl(.012, .012, .42, A.black, x, 0, z, 6); p.rbox(.4, .4, .12, .05, A.beige, 0, .5, -.1, 0, -.3); return p.done(); } },
  futon: { label: 'Futon (plaid)', cat: 'Living', w: 1.9, d: .9, solid: true, build(M, A) { const p = new Piece(); for (const s of [-1, 1]) { p.box(.07, .62, .85, A.oak, s * .92, 0, 0); p.box(.12, .05, .85, A.oak, s * .92, .58, 0); }
      p.box(1.78, .08, .8, A.oak, 0, .3, 0); p.rbox(1.78, .16, .78, .06, A.plaid, 0, .36, .03); p.rbox(1.78, .7, .16, .06, A.plaid, 0, .44, -.34, 0, -.18); p.rbox(.45, .42, .12, .05, A.floral, -.1, .52, -.2, 0, -.2); return p.done(); } },
  desk_cams: { label: 'Desk + camera monitor', cat: 'Office', w: 1.2, d: .62, solid: true, build(M, A) { const p = new Piece(); p.box(1.2, .03, .62, A.beige, 0, .74, 0); for (const x of [-.56, .56]) p.box(.04, .74, .58, A.black, x, 0, 0);
      p.box(.6, .38, .03, A.black, -.1, .9, -.18); p.geo(new THREE.PlaneGeometry(.56, .33), A.camGrid, at(-.1, 1.09, -.163)); p.box(.06, .16, .06, A.black, -.1, .77, -.2); p.box(.42, .28, .4, A.white, .36, .77, -.06);
      for (let i = 0; i < 2; i++) p.box(1.1, .02, .26, A.white, 0, 1.5 + i * .4, -.18); for (let i = 0; i < 6; i++) p.box(.08 + (i % 3) * .05, .14 + (i % 2) * .08, .14, A.books, -.45 + i * .17, 1.52 + (i % 2) * .4, -.18); return p.done(); } },
  stove_heater: { label: 'Electric stove heater', cat: 'Living', w: .5, d: .4, solid: true, build(M, A) { const p = new Piece(); p.box(.5, .5, .36, A.black, 0, .08, 0); p.box(.54, .04, .4, A.black, 0, .58, 0);
      for (const [x, z] of [[-.2, -.14], [.2, -.14], [-.2, .14], [.2, .14]]) p.cyl(.02, .02, .08, A.black, x, 0, z, 6); p.geo(new THREE.PlaneGeometry(.34, .28), A.lights[3], at(0, .3, .181)); return p.done(); } },
  cd_rack: { label: 'CD rack', cat: 'Living', w: .35, d: .3, solid: true, build(M, A) { const p = new Piece(); for (const x of [-.16, .16]) p.box(.02, 1.5, .02, A.black, x, 0, .13); for (const x of [-.16, .16]) p.box(.02, 1.5, .02, A.black, x, 0, -.13);
      for (let i = 0; i < 5; i++) { p.box(.34, .015, .28, A.black, 0, .1 + i * .3, 0); p.geo(new THREE.PlaneGeometry(.3, .14), A.books, at(0, .19 + i * .3, .1)); } return p.done(); } },
  tub: { label: 'Bathtub', cat: 'Bedroom', w: .75, d: 1.6, solid: true, build(M, A) { const p = new Piece(); p.box(.75, .5, 1.6, A.enamel, 0, 0, 0); p.box(.6, .02, 1.42, A.steel, 0, .49, 0);
      p.cyl(.012, .012, 1.6, A.white, .36, 1.1, 0, 6, Math.PI / 2); for (let i = 0; i < 9; i++) p.box(.02, 1.35, .17, A.curtainSh, .37 + (i % 2) * .02, .55, -.7 + i * .17); return p.done(); } },
  vanity: { label: 'Vanity', cat: 'Bedroom', w: .7, d: .5, solid: true, build(M, A) { const p = new Piece(); p.box(.7, .8, .5, A.white, 0, .05, 0); p.box(.72, .04, .52, A.counter, 0, .85, 0); p.cyl(.15, .12, .02, A.enamel, 0, .87, 0, 16);
      p.cyl(.015, .015, .16, A.chrome, 0, .89, -.18, 8); p.box(.5, .7, .03, A.glassTV, 0, 1.15, -.24); p.cyl(.02, .02, .03, A.black, .15, .5, .26, 8, Math.PI / 2); return p.done(); } },
  toilet: { label: 'Toilet', cat: 'Bedroom', w: .45, d: .7, solid: true, build(M, A) { const p = new Piece(); p.cyl(.16, .19, .4, A.enamel, 0, 0, .1, 16); p.box(.38, .05, .48, A.enamel, 0, .4, .08); p.box(.42, .38, .18, A.enamel, 0, .4, -.24); return p.done(); } },
  rug: { label: 'Rug', cat: 'Living', w: 2.4, d: 1.6, solid: false, build(M, A) { const p = new Piece(); p.geo(new THREE.BoxGeometry(2.4, .012, 1.6), A.rug, at(0, .006, 0)); const g = p.done(); g.children.forEach(m => m.castShadow = false); return g; } },
  desk_pc: { label: 'Computer desk + PC', cat: 'Office', w: 1.4, d: .7, solid: true, build(M, A, opts) { const p = new Piece();
      p.box(1.4, .04, .7, A.oak, 0, .72, 0); p.box(.42, .72, .66, A.oak, .47, 0, 0); for (let i = 0; i < 3; i++) { p.box(.38, .2, .02, A.oak, .47, .06 + i * .22, .33); p.box(.1, .015, .02, A.brass, .47, .16 + i * .22, .345); }
      p.box(.04, .72, .66, A.oak, -.68, 0, 0); p.box(1.3, .5, .02, A.oak, -.02, .2, -.32); p.box(.6, .02, .3, A.oak, -.3, .6, .1);   // keyboard tray
      // beige tower under the desk
      p.rbox(.2, .44, .45, .01, A.beige, -.42, .02, -.05); p.box(.14, .03, .01, A.beigeDark, -.42, .38, .175); p.cyl(.012, .012, .01, A.black, -.42, .32, .18, 10, Math.PI / 2);
      // CRT monitor (17") on the desk
      const mx = -.12, mz = -.08; p.rbox(.44, .4, .42, .03, A.beige, mx, .78, mz - .02); p.rbox(.32, .3, .3, .06, A.beige, mx, .82, mz - .3); p.cyl(.13, .15, .04, A.beige, mx, .74, mz - .1, 24);
      p.box(.36, .025, .02, A.beigeDark, mx, .8, mz + .19); p.cyl(.008, .008, .01, A.black, mx + .15, .805, mz + .2, 8, Math.PI / 2);
      // keyboard + mouse + speakers + mug
      p.rbox(.44, .03, .15, .01, A.beige, -.3, .62, .14); for (let r = 0; r < 4; r++) p.box(.4, .012, .025, A.beigeDark, -.3, .65, .085 + r * .033);
      p.rbox(.06, .03, .1, .02, A.beige, .08, .76, .14); p.box(.2, .005, .2, A.blanket || A.chair, .08, .741, .14);
      for (const s of [-1, 1]) p.rbox(.09, .16, .1, .01, A.black, mx + s * .32, .76, mz); p.cyl(.04, .04, .1, A.enamel, .45, .76, .1, 14);
      const g = p.done();
      // the screen: slightly bulged glass showing the PC's live canvas
      const sg = new THREE.PlaneGeometry(.33, .25, 12, 9); const pos = sg.attributes.position; for (let i = 0; i < pos.count; i++) { const x = pos.getX(i) / .165, y = pos.getY(i) / .125; pos.setZ(i, .012 * (1 - x * x * .5 - y * y * .5)); } sg.computeVertexNormals();
      const scr = new THREE.Mesh(sg, opts && opts.screenMat ? opts.screenMat : new THREE.MeshBasicMaterial({ color: 0x0a0a0a })); scr.position.set(mx, .78 + .2 + .005, mz + .192); g.add(scr); g.userData.screen = scr;
      const bez = new THREE.Mesh(new THREE.PlaneGeometry(.37, .29), A.beigeDark); bez.position.set(mx, .985, mz + .1905); g.add(bez);
      return g; } },
  office_chair: { label: 'Desk chair', cat: 'Office', w: .6, d: .6, solid: true, build(M, A) { const p = new Piece(); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; p.box(.3, .03, .04, A.black, Math.cos(a) * .15, .05, Math.sin(a) * .15, -a); p.cyl(.025, .025, .04, A.black, Math.cos(a) * .3, 0, Math.sin(a) * .3); }
      p.cyl(.025, .025, .38, A.chrome, 0, .06, 0, 10); p.rbox(.48, .08, .46, .03, A.chair, 0, .44, 0); p.rbox(.44, .5, .06, .03, A.chair, 0, .55, -.24, 0, -.1); return p.done(); } },
  counter: { label: 'Kitchen counter', cat: 'Kitchen', w: 1.2, d: .62, solid: true, build(M, A) { const p = new Piece(); p.box(1.2, .82, .58, A.white, 0, .08, -.02); p.box(1.16, .08, .52, A.black, 0, 0, -.04); p.box(1.24, .04, .64, A.counter, 0, .9, 0);
      for (const x of [-.3, .3]) { p.box(.56, .52, .02, A.white, x, .12, .275); p.box(.56, .16, .02, A.white, x, .7, .275); p.box(.12, .015, .02, A.brass, x, .76, .29); p.box(.015, .1, .02, A.brass, x + (x < 0 ? .24 : -.24), .5, .29); } return p.done(); } },
  sink_counter: { label: 'Sink counter', cat: 'Kitchen', w: 1.2, d: .62, solid: true, build(M, A) { const g = CATALOG.counter.build(M, A); const p = new Piece(); p.box(.6, .02, .42, A.steel, 0, .935, 0); p.box(.52, .015, .34, A.black, 0, .94, 0);
      p.cyl(.015, .015, .26, A.chrome, 0, .94, -.24, 10); p.geo(new THREE.TorusGeometry(.1, .012, 8, 16, Math.PI), A.chrome, at(0, 1.2, -.14, Math.PI / 2, 0, 0)); g.add(p.done()); return g; } },
  stove: { label: 'Stove', cat: 'Kitchen', w: .76, d: .66, solid: true, build(M, A) { const p = new Piece(); p.box(.76, .9, .64, A.enamel, 0, 0, 0); p.box(.66, .4, .02, A.black, 0, .2, .32); p.box(.5, .02, .03, A.chrome, 0, .66, .33);
      p.box(.76, .2, .06, A.enamel, 0, .92, -.29); for (const [x, z] of [[-.18, -.12], [.18, -.12], [-.18, .14], [.18, .14]]) p.geo(new THREE.TorusGeometry(.08, .01, 6, 20), A.black, at(x, .91, z, 0, Math.PI / 2)); for (let i = 0; i < 4; i++) p.cyl(.02, .02, .03, A.black, -.27 + i * .18, .95, -.25, 10, Math.PI / 2); return p.done(); } },
  fridge: { label: 'Refrigerator', cat: 'Kitchen', w: .8, d: .72, solid: true, build(M, A) { const p = new Piece(); p.rbox(.8, 1.75, .7, .04, A.enamel, 0, 0, 0); p.box(.78, .01, .01, A.black, 0, 1.15, .355); p.box(.03, .4, .04, A.chrome, .33, 1.25, .37); p.box(.03, .6, .04, A.chrome, .33, .45, .37); return p.done(); } },
  dining_table: { label: 'Dining table', cat: 'Kitchen', w: 1.6, d: .9, solid: true, build(M, A) { const p = new Piece(); p.rbox(1.6, .05, .9, .02, A.oak, 0, .73, 0); p.box(1.44, .1, .74, A.oak, 0, .63, 0);
      for (const [x, z] of [[-.72, -.37], [.72, -.37], [-.72, .37], [.72, .37]]) p.geo(lathe([[.035, 0], [.03, .1], [.045, .2], [.03, .35], [.04, .5], [.035, .73]], 12), A.oak, at(x, 0, z)); return p.done(); } },
  dining_chair: { label: 'Dining chair', cat: 'Kitchen', w: .46, d: .48, solid: true, build(M, A) { const p = new Piece(); p.box(.44, .04, .44, A.oak, 0, .44, 0); for (const [x, z] of [[-.19, -.19], [.19, -.19], [-.19, .19], [.19, .19]]) p.box(.035, .44, .035, A.oak, x, 0, z);
      for (const x of [-.19, .19]) p.box(.035, .5, .035, A.oak, x, .48, -.19); for (let i = 0; i < 3; i++) p.box(.36, .05, .025, A.oak, 0, .62 + i * .14, -.19); return p.done(); } },
  bed: { label: 'Bed', cat: 'Bedroom', w: 1.5, d: 2.1, solid: true, build(M, A) { const p = new Piece(); p.box(1.5, .3, 2.05, A.walnut, 0, .1, 0); p.rbox(1.42, .24, 1.96, .06, A.bed, 0, .4, .02); p.rbox(1.46, .1, 1.4, .05, A.blanket, 0, .6, .3);
      for (const s of [-1, 1]) p.rbox(.6, .14, .38, .06, A.bed, s * .34, .64, -.72); p.box(1.56, 1.1, .06, A.walnut, 0, 0, -1.04); p.box(1.56, .6, .05, A.walnut, 0, 0, 1.04); return p.done(); } },
  dresser: { label: 'Dresser', cat: 'Bedroom', w: 1.2, d: .5, solid: true, build(M, A) { const p = new Piece(); p.box(1.2, .9, .5, A.walnut, 0, .06, 0); p.box(1.24, .03, .54, A.walnut, 0, .96, 0);
      for (let i = 0; i < 3; i++) { p.box(1.12, .25, .02, A.walnut, 0, .12 + i * .28, .255); for (const x of [-.3, .3]) p.cyl(.02, .02, .03, A.brass, x, .24 + i * .28, .26, 10, Math.PI / 2); } return p.done(); } },
  plant: { label: 'Potted plant', cat: 'Living', w: .45, d: .45, solid: true, build(M, A) { const p = new Piece(); p.geo(lathe([[.14, 0], [.2, .34], [.22, .36], [.22, .4], [.19, .4]], 18), A.terracotta, at(0, 0, 0)); p.cyl(.19, .19, .02, A.soil, 0, .36, 0, 18);
      for (let i = 0; i < 16; i++) { const a = i * 2.4, r = .05 + (i % 4) * .04, h = .35 + (i % 5) * .1, lg = new THREE.PlaneGeometry(.1, .42); lg.translate(0, .21, 0); p.geo(lg, A.leaf, at(Math.cos(a) * r, .38, Math.sin(a) * r, -a, .35 + (i % 3) * .2)); } return p.done(); } },
  porch_bench: { label: 'Porch bench', cat: 'Outdoor', w: 1.6, d: .52, solid: true, build(M, A) { const p = new Piece(); const W = 1.56;
      for (let i = 0; i < 5; i++) p.box(W, .03, .07, M.doorWood, 0, .42, -.2 + i * .085 + .035);
      for (let i = 0; i < 4; i++) p.box(W, .08, .03, M.doorWood, 0, .52 + i * .11, -.235);
      for (const dx of [-.74, .74]) { p.box(.06, .98, .06, M.doorWood, dx, 0, -.23); p.box(.06, .62, .06, M.doorWood, dx, 0, .2); p.box(.06, .04, .48, M.doorWood, dx, .6, -.02); }
      p.rbox(1.44, .08, .38, .03, A.cushionRed, 0, .45, 0); return p.done(); } },
  rocker: { label: 'Rocking chair', cat: 'Outdoor', w: .62, d: .8, solid: true, build(M, A) { const p = new Piece();
      for (const s of [-1, 1]) { p.geo(new THREE.TorusGeometry(.5, .018, 5, 20, 1.2), A.white, at(s * .24, .52, -.05, Math.PI / 2, 0, -Math.PI / 2 - .6)); p.box(.04, .35, .04, A.white, s * .24, .1, -.2); p.box(.04, .52, .04, A.white, s * .24, .1, .2); p.box(.04, .04, .48, A.white, s * .24, .6, .02); p.box(.04, .65, .04, A.white, s * .24, .45, -.24); }
      for (let i = 0; i < 5; i++) p.box(.44, .03, .07, A.white, 0, .44, -.165 + i * .085); for (let i = 0; i < 7; i++) p.box(.03, .55, .03, A.white, -.185 + i * .066, .5, -.245); p.box(.5, .07, .06, A.white, 0, 1.05, -.24); return p.done(); } },
  planter: { label: 'Big planter', cat: 'Outdoor', w: .6, d: .6, solid: true, build(M, A) { const p = new Piece(); p.geo(lathe([[.2, 0], [.3, .5], [.32, .52], [.32, .56], [.28, .56]], 20), A.terracotta, at(0, 0, 0)); p.cyl(.28, .28, .02, A.soil, 0, .52, 0, 20);
      for (let i = 0; i < 24; i++) { const a = i * 2.4, r = .04 + (i % 5) * .045, lg = new THREE.PlaneGeometry(.12, .5); lg.translate(0, .25, 0); p.geo(lg, A.leaf, at(Math.cos(a) * r, .54, Math.sin(a) * r, -a, .4 + (i % 3) * .25)); } return p.done(); } },
  picnic_table: { label: 'Picnic table', cat: 'Outdoor', w: 1.8, d: 1.6, solid: true, build(M, A) { const p = new Piece(); for (let i = 0; i < 5; i++) p.box(1.8, .04, .14, M.fence, 0, .74, -.32 + i * .16);
      for (const s of [-1, 1]) { for (let i = 0; i < 2; i++) p.box(1.8, .04, .14, M.fence, 0, .44, s * (.56 + i * .16)); p.geo(new THREE.BoxGeometry(.08, 1.0, .06), M.fence, at(s * .7, .38, -.3, 0, .55)); p.geo(new THREE.BoxGeometry(.08, 1.0, .06), M.fence, at(s * .7, .38, .3, 0, -.55)); p.box(.08, .06, 1.6, M.fence, s * .7, .38, 0); } return p.done(); } },
};
export const CATS = ['Living', 'Office', 'Kitchen', 'Bedroom', 'Outdoor'];

export function buildItem(type, M, opts) { const c = CATALOG[type]; if (!c) return null; const g = c.build(M, mats(M), opts); g.userData.type = type; return g; }
