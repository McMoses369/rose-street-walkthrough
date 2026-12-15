// Rose Street PC - 2000s games: small shared helpers (sound, scores, loop, input). Original code (MIT).
export const touch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
export const $ = (s) => document.querySelector(s);

// ---- sound: tiny synth, no audio files
let ac = null, master = null, muted = false;
try { muted = localStorage.getItem('xp_mute') === '1'; } catch (e) {}
function audio() {
  if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = 0.35; master.connect(ac.destination); } catch (e) { return null; } }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}
addEventListener('pointerdown', audio, { capture: true }); addEventListener('keydown', audio, { capture: true });
export function tone(f = 440, d = 0.1, type = 'square', v = 0.3, slide = 0, delay = 0) {
  if (muted) return; const a = audio(); if (!a) return;
  const t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0008, t + d);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + d + 0.02);
}
export function noise(d = 0.2, v = 0.3, hp = 800) {
  if (muted) return; const a = audio(); if (!a) return;
  const n = Math.floor(a.sampleRate * d), buf = a.createBuffer(1, n, a.sampleRate), ch = buf.getChannelData(0);
  for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = buf; f.type = 'highpass'; f.frequency.value = hp; g.gain.value = v;
  s.connect(f); f.connect(g); g.connect(master); s.start();
}
export function chord(fs, d = 0.18, type = 'triangle', v = 0.18) { fs.forEach((f, i) => tone(f, d, type, v, 0, i * 0.07)); }
export function setMuted(m) { muted = m; try { localStorage.setItem('xp_mute', m ? '1' : '0'); } catch (e) {} }
export const isMuted = () => muted;

// ---- best scores (this browser only)
export function best(key) { try { return +(localStorage.getItem('xp_best_' + key) || 0); } catch (e) { return 0; } }
export function saveBest(key, v) { const b = best(key); if (v > b) { try { localStorage.setItem('xp_best_' + key, String(v)); } catch (e) {} return true; } return false; }

// ---- main loop: dt clamped, pauses while the tab is hidden
export function loop(fn) {
  let last = performance.now(), on = true;
  function f(t) { if (!on) return; const dt = Math.min(0.05, (t - last) / 1000); last = t; if (!document.hidden) fn(dt, t / 1000); requestAnimationFrame(f); }
  requestAnimationFrame(f); return () => { on = false; };
}

// ---- keys (works with real keys and with the house's on-screen keyboard, which sends KeyboardEvents to this document)
export const keys = {};
const downFns = [], upFns = [];
export const onKey = (fn) => downFns.push(fn), onKeyUp = (fn) => upFns.push(fn);
addEventListener('keydown', (e) => { const k = e.code || e.key; if (!keys[k]) downFns.forEach((f) => f(k, e)); keys[k] = true; if (/Arrow|Space/.test(k)) e.preventDefault(); });
addEventListener('keyup', (e) => { const k = e.code || e.key; keys[k] = false; upFns.forEach((f) => f(k, e)); });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

// hold-to-press button: calls down() on press and up() on release
export function hold(el, down, up) {
  const d = (e) => { e.preventDefault(); el.classList.add('on'); down && down(); try { el.setPointerCapture(e.pointerId); } catch (er) {} };
  const u = (e) => { if (!el.classList.contains('on')) return; el.classList.remove('on'); up && up(); };
  el.addEventListener('pointerdown', d); el.addEventListener('pointerup', u); el.addEventListener('pointercancel', u); el.addEventListener('lostpointercapture', u);
}
export function tapBtn(el, fn) { el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); fn(e); }); }

let toastT = 0;
export function toast(text, ms = 1400) { const t = $('#toast'); if (!t) return; t.innerHTML = text; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms); }

// three.js renderer that follows the window size and keeps phones cool
export function renderer3d(THREE, canvas, camera, opts = {}) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: !touch, powerPreference: 'high-performance' });
  r.setPixelRatio(Math.min(devicePixelRatio || 1, touch ? 1.5 : 2));
  r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = opts.exposure || 1;
  if (opts.shadows) { r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; }
  const fit = () => { const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight; r.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); opts.onResize && opts.onResize(w, h); };
  addEventListener('resize', fit); new ResizeObserver(fit).observe(canvas); fit();
  return r;
}
