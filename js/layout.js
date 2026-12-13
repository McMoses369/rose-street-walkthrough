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
  v: 3,
  // the owner's layout (sent from the editor), with wall gaps closed and every doorway on its shared wall
  houseX0: -18.25,                                  // left end of the bedroom wing
  // the front wall, left to right. `out` = how far that part stands out past the walk-through rooms' wall
  front: [
    { x0: -18.25, out: 1.6, name: 'Bedroom wing (grass side)' },
    { x0: -5.38, out: 0, name: 'Porch: door + long window (sitting area)' },
    { x0: 0.08, out: 0, name: 'By the recliner' },
    { x0: 1.18, out: 0.3, name: 'Couch window to the driveway end' },
  ],
  // parts of the front wall that come into the room (the bump by the recliner)
  insideBumps: [{ x0: 0.08, x1: 0.84, depth: 0.3, name: 'Wall bump by the recliner' }],
  wingWindows: [-11.9, -9.17],
  carport: { x0: -5.36, x1: 5.1, depth: 6.85, cols: [-5.1, -0.4, 4.65] },
  stoop: { x0: -5.1, x1: -3.6, d: 0.9 },
  sitting: { x: -2.28, z: 4.78 },
  // the rooms behind the living room's three doors (built in 3D when buildRooms is on).
  // Door 3 (nearest the front door) = closet, Door 2 = hallway, Door 1 (back, left of the china cabinet) = kitchen.
  buildRooms: true,
  rooms: [
    { name: 'Closet', x0: -6.88, z0: 1.55, x1: -5.38, z1: 3.03 },
    { name: 'Hallway', x0: -13.6, z0: 0.05, x1: -5.38, z1: 1.55 },
    { name: 'Kitchen', x0: -10.2, z0: -3.72, x1: -5.38, z1: 0.05 },
    { name: 'Bathroom', x0: -12.3, z0: -3.72, x1: -10.2, z1: 0.05 },
    { name: 'Bedroom 1', x0: -12.0, z0: 1.55, x1: -6.88, z1: 5.32 },
    { name: 'Bedroom 2', x0: -18.25, z0: 1.55, x1: -12.0, z1: 5.32 },
    { name: 'Bedroom 3', x0: -18.25, z0: -3.72, x1: -13.6, z1: 1.55 },
  ],
  // doorways between rooms (the living room's own three doors are always there). A doorway opens the walls it sits on.
  doors: [
    { x: -7.5, z: 1.55, w: 0.8 },     // hallway → bedroom 1
    { x: -7.6, z: 0.05, w: 0.8 },     // hallway → kitchen
    { x: -11.25, z: 0.05, w: 0.7 },   // hallway → bathroom
    { x: -13.6, z: 0.65, w: 0.7 },    // hallway → bedroom 3
    { x: -12.9, z: 1.55, w: 0.7 },    // hallway → bedroom 2
  ],
};
// the rough version of that layout as it came from the editor: a device that still has it saved gets the tidied one
const OWNER_V2_ROOMS = '[{"name":"Closet","x0":-6.88,"x1":-5.38,"z0":1.33,"z1":3.03},{"name":"Hallway","x0":-13.45,"x1":-6.85,"z0":0.05,"z1":1.55}';
// the living room's doors on its left wall (from the model) — the rooms behind them always get these openings
export const FIXED_DOORS = [{ id: 'Door_1', x: -5.38, z: -2.52, w: 0.92 }, { id: 'Door_2', x: -5.38, z: 0.71, w: 0.92 }, { id: 'Door_3', x: -5.38, z: 2.18, w: 0.92 }];

const num = (v, d, lo = -1e9, hi = 1e9) => { v = Number(v); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; };
const r2 = v => Math.round(v * 100) / 100;
export const clone = L => JSON.parse(JSON.stringify(L));

// make any layout safe to build: numbers in range, segments sorted and covering the whole front, etc.
export function sanitize(src) {
  const D = DEFAULT_LAYOUT, L = clone(src && typeof src === 'object' ? src : D), out = { v: 3 };
  // layouts from before the rooms were built in 3D: take the new room plan + doorways
  if (!(L.v >= 2)) { L.rooms = clone(D.rooms); L.doors = clone(D.doors); L.buildRooms = true; }
  if (L.v === 2 && JSON.stringify(L.rooms || []).startsWith(OWNER_V2_ROOMS.slice(0, 120))) { L.rooms = clone(D.rooms); L.doors = clone(D.doors); }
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
  out.buildRooms = L.buildRooms !== false;
  out.doors = (Array.isArray(L.doors) ? L.doors : []).slice(0, 60).map(d => ({ x: r2(num(d.x, -8, -40, 20)), z: r2(num(d.z, 0, -20, 20)), w: r2(num(d.w, 0.8, 0.5, 2.4)) }));
  const kinds = { box: 1, cyl: 1, ramp: 1, plank: 1 };
  out.blocks = (Array.isArray(L.blocks) ? L.blocks : []).slice(0, 80).map(b => {
    const kind = kinds[b.kind] ? b.kind : 'box';
    const w = r2(num(b.w, kind === 'cyl' ? 0.4 : 1, 0.12, 16));
    const color = /^#[0-9a-fA-F]{6}$/.test(b.color || '') ? b.color : '#c4a574';
    return { kind, name: String(b.name || 'Block').slice(0, 40), x: r2(num(b.x, 0, -70, 70)), z: r2(num(b.z, 4, -30, 40)), y: r2(num(b.y, 0, -0.5, 6)), w, d: r2(num(kind === 'cyl' ? w : b.d, w, 0.12, 16)), h: r2(num(b.h, kind === 'plank' ? 0.08 : 0.8, 0.04, 8)), rot: r2(num(b.rot, 0, -360, 360)), color };
  });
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
