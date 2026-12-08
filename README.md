# Rose Street

A first-person walk-through of the front rooms, as remembered. Open this page on a computer or on an iPhone.

## Open it
Just open this site in the browser (Safari on iPhone, Chrome or Edge on a PC) and tap or click to walk in.

**On a phone:** left thumb walks, drag the right side to look around, and tap an object to use it. Landscape feels best. For full screen on iPhone: Share → Add to Home Screen.

**On a PC:** WASD or arrows to walk, mouse to look, click or E to use what you're looking at.

Lamps, curtains, doors, the TV, both pianos, the recliner, the ceiling fan and the air conditioners all work.

This is a static web app only. It does not include 3D source files.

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
- **Window 1:** it opens. You get outside air and sound, and the sheers move. Open windows also warm the room. Window 2 holds an AC, and the two front windows (3 and 4) have window units from outside, so they stay shut.
- **Two ceiling fans:** the living-room fan and one over the domino table. The fan chain cycles off/low/med/high, and a separate chain switches the four-bulb light kit.

## Outside: 2207 Rose Street
Walk out the front door and you're under the carport. It's all one place, with no loading screen and no separate scene. Built from the June 2014 street photo:
- **The house:** weathered red brick, an old shingle roof, two white front windows with window units, and the white metal carport on three brick columns. "2207" runs down the middle column.
- **The carport:** stained, cracked concrete, three chairs bunched by the door, a little table and an ice chest, a Cowboys sign in the window beside the door, a second window by the far column, a wall lantern and the screen door. Click the screen door to open or close it. It swings shut on its own unless you're standing in it. Click a chair to sit, then press any move key or **Stand up** to get up.
- **The yard and street:** patchy grass, the green hose cart and blue bucket, the cracked driveway, the sidewalk, the grass strip, the storm drain, the street, the curb on the far side, both neighbors (with the grill, trash carts and meter beside the right-hand one), the bottle in the street, more houses, big trees and the wooden utility pole.

**The ☀ button (or the O key)** opens the outside panel:
- **Time:** Day (Louisiana June), Sunset, Night (the original look) or Rain.
- **Memory Mode:** warm, faded color, a soft vignette and quiet music. You can **add a memory**, which is a marker with a title, a note and an optional photo, right where you stand. Memories stay in this browser only. They are never uploaded.
- **June 2014 camera:** stands where the street photo was taken, with the same wide framing. Move to leave it.
- **Walk-up approach:** a slow walk from across the street to the front door. Tap or press a key to stop it.
- **Go to the carport** and **Back inside**.

You'll hear birds, cicadas, wind, rain and the odd car. All of it is quieter when you're inside.

Address options: `?time=day|sunset|night|rain`, `?memory=1`, `?view=june2014`, `?mirror=0|1`, `?noexterior`.

**Laid out like the photo:** the street photo is the mirror image of how the house model was built. So the view is shown flipped left-to-right: the carport and front door are on the right and the two front windows on the left, just like June 2014, and the inside turns with it. Piano keys, pedals, family photos, the clock and anything with writing are flipped back so they still read correctly. Nothing was moved or rebuilt. To see it the original way, use **⇋ Layout** in the ☀ panel or add `?mirror=0`. VR always shows the original way.

**What's best guess:** these are easy to change in `EXT` at the top of `js/exterior.js`: the back of the house and the side windows, the siding in the gables, the houses across the street and further down, and the tree positions.

Settings are saved per device in the browser and never sent anywhere. Add `?off=tv,room` (any of tv, discs, consoles, retro-pc, pianos, room, exterior, mirror) to the address to switch a part off, or `?noupgrades` to get the original house.
