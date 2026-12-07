// Pull cords, window-unit panels, sashes, and the second ceiling fan.
import { box, add, cyl } from './geom.js';

const SPEEDS = ['off', 'low', 'medium', 'high'];
const FAN_RATE = { off: 0, low: 2.2, medium: 4.2, high: 6.4 };

export function bootRoom(ctx) {
  const { THREE } = ctx;
  cords(ctx, THREE);
  const air = acUnits(ctx, THREE);
  windows(ctx, THREE, air);
  fans(ctx, THREE, air);
}

function cords(ctx, THREE) {
  Object.entries(ctx.things).forEach(([, t]) => {
    if (t.kind !== 'lamp' || !t.node) return;
    const pivot = new THREE.Group();
    const drop = t.node.userData && t.node.userData.noShadow ? 0.16 : 0.28;
    pivot.position.y = drop + 0.12;
    const cord = cyl(THREE, 0.004, 0.004, drop, 0xc6a15a, { metalness: 0.6, roughness: 0.35, seg: 6 });
    cord.position.y = -drop / 2;
    pivot.add(cord);
    const knob = box(THREE, 0.02, 0.016, 0.02, 0xd4b06a, { metalness: 0.7, roughness: 0.3 });
    knob.position.y = -drop;
    pivot.add(knob);
    t.node.add(pivot);
    pivot.traverse(o => { if (o.isMesh) ctx.pickables.push(o); });
    const orig = t.toggle.bind(t);
    t.toggle = (source) => {
      orig(source);
      swing(ctx, pivot);
    };
  });
}

function swing(ctx, pivot) {
  const from = pivot.rotation.z;
  ctx.tween(0.45, e => {
    const damp = Math.sin(e * Math.PI * 3) * (1 - e);
    pivot.rotation.z = from + damp * 0.45;
  }, () => { pivot.rotation.z = 0; });
}

