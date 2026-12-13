// Part 7: 📐 Layout editor — shape the house from above, on a grid.
// Open it from the ☀ outside panel (or add ?layout=edit to the address).
// Drag things around, type exact numbers, add rooms and wall bumps. Every change saves itself on this device
// (Autosave), the last 30 versions are kept (Versions), and Export/Import moves a layout between devices.
// "Build it" rebuilds the 3D house with your layout and brings you back to where you were.
import { el, tap, toast, store as saved } from './common.js';
import { FIXED, DEFAULT_LAYOUT, sanitize, saveLayout, history, prefs, segEnd, clone } from './layout.js';

export default function initLayoutEditor(ctx) {
  const ext = ctx.exterior; if (!ext) return null;
  const { THREE, isMobile, api } = ctx;
  const Z1 = FIXED.front, X1 = FIXED.x1;
  const built = JSON.stringify(ext.LAY);
  let L = clone(ext.LAY), sel = null, undo = [], redo = [], dirty = false, open = false;
  let grid = saved.get('layout:blockGrid', 0.25);
  const SWATCH = ['#c4a574', '#a5523c', '#d9d4c6', '#6b5344', '#3f6b3a', '#4a5560', '#c0392b', '#e8d5a3', '#2c3e50', '#f4f1ea'];
  let _aoc = true;
  try { const v = localStorage.getItem('rosestreet:layout:applyOnClose'); if (v != null) _aoc = JSON.parse(v); } catch (e) {}

  // reference shapes from the model (furniture and doors), so you can line things up
  const refs = [], doors = [];
  const nice = { Piano: 'Piano', Electric_piano: 'Electric piano', Recliner: 'Recliner', '2seat_couch': 'Two-seat couch', '3seat_couch': 'Three-seat couch', Big_TV: 'TV', China_cabinet: 'China cabinet', Domino_table: 'Domino table', CoffeeTable: 'Coffee table', SideTable_1: 'Side table', SideTable_2: 'Side table', SideTable_3: 'Side table', Laundry: 'Laundry' };
  const box = o => new THREE.Box3().setFromObject(o);
  for (const [n, label] of Object.entries(nice)) { const o = ctx.byName(n); if (o) { const b = box(o); refs.push({ label, x0: b.min.x, x1: b.max.x, z0: b.min.z, z1: b.max.z }); } }
  for (const [n, label] of [['Front_door', 'Front door'], ['Door_1', 'Door 1'], ['Door_2', 'Door 2'], ['Door_3', 'Door 3'], ['Laundry_door', 'Laundry door']]) { const o = ctx.byName(n); if (o) { const b = box(o); doors.push({ label, x0: b.min.x, x1: b.max.x, z0: b.min.z, z1: b.max.z }); } }

  // ---------------------------------------------------------------- the editor window
  const css = el('style', {}, `
#rsLay{position:fixed;inset:0;z-index:20;background:#0e1013;display:flex;flex-direction:column;color:#f3e6cf;font:13px system-ui,sans-serif}
#rsLay[hidden]{display:none}
#rsLay .bar{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:8px calc(10px + env(safe-area-inset-right)) 8px calc(10px + env(safe-area-inset-left));background:#1a120b;border-bottom:1px solid rgba(216,182,122,.5)}
#rsLay .bar h3{margin:0 8px 0 0;font:600 15px Georgia,serif;letter-spacing:.05em}
#rsLay .st{font-size:12px;opacity:.85;margin-left:4px;min-width:120px}
#rsLay .st.bad{color:#ffb070;opacity:1}
#rsLay .main{flex:1;display:flex;min-height:0}
#rsLay canvas{flex:1;min-width:0;touch-action:none;cursor:grab;display:block}
#rsLay .side{width:290px;overflow:auto;padding:10px 12px;background:#15100b;border-left:1px solid rgba(216,182,122,.35)}
#rsLay.narrow .main{flex-direction:column}
#rsLay.narrow .bar{gap:4px;padding-top:calc(6px + env(safe-area-inset-top))}
#rsLay.narrow .bar button{padding:5px 8px;font-size:12px;min-height:0}
#rsLay.narrow .bar h3{font-size:13px;width:100%}
#rsLay.narrow .side{width:auto;max-height:34vh;border-left:0;border-top:1px solid rgba(216,182,122,.35)}
#rsLay label.f{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:5px 0}
#rsLay input[type=number],#rsLay input[type=text]{width:110px;background:#0e0a07;color:#f3e6cf;border:1px solid rgba(216,182,122,.5);border-radius:6px;padding:5px 6px;font:13px system-ui}
#rsLay input[type=text]{width:150px}
#rsLay .sw{display:inline-flex;align-items:center;gap:6px;cursor:pointer}
#rsLay h4{margin:4px 0 6px;font:600 13px Georgia,serif;color:#e8c98f}
#rsLay .ver{display:block;width:100%;text-align:left;margin:3px 0}
#rsLay .help{font-size:12px;opacity:.82;line-height:1.45}
#rsLay select{background:#0e0a07;color:#f3e6cf;border:1px solid rgba(216,182,122,.5);border-radius:6px;padding:4px 6px;font:13px system-ui}
#rsLay .swatches{display:flex;flex-wrap:wrap;gap:5px;margin:6px 0}
#rsLay .swatches button{width:26px;height:26px;padding:0;border-radius:5px;border:2px solid #1a120c}
#rsLay .swatches button.on{outline:2px solid #ffd27a}
`);
  document.head.appendChild(css);
  const root = el('div', { id: 'rsLay', class: 'rs-ui', hidden: true });
  const cv = el('canvas'); const side = el('div', { class: 'side' });
  const status = el('span', { class: 'st' });
  const auto = el('input', { type: 'checkbox' }); auto.checked = prefs.autosave;
  const aoc = el('input', { type: 'checkbox' }); aoc.checked = _aoc;
  const bUndo = el('button', { title: 'Undo (Ctrl+Z)' }, '↶ Undo'), bRedo = el('button', { title: 'Redo (Ctrl+Y)' }, '↷ Redo');
  const bSave = el('button', {}, '💾 Save'), bVer = el('button', {}, '🕘 Versions'), bExp = el('button', {}, '⬇ Export'), bImp = el('button', {}, '⬆ Import');
  const bCopy = el('button', { title: 'Copy this layout as text you can paste to Claude in the chat' }, '📋 Copy for Claude'), bReset = el('button', {}, 'Reset'), bBuild = el('button', { class: 'on' }, '🏠 Build it'), bClose = el('button', {}, '✕ Close');
  const file = el('input', { type: 'file', accept: '.json,application/json', style: 'display:none' });
  root.append(el('div', { class: 'bar' }, el('h3', {}, '📐 House layout'),
    el('label', { class: 'sw', title: 'Save every change on this device' }, auto, 'Autosave'), status,
    bUndo, bRedo, bSave, bVer, bExp, bImp, bCopy, bReset,
    el('label', { class: 'sw', title: 'Rebuild the 3D house with your changes when you close' }, aoc, 'Build on close'), bBuild, bClose, file),
    el('div', { class: 'main' }, cv, side));
  document.body.appendChild(root);

  // ---------------------------------------------------------------- saving, undo, versions
  const stamp = t => new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' });
  function setStatus() {
    const changed = JSON.stringify(sanitize(L)) !== built;
    status.className = 'st' + (dirty ? ' bad' : '');
    status.textContent = dirty ? 'Not saved yet' : (lastSaved ? 'Saved ' + stamp(lastSaved) : 'Saved') + (changed ? ' · not built yet' : '');
    bUndo.disabled = !undo.length; bRedo.disabled = !redo.length; bSave.hidden = auto.checked && !dirty;
  }
  let lastSaved = (history().slice(-1)[0] || {}).t || 0;
  function save(why) { L = saveLayout(L, why); dirty = false; lastSaved = Date.now(); setStatus(); }
  function commit(before, why = 'edit') {
    if (JSON.stringify(before) === JSON.stringify(L)) return;
    undo.push(before); if (undo.length > 100) undo.shift(); redo = [];
    L = sanitize(L); fixSel();
    if (auto.checked) save(why); else { dirty = true; setStatus(); }
    renderSide(); draw();
  }
  function fixSel() {
    if (!sel) return; const arr = { seg: L.front, bump: L.insideBumps, room: L.rooms, win: L.wingWindows, col: L.carport.cols, door: L.doors, block: L.blocks }[sel.t];
    if (arr && !(sel.i < arr.length)) sel = null;
  }
  tap(bUndo, () => { if (!undo.length) return; redo.push(clone(L)); L = undo.pop(); fixSel(); auto.checked ? save('undo') : (dirty = true, setStatus()); renderSide(); draw(); });
  tap(bRedo, () => { if (!redo.length) return; undo.push(clone(L)); L = redo.pop(); fixSel(); auto.checked ? save('redo') : (dirty = true, setStatus()); renderSide(); draw(); });
  tap(bSave, () => { save('saved'); toast('Layout saved on this device'); });
  auto.addEventListener('change', () => { prefs.autosave = auto.checked; if (auto.checked && dirty) save('autosave on'); setStatus(); });
  aoc.addEventListener('change', () => { _aoc = aoc.checked; try { localStorage.setItem('rosestreet:layout:applyOnClose', JSON.stringify(_aoc)); } catch (e) {} });
  tap(bVer, () => { sel = { t: 'versions' }; renderSide(); });
  tap(bExp, () => {
    const blob = new Blob([JSON.stringify(sanitize(L), null, 2)], { type: 'application/json' }), a = el('a', { href: URL.createObjectURL(blob), download: 'rose-street-layout-' + new Date().toISOString().slice(0, 10) + '.json' });
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); toast('Layout file downloaded — keep it as a backup, or open it on another device with Import');
  });
  tap(bImp, () => file.click());
  // plain text you can paste into a chat with Claude (or a text message to yourself)
  tap(bCopy, async () => {
    const txt = 'Rose Street layout (paste this to Claude):\n' + JSON.stringify(sanitize(L));
    try { await navigator.clipboard.writeText(txt); toast('Copied. Paste it into your chat with Claude.'); }
    catch (e) { sel = { t: 'copy', txt }; renderSide(); toast('Select the text in the panel and copy it'); }
  });
  file.addEventListener('change', async () => { const f = file.files[0]; file.value = ''; if (!f) return; try { const before = clone(L); L = sanitize(JSON.parse(await f.text())); commit(before, 'imported'); toast('Layout imported'); } catch (e) { toast('That file isn\'t a Rose Street layout'); } });
  tap(bReset, () => { if (!confirm('Go back to the starting layout? (Your current one stays in Versions.)')) return; const before = clone(L); L = clone(DEFAULT_LAYOUT); commit(before, 'reset'); });
  function build() {
    if (dirty) save('build');
    try { const p = api.pose(); sessionStorage.setItem('rs:layoutReturn', JSON.stringify({ ...p, reopen: false })); } catch (e) {}
    toast('Building your layout…'); setTimeout(() => location.reload(), 250);
  }
  tap(bBuild, build);
  tap(bClose, () => close());

  // ---------------------------------------------------------------- view (pan / zoom)
  const view = { cx: -5, cz: 2, sc: 30 }; let W = 0, Hh = 0, dpr = 1;
  const toS = (x, z) => [(x - view.cx) * view.sc + W / 2, (z - view.cz) * view.sc + Hh / 2];
  const toW = (sx, sy) => [(sx - W / 2) / view.sc + view.cx, (sy - Hh / 2) / view.sc + view.cz];
  function fit() { const r = { width: W || cv.getBoundingClientRect().width, height: Hh || cv.getBoundingClientRect().height }; view.cx = (L.houseX0 + Math.max(X1, L.carport.x1)) / 2; view.cz = 3.5; view.sc = Math.max(8, Math.min(r.width / (Math.max(X1, L.carport.x1) - L.houseX0 + 6), r.height / 24)); }
  function resize() { root.classList.toggle('narrow', innerWidth < 760); const r = cv.getBoundingClientRect(); if (r.width < 10 || r.height < 10) return false; dpr = Math.min(2, devicePixelRatio || 1); W = r.width; Hh = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(Hh * dpr); draw(); return true; }
  // phones: the panel moves under the map, so measure again whenever the map's size changes
  if (window.ResizeObserver) new ResizeObserver(() => { if (open) { const fresh = !W; if (resize() && fresh) { fit(); draw(); } } }).observe(cv);
  addEventListener('resize', () => { if (open) { resize(); } });

  // ---------------------------------------------------------------- drawing
  const g = cv.getContext('2d');
  const snap = v => Math.round(v * 20) / 20;
  const gsnap = v => Math.round(v / grid) * grid;
  const rsnap = deg => { const step = grid >= 0.5 ? 15 : 5; let d = ((deg % 360) + 360) % 360; return Math.round(d / step) * step % 360; };
  const toLocal = (b, x, z) => { const th = b.rot * Math.PI / 180, c = Math.cos(th), s = Math.sin(th), dx = x - b.x, dz = z - b.z; return { x: dx * c - dz * s, z: dx * s + dz * c }; };
  function rectW(x0, z0, x1, z1, fill, stroke, lw = 1, dash) { const [a, b] = toS(x0, z0), [c, d] = toS(x1, z1); if (fill) { g.fillStyle = fill; g.fillRect(a, b, c - a, d - b); } if (stroke) { g.setLineDash(dash || []); g.strokeStyle = stroke; g.lineWidth = lw; g.strokeRect(a, b, c - a, d - b); g.setLineDash([]); } }
  function text(t, x, z, color = '#f3e6cf', size = 12, align = 'center') { const [a, b] = toS(x, z); g.fillStyle = color; g.font = `600 ${size}px system-ui`; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(t, a, b); }
  const isSel = (t, i) => sel && sel.t === t && (i === undefined || sel.i === i);
  function draw() {
    if (!open) return; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#0e1013'; g.fillRect(0, 0, W, Hh);
    // grid: 0.5 m, 1 m, 5 m
    const [wx0, wz0] = toW(0, 0), [wx1, wz1] = toW(W, Hh);
    for (const [step, col] of [[0.5, 'rgba(255,255,255,.035)'], [1, 'rgba(255,255,255,.07)'], [5, 'rgba(255,255,255,.16)']]) {
      if (step * view.sc < 7) continue; g.strokeStyle = col; g.lineWidth = 1; g.beginPath();
      for (let x = Math.ceil(wx0 / step) * step; x < wx1; x += step) { const [a] = toS(x, 0); g.moveTo(a + .5, 0); g.lineTo(a + .5, Hh); }
      for (let z = Math.ceil(wz0 / step) * step; z < wz1; z += step) { const [, b] = toS(0, z); g.moveTo(0, b + .5); g.lineTo(W, b + .5); }
      g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,.35)'; g.font = '10px system-ui'; g.textAlign = 'left'; for (let x = Math.ceil(wx0 / 5) * 5; x < wx1; x += 5) { const [a] = toS(x, 0); g.fillText(x + ' m', a + 3, 12); }
    // the street side
    rectW(-80, 9.7, 80, 10.9, 'rgba(190,185,175,.16)'); text('Sidewalk', wx0 + 0.4, 10.3, 'rgba(255,255,255,.5)', 11, 'left');
    rectW(-80, 12.85, 80, 20.15, 'rgba(120,120,120,.12)'); text('Street', wx0 + 0.4, 14.2, 'rgba(255,255,255,.5)', 11, 'left');
    // carport
    const C = L.carport, cz1 = Z1 + C.depth;
    rectW(C.x0, Z1, C.x1, cz1, 'rgba(230,228,220,.08)', isSel('carport') ? '#ffd27a' : 'rgba(230,228,220,.7)', isSel('carport') ? 2.5 : 1.5, [6, 4]);
    text('Carport', (C.x0 + C.x1) / 2, cz1 - 0.5, 'rgba(240,238,230,.75)', 12);
    C.cols.forEach((x, i) => rectW(x - 0.21, cz1 - 0.53, x + 0.21, cz1 - 0.07, isSel('col', i) ? '#ffd27a' : '#a5523c', '#2a1a14', 1));
    // house outline: back wall, the walk-through rooms, the front wall parts
    const pts = [[L.houseX0, -3.72], [X1, -3.72]];
    for (let i = L.front.length - 1; i >= 0; i--) { const s = L.front[i], x1 = segEnd(L, i); pts.push([x1, Z1 + s.out], [s.x0, Z1 + s.out]); }
    g.beginPath(); pts.forEach(([x, z], k) => { const [a, b] = toS(x, z); k ? g.lineTo(a, b) : g.moveTo(a, b); }); g.closePath(); g.fillStyle = 'rgba(122,62,46,.28)'; g.fill(); g.strokeStyle = '#c7765c'; g.lineWidth = 2; g.stroke();
    rectW(-5.26, -3.6, 4.29, 3.6, 'rgba(70,58,44,.55)', 'rgba(240,210,160,.6)', 1.2);
    text('Walk-through rooms (fixed)', -0.5, -3.1, 'rgba(240,215,170,.75)', 11);
    for (const r of refs) { rectW(r.x0, r.z0, r.x1, r.z1, 'rgba(255,255,255,.05)', 'rgba(255,255,255,.25)', 1); if ((r.x1 - r.x0) * view.sc > 40) text(r.label, (r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2, 'rgba(255,255,255,.55)', 10); }
    for (const d of doors) { rectW(d.x0, d.z0, d.x1, d.z1, 'rgba(120,200,255,.35)', '#7cc8ff', 1); text(d.label, (d.x0 + d.x1) / 2 + (d.label === 'Front door' ? 0 : -0.75), (d.z0 + d.z1) / 2 + (d.label === 'Front door' ? -0.35 : 0), '#a9dcff', 10); }
    // rooms (plan marks)
    const hues = [28, 200, 120, 280, 340, 60, 170, 0];
    L.rooms.forEach((r, i) => { const h = hues[i % hues.length]; rectW(r.x0, r.z0, r.x1, r.z1, `hsla(${h},60%,55%,.13)`, isSel('room', i) ? '#ffd27a' : `hsla(${h},70%,70%,.75)`, isSel('room', i) ? 2.5 : 1.2, [5, 3]); text(r.name, (r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2, `hsla(${h},80%,85%,.95)`, 12); });
    // doorways between rooms (a gap in the walls they sit on)
    L.doors.forEach((d, i) => { const on = isSel('door', i), horiz = doorHoriz(d), hw = d.w / 2;
      if (horiz) rectW(d.x - hw, d.z - 0.09, d.x + hw, d.z + 0.09, on ? '#ffd27a' : '#7cffc4', '#0e1013', 1); else rectW(d.x - 0.09, d.z - hw, d.x + 0.09, d.z + hw, on ? '#ffd27a' : '#7cffc4', '#0e1013', 1); });
    if (!L.buildRooms) text('Rooms are plan marks only (Build rooms in 3D is off)', -10, -4.3, '#ffb070', 11);
    // front wall parts
    L.front.forEach((s, i) => {
      const x1 = segEnd(L, i), on = isSel('seg', i);
      rectW(s.x0, Z1 - 0.12, x1, Z1 + s.out, on ? 'rgba(255,190,110,.45)' : 'rgba(170,80,58,.65)', on ? '#ffd27a' : '#e08e72', on ? 2.5 : 1);
      const [a, b] = toS(s.x0, Z1 - 0.3), [c, d] = toS(s.x0, Z1 + s.out + 0.3); g.strokeStyle = on ? '#ffd27a' : '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke();
      if ((x1 - s.x0) * view.sc > 60) text((s.out ? '+' + s.out.toFixed(2) + ' m  ' : '') + s.name, (s.x0 + x1) / 2, Z1 + s.out + 0.35, on ? '#ffd27a' : '#f0c0a8', 11);
    });
    // openings on the front wall
    for (const o of FIXED.openings) rectW(o.x0 + 0.04, Z1 - 0.1, o.x1 - 0.04, Z1 + 0.04 + outAtL(o.x0 + 0.1), o.name === 'Front door' ? 'rgba(124,200,255,.8)' : 'rgba(170,215,255,.6)');
    L.wingWindows.forEach((x, i) => rectW(x - 0.46, Z1 - 0.1, x + 0.46, Z1 + outAtL(x) + 0.05, isSel('win', i) ? '#ffd27a' : 'rgba(170,215,255,.6)'));
    // inside wall bumps
    L.insideBumps.forEach((b, i) => { rectW(b.x0, FIXED.inner - b.depth, b.x1, FIXED.inner, isSel('bump', i) ? 'rgba(255,200,90,.7)' : 'rgba(255,150,60,.55)', isSel('bump', i) ? '#ffd27a' : '#ffae5e', 1.5); if ((b.x1 - b.x0) * view.sc > 50) text('bump', (b.x0 + b.x1) / 2, FIXED.inner - b.depth - 0.25, '#ffc48a', 10); });
    // step + sitting area
    const S = L.stoop, sz = Z1 + outAtL((S.x0 + S.x1) / 2);
    rectW(S.x0 - 0.25, sz, S.x1 + 0.25, sz + S.d + 0.3, 'rgba(200,195,185,.25)', isSel('stoop') ? '#ffd27a' : 'rgba(220,215,205,.7)', 1); rectW(S.x0, sz, S.x1, sz + S.d, 'rgba(200,195,185,.35)'); if (view.sc > 22) text('Step', (S.x0 + S.x1) / 2, sz + S.d / 2, '#eee', 10);
    const sa = L.sitting, saz = Math.max(sa.z, Z1 + outAtL(sa.x) + 0.75), on = isSel('sitting');
    for (const dx of [-0.72, 0, 0.72]) rectW(sa.x + dx - 0.27, saz - 0.27, sa.x + dx + 0.27, saz + 0.27, on ? 'rgba(255,210,122,.7)' : 'rgba(60,50,45,.9)', on ? '#ffd27a' : '#bba', 1);
    { const [a, b] = toS(sa.x + 1.43, saz - 0.16); g.beginPath(); g.arc(a, b, 0.3 * view.sc, 0, 7); g.fillStyle = on ? 'rgba(255,210,122,.6)' : 'rgba(40,40,40,.9)'; g.fill(); g.strokeStyle = '#bba'; g.stroke(); }
    rectW(sa.x + 1.77, saz - 0.78, sa.x + 2.39, saz - 0.38, 'rgba(236,235,230,.85)');
    if (view.sc > 18) text('Sitting area', sa.x, saz + 0.55, on ? '#ffd27a' : '#ddd', 11);
    // house end handle
    { const [a, b] = toS(L.houseX0, 0); g.fillStyle = isSel('house') ? '#ffd27a' : '#fff'; g.beginPath(); g.arc(a, b, 7, 0, 7); g.fill(); g.fillStyle = '#000'; g.font = 'bold 10px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('↔', a, b + 1); }
    text('↓ the street', W ? toW(W - 60, 0)[0] : 0, 11.8, 'rgba(255,255,255,.55)', 11);
    (L.blocks || []).forEach((b, i) => drawBlock(b, i));
  }
  function drawBlock(b, i) {
    const on = isSel('block', i);
    const [sx, sy] = toS(b.x, b.z);
    g.save();
    g.translate(sx, sy);
    g.rotate(b.rot * Math.PI / 180);
    const bw = b.w * view.sc, bd = (b.kind === 'cyl' ? b.w : b.d) * view.sc;
    g.fillStyle = on ? 'rgba(255,210,122,.78)' : b.color;
    g.globalAlpha = on ? 1 : 0.82;
    g.strokeStyle = on ? '#ffd27a' : '#1a120c';
    g.lineWidth = on ? 2.5 : 1.25;
    if (b.kind === 'cyl') { g.beginPath(); g.arc(0, 0, bw / 2, 0, Math.PI * 2); g.fill(); g.stroke(); }
    else { g.fillRect(-bw / 2, -bd / 2, bw, bd); g.strokeRect(-bw / 2, -bd / 2, bw, bd); if (b.kind === 'ramp') { g.beginPath(); g.moveTo(-bw / 2, bd / 2); g.lineTo(0, -bd / 2); g.lineTo(bw / 2, bd / 2); g.stroke(); } }
    const hy = bd / 2 + 0.65 * view.sc;
    g.globalAlpha = 1; g.beginPath(); g.moveTo(0, bd / 2); g.lineTo(0, hy); g.stroke();
    g.beginPath(); g.arc(0, hy, 5.5, 0, Math.PI * 2); g.fillStyle = '#ffd27a'; g.fill(); g.stroke();
    g.restore();
    if (bw > 28) text(b.name, b.x, b.z, '#1a120c', 11);
  }
  // a doorway runs along x if it sits on a room's back/front edge, along z if on a left/right edge
  const doorHoriz = d => { let bx = 1e9, bz = 1e9; for (const r of L.rooms) { if (d.x > r.x0 - 0.1 && d.x < r.x1 + 0.1) bz = Math.min(bz, Math.abs(d.z - r.z0), Math.abs(d.z - r.z1)); if (d.z > r.z0 - 0.1 && d.z < r.z1 + 0.1) bx = Math.min(bx, Math.abs(d.x - r.x0), Math.abs(d.x - r.x1)); } return bz <= bx; };
  const outAtL = x => { if (x < L.houseX0 || x > X1) return 0; let k = 0; L.front.forEach((s, i) => { if (x >= s.x0) k = i; }); return L.front[k].out; };

  // ---------------------------------------------------------------- picking + dragging
  function hitBlock(x, z) {
    const t = Math.max(0.12, 9 / view.sc);
    for (let i = (L.blocks || []).length - 1; i >= 0; i--) {
      const b = L.blocks[i], loc = toLocal(b, x, z);
      const hw = b.w / 2, hd = (b.kind === 'cyl' ? b.w : b.d) / 2;
      if (Math.hypot(loc.x, loc.z - (hd + 0.65)) < Math.max(0.32, 12 / view.sc)) return { t: 'block', i, drag: 'rot' };
      if (Math.abs(loc.x) <= hw + t && Math.abs(loc.z) <= hd + t) {
        if (b.kind === 'cyl') return { t: 'block', i, drag: Math.hypot(loc.x, loc.z) > hw - t ? 'x1' : 'move' };
        const ex = Math.abs(Math.abs(loc.x) - hw) < t, ez = Math.abs(Math.abs(loc.z) - hd) < t;
        if (ex || ez) return { t: 'block', i, drag: (ex ? (loc.x > 0 ? 'x1' : 'x0') : '') + (ez ? (loc.z > 0 ? 'z1' : 'z0') : '') };
        return { t: 'block', i, drag: 'move' };
      }
    }
    return null;
  }
  function hit(x, z) {
    const blk = hitBlock(x, z); if (blk) return blk;
    const t = 9 / view.sc, C = L.carport, cz1 = Z1 + C.depth, in_ = (x0, z0, x1, z1) => x >= x0 - t && x <= x1 + t && z >= z0 - t && z <= z1 + t;
    for (let i = 0; i < C.cols.length; i++) if (in_(C.cols[i] - 0.21, cz1 - 0.53, C.cols[i] + 0.21, cz1 - 0.07)) return { t: 'col', i, drag: 'colx' };
    const sa = L.sitting, saz = Math.max(sa.z, Z1 + outAtL(sa.x) + 0.75); if (in_(sa.x - 1.0, saz - 0.8, sa.x + 2.4, saz + 0.3)) return { t: 'sitting', drag: 'move' };
    const S = L.stoop, sz = Z1 + outAtL((S.x0 + S.x1) / 2);
    if (in_(S.x0 - 0.25, sz, S.x1 + 0.25, sz + S.d + 0.3)) { if (Math.abs(z - (sz + S.d)) < t && x > S.x0 && x < S.x1) return { t: 'stoop', drag: 'd' }; if (Math.abs(x - S.x0) < t) return { t: 'stoop', drag: 'x0' }; if (Math.abs(x - S.x1) < t) return { t: 'stoop', drag: 'x1' }; return { t: 'stoop', drag: 'move' }; }
    for (let i = 0; i < L.wingWindows.length; i++) if (in_(L.wingWindows[i] - 0.46, Z1 - 0.15, L.wingWindows[i] + 0.46, Z1 + outAtL(L.wingWindows[i]) + 0.1)) return { t: 'win', i, drag: 'x' };
    { const [a, b] = toS(L.houseX0, 0), [sx, sy] = toS(x, z); if (Math.hypot(sx - a, sy - b) < 12) return { t: 'house', drag: 'x0' }; }
    for (let i = 1; i < L.front.length; i++) { const s = L.front[i]; if (Math.abs(x - s.x0) < t && z > Z1 - 0.35 && z < Z1 + Math.max(s.out, L.front[i - 1].out) + 0.35) return { t: 'seg', i, drag: 'x0' }; }
    for (let i = 0; i < L.front.length; i++) { const s = L.front[i], x1 = segEnd(L, i); if (x > s.x0 && x < x1 && Math.abs(z - (Z1 + s.out)) < Math.max(t, 0.12)) return { t: 'seg', i, drag: 'out' }; }
    for (let i = 0; i < L.insideBumps.length; i++) { const b = L.insideBumps[i]; if (in_(b.x0, FIXED.inner - b.depth, b.x1, FIXED.inner)) { if (Math.abs(x - b.x0) < t) return { t: 'bump', i, drag: 'x0' }; if (Math.abs(x - b.x1) < t) return { t: 'bump', i, drag: 'x1' }; return { t: 'bump', i, drag: 'depth' }; } }
    for (let i = 0; i < L.front.length; i++) { const s = L.front[i], x1 = segEnd(L, i); if (x > s.x0 && x < x1 && z > Z1 - 0.15 && z < Z1 + s.out) return { t: 'seg', i, drag: 'out' }; }
    for (let i = 0; i < L.doors.length; i++) { const d = L.doors[i], hw = d.w / 2 + t, hz = 0.1 + t; if (doorHoriz(d) ? (Math.abs(x - d.x) < hw && Math.abs(z - d.z) < hz) : (Math.abs(x - d.x) < hz && Math.abs(z - d.z) < hw)) return { t: 'door', i, drag: 'move' }; }
    if (in_(C.x0, Z1, C.x1, cz1)) { if (Math.abs(x - C.x0) < t) return { t: 'carport', drag: 'x0' }; if (Math.abs(x - C.x1) < t) return { t: 'carport', drag: 'x1' }; if (Math.abs(z - cz1) < t) return { t: 'carport', drag: 'depth' }; }
    for (let i = L.rooms.length - 1; i >= 0; i--) { const r = L.rooms[i]; if (in_(r.x0, r.z0, r.x1, r.z1)) { const nx = Math.abs(x - r.x0) < t ? 'x0' : Math.abs(x - r.x1) < t ? 'x1' : '', nz = Math.abs(z - r.z0) < t ? 'z0' : Math.abs(z - r.z1) < t ? 'z1' : ''; return { t: 'room', i, drag: (nx || nz) ? nx + nz : 'move' }; } }
    if (in_(C.x0, Z1, C.x1, cz1)) return { t: 'carport', drag: 'none' };
    return null;
  }
  // pull a doorway onto the nearest room wall (within 0.4 m) so it really opens that wall
  function snapDoor(d) { let best = null; for (const r of L.rooms) { for (const z of [r.z0, r.z1]) if (d.x > r.x0 && d.x < r.x1) { const k = Math.abs(d.z - z); if (k < 0.4 && (!best || k < best.k)) best = { k, z }; } for (const x of [r.x0, r.x1]) if (d.z > r.z0 && d.z < r.z1) { const k = Math.abs(d.x - x); if (k < 0.4 && (!best || k < best.k)) best = { k, x }; } }
    if (best) { if (best.z !== undefined) d.z = best.z; else d.x = best.x; } }
  const cursorFor = h => !h ? 'grab' : h.drag === 'rot' ? 'crosshair' : h.drag === 'move' ? 'move' : /x/.test(h.drag) && !/z/.test(h.drag) ? 'ew-resize' : (h.drag === 'out' || h.drag === 'd' || h.drag === 'depth' || h.drag === 'z0' || h.drag === 'z1') ? 'ns-resize' : h.drag === 'none' ? 'pointer' : 'nwse-resize';
  let drag = null; const ptrs = new Map();
  cv.addEventListener('pointerdown', e => {
    cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
    if (ptrs.size === 2) { drag = { pinch: true, d0: dist(), sc0: view.sc }; return; }
    const [x, z] = toW(e.offsetX, e.offsetY), h = hit(x, z);
    if (h) { sel = { t: h.t, i: h.i }; drag = { h, x0: x, z0: z, before: clone(L) }; renderSide(); }
    else drag = { pan: true, sx: e.offsetX, sy: e.offsetY, cx: view.cx, cz: view.cz, moved: 0 };
    draw();
  });
  const dist = () => { const [a, b] = [...ptrs.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
  cv.addEventListener('pointermove', e => {
    if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
    if (!drag) { const [x, z] = toW(e.offsetX, e.offsetY); cv.style.cursor = cursorFor(hit(x, z)); return; }
    if (drag.pinch) { if (ptrs.size === 2) { view.sc = Math.max(6, Math.min(240, drag.sc0 * dist() / drag.d0)); draw(); } return; }
    if (drag.pan) { view.cx = drag.cx - (e.offsetX - drag.sx) / view.sc; view.cz = drag.cz - (e.offsetY - drag.sy) / view.sc; drag.moved = Math.max(drag.moved, Math.hypot(e.offsetX - drag.sx, e.offsetY - drag.sy)); draw(); return; }
    const [x, z] = toW(e.offsetX, e.offsetY), dx = snap(x - drag.x0), dz = snap(z - drag.z0), B = drag.before, h = drag.h; L = clone(B);
    if (h.t === 'seg' && h.drag === 'out') L.front[h.i].out = Math.max(0, Math.min(FIXED.maxOut, snap(B.front[h.i].out + dz)));
    if (h.t === 'seg' && h.drag === 'x0') { const lo = B.front[h.i - 1].x0 + 0.3, hi = segEnd(B, h.i) - 0.3; L.front[h.i].x0 = Math.max(lo, Math.min(hi, snap(B.front[h.i].x0 + dx))); }
    if (h.t === 'house') { L.houseX0 = Math.min(B.front.length > 1 ? B.front[1].x0 - 0.5 : FIXED.interiorX0 - 1, snap(B.houseX0 + dx)); L.front[0].x0 = L.houseX0; }
    if (h.t === 'bump') { const b = L.insideBumps[h.i], o = B.insideBumps[h.i]; if (h.drag === 'x0') b.x0 = Math.min(o.x1 - 0.1, snap(o.x0 + dx)); if (h.drag === 'x1') b.x1 = Math.max(o.x0 + 0.1, snap(o.x1 + dx)); if (h.drag === 'depth') b.depth = Math.max(0.05, Math.min(1.2, snap(o.depth - dz))); }
    if (h.t === 'room') { const r = L.rooms[h.i], o = B.rooms[h.i]; if (h.drag === 'move') { r.x0 = snap(o.x0 + dx); r.x1 = snap(o.x1 + dx); r.z0 = snap(o.z0 + dz); r.z1 = snap(o.z1 + dz); } else { if (h.drag.includes('x0')) r.x0 = Math.min(o.x1 - 0.3, snap(o.x0 + dx)); if (h.drag.includes('x1')) r.x1 = Math.max(o.x0 + 0.3, snap(o.x1 + dx)); if (h.drag.includes('z0')) r.z0 = Math.min(o.z1 - 0.3, snap(o.z0 + dz)); if (h.drag.includes('z1')) r.z1 = Math.max(o.z0 + 0.3, snap(o.z1 + dz)); } }
    if (h.t === 'carport') { const c = L.carport, o = B.carport; if (h.drag === 'x0') c.x0 = Math.min(o.x1 - 2.5, snap(o.x0 + dx)); if (h.drag === 'x1') c.x1 = Math.max(o.x0 + 2.5, snap(o.x1 + dx)); if (h.drag === 'depth') c.depth = Math.max(2.5, Math.min(8, snap(o.depth + dz))); c.cols = c.cols.map(v => Math.max(c.x0 + 0.21, Math.min(c.x1 - 0.21, v))); }
    if (h.t === 'col') L.carport.cols[h.i] = Math.max(L.carport.x0 + 0.21, Math.min(L.carport.x1 - 0.21, snap(B.carport.cols[h.i] + dx)));
    if (h.t === 'win') L.wingWindows[h.i] = Math.max(L.houseX0 + 0.6, Math.min(FIXED.interiorX0 - 0.6, snap(B.wingWindows[h.i] + dx)));
    if (h.t === 'stoop') { const s = L.stoop, o = B.stoop; if (h.drag === 'move') { s.x0 = snap(o.x0 + dx); s.x1 = snap(o.x1 + dx); } if (h.drag === 'x0') s.x0 = Math.min(o.x1 - 0.6, snap(o.x0 + dx)); if (h.drag === 'x1') s.x1 = Math.max(o.x0 + 0.6, snap(o.x1 + dx)); if (h.drag === 'd') s.d = Math.max(0.4, Math.min(2.5, snap(o.d + dz))); }
    if (h.t === 'door') { const d = L.doors[h.i], o = B.doors[h.i]; d.x = snap(o.x + dx); d.z = snap(o.z + dz); snapDoor(d); }
    if (h.t === 'sitting') { L.sitting.x = snap(B.sitting.x + dx); L.sitting.z = Math.max(3.9, snap(B.sitting.z + dz)); }
    if (h.t === 'block') {
      const b = L.blocks[h.i], o = B.blocks[h.i];
      const th = o.rot * Math.PI / 180, c = Math.cos(th), s = Math.sin(th);
      const lx = dx * c - dz * s, lz = dx * s + dz * c;
      if (h.drag === 'move') { b.x = gsnap(o.x + dx); b.z = gsnap(o.z + dz); }
      else if (h.drag === 'rot') b.rot = rsnap(Math.atan2(x - o.x, z - o.z) * 180 / Math.PI);
      else {
        const fit = v => Math.max(0.15, gsnap(v));
        let nw = o.w, nd = o.d, sx = 0, sz = 0;
        if (h.drag.includes('x1')) { nw = fit(o.w + lx); sx += (nw - o.w) / 2; }
        if (h.drag.includes('x0')) { nw = fit(o.w - lx); sx -= (nw - o.w) / 2; }
        if (h.drag.includes('z1')) { nd = fit(o.d + lz); sz += (nd - o.d) / 2; }
        if (h.drag.includes('z0')) { nd = fit(o.d - lz); sz -= (nd - o.d) / 2; }
        if (o.kind === 'cyl') { nw = nd = Math.max(nw, nd); sx = 0; sz = 0; b.x = o.x; b.z = o.z; }
        b.w = nw; b.d = nd;
        if (o.kind !== 'cyl') { b.x = o.x + sx * c + sz * s; b.z = o.z - sx * s + sz * c; }
      }
    }
    renderSide(true); draw();
  });
  const up = e => { ptrs.delete(e.pointerId); if (!drag) return; const d = drag; drag = null;
    if (d.pan && d.moved < 4) { sel = null; renderSide(); draw(); }
    if (d.h) commit(d.before, 'moved ' + d.h.t); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); const [x, z] = toW(e.offsetX, e.offsetY); view.sc = Math.max(6, Math.min(240, view.sc * Math.exp(-e.deltaY * 0.0015))); const [x2, z2] = toW(e.offsetX, e.offsetY); view.cx += x - x2; view.cz += z - z2; draw(); }, { passive: false });
  addEventListener('keydown', e => {
    if (!open) return; if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); (e.shiftKey ? bRedo : bUndo).dispatchEvent(new Event('click')); }
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyY') { e.preventDefault(); bRedo.dispatchEvent(new Event('click')); }
    if (e.code === 'Escape') close();
    if ((e.code === 'Delete' || e.code === 'Backspace') && sel) { const b = side.querySelector('[data-del]'); if (b) b.dispatchEvent(new Event('click')); }
    e.stopPropagation();
  }, true);

  // ---------------------------------------------------------------- the side panel (exact numbers, names, add / delete)
  function field(label, get, set, step = 0.05) {
    const inp = el('input', { type: typeof get() === 'number' ? 'number' : 'text', step: String(step) }); inp.value = get();
    inp.addEventListener('change', () => { const before = clone(L); set(inp.type === 'number' ? Number(inp.value) : inp.value); commit(before, 'typed ' + label); });
    return el('label', { class: 'f' }, label, inp);
  }
  const btn = (txt, fn, attrs = {}) => { const b = el('button', attrs, txt); tap(b, fn); return b; };
  const change = (why, fn) => { const before = clone(L); fn(); commit(before, why); };
  function addBlock(kind) {
    if (!L.blocks) L.blocks = [];
    const spec = { box: { w: 1, d: 1, h: 0.8, name: 'Block' }, cyl: { w: 0.45, d: 0.45, h: 2.2, name: 'Column' }, ramp: { w: 1.2, d: 1.8, h: 0.55, name: 'Ramp' }, plank: { w: 1.6, d: 0.35, h: 0.08, name: 'Plank' } }[kind];
    let x = gsnap(view.cx), z = gsnap(view.cz);
    if (z < 4.2 && z > -4 && x > L.houseX0 && x < X1) z = gsnap(6.4);
    change('added a ' + spec.name.toLowerCase(), () => { L.blocks.push({ kind, x, z, y: 0, rot: 0, color: '#c4a574', ...spec }); sel = { t: 'block', i: L.blocks.length - 1 }; });
  }
  function gridRow() {
    const selEl = el('select');
    [[0.1, '10 cm'], [0.25, '25 cm'], [0.5, '50 cm'], [1, '1 m']].forEach(([v, lab]) => { const o = el('option', { value: String(v) }, lab); if (Math.abs(grid - v) < 1e-6) o.selected = true; selEl.append(o); });
    selEl.addEventListener('change', () => { grid = parseFloat(selEl.value) || 0.25; saved.set('layout:blockGrid', grid); });
    return el('label', { class: 'f' }, 'Block grid', selEl);
  }
  function renderSide(live) {
    if (live && sel) { side.querySelectorAll('input[type=number]').forEach(i => { if (i._get) i.value = i._get(); }); return; }
    side.innerHTML = '';
    const s = sel;
    if (!s || (s.t !== 'versions' && s.t !== 'copy')) side.append(gridRow());
    if (!s) {
      side.append(el('h4', {}, 'How it works'), el('div', { class: 'help' },
        el('div', {}, '• Drag the brick-colored front wall parts toward the street to make them stand out. Drag the white tick between two parts to move where one ends.'),
        el('div', {}, '• The orange strip is a bump inside the room (like by the recliner). Drag its edges or depth.'),
        el('div', {}, '• Drag the carport edges and columns, the step, the sitting area, the wing windows, and the room boxes. The white ↔ dot is the left end of the house.'),
        el('div', {}, '• Drag empty space to move around; scroll or pinch to zoom. Tap anything to type exact numbers (meters).'),
        el('div', {}, '• Everything saves by itself (Autosave). 🕘 Versions goes back to an earlier layout. ⬇ Export makes a backup file you can open on your phone with ⬆ Import.'),
        el('div', {}, '• The colored boxes are the rooms behind the living room doors. Drag a box to move it, drag its edges to resize. The green bars are doorways: drag one onto a wall to open it.'),
        el('div', {}, '• 📋 Copy for Claude copies your whole layout as text. Paste it in the chat and Claude can bake it in as the default.'),
        el('div', {}, '• Blockout: add a block, column, ramp, or plank. Drag it to move, drag an edge to resize, drag the gold handle to rotate. The block grid snaps those. Pick a color, then 🏠 Build it to see it in the yard. Undo works for blocks too.'),
        el('div', {}, '• 🏠 Build it rebuilds the 3D house with your layout.')),
        el('label', { class: 'sw', style: 'margin:6px 0' }, (() => { const c = el('input', { type: 'checkbox' }); c.checked = L.buildRooms; c.addEventListener('change', () => change(c.checked ? 'rooms on' : 'rooms off', () => { L.buildRooms = c.checked; })); return c; })(), 'Build rooms in 3D'),
        el('h4', {}, 'Add'),
        el('div', { class: 'rs-row' },
          btn('＋ Room', () => change('added a room', () => { L.rooms.push({ name: 'New room', x0: view.cx - 1.5, z0: view.cz - 1.2, x1: view.cx + 1.5, z1: view.cz + 1.2 }); sel = { t: 'room', i: L.rooms.length - 1 }; })),
          btn('＋ Doorway', () => change('added a doorway', () => { const d = { x: snap(view.cx), z: snap(view.cz), w: 0.8 }; snapDoor(d); L.doors.push(d); sel = { t: 'door', i: L.doors.length - 1 }; })),
          btn('＋ Inside bump', () => change('added an inside bump', () => { L.insideBumps.push({ x0: 0, x1: 0.8, depth: 0.3, name: 'Wall bump' }); sel = { t: 'bump', i: L.insideBumps.length - 1 }; })),
          btn('＋ Wing window', () => change('added a window', () => { L.wingWindows.push(snap((L.houseX0 + FIXED.interiorX0) / 2)); sel = { t: 'win', i: L.wingWindows.length - 1 }; }))),
        el('h4', {}, 'Blockout'),
        el('div', { class: 'rs-row' },
          btn('＋ Block', () => addBlock('box')),
          btn('＋ Column', () => addBlock('cyl')),
          btn('＋ Ramp', () => addBlock('ramp')),
          btn('＋ Plank', () => addBlock('plank'))),
        el('div', { class: 'rs-row' }, btn('Fit to screen', () => { fit(); draw(); })));
      return;
    }
    const f = (label, get, set, step) => { const n = field(label, get, set, step); n.querySelector('input')._get = get; return n; };
    if (s.t === 'versions') {
      side.append(el('h4', {}, 'Versions (this device)'), el('div', { class: 'help' }, 'Tap one to go back to it. Your current layout stays in the list too.'));
      const hs = history().slice().reverse(); if (!hs.length) side.append(el('div', { class: 'help' }, 'No saved versions yet.'));
      hs.forEach(v => side.append(btn(stamp(v.t) + ' — ' + v.why, () => change('restored ' + stamp(v.t), () => { L = sanitize(v.L); sel = null; }), { class: 'ver' })));
      side.append(el('div', { class: 'rs-row' }, btn('Done', () => { sel = null; renderSide(); })));
      return;
    }
    if (s.t === 'seg') {
      const sg = L.front[s.i];
      side.append(el('h4', {}, 'Front wall part ' + (s.i + 1) + ' of ' + L.front.length),
        f('Name', () => sg.name, v => sg.name = v), f('Starts at x (m)', () => sg.x0, v => { sg.x0 = v; if (s.i === 0) L.houseX0 = v; }), f('Stands out (m)', () => sg.out, v => sg.out = v),
        el('div', { class: 'help' }, 'Ends at x = ' + segEnd(L, s.i).toFixed(2) + ' m. A part over the door or a real window can stand out up to ' + (FIXED.eaveOv - 0.02).toFixed(2) + ' m (under the roof overhang).'),
        el('div', { class: 'rs-row' },
          btn('Split in two', () => change('split a wall part', () => { const x1 = segEnd(L, s.i), m = snap((sg.x0 + x1) / 2); L.front.splice(s.i + 1, 0, { x0: m, out: sg.out, name: sg.name + ' (2)' }); })),
          s.i + 1 < L.front.length ? btn('Join with next', () => change('joined wall parts', () => { L.front.splice(s.i + 1, 1); })) : null,
          s.i > 0 ? btn('Remove (join with previous)', () => change('removed a wall part', () => { L.front.splice(s.i, 1); sel = null; }), { 'data-del': 1 }) : null));
    }
    if (s.t === 'bump') { const b = L.insideBumps[s.i]; side.append(el('h4', {}, 'Inside wall bump'), f('Name', () => b.name, v => b.name = v), f('From x (m)', () => b.x0, v => b.x0 = v), f('To x (m)', () => b.x1, v => b.x1 = v), f('Into the room (m)', () => b.depth, v => b.depth = v),
      el('div', { class: 'help' }, 'Built against the inside of the front wall. A clock or photo on that stretch of wall moves out onto the bump.'),
      el('div', { class: 'rs-row' }, btn('Delete', () => change('deleted a bump', () => { L.insideBumps.splice(s.i, 1); sel = null; }), { 'data-del': 1 }))); }
    if (s.t === 'room') { const r = L.rooms[s.i]; side.append(el('h4', {}, 'Room'), f('Name', () => r.name, v => r.name = v), f('Left x (m)', () => r.x0, v => r.x0 = v), f('Right x (m)', () => r.x1, v => r.x1 = v), f('Back z (m)', () => r.z0, v => r.z0 = v), f('Front z (m)', () => r.z1, v => r.z1 = v),
      el('div', { class: 'help' }, 'Size: ' + (r.x1 - r.x0).toFixed(2) + ' × ' + (r.z1 - r.z0).toFixed(2) + ' m. Built in 3D behind the living room (walls, floor, ceiling light). Furniture comes from the name: bed(room), kitchen, bath(room), closet, hall(way).'),
      el('div', { class: 'rs-row' }, btn('Delete', () => change('deleted a room', () => { L.rooms.splice(s.i, 1); sel = null; }), { 'data-del': 1 }))); }
    if (s.t === 'carport' || s.t === 'col') { const c = L.carport; side.append(el('h4', {}, 'Carport'), f('Left x (m)', () => c.x0, v => c.x0 = v), f('Right x (m)', () => c.x1, v => c.x1 = v), f('Depth from the house (m)', () => c.depth, v => c.depth = v),
      ...c.cols.map((x, i) => f('Column ' + (i + 1) + ' x (m)', () => c.cols[i], v => c.cols[i] = v)),
      el('div', { class: 'rs-row' }, btn('＋ Column', () => change('added a column', () => c.cols.push(snap((c.x0 + c.x1) / 2)))), c.cols.length > 2 ? btn('－ Column', () => change('removed a column', () => { c.cols.splice(s.t === 'col' ? s.i : c.cols.length - 1, 1); sel = { t: 'carport' }; }), { 'data-del': 1 }) : null)); }
    if (s.t === 'door') { const d = L.doors[s.i]; side.append(el('h4', {}, 'Doorway'), f('Middle x (m)', () => d.x, v => d.x = v), f('Middle z (m)', () => d.z, v => d.z = v), f('Width (m)', () => d.w, v => d.w = v),
      el('div', { class: 'help' }, 'Opens the walls it sits on (it snaps onto the nearest room wall when you drag it). The living room\'s Door 1, 2 and 3 are always there.'),
      el('div', { class: 'rs-row' }, btn('Delete', () => change('deleted a doorway', () => { L.doors.splice(s.i, 1); sel = null; }), { 'data-del': 1 }))); }
    if (s.t === 'copy') { const ta = el('textarea', { readonly: true, style: 'width:100%;height:220px;background:#0e0a07;color:#f3e6cf;border:1px solid rgba(216,182,122,.5);border-radius:6px;font:11px monospace' }); ta.value = s.txt; side.append(el('h4', {}, 'Copy this to Claude'), ta, el('div', { class: 'help' }, 'Tap the box, select all, copy, and paste it into your chat.')); setTimeout(() => { ta.focus(); ta.select(); }, 50); }
    if (s.t === 'stoop') { const st = L.stoop; side.append(el('h4', {}, 'Step at the front door'), f('Left x (m)', () => st.x0, v => st.x0 = v), f('Right x (m)', () => st.x1, v => st.x1 = v), f('Out from the wall (m)', () => st.d, v => st.d = v), el('div', { class: 'help' }, 'Two steps: the top one this size, the lower one a little wider around it.')); }
    if (s.t === 'sitting') { const sa = L.sitting; side.append(el('h4', {}, 'Sitting area'), f('Middle chair x (m)', () => sa.x, v => sa.x = v), f('Chairs z (m)', () => sa.z, v => sa.z = v), el('div', { class: 'help' }, 'Three chairs, the table and the ice chest move together.')); }
    if (s.t === 'win') { side.append(el('h4', {}, 'Bedroom wing window'), f('Middle at x (m)', () => L.wingWindows[s.i], v => L.wingWindows[s.i] = v), el('div', { class: 'help' }, 'Each wing window gets a window unit.'),
      el('div', { class: 'rs-row' }, btn('Delete', () => change('deleted a window', () => { L.wingWindows.splice(s.i, 1); sel = null; }), { 'data-del': 1 }))); }
    if (s.t === 'house') side.append(el('h4', {}, 'Left end of the house'), f('x (m)', () => L.houseX0, v => { L.houseX0 = v; L.front[0].x0 = v; }), el('div', { class: 'help' }, 'Makes the bedroom wing longer or shorter.'));
    if (s.t === 'block') {
      const b = L.blocks[s.i];
      const sw = el('div', { class: 'swatches' });
      SWATCH.forEach(hex => { const bt = el('button', { style: 'background:' + hex, title: hex }); if (b.color.toLowerCase() === hex) bt.className = 'on'; tap(bt, () => change('recolored a block', () => { b.color = hex; })); sw.append(bt); });
      side.append(el('h4', {}, b.kind === 'cyl' ? 'Column' : b.kind === 'ramp' ? 'Ramp' : b.kind === 'plank' ? 'Plank' : 'Block'),
        f('Name', () => b.name, v => b.name = v), f('x (m)', () => b.x, v => b.x = v), f('z (m)', () => b.z, v => b.z = v), f('Height off the ground (m)', () => b.y, v => b.y = v),
        f(b.kind === 'cyl' ? 'Diameter (m)' : 'Width (m)', () => b.w, v => { b.w = v; if (b.kind === 'cyl') b.d = v; }),
        ...(b.kind === 'cyl' ? [] : [f('Depth (m)', () => b.d, v => b.d = v)]),
        f('Tall (m)', () => b.h, v => b.h = v), f('Rotation (degrees)', () => b.rot, v => b.rot = v, 5),
        el('div', { class: 'rs-row' }, btn('↺ −15°', () => change('rotated a block', () => { b.rot = rsnap(b.rot - 15); })), btn('+15° ↻', () => change('rotated a block', () => { b.rot = rsnap(b.rot + 15); }))),
        el('div', {}, 'Color'), sw,
        el('div', { class: 'help' }, 'Drag the shape to move it. Drag an edge to resize. Drag the gold handle to turn it. Snaps to the block grid. Build it to place the shape in the 3D yard.'),
        el('div', { class: 'rs-row' }, btn('Delete', () => change('deleted a block', () => { L.blocks.splice(s.i, 1); sel = null; }), { 'data-del': 1 })));
    }
    side.append(el('div', { class: 'rs-row' }, btn('Done', () => { sel = null; renderSide(); draw(); })));
  }

  // ---------------------------------------------------------------- open / close
  ctx.hooks.busy.push(() => open);
  function show() { if (open) return; open = true; root.hidden = false; ctx.releaseCursor(); resize(); fit(); draw(); renderSide(); setStatus(); }
  function close() {
    if (!open) return; if (dirty && !confirm('Close without saving these changes? (Turn Autosave on to keep everything automatically.)')) return;
    open = false; root.hidden = true; sel = null;
    if (aoc.checked && JSON.stringify(sanitize(store())) !== built) { build(); return; }
    ctx.recapture();
  }
  const store = () => { try { return JSON.parse(localStorage.getItem('rosestreet:layout')) || ext.LAY; } catch (e) { return ext.LAY; } };
  // start from the saved layout (it can be newer than the one built, e.g. after closing without building)
  L = sanitize(store());
  api.layout = { open: show, close, get: () => clone(L), build };
  ext.openLayout = show;
  // coming back from "Build it": return to the same spot and reopen the editor
  try { const r = JSON.parse(sessionStorage.getItem('rs:layoutReturn') || 'null'); sessionStorage.removeItem('rs:layoutReturn');
    if (r) { setTimeout(() => { api.teleport(r.x, r.z, r.yawDeg); if (r.reopen) show(); toast('Your layout is built'); }, 300); } } catch (e) {}
  if (ctx.Q.get('layout') === 'edit') setTimeout(show, 400);
  return { open: show, close };
}
