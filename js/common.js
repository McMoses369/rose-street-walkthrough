// Small shared helpers for the upgrade parts (UI panels, toasts, projected screens, per-device storage).
export function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v); }
  kids.flat().forEach(k => k != null && e.append(k.nodeType ? k : document.createTextNode(k)));
  return e;
}
let toastEl = null, toastT = 0;
export function toast(msg, ms = 2600) {
  if (!toastEl) { toastEl = el('div', { class: 'rs-toast' }); document.body.appendChild(toastEl); }
  toastEl.textContent = msg; toastEl.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('show'), ms);
}
// A button that works with mouse and touch without stealing the walk joystick
export function tap(btn, fn) {
  btn.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); fn(e); });
  btn.addEventListener('touchstart', e => e.stopPropagation(), { passive: true });
  return btn;
}
// per-device settings (localStorage), never sent anywhere
export const store = {
  get(k, d) { try { const v = localStorage.getItem('rosestreet:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('rosestreet:' + k, JSON.stringify(v)); } catch (e) {} },
};
// ---------------------------------------------------------------- projected screen
// Places a DOM element (iframe / video / emulator) exactly over a flat screen in the 3D room using a CSS matrix3d,
// so embedded sites can appear "on" the TV or CRT glass even though WebGL can't draw them.
function adj(m) { return [m[4] * m[8] - m[5] * m[7], m[2] * m[7] - m[1] * m[8], m[1] * m[5] - m[2] * m[4], m[5] * m[6] - m[3] * m[8], m[0] * m[8] - m[2] * m[6], m[2] * m[3] - m[0] * m[5], m[3] * m[7] - m[4] * m[6], m[1] * m[6] - m[0] * m[7], m[0] * m[4] - m[1] * m[3]]; }
function mm(a, b) { const c = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { let s = 0; for (let k = 0; k < 3; k++) s += a[3 * i + k] * b[3 * k + j]; c[3 * i + j] = s; } return c; }
function mv(m, v) { return [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]]; }
function basis(p) { const m = [p[0], p[2], p[4], p[1], p[3], p[5], 1, 1, 1]; const v = mv(adj(m), [p[6], p[7], 1]); return mm(m, [v[0], 0, 0, 0, v[1], 0, 0, 0, v[2]]); }
function quadMatrix(w, h, d) { const s = basis([0, 0, w, 0, 0, h, w, h]), t = mm(basis(d), adj(s)); for (let i = 0; i < 9; i++) t[i] /= t[8];
  return `matrix3d(${t[0]},${t[3]},0,${t[6]},${t[1]},${t[4]},0,${t[7]},0,0,1,0,${t[2]},${t[5]},0,${t[8]})`; }
export class ProjectedScreen {
  // corners: function returning 4 world-space THREE.Vector3 [topLeft, topRight, bottomLeft, bottomRight] as seen from the front
  constructor(ctx, corners, { w = 640, h = 480, maxDist = 7 } = {}) {
    this.ctx = ctx; this.corners = corners; this.w = w; this.h = h; this.maxDist = maxDist; this.active = false;
    this.el = el('div', { class: 'rs-screen rs-ui' }); this.el.style.width = w + 'px'; this.el.style.height = h + 'px';
    this.osd = el('div', { class: 'osd' }); this.msg = el('div', { class: 'msg' });
    document.body.appendChild(this.el); this.content = null; this.v = new ctx.THREE.Vector3(); this.cam = new ctx.THREE.Vector3();
    ctx.anims.push({ update: () => { this.update(); return true; } });
  }
  set(node) { this.el.innerHTML = ''; this.content = node; if (node) this.el.append(node); this.el.append(this.osd, this.msg); }
  show(on) { this.active = on; if (!on) this.el.style.display = 'none'; }
  update() {
    if (!this.active) return; const { camera, renderer } = this.ctx; const cs = this.corners(); camera.getWorldPosition(this.cam);
    const mid = cs[0].clone().add(cs[3]).multiplyScalar(0.5); const dist = mid.distanceTo(this.cam);
    // facing test: camera must be in front of the glass
    const nrm = cs[1].clone().sub(cs[0]).cross(cs[2].clone().sub(cs[0])); const facing = nrm.dot(this.cam.clone().sub(mid)) < 0;
    const W = renderer.domElement.clientWidth, H = renderer.domElement.clientHeight, pts = [];
    let ok = dist < this.maxDist && facing;
    if (ok) for (const c of cs) { this.v.copy(c).project(camera); if (this.v.z > 1 || this.v.z < -1) { ok = false; break; } pts.push((this.v.x + 1) / 2 * W, (1 - this.v.y) / 2 * H); }
    // mirrored view (js/mirror.js): flip x and swap left/right corners so the picture still reads the right way round
    if (ok && this.ctx.mirror && this.ctx.mirror.on) { const m = pts.map((v, i) => i % 2 ? v : W - v); pts.length = 0; for (const k of [1, 0, 3, 2]) pts.push(m[k * 2], m[k * 2 + 1]); }
    if (!ok) { this.el.style.display = 'none'; return; }
    this.el.style.display = 'block'; this.el.style.transform = quadMatrix(this.w, this.h, pts);
  }
}
// corners of a flat mesh (plane in its local XY) in world space, ordered for a viewer in front of it
export function planeCorners(THREE, mesh, inset = 0) {
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  const b = mesh.geometry.boundingBox, ix = (b.max.x - b.min.x) * inset, iy = (b.max.y - b.min.y) * inset;
  const loc = [[b.min.x + ix, b.max.y - iy], [b.max.x - ix, b.max.y - iy], [b.min.x + ix, b.min.y + iy], [b.max.x - ix, b.min.y + iy]];
  return (camPos) => {
    mesh.updateWorldMatrix(true, false);
    let c = loc.map(([x, y]) => new THREE.Vector3(x, y, (b.min.z + b.max.z) / 2).applyMatrix4(mesh.matrixWorld));
    // order top/bottom by world y, left/right as seen from the front (normal side)
    c.sort((p, q) => q.y - p.y); let [a, bb, cc, d] = c;
    const n = new THREE.Vector3(); const center = a.clone().add(d).multiplyScalar(.5);
    const front = mesh.userData.front ? mesh.userData.front.clone() : n.subVectors(camPos || center.clone().add(new THREE.Vector3(1, 0, 0)), center);
    const right = new THREE.Vector3(0, 1, 0).cross(front);
    if (a.clone().sub(bb).dot(right) > 0) [a, bb] = [bb, a];
    if (cc.clone().sub(d).dot(right) > 0) [cc, d] = [d, cc];
    return [a, bb, cc, d];
  };
}
