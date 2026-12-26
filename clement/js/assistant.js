// Live builder: say or type what to change while you walk, and it happens in front of you.
// Engines: Claude (your own API key, kept only in this browser), Ollama on your own PC, or a built-in command parser that needs no AI.
import { THREE } from './kit.js';
import { CATALOG } from './furniture.js';

const SKEY = 'clement-ai-settings-v1', PKEY = 'clement-paint-v1';
const FT = .3048;

// one schema for every engine: a reply plus a list of actions
const ACTION = {
  type: 'object', properties: {
    op: { type: 'string', enum: ['add', 'move', 'rotate', 'color', 'scale', 'remove', 'paint', 'reshape', 'undo', 'reset_paint', 'remove_part', 'restore_parts'] },
    scope: { type: 'string', enum: ['wall', 'room', 'everywhere'], description: 'paint: just the wall/floor/surface I look at (default), every wall of this room, or every surface with that finish in the house' },
    id: { type: 'string', description: 'target item id from the scene list, "look" (what I am looking at), "last" (the thing you added last) or "it" (the thing just added/changed if recent, otherwise what I look at)' },
    type: { type: 'string', description: 'add: a catalog key, or "custom" to build it from parts' },
    label: { type: 'string', description: 'add custom: short name, e.g. "fish tank"' },
    parts: { type: 'array', description: 'add/reshape custom: simple shapes in metres relative to the base centre on the floor; front faces +z; y is the bottom of the part', items: { type: 'object', properties: {
      shape: { type: 'string', enum: ['box', 'cyl', 'sphere', 'cone'] }, w: { type: 'number' }, h: { type: 'number' }, d: { type: 'number' }, x: { type: 'number' }, y: { type: 'number' }, z: { type: 'number' },
      color: { type: 'string' }, rx: { type: 'number' }, ry: { type: 'number' }, rz: { type: 'number' }, glow: { type: 'boolean' }, opacity: { type: 'number' } }, required: ['shape', 'w', 'h'] } },
    forward: { type: 'number', description: 'metres ahead of me (add) or to move toward where I face (move); negative = toward me / behind' },
    right: { type: 'number', description: 'metres to my right (negative = left)' },
    up: { type: 'number', description: 'metres up off the floor (add) or to raise (move)' },
    x: { type: 'number' }, z: { type: 'number' },
    at_look: { type: 'boolean', description: 'add/move: put it where I am looking (backs it against a wall if I look at one)' },
    near: { type: 'string', description: 'add/move: id of an item to put it next to' },
    face: { type: 'string', description: '"me" (default), "away", "wall", or degrees' },
    deg: { type: 'number', description: 'rotate: degrees, positive = counter-clockwise seen from above' },
    color: { type: 'string', description: 'CSS colour name or #hex' },
    factor: { type: 'number', description: 'scale: multiply size by this' },
    count: { type: 'integer', description: 'add: how many, placed side by side' },
    spacing: { type: 'number' },
  }, required: ['op'] };
const SCHEMA = { type: 'object', properties: { reply: { type: 'string', description: 'one or two short spoken sentences' }, actions: { type: 'array', items: ACTION } }, required: ['reply', 'actions'] };

