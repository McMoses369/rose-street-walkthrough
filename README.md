# Rose Street

A first-person walk-through of the front rooms, as remembered. Open this page on a computer or on an iPhone.

## Open it
Just open this site in the browser (Safari on iPhone, Chrome or Edge on a PC) and tap or click to walk in.

**On a phone:** left thumb walks, drag the right side to look around, and tap an object to use it. Landscape feels best. For full screen on iPhone: Share → Add to Home Screen.

**On a PC:** WASD or arrows to walk, mouse to look, click or E to use what you're looking at.

Lamps, curtains, doors, the TV, both pianos, the recliner, the ceiling fan and the air conditioners all work.

This is a static web app only. It does not include 3D source files.

## 1013 Clements Street (new)
The other grandparents' house in Lake Charles, starting with the front yard. Open `clement/index.html`, or use the link on the start screen. It has the same controls as Rose Street. You can open the iron driveway gate and the little picket gate, walk up the steps onto the porch, and press **I** (or tap *i*) for the layout notes, which mark each item as verified, read from a photo, or estimated. The details and open questions are in `clement/LAYOUT.md`. The second pass adds much more house detail (spindle work, brackets, shutters, real siding, gutters), trees made of leaf cards that sway in the wind, soft shadows and ambient occlusion on PC (press **O**). A third pass matches the house to the 2013 photos: the big upstairs picture windows, plain square porch posts, square balcony pickets that wrap down the side, the plain green gable and tall upright oaks.

## What's new in the living room

### TV and remote
Pick up the remote from the coffee table. It has power, channel up/down, a number pad, volume, mute and a channel guide. On a PC you can also use `[` `]` for channels, number keys, `-` `=` for volume, `N` mute, `P` power, `G` guide and `R` to put the remote down.
- Channels 2, 3 and 13 are built in and work offline. The others come from `channels/channels.json`: retro-TV websites, Internet Archive collections, your own videos and YouTube.
- When a channel can't load, the TV tries that channel's next source. If none of them work, it shows static and a note.
- To use your own videos, put them in `channels/my-videos/` on your copy of the site. They are never committed (see the README in that folder). In the guide you can also add your own YouTube or website channels. They are saved on this device only.

### DVD / VCR player
The player and a stack of discs sit on the low black stand next to the TV. Click the discs to choose videos from your own device. On a PC you can also pick a folder, and the site remembers it on that device. Insert a disc and the TV switches to DVD; eject goes back to channels. Files never leave your device. If a file won't play, convert it with `tools/convert-to-mp4.ps1` (Windows) or `tools/convert-to-mp4.sh`.

### Game consoles (PC only)
The PS2, PS1 and SNES on the stand each have a cable. Plug a cable into the TV to switch to that console; unplug it to go back to channels. The emulator runs on your PC. Either share its window ("Show my emulator window") or run the local bridge in `tools/bridge/` (off by default, only reachable from your own PC, and needs a pairing code). No games or BIOS files are included. Put your own in the folders described in `my-games/README.md`.

### Papa's PC
The beige PC with a CRT sits on the black desk by the window AC. Click it to sit down. You get:
- DOS games that are free to share (js-dos, loaded only when you sit down)
- a web browser with YouTube and a Wayback Machine shortcut
- "My programs" for your own files

The first Esc frees the mouse; the second stands you up. On a phone, drag or tap on the screen and use the on-screen keyboard.

### Pianos
- **Wooden piano:** gold pedals. Soft is Left Shift, middle (sostenuto) is Tab, and sustain is Space. You can also tap them on screen.
- **Electric piano:** voices, tempo, metronome, rhythm styles, demo songs and a learn mode that lights up the next key.

### Room details
- **Table lamps:** pull cords that swing and click.
- **Both window ACs:** click a unit for its control panel. It has power, temperature, fan low/med/high, mode cool/fan/auto, swing and a sleep timer. The hum follows the fan speed, and the room temperature on the panel really changes.
- **Windows 1, 3 and 4:** they open. You get night air, crickets, moonlight, and the sheers move. Open windows also warm the room. Window 2 holds an AC.
- **Two ceiling fans:** the living-room fan and one over the domino table. The fan chain cycles off/low/med/high, and a separate chain switches the four-bulb light kit.

Settings are saved per device in the browser and never sent anywhere. Add `?off=tv,room` (any of tv, discs, consoles, retro-pc, pianos, room) to the address to switch a part off, or `?noupgrades` to get the original house.
