# Console bridge (PC only, off by default)

Shows your emulator on the Big TV and sends your keys back as a virtual controller.
It runs only on your own Windows PC and only listens on `127.0.0.1`, so nothing is reachable from the internet.

## You may not need it
In the room, plug a console's cable into the TV, then press **Show my emulator window**. That uses the browser's own
window sharing (Chrome or Edge) and needs no install. Play with a real controller plugged into your PC: in PCSX2 turn on
**Settings → Controllers → Enable background input** so the controller works while the browser is in front.

Use the bridge when you want to play with the keyboard from the page, or start games from your folder inside the room.

## Setup
1. Install Python 3.10+ (`winget install Python.Python.3.12`).
2. `py -m pip install -r tools/bridge/requirements.txt`
3. For the virtual controller, install the ViGEmBus driver: https://github.com/nefarius/ViGEmBus/releases
4. Copy `config.example.json` to `config.json` (it is git-ignored) and set `emulator_path` and `games_dir` to **your own** folders.
   If you run the site somewhere else (for example `http://localhost:8000`), it is already allowed; add other addresses to `allowed_origins`.
5. Run `py tools\bridge\bridge.py`. It prints a pairing code; type it in the page under **Bridge settings**.

In the room: plug in the PS2 cable → **Connect bridge** → pick a game or start PCSX2 yourself → **Play with my keyboard** (Esc stops).

Default keys: arrows = D-pad, X = Cross, Z = Circle, S = Square, A = Triangle, Q/E = L1/R1, 1/3 = L2/R2, Enter = Start,
Backspace = Select, W/R/F/D = left stick. Change them with `"keymap"` in `config.json`.

Never put game files or BIOS in the repo. See `my-games/README.md`.
