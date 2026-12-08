// The house layout you can change in the Layout editor (📐 in the ☀ outside panel).
// Everything is in meters, seen from above: x runs left → right as you face the house from the street,
// z runs from the back of the house (negative) toward the street (positive). The rooms you can walk
// through are fixed (they come from the 3D model); the layout shapes everything built around them.
//
// Saving: every change is saved on this device automatically (unless you switch autosave off), and the
// last 30 versions are kept so you can go back. If a layout ever stops the house from loading, the next
// load falls back to the last one that worked. ?layout=reset in the address goes back to the default.
import { store } from './common.js';

// the walk-through rooms (from the model) and their real openings on the front wall
export const FIXED = {
  front: 3.72, inner: 3.60, x1: 4.41, interiorX0: -5.38, back: -3.72,
  openings: [{ name: 'Front door', x0: -4.88, x1: -3.83 }, { name: 'Long window (piano)', x0: -3.68, x1: 0.04 }, { name: 'Couch window', x0: 1.23, x1: 2.96 }],
  eaveOv: 0.42,          // how far the roof overhangs: a part of the wall can come out this far and stay full height
  maxOut: 1.6,
};

export const DEFAULT_LAYOUT = {
  v: 1,
  houseX0: -16.6,                                   // left end of the bedroom wing
  // the front wall, left to right. `out` = how far that part stands out past the walk-through rooms' wall
  front: [
    { x0: -16.6, out: 0.9, name: 'Bedroom wing (grass side)' },
    { x0: -5.38, out: 0, name: 'Porch: door + long window (sitting area)' },
    { x0: 0.08, out: 0, name: 'By the recliner' },
    { x0: 1.18, out: 0.3, name: 'Couch window to the driveway end' },
  ],
  // parts of the front wall that come into the room (the bump by the recliner)
  insideBumps: [{ x0: 0.08, x1: 0.84, depth: 0.3, name: 'Wall bump by the recliner' }],
  wingWindows: [-13.6, -9.17],
  carport: { x0: -5.36, x1: 5.1, depth: 5.33, cols: [-5.1, -0.4, 4.65] },
  stoop: { x0: -5.1, x1: -3.6, d: 0.9 },
  sitting: { x: -2.28, z: 4.78 },
  // the room plan (marks on the grid only; nothing is built from these yet)
  rooms: [
    { name: 'Closet', x0: -6.88, z0: 1.33, x1: -5.38, z1: 3.03 },
    { name: 'Hallway', x0: -10.2, z0: -0.14, x1: -5.38, z1: 1.33 },
    { name: 'Bedroom 1', x0: -10.2, z0: 1.33, x1: -6.88, z1: 3.72 },
    { name: 'Bedroom 2', x0: -16.6, z0: 0.6, x1: -10.2, z1: 3.72 },
    { name: 'Bedroom 3', x0: -16.6, z0: -3.72, x1: -10.2, z1: 0.6 },
    { name: 'Bathroom', x0: -10.2, z0: -3.72, x1: -6.88, z1: -0.14 },
    { name: 'Kitchen', x0: -5.38, z0: -7.4, x1: -1.6, z1: -3.72 },
  ],
};

const num = (v, d, lo = -1e9, hi = 1e9) => { v = Number(v); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; };
const r2 = v => Math.round(v * 100) / 100;
export const clone = L => JSON.parse(JSON.stringify(L));

