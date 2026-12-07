// Pedals for the wooden piano, and the electric piano's own voices, metronome, and styles.
// The sampled grand and the original electric-piano voice stay the defaults.
import { box, add } from './geom.js';

const PROGRAMS = ['epiano', 'piano', 'organ', 'strings', 'synth'];
const TEMPOS = [60, 72, 88, 100, 120, 144];
const STYLES = {
  off: [],
  rock: [1, 0, 2, 0, 1, 0, 2, 0],
  waltz: [1, 0, 2, 1, 0, 2],
  march: [1, 2, 0, 2, 1, 2, 0, 2],
  bossa: [1, 0, 0, 2, 0, 0, 2, 0],
};
const DEMOS = {
  'Ode to Joy': [[64, 1], [64, 1], [65, 1], [67, 1], [67, 1], [65, 1], [64, 1], [62, 1], [60, 1], [60, 1], [62, 1], [64, 1], [64, 1.5], [62, .5], [62, 2]],
  Twinkle: [[60, 1], [60, 1], [67, 1], [67, 1], [69, 1], [69, 1], [67, 2], [65, 1], [65, 1], [64, 1], [64, 1], [62, 1], [62, 1], [60, 2]],
  'Minuet in G': [[67, 1], [69, .5], [71, .5], [72, 1], [71, .5], [69, .5], [67, 1], [64, 1], [62, 1], [64, 1], [67, 1], [62, 1], [64, 2]],
};

