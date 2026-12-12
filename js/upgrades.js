// Rose Street upgrades loader. Each part is its own file and loads on its own:
// if one part fails, the house and the other parts keep working.
// Room-by-room: everything here is the front room + living room. Later rooms get their own files.
const PARTS = [
  ['front-opening', './front-opening.js'], // Photo-reference opening; existing colors retained
  ['tv', './tv.js'],            // Part 1: channels, remote, guide
  ['discs', './discs.js'],      // Part 1b: disc player
  ['consoles', './consoles.js'],// Part 2: plug-in consoles
  ['retro-pc', './retro-pc.js'],// Part 3: beige PC + CRT
  ['pianos', './pianos.js'],    // Part 4: piano pedals + electric piano features
  ['room', './room.js'],        // Part 5: lamp cords, ACs, windows, fans
  ['exterior', './exterior.js'],// Part 6: the outside of 2207 Rose Street (yard, carport, street, neighbors)
  ['rooms', './rooms.js'],      // Part 6b: closet, hallway, kitchen, bathroom, bedrooms (from the layout)
  ['layout', './layout-editor.js'],// Part 7: 📐 layout editor (shape the house on a grid; autosaves)
  ['realism', './realism.js'],  // Part 8: ✨ window daylight, sunbeams, sun flare, eye adjustment, Ultra glow
];
export default async function loadUpgrades(ctx) {
  if (!document.getElementById('rs-ui-css')) {
    const l = document.createElement('link'); l.id = 'rs-ui-css'; l.rel = 'stylesheet'; l.href = new URL('./ui.css', import.meta.url).href; document.head.appendChild(l);
  }
  ctx.parts = {};
  const off = new Set((ctx.Q.get('off') || '').split(',').filter(Boolean));
  for (const [name, path] of PARTS) {
    if (off.has(name)) continue;
    try { const m = await import(path); ctx.parts[name] = (await m.default(ctx)) || true; }
    catch (e) { console.error('[rose-street] part "' + name + '" failed', e); }
  }
  console.log('[rose-street] upgrades loaded:', Object.keys(ctx.parts).join(', '));
}
