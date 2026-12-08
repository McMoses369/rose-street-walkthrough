// Part 4 — Pianos. Nothing that already works is replaced: every key still plays its own note.
//  * Wooden upright: three gold pedals you can press. Right = sustain (Space), left = soft (Left Shift),
//    middle = sostenuto, holds only the notes you're pressing when you step on it (Tab).
//  * Electric piano: the panel that style of keyboard has: voices, tempo + metronome, rhythm styles,
//    demo songs, and a "learn" mode that lights the next key. All Web Audio, all synthesized, built when you sit down.
import { el, tap } from './common.js';

export default async function initPianos(ctx) {
  const { THREE, isMobile, hooks, api } = ctx;

  // ================================================================ wooden piano pedals
  const pianoNode = ctx.byName('Piano');
  const pedal = { sustain: false, soft: false, sost: false }, sostKeys = new Set(), pedalMesh = {};
  if (pianoNode) {
    // the model's own brass pedals (Piano_Brass, at floor level) are swapped for pressable ones in the same place
    const brass = ctx.byName('Piano_Brass'); if (brass) { const bb = new THREE.Box3().setFromObject(brass); if (bb.max.y < 0.2) brass.visible = false; }
    const pb = new THREE.Box3().setFromObject(ctx.byName('Piano_PianoWood') || pianoNode), front = pb.min.z, cx = (pb.min.x + pb.max.x) / 2;
    const gold = new THREE.MeshStandardMaterial({ color: 0xd8b04a, metalness: 1, roughness: .22 }), dark = new THREE.MeshStandardMaterial({ color: 0x2a1508, roughness: .6 });
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.05, 0.03), dark); plinth.position.set(cx, 0.06, front - 0.012); plinth.userData.pedalPlinth = true; ctx.scene.add(plinth);
    // player faces +z, so the player's right is -x: sustain on -x, soft on +x
    [['soft', 0.085], ['sost', 0], ['sustain', -0.085]].forEach(([id, dx]) => {
      const pivot = new THREE.Group(); pivot.position.set(cx + dx, 0.05, front - 0.02); pivot.name = 'Pedal_' + id;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.012, 0.1), gold); arm.position.set(0, 0, -0.05); arm.castShadow = true; pivot.add(arm);
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.014, 18, 1, false, 0, Math.PI), gold); pad.rotation.set(Math.PI / 2, 0, Math.PI / 2); pad.position.set(0, 0, -0.1); pivot.add(pad);
      ctx.scene.add(pivot); pedalMesh[id] = pivot;
      const label = { sustain: 'Sustain pedal (right)', soft: 'Soft pedal (left)', sost: 'Middle pedal (sostenuto)' }[id];
      ctx.registerThing('pedal_' + id, { kind: 'pedal', label, node: pivot, isOn: () => pedal[id], state: () => pedal[id] ? 'down' : 'up', verb: () => 'Press',
        toggle() { setPedal(id, true); setTimeout(() => setPedal(id, false), 600); } });
    });
    ctx.shadowRefresh();
  }
  function setPedal(id, down) {
    if (pedal[id] === down) return; pedal[id] = down; ctx.audio();
    if (pedalMesh[id]) ctx.tween(0.08, e => { pedalMesh[id].rotation.x = (down ? e : 1 - e) * 0.12; });
    // a soft wooden thump, like a real pedal
    if (ctx.soundOn && ctx.AC) { const A = ctx.AC, o = A.createOscillator(), g = A.createGain(); o.frequency.value = down ? 90 : 70; g.gain.setValueAtTime(0.05, A.currentTime); g.gain.exponentialRampToValueAtTime(0.0005, A.currentTime + 0.09); o.connect(g).connect(ctx.master); o.start(); o.stop(A.currentTime + 0.1); }
    if (id === 'sustain') ctx.setSustain(down);
    if (id === 'sost') { if (down) { sostKeys.clear(); for (let m = 21; m <= 108; m++) if (isHeld('piano', m)) sostKeys.add('piano:' + m); } else { sostKeys.clear(); if (!ctx.sustain) ctx.setSustain(false); } }
    pedalBtns[id] && pedalBtns[id].classList.toggle('on', down);
    ctx.emit('pedal', { pedal: id, down });
  }
  const isHeld = (inst, m) => ctx.heldKeys.has(inst + ':' + m);
  hooks.holdNote.push(key => sostKeys.has(key));
  hooks.voice.push((inst, midi, t, vel, v) => { if (inst !== 'piano' || !pedal.soft) return null; const s = vel * 0.6; return v.hasSamples ? v.sampleVoice(midi, t, s) : v.synthPianoVoice(midi, t, s); });

  // HUD pedals (shown while sitting at the wooden piano)
  const sitHud = document.getElementById('sitHud'), kbEl = document.getElementById('kb');
  const pedalRow = el('div', { class: 'rs-ui', style: 'display:none;gap:10px;justify-content:center;margin-bottom:6px;pointer-events:auto' }); const pedalBtns = {};
  [['soft', 'SOFT', 'Left Shift'], ['sost', 'MIDDLE', 'Tab'], ['sustain', 'SUSTAIN', 'Space']].forEach(([id, txt, key]) => {
    const b = el('button', { class: 'rs-pedal', title: key }, txt); pedalBtns[id] = b;
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); setPedal(id, !(isMobile && pedal[id]) ? true : false); if (!isMobile) b.setPointerCapture(e.pointerId); });
    b.addEventListener('pointerup', e => { e.preventDefault(); if (!isMobile) setPedal(id, false); }); b.addEventListener('touchstart', e => e.stopPropagation(), { passive: true });
    pedalRow.append(b); });
  if (isMobile) pedalRow.append(el('span', { class: 'rs-note', style: 'align-self:center' }, 'tap a pedal to hold it, tap again to let go'));
  sitHud.insertBefore(pedalRow, kbEl);
  const PKEYS = { ShiftLeft: 'soft', Tab: 'sost' };
  hooks.keydown.push(e => { if (ctx.sitting !== 'piano' || !(e.code in PKEYS)) return false; e.preventDefault(); if (!e.repeat) setPedal(PKEYS[e.code], true); return true; });
  hooks.keyup.push(e => { if (ctx.sitting !== 'piano' || !(e.code in PKEYS)) return false; setPedal(PKEYS[e.code], false); return true; });
  // keep the 3D sustain pedal in step with Space / the Sustain button
  ctx.anims.push({ update() { if (pedalMesh.sustain && ctx.sustain !== pedal.sustain) { pedal.sustain = ctx.sustain; ctx.tween(0.08, e => { pedalMesh.sustain.rotation.x = (pedal.sustain ? e : 1 - e) * 0.12; }); pedalBtns.sustain.classList.toggle('on', pedal.sustain); } return true; } });

  // ================================================================ electric piano features
  let ep = null;   // built on first sit-down at the electric piano
  function buildEP() {
    if (ep) return ep; const A = ctx.audio(), bus = ctx.pianoBus();
    const nb = ctx.noiseBuffer(1);
    const env = (g, t, a, peak, d, sus) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setTargetAtTime(peak * sus, t + a, d); };
    const stopper = (out, nodes, relDefault) => ({ stop(tt, rel = relDefault) { ctxHold(out.gain, tt); out.gain.setTargetAtTime(0, tt, rel / 3); nodes.forEach(n => { try { n.stop(tt + rel * 3); } catch (e) {} }); } });
    const ctxHold = (p, t) => { if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(t); else { const v = p.value; p.cancelScheduledValues(t); p.setValueAtTime(v, t); } };
    const osc = (type, f, det = 0) => { const o = A.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; return o; };
    const N = ctx.NOTE;
    const VOICES = [
      { name: 'PIANO', make: (m, t, v, x) => x.hasSamples ? x.sampleVoice(m, t, v) : x.synthPianoVoice(m, t, v) },
      { name: 'E.PIANO', make: (m, t, v, x) => x.epVoice(m, t, v) },
      { name: 'ORGAN', make(m, t, v) { const out = A.createGain(), f = N(m), ns = []; env(out, t, 0.01, v * 0.16, 0.05, 0.9);
        [[1, 1], [2, .6], [3, .35], [4, .3], [6, .15], [8, .12]].forEach(([h, a]) => { const o = osc('sine', f * h), g = A.createGain(); g.gain.value = a; o.connect(g).connect(out); o.start(t); ns.push(o); });
        const lfo = osc('sine', 6), lg = A.createGain(); lg.gain.value = 4; lfo.connect(lg); ns.forEach(o => lg.connect(o.detune)); lfo.start(t); ns.push(lfo);
        out.connect(bus); return stopper(out, ns, 0.08); } },
      { name: 'STRINGS', make(m, t, v) { const out = A.createGain(), lp = A.createBiquadFilter(), f = N(m), ns = []; lp.type = 'lowpass'; lp.frequency.value = 1800 + m * 8; env(out, t, 0.28, v * 0.1, 0.5, 0.85);
        [-9, 0, 8].forEach(d => { const o = osc('sawtooth', f, d); o.connect(lp); o.start(t); ns.push(o); }); lp.connect(out).connect(bus); return stopper(out, ns, 0.7); } },
      { name: 'SYNTH', make(m, t, v) { const out = A.createGain(), lp = A.createBiquadFilter(), f = N(m), ns = [osc('square', f, -6), osc('sawtooth', f, 6)]; lp.type = 'lowpass'; lp.Q.value = 6;
        lp.frequency.setValueAtTime(4000, t); lp.frequency.exponentialRampToValueAtTime(900, t + 0.4); env(out, t, 0.005, v * 0.1, 0.3, 0.6); ns.forEach(o => { o.connect(lp); o.start(t); }); lp.connect(out).connect(bus); return stopper(out, ns, 0.15); } },
      { name: 'VIBES', make(m, t, v) { const out = A.createGain(), f = N(m), ns = [osc('sine', f), osc('sine', f * 4.01)], g2 = A.createGain(); g2.gain.value = 0.2; out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(v * 0.25, t + 0.003); out.gain.exponentialRampToValueAtTime(0.0005, t + 3.5);
        const trem = osc('sine', 5.5), tg = A.createGain(); tg.gain.value = 0.25; const amp = A.createGain(); amp.gain.value = 0.75; trem.connect(tg).connect(amp.gain); ns[0].connect(amp); ns[1].connect(g2).connect(amp); amp.connect(out).connect(bus); ns.push(trem); ns.forEach(o => o.start(t)); return stopper(out, ns, 1.2); } },
      { name: 'BASS', make(m, t, v) { const out = A.createGain(), lp = A.createBiquadFilter(), f = N(m - 12), ns = [osc('sawtooth', f), osc('sine', f / 2)]; lp.type = 'lowpass'; lp.frequency.setValueAtTime(1200, t); lp.frequency.exponentialRampToValueAtTime(380, t + 0.25);
        env(out, t, 0.005, v * 0.22, 0.4, 0.5); ns.forEach(o => { o.connect(lp); o.start(t); }); lp.connect(out).connect(bus); return stopper(out, ns, 0.1); } },
      { name: 'CHOIR', make(m, t, v) { const out = A.createGain(), f = N(m), src = osc('sawtooth', f, 4), src2 = osc('sawtooth', f, -5), mix = A.createGain(); mix.gain.value = 0.5; env(out, t, 0.35, v * 0.2, 0.6, 0.9);
        src.connect(mix); src2.connect(mix); [[700, 8, 1], [1150, 10, .6], [2600, 12, .2]].forEach(([fq, q, a]) => { const bp = A.createBiquadFilter(), g = A.createGain(); bp.type = 'bandpass'; bp.frequency.value = fq; bp.Q.value = q; g.gain.value = a; mix.connect(bp).connect(g).connect(out); });
        out.connect(bus); src.start(t); src2.start(t); return stopper(out, [src, src2], 0.6); } },
      { name: 'HARPSI', make(m, t, v) { const out = A.createGain(), hp = A.createBiquadFilter(), f = N(m), ns = [osc('sawtooth', f), osc('square', f * 2, 3)]; hp.type = 'highpass'; hp.frequency.value = 400;
        out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(v * 0.12, t + 0.002); out.gain.exponentialRampToValueAtTime(0.0005, t + 1.6); ns.forEach(o => { o.connect(hp); o.start(t); }); hp.connect(out).connect(bus); return stopper(out, ns, 0.2); } },
    ];
    // ---- drums
    const drum = {
      kick(t, a = 1) { const o = osc('sine', 120), g = A.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12); g.gain.setValueAtTime(0.5 * a, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3); o.connect(g).connect(bus); o.start(t); o.stop(t + 0.32); },
      snare(t, a = 1) { const s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain(); s.buffer = nb; f.type = 'bandpass'; f.frequency.value = 1800; g.gain.setValueAtTime(0.28 * a, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16); s.connect(f).connect(g).connect(bus); s.start(t); s.stop(t + 0.2);
        const o = osc('triangle', 190), og = A.createGain(); og.gain.setValueAtTime(0.12 * a, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.08); o.connect(og).connect(bus); o.start(t); o.stop(t + 0.1); },
      hat(t, a = 1, open = false) { const s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain(); s.buffer = nb; f.type = 'highpass'; f.frequency.value = 7000; g.gain.setValueAtTime(0.09 * a, t); g.gain.exponentialRampToValueAtTime(0.001, t + (open ? 0.25 : 0.045)); s.connect(f).connect(g).connect(bus); s.start(t); s.stop(t + 0.3); },
      rim(t, a = 1) { const o = osc('square', 1700), g = A.createGain(); g.gain.setValueAtTime(0.06 * a, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.03); o.connect(g).connect(bus); o.start(t); o.stop(t + 0.04); },
      click(t, acc) { const o = osc('square', acc ? 1600 : 1100), g = A.createGain(); g.gain.setValueAtTime(acc ? 0.09 : 0.06, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.03); o.connect(g).connect(ctx.master); o.start(t); o.stop(t + 0.04); },
    };
    // patterns: steps per beat, beats per bar, rows of K/S/H/O(open hat)/R(rim) as strings ('x' = hit, 'a' = accent)
    const STYLES = [
      { name: 'ROCK', spb: 2, bpb: 4, K: 'x...x.x.', S: '..x...x.', H: 'xxxxxxxx' },
      { name: '16-BEAT', spb: 4, bpb: 4, K: 'x.....x.x.......', S: '....x.......x...', H: 'xxxxxxxxxxxxxxxx' },
      { name: 'SWING', spb: 3, bpb: 4, K: 'x.....x.....', S: '...x.....x..', H: 'x.xx.xx.xx.x' },
      { name: 'BOSSA', spb: 4, bpb: 4, K: 'x..xx..xx..xx..x', R: 'x..x..x...x..x..', H: 'x.x.x.x.x.x.x.x.' },
      { name: 'WALTZ', spb: 2, bpb: 3, K: 'x.....', S: '..x.x.', H: 'x.x.x.' },
      { name: 'DISCO', spb: 4, bpb: 4, K: 'x...x...x...x...', S: '....x.......x...', O: '..x...x...x...x.', H: 'x.x.x.x.x.x.x.x.' },
      { name: 'BALLAD', spb: 2, bpb: 4, K: 'x.....x.', R: '....x...', H: 'x.x.x.x.' },
      { name: 'MARCH', spb: 2, bpb: 2, K: 'x...', S: '..xx', H: '' },
      { name: 'REGGAE', spb: 4, bpb: 4, K: '........x.......', R: '........x.......', H: '..x...x...x...x.' },
    ];
    // demo songs (all public domain): [midi, beats] melody + one chord per bar
    const C = { C: [48, 52, 55], F: [53, 57, 60], G: [55, 59, 62], G7: [43, 53, 59], Am: [45, 52, 57], D: [50, 54, 57], Em: [40, 47, 52], A7: [45, 49, 55], D7: [50, 54, 60] };
    const SONGS = [
      { name: 'ODE TO JOY', tempo: 110, bpb: 4, mel: [[64, 1], [64, 1], [65, 1], [67, 1], [67, 1], [65, 1], [64, 1], [62, 1], [60, 1], [60, 1], [62, 1], [64, 1], [64, 1.5], [62, .5], [62, 2], [64, 1], [64, 1], [65, 1], [67, 1], [67, 1], [65, 1], [64, 1], [62, 1], [60, 1], [60, 1], [62, 1], [64, 1], [62, 1.5], [60, .5], [60, 2]], ch: 'C C G C C C G C'.split(' ') },
      { name: 'WHEN THE SAINTS', tempo: 140, bpb: 4, mel: [[60, 1], [64, 1], [65, 1], [67, 5], [60, 1], [64, 1], [65, 1], [67, 5], [60, 1], [64, 1], [65, 1], [67, 2], [64, 2], [60, 2], [64, 2], [62, 4], [64, 1], [64, 1], [62, 1], [60, 3], [60, 1], [64, 2], [67, 2], [67, 1], [65, 3], [64, 1], [65, 1], [67, 2], [64, 2], [60, 2], [62, 2], [60, 4]], ch: 'C C C C C C G G C C F F C G C C'.split(' ') },
      { name: 'TWINKLE TWINKLE', tempo: 100, bpb: 4, mel: [[60, 1], [60, 1], [67, 1], [67, 1], [69, 1], [69, 1], [67, 2], [65, 1], [65, 1], [64, 1], [64, 1], [62, 1], [62, 1], [60, 2], [67, 1], [67, 1], [65, 1], [65, 1], [64, 1], [64, 1], [62, 2], [67, 1], [67, 1], [65, 1], [65, 1], [64, 1], [64, 1], [62, 2]], ch: 'C F C G C G C G'.split(' ') },
      { name: 'SWING LOW', tempo: 80, bpb: 4, mel: [[64, 1.5], [60, .5], [64, 1], [60, 1], [60, .5], [57, .5], [55, 3], [64, 1.5], [64, .5], [67, 1], [67, 1], [67, 4], [69, 1.5], [67, .5], [64, 1], [60, 1], [60, .5], [57, .5], [55, 3], [62, 1.5], [64, .5], [62, 1], [60, 1], [60, 4]], ch: 'C C F C C C G C'.split(' ') },
      { name: 'OH SUSANNA', tempo: 150, bpb: 4, mel: [[60, .5], [62, .5], [64, 1], [67, 1], [67, 1.5], [69, .5], [67, 1], [64, 1], [60, 1.5], [62, .5], [64, 1], [64, 1], [62, 1], [60, 1], [62, 3], [60, .5], [62, .5], [64, 1], [67, 1], [67, 1.5], [69, .5], [67, 1], [64, 1], [60, 1.5], [62, .5], [64, 1], [64, 1], [62, 1], [62, 1], [60, 3]], ch: 'C C C G C C G C'.split(' ') },
      { name: 'FUR ELISE', tempo: 90, bpb: 3, mel: [[76, .5], [75, .5], [76, .5], [75, .5], [76, .5], [71, .5], [74, .5], [72, .5], [69, 1.5], [60, .5], [64, .5], [69, .5], [71, 1.5], [64, .5], [68, .5], [71, .5], [72, 1.5], [64, .5], [76, .5], [75, .5], [76, .5], [75, .5], [76, .5], [71, .5], [74, .5], [72, .5], [69, 1.5]], ch: 'Am Am Am Em Am Am Am'.split(' ') },
    ];
    ep = { VOICES, STYLES, SONGS, drum, C, voice: 1, style: 0, tempo: 100, metro: false, rhythm: false, demo: 0, learn: false };
    return ep;
  }
  hooks.voice.push((inst, midi, t, vel, v) => { if (inst !== 'epiano' || !ep || ep.voice === 1) return null; return ep.VOICES[ep.voice].make(midi, t, vel, v); });

  // ---- scheduler (look-ahead, keeps time even if the frame rate drops)
  let nextT = 0, step = 0, timer = null, songTimers = [];
  function startClock() { if (timer) return; const A = ctx.audio(); nextT = A.currentTime + 0.06; step = 0; timer = setInterval(tick, 25); }
  function stopClock() { clearInterval(timer); timer = null; }
  function tick() {
    if (!ep || (!ep.rhythm && !ep.metro)) { stopClock(); return; }
    const A = ctx.AC, s = ep.STYLES[ep.style], spb = ep.rhythm ? s.spb : 1, bpb = ep.rhythm ? s.bpb : 4, dt = 60 / ep.tempo / spb, len = spb * bpb;
    while (nextT < A.currentTime + 0.12) {
      const i = step % len, swingOff = (s.name === 'SWING' || s.name === 'SHUFFLE') ? 0 : 0;
      if (ep.rhythm) { if (s.K && s.K[i] === 'x') ep.drum.kick(nextT); if (s.S && s.S[i] === 'x') ep.drum.snare(nextT); if (s.R && s.R[i] === 'x') ep.drum.rim(nextT); if (s.O && s.O[i] === 'x') ep.drum.hat(nextT, 1, true); else if (s.H && s.H[i] === 'x') ep.drum.hat(nextT, i % spb === 0 ? 1 : 0.6); }
      if (ep.metro && i % spb === 0) ep.drum.click(nextT, i === 0);
      if (i % spb === 0) { const beat = i / spb; setTimeout(() => flashBeat(beat === 0), Math.max(0, (nextT - A.currentTime) * 1000)); }
      nextT += dt + swingOff; step++;
    }
  }
  function playDemo() {
    stopDemo(); const s = ep.SONGS[ep.demo], b = 60000 / s.tempo; ep.tempo = s.tempo; let beat = 0;
    s.mel.forEach(([n, d]) => { const t0 = beat; songTimers.push(setTimeout(() => ctx.noteOn('epiano', n, 0.66, 'song'), t0 * b), setTimeout(() => ctx.noteOff('epiano', n), (t0 + d * 0.9) * b)); beat += d; });
    s.ch.forEach((c, bar) => { const t0 = bar * s.bpb; ep.C[c].forEach(n => songTimers.push(setTimeout(() => ctx.noteOn('epiano', n, 0.35, 'song'), t0 * b), setTimeout(() => ctx.noteOff('epiano', n), (t0 + s.bpb * 0.95) * b))); });
    songTimers.push(setTimeout(() => { playing = false; render(); }, beat * b + 200)); playing = true; render();
  }
  let playing = false;
  function stopDemo() { songTimers.forEach(clearTimeout); songTimers = []; if (playing) for (let m = 36; m <= 96; m++) ctx.noteOff('epiano', m); playing = false; }
  // learn mode: the next melody note lights up; play it to move on
  let learnIdx = 0;
  function learnNext() { kbEl.querySelectorAll('.rs-next').forEach(e => { e.classList.remove('rs-next'); e.style.outline = ''; }); if (!ep.learn) return; const s = ep.SONGS[ep.demo], n = s.mel[learnIdx % s.mel.length][0];
    const k = kbEl.querySelector(`[data-midi="${n}"]`); if (k) { k.classList.add('rs-next'); k.style.outline = '3px solid #ffd34a'; k.style.outlineOffset = '-3px'; } lcdExtra = `NEXT: ${['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][n % 12]}${Math.floor(n / 12) - 1}`; render(); }
  let lcdExtra = '';
  api.on('note', e => { if (!ep || !ep.learn || e.instrument !== 'epiano' || !e.on || e.source === 'song') return; const s = ep.SONGS[ep.demo]; if (e.midi === s.mel[learnIdx % s.mel.length][0]) { learnIdx++; if (learnIdx % s.mel.length === 0) lcdExtra = 'WELL DONE!'; learnNext(); } });

  // ---- the panel
  const panel = el('div', { id: 'rsEP', class: 'rs-ui', style: 'display:none' });
  sitHud.insertBefore(panel, pedalRow);
  const lcd = el('div', { class: 'lcd' }); let beatOn = false;
  function flashBeat(acc) { beatOn = acc ? 2 : 1; render(); setTimeout(() => { beatOn = 0; render(); }, 90); }
  const B = (txt, fn, title) => { const b = el('button', { title: title || '' }, txt); b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); ctx.audio(); fn(); render(); }); b.addEventListener('touchstart', e => e.stopPropagation(), { passive: true }); return b; };
  const rStart = B('▶ RHYTHM', () => { ep.rhythm = !ep.rhythm; ep.rhythm ? startClock() : (!ep.metro && stopClock()); }), mBtn = B('♩ METRO', () => { ep.metro = !ep.metro; ep.metro ? startClock() : (!ep.rhythm && stopClock()); }),
    dPlay = B('▶ DEMO', () => playing ? stopDemo() : playDemo()), lBtn = B('LEARN', () => { ep.learn = !ep.learn; learnIdx = 0; stopDemo(); learnNext(); });
  panel.append(B('◀', () => { ep.voice = (ep.voice + ep.VOICES.length - 1) % ep.VOICES.length; }, 'previous voice'), lcd, B('▶', () => { ep.voice = (ep.voice + 1) % ep.VOICES.length; }, 'next voice'),
    B('TEMPO −', () => { ep.tempo = Math.max(40, ep.tempo - 5); }), B('TEMPO +', () => { ep.tempo = Math.min(220, ep.tempo + 5); }), mBtn,
    B('◀ STYLE', () => { ep.style = (ep.style + ep.STYLES.length - 1) % ep.STYLES.length; }), B('STYLE ▶', () => { ep.style = (ep.style + 1) % ep.STYLES.length; }), rStart,
    B('◀ SONG', () => { ep.demo = (ep.demo + ep.SONGS.length - 1) % ep.SONGS.length; learnIdx = 0; learnNext(); }), B('SONG ▶', () => { ep.demo = (ep.demo + 1) % ep.SONGS.length; learnIdx = 0; learnNext(); }), dPlay, lBtn);
  function render() { if (!ep) return; const v = ep.VOICES[ep.voice];
    lcd.innerHTML = `${String(ep.voice + 1).padStart(2, '0')} ${v.name} ${beatOn ? (beatOn === 2 ? '●' : '○') : '&nbsp;'}<br>♩=${ep.tempo} ${ep.STYLES[ep.style].name} · ${ep.SONGS[ep.demo].name}${lcdExtra && ep.learn ? '<br>' + lcdExtra : ''}`;
    rStart.classList.toggle('on', ep.rhythm); mBtn.classList.toggle('on', ep.metro); dPlay.classList.toggle('on', playing); dPlay.textContent = playing ? '■ DEMO' : '▶ DEMO'; rStart.textContent = ep.rhythm ? '■ RHYTHM' : '▶ RHYTHM'; lBtn.classList.toggle('on', ep.learn); }

  // ---- show the right extras when sitting down; stop rhythm when standing
  api.on('sit', e => {
    pedalRow.style.display = e.instrument === 'piano' ? 'flex' : 'none'; panel.style.display = e.instrument === 'epiano' ? 'flex' : 'none';
    if (e.instrument === 'epiano') { buildEP(); render(); if (ep.learn) setTimeout(learnNext, 100); }
  });
  api.on('stand', e => { if (e.instrument === 'piano') { for (const k of ['soft', 'sost']) setPedal(k, false); }
    if (e.instrument === 'epiano' && ep) { stopDemo(); ep.rhythm = false; ep.metro = false; stopClock(); render(); } pedalRow.style.display = panel.style.display = 'none'; });
  new MutationObserver(() => { if (ep && ep.learn) learnNext(); }).observe(kbEl, { childList: true });
  ctx.api.epiano = () => ep ? { voice: ep.VOICES[ep.voice].name, tempo: ep.tempo, style: ep.STYLES[ep.style].name, rhythm: ep.rhythm } : null;
  return { setPedal };
}