function acUnits(ctx, THREE) {
  const room = { temp: 78, outside: 86, windows: 0 };
  const units = {};
  Object.entries(ctx.things).forEach(([id, t]) => {
    if (t.kind !== 'ac') return;
    const state = { power: false, temp: 72, fan: 'low', mode: 'cool', swing: false, sleep: 0, sleepLeft: 0 };
    const flap = box(THREE, 0.28, 0.04, 0.02, 0xd8d8d8, { roughness: 0.45 });
    flap.position.set(0, 0.12, 0.16);
    t.node.add(flap);
    let snd = null;
    const setHum = () => {
      if (snd) { snd.stop(); snd = null; }
      if (!state.power || !ctx.isSoundOn()) return;
      const freq = state.fan === 'high' ? 520 : state.fan === 'medium' ? 360 : 220;
      const gain = state.fan === 'high' ? 0.14 : state.fan === 'medium' ? 0.1 : 0.06;
      snd = ctx.loopNoise(freq, state.mode === 'fan' ? gain * 0.7 : gain, true, 'lowpass');
    };
    const power = (on) => {
      state.power = on;
      setHum();
      ctx.emit('ac', { id, ...state, room: room.temp });
    };
    // Keep the original toggle for Jarvis by wrapping it: api calls still flip power.
    ctx.things[id] = {
      kind: 'ac', label: t.label, node: t.node,
      isOn: () => state.power,
      state: () => !state.power ? 'off' : Math.round(room.temp) + '° · ' + state.fan + ' · ' + state.mode,
      verb: () => 'Controls',
      toggle(source) {
        if (source === 'user' || source === 'touch' || source === 'xr') { open(id); return; }
        power(!state.power);
      },
      unit: state,
    };
    units[id] = { state, flap, setHum, power, label: t.label };
    ctx.anims.push({
      update(dt) {
        if (state.swing && state.power) flap.rotation.x = Math.sin(performance.now() / 400) * 0.5;
        else flap.rotation.x += (0 - flap.rotation.x) * Math.min(1, dt * 3);
        return true;
      },
    });
  });

  const panel = document.createElement('div');
  panel.id = 'acPanel';
  panel.className = 'rose-ui';
  panel.innerHTML = `
    <div class="acbox">
      <div class="acread"><b id="acRoom">78°</b><span id="acSet">set 72°</span></div>
      <div class="row" id="acRows"></div>
      <p id="acNote"></p>
      <button type="button" id="acClose">Close</button>
    </div>`;
  document.body.appendChild(panel);
  let openId = null;

  function row(label, value, fn) {
    const b = document.createElement('button');
    b.type = 'button';
    b.innerHTML = `<small>${label}</small>${value}`;
    b.addEventListener('click', e => { e.stopPropagation(); fn(); paint(); });
    return b;
  }
  function paint() {
    const u = units[openId]; if (!u) return;
    const s = u.state;
    panel.querySelector('#acRoom').textContent = Math.round(room.temp) + '°';
    panel.querySelector('#acSet').textContent = 'set ' + s.temp + '°';
    const host = panel.querySelector('#acRows');
    host.innerHTML = '';
    host.appendChild(row('Power', s.power ? 'ON' : 'OFF', () => u.power(!s.power)));
    host.appendChild(row('Temp', s.temp + '°', () => { s.temp = s.temp >= 84 ? 64 : s.temp + 2; }));
    host.appendChild(row('Fan', s.fan, () => { const i = ['low', 'medium', 'high'].indexOf(s.fan); s.fan = ['low', 'medium', 'high'][(i + 1) % 3]; u.setHum(); }));
    host.appendChild(row('Mode', s.mode, () => { s.mode = { cool: 'fan', fan: 'auto', auto: 'cool' }[s.mode]; u.setHum(); }));
    host.appendChild(row('Swing', s.swing ? 'ON' : 'OFF', () => { s.swing = !s.swing; }));
    const sleepLabel = s.sleep ? s.sleep + ' min' : 'off';
    host.appendChild(row('Sleep', sleepLabel, () => {
      const opts = [0, 15, 30, 60, 120];
      s.sleep = opts[(opts.indexOf(s.sleep) + 1) % opts.length];
      s.sleepLeft = s.sleep * 60;
    }));
    panel.querySelector('#acNote').textContent = room.windows
      ? 'A window is open, so the unit is working against the evening air.'
      : 'Evening air outside is ' + room.outside + '°. The number on the glass is the room.';
  }
  function open(id) { openId = id; panel.style.display = 'block'; paint(); }
  panel.querySelector('#acClose').addEventListener('click', e => { e.stopPropagation(); panel.style.display = 'none'; openId = null; });
  panel.addEventListener('pointerdown', e => e.stopPropagation());

  ctx.anims.push({
    update(dt) {
      let cool = 0;
      Object.values(units).forEach(u => {
        const s = u.state;
        if (s.power && s.sleep) {
          s.sleepLeft -= dt;
          if (s.sleepLeft <= 0) { s.sleep = 0; u.power(false); }
        }
        if (!s.power) return;
        if (s.mode === 'fan') return;
        const rate = (s.fan === 'high' ? 0.35 : s.fan === 'medium' ? 0.22 : 0.12) * (s.mode === 'auto' && room.temp < s.temp + 1 ? 0.2 : 1);
        cool += rate;
      });
      const leak = 0.04 + room.windows * 0.12;
      room.temp += (room.outside - room.temp) * leak * dt;
      room.temp += (Math.min(...Object.values(units).map(u => u.state.power && u.state.mode !== 'fan' ? u.state.temp : room.temp)) - room.temp) * cool * dt;
      if (openId && panel.style.display === 'block') {
        panel.querySelector('#acRoom').textContent = Math.round(room.temp) + '°';
      }
      return true;
    },
  });
  ctx.roomAir = room;
  return room;
}

