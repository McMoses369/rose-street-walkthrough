# Console bridge (this PC only)

The TV does not show a console until you plug the cable into the gold jack. Even then, the picture stays a card until you turn the bridge on. The checkbox is off by default and is remembered only on this device.

## Run it

```sh
node tools/console-bridge/bridge.mjs
```

Then open http://127.0.0.1:47832/ and choose the emulator window. The script listens on 127.0.0.1 only. It refuses any other address. Do not put this on the public internet.

In the room, plug in a console, open its panel, and check **Enable local PC bridge**. A phone shows “this console plays on a PC only” and never calls the bridge.

Keys are forwarded only after **Send keys to the emulator**, and only while that focus is on. Esc gives the keys back. On Linux this uses `xdotool` if it is installed. On Windows it uses SendKeys. If neither is there, the picture still works and you can click the emulator window yourself.

A gamepad on this computer is not required. The page sends key events the bridge can replay.

## Where your files go

Nothing in these folders is part of the site. They are gitignored. The site never downloads a BIOS, ISO, or ROM.

- `consoles/bios/` — your own BIOS dumps
- `consoles/games/` — your own game files

Point PCSX2 (PS2), DuckStation or PCSX-Redux (PS1), or your SNES / arcade emulator at those folders in that emulator’s own settings. This bridge only carries the window picture and key presses. It does not launch the emulator and it does not read those files.

A full 86Box (Windows 98) stream would use this same kind of bridge. That is a later branch, not this one.
