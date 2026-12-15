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
- **Windows 1, 3 and 4:** they open. You get outside air and sound, and the sheers move. Open windows also warm the room. Window 2 holds an AC.
- **Two ceiling fans:** the living-room fan and one over the domino table. The fan chain cycles off/low/med/high, and a separate chain switches the four-bulb light kit.

## Outside: 2207 Rose Street
Walk out the front door and you're under the carport. It's all one place, with no loading screen and no separate scene. Built from the June 2014 street photo:
- **The house:** weathered red brick, an old shingle roof, two white front windows with window units, and the white metal carport on three brick columns. "2207" runs down the middle column.
- **The carport:** stained, cracked concrete, a little step at the door, three chairs, a table and an ice chest in front of the long window, a round Cowboys star sign, a pennant and a "Cowboys fan" card in that window, a wall lantern and the screen door. Click the screen door to open or close it. It swings shut on its own unless you're standing in it. Click a chair to sit, then press any move key or **Stand up** to get up.
- **The yard and street:** patchy lawn with per-blade grass that sways in the wind (it stays off the house, the carport, the driveway, and the sidewalks), the green hose cart and blue bucket, the cracked driveway, the sidewalk, the grass strip, the storm drain, a two-lane asphalt street with markings and cars that drive the lanes (headlights and taillights follow day and night), the curb on the far side, both neighbors (the grill, trash carts and meter are beside the right-hand one), the bottle in the street, more houses, procedural oaks and pines that sway, and the wooden utility pole. Phones use fewer blades, simpler trees, and fewer cars so it stays smooth.

**The ☀ button (or the O key)** opens the outside panel:
- **Time:** Day (Louisiana June), Sunset, Night (the original look) or Rain.
- **Memory Mode:** warm, faded color, a soft vignette and quiet music. You can **add a memory**, which is a marker with a title, a note and an optional photo, right where you stand. Memories stay in this browser only. They are never uploaded.
- **June 2014 camera:** stands where the street photo was taken, with the same wide framing. Move to leave it.
- **Walk-up approach:** a slow walk from across the street to the front door. Tap or press a key to stop it.
- **Go to the carport** and **Back inside**.

You'll hear birds, cicadas, wind, rain and the odd car. All of it is quieter when you're inside.

### 🖥 Papa's PC: bigger screen and close-up
The CRT is a larger 17-inch class monitor and the picture fills more of the bezel. When you sit down, **Close-up** puts the camera square on the glass, looking straight at the middle of the tube, and sizes it to the free area above the buttons (and above the on-screen keyboard). The desktop is drawn at the size of that picture so the text stays sharp. **🪑 Chair** / **Chair view** goes back to the view from the chair and **🔍 Close-up** returns. Your choice is saved on the device. The desktop wallpaper is an old-style mountain landscape (blue sky, clouds, snowy ridges, green hills), and the icon names sit on a dark label so they stay readable.

### ✨ 2000s Games on Papa's PC
New desktop icons, also under Start → 2000s Games. They open full-window and work with a mouse and keyboard or a touch screen:
- **Nebula Pinball 3D:** a 3D space table with flippers, pop bumpers, a black hole, drop targets, top lanes, a bonus multiplier, missions and ranks from Rookie to Star Marshal.
- **Neon Stack:** glowing falling blocks over a synthwave grid, with hold, next pieces, a ghost piece, combos and levels.
- **Polar Ski:** a polar bear skis downhill. Dodge trees, rocks and snowmen, grab fish, ski through gates and spin off ramps.
- **Polar Bowl:** 3D bowling on an ice lane under the northern lights, with a polar bear bowler, ball curve and real 10-frame scoring.
- **Gem Swap:** match three, with Flame Gems and Star Gems.
- **FATE:** a shortcut card. FATE is a paid game, so it isn't included; the card links to the official stores.

All of these are original games written for this site. Best scores are saved on the device.

