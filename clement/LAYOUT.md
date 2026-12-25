# 1013 Clements St, Lake Charles, LA 70601: layout notes

The front yard of the other grandparents' house, first pass. Open `clement/index.html`, or use the link on the Rose Street start screen.

## What the map data says (checked)
| Fact | Source |
|---|---|
| Matches as **1013 CLEMENTS ST** (official name has an *s*), 1001–1199 block | U.S. Census geocoder |
| 30.228822 N, 93.206893 W | U.S. Census geocoder |
| Clements St runs straight east–west | OpenStreetMap |
| Block: Clements St (south), Bank St (west), Louisiana Ave (east), S. Division St (north), about 137 m × 106 m | OpenStreetMap |
| House is on the north side of the street, so it faces south | Census (left side of the street line) + photos |
| Inside the Charpentier / Lake Charles Historic District (National Register, 1990) | NPS / Wikipedia |

OpenStreetMap only has interpolated house numbers on this block, with no building outlines. Its tax-lot shape and exact lot position aren't public in what I could reach, so the lot is placed as the **second lot east of Bank St** (estimate).

## From the November 2013 street photos
- Two-storey house: white lap siding, dark green trim, steep front gable with a green gable face and white trim, dark shingles.
- Full-width front porch: green floor, green lattice skirt, white posts, fretwork frieze and corner brackets. It wraps around the east side.
- Upstairs balcony on the porch roof with plain square white pickets, wrapping down the east side. Under the gable: three big single-pane windows side by side and a dark glass door to their right, rising almost to the gable's white base band (which sits above the side eaves).
- Plain square white porch posts with small white fan brackets and a thin spindle band under a deep green fascia. The gable face is dark green with a thin white inset outline.
- The yard trees by the drive are tall, straight-trunked oaks (water or laurel oak type) with high crowns, not spreading live oaks. The cedar in front of the porch has a very thick red trunk.
- Dark green front door with a screen door. "1013" is on the door.
- White picket fence, a tall red-barked tree in front of the porch, and a utility pole at the fence line.
- Double wrought-iron gate with an arched top and a band of circles, onto a gravel drive and yard. A wooden privacy fence east of it, with brick at its base.
- Big oaks over the gravel (one has a white sign on its trunk), a detached white garage, and a picnic table out back.
- Crape myrtles along the sidewalk, a no-parking sign by the curb, and a two-storey white neighbor with blue trim to the west.

## Estimates (in metres, `x` east, `z` toward the street, fence line at `z = 0`)
| Item | Value |
|---|---|
| Lot | x −11 … 20 (≈31 m wide), back fence at z −34 |
| House main body | x −6.6 … 2.2 (8.8 m), front wall z −6.2, depth to z −19 |
| East wing | x 2.2 … 5.6, z −9.45 … −19.4 |
| Porch | depth 2.6 m, floor 0.62 m up, 3 steps |
| Eaves / ridge | 6.25 m / 11.3 m |
| Driveway gate | x 3.35 … 8.75 (5.4 m, two leaves) |
| Garage | x 2.0 … 8.4, z −21.6 … −28.2 |
| Sidewalk / curb / street | sidewalk z 1.25 … 2.45, curb z 4.45, street 8 m wide |
| Bank St | centreline at x −32 |

## How it's built (second pass: more realism and house detail)

The code is split into modules in `clement/js/`: `kit.js` (geometry batching and procedural textures), `materials.js`, `house.js`, `site.js`, `plants.js` and `main.js`.
- **House:** the siding has real lap courses. There are corner boards, a water table and a frieze, and the windows have recessed double-hung sashes, crowns, louvered shutters and a view of rooms behind the glass. The porch has plain square posts (matched to the photos), a spindle frieze, small fan brackets, a beadboard ceiling, a balcony with balusters, a paneled front door, a screen door with brass "1013", a lantern, a mailbox, a bench, a rocker and pots. There are also gutters and downspouts, roof vents, brick piers with lattice, an electric meter and an AC unit.
- **Yard:** the picket fence has posts and caps, and the iron driveway gate swings open. The driveway is gravel, the sidewalk is jointed, and the street has curbs, gutters and a storm drain. Utility poles carry wires and a service drop.
- **Plants:** live oaks, a cedar and crape myrtles are made of thousands of leaf cards that sway in the wind and cast dappled shadows. The lawn has grass tufts and there are fallen leaves.
- **Light:** a physical sky and sun with soft shadows. PCs also get ambient occlusion (press **O** to toggle it). Phones use lighter settings.
- Porch furniture, the door style, the house colours on the back and the houses across the street are *typical-of-the-era* guesses, not taken from the photos. Tell me what's really there and I'll match it.

## Third pass: inside the house, a working computer and build mode

New modules: `furniture.js` (the furniture catalogue), `pc.js` (the computer) and `editor.js` (build mode).
- **Inside:** the front door opens into a front room with hardwood floors and wallpaper. A cased opening at the back leads to a kitchen with vinyl flooring. There are baseboards, crown moulding, a chair rail, window casings with curtains and two ceiling lights. Your eyes adjust when you walk in: the sky light dims and the exposure rises. **The room layout inside is an estimate.** There are no interior photos, so tell me where the rooms really were and I'll move them. The side wing is still closed off.
- **The computer:** walk to the desk in the front room and press **E** (or tap it). The camera sits you down. From then on, your real mouse moves the cursor on the screen and your real keyboard types into it. **Esc** stands you up. It's an original late-90s style desktop called "Clements 98" with a painted mountain-lake wallpaper. Apps: Web Browser, Notepad, Paint, Mines, My Computer and Recycle Bin. The websites are original and offline: a family homepage with a guestbook, a fishing page, a gumbo recipe, an arcade with Snake, a weather page (demo, no real data) and more. Notes, drawings, guestbook entries and high scores are saved in your browser. It isn't Microsoft Windows, and it can't reach the real internet.
- **Build mode:** press **B** (or the BUILD button on a phone).
  - **Move:** click a piece to select it and drag it to move. The wheel or **R** turns it, and **Delete** removes it.
  - **Furniture:** add pieces from the categories.
  - **Walls:** draw plain walls or walls with a doorway, and choose plaster, wallpaper, sage, siding or brick, at half, full or tall height.
  - **Room:** drag out a new room to extend the house. It gets a floor, piers, walls, windows, a door, a roof and a light.
  - **Deck:** drag out a deck.
  - **Saving:** your changes save in the browser automatically. **Save file** and **Load file** move a layout between devices, and **Undo** and **Reset layout** are there too.
  - The original house walls can't be cut open; new walls and rooms go next to them.
- **Textures:** PCs now get 1024 px procedural textures with 16x anisotropic filtering. Phones keep 256 px so they stay smooth. Add `?tex512` to the address to use the middle setting.

## Questions for you
1. Is there a gate in the picket fence and a walk to the steps (I added one), or did you go in through the driveway gate?
2. What does the sign on the oak say? What kind of tree is the tall one in front: cedar or cypress?
3. How deep does the yard go, and what's behind the wooden fence on the east side?
4. Mailbox, porch swing, rocking chairs, flower beds, a dog, a car usually in the drive?
5. Which year should it look like?
