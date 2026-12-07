# my-games/ — your own game files and BIOS (never committed)

Everything in this folder except the README files is ignored by git. Nothing is downloaded for you: use only games and
BIOS files you own and dumped yourself.

```
my-games/
  ps2/bios/      ← your PS2 BIOS dump (PCSX2: Settings → BIOS → set this folder)
  ps2/games/     ← your PS2 game images (.iso / .chd)
  ps1/bios/  ps1/games/
  snes/games/
  arcade/games/
  pc/            ← DOS / Windows 3.x programs for the retro PC (.jsdos bundles or .zip)
```

PCSX2 settings that work well with the TV: **Settings → Graphics → Aspect ratio 4:3**, **Settings → Controllers → Enable background input**.
Then point `tools/bridge/config.json` at `my-games/ps2/games` if you use the bridge.