### 🌅 Real sunlight and time of day
- **Hour slider (4:30 am to 9:30 pm):** the sun follows its real path over north Louisiana in June. It rises low and orange, climbs high and white at noon, and sets red. Sky color, shadows, fog and the porch lights all follow it.
- **Sunrise** button and **🌅 Watch the sun come up**, a time-lapse from first light to mid-morning.
- **Match the real time of day:** uses your device's clock and updates every minute.
- **Front faces N / E / S / W:** which way the front of the house faces. It's set to east for now as a best guess. Change it if you know, because it decides when sun comes through the long window.
- **Inside:** daylight comes in through every window, with sun patches on the floor and soft beams of light in the morning and evening. Your eyes adjust when you walk from the bright yard into the house.
- **✨ Graphics:** Phone (fast, no shadows), High (sharp sun shadows) or Ultra (bigger shadow maps and a soft glow on bright lights; best on a PC). Phones start on Phone and computers on High.

Address options: `?time=7.5` (any hour), `?gfx=phone|high|ultra`.

Address options: `?time=day|sunset|night|rain`, `?memory=1`, `?view=june2014`, `?noexterior`.

**How it's laid out (from the family):** standing in the street, the carport covers the front of the rooms you can walk through. Under it, left to right: the front door with its screen door and a little two-tier step, then the long window behind the piano with the Cowboys signs and the chairs, then the window behind the two-seat couch at the far right. Left of the carport is the bedroom wing with the two window-unit windows, the hose and the bucket. The sage neighbor is on the left and the tan one, with the grill, is on the right.

**What's best guess:** these are easy to change in `EXT` at the top of `js/exterior.js`: the back of the house and the side windows, the siding in the gables, the houses across the street and further down, and the tree positions.

Settings are saved per device in the browser and never sent anywhere. Add `?off=tv,room` (any of tv, discs, consoles, retro-pc, pianos, room, exterior, rooms, layout, realism) to the address to switch a part off, or `?noupgrades` to get the original house.

## 📐 Layout editor

Shape the house on a grid. Open it from the ☀ panel outside (**📐 Layout editor**), or add `?layout=edit` to the link.

- Drag the brick-colored front wall parts toward the street to make them stand out. The porch with the chairs stays set back, the bedroom wing sticks out on the grass side, and the couch-window part sticks out toward the driveway. A part that sticks out more than the roof overhang gets its own roof carried out over it.
- The orange strip is the **wall bump inside by the recliner**. Drag its edges and depth. Pictures, the clock and sconces on that stretch of wall move onto it.
- You can also move the carport (edges, depth, columns), the front step, the sitting area, the wing windows, the left end of the house and the room boxes (closet, hallway, bedrooms, bathroom, kitchen). For now the room boxes are plan marks only.
- Tap anything to type exact numbers in meters. Undo/redo works (Ctrl+Z / Ctrl+Y).
- **Blockout:** ＋ Block, Column, Ramp, and Plank drop a primitive on the plan. Drag it to move, drag an edge to resize, drag the gold handle (or −15° / +15°) to rotate, and pick a color. **Block grid** (10 cm, 25 cm, 50 cm, or 1 m) snaps those edits. **🏠 Build it** places them in the yard. Undo covers them too.
- **Autosave** is on by default, and so are your editor settings. The last 30 versions are kept under **🕘 Versions**. **⬇ Export** saves a backup file and **⬆ Import** loads one, which is how you move a layout from your PC to your phone, because layouts are saved per device.
- **Rooms behind the living room doors:** Door 3 opens into the closet, Door 2 into the hallway and Door 1 into the kitchen. Off the hallway are 3 bedrooms and a bathroom. Each room box in the editor is built in 3D with walls, a floor, a ceiling light and simple furniture picked from its name (bed, kitchen, bath, closet, hall). Drag a box to move it, drag its edges to resize it, and drag the green doorways onto a wall to open it. Turn off **Build rooms in 3D** to keep them as plan marks only. The room positions are a first guess, so move them to match the real house.
- **📋 Copy for Claude** copies the whole layout as text. Paste it into your chat with Claude to have it made the default for every device.
- **🏠 Build it** rebuilds the 3D house and puts you back where you were. With **Build on close** checked, closing the editor builds for you.
- Safety net: if a layout ever stops the house from loading, the next load falls back to the last layout that built correctly. `?layout=reset` goes back to the default.
