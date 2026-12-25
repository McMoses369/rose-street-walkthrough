// Grandpa's computer: a retro desktop drawn on a canvas that is the monitor's screen in the 3D room.
// Your real mouse and keyboard drive it (main.js maps the pointer onto the screen glass).
// Everything here is original: the OS look is "late-90s generic", the websites are made up and work offline.
import { THREE, canvas } from './kit.js';

export const PCW = 1024, PCH = 768;
const TB = 34;                         // taskbar height
const UI = '14px Tahoma, Verdana, "Segoe UI", sans-serif', UIB = 'bold 14px Tahoma, Verdana, "Segoe UI", sans-serif', MONO = '15px "Courier New", Courier, monospace';
const store = { get(k, d) { try { const v = localStorage.getItem('clement-pc:' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('clement-pc:' + k, JSON.stringify(v)); } catch (e) {} } };

// ------------------------------------------------------------ wallpaper: a painted mountain lake at golden hour (generated, not a photo)
function paintWallpaper() {
  const c = canvas(PCW, PCH), g = c.getContext('2d'), W = PCW, H = PCH, horizon = H * .58;
  const sky = g.createLinearGradient(0, 0, 0, horizon); sky.addColorStop(0, '#1d3f78'); sky.addColorStop(.45, '#4f86c2'); sky.addColorStop(.8, '#f2c38a'); sky.addColorStop(1, '#f6dfb4'); g.fillStyle = sky; g.fillRect(0, 0, W, horizon);
  const sun = g.createRadialGradient(W * .68, horizon * .82, 4, W * .68, horizon * .82, 260); sun.addColorStop(0, 'rgba(255,250,225,1)'); sun.addColorStop(.08, 'rgba(255,236,190,.9)'); sun.addColorStop(1, 'rgba(255,220,160,0)'); g.fillStyle = sun; g.fillRect(0, 0, W, horizon);
  // soft clouds
  for (let i = 0; i < 18; i++) { const x = Math.random() * W, y = 40 + Math.random() * horizon * .5, r = 30 + Math.random() * 70; const cg = g.createRadialGradient(x, y, 2, x, y, r); cg.addColorStop(0, 'rgba(255,240,225,.35)'); cg.addColorStop(1, 'rgba(255,240,225,0)'); g.fillStyle = cg; g.beginPath(); g.ellipse(x, y, r * 2.2, r * .5, 0, 0, 7); g.fill(); }
  // mountain ranges, far to near. Ridges by 1D midpoint displacement (seeded), so they read as real peaks.
  let sd = 7; const rand = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const ridge = (base, amp, seed, rough, peaks) => { sd = seed; const n = 257, h = new Float32Array(n); h[0] = rand() * .4; h[n - 1] = rand() * .4;
    for (let step = n - 1, a = 1; step > 1; step >>= 1, a *= rough) for (let i = step >> 1; i < n; i += step) h[i] = (h[i - (step >> 1)] + h[i + (step >> 1)]) / 2 + (rand() - .4) * a;
    for (const [px, pw, ph] of peaks) for (let i = 0; i < n; i++) h[i] += ph * Math.max(0, 1 - Math.abs(i / (n - 1) - px) / pw);
    let mn = Infinity, mx = -Infinity; for (const v of h) { mn = Math.min(mn, v); mx = Math.max(mx, v); }
    const pts = []; for (let x = 0; x <= W; x += 2) { const f = x / W * (n - 1), i = Math.min(n - 2, f | 0), t = f - i; pts.push([x, base - ((h[i] * (1 - t) + h[i + 1] * t) - mn) / (mx - mn) * amp]); } return pts; };
  const ranges = [{ base: horizon + 6, amp: 210, seed: 11, rough: .56, peaks: [[.3, .18, .5], [.62, .14, .35]], col: ['#a7b6d2', '#c9d3e6'], snow: .55, haze: .5 },
    { base: horizon + 10, amp: 170, seed: 23, rough: .55, peaks: [[.12, .16, .45], [.78, .2, .6]], col: ['#6c83a8', '#8ea3c4'], snow: .4, haze: .28 },
    { base: horizon + 14, amp: 95, seed: 37, rough: .6, peaks: [[.45, .25, .3]], col: ['#3b5273', '#516a8a'], snow: .18, haze: .08 }];
  for (const r of ranges) { const pts = ridge(r.base, r.amp, r.seed, r.rough, r.peaks); const top = Math.min(...pts.map(p => p[1]));
    const shape = () => { g.beginPath(); g.moveTo(0, r.base); pts.forEach(p => g.lineTo(p[0], p[1])); g.lineTo(W, r.base); g.closePath(); };
    const gr = g.createLinearGradient(0, top, 0, r.base); gr.addColorStop(0, r.col[1]); gr.addColorStop(1, r.col[0]); g.fillStyle = gr; shape(); g.fill();
    g.save(); shape(); g.clip();
    // snow: one smooth sheet hanging from the ridge above the snow line, ragged lower edge
    const snowY = top + (r.base - top) * r.snow; sd = r.seed * 3; let jag = 0; const dep = pts.map(([, y]) => { jag += (rand() - .5) * 4; jag *= .93; return y < snowY ? Math.max(0, (snowY - y) * .6 + 4 + jag * 3) : 0; });
    for (let pass = 0; pass < 3; pass++) for (let i = 1; i < dep.length - 1; i++) dep[i] = (dep[i - 1] + dep[i] * 2 + dep[i + 1]) / 4;
    g.fillStyle = 'rgba(246,244,240,.96)'; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); for (let i = pts.length - 1; i >= 0; i--) g.lineTo(pts[i][0], pts[i][1] + dep[i]); g.closePath(); g.fill();
    // light from the right (the sun): faces sloping toward it warm and bright, the others cool and shadowed
    for (let i = 6; i < pts.length - 6; i++) { const [x, y] = pts[i], sl = (pts[i + 6][1] - pts[i - 6][1]) / 24; const k = Math.max(-1, Math.min(1, sl * 1.5));
      g.fillStyle = k < 0 ? `rgba(255,232,200,${-k * .14})` : `rgba(40,56,100,${k * .26})`; g.fillRect(x, y, 2, (r.base - y)); }
    g.fillStyle = `rgba(240,226,206,${r.haze})`; const hz = g.createLinearGradient(0, r.base - 60, 0, r.base); hz.addColorStop(0, 'rgba(240,226,206,0)'); hz.addColorStop(1, `rgba(240,226,206,${r.haze})`); g.fillStyle = hz; g.fillRect(0, r.base - 60, W, 60); g.restore(); }
  // pine forest silhouette along the shore
  for (let x = -10; x < W + 10; x += 6 + Math.random() * 7) { const h = 22 + Math.random() * 46, y = horizon + 18; g.fillStyle = Math.random() < .5 ? '#1f3326' : '#243b2c'; g.beginPath(); g.moveTo(x, y - h); g.lineTo(x - h * .22, y); g.lineTo(x + h * .22, y); g.closePath(); g.fill(); }
  g.fillStyle = '#1b2c22'; g.fillRect(0, horizon + 16, W, 6);
  // lake: mirrored sky + mountains, darkened, with ripples
  g.save(); g.translate(0, (horizon + 22) * 2); g.scale(1, -1); g.globalAlpha = .55; g.drawImage(c, 0, 0, W, horizon + 22, 0, 0, W, horizon + 22); g.restore(); g.globalAlpha = 1;
  const lake = g.createLinearGradient(0, horizon + 22, 0, H); lake.addColorStop(0, 'rgba(20,40,70,.25)'); lake.addColorStop(1, 'rgba(8,22,40,.8)'); g.fillStyle = lake; g.fillRect(0, horizon + 22, W, H - horizon - 22);
  g.strokeStyle = 'rgba(255,240,210,.18)'; for (let i = 0; i < 260; i++) { const y = horizon + 26 + Math.pow(Math.random(), 1.6) * (H - horizon - 26), w = 6 + (y - horizon) * .12 * Math.random(); g.lineWidth = 1; g.beginPath(); g.moveTo(Math.random() * W, y); g.lineTo(Math.random() * W + w, y); g.stroke(); }
  const glint = g.createLinearGradient(W * .68 - 40, 0, W * .68 + 40, 0); glint.addColorStop(0, 'rgba(255,230,170,0)'); glint.addColorStop(.5, 'rgba(255,230,170,.35)'); glint.addColorStop(1, 'rgba(255,230,170,0)'); g.fillStyle = glint; g.fillRect(W * .68 - 40, horizon + 22, 80, H - horizon);
  return c;
}

// ------------------------------------------------------------ little drawing kit (classic bevelled grey UI)
const C = { face: '#d4d0c8', light: '#ffffff', shadow: '#808080', dark: '#404040', text: '#000000', sel: '#0a246a', title0: '#0a246a', title1: '#a6caf0', titleIn0: '#808080', titleIn1: '#c0c0c0', desk: '#3a6ea5' };
function bevel(g, x, y, w, h, up = true) { g.fillStyle = up ? C.light : C.dark; g.fillRect(x, y, w, 1); g.fillRect(x, y, 1, h); g.fillStyle = up ? C.dark : C.light; g.fillRect(x, y + h - 1, w, 1); g.fillRect(x + w - 1, y, 1, h);
  g.fillStyle = up ? '#f0f0f0' : C.shadow; g.fillRect(x + 1, y + 1, w - 2, 1); g.fillRect(x + 1, y + 1, 1, h - 2); g.fillStyle = up ? C.shadow : '#f0f0f0'; g.fillRect(x + 1, y + h - 2, w - 2, 1); g.fillRect(x + w - 2, y + 1, 1, h - 2); }