export function createAssistant(env) {
  const { scene, camera, editor, groundAt, toast, isMobile, snap, M } = env;
  const S = Object.assign({ engine: 'auto', key: '', model: 'claude-sonnet-5-6', ollama: 'http://localhost:11434', omodel: 'qwen3.5:4b', vision: true, speak: true, handsfree: false }, load(SKEY) || {});
  const save = () => { try { localStorage.setItem(SKEY, JSON.stringify(S)); } catch (e) {} };
  const history = []; let lastIds = [], lastAt = 0, busy = false, attach = null;

  // ------------------------------------------------------------ paint overrides on the house's own surfaces
  const mats = new Map(); scene.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) if (m && m.name && m.color && !mats.has(m.name)) mats.set(m.name, { m, orig: '#' + m.color.getHexString() }); });
  const paint = load(PKEY) || {}; for (const [n, c] of Object.entries(paint)) { const e = mats.get(n); if (e) e.m.color.set(c); }

  // per-surface edits: paint one wall / one room, or take away a built-in piece. The house is merged into a few big meshes, so the chosen triangles
  // are lifted out into their own mesh (paint) or collapsed (remove); every edit is a record that's replayed on load
  { let n = 0; scene.traverse(o => { if (o.isMesh && !o.userData.itemId) for (const m of [].concat(o.material)) if (m && !m.name) m.name = 'finish' + (++n); }); }   // unnamed finishes get stable names
  const SURF = 'clement-surface-v1', surf = load(SURF) || [], backups = new Map(), opLog = [];
  const baseName = o => o.userData.base || [].concat(o.material)[0]?.name;
  const lvlOfY = y => (y > 3.5 ? 1 : 0);
  function triInfo(pos, mw, t, out) { const a = new THREE.Vector3().fromBufferAttribute(pos, t * 3).applyMatrix4(mw), b = new THREE.Vector3().fromBufferAttribute(pos, t * 3 + 1).applyMatrix4(mw), c = new THREE.Vector3().fromBufferAttribute(pos, t * 3 + 2).applyMatrix4(mw);
    const n = b.clone().sub(a).cross(c.clone().sub(a)); const area = n.length(); if (area < 1e-9) return null; n.divideScalar(area); out.n = n; out.c = a.add(b).add(c).divideScalar(3); return out; }
  function meshesFor(name) { const r = []; scene.traverse(o => { if (o.isMesh && !o.userData.itemId && o.geometry?.attributes?.position && !o.geometry.index && baseName(o) === name) r.push(o); }); return r; }
  function backup(o) { if (!backups.has(o)) backups.set(o, o.geometry.attributes.position.array.slice()); }
  function collapse(o, tris) { backup(o); const pa = o.geometry.attributes.position, a = pa.array; for (const t of tris) for (let v = 1; v < 3; v++) for (let k = 0; k < 3; k++) a[(t * 3 + v) * 3 + k] = a[t * 3 * 3 + k];
    pa.needsUpdate = true; o.geometry.computeBoundingSphere(); o.geometry.computeBoundingBox(); }
  function lift(o, tris, color) { const g = o.geometry, ng = new THREE.BufferGeometry();
    for (const [k, at] of Object.entries(g.attributes)) { const sz = at.itemSize, arr = new at.array.constructor(tris.length * 3 * sz); tris.forEach((t, i) => arr.set(at.array.subarray(t * 3 * sz, t * 3 * sz + 3 * sz), i * 3 * sz)); ng.setAttribute(k, new THREE.BufferAttribute(arr, sz)); }
    const m = [].concat(o.material)[0].clone(); m.color = new THREE.Color(color); const nm = new THREE.Mesh(ng, m); nm.userData.base = baseName(o); nm.userData.painted = true; nm.castShadow = o.castShadow; nm.receiveShadow = o.receiveShadow;
    nm.matrixAutoUpdate = false; nm.matrix.copy(o.matrixWorld); scene.add(nm); collapse(o, tris); return nm; }
  function select(o, r) { const pos = o.geometry.attributes.position, N = pos.count / 3, mw = o.matrixWorld, out = {}, tris = [], rn = new THREE.Vector3(...(r.n || [0, 1, 0]));
    if (r.kind === 'hide') { // the connected piece around the centroid that was looked at
      const key = v => `${Math.round(v.x * 500)},${Math.round(v.y * 500)},${Math.round(v.z * 500)}`, V = new THREE.Vector3(), byKey = new Map(); let seed = -1, best = .05;
      for (let t = 0; t < N; t++) { if (!triInfo(pos, mw, t, out)) continue; const dd = out.c.distanceTo(new THREE.Vector3(...r.c)); if (dd < best) { best = dd; seed = t; } for (let v = 0; v < 3; v++) { const k = key(V.fromBufferAttribute(pos, t * 3 + v).applyMatrix4(mw)); (byKey.get(k) || byKey.set(k, []).get(k)).push(t); } }
      if (seed < 0) return []; const seen = new Set([seed]), q = [seed]; while (q.length && seen.size < 4000) { const t = q.pop(); for (let v = 0; v < 3; v++) for (const u of byKey.get(key(V.fromBufferAttribute(pos, t * 3 + v).applyMatrix4(mw))) || []) if (!seen.has(u)) { seen.add(u); q.push(u); } }
      return [...seen]; }
    for (let t = 0; t < N; t++) { if (!triInfo(pos, mw, t, out)) continue; const inside = out.c.clone().addScaledVector(out.n, .2), lv = lvlOfY(out.c.y);
      if (r.scope === 'room') { if (Math.abs(out.n.y) < .3 && lv === r.level && roomName(inside.x, inside.z, lv) === r.room) tris.push(t); }
      else if (out.n.dot(rn) > .98 && Math.abs(out.n.dot(out.c) - r.d) < .03 && lv === r.level && roomName(inside.x, inside.z, lv) === r.room) tris.push(t); }
    return tris; }
  // pieces of the house: each merged mesh knows where its source boxes/cylinders start, so a "piece" is the box you look at plus the small boxes touching it
  const boxCache = new Map();
  function boxes(o) { if (boxCache.has(o)) return boxCache.get(o); const r = o.userData.ranges, arr = backups.get(o) || o.geometry.attributes.position.array, V = new THREE.Vector3(), out = [];
    for (let g = 0; g + 1 < r.length; g++) { const b = new THREE.Box3(); for (let v = r[g] * 3; v < r[g + 1] * 3; v++) b.expandByPoint(V.fromArray(arr, v * 3).applyMatrix4(o.matrixWorld)); out.push(b); } boxCache.set(o, out); return out; }
  const big = b => { const s = b.getSize(new THREE.Vector3()); return s.x > 2.6 || s.z > 2.6 || (s.x > 1.6 && s.z > 1.6) || s.y > 3.2; };
  const gkey = (o, b) => [baseName(o), ...b.getCenter(new THREE.Vector3()).toArray().map(r3)];
  function pieceAt(o, fi) { const r = o.userData.ranges; let g = 0; while (g + 1 < r.length && r[g + 1] <= fi) g++; const seed = boxes(o)[g]; if (!seed || seed.isEmpty() || big(seed)) return null;
    const U = seed.clone(), picked = new Map([[o, new Set([g])]]), house = []; scene.traverse(m => { if (m.isMesh && m.userData.ranges && !m.userData.itemId && m.visible) house.push(m); });
    for (let pass = 0; pass < 4; pass++) { let grew = false;
      for (const m of house) { const bs = boxes(m); for (let i = 0; i < bs.length; i++) { const b = bs[i]; if (b.isEmpty() || picked.get(m)?.has(i) || big(b) || !b.intersectsBox(U.clone().expandByScalar(.012))) continue;
          const T = U.clone().union(b), ts = T.getSize(new THREE.Vector3()); if (ts.x > 1.3 || ts.z > 1.3 || ts.y > 2.6) continue; U.copy(T); (picked.get(m) || picked.set(m, new Set()).get(m)).add(i); grew = true; } }
      if (!grew) break; }
    const cut = [], keys = []; for (const [m, set] of picked) { const tris = []; for (const i of set) { for (let t = m.userData.ranges[i]; t < m.userData.ranges[i + 1]; t++) tris.push(t); keys.push(gkey(m, boxes(m)[i])); } cut.push([m, tris]); }
    return { cut, keys }; }
  function applyHide2(r) { const house = []; scene.traverse(m => { if (m.isMesh && m.userData.ranges && !m.userData.itemId) house.push(m); });
    for (const [name, x, y, z] of r.parts) for (const m of house) { if (baseName(m) !== name) continue; const bs = boxes(m), i = bs.findIndex(b => !b.isEmpty() && b.getCenter(new THREE.Vector3()).distanceTo(new THREE.Vector3(x, y, z)) < .01); if (i < 0) continue;
      const tris = []; for (let t = m.userData.ranges[i]; t < m.userData.ranges[i + 1]; t++) tris.push(t); collapse(m, tris); break; } }
  function applyRec(r) { if (r.kind === 'hide2') { applyHide2(r); return 1; } let hit = 0; for (const o of meshesFor(r.mat)) { const tris = select(o, r); if (!tris.length) continue; hit += tris.length; if (r.kind === 'hide') collapse(o, tris); else lift(o, tris, r.color); if (r.kind === 'hide') break; } return hit; }
  function replayAll() { scene.traverse(o => { if (o.userData.painted) o.userData.dead = true; }); for (const o of [...scene.children]) if (o.userData.dead) { scene.remove(o); o.geometry.dispose(); backups.delete(o); }
    for (const [o, arr] of backups) { o.geometry.attributes.position.array.set(arr); o.geometry.attributes.position.needsUpdate = true; o.geometry.computeBoundingSphere(); } for (const r of surf) applyRec(r); env.changed && env.changed(); }
  queueMicrotask(() => { for (const r of surf) applyRec(r); env.changed && env.changed(); });
  // overlap: footprints of solid things on the same floor, and the house walls
  function foot(it, sz) { const s = sz || editor.ai.size(it) || { w: .5, d: .5 }, sc = it.scale || 1, r = it.rot || 0, c = Math.abs(Math.cos(r)), si = Math.abs(Math.sin(r)); return { hx: sc * (s.w / 2 * c + s.d / 2 * si), hz: sc * (s.w / 2 * si + s.d / 2 * c), solid: s.solid !== false }; }
  function blocked(x, z, f, lvl, skip) { if (!f.solid) return false;
    for (const o of editor.items()) { if (o.x === undefined || skip.has(o.id) || ((o.y || 0) > 2.5 ? 1 : 0) !== lvl) continue; const g = foot(o); if (!g.solid || (o.y || 0) - groundAt(o.x, o.z) > .3) continue;
      if (Math.abs(o.x - x) < f.hx + g.hx - .03 && Math.abs(o.z - z) < f.hz + g.hz - .03) return true; }
    for (const [dx, dz, h] of [[1, 0, f.hx], [-1, 0, f.hx], [0, 1, f.hz], [0, -1, f.hz]]) if (clampPath(x, z, x + dx * h, z + dz * h, 0).wall) return true; return false; }
  function freeSpot(x, z, f, lvl, skip, along) { if (!blocked(x, z, f, lvl, skip)) return { x, z, moved: false }; const want = roomName(x, z, lvl);
    const cands = []; for (let r = .2; r <= 3.01; r += .2) { if (along) for (const sd of [1, -1]) cands.push([x + along[0] * r * sd, z + along[1] * r * sd]); for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; cands.push([x + Math.cos(a) * r, z + Math.sin(a) * r]); } }
    for (const [cx, cz] of cands) if (roomName(cx, cz, lvl) === want && !blocked(cx, cz, f, lvl, skip)) return { x: cx, z: cz, moved: true }; return { x, z, moved: false, tight: true }; }

  // ------------------------------------------------------------ UI
  const css = document.createElement('style'); css.textContent = `
  #ai{position:fixed;left:50%;bottom:calc(14px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:30;width:min(640px,92vw);font:14px system-ui,sans-serif;color:#e9f3ec;display:none}
  html.playing #ai{display:block} html.buildmode #ai{bottom:auto;top:calc(64px + env(safe-area-inset-top))}
  html.mobile.playing #ai{display:flex;flex-direction:column-reverse;gap:6px;bottom:auto;top:calc(10px + env(safe-area-inset-top));width:min(460px,calc(100vw - 330px))}
  html.mobile #ai .log{margin:0;max-height:42vh} @media (orientation:portrait){html.mobile.playing #ai{top:calc(64px + env(safe-area-inset-top));width:92vw}}
  #ai .bar{display:flex;gap:6px;align-items:center;background:rgba(8,18,14,.82);border:1px solid rgba(156,198,168,.45);border-radius:24px;padding:5px 6px;backdrop-filter:blur(6px)}
  #ai input[type=text]{flex:1;min-width:0;background:transparent;border:0;outline:0;color:#fff;font:15px system-ui,sans-serif;padding:6px 4px}
  #ai button{background:rgba(156,198,168,.16);border:1px solid rgba(156,198,168,.4);color:#e9f3ec;border-radius:18px;height:34px;min-width:34px;padding:0 9px;font:14px system-ui;cursor:pointer}
  #ai button.on{background:#c0392b;border-color:#ff8a7a} #ai button.att{background:#2f6d4c}
  #ai .log{max-height:34vh;overflow:auto;margin-bottom:6px;display:flex;flex-direction:column;gap:4px;transition:opacity .6s}
  #ai .log.fade{opacity:0;pointer-events:none}
  #ai .m{padding:6px 10px;border-radius:12px;max-width:88%;line-height:1.35;background:rgba(8,18,14,.8);border:1px solid rgba(156,198,168,.3)}
  #ai .m.u{align-self:flex-end;background:rgba(40,80,60,.85)} #ai .m.e{border-color:#d9776a}
  #ai .m small{display:block;opacity:.7;font-size:12px;margin-top:2px}
  #ai .set{display:none;background:rgba(8,18,14,.94);border:1px solid rgba(156,198,168,.45);border-radius:14px;padding:10px 12px;margin-bottom:6px;font-size:13px}
  #ai .set.open{display:block} #ai .set label{display:flex;gap:8px;align-items:center;margin:5px 0} #ai .set input,#ai .set select{flex:1;background:#0d1f18;color:#fff;border:1px solid #3d6650;border-radius:6px;padding:4px 6px}
  #ai .set input[type=checkbox]{flex:0} #ai .set p{margin:6px 0;opacity:.75;font-size:12px}
  #ai .live{font-size:13px;opacity:.85;padding:2px 10px;min-height:0}`;
  document.head.appendChild(css);
  const root = document.createElement('div'); root.id = 'ai';
  root.innerHTML = `<div class="log fade"></div>
    <div class="set"><b>Live builder settings</b>
      <label>AI <select data-k="engine"><option value="auto">Auto (Claude if a key is set, then Ollama, then built-in)</option><option value="claude">Claude</option><option value="ollama">Ollama on my PC</option><option value="basic">Built-in only (no AI)</option></select></label>
      <label>Claude key <input data-k="key" type="password" placeholder="sk-ant-..." autocomplete="off"></label>
      <label>Claude model <select data-k="model"><option value="claude-sonnet-5-6">Sonnet 5.6 (best balance)</option><option value="claude-haiku-5-5">Haiku 5.5 (fastest)</option><option value="claude-opus-5-6">Opus 5.6 (most detail)</option></select></label>
      <label>Ollama <input data-k="ollama" type="text"></label><label>Ollama model <input data-k="omodel" type="text"></label>
      <label><input data-k="vision" type="checkbox"> Send the AI a picture of what I'm looking at</label>
      <label><input data-k="speak" type="checkbox"> Speak the answers out loud</label>
      <label><input data-k="handsfree" type="checkbox"> Hands-free: keep listening after each command</label>
      <p>Your key stays in this browser and is only sent to Anthropic. Ollama needs <code>OLLAMA_ORIGINS=*</code> (or this site's address) set on the PC, and works from the PC's own browser.</p></div>
    <div class="live"></div>
    <div class="bar"><button class="mic" title="Talk (hold V on a keyboard)">🎤</button><input type="text" placeholder="${isMobile ? 'Tell me what to build…' : 'Press Enter, then tell me what to build…'}" enterkeyhint="send"><button class="pic" title="Attach a photo for the AI to copy">📎</button><button class="gear" title="Settings">⚙</button></div>`;
  document.body.appendChild(root);
  const $ = q => root.querySelector(q), log = $('.log'), input = $('input[type=text]'), mic = $('.mic'), live = $('.live'), setEl = $('.set');
  for (const el of root.querySelectorAll('[data-k]')) { const k = el.dataset.k; if (el.type === 'checkbox') el.checked = !!S[k]; else el.value = S[k];
    el.addEventListener('change', () => { S[k] = el.type === 'checkbox' ? el.checked : el.value.trim(); save(); }); }
  for (const ev of ['pointerdown', 'touchstart', 'mousedown', 'click', 'wheel']) root.addEventListener(ev, e => e.stopPropagation(), { passive: true });
  $('.gear').addEventListener('click', () => setEl.classList.toggle('open'));
  $('.pic').addEventListener('click', () => { if (attach) { attach = null; $('.pic').classList.remove('att'); return; } const f = document.createElement('input'); f.type = 'file'; f.accept = 'image/*';
    f.onchange = async () => { if (!f.files[0]) return; attach = await shrink(f.files[0]); $('.pic').classList.add('att'); say('Photo attached. Now tell me what to do with it.', 'a'); }; f.click(); });
  input.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { const t = input.value.trim(); input.value = ''; if (t) run(t); input.blur(); env.refocus && env.refocus(); } if (e.key === 'Escape') { input.blur(); env.refocus && env.refocus(); } });
  input.addEventListener('keyup', e => e.stopPropagation());
  let fadeT = 0; const showLog = () => { log.classList.remove('fade'); clearTimeout(fadeT); fadeT = setTimeout(() => { if (!busy && document.activeElement !== input) log.classList.add('fade'); }, 12000); };
  function say(text, who = 'a', note = '') { const d = document.createElement('div'); d.className = 'm ' + who; d.textContent = text; if (note) { const s = document.createElement('small'); s.textContent = note; d.appendChild(s); } log.appendChild(d); while (log.children.length > 8) log.firstChild.remove(); log.scrollTop = 1e6; showLog(); return d; }

  // ------------------------------------------------------------ voice
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition; let rec = null, listening = false, wantListen = false;
  function listen(on) { if (!SR) { say('Voice needs Chrome, Edge or Safari. You can type instead.', 'e'); return; } wantListen = on; if (on && !listening) { rec = new SR(); rec.lang = 'en-US'; rec.interimResults = true; rec.continuous = false;
      rec.onresult = e => { let fin = '', tmp = ''; for (const r of e.results) (r.isFinal ? (fin += r[0].transcript) : (tmp += r[0].transcript)); live.textContent = (fin || tmp) ? '🎙 ' + (fin || tmp) : ''; if (fin.trim()) { live.textContent = ''; run(fin.trim(), true); } };
      rec.onerror = e => { if (e.error !== 'no-speech' && e.error !== 'aborted') say('Mic: ' + e.error + (e.error === 'not-allowed' ? ' (allow the microphone for this site)' : ''), 'e'); if (e.error === 'not-allowed') wantListen = false; };
      rec.onend = () => { listening = false; mic.classList.toggle('on', false); live.textContent = ''; if (wantListen && S.handsfree) setTimeout(() => wantListen && listen(true), 250); };
      try { rec.start(); listening = true; mic.classList.add('on'); live.textContent = '🎙 listening…'; } catch (e) {} }
    else if (!on && rec) { try { rec.stop(); } catch (e) {} } }
  mic.addEventListener('click', () => { listening || wantListen ? listen(false) : listen(true); });
  let voice = null; const pickVoice = () => { const vs = speechSynthesis.getVoices(); voice = vs.find(v => /en-GB/i.test(v.lang) && /male|daniel|george|arthur|ryan|oliver/i.test(v.name)) || vs.find(v => /en-GB/i.test(v.lang)) || null; };
  if (window.speechSynthesis) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
  function speak(t) { if (!S.speak || !window.speechSynthesis || !t) return; const u = new SpeechSynthesisUtterance(t); if (voice) u.voice = voice; u.rate = 1.05; speechSynthesis.cancel(); speechSynthesis.speak(u); }

  // ------------------------------------------------------------ where am I, what am I looking at
  const ray = new THREE.Raycaster(), P = new THREE.Vector3(), D = new THREE.Vector3();
  function pose() { camera.getWorldPosition(P); camera.getWorldDirection(D); const f = new THREE.Vector2(D.x, D.z); if (f.lengthSq() < 1e-6) f.set(0, -1); f.normalize();
    return { x: P.x, z: P.z, eye: P.y, fx: f.x, fz: f.y, rx: -f.y, rz: f.x, floor: groundAt(P.x, P.z), level: env.level() }; }
  function look() { camera.getWorldPosition(P); camera.getWorldDirection(D); ray.set(P, D); ray.far = 14;
    const item = editor.ai.hit(ray); let hit = null;
    for (const x of ray.intersectObjects(scene.children, true)) { if (!x.object.isMesh || !x.object.visible || x.object.userData.itemId || x.object.material?.transparent && x.object.material.opacity < .3) continue; hit = x; break; }
    if (!hit) return { item, point: null };
    const n = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : new THREE.Vector3(0, 1, 0);
    return { item, obj: hit.object, fi: hit.faceIndex, point: hit.point.clone(), normal: n, wall: Math.abs(n.y) < .5, mat: [].concat(hit.object.material)[hit.face?.materialIndex || 0] || [].concat(hit.object.material)[0], dist: hit.distance }; }
  function roomName(x, z, level) {
    if (level === 1) { if (x < -1 && z > -10.45) return 'upstairs right bedroom'; if (x < -2 && z < -11.65) return 'upstairs left room (teal office)'; if (x > -1 && z > -11.9) return 'master bedroom'; if (x > -1) return 'upstairs bathroom'; return 'upstairs hall'; }
    if (x > -6.6 && x < 2.2 && z < -6.2 && z > -19) { if (z > -11.6) return x < -2.35 ? 'dining room' : 'living room'; if (z > -15.9) return 'den (back room)'; return 'kitchen'; }
    if (z > -6.2 && z < -3 && x > -6.6 && x < 5.6) return 'front porch'; return z > -6.2 ? 'front yard' : 'yard'; }

  function context() { const p = pose(), L = look(), r2 = (v) => Math.round(v * 100) / 100;
    const rel = (x, z) => ({ forward: r2((x - p.x) * p.fx + (z - p.z) * p.fz), right: r2((x - p.x) * p.rx + (z - p.z) * p.rz) });
    const near = editor.items().filter(i => i.x !== undefined && editor.ai.sameLevel(i) && Math.hypot(i.x - p.x, i.z - p.z) < 9).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)).slice(0, 30)
      .map(i => ({ id: i.id, name: editor.ai.label(i), ...rel(i.x, i.z), color: i.color, scale: i.scale }));
    return { me: { room: roomName(p.x, p.z, p.level), floor: p.level === 1 ? 'upstairs' : 'ground floor' },
      looking_at: L.item ? { id: L.item.id, name: editor.ai.label(L.item) } : L.point ? { surface: L.wall ? 'wall' : (L.normal.y > .5 ? 'floor/top' : 'ceiling'), distance_m: r2(L.dist), paint_group: L.mat?.name || null } : 'sky',
      last_added: lastIds, nearby_items: near }; }

  // ------------------------------------------------------------ prompt
  const catalogText = Object.entries(CATALOG).map(([k, c]) => `${k}: ${c.label} (${c.w}×${c.d} m)`).join('\n');
  const SYSTEM = `You are the live builder inside a 3D walk-through of a family house (1013 Clements St, Lake Charles). The person walks around and tells you, by voice or text, what to add or change. Turn each request into actions right away, then answer in one or two short friendly sentences.
Rules:
- Positions are relative to the person: forward = metres ahead of where they face, right = metres to their right. "here"/"in front of me" ≈ forward 1.5. "there"/"over there"/"that spot" = at_look true.
- Use a catalog type when one fits. If nothing fits, use type "custom" and build it from 3–40 simple parts with realistic sizes and colours (metres; y is the bottom of each part above the floor; front faces +z). Make custom things look like the real object, with detail.
- "it"/"that"/"this" means looking_at if it is an item, otherwise the last thing you added ("last").
- To recolour the house itself (walls, floor, ceiling, trim, siding, roof, cabinets) use op "paint" with the colour and a scope: "wall" = only the surface I look at (default), "room" = all walls of this room, "everywhere" = that finish across the whole house.
- To take away a built-in part of the house I am looking at (a cabinet, a shelf, a railing, a piece of wall) use op "remove_part". "restore_parts" puts all of them back.
- Items in nearby_items or last_added can be moved, recoloured, resized or removed.
- New things are automatically nudged so they don't overlap furniture or go into walls.
- Several things at once = several actions. Use count for a row of the same thing.
- If the request is unclear, do your best guess and say what you did.
Catalog:
${catalogText}`;

  // ------------------------------------------------------------ engines
  async function viaClaude(text, ctx, img) {
    const content = [];
    if (img) content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: img.split(',')[1] } });
    if (attach) content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: attach.split(',')[1] } });
    content.push({ type: 'text', text: `${img ? 'First image: my current view. ' : ''}${attach ? 'Last image: a photo I attached.\n' : ''}Scene: ${JSON.stringify(ctx)}\n\nRequest: ${text}` });
    const msgs = []; for (const h of history.slice(-6)) { msgs.push({ role: 'user', content: h.user }, { role: 'assistant', content: h.reply }); } msgs.push({ role: 'user', content });
    const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': S.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({ model: S.model, max_tokens: 4000, system: SYSTEM, tools: [{ name: 'build', description: 'Apply changes to the 3D scene', input_schema: SCHEMA }], tool_choice: { type: 'tool', name: 'build' }, messages: msgs }) });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error('Claude: ' + (j.error?.message || r.status));
    const tu = (j.content || []).find(c => c.type === 'tool_use'); if (!tu) throw new Error('Claude sent no actions'); return tu.input; }
  async function viaOllama(text, ctx) {
    const msgs = [{ role: 'system', content: SYSTEM + '\nAnswer only with JSON: {"reply": "...", "actions": [...]}.' }]; for (const h of history.slice(-4)) msgs.push({ role: 'user', content: h.user }, { role: 'assistant', content: JSON.stringify({ reply: h.reply, actions: [] }) });
    msgs.push({ role: 'user', content: `Scene: ${JSON.stringify(ctx)}\n\nRequest: ${text}` });
    const r = await fetch(S.ollama.replace(/\/$/, '') + '/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model: S.omodel, messages: msgs, stream: false, format: SCHEMA, think: false, options: { temperature: .2 } }) });
    if (!r.ok) throw new Error('Ollama: ' + r.status + ' ' + (await r.text()).slice(0, 120)); const j = await r.json(); return JSON.parse(j.message.content); }
  let ollamaOK = null; async function ollamaUp() { if (ollamaOK !== null) return ollamaOK; try { const c = new AbortController(); setTimeout(() => c.abort(), 1200); const r = await fetch(S.ollama.replace(/\/$/, '') + '/api/tags', { signal: c.signal }); ollamaOK = r.ok; } catch (e) { ollamaOK = false; } return ollamaOK; }

  // ------------------------------------------------------------ built-in parser (no AI): add / remove / move / turn / colour / size / paint / undo
  const WORDN = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, couple: 2, few: 3 };
  const SYN = { couch: 'sofa', sofa: 'sofa', loveseat: 'sofa', tv: 'console_tv', television: 'console_tv', lamp: 'floor_lamp', 'coffee table': 'coffee_table', 'end table': 'side_table', 'side table': 'side_table', table: 'dining_table', chair: 'armchair', 'dining chair': 'dining_chair', 'office chair': 'office_chair', 'desk chair': 'office_chair',
    recliner: 'recliner', bed: 'bed', dresser: 'dresser', plant: 'plant', flower: 'plant', fridge: 'fridge', refrigerator: 'fridge', stove: 'stove', oven: 'stove', 'christmas tree': 'xmas_tree', tree: 'xmas_tree', rug: 'rug', carpet: 'rug', bookshelf: 'bookshelf', bookcase: 'bookshelf', shelf: 'bookshelf',
    computer: 'desk_pc', pc: 'desk_pc', desk: 'desk_cams', bench: 'porch_bench', 'rocking chair': 'rocker', rocker: 'rocker', 'picnic table': 'picnic_table', toilet: 'toilet', tub: 'tub', bathtub: 'tub', 'china cabinet': 'china_cabinet', cabinet: 'china_cabinet', curio: 'curio_bonnet', wardrobe: 'wardrobe', futon: 'futon', counter: 'counter', sink: 'sink_counter', planter: 'planter', heater: 'stove_heater', vanity: 'vanity' };
  function findType(t) { let best = null; for (const k of Object.keys(SYN).sort((a, b) => b.length - a.length)) if (new RegExp('\\b' + k + 's?\\b').test(t)) { best = SYN[k]; break; }
    if (!best) for (const [k, c] of Object.entries(CATALOG)) if (t.includes(c.label.toLowerCase())) best = k; return best; }
  function dist(t, dflt) { const m = t.match(/(\d+(?:\.\d+)?|a|one|two|three|four|five)\s*(feet|foot|ft|meters?|metres?|m\b|inches|inch)/); if (!m) return dflt; const n = isNaN(+m[1]) ? (WORDN[m[1]] || 1) : +m[1]; return /f/.test(m[2]) ? n * FT : /inch/.test(m[2]) ? n * .0254 : n; }
  const COLORS = 'red|orange|yellow|green|blue|purple|violet|pink|white|black|gray|grey|brown|gold|silver|beige|tan|teal|navy|maroon|cream|lavender'.split('|');
  function basic(text) { const t = text.toLowerCase(), A = [], tgt = /\b(this|that)\b/.test(t) && !/\bthat (you|i) just\b/.test(t) ? 'look' : 'it';
    const col = COLORS.find(c => new RegExp('\\b' + c + '\\b').test(t)) || (t.match(/#[0-9a-f]{6}/) || [])[0];
    if (/\bundo\b|take that back|go back/.test(t)) return { reply: 'Undone.', actions: [{ op: 'undo' }] };
    if (/\b(paint|color|colour)\b.*\b(wall|walls|floor|ceiling|siding|house|trim|roof|room|cabinets?)\b/.test(t) && col) return { reply: `Painting it ${col}.`, actions: [{ op: 'paint', color: col, scope: /\b(everywhere|whole house|all the)\b/.test(t) ? 'everywhere' : /\b(room|walls)\b/.test(t) ? 'room' : 'wall' }] };
    if (/\b(put|bring)\b.*\bback\b|\brestore\b/.test(t)) return { reply: 'Putting the house parts back.', actions: [{ op: 'restore_parts' }] };
    if (/\b(remove|delete|get rid of)\b|\b(take|tear|knock|rip)\b.*\b(away|out|down)\b/.test(t)) { if (tgt === 'look' && !look().item) return { reply: 'Taking that out.', actions: [{ op: 'remove_part' }] }; return { reply: 'Gone.', actions: [{ op: 'remove', id: /\b(last|you just)\b/.test(t) ? 'last' : tgt }] }; }
    if (/\b(turn|rotate|spin|flip)\b/.test(t)) { const d = /around|flip/.test(t) ? 180 : (+((t.match(/(\d+)\s*deg/) || [])[1]) || 90) * (/\bright\b|clockwise/.test(t) && !/counter/.test(t) ? -1 : 1); return { reply: 'Turned it.', actions: [{ op: 'rotate', id: tgt, deg: d }] }; }
    if (/\b(bigger|larger|smaller|tinier|shrink|grow)\b/.test(t)) return { reply: 'Resized.', actions: [{ op: 'scale', id: tgt, factor: /bigger|larger|grow/.test(t) ? 1.25 : .8 }] };
    if (/\b(move|push|slide|shift|bring)\b/.test(t)) { const d = dist(t, .5); const a = { op: 'move', id: tgt };
      if (/\bthere\b|over there/.test(t)) a.at_look = true; else if (/\bleft\b/.test(t)) a.right = -d; else if (/\bright\b/.test(t)) a.right = d; else if (/closer|toward me|bring/.test(t)) a.forward = -d; else if (/\bup\b/.test(t)) a.up = d; else if (/\bdown\b/.test(t)) a.up = -d; else a.forward = d;
      return { reply: 'Moved it.', actions: [a] }; }
    if (/\b(make|paint|turn)\b/.test(t) && col && !/\b(add|put|place)\b/.test(t)) return { reply: `Made it ${col}.`, actions: [{ op: 'color', id: tgt, color: col }] };
    const type = findType(t);
    if (/\b(add|put|place|give me|i want|build|set|drop|bring in)\b/.test(t) || type) { if (!type) return { reply: "I don't have that one built in. Add a Claude key or Ollama in ⚙ and I can build anything.", actions: [] };
      const n = +(t.match(/\b(\d+)\b(?!\s*(?:feet|foot|ft|meters?|metres?|m\b|inch|inches|deg|degrees|%))/) || [])[1] || WORDN[(t.match(/\b(two|three|four|five|six|couple|few)\b/) || [])[1]] || 1;
      const a = { op: 'add', type, count: Math.min(n, 12), color: col };
      if (/\bthere\b|over there|that wall|that corner/.test(t)) a.at_look = true; else { a.forward = /\bnext to me\b|beside me/.test(t) ? 0 : dist(t, 1.6); if (/\bleft\b/.test(t)) a.right = -1.2; if (/\bright\b/.test(t)) a.right = 1.2; }
      if (/facing away|face away/.test(t)) a.face = 'away'; A.push(a); return { reply: `Added ${n > 1 ? n + ' ' : ''}${CATALOG[type].label.toLowerCase()}${n > 1 ? 's' : ''}.`, actions: A }; }
    return { reply: "I didn't catch a change in that. Try \"add a couch here\", \"move it left 2 feet\", \"make it blue\", or add an AI in ⚙ for anything else.", actions: [] }; }

  // ------------------------------------------------------------ applying actions
  function resolve(id) { const recent = performance.now() - lastAt < 25000 && lastIds.length;
    if ((!id || id === 'it') && recent) return editor.items().find(i => i.id === lastIds[lastIds.length - 1]) || null;
    if (!id || id === 'look' || id === 'it' || id === 'this' || id === 'that') { const L = look(); if (L.item) return L.item; if (lastIds.length) return editor.items().find(i => i.id === lastIds[lastIds.length - 1]); return null; }
    if (id === 'last') return editor.items().find(i => i.id === lastIds[lastIds.length - 1]) || null; return editor.items().find(i => i.id === id) || null; }
  function place(a, p, sz) { // -> { x, z, rot, wallRot }
    if (a.near) { const o = resolve(a.near); if (o) { const os = editor.ai.size(o) || { w: 1, d: 1 }; const dx = o.x - p.x, dz = o.z - p.z, L = Math.hypot(dx, dz) || 1; const sx = -dz / L, sz2 = dx / L, off = (os.w + (sz?.w || 1)) / 2 + .1; return { x: o.x + sx * off, z: o.z + sz2 * off }; } }
    if (a.at_look) { const L = look(); if (L.point) { if (L.wall) { const n = new THREE.Vector2(L.normal.x, L.normal.z).normalize(), back = (sz?.d || .6) / 2 + .03; return { x: L.point.x + n.x * back, z: L.point.z + n.y * back, wallRot: Math.atan2(n.x, n.y) }; } return { x: L.point.x, z: L.point.z }; } }
    if (Number.isFinite(a.x) && Number.isFinite(a.z) && a.forward === undefined && a.right === undefined) return { x: a.x, z: a.z };
    const f = Number.isFinite(a.forward) ? a.forward : 1.6, r = Number.isFinite(a.right) ? a.right : 0; const q = clampPath(p.x, p.z, p.x + p.fx * f + p.rx * r, p.z + p.fz * f + p.rz * r, (sz?.d || .6) / 2);
    return q.wall ? { x: q.x, z: q.z, wallRot: q.wallRot } : q; }
  function facing(a, p, x, z, wallRot) { if (a.face === 'wall' || (a.face === undefined && wallRot !== undefined)) return wallRot ?? 0; if (a.face === 'away') return Math.atan2(x - p.x, z - p.z);
    if (a.face !== undefined && Number.isFinite(+a.face)) return THREE.MathUtils.degToRad(+a.face); return Math.atan2(p.x - x, p.z - z); }
  const r3 = v => Math.round(v * 1000) / 1000;
  // stop at walls: cast along the floor at knee height from a to b; if a house surface is in the way, stop short of it
  const wr = new THREE.Raycaster(), WO = new THREE.Vector3(), WD = new THREE.Vector3();
  function clampPath(ax, az, bx, bz, half) { const y = groundAt(ax, az) + .45, dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz); if (L < .02) return { x: bx, z: bz };
    WO.set(ax, y, az); WD.set(dx / L, 0, dz / L); wr.set(WO, WD); wr.far = L + half;
    for (const h of wr.intersectObjects(scene.children, true)) { const o = h.object; if (!o.isMesh || !o.visible || o.userData.itemId || (o.material && o.material.transparent && o.material.opacity < .3)) continue;
      const n = h.face ? h.face.normal.clone().transformDirection(o.matrixWorld) : null; if (n && Math.abs(n.y) > .5) continue;
      const s = Math.max(0, h.distance - half - .03); return { x: ax + WD.x * s, z: az + WD.z * s, wall: true, wallRot: n ? Math.atan2(n.x, n.z) : undefined }; }
    return { x: bx, z: bz }; }
  function apply(actions) { const p = pose(), done = [], added = [], stopped = [];
    for (const a of actions || []) { try {
      if (a.op === 'add') { const type = a.type === 'custom' || !CATALOG[a.type] ? 'custom' : a.type; if (type === 'custom' && !(a.parts && a.parts.length)) { done.push(`skipped "${a.label || a.type}" (no shape)`); continue; }
        const base = { type }; if (type === 'custom') { base.parts = a.parts; base.label = a.label || a.type || 'Custom thing'; }
        const sz = editor.ai.size(base) || { w: 1, d: 1 }, n = Math.max(1, Math.min(12, a.count || 1)), pos = place(a, p, sz), rot = facing(a, p, pos.x, pos.z, pos.wallRot);
        const gap = a.spacing || (sz.w + .08), ax = Math.cos(rot), az = -Math.sin(rot);
        let nudged = 0, tight = 0;
        for (let k = 0; k < n; k++) { const o = (k - (n - 1) / 2) * gap; let x = pos.x + ax * o, z = pos.z + az * o;
          const it = { ...base, rot: r3(rot) }; if (a.color) it.color = a.color; if (a.factor) it.scale = a.factor;
          if (!a.up) { const fr = freeSpot(x, z, foot(it, sz), p.level, new Set(), pos.wallRot !== undefined ? [ax, az] : null); if (fr.moved) nudged++; if (fr.tight) tight++; x = fr.x; z = fr.z; }
          Object.assign(it, { x: r3(x), z: r3(z), y: r3(groundAt(x, z) + (a.up || 0)) }); editor.ai.add(it); added.push(it.id); opLog.push('item'); }
        if (nudged) done.push(`shifted ${nudged > 1 ? nudged + ' of them' : 'it'} so nothing overlaps`); if (tight) done.push('tight squeeze: it may touch something');
        done.push(`added ${n > 1 ? n + '× ' : ''}${editor.ai.label(base)}`); }
      else if (a.op === 'undo') { const last = opLog.pop(); if (last === 'surface' && surf.length) { surf.pop(); store(SURF, surf); replayAll(); done.push('undid the last house change'); } else if (editor.ai.undo()) done.push('undid the last change'); else if (surf.length) { surf.pop(); store(SURF, surf); replayAll(); done.push('undid the last house change'); } else done.push('nothing to undo'); }
      else if (a.op === 'restore_parts') { const n0 = surf.length; for (let i = surf.length - 1; i >= 0; i--) if (surf[i].kind === 'hide' || surf[i].kind === 'hide2') surf.splice(i, 1); store(SURF, surf); replayAll(); done.push(n0 - surf.length ? 'put the house parts back' : 'nothing was taken away'); }
      else if (a.op === 'remove_part' && (() => { const L = look(); return !L.item && L.obj && L.obj.userData.ranges; })()) { const L = look(), res = pieceAt(L.obj, L.fi);
        if (!res) { done.push("that's part of the house shell (a wall, floor or roof): use Build mode to change walls and rooms"); continue; }
        for (const [o, tris] of res.cut) collapse(o, tris); const r = { kind: 'hide2', parts: res.keys }; surf.push(r); store(SURF, surf); opLog.push('surface'); env.changed && env.changed(); done.push(`took out that piece (${res.keys.length} part${res.keys.length > 1 ? 's' : ''})`); }
      else if (a.op === 'remove_part') { const L = look(); if (L.item) { editor.ai.remove(L.item.id); done.push(`removed ${editor.ai.label(L.item)}`); opLog.push('item'); continue; }
        if (!L.obj || !L.obj.geometry || L.obj.geometry.index) { done.push("couldn't find a part there"); continue; } const out = {}; if (!triInfo(L.obj.geometry.attributes.position, L.obj.matrixWorld, L.fi, out)) { done.push("couldn't find a part there"); continue; }
        const r = { kind: 'hide', mat: baseName(L.obj), c: out.c.toArray().map(r3) }; const tris = select(L.obj, r); const bb = new THREE.Box3(); const V = new THREE.Vector3(); for (const t of tris.slice(0, 600)) for (let v = 0; v < 3; v++) bb.expandByPoint(V.fromBufferAttribute(L.obj.geometry.attributes.position, t * 3 + v).applyMatrix4(L.obj.matrixWorld));
        const sz3 = bb.getSize(new THREE.Vector3()); if (sz3.x > 9 || sz3.z > 9 || (L.normal.y > .9 && sz3.x * sz3.z > 6)) { done.push("that's the floor or the whole house shell: use Build mode for walls and rooms"); continue; }
        collapse(L.obj, tris); surf.push(r); store(SURF, surf); opLog.push('surface'); env.changed && env.changed(); done.push(`took away that ${L.obj.userData.base || r.mat} piece`); }
      else if (a.op === 'reset_paint') { for (const [n] of Object.entries(paint)) { const e = mats.get(n); if (e) e.m.color.set(e.orig); delete paint[n]; } store(PKEY, paint); for (let i = surf.length - 1; i >= 0; i--) if (surf[i].kind === 'paint') surf.splice(i, 1); store(SURF, surf); replayAll(); done.push('paint reset'); }
      else if (a.op === 'paint') { const L = look(); if (L.item) { editor.ai.update(L.item.id, { color: a.color }); opLog.push('item'); done.push(`coloured ${editor.ai.label(L.item)}`); continue; }
        if (!L.obj) { done.push("couldn't find a surface to paint there"); continue; } const name = baseName(L.obj), scope = a.scope || 'wall', col = '#' + new THREE.Color(a.color).getHexString();
        if (scope === 'everywhere') { const e = mats.get(name); if (!e) { done.push("couldn't paint that finish"); continue; } e.m.color.set(col); paint[name] = col; store(PKEY, paint); env.changed && env.changed(); done.push(`painted every ${name} surface ${a.color}`); continue; }
        const lv = lvlOfY(L.point.y), r = { kind: 'paint', mat: name, scope, n: L.normal.toArray().map(r3), d: r3(L.normal.dot(L.point)), level: lv, room: roomName(L.point.x + L.normal.x * .2, L.point.z + L.normal.z * .2, lv), color: col };
        const hit = applyRec(r); if (!hit) { done.push("couldn't paint that surface"); continue; } surf.push(r); store(SURF, surf); opLog.push('surface'); env.changed && env.changed(); done.push(`painted ${scope === 'room' ? 'the walls of the ' + r.room : 'that ' + (L.wall ? 'wall' : 'surface')} ${a.color}`); }
      else { const it = resolve(a.id); if (!it) { done.push(`couldn't tell what "${a.id || 'it'}" is: look at it and try again`); continue; } const nm = editor.ai.label(it);
        opLog.push('item');
        if (a.op === 'remove') { editor.ai.remove(it.id); done.push(`removed ${nm}`); }
        else if (a.op === 'color') { editor.ai.update(it.id, { color: a.color }); done.push(`${nm} → ${a.color}`); }
        else if (a.op === 'scale') { editor.ai.update(it.id, { scale: r3(Math.max(.1, Math.min(8, (it.scale || 1) * (a.factor || 1)))) }); done.push(`resized ${nm}`); }
        else if (a.op === 'rotate') { editor.ai.update(it.id, { rot: r3((it.rot || 0) + THREE.MathUtils.degToRad(a.deg ?? 90)) }); done.push(`turned ${nm}`); }
        else if (a.op === 'reshape') { if (it.type !== 'custom' || !a.parts) { done.push(`${nm} can't be reshaped (only custom things can)`); continue; } editor.ai.update(it.id, { parts: a.parts, label: a.label || it.label }); done.push(`rebuilt ${nm}`); }
        else if (a.op === 'move') { let x = it.x, z = it.z; const sz = editor.ai.size(it);
          if (a.at_look || a.near || (Number.isFinite(a.x) && Number.isFinite(a.z))) { const q = place(a, p, sz); x = q.x; z = q.z; if (q.wallRot !== undefined && a.face !== 'me') editor.ai.update(it.id, { rot: r3(q.wallRot) }); }
          else { const tx = x + p.fx * (a.forward || 0) + p.rx * (a.right || 0), tz = z + p.fz * (a.forward || 0) + p.rz * (a.right || 0), dl = Math.hypot(tx - x, tz - z) || 1, ux = (tx - x) / dl, uz = (tz - z) / dl, r = it.rot || 0, sc = it.scale || 1, half = sc * ((sz?.w || .5) / 2 * Math.abs(ux * Math.cos(r) - uz * Math.sin(r)) + (sz?.d || .5) / 2 * Math.abs(ux * Math.sin(r) + uz * Math.cos(r))), q = clampPath(x, z, tx, tz, half); if (q.wall) stopped.push(nm); x = q.x; z = q.z; }
          { const f = foot(it, sz), lv = ((it.y || 0) > 2.5 ? 1 : 0), sk = new Set([it.id]); if (blocked(x, z, f, lv, sk)) { const fr = freeSpot(x, z, f, lv, sk); if (fr.moved) { x = fr.x; z = fr.z; done.push('nudged so it doesn\'t overlap'); } } }
          editor.ai.update(it.id, { x: r3(x), z: r3(z), y: r3(groundAt(x, z) + (a.up ? Math.max(0, (it.y - groundAt(it.x, it.z)) + a.up) : Math.max(0, it.y - groundAt(it.x, it.z)))) }); done.push(`moved ${nm}`); } }
    } catch (e) { done.push(`${a.op} failed: ${e.message}`); } }
    if (stopped.length) done.push(`stopped ${stopped.join(', ')} at the wall`);
    if (added.length) { lastIds = added; lastAt = performance.now(); } else if (done.length) lastAt = performance.now(); return done; }

  // ------------------------------------------------------------ one request
  async function run(text, spoken = false) {
    if (busy) { say('Still working on the last one…', 'e'); return; } busy = true; say(text, 'u'); const wait = say('…', 'a'); const t0 = performance.now();
    let engine = S.engine; if (engine === 'auto') engine = S.key ? 'claude' : (await ollamaUp()) ? 'ollama' : 'basic'; if (engine === 'claude' && !S.key) engine = 'basic';
    let out = null, err = null; const ctx = context();
    try { if (engine === 'claude') { const img = S.vision && snap ? snap() : null; out = await viaClaude(text, ctx, img); }
      else if (engine === 'ollama') out = await viaOllama(text, ctx); else out = basic(text); }
    catch (e) { err = e; if (engine === 'ollama' && /fetch|network|Failed/i.test(e.message)) err = new Error("Couldn't reach Ollama. On the PC set OLLAMA_ORIGINS=* and restart Ollama, or add a Claude key in ⚙."); out = basic(text); }
    const done = apply(out.actions); attach = null; $('.pic').classList.remove('att');
    wait.remove(); const secs = ((performance.now() - t0) / 1000).toFixed(1);
    if (err) say(err.message, 'e');
    say(out.reply || 'Done.', 'a', `${done.join(' · ') || 'no changes'} — ${engine === 'basic' ? 'built-in' : engine === 'claude' ? 'Claude' : 'Ollama'}, ${secs}s`);
    history.push({ user: text, reply: (out.reply || '') + (done.length ? ` [${done.join('; ')}]` : '') }); if (history.length > 12) history.shift();
    if (spoken || S.speak && isMobile) speak(out.reply); busy = false; showLog(); }

  // ------------------------------------------------------------ keys (from main.js while walking)
  function key(e) { if (e.code === 'Enter' || e.code === 'KeyT' || e.code === 'Slash') { e.preventDefault(); if (document.pointerLockElement) document.exitPointerLock(); input.focus(); showLog(); return true; }
    if (e.code === 'KeyV' && !e.repeat) { listen(true); const up = ev => { if (ev.code === 'KeyV') { removeEventListener('keyup', up); if (!S.handsfree) setTimeout(() => listen(false), 600); } }; addEventListener('keyup', up); return true; }
    return false; }
  return { key, run, typing: () => document.activeElement === input || setEl.classList.contains('open'), el: root };

  function load(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function store(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function shrink(file) { return new Promise(res => { const img = new Image(); img.onload = () => { const s = Math.min(1, 1024 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', .8)); URL.revokeObjectURL(img.src); }; img.src = URL.createObjectURL(file); }); }
}