export function bootPianos(ctx) {
  const { THREE } = ctx;
  const piano = ctx.things.piano && ctx.things.piano.node;
  if (!piano) return;
  let soft = false;
  let sostenuto = false;
  const heldByPedal = new Set();
  let program = 'epiano';
  let tempo = 100;
  let style = 'off';
  let metroOn = false;
  let timer = 0;
  let step = 0;
  const songTimers = [];

  const seat = ctx.findAnchors(ctx.world, 'seat').find(a => a.userData.id === 'piano');
  const local = new THREE.Vector3();
  if (seat) piano.worldToLocal(seat.getWorldPosition(local));
  const rig = new THREE.Group();
  rig.position.set(local.x || 0, 0.11, (local.z || 0.55) * 0.62);
  piano.add(rig);

  const pedals = {};
  [['pedal-soft', -0.14, 'Soft'], ['pedal-mid', 0, 'Sostenuto'], ['pedal-sustain', 0.14, 'Sustain']].forEach(([id, x, label]) => {
    const g = new THREE.Group();
    const bar = box(THREE, 0.08, 0.02, 0.18, 0xe0c27a, { metalness: 0.8, roughness: 0.25, emissive: 0x6a4a16, emissiveIntensity: 0.35 });
    bar.position.set(0, 0, 0.04);
    g.add(bar);
    add(g, box(THREE, 0.02, 0.04, 0.02, 0xc6a15a, { metalness: 0.8, roughness: 0.25 }), 0, 0.02, -0.02);
    g.position.x = x;
    rig.add(g);
    pedals[id] = g;
    g.traverse(o => { if (o.isMesh) ctx.pickables.push(o); });
    ctx.register(id, {
      kind: 'pedal', label: label + ' pedal', node: g,
      isOn: () => (id === 'pedal-soft' ? soft : id === 'pedal-mid' ? sostenuto : false),
      state: () => (id === 'pedal-soft' ? soft : id === 'pedal-mid' ? sostenuto : 'key') ? 'down' : 'up',
      verb: () => 'Press',
      toggle(source) { press(id, true); setTimeout(() => press(id, false), source === 'api' ? 600 : 180); },
    });
  });

  function tilt(id, down) {
    const g = pedals[id];
    if (g) g.rotation.x = down ? 0.35 : 0;
  }

  function press(id, down) {
    ctx.audio();
    if (id === 'pedal-sustain') { ctx.setSustain(down); tilt(id, down); return; }
    if (id === 'pedal-soft') { soft = down; tilt(id, down); return; }
    if (id === 'pedal-mid') {
      sostenuto = down;
      tilt(id, down);
      if (down) {
        heldByPedal.clear();
        if (ctx.heldKeys) for (const k of ctx.heldKeys) if (k.startsWith('piano:')) heldByPedal.add(k);
      } else {
        for (const key of heldByPedal) {
          const [inst, midi] = key.split(':');
          if (ctx.releaseVoice) ctx.releaseVoice(inst, +midi);
        }
        heldByPedal.clear();
      }
    }
  }

  ctx.hooks.noteVel = (inst, midi, vel) => (inst === 'piano' && soft ? vel * 0.55 : vel);
  ctx.hooks.keepNote = (inst, midi, key) => inst === 'piano' && sostenuto && heldByPedal.has(key);
  ctx.hooks.onSustain = (on) => tilt('pedal-sustain', on);
  ctx.hooks.sitTip = (id) => id === 'piano' ? ' · Ctrl soft pedal · Alt sostenuto · gold pedals at your feet' : '';

  ctx.hooks.makeVoice = (inst, midi, t, vel) => {
    if (inst !== 'epiano' || program === 'epiano') return null;
    const ac = ctx.audio();
    const f = 440 * Math.pow(2, (midi - 69) / 12);
    const out = ac.createGain();
    const master = ctx.getMaster();
    if (program === 'piano') {
      const o = ac.createOscillator();
      o.type = 'triangle'; o.frequency.value = f;
      const g = ac.createGain();
      g.gain.setValueAtTime(vel * 0.22, t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 2.4);
      o.connect(g).connect(out); o.start(t); o.stop(t + 2.6);
      out.connect(master);
      return { stop(tt) { try { g.gain.setTargetAtTime(0, tt, 0.05); o.stop(tt + 0.3); } catch (e) {} } };
    }
    if (program === 'organ') {
      const oscs = [1, 2, 3].map(h => {
        const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = f * h;
        const g = ac.createGain(); g.gain.value = vel * (h === 1 ? 0.12 : 0.05);
        o.connect(g).connect(out); o.start(t); return o;
      });
      out.connect(master);
      return { stop(tt) { oscs.forEach(o => { try { o.stop(tt + 0.08); } catch (e) {} }); } };
    }
    if (program === 'strings') {
      const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
      const ftr = ac.createBiquadFilter(); ftr.type = 'lowpass'; ftr.frequency.value = 900 + midi * 8;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vel * 0.08, t + 0.25);
      o.connect(ftr).connect(g).connect(out); o.start(t);
      out.connect(master);
      return { stop(tt) { try { g.gain.setTargetAtTime(0, tt, 0.12); o.stop(tt + 0.5); } catch (e) {} } };
    }
    const o = ac.createOscillator(); o.type = 'square'; o.frequency.value = f;
    const ftr = ac.createBiquadFilter(); ftr.type = 'lowpass';
    ftr.frequency.setValueAtTime(400, t); ftr.frequency.exponentialRampToValueAtTime(2400, t + 0.08); ftr.frequency.exponentialRampToValueAtTime(600, t + 0.4);
    const g = ac.createGain();
    g.gain.setValueAtTime(vel * 0.07, t); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.8);
    o.connect(ftr).connect(g).connect(out); o.start(t); o.stop(t + 1);
    out.connect(master);
    return { stop(tt) { try { g.gain.setTargetAtTime(0, tt, 0.04); o.stop(tt + 0.2); } catch (e) {} } };
  };

  function clickTick(accent) {
    if (!ctx.isSoundOn()) return;
    const ac = ctx.audio();
    const o = ac.createOscillator();
    o.frequency.value = accent ? 1800 : 1100;
    const g = ac.createGain();
    g.gain.setValueAtTime(accent ? 0.08 : 0.04, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.04);
    o.connect(g).connect(ctx.getMaster());
    o.start(); o.stop(ac.currentTime + 0.05);
  }
  function drum(kind) {
    if (!ctx.isSoundOn()) return;
    const ac = ctx.audio();
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = kind === 1 ? 'sine' : 'triangle';
    o.frequency.setValueAtTime(kind === 1 ? 140 : 3200, ac.currentTime);
    if (kind === 1) o.frequency.exponentialRampToValueAtTime(50, ac.currentTime + 0.08);
    g.gain.setValueAtTime(kind === 1 ? 0.2 : 0.03, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + (kind === 1 ? 0.12 : 0.03));
    o.connect(g).connect(ctx.getMaster());
    o.start(); o.stop(ac.currentTime + 0.14);
  }

  function stopMachine() {
    if (timer) clearInterval(timer);
    timer = 0; step = 0;
    songTimers.forEach(clearTimeout); songTimers.length = 0;
  }
  function startMachine() {
    stopMachine();
    if (!metroOn && style === 'off') return;
    if (ctx.getSitting() !== 'epiano') return;
    const beat = () => {
      const pat = STYLES[style] || [];
      const slot = pat.length ? pat[step % pat.length] : 0;
      if (metroOn) clickTick(pat.length ? step % pat.length === 0 : step % 4 === 0);
      if (slot) drum(slot);
      step += 1;
    };
    beat();
    timer = setInterval(beat, 60000 / tempo / 2);
  }

  function playDemo(name) {
    const mel = DEMOS[name]; if (!mel) return;
    stopMachine();
    ctx.audio();
    const b = 60000 / tempo;
    let beat = 0;
    mel.forEach(([n, d]) => {
      const s = beat;
      songTimers.push(setTimeout(() => ctx.noteOn('epiano', n, 0.7, 'song'), s * b));
      songTimers.push(setTimeout(() => ctx.noteOff('epiano', n), (s + d * 0.9) * b));
      beat += d;
    });
    ctx.emit('song', { instrument: 'epiano', title: name });
  }

  const bar = document.getElementById('sitBar');
  const extra = document.createElement('span');
  extra.id = 'epExtra';
  extra.style.display = 'none';
  function btn(text, fn) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = text;
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); ctx.audio(); fn(b); });
    extra.appendChild(b); return b;
  }
  const progBtn = btn('Electric piano', () => {
    const i = PROGRAMS.indexOf(program);
    program = PROGRAMS[(i + 1) % PROGRAMS.length];
    progBtn.textContent = { epiano: 'Electric piano', piano: 'Piano', organ: 'Organ', strings: 'Strings', synth: 'Synth' }[program];
  });
  const tempoBtn = btn(tempo + ' bpm', () => {
    tempo = TEMPOS[(TEMPOS.indexOf(tempo) + 1) % TEMPOS.length];
    tempoBtn.textContent = tempo + ' bpm';
    if (timer) startMachine();
  });
  const metroBtn = btn('Metronome', (b) => { metroOn = !metroOn; b.classList.toggle('on', metroOn); startMachine(); });
  const styleBtn = btn('Style off', () => {
    const names = Object.keys(STYLES);
    style = names[(names.indexOf(style) + 1) % names.length];
    styleBtn.textContent = style === 'off' ? 'Style off' : 'Style ' + style;
    startMachine();
  });
  Object.keys(DEMOS).forEach(name => btn(name, () => playDemo(name)));
  bar.appendChild(extra);

  const prevSit = ctx.hooks.afterSit;
  const prevStand = ctx.hooks.afterStand;
  ctx.hooks.afterSit = (id) => { prevSit(id); extra.style.display = id === 'epiano' ? 'contents' : 'none'; if (id !== 'epiano') stopMachine(); };
  ctx.hooks.afterStand = (id) => { stopMachine(); extra.style.display = 'none'; prevStand(id); };

  ctx.onKey((e) => {
    const sit = ctx.getSitting();
    if (sit !== 'piano' && sit !== 'epiano') return false;
    if (e.code === 'ControlLeft' || e.code === 'ControlRight') { if (sit === 'piano') { press('pedal-soft', true); e.preventDefault(); } return true; }
    if (e.code === 'AltLeft' || e.code === 'AltRight') { if (sit === 'piano' && !e.repeat) { press('pedal-mid', !sostenuto); e.preventDefault(); } return true; }
    return false;
  }, (e) => {
    if (ctx.getSitting() !== 'piano') return false;
    if (e.code === 'ControlLeft' || e.code === 'ControlRight') { press('pedal-soft', false); return true; }
    return false;
  });

  if (ctx.renderer) ctx.renderer.domElement.addEventListener('pointerdown', e => {
    if (ctx.getSitting() !== 'piano' || !ctx.pickAt) return;
    const id = ctx.pickAt(e.clientX, e.clientY);
    if (id && pedals[id]) { press(id, true); e.preventDefault(); }
  });
  window.addEventListener('pointerup', () => {
    if (soft) press('pedal-soft', false);
  });

  ctx.extendApi({
    pianoPedal: (id, down) => press(id, down !== false),
    epianoProgram: (name) => { if (PROGRAMS.includes(name)) { program = name; progBtn.textContent = name; } return program; },
  });
}