function button(g, x, y, w, h, label, down = false, font = UI) { g.fillStyle = C.face; g.fillRect(x, y, w, h); bevel(g, x, y, w, h, !down); g.fillStyle = C.text; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, x + w / 2 + (down ? 1 : 0), y + h / 2 + (down ? 1 : 0)); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; }
function field(g, x, y, w, h, bg = '#fff') { g.fillStyle = bg; g.fillRect(x, y, w, h); bevel(g, x, y, w, h, false); }
const inR = (px, py, r) => px >= r[0] && py >= r[1] && px < r[0] + r[2] && py < r[1] + r[3];
function wrapText(g, text, maxW) { const out = []; for (const para of String(text).split('\n')) { let line = ''; for (const w of para.split(' ')) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; } out.push(line); } return out; }

// icons (16-bit-ish, drawn)
function icon(g, kind, x, y, s = 32) { g.save(); g.translate(x, y); g.scale(s / 32, s / 32);
  const r = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(a, b, w, h); };
  if (kind === 'computer') { r('#c8c2b0', 3, 2, 26, 20); r('#202830', 6, 5, 20, 13); r('#3a8fd8', 7, 6, 18, 11); r('#c8c2b0', 10, 22, 12, 3); r('#a8a290', 4, 25, 24, 5); r('#606060', 6, 27, 18, 1); }
  else if (kind === 'browser') { const gr = g.createRadialGradient(13, 12, 2, 16, 16, 15); gr.addColorStop(0, '#a8e0ff'); gr.addColorStop(1, '#1a5fb4'); g.fillStyle = gr; g.beginPath(); g.arc(16, 16, 14, 0, 7); g.fill(); g.fillStyle = '#3fae49'; g.beginPath(); g.ellipse(11, 12, 6, 4, .5, 0, 7); g.fill(); g.beginPath(); g.ellipse(21, 21, 5, 6, -.3, 0, 7); g.fill(); g.strokeStyle = '#f5c518'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(16, 16, 16, 6, -.4, 0, 7); g.stroke(); }
  else if (kind === 'notepad') { r('#fff', 6, 3, 20, 26); r('#4a6fd8', 6, 3, 20, 4); g.fillStyle = '#9aa'; for (let i = 0; i < 6; i++) r('#9aa', 9, 11 + i * 3, 14, 1); r('#555', 6, 28, 20, 1); }
  else if (kind === 'paint') { g.fillStyle = '#e8d6a8'; g.beginPath(); g.ellipse(16, 17, 14, 11, 0, 0, 7); g.fill(); for (const [c, a, b] of [['#d22', 9, 12], ['#2a2', 15, 9], ['#22d', 21, 12], ['#ee2', 20, 19]]) { g.fillStyle = c; g.beginPath(); g.arc(a, b, 2.6, 0, 7); g.fill(); } r('#704010', 4, 22, 10, 3); }
  else if (kind === 'mines') { g.fillStyle = '#111'; g.beginPath(); g.arc(16, 17, 9, 0, 7); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 2; for (let a = 0; a < 4; a++) { g.beginPath(); g.moveTo(16 + Math.cos(a * .785) * 13, 17 + Math.sin(a * .785) * 13); g.lineTo(16 - Math.cos(a * .785) * 13, 17 - Math.sin(a * .785) * 13); g.stroke(); } r('#fff', 12, 13, 3, 3); }
  else if (kind === 'bin') { r('#c8d0d8', 8, 7, 16, 21); r('#8890a0', 7, 5, 18, 3); for (let i = 0; i < 3; i++) r('#8890a0', 11 + i * 4, 10, 1, 15); }
  else if (kind === 'folder') { r('#e8c45a', 3, 9, 26, 18); r('#d4a830', 3, 7, 11, 4); r('#f6d878', 3, 12, 26, 15); }
  else if (kind === 'nova') { g.fillStyle = '#1a0f2e'; g.beginPath(); g.arc(16, 16, 14, 0, 7); g.fill(); g.strokeStyle = '#d4af37'; g.lineWidth = 2; g.beginPath(); g.arc(16, 16, 10, 0, 7); g.stroke(); g.fillStyle = '#b388ff'; g.font = 'bold 11px sans-serif'; g.textAlign = 'center'; g.fillText('369', 16, 20); g.textAlign = 'left'; }
  else if (kind === 'start') { for (const [c, a, b] of [['#e0482c', 4, 4], ['#3aa53a', 17, 4], ['#2c6ed8', 4, 17], ['#f0b818', 17, 17]]) { g.fillStyle = c; g.beginPath(); g.arc(a + 5.5, b + 5.5, 5.5, 0, 7); g.fill(); } }
  g.restore(); }

// ------------------------------------------------------------ the offline "internet" (all made up, all local)
const SITES = {
  'home.bayoulink': { title: 'BayouLink Portal', bg: '#ffffff', blocks: [
    { t: 'banner', text: 'BAYOULINK', sub: 'your home on the information superhighway', c0: '#14287a', c1: '#5a7bd8' },
    { t: 'search' },
    { t: 'h2', text: 'Today on the Web' },
    { t: 'links', items: [['Grandpa\'s Family Homepage', 'clements.family'], ['Lake Charles Fishin\' Hole', 'fishinhole.net'], ['Grandma\'s Recipe Box', 'recipebox.org'], ['The Arcade Zone (play Snake!)', 'arcade.zone'], ['Gulf Coast Weather Desk', 'weather.gulf'], ['N.O.V.A. 369, coming soon', 'nova369.ai']] },
    { t: 'h2', text: 'Headlines' },
    { t: 'list', items: ['Local fair returns this weekend with a crawfish boil and a Ferris wheel', 'How to keep your tomatoes happy in the Louisiana heat', 'Ten tips for a faster dial-up connection (number 7 will shock you)'] },
    { t: 'hr' }, { t: 'small', text: 'Best viewed at 1024x768. This internet is pretend and lives on this computer.' }] },
  'clements.family': { title: 'The 1013 Clements Family Homepage', bg: '#fffbe8', tile: 'stars', blocks: [
    { t: 'marquee', text: '*** WELCOME TO OUR HOMEPAGE *** Thanks for stopping by! *** Sign the guestbook below! ***', color: '#b00020' },
    { t: 'h1', text: 'Welcome to 1013 Clements Street!', color: '#1a4a32', align: 'center' },
    { t: 'house' },
    { t: 'p', text: 'Howdy! This is our little corner of the Web. The house has a big porch, a picket fence out front and the best oak trees on the block. Pull up a rocking chair and stay a while.' },
    { t: 'construction' },
    { t: 'h2', text: 'Family News' },
    { t: 'list', items: ['The tomatoes came in early this year.', 'Painted the porch floor green again.', 'The grandkids built a whole city in the computer. Ask them about it!'] },
    { t: 'counter' },
    { t: 'h2', text: 'Guestbook' }, { t: 'guestbook' },
    { t: 'small', text: 'Made with love and a 56k modem. Last updated: today.' }] },
  'fishinhole.net': { title: 'Lake Charles Fishin\' Hole', bg: '#eaf4ff', blocks: [
    { t: 'banner', text: 'FISHIN\' HOLE', sub: 'tall tales and real tips since 1998', c0: '#0b4a6f', c1: '#3aa0c8' },
    { t: 'h2', text: 'Bait Board' },
    { t: 'table', rows: [['Fish', 'Try this', 'When'], ['Speckled trout', 'Live shrimp under a popping cork', 'Early morning'], ['Redfish', 'Cracked crab or cut mullet', 'Falling tide'], ['Catfish', 'Chicken liver or stink bait', 'After dark'], ['Bass', 'Plastic worm, slow and easy', 'Cloudy days']] },
    { t: 'h2', text: 'Tip of the Week' }, { t: 'p', text: 'Keep your line wet and your cooler cold. Check the state rules for size and bag limits before you keep anything.' },
    { t: 'fish' }] },
  'recipebox.org': { title: 'Grandma\'s Recipe Box', bg: '#fff4f0', blocks: [
    { t: 'h1', text: 'Chicken & Sausage Gumbo', color: '#7a2a1a', align: 'center' },
    { t: 'p', text: 'Serves a crowd. First you make a roux. Stir and don\'t walk away!' },
    { t: 'h2', text: 'You will need' },
    { t: 'list', items: ['1 cup flour + 1 cup oil (for the roux)', 'The trinity: 1 onion, 1 bell pepper, 2 ribs celery', '4 cloves garlic', '1 lb smoked sausage, sliced', '1 chicken, cut up (or thighs)', '2 quarts chicken stock', 'Bay leaves, thyme, cayenne, salt, pepper', 'Green onions, parsley, rice for serving'] },
    { t: 'h2', text: 'Steps' },
    { t: 'list', num: true, items: ['Cook the roux low and slow until it\'s the colour of chocolate.', 'Stir in the trinity and garlic, cook till soft.', 'Brown the sausage and chicken, add to the pot.', 'Pour in the stock and seasonings, simmer at least an hour.', 'Skim the fat, add green onions and parsley, serve over rice.'] }] },
  'arcade.zone': { title: 'The Arcade Zone', bg: '#000000', fg: '#33ff66', blocks: [
    { t: 'h1', text: 'THE ARCADE ZONE', color: '#ff33cc', align: 'center' },
    { t: 'blink', text: '>>> INSERT COIN <<<', color: '#ffff33' },
    { t: 'p', text: 'Click the game, then use the arrow keys. Eat the dots, don\'t bite your tail.', color: '#33ff66' },
    { t: 'snake' },
    { t: 'p', text: 'High score is saved on this computer.', color: '#33ff66' }] },
  'weather.gulf': { title: 'Gulf Coast Weather Desk', bg: '#f0f6fa', blocks: [
    { t: 'banner', text: 'WEATHER DESK', sub: 'Gulf Coast edition', c0: '#245a8a', c1: '#7fb6e0' },
    { t: 'p', text: 'This page is a demo and is not connected to a real weather service, so it shows no forecast. Look out the front window instead!' },
    { t: 'sun' }] },
  'nova369.ai': { title: 'N.O.V.A. 369', bg: '#0d0618', fg: '#e8dcff', blocks: [
    { t: 'h1', text: 'N.O.V.A. 369', color: '#d4af37', align: 'center' },
    { t: 'p', text: 'PROTECT. BUILD. CREATE.', color: '#b388ff' },
    { t: 'p', text: 'Under construction. This page will connect to the real command centre one day.', color: '#e8dcff' }] },
};
const HOME = 'home.bayoulink';