function windows(ctx, THREE, room) {
  ['Window_1', 'Window_2', 'Window_3', 'Window_4'].forEach(name => {
    const node = ctx.byName(name);
    if (!node) return;
    const center = node.worldToLocal(new THREE.Vector3(0, 1.3, 0));
    const ax = Math.abs(center.x) >= Math.abs(center.z) ? 'x' : 'z';
    const sign = Math.sign(center[ax] || 1);
    const wide = name === 'Window_4';
    const w = wide ? 1.7 : 0.82;
    const sash = new THREE.Group();
    const frame = box(THREE, ax === 'x' ? 0.04 : w, 0.9, ax === 'x' ? w : 0.04, 0x6b4a2e, { roughness: 0.7 });
    sash.add(frame);
    const pane = new THREE.Mesh(
      new THREE.PlaneGeometry(ax === 'x' ? 0.02 : w * 0.86, 0.78),
      new THREE.MeshStandardMaterial({ color: 0x9ec9e8, transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.1 }),
    );
    if (ax === 'z') pane.rotation.y = Math.PI / 2;
    sash.add(pane);
    sash.position.set(ax === 'x' ? sign * 0.08 : 0, 1.15, ax === 'z' ? sign * 0.08 : 0);
    node.add(sash);
    sash.traverse(o => { if (o.isMesh) ctx.pickables.push(o); });
    let open = false;
    const home = sash.position.y;
    ctx.register('sash_' + name, {
      kind: 'window', label: name.replace('_', ' '), node: sash,
      isOn: () => open,
      state: () => open ? 'open' : 'shut',
      verb: () => open ? 'Close the window' : 'Open the window',
      toggle() {
        open = !open;
        room.windows += open ? 1 : -1;
        const from = sash.position.y;
        const to = open ? home + 0.42 : home;
        ctx.tween(1.1, e => { sash.position.y = from + (to - from) * e; });
        ctx.click && ctx.click(0.12);
        syncMoon(ctx, room);
        ctx.emit('window', { id: name, open });
      },
    });
  });
}

function syncMoon(ctx, room) {
  if (ctx.moon) ctx.moon.intensity = 0.25 + Math.min(4, room.windows) * 0.07;
}

function fans(ctx, THREE, room) {
  upgradeFan(ctx, THREE, ctx.things.fan, 'fan', 'Living room fan');
  const table = ctx.byName('Domino_table');
  if (!table) return;
  const p = new THREE.Vector3();
  table.getWorldPosition(p);
  const fan = buildFan(ctx, THREE, 'Over the domino table');
  fan.position.set(p.x, 2.6, p.z);
  ctx.scene.add(fan);
  fan.traverse(o => { if (o.isMesh) ctx.pickables.push(o); });
  const state = { speed: 'off', light: false };
  wireFan(ctx, THREE, 'fan2', 'Domino table fan', fan, fan.getObjectByName('blades'), fan.userData.bulbs, state);
}

function upgradeFan(ctx, THREE, thing, id, label) {
  if (!thing) return;
  const state = { speed: 'off', light: false };
  const bulbs = addBulbs(ctx, THREE, thing.node, -0.5);
  thing.node.traverse(o => {
    if (!o.isMesh) return;
    const n = (o.material && o.material.name) || '';
    if (/Frosted/.test(n)) {
      o.material = o.material.clone();
      o.material.emissive = new THREE.Color(0xffe0b0);
      o.material.emissiveIntensity = 0;
      bulbs.push(o);
    }
  });
  thing.target = () => FAN_RATE[state.speed];
  thing.label = label;
  thing.isOn = () => state.speed !== 'off';
  thing.state = () => state.speed + (state.light ? ' · light' : '');
  thing.verb = () => state.speed === 'off' ? 'Low' : state.speed === 'low' ? 'Medium' : state.speed === 'medium' ? 'High' : 'Turn off';
  thing.toggle = (source) => {
    if (source === 'api' || source === 'postMessage') state.speed = state.speed === 'off' ? 'medium' : 'off';
    else { cycle(state); ctx.click && ctx.click(); }
    breeze(ctx, id, state.speed);
  };
  ctx.register(id + 'Light', {
    kind: 'fan-light', label: label + ' light', node: bulbs.kit,
    isOn: () => state.light,
    state: () => state.light ? 'on' : 'off',
    verb: () => state.light ? 'Light off' : 'Light on',
    toggle() { state.light = !state.light; bulbs.forEach(b => { if (b.material) b.material.emissiveIntensity = state.light ? 2.2 : 0; }); ctx.click && ctx.click(); },
  });
  ctx.fanState = ctx.fanState || {};
  ctx.fanState[id] = state;
}

function cycle(state) {
  const i = SPEEDS.indexOf(state.speed);
  state.speed = SPEEDS[(i + 1) % SPEEDS.length];
}