// make any layout safe to build: numbers in range, segments sorted and covering the whole front, etc.
export function sanitize(src) {
  const D = DEFAULT_LAYOUT, L = clone(src && typeof src === 'object' ? src : D), out = { v: 1 };
  out.houseX0 = r2(num(L.houseX0, D.houseX0, -40, FIXED.interiorX0 - 1));
  let segs = (Array.isArray(L.front) && L.front.length ? L.front : D.front).map(s => ({ x0: r2(num(s.x0, out.houseX0, out.houseX0, FIXED.x1 - 0.3)), out: r2(num(s.out, 0, 0, FIXED.maxOut)), name: String(s.name || 'Wall').slice(0, 60) }));
  segs.sort((a, b) => a.x0 - b.x0); segs[0].x0 = out.houseX0;
  segs = segs.filter((s, i) => i === 0 || s.x0 - segs[i - 1].x0 >= 0.25);
  // a wall part over a real window or the door can come out only as far as the roof overhang (so it stays full height)
  segs.forEach((s, i) => { const x1 = i + 1 < segs.length ? segs[i + 1].x0 : FIXED.x1; if (FIXED.openings.some(o => o.x1 > s.x0 && o.x0 < x1)) s.out = Math.min(s.out, FIXED.eaveOv - 0.02); });
  out.front = segs;
  out.insideBumps = (Array.isArray(L.insideBumps) ? L.insideBumps : []).slice(0, 12).map(b => { const x0 = num(b.x0, 0, -5.26, 4.2), x1 = num(b.x1, x0 + 0.6, x0 + 0.1, 4.29); return { x0: r2(x0), x1: r2(x1), depth: r2(num(b.depth, 0.3, 0.05, 1.2)), name: String(b.name || 'Wall bump').slice(0, 60) }; });
  out.wingWindows = (Array.isArray(L.wingWindows) ? L.wingWindows : D.wingWindows).slice(0, 8).map(x => r2(num(x, -10, out.houseX0 + 0.6, FIXED.interiorX0 - 0.6)));
  const c = L.carport || D.carport, cx0 = num(c.x0, D.carport.x0, -40, 20), cx1 = num(c.x1, D.carport.x1, cx0 + 2.5, 30);
  out.carport = { x0: r2(cx0), x1: r2(cx1), depth: r2(num(c.depth, D.carport.depth, 2.5, 8)), cols: (Array.isArray(c.cols) && c.cols.length ? c.cols : D.carport.cols).slice(0, 6).map(x => r2(num(x, cx0, cx0 + 0.2, cx1 - 0.2))).sort((a, b) => a - b) };
  const st = L.stoop || D.stoop, sx0 = num(st.x0, D.stoop.x0, -6, 4), sx1 = num(st.x1, D.stoop.x1, sx0 + 0.6, 5);
  out.stoop = { x0: r2(sx0), x1: r2(sx1), d: r2(num(st.d, D.stoop.d, 0.4, 2.5)) };
  const si = L.sitting || D.sitting; out.sitting = { x: r2(num(si.x, D.sitting.x, -30, 20)), z: r2(num(si.z, D.sitting.z, 3.9, 12)) };
  out.rooms = (Array.isArray(L.rooms) ? L.rooms : D.rooms).slice(0, 40).map(r => { const x0 = num(r.x0, 0), x1 = num(r.x1, x0 + 2), z0 = num(r.z0, 0), z1 = num(r.z1, z0 + 2);
    return { name: String(r.name || 'Room').slice(0, 40), x0: r2(Math.min(x0, x1)), x1: r2(Math.max(x0, x1, Math.min(x0, x1) + 0.3)), z0: r2(Math.min(z0, z1)), z1: r2(Math.max(z0, z1, Math.min(z0, z1) + 0.3)) }; });
  return out;
}

// helpers for whoever builds from a layout
export function segEnd(L, i) { return i + 1 < L.front.length ? L.front[i + 1].x0 : FIXED.x1; }
export function segAt(L, x) { let k = 0; L.front.forEach((s, i) => { if (x >= s.x0) k = i; }); return k; }
export function outAt(L, x) { return x < L.houseX0 || x > FIXED.x1 ? 0 : L.front[segAt(L, x)].out; }

// ---------------------------------------------------------------- saving (per device)
export const prefs = {
  get autosave() { return store.get('layout:autosave', true); }, set autosave(v) { store.set('layout:autosave', !!v); },
};
export function saveLayout(L, why = 'edit') {
  const clean = sanitize(L); store.set('layout', clean);
  const h = store.get('layout:history', []); const last = h[h.length - 1];
  if (!last || JSON.stringify(last.L) !== JSON.stringify(clean)) { h.push({ t: Date.now(), why, L: clean }); while (h.length > 30) h.shift(); store.set('layout:history', h); }
  return clean;
}
export const history = () => store.get('layout:history', []);

// the layout to build this time (with the crash guard)
export function loadLayout(Q) {
  if (Q && Q.get('layout') === 'reset') { store.set('layout', null); try { sessionStorage.removeItem('rs:layoutBoot'); } catch (e) {} }
  let L = store.get('layout', null), fellBack = false;
  try { if (sessionStorage.getItem('rs:layoutBoot') === '1' && L) { L = store.get('layout:lastGood', null); fellBack = true; } sessionStorage.setItem('rs:layoutBoot', '1'); } catch (e) {}
  return { L: sanitize(L || DEFAULT_LAYOUT), fellBack };
}
export function layoutBuilt(L) { store.set('layout:lastGood', L); try { sessionStorage.removeItem('rs:layoutBoot'); } catch (e) {} }