// ------------------------------------------------------------ PC
export function createPC({ sfx = {}, onExit = () => {} } = {}) {
  const cv = canvas(PCW, PCH), g = cv.getContext('2d'), wall = paintWallpaper();
  const texture = new THREE.CanvasTexture(cv); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8; texture.generateMipmaps = true;
  const screenMat = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false, color: 0xe8e8e8 });
  const S = { power: 'off', t: 0, bootT: 0, wins: [], focus: null, start: false, mx: PCW / 2, my: PCH / 2, active: false, idle: 0, drag: null, lastClick: { t: 0, x: 0, y: 0 }, cursor: 'arrow', dirty: true, nextId: 1, selIcon: -1 };
  const click = () => sfx.click && sfx.click();

  // ---------- apps
  const APPS = {
    browser: { title: 'BayouLink Navigator', icon: 'browser', w: 760, h: 560, make: () => browserApp() },
    notepad: { title: 'Notepad', icon: 'notepad', w: 560, h: 420, make: () => notepadApp() },
    paint: { title: 'Paint', icon: 'paint', w: 640, h: 500, make: () => paintApp() },
    mines: { title: 'Mines', icon: 'mines', w: 9 * 26 + 28, h: 9 * 26 + 118, make: () => minesApp() },
    computer: { title: 'My Computer', icon: 'computer', w: 460, h: 320, make: () => computerApp() },
    bin: { title: 'Recycle Bin', icon: 'bin', w: 380, h: 260, make: () => ({ draw(g, w, h) { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#000'; g.font = UI; g.fillText('The Recycle Bin is empty.', 16, 30); } }) },
  };
  const DESK = [['computer', 'My Computer'], ['browser', 'Web Browser'], ['notepad', 'Notepad'], ['paint', 'Paint'], ['mines', 'Mines'], ['bin', 'Recycle Bin']];
  function open(kind, arg) { if (S.power !== 'on') return; let w = S.wins.find(x => x.kind === kind && kind !== 'browser'); if (w) { w.min = false; focus(w); return w; }
    const A = APPS[kind]; const n = S.wins.length; w = { id: S.nextId++, kind, title: A.title, icon: A.icon, x: 120 + n * 26, y: 40 + n * 22, w: A.w, h: A.h, min: false, max: false, app: A.make(arg) };
    w.x = Math.min(w.x, PCW - w.w - 10); w.y = Math.min(w.y, PCH - TB - w.h - 10); S.wins.push(w); focus(w); click(); return w; }
  function focus(w) { S.focus = w; if (w) { S.wins = S.wins.filter(x => x !== w); S.wins.push(w); } S.dirty = true; }
  function close(w) { w.app.onClose && w.app.onClose(); S.wins = S.wins.filter(x => x !== w); S.focus = S.wins.filter(x => !x.min).slice(-1)[0] || null; S.dirty = true; click(); }
  const rect = w => w.max ? [0, 0, PCW, PCH - TB] : [w.x, w.y, w.w, w.h];
  const client = w => { const [x, y, ww, hh] = rect(w); return [x + 4, y + 30, ww - 8, hh - 34]; };

  // ---------- text field helper
  function TextBox(v = '', multi = false) { return { v, c: v.length, multi,
      key(e) { const k = e.key; if (k === 'Backspace') { if (this.c > 0) { this.v = this.v.slice(0, this.c - 1) + this.v.slice(this.c); this.c--; } }
        else if (k === 'Delete') this.v = this.v.slice(0, this.c) + this.v.slice(this.c + 1);
        else if (k === 'ArrowLeft') this.c = Math.max(0, this.c - 1); else if (k === 'ArrowRight') this.c = Math.min(this.v.length, this.c + 1);
        else if (k === 'Home') this.c = this.multi ? this.v.lastIndexOf('\n', this.c - 1) + 1 : 0; else if (k === 'End') { const e2 = this.v.indexOf('\n', this.c); this.c = this.multi && e2 >= 0 ? e2 : this.v.length; }
        else if (this.multi && (k === 'ArrowUp' || k === 'ArrowDown')) { const ls = this.v.lastIndexOf('\n', this.c - 1) + 1, col = this.c - ls; if (k === 'ArrowUp') { if (ls === 0) return true; const ps = this.v.lastIndexOf('\n', ls - 2) + 1; this.c = Math.min(ps + col, ls - 1); } else { const ne = this.v.indexOf('\n', this.c); if (ne < 0) return true; const ne2 = this.v.indexOf('\n', ne + 1); this.c = Math.min(ne + 1 + col, ne2 < 0 ? this.v.length : ne2); } }
        else if (k === 'Enter' && this.multi) { this.ins('\n'); } else if (k === 'Tab' && this.multi) { this.ins('    '); }
        else if (k.length === 1 && !e.ctrlKey && !e.metaKey) this.ins(k); else return false; return true; },
      ins(t) { this.v = this.v.slice(0, this.c) + t + this.v.slice(this.c); this.c += t.length; } }; }

  // ---------- browser
  function browserApp() {
    const B = { url: HOME, hist: [HOME], hi: 0, scroll: 0, addr: TextBox(HOME), addrFocus: false, links: [], contentH: 0, snake: null, gbName: TextBox(''), gbMsg: TextBox(''), gbFocus: null, searchBox: TextBox(''), searchFocus: false, err: null, lastLayout: null };
    const visits = store.get('visits', 1012); store.set('visits', visits + 1);
    function go(u, push = true) { u = String(u || '').trim().replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/$/, '').toLowerCase(); if (!u) return;
      B.url = u; B.addr = TextBox(u); B.scroll = 0; B.err = SITES[u] ? null : u; if (push) { B.hist = B.hist.slice(0, B.hi + 1); B.hist.push(u); B.hi = B.hist.length - 1; } S.dirty = true; click(); }
    function layout(g, w) {   // returns draw list + links, given content width
      const site = SITES[B.url], out = [], links = []; let y = 14; const pad = 18, cw = w - pad * 2, fg = (site && site.fg) || '#000';
      const text = (str, font, color, x, yy, align = 'left') => out.push({ k: 't', str, font, color, x, y: yy, align });
      if (!site) { text('The page cannot be displayed', 'bold 20px Tahoma, sans-serif', '#000', pad, y + 20); y += 40;
        for (const l of wrapText((g.font = UI, g), `The page "${B.err}" isn't on this computer's pretend internet. Try one of these:`, cw)) { text(l, UI, '#000', pad, y += 20); }
        y += 10; for (const u of Object.keys(SITES)) { y += 22; text('• ' + u, UI, '#0000ee', pad + 10, y); links.push({ r: [pad + 10, y - 15, 260, 20], href: u }); } return { out, links, h: y + 30 }; }
      for (const b of site.blocks) {
        if (b.t === 'banner') { out.push({ k: 'banner', y, h: 92, b }); y += 104; }
        else if (b.t === 'h1') { g.font = 'bold 26px Georgia, "Times New Roman", serif'; for (const l of wrapText(g, b.text, cw)) { y += 32; text(l, g.font, b.color || fg, b.align === 'center' ? w / 2 : pad, y, b.align); } y += 12; }
        else if (b.t === 'h2') { y += 12; g.font = 'bold 19px Georgia, serif'; text(b.text, g.font, b.color || (site.fg ? fg : '#1a3a6a'), pad, y += 22); out.push({ k: 'line', y: y + 6, x: pad, w: cw, color: '#b0b8c8' }); y += 14; }
        else if (b.t === 'p' || b.t === 'small') { g.font = b.t === 'small' ? '12px Tahoma, sans-serif' : '15px Georgia, serif'; for (const l of wrapText(g, b.text, cw)) text(l, g.font, b.color || (b.t === 'small' ? '#666' : fg), pad, y += b.t === 'small' ? 16 : 21); y += 10; }
        else if (b.t === 'list') { g.font = '15px Georgia, serif'; b.items.forEach((it, i) => { const ls = wrapText(g, it, cw - 30); ls.forEach((l, j) => text((j ? '   ' : b.num ? (i + 1) + '. ' : '•  ') + l, g.font, fg, pad + 8, y += 21)); }); y += 10; }
        else if (b.t === 'links') { g.font = '16px Tahoma, sans-serif'; for (const [label, href] of b.items) { y += 24; text('» ' + label, 'bold 15px Tahoma, sans-serif', '#0000ee', pad + 8, y); links.push({ r: [pad + 8, y - 16, g.measureText('» ' + label).width + 20, 22], href }); out.push({ k: 'uline', x: pad + 22, y: y + 2, w: g.measureText(label).width + 4, color: '#0000ee' }); } y += 12; }
        else if (b.t === 'hr') { out.push({ k: 'line', y: y += 12, x: pad, w: cw, color: '#999' }); y += 6; }
        else if (b.t === 'marquee') { out.push({ k: 'marquee', y, b }); y += 30; }
        else if (b.t === 'blink') { out.push({ k: 'blink', y: y += 30, b, x: w / 2 }); y += 10; }
        else if (b.t === 'counter') { out.push({ k: 'counter', y: y += 12, x: pad, n: visits }); y += 36; }
        else if (b.t === 'construction') { out.push({ k: 'construction', y: y += 8, x: pad, w: cw }); y += 46; }
        else if (b.t === 'table') { out.push({ k: 'table', y: y += 8, x: pad, w: cw, rows: b.rows }); y += b.rows.length * 26 + 12; }
        else if (b.t === 'search') { out.push({ k: 'search', y: y += 6, x: pad, w: cw }); B.searchR = [pad, y, cw - 110, 30]; B.searchBtn = [pad + cw - 100, y, 100, 30]; y += 46; }
        else if (b.t === 'guestbook') { const entries = store.get('guestbook', [{ n: 'Grandma', m: 'Don\'t forget to wipe your feet!' }]); out.push({ k: 'guestbook', y: y += 6, x: pad, w: cw, entries }); B.gbR = { y, x: pad, w: cw }; y += 120 + entries.length * 40; }
        else if (b.t === 'snake') { const sz = Math.min(cw, 420); out.push({ k: 'snake', y: y += 8, x: (w - sz) / 2, s: sz }); B.snakeR = [(w - sz) / 2, y, sz, sz]; y += sz + 10; if (!B.snake) B.snake = newSnake(); }
        else if (['house', 'fish', 'sun'].includes(b.t)) { out.push({ k: b.t, y: y += 8, x: w / 2 }); y += 150; }
      }
      return { out, links, h: y + 30 };
    }
    function newSnake() { return { n: 21, body: [[10, 10], [9, 10], [8, 10]], dir: [1, 0], next: [1, 0], food: [15, 10], t: 0, alive: true, score: 0, best: store.get('snakeBest', 0), on: false }; }
    function stepSnake(sn) { sn.dir = sn.next; const h = [sn.body[0][0] + sn.dir[0], sn.body[0][1] + sn.dir[1]];
      if (h[0] < 0 || h[1] < 0 || h[0] >= sn.n || h[1] >= sn.n || sn.body.some(p => p[0] === h[0] && p[1] === h[1])) { sn.alive = false; if (sn.score > sn.best) { sn.best = sn.score; store.set('snakeBest', sn.best); } sfx.thud && sfx.thud(); return; }
      sn.body.unshift(h); if (h[0] === sn.food[0] && h[1] === sn.food[1]) { sn.score++; click(); do { sn.food = [Math.random() * sn.n | 0, Math.random() * sn.n | 0]; } while (sn.body.some(p => p[0] === sn.food[0] && p[1] === sn.food[1])); } else sn.body.pop(); }
    const bar = { back: [6, 4, 56, 26], fwd: [64, 4, 70, 26], home: [136, 4, 56, 26], reload: [194, 4, 64, 26] };
    return {
      get title() { const s = SITES[B.url]; return (s ? s.title : 'Cannot find server') + ' - BayouLink Navigator'; },
      animated: () => { const s = SITES[B.url]; return !!(s && s.blocks.some(b => ['marquee', 'blink', 'snake', 'counter'].includes(b.t))) || B.addrFocus || !!B.gbFocus || B.searchFocus; },
      text: () => B.addrFocus || !!B.gbFocus || B.searchFocus,
      update(dt) { const sn = B.snake; if (sn && sn.on && sn.alive) { sn.t += dt; while (sn.t > .11) { sn.t -= .11; stepSnake(sn); } } },
      draw(g, w, h, t) {
        g.fillStyle = C.face; g.fillRect(0, 0, w, h);
        for (const [k, r] of Object.entries(bar)) button(g, ...r, { back: '◄ Back', fwd: 'Forward ►', home: 'Home', reload: 'Refresh' }[k], false, '13px Tahoma, sans-serif');
        g.fillStyle = '#000'; g.font = UI; g.fillText('Address', 268, 22); field(g, 330, 5, w - 400, 24); g.save(); g.beginPath(); g.rect(332, 6, w - 404, 22); g.clip(); g.fillStyle = '#000'; g.font = UI; g.fillText('http://' + B.addr.v, 336, 22);
        if (B.addrFocus && (t * 2 | 0) % 2 === 0) { const cx = 336 + g.measureText('http://' + B.addr.v.slice(0, B.addr.c)).width; g.fillRect(cx, 9, 1, 17); } g.restore(); button(g, w - 64, 5, 58, 24, 'Go');
        // bookmarks
        g.fillStyle = C.face; g.fillRect(0, 34, w, 24); g.fillStyle = C.shadow; g.fillRect(0, 34, w, 1); g.font = '12px Tahoma, sans-serif'; let bx = 8; B.bm = [];
        for (const [label, u] of [['Home', HOME], ['Family', 'clements.family'], ['Fishin\'', 'fishinhole.net'], ['Recipes', 'recipebox.org'], ['Arcade', 'arcade.zone'], ['Weather', 'weather.gulf'], ['N.O.V.A.', 'nova369.ai']]) { const tw = g.measureText(label).width + 26; icon(g, 'folder', bx, 37, 16); g.fillStyle = '#000'; g.fillText(label, bx + 19, 51); B.bm.push({ r: [bx, 35, tw, 22], href: u }); bx += tw + 6; }
        // page
        const top = 60, ph = h - top - 22; field(g, 0, top, w, ph + 2); const site = SITES[B.url];
        g.save(); g.beginPath(); g.rect(2, top + 2, w - 20, ph - 2); g.clip();
        g.fillStyle = (site && site.bg) || '#fff'; g.fillRect(2, top + 2, w - 20, ph - 2);
        if (site && site.tile === 'stars') { g.fillStyle = 'rgba(200,170,60,.18)'; for (let i = 0; i < 40; i++) { const sx = (i * 137) % (w - 20), sy = (i * 89) % 600; g.font = '18px serif'; g.fillText('★', sx, top + sy - (B.scroll % 600)); } }
        const L = B.lastLayout = layout(g, w - 20); B.contentH = L.h; B.scroll = Math.max(0, Math.min(B.scroll, Math.max(0, L.h - ph))); B.links = L.links.map(l => ({ r: [l.r[0], l.r[1] + top - B.scroll, l.r[2], l.r[3]], href: l.href }));
        g.translate(0, top - B.scroll);
        for (const d of L.out) drawBlock(g, d, w - 20, t);
        g.restore();
        // scrollbar
        g.fillStyle = '#e8e4dc'; g.fillRect(w - 18, top + 2, 16, ph - 2); const frac = Math.min(1, ph / L.h), th = Math.max(30, (ph - 2) * frac), ty = top + 2 + (ph - 2 - th) * (L.h > ph ? B.scroll / (L.h - ph) : 0); g.fillStyle = C.face; g.fillRect(w - 18, ty, 16, th); bevel(g, w - 18, ty, 16, th);
        // status bar
        g.fillStyle = C.face; g.fillRect(0, h - 20, w, 20); bevel(g, 2, h - 19, w - 4, 18, false); g.fillStyle = '#000'; g.font = '12px Tahoma, sans-serif'; g.fillText(B.hover ? 'http://' + B.hover : 'Done', 8, h - 6); g.fillText('Internet zone (pretend)', w - 170, h - 6);
      },
      pointer(type, x, y, w, h) { B.hover = null; const top = 60;
        const lk = (B.links || []).concat(B.bm || []).find(l => inR(x, y, l.r) && (l.r[1] >= top || l.r[1] < 60)); if (lk && y > 34) { B.hover = lk.href; S.cursor = 'hand'; }
        if (type === 'wheel') { B.scroll += x; return; }
        if (type !== 'down') return;
        B.addrFocus = false; B.gbFocus = null; B.searchFocus = false; if (B.snake) B.snake.on = false;
        if (inR(x, y, bar.back) && B.hi > 0) { B.hi--; go(B.hist[B.hi], false); return; } if (inR(x, y, bar.fwd) && B.hi < B.hist.length - 1) { B.hi++; go(B.hist[B.hi], false); return; }
        if (inR(x, y, bar.home)) { go(HOME); return; } if (inR(x, y, bar.reload)) { go(B.url, false); return; }
        if (inR(x, y, [330, 5, w - 400, 24])) { B.addrFocus = true; B.addr.c = B.addr.v.length; return; } if (inR(x, y, [w - 64, 5, 58, 24])) { go(B.addr.v); return; }
        if (x > w - 18 && y > top) { const ph = h - top - 22; B.scroll = (y - top) / ph * B.contentH - ph / 2; return; }
        if (lk) { go(lk.href); return; }
        const py = y - top + B.scroll;
        if (B.searchR && inR(x, py, B.searchR)) { B.searchFocus = true; return; } if (B.searchBtn && inR(x, py, B.searchBtn)) { search(); return; }
        if (B.snakeR && inR(x, py, B.snakeR) && SITES[B.url] && SITES[B.url].blocks.some(b => b.t === 'snake')) { if (!B.snake.alive) B.snake = newSnake(); B.snake.on = true; return; }
        if (B.gbR && SITES[B.url] === SITES['clements.family']) { const gy = B.gbR.y; if (inR(x, py, [B.gbR.x + 60, gy, 200, 26])) B.gbFocus = 'n'; else if (inR(x, py, [B.gbR.x + 60, gy + 32, B.gbR.w - 70, 26])) B.gbFocus = 'm'; else if (inR(x, py, [B.gbR.x + 60, gy + 64, 90, 26])) signGuestbook(); }
      },
      key(e) { if (B.addrFocus) { if (e.key === 'Enter') { B.addrFocus = false; go(B.addr.v); return true; } return B.addr.key(e); }
        if (B.searchFocus) { if (e.key === 'Enter') { search(); return true; } return B.searchBox.key(e); }
        if (B.gbFocus) { if (e.key === 'Enter') { if (B.gbFocus === 'n') B.gbFocus = 'm'; else signGuestbook(); return true; } return (B.gbFocus === 'n' ? B.gbName : B.gbMsg).key(e); }
        const sn = B.snake; if (sn && sn.on) { const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] }[e.key] || { w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] }[e.key]; if (d && (d[0] !== -sn.dir[0] || d[1] !== -sn.dir[1])) { sn.next = d; return true; } if (e.key === ' ' && !sn.alive) { B.snake = newSnake(); B.snake.on = true; return true; } }
        if (e.key === 'PageDown' || e.key === 'ArrowDown') { B.scroll += e.key === 'PageDown' ? 300 : 40; return true; } if (e.key === 'PageUp' || e.key === 'ArrowUp') { B.scroll -= e.key === 'PageUp' ? 300 : 40; return true; }
        if (e.key === 'Backspace') { if (B.hi > 0) { B.hi--; go(B.hist[B.hi], false); } return true; } return false; },
    };
    function search() { const q = B.searchBox.v.toLowerCase().trim(); if (!q) return; const hit = Object.entries(SITES).find(([u, s]) => u.includes(q) || s.title.toLowerCase().includes(q) || JSON.stringify(s.blocks).toLowerCase().includes(q)); go(hit ? hit[0] : q); }
    function signGuestbook() { if (!B.gbMsg.v.trim()) return; const e = store.get('guestbook', [{ n: 'Grandma', m: 'Don\'t forget to wipe your feet!' }]); e.push({ n: B.gbName.v.trim() || 'Visitor', m: B.gbMsg.v.trim().slice(0, 120) }); store.set('guestbook', e.slice(-8)); B.gbName = TextBox(''); B.gbMsg = TextBox(''); B.gbFocus = null; click(); }
    function drawBlock(g, d, w, t) {
      if (d.k === 't') { g.font = d.font; g.fillStyle = d.color; g.textAlign = d.align === 'center' ? 'center' : 'left'; g.fillText(d.str, d.x, d.y); g.textAlign = 'left'; }
      else if (d.k === 'line') { g.fillStyle = d.color; g.fillRect(d.x, d.y, d.w, 2); }
      else if (d.k === 'uline') { g.fillStyle = d.color; g.fillRect(d.x, d.y, d.w, 1); }
      else if (d.k === 'banner') { const gr = g.createLinearGradient(0, d.y, w, d.y + d.h); gr.addColorStop(0, d.b.c0); gr.addColorStop(1, d.b.c1); g.fillStyle = gr; g.fillRect(14, d.y, w - 28, d.h); g.fillStyle = 'rgba(255,255,255,.12)'; for (let i = 0; i < 12; i++) g.fillRect(14 + i * 60, d.y, 24, d.h);
        g.font = 'italic bold 40px Georgia, serif'; g.fillStyle = 'rgba(0,0,0,.35)'; g.fillText(d.b.text, 36, d.y + 52); g.fillStyle = '#fff'; g.fillText(d.b.text, 33, d.y + 49); g.font = 'italic 15px Georgia, serif'; g.fillStyle = '#e8eeff'; g.fillText(d.b.sub, 36, d.y + 76); }
      else if (d.k === 'marquee') { g.fillStyle = '#ffff99'; g.fillRect(14, d.y, w - 28, 26); g.save(); g.beginPath(); g.rect(14, d.y, w - 28, 26); g.clip(); g.font = 'bold 16px "Comic Sans MS", "Comic Sans", cursive'; g.fillStyle = d.b.color; const tw = g.measureText(d.b.text).width; const x = w - ((t * 90) % (tw + w)); g.fillText(d.b.text, x, d.y + 19); g.restore(); }
      else if (d.k === 'blink') { if ((t * 2.5 | 0) % 2 === 0) { g.font = 'bold 22px "Courier New", monospace'; g.fillStyle = d.b.color; g.textAlign = 'center'; g.fillText(d.b.text, d.x, d.y); g.textAlign = 'left'; } }
      else if (d.k === 'counter') { g.font = '15px Georgia, serif'; g.fillStyle = '#000'; g.fillText('You are visitor number', d.x, d.y + 20); const s = String(d.n).padStart(6, '0'); for (let i = 0; i < 6; i++) { g.fillStyle = '#111'; g.fillRect(d.x + 180 + i * 22, d.y + 2, 20, 26); g.fillStyle = '#3f3'; g.font = 'bold 20px "Courier New", monospace'; g.fillText(s[i], d.x + 184 + i * 22, d.y + 22); } }
      else if (d.k === 'construction') { const W2 = Math.min(d.w, 420), x0 = d.x + (d.w - W2) / 2; g.save(); g.beginPath(); g.rect(x0, d.y, W2, 34); g.clip(); for (let i = -2; i < W2 / 20 + 2; i++) { g.fillStyle = i % 2 ? '#111' : '#f5c400'; g.beginPath(); g.moveTo(x0 + i * 20 + ((t * 30) % 40), d.y); g.lineTo(x0 + i * 20 + 20 + ((t * 30) % 40), d.y); g.lineTo(x0 + i * 20 + ((t * 30) % 40), d.y + 34); g.lineTo(x0 + i * 20 - 20 + ((t * 30) % 40), d.y + 34); g.fill(); } g.restore();
        g.fillStyle = '#f5c400'; g.fillRect(x0 + W2 / 2 - 110, d.y + 6, 220, 22); g.font = 'bold 14px Tahoma, sans-serif'; g.fillStyle = '#000'; g.textAlign = 'center'; g.fillText('UNDER CONSTRUCTION', x0 + W2 / 2, d.y + 22); g.textAlign = 'left'; }
      else if (d.k === 'table') { const cw = d.w / d.rows[0].length; d.rows.forEach((row, i) => row.forEach((cell, j) => { g.fillStyle = i === 0 ? '#0b4a6f' : i % 2 ? '#fff' : '#dbeaf6'; g.fillRect(d.x + j * cw, d.y + i * 26, cw - 2, 24); g.fillStyle = i === 0 ? '#fff' : '#000'; g.font = (i === 0 ? 'bold ' : '') + '13px Tahoma, sans-serif'; g.fillText(cell, d.x + j * cw + 6, d.y + i * 26 + 17); })); }
      else if (d.k === 'search') { field(g, d.x, d.y, d.w - 110, 30); g.font = '16px Tahoma, sans-serif'; g.fillStyle = B.searchBox.v ? '#000' : '#999'; g.fillText(B.searchBox.v || 'Search the (pretend) Web…', d.x + 8, d.y + 21); if (B.searchFocus && (t * 2 | 0) % 2 === 0) { g.fillStyle = '#000'; g.fillRect(d.x + 8 + g.measureText(B.searchBox.v.slice(0, B.searchBox.c)).width, d.y + 6, 1, 19); } button(g, d.x + d.w - 100, d.y, 100, 30, 'Search!', false, 'bold 14px Tahoma, sans-serif'); }
      else if (d.k === 'guestbook') { g.font = '14px Tahoma, sans-serif'; g.fillStyle = '#000'; g.fillText('Name:', d.x, d.y + 18); g.fillText('Note:', d.x, d.y + 50);
        for (const [box, fy, fw, key] of [[B.gbName, 0, 200, 'n'], [B.gbMsg, 32, d.w - 70, 'm']]) { field(g, d.x + 60, d.y + fy, fw, 26); g.fillStyle = '#000'; g.fillText(box.v, d.x + 66, d.y + fy + 18); if (B.gbFocus === key && (t * 2 | 0) % 2 === 0) g.fillRect(d.x + 66 + g.measureText(box.v.slice(0, box.c)).width, d.y + fy + 5, 1, 17); }
        button(g, d.x + 60, d.y + 64, 90, 26, 'Sign it!'); let y = d.y + 112; for (const e of d.entries.slice().reverse()) { g.fillStyle = '#fff3c4'; g.fillRect(d.x, y - 16, d.w, 34); g.fillStyle = '#7a4a00'; g.font = 'bold 13px Tahoma, sans-serif'; g.fillText(e.n + ' wrote:', d.x + 8, y); g.fillStyle = '#000'; g.font = '13px Georgia, serif'; g.fillText(e.m, d.x + 8, y + 15); y += 40; } }
      else if (d.k === 'snake') { const sn = B.snake, c = d.s / sn.n; g.fillStyle = '#021'; g.fillRect(d.x, d.y, d.s, d.s); g.strokeStyle = '#33ff66'; g.strokeRect(d.x + .5, d.y + .5, d.s - 1, d.s - 1);
        g.fillStyle = '#ff3366'; g.fillRect(d.x + sn.food[0] * c + 2, d.y + sn.food[1] * c + 2, c - 4, c - 4); sn.body.forEach((p, i) => { g.fillStyle = i ? '#22cc55' : '#aaffaa'; g.fillRect(d.x + p[0] * c + 1, d.y + p[1] * c + 1, c - 2, c - 2); });
        g.font = 'bold 16px "Courier New", monospace'; g.fillStyle = '#ffff33'; g.fillText(`SCORE ${sn.score}   HI ${sn.best}`, d.x + 8, d.y + 20);
        if (!sn.on || !sn.alive) { g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(d.x, d.y + d.s / 2 - 30, d.s, 60); g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(sn.alive ? 'CLICK HERE TO PLAY' : 'GAME OVER - CLICK TO RETRY', d.x + d.s / 2, d.y + d.s / 2 + 6); g.textAlign = 'left'; } }
      else if (d.k === 'house') { const x = d.x, y = d.y; g.fillStyle = '#7ab0d8'; g.fillRect(x - 160, y, 320, 140); g.fillStyle = '#5a8a3a'; g.fillRect(x - 160, y + 112, 320, 28); g.fillStyle = '#f4f3ee'; g.fillRect(x - 70, y + 50, 140, 70); g.fillStyle = '#1b4433'; g.beginPath(); g.moveTo(x - 80, y + 52); g.lineTo(x, y + 6); g.lineTo(x + 80, y + 52); g.fill();
        g.fillStyle = '#f4f3ee'; g.beginPath(); g.moveTo(x - 56, y + 48); g.lineTo(x, y + 16); g.lineTo(x + 56, y + 48); g.fill(); g.fillStyle = '#1b4433'; g.fillRect(x - 70, y + 74, 140, 6); g.fillStyle = '#334'; g.fillRect(x - 40, y + 86, 18, 26); g.fillRect(x + 22, y + 86, 18, 26); g.fillStyle = '#1b4433'; g.fillRect(x - 9, y + 88, 18, 32);
        g.fillStyle = '#fff'; for (let i = 0; i < 26; i++) g.fillRect(x - 150 + i * 12, y + 112, 6, 18); g.fillRect(x - 150, y + 118, 300, 3); g.fillStyle = '#3d6a2c'; g.beginPath(); g.arc(x + 120, y + 50, 42, 0, 7); g.fill(); g.fillStyle = '#5a3a20'; g.fillRect(x + 114, y + 80, 12, 34); }
      else if (d.k === 'fish') { const x = d.x, y = d.y + 70; g.fillStyle = '#c0d8e8'; g.fillRect(x - 200, d.y, 400, 140); g.fillStyle = '#d08a3a'; g.beginPath(); g.ellipse(x, y, 90, 34, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(x + 80, y); g.lineTo(x + 130, y - 30); g.lineTo(x + 130, y + 30); g.fill(); g.fillStyle = '#000'; g.beginPath(); g.arc(x - 60, y - 8, 5, 0, 7); g.fill(); g.font = 'italic 13px Georgia, serif'; g.fillText('"It was THIS big." (it wasn\'t)', x - 90, d.y + 134); }
      else if (d.k === 'sun') { const x = d.x, y = d.y + 70; g.fillStyle = '#f5c400'; g.beginPath(); g.arc(x, y, 36, 0, 7); g.fill(); g.strokeStyle = '#f5c400'; g.lineWidth = 5; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + t * .3; g.beginPath(); g.moveTo(x + Math.cos(a) * 46, y + Math.sin(a) * 46); g.lineTo(x + Math.cos(a) * 64, y + Math.sin(a) * 64); g.stroke(); } g.lineWidth = 1; }
    }
  }

  // ---------- notepad
  function notepadApp() { const T = TextBox(store.get('notes', 'Grocery list:\n- coffee\n- cornmeal\n- shrimp for Friday\n\nCall about the porch paint.\n'), true); let sc = 0;
    return { text: () => true, animated: () => true,
      draw(g, w, h, t) { g.fillStyle = C.face; g.fillRect(0, 0, w, 22); g.fillStyle = '#000'; g.font = UI; ['File', 'Edit', 'Format', 'Help'].forEach((m, i) => g.fillText(m, 8 + i * 56, 16)); field(g, 0, 22, w, h - 22); g.save(); g.beginPath(); g.rect(2, 24, w - 4, h - 26); g.clip(); g.font = MONO; g.fillStyle = '#000';
        const lines = T.v.split('\n'); let pos = 0, cy = 0, cx = 0; const lh = 19; lines.forEach((l, i) => { if (T.c >= pos && T.c <= pos + l.length) { cy = i; cx = g.measureText(l.slice(0, T.c - pos)).width; } pos += l.length + 1; });
        const vis = Math.floor((h - 30) / lh); if (cy < sc) sc = cy; if (cy >= sc + vis) sc = cy - vis + 1; lines.slice(sc, sc + vis + 1).forEach((l, i) => g.fillText(l, 6, 40 + i * lh)); if ((t * 2 | 0) % 2 === 0) g.fillRect(6 + cx, 26 + (cy - sc) * lh, 2, 17); g.restore(); },
      key(e) { const r = T.key(e); store.set('notes', T.v); return r; }, pointer() {} }; }

  // ---------- paint
  function paintApp() { const pc = canvas(560, 380), pg = pc.getContext('2d'); pg.fillStyle = '#fff'; pg.fillRect(0, 0, 560, 380);
    const saved = store.get('paint', null); if (saved) { const im = new Image(); im.onload = () => { pg.drawImage(im, 0, 0); S.dirty = true; }; im.src = saved; }
    const pal = ['#000000', '#808080', '#800000', '#808000', '#008000', '#008080', '#000080', '#800080', '#ffffff', '#c0c0c0', '#ff0000', '#ffff00', '#00ff00', '#00ffff', '#0000ff', '#ff00ff', '#c08040', '#ff8040']; let col = '#000000', size = 3, drawing = false, lx = 0, ly = 0;
    const ox = 60, oy = 8;
    return { onClose() { try { store.set('paint', pc.toDataURL('image/png')); } catch (e) {} },
      draw(g, w, h) { g.fillStyle = C.face; g.fillRect(0, 0, w, h); g.fillStyle = '#808080'; g.fillRect(ox - 2, oy - 2, 564, 384); g.drawImage(pc, ox, oy);
        [2, 4, 8, 14].forEach((s, i) => { button(g, 8, 10 + i * 34, 42, 30, '', size === s); g.fillStyle = '#000'; g.beginPath(); g.arc(29, 25 + i * 34, s / 2 + .5, 0, 7); g.fill(); }); button(g, 8, 150, 42, 30, 'CLR');
        pal.forEach((c, i) => { const x = ox + (i % 9) * 26, y = oy + 392 + Math.floor(i / 9) * 26; g.fillStyle = c; g.fillRect(x, y, 22, 22); bevel(g, x, y, 22, 22, false); }); g.fillStyle = col; g.fillRect(ox + 250, oy + 392, 48, 48); bevel(g, ox + 250, oy + 392, 48, 48, false); g.fillStyle = '#000'; g.font = UI; g.fillText('Your mouse is the brush.', ox + 316, oy + 420); },
      pointer(type, x, y) { if (type === 'down') { [2, 4, 8, 14].forEach((s, i) => { if (inR(x, y, [8, 10 + i * 34, 42, 30])) size = s; }); if (inR(x, y, [8, 150, 42, 30])) { pg.fillStyle = '#fff'; pg.fillRect(0, 0, 560, 380); }
          pal.forEach((c, i) => { if (inR(x, y, [ox + (i % 9) * 26, oy + 392 + Math.floor(i / 9) * 26, 22, 22])) col = c; }); if (inR(x, y, [ox, oy, 560, 380])) { drawing = true; lx = x - ox; ly = y - oy; pg.fillStyle = col; pg.beginPath(); pg.arc(lx, ly, size / 2, 0, 7); pg.fill(); } }
        else if (type === 'move' && drawing) { pg.strokeStyle = col; pg.lineWidth = size; pg.lineCap = 'round'; pg.beginPath(); pg.moveTo(lx, ly); lx = x - ox; ly = y - oy; pg.lineTo(lx, ly); pg.stroke(); } else if (type === 'up') drawing = false;
        if (inR(x, y, [ox, oy, 560, 380])) S.cursor = 'cross'; } }; }

  // ---------- mines
  function minesApp() { const N = 9, NM = 10; let b, over, won, t0, flags;
    function reset() { b = Array.from({ length: N * N }, () => ({ m: false, o: false, f: false, n: 0 })); let k = 0; while (k < NM) { const i = Math.random() * N * N | 0; if (!b[i].m) { b[i].m = true; k++; } } b.forEach((c, i) => { const x = i % N, y = i / N | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < N && Y < N && b[Y * N + X].m) c.n++; } }); over = won = false; t0 = 0; flags = 0; }
    function openC(x, y) { if (x < 0 || y < 0 || x >= N || y >= N) return; const c = b[y * N + x]; if (c.o || c.f) return; c.o = true; if (c.m) { over = true; b.forEach(q => { if (q.m) q.o = true; }); sfx.thud && sfx.thud(); return; } if (!c.n) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) openC(x + dx, y + dy); }
    reset(); const ox = 10, oy = 64, cs = 26;
    return { animated: () => t0 > 0 && !over && !won,
      draw(g, w, h, t) { g.fillStyle = C.face; g.fillRect(0, 0, w, h); bevel(g, 6, 6, w - 12, 50, false); g.fillStyle = '#000'; g.fillRect(14, 16, 56, 30); g.fillRect(w - 70, 16, 56, 30); g.font = 'bold 24px "Courier New", monospace'; g.fillStyle = '#f00'; g.fillText(String(NM - flags).padStart(3, '0'), 18, 40); g.fillText(String(t0 ? Math.min(999, (over || won ? t0.end : t) - t0.s | 0) : 0).padStart(3, '0'), w - 66, 40);
        button(g, w / 2 - 17, 14, 34, 34, over ? 'x_x' : won ? 'B-)' : ':-)', false, 'bold 13px sans-serif');
        const numC = ['', '#00f', '#080', '#f00', '#008', '#800', '#088', '#000', '#888'];
        b.forEach((c, i) => { const x = ox + (i % N) * cs, y = oy + (i / N | 0) * cs; if (c.o) { g.fillStyle = c.m ? '#f44' : '#c8c4bc'; g.fillRect(x, y, cs, cs); g.strokeStyle = '#888'; g.strokeRect(x + .5, y + .5, cs, cs); if (c.m) { g.fillStyle = '#000'; g.beginPath(); g.arc(x + cs / 2, y + cs / 2, 7, 0, 7); g.fill(); } else if (c.n) { g.fillStyle = numC[c.n]; g.font = 'bold 17px Tahoma, sans-serif'; g.fillText(c.n, x + 8, y + 19); } }
          else { g.fillStyle = C.face; g.fillRect(x, y, cs, cs); bevel(g, x, y, cs, cs); if (c.f) { g.fillStyle = '#f00'; g.beginPath(); g.moveTo(x + 9, y + 6); g.lineTo(x + 19, y + 10); g.lineTo(x + 9, y + 14); g.fill(); g.fillStyle = '#000'; g.fillRect(x + 9, y + 6, 2, 14); g.fillRect(x + 6, y + 19, 10, 2); } } }); },
      pointer(type, x, y, w, h, btn) { if (type !== 'down') return; if (inR(x, y, [w / 2 - 17, 14, 34, 34])) { reset(); click(); return; } if (over || won) return;
        const cx = Math.floor((x - ox) / cs), cy = Math.floor((y - oy) / cs); if (cx < 0 || cy < 0 || cx >= N || cy >= N) return; if (!t0) t0 = { s: S.t }; const c = b[cy * N + cx];
        if (btn === 2) { if (!c.o) { c.f = !c.f; flags += c.f ? 1 : -1; } } else openC(cx, cy);
        if (b.every(q => q.m || q.o)) { won = true; click(); } if (over || won) t0.end = S.t; } }; }

  // ---------- my computer
  function computerApp() { return { draw(g, w, h) { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); const items = [['folder', '3½ Floppy (A:)'], ['computer', 'Local Disk (C:)'], ['folder', 'CD Drive (D:)'], ['nova', 'N.O.V.A. Link (N:)']]; items.forEach(([ic, l], i) => { icon(g, ic, 24 + i * 104, 20, 40); g.fillStyle = '#000'; g.font = '12px Tahoma, sans-serif'; g.textAlign = 'center'; g.fillText(l, 44 + i * 104, 80); g.textAlign = 'left'; });
      g.font = UI; g.fillStyle = '#333'; ['System: Clements Family PC', 'Processor: 450 MHz, Memory: 128 MB', 'Hard disk: 8.4 GB (5.1 GB free)', 'Modem: 56K, connected to the pretend internet'].forEach((l, i) => g.fillText(l, 24, 130 + i * 22)); } }; }

  // ---------- drawing the whole screen
  function drawDesktop(t) {
    g.drawImage(wall, 0, 0);
    // icons
    DESK.forEach(([k, label], i) => { const x = 18, y = 14 + i * 86; if (S.selIcon === i) { g.fillStyle = 'rgba(10,36,106,.55)'; g.fillRect(x - 6, y + 40, 80, 20); } icon(g, k, x + 18, y, 36); g.font = '13px Tahoma, sans-serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(0,0,0,.6)'; g.fillText(label, x + 37, y + 55); g.fillStyle = '#fff'; g.fillText(label, x + 36, y + 54); g.textAlign = 'left'; });
    // windows
    for (const w of S.wins) { if (w.min) continue; const [x, y, ww, hh] = rect(w), act = w === S.focus;
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + 6, y + 6, ww, hh); g.fillStyle = C.face; g.fillRect(x, y, ww, hh); bevel(g, x, y, ww, hh);
      const tg = g.createLinearGradient(x, 0, x + ww, 0); tg.addColorStop(0, act ? C.title0 : C.titleIn0); tg.addColorStop(1, act ? C.title1 : C.titleIn1); g.fillStyle = tg; g.fillRect(x + 3, y + 3, ww - 6, 24);
      icon(g, w.icon, x + 6, y + 6, 18); g.font = UIB; g.fillStyle = '#fff'; g.save(); g.beginPath(); g.rect(x + 28, y + 3, ww - 120, 24); g.clip(); g.fillText(w.app.title || w.title, x + 30, y + 20); g.restore();
      [['_', 0], ['□', 1], ['×', 2]].forEach(([s, i]) => button(g, x + ww - 76 + i * 24, y + 6, 22, 19, s, false, 'bold 14px Tahoma, sans-serif'));
      const [cx, cy, cw, ch] = client(w); g.save(); g.beginPath(); g.rect(cx, cy, cw, ch); g.clip(); g.translate(cx, cy); w.app.draw(g, cw, ch, t); g.restore(); }
    // taskbar
    g.fillStyle = C.face; g.fillRect(0, PCH - TB, PCW, TB); g.fillStyle = C.light; g.fillRect(0, PCH - TB + 1, PCW, 1);
    button(g, 3, PCH - TB + 4, 82, 26, '', S.start); icon(g, 'start', 8, PCH - TB + 7, 20); g.font = 'bold 15px Tahoma, sans-serif'; g.fillStyle = '#000'; g.fillText('Start', 32, PCH - TB + 22);
    S.wins.forEach((w, i) => { const x = 94 + i * 150; button(g, x, PCH - TB + 4, 146, 26, '', w === S.focus && !w.min); icon(g, w.icon, x + 5, PCH - TB + 9, 16); g.font = '13px Tahoma, sans-serif'; g.fillStyle = '#000'; g.save(); g.beginPath(); g.rect(x + 24, PCH - TB + 4, 118, 26); g.clip(); g.fillText(w.app.title || w.title, x + 25, PCH - TB + 22); g.restore(); });
    const d = new Date(), hh = d.getHours(), mm = String(d.getMinutes()).padStart(2, '0'); field(g, PCW - 104, PCH - TB + 4, 100, 26, C.face); g.font = '13px Tahoma, sans-serif'; g.fillStyle = '#000'; g.fillText(`${(hh % 12) || 12}:${mm} ${hh < 12 ? 'AM' : 'PM'}`, PCW - 70, PCH - TB + 22);
    g.fillStyle = '#000'; g.beginPath(); g.moveTo(PCW - 96, PCH - TB + 14); g.lineTo(PCW - 92, PCH - TB + 14); g.lineTo(PCW - 86, PCH - TB + 9); g.lineTo(PCW - 86, PCH - TB + 25); g.lineTo(PCW - 92, PCH - TB + 20); g.lineTo(PCW - 96, PCH - TB + 20); g.fill();
    // start menu
    if (S.start) { const mh = START.length * 34 + 14, y0 = PCH - TB - mh; g.fillStyle = C.face; g.fillRect(0, y0, 250, mh); bevel(g, 0, y0, 250, mh); const sg = g.createLinearGradient(0, y0 + mh, 0, y0); sg.addColorStop(0, '#0a246a'); sg.addColorStop(1, '#3a6ed8'); g.fillStyle = sg; g.fillRect(3, y0 + 3, 28, mh - 6);
      g.save(); g.translate(22, y0 + mh - 10); g.rotate(-Math.PI / 2); g.font = 'bold 18px Tahoma, sans-serif'; g.fillStyle = '#fff'; g.fillText('Clements 98', 0, 0); g.restore();
      START.forEach(([label, ic], i) => { const y = y0 + 7 + i * 34; if (label === '-') { g.fillStyle = C.shadow; g.fillRect(36, y + 16, 208, 1); g.fillStyle = C.light; g.fillRect(36, y + 17, 208, 1); return; } if (S.hoverStart === i) { g.fillStyle = C.sel; g.fillRect(34, y, 212, 32); } icon(g, ic, 40, y + 4, 24); g.font = UI; g.fillStyle = S.hoverStart === i ? '#fff' : '#000'; g.fillText(label, 74, y + 21); }); }
  }
  const START = [['Web Browser', 'browser'], ['Notepad', 'notepad'], ['Paint', 'paint'], ['Mines', 'mines'], ['My Computer', 'computer'], ['-', ''], ['Stand up from the desk', 'start'], ['Shut Down…', 'computer']];
  function startAction(i) { const l = START[i][0]; S.start = false; S.dirty = true; if (l === 'Web Browser') open('browser'); else if (l === 'Notepad') open('notepad'); else if (l === 'Paint') open('paint'); else if (l === 'Mines') open('mines'); else if (l === 'My Computer') open('computer'); else if (l.startsWith('Stand')) onExit(); else if (l.startsWith('Shut')) { S.wins.forEach(w => w.app.onClose && w.app.onClose()); S.wins = []; S.focus = null; S.power = 'shutdown'; S.bootT = 0; } }

  function drawBoot(t) { g.fillStyle = '#000'; g.fillRect(0, 0, PCW, PCH); const bt = S.bootT;
    if (bt < 1.6) { g.font = '18px "Courier New", monospace'; g.fillStyle = '#c8c8c8'; const lines = ['Clements BIOS v4.51PG  (C) 1998', '', 'Main Processor : 450MHz', 'Memory Testing : ' + Math.min(131072, Math.floor(bt / .9 * 131072)) + 'K OK', '', 'Detecting IDE drives ... 8.4 GB', 'Detecting CD-ROM ...... OK', '', 'Press DEL to enter SETUP']; lines.slice(0, 2 + Math.floor(bt * 6)).forEach((l, i) => g.fillText(l, 40, 60 + i * 26)); return; }
    const k = Math.min(1, (bt - 1.6) / .4); const gr = g.createLinearGradient(0, 0, 0, PCH); gr.addColorStop(0, '#0d1b4a'); gr.addColorStop(1, '#2a4f9a'); g.globalAlpha = k; g.fillStyle = gr; g.fillRect(0, 0, PCW, PCH); icon(g, 'start', PCW / 2 - 60, PCH / 2 - 120, 120);
    g.font = 'italic bold 48px Georgia, serif'; g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText('Clements 98', PCW / 2, PCH / 2 + 50); g.font = '16px Tahoma, sans-serif'; g.fillText('Starting up…', PCW / 2, PCH / 2 + 84); g.textAlign = 'left';
    g.fillStyle = '#123'; g.fillRect(PCW / 2 - 150, PCH / 2 + 110, 300, 14); g.fillStyle = '#7fb0ff'; const p = ((bt - 1.6) * 140) % 340; g.fillRect(PCW / 2 - 150 + Math.max(0, p - 60), PCH / 2 + 110, Math.min(60, p, 300 - Math.max(0, p - 60)), 14); g.globalAlpha = 1; }
  function drawSaver(t) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, PCW, PCH); for (let i = 0; i < 60; i++) { const a = i * 2.39996, z = ((t * .35 + i / 60) % 1), r = Math.pow(z, 2.2) * 700; const x = PCW / 2 + Math.cos(a) * r, y = PCH / 2 + Math.sin(a) * r * .75; g.fillStyle = `rgba(255,255,255,${z})`; g.fillRect(x, y, 1 + z * 3, 1 + z * 3); } }
  function drawCursor() { if (!S.active) return; const x = S.mx, y = S.my; g.save();
    if (S.cursor === 'text') { g.strokeStyle = '#000'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y - 9); g.lineTo(x, y + 9); g.moveTo(x - 4, y - 9); g.lineTo(x + 4, y - 9); g.moveTo(x - 4, y + 9); g.lineTo(x + 4, y + 9); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 1; g.stroke(); }
    else if (S.cursor === 'cross') { g.strokeStyle = '#000'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - 9, y); g.lineTo(x + 9, y); g.moveTo(x, y - 9); g.lineTo(x, y + 9); g.stroke(); }
    else { g.translate(x, y); if (S.cursor === 'hand') { g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(4, 0); g.lineTo(8, 0); g.lineTo(8, 8); g.lineTo(16, 9); g.lineTo(17, 21); g.lineTo(6, 22); g.lineTo(0, 13); g.lineTo(4, 11); g.closePath(); g.fill(); g.stroke(); }
      else { g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 19); g.lineTo(5, 14.5); g.lineTo(8.5, 22); g.lineTo(11.5, 20.5); g.lineTo(8, 13.5); g.lineTo(14, 13.5); g.closePath(); g.fill(); g.stroke(); } }
    g.restore(); }
  function render() {
    if (S.power === 'off') { g.fillStyle = '#050605'; g.fillRect(0, 0, PCW, PCH); }
    else if (S.power === 'boot') drawBoot(S.t);
    else if (S.power === 'shutdown') { g.fillStyle = '#000'; g.fillRect(0, 0, PCW, PCH); g.font = 'bold 26px Tahoma, sans-serif'; g.fillStyle = '#f08a24'; g.textAlign = 'center'; g.fillText('It\'s now safe to turn off the computer.', PCW / 2, PCH / 2); g.font = '16px Tahoma, sans-serif'; g.fillStyle = '#888'; g.fillText('(click to start it again)', PCW / 2, PCH / 2 + 34); g.textAlign = 'left'; }
    else { drawDesktop(S.t); if (!S.active && S.idle > 40) drawSaver(S.t); }
    // CRT feel: faint scanlines + vignette
    g.fillStyle = 'rgba(0,0,0,.06)'; for (let y = 0; y < PCH; y += 3) g.fillRect(0, y, PCW, 1);
    drawCursor(); texture.needsUpdate = true; S.dirty = false; }

  // ---------- input
  function winAt(x, y) { for (let i = S.wins.length - 1; i >= 0; i--) { const w = S.wins[i]; if (!w.min && inR(x, y, rect(w))) return w; } return null; }
  function pointer(type, x, y, btn = 0) {
    S.mx = Math.max(0, Math.min(PCW - 1, x)); S.my = Math.max(0, Math.min(PCH - 1, y)); S.idle = 0; S.dirty = true; S.cursor = 'arrow';
    if (S.power === 'off' || S.power === 'shutdown') { if (type === 'down') { S.power = 'boot'; S.bootT = 0; sfx.click && sfx.click(); } return; }
    if (S.power === 'boot') return;
    x = S.mx; y = S.my;
    if (S.drag) { const w = S.drag.w; if (type === 'move') { w.x = Math.max(-w.w + 60, Math.min(PCW - 60, S.drag.ox + x - S.drag.sx)); w.y = Math.max(0, Math.min(PCH - TB - 30, S.drag.oy + y - S.drag.sy)); } if (type === 'up') S.drag = null; return; }
    // start menu
    if (S.start) { const mh = START.length * 34 + 14, y0 = PCH - TB - mh; S.hoverStart = (x < 250 && y >= y0 && y < PCH - TB) ? Math.floor((y - y0 - 7) / 34) : -1;
      if (type === 'down') { if (S.hoverStart >= 0 && S.hoverStart < START.length && START[S.hoverStart][0] !== '-') { startAction(S.hoverStart); return; } if (!inR(x, y, [3, PCH - TB + 4, 82, 26])) { S.start = false; } } }
    if (type === 'down' && inR(x, y, [3, PCH - TB + 4, 82, 26])) { S.start = !S.start; click(); return; }
    if (y >= PCH - TB) { if (type === 'down') { const i = Math.floor((x - 94) / 150); const w = S.wins[i]; if (x >= 94 && w) { if (S.focus === w && !w.min) { w.min = true; S.focus = null; } else { w.min = false; focus(w); } } } return; }
    const w = winAt(x, y);
    if (w) { const [wx, wy, ww, wh] = rect(w);
      if (type === 'down') { focus(w); if (y < wy + 28) { const bi = Math.floor((x - (wx + ww - 76)) / 24); if (x >= wx + ww - 76 && bi >= 0 && bi < 3) { if (bi === 0) { w.min = true; S.focus = null; } else if (bi === 1) w.max = !w.max; else close(w); return; }
          if (!w.max) S.drag = { w, sx: x, sy: y, ox: w.x, oy: w.y }; return; } }
      const [cx, cy, cw, ch] = client(w); if (inR(x, y, [cx, cy, cw, ch]) || type !== 'move') { w.app.pointer && w.app.pointer(type, x - cx, y - cy, cw, ch, btn); if (w.app.text && w.app.text() && type === 'move' && S.cursor === 'arrow' && w.kind === 'notepad') S.cursor = 'text'; }
      return; }
    // desktop
    if (type === 'down') { const i = DESK.findIndex((_, i) => inR(x, y, [12, 14 + i * 86, 76, 66])); const now = S.t, dbl = now - S.lastClick.t < .45 && Math.hypot(x - S.lastClick.x, y - S.lastClick.y) < 8;
      S.lastClick = { t: now, x, y }; S.selIcon = i; if (i >= 0 && (dbl || S.touch)) open(DESK[i][0]); }
  }
  function wheel(dy) { const w = winAt(S.mx, S.my); if (w && w.app.pointer) { const [cx, cy, cw, ch] = client(w); w.app.pointer('wheel', dy, 0, cw, ch); S.dirty = true; } }
  function key(e) { S.idle = 0; S.dirty = true; if (S.power !== 'on') return false;
    if (S.focus && S.focus.app.key && S.focus.app.key(e)) return true;
    if (e.key === 'Meta' || e.key === 'OS') { S.start = !S.start; return true; } return false; }

  function update(dt, active) { S.t += dt; S.active = active; if (!active) S.idle += dt;
    if (S.power === 'boot') { S.bootT += dt; if (S.bootT > 3.2) { S.power = 'on'; sfx.chime && sfx.chime(); } }
    for (const w of S.wins) w.app.update && w.app.update(dt);
    const anim = S.power === 'boot' || (S.power === 'on' && ((!active && S.idle > 40) || S.wins.some(w => !w.min && w.app.animated && w.app.animated()))) ;
    S.acc = (S.acc || 0) + dt; if ((S.dirty || anim) && S.acc > (active ? 1 / 30 : 1 / 12)) { S.acc = 0; render(); }
    const m = new Date().getMinutes(); if (m !== S.min) { S.min = m; S.dirty = true; } }   // taskbar clock
  render();
  return { screenMat, texture, canvas: cv, pointer, wheel, key, update, get power() { return S.power; }, boot() { if (S.power !== 'on') { S.power = 'boot'; S.bootT = 0; } },
    wantsText: () => !!(S.focus && S.focus.app.text && S.focus.app.text()), set touch(v) { S.touch = v; }, open, state: S };
}