const breezes = {};
function breeze(ctx, id, speed) {
  const gain = FAN_RATE[speed] ? (speed === 'high' ? 0.05 : speed === 'medium' ? 0.035 : 0.02) : 0;
  if (!breezes[id] && gain && ctx.isSoundOn()) breezes[id] = ctx.loopNoise(180, gain, true, 'lowpass');
  else if (breezes[id] && !gain) { breezes[id].stop(); breezes[id] = null; }
  else if (breezes[id] && breezes[id].g) breezes[id].g.gain.linearRampToValueAtTime(gain, ctx.audio().currentTime + 0.3);
}

function addBulbs(ctx, THREE, parent, y) {
  const kit = new THREE.Group();
  kit.position.y = y;
  parent.add(kit);
  const bulbs = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const holder = new THREE.Group();
    holder.position.set(Math.cos(a) * 0.16, 0, Math.sin(a) * 0.16);
    const shade = cyl(THREE, 0.045, 0.03, 0.05, 0xf4efe4, { roughness: 0.4, emissive: 0xffe0b0, emissiveIntensity: 0 });
    shade.material = shade.material.clone();
    holder.add(shade);
    const bulb = box(THREE, 0.02, 0.03, 0.02, 0xfff4d2, { emissive: 0xffe2b0, emissiveIntensity: 0, roughness: 0.3 });
    bulb.material = bulb.material.clone();
    bulb.position.y = -0.03;
    holder.add(bulb);
    kit.add(holder);
    bulbs.push(shade, bulb);
  }
  kit.traverse(o => { if (o.isMesh) ctx.pickables.push(o); });
  bulbs.kit = kit;
  return bulbs;
}

function buildFan(ctx, THREE, label) {
  const g = new THREE.Group();
  g.name = 'Fan2';
  add(g, cyl(THREE, 0.015, 0.015, 0.28, 0xc6a15a, { metalness: 0.65, roughness: 0.3, seg: 8 }), 0, -0.14, 0);
  const motor = cyl(THREE, 0.07, 0.07, 0.06, 0x6a5a40, { metalness: 0.4, roughness: 0.45, seg: 12 });
  motor.position.y = -0.32;
  g.add(motor);
  const blades = new THREE.Group();
  blades.name = 'blades';
  blades.position.y = -0.32;
  for (let i = 0; i < 4; i++) {
    const b = box(THREE, 0.42, 0.012, 0.09, 0x4a3020, { roughness: 0.6 });
    b.position.x = 0.24;
    const wrap = new THREE.Group();
    wrap.rotation.y = (i / 4) * Math.PI * 2;
    wrap.add(b);
    blades.add(wrap);
  }
  g.add(blades);
  g.userData.bulbs = addBulbs(ctx, THREE, g, -0.42);
  g.userData.label = label;
  return g;
}

function wireFan(ctx, THREE, id, label, node, blades, bulbs, state) {
  let spin = 0;
  ctx.anims.push({
    update(dt) {
      const target = FAN_RATE[state.speed];
      spin += (target - spin) * Math.min(1, dt * 0.8);
      if (spin > 0.01 && blades) blades.rotation.y += spin * dt;
      return true;
    },
  });
  ctx.register(id, {
    kind: 'fan', label, node,
    isOn: () => state.speed !== 'off',
    state: () => state.speed + (state.light ? ' · light' : ''),
    verb: () => state.speed === 'off' ? 'Low' : state.speed === 'low' ? 'Medium' : state.speed === 'medium' ? 'High' : 'Turn off',
    toggle(source) {
      if (source === 'api' || source === 'postMessage') state.speed = state.speed === 'off' ? 'medium' : 'off';
      else cycle(state);
      breeze(ctx, id, state.speed);
      ctx.click && ctx.click();
    },
  });
  ctx.register(id + 'Light', {
    kind: 'fan-light', label: label + ' light', node: bulbs.kit,
    isOn: () => state.light,
    state: () => state.light ? 'on' : 'off',
    verb: () => state.light ? 'Light off' : 'Light on',
    toggle() {
      state.light = !state.light;
      bulbs.forEach(b => { b.material.emissiveIntensity = state.light ? 2.4 : 0; });
      ctx.click && ctx.click();
    },
  });
  ctx.fanState = ctx.fanState || {};
  ctx.fanState[id] = state;
}
