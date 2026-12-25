# The kitchen: layout plan

Approved. Steps 1 and 2 of the build order are done in plain shapes (`old/kitchen.html`). The clay style stays as it is in the style test.

## Two layers
**The kitchen is permanent and knows nothing about any crime.** Each case brings its own layer on top, and takes it away afterwards.

| Permanent kitchen | Brought by each case |
|---|---|
| Walls, furniture, appliances | The crime scene, such as a cake or an empty trophy stand |
| Everything that opens | Clues, red herrings and jokes |
| Everyday props: mugs, teapot, plant | Changes to everyday props: moved, missing, broken |
| Standing spots and routes | Who starts where, what they carry or wear |
| Zone cameras | Mood: morning, night, rain, bunting |

Adding a crime means a new case file, plus a few new props when needed. The kitchen model does not change.

## Size and shape
- About 6.4 m wide and 5.2 m deep, up from 3.5 by 3.3. That is nearly three times the floor.
- A walk-in pantry, 1.8 m by 1.4 m, sits behind the back wall and is entered through a doorway.
- Still two walls and two open sides, so the dollhouse view is kept.
- **Tall things go against the walls, low things go at the front.** Nothing in front may hide a clue completely from every angle.
- Walkways are at least 0.8 m wide, enough for Bruno.

## Zones

| Zone | Place | Contents | Opens |
|---|---|---|---|
| Sink | Back wall, left | Sink, dish rack, bin | Under-sink cupboard, bin lid |
| Stove | Back wall, centre left | Oven, hob, big pot, hood | Oven door, pot lid |
| Counter and shelf | Back wall, centre | High shelf, mugs, teapot, bread bin | Two cupboards, bread bin |
| Walk-in pantry | Behind the back wall, right | Shelves on three sides, jars, sacks, hanging bulb | Pantry door |
| Fridge | Back wall, far right | Food, notes and magnets | Fridge, freezer |
| Window bench | Left wall | Cushions, curtains, plant | Bench lid |
| Dumbwaiter | Left wall, between bench and back door | Hatch, small lift, bell, up and down lever | Hatch |
| Back door | Left wall, front | Mat, coat hooks, umbrella stand | Back door |
| Island | Middle | Fruit bowl, chopping board, stool | Three drawers |
| Feature spot | Front left | Clear floor, 1.4 m across, for a centrepiece the case brings. Empty or a plain side table by default | Nothing |
| Dining table | Front right | Table, two stools, rug | Nothing, but look underneath |

That is 16 things to open. A case can bring more, such as a cake dome.

### Walk-in pantry
- Tap the doorway and the camera glides inside. From there the player looks around the shelves, then backs out.
- From the overview only the doorway shows, so it feels like a secret room.
- One animal fits inside at a time. The bulb is lit and the door ajar when someone is in there, so nobody seems to vanish. They can also be questioned from the notebook.

### Dumbwaiter
- Open the hatch to see what is on the lift. Pull the lever and it rattles off, returning with whatever was upstairs or in the cellar.
- That gives it three loads to check: kitchen, upstairs and cellar. A small arrow dial shows where it is.
- **Only short suspects fit inside.** Gerald, Margot and Pip could have used it; Odette, Bruno and Colin could not. A sign by the hatch says so, so it can be a fair clue.
- Pip sometimes rides it for fun.

## Slots: where cases put things
The room has 49 named, invisible slots, two to six per zone. The dumbwaiter has one for each of its three loads.

| Slot type | Example | Holds |
|---|---|---|
| Surface | `island.top` | Objects |
| Inside | `fridge.shelf` | Objects, seen once opened |
| Wall | `fridge.front` | Notes, photos, stains |
| Floor | `backdoor.mat` | Prints, spills, dropped things |
| Under | `dining.under` | Things found by looking low |
| Feature | `feature.main` | Large centrepieces |

- Each slot has a size (small, medium, large), and its zone camera is known to see it.
- Trails, such as crumbs or footprints, are drawn between any two slots.
- Everyday props sit in slots too, so a case can move, swap or remove them.
- The crime scene can be **any** zone. The feature spot is only there for things that need floor space.

### Checking it against six different crimes
| Crime | Scene | Uses |
|---|---|---|
| The good teapot is missing | High shelf | Everyday prop removed, dust ring left behind |
| Bruno's birthday cake was eaten | Feature spot | Cake table brought in, crumb trail, stool |
| Jam exploded | Stove | Splats on wall and floor, pot lid |
| Odette's ice sculpture melted | Dining table | Puddle, freezer left open |
| Pip's button collection was stolen | Island drawer | Empty tin, buttons in several slots |
| Someone let the rain in | Back door | Wet prints, umbrella stand, night mood |

All six work with the same room. The pantry and dumbwaiter also allow crimes about hiding, smuggling and getting away unseen.

## Opening things
- Tap to open, tap again to close. Doors swing, drawers slide, lids lift, each with a small clay squash.
- Every one has a place inside for a clue, a red herring or a joke. Most days most hold a joke or ordinary contents.
- Opened things stay open, so players can see where they have looked.
- A case uses 3 to 5 clues, in at least two different zones, with no more than half hidden inside something.

## Getting around
- **Overview:** the whole room, as now.
- **Zone view:** tap a zone and the camera glides in. Swipe or use arrows for the next zone, and pinch or press Esc to go back.
- Zone views matter most on phones, where a bigger room makes everything smaller.

## Roaming animals
- 16 standing spots, one of them inside the pantry, joined by a loop around the island with short branches.
- Each animal waits 8 to 20 seconds, then may stroll to a free spot. At most two walk at once.
- Each has favourites: Bruno the fridge, Margot the window bench, Gerald the sink, Colin the bin, Pip the pantry, Odette wherever the light is best.
- They stop and face the player when questioned.
- They step aside when the player opens or inspects something behind them.
- **Where an animal wanders is never evidence.** Any location that matters is stated in a clue.
- With reduced motion on, they stay put.

## Keeping it fast
The style test runs at 36 frames a second on a laptop with Intel UHD graphics, so this comes first:
- Cut hidden and wasted geometry, especially the floor tiles. Whole scene, animals included, stays under 150,000 triangles.
- Bake the room's own shadows. Only animals and moving doors cast live ones.
- Lower the drawing resolution slightly when frame rate drops.

## Build order
1. **Blockout:** plain shapes at the right size, zone cameras, and grey stand-ins walking the routes. Check that every spot can be seen and tapped, including on a phone.
2. **Openables:** doors, drawers, lids, the pantry and the dumbwaiter working in the blockout.
3. **Clay pass:** finish the kitchen in the approved style and reach the speed target.
4. **Two cases:** the missing teapot, then the cake. The second proves a new crime fits without touching the kitchen.

## Checking the layout
Positions live in `src/kitchen/layout.ts`. After moving anything, open the page in development and run these in the browser console:
- `crumbs.slots()`: every clue spot is visible from its area, and hidden ones only after opening something
- `crumbs.routes()`: no walking route cuts through furniture
- `crumbs.crowd(20)`: 20 simulated minutes of roaming without collisions
- `crumbs.bench()`: how long a frame really takes

## If the game says it, you can see it
Anything a line mentions must be there as a model. In a detective game, a line about something invisible reads as a clue or a bug.

- Lines belong to the **contents**, not the door. If a case takes the lettuce, the lettuce line goes with it.
- Each opened thing shows its ordinary contents plus whatever the case adds. Contents must not hide a clue.
- A case fails its checks if a line has no matching prop.

| Opens | Ordinary contents to model |
|---|---|
| Under-sink cupboard | Eleven sponges |
| Bin | Bite marks on the lid, scraps |
| Oven | Toasted mittens |
| Pot | Soup |
| Left cupboard | Lids, no boxes |
| Right cupboard | Boxes, no lids |
| Bread bin | One baguette, tucked in |
| Pantry | Strings of onions, jars, sacks |
| Fridge | One wilted lettuce |
| Freezer | Peas, a snowball labelled "evidence?" |
| Bench | Six blankets, a very old biscuit |
| Dumbwaiter hatch | "Small animals only" sign, a different item from each floor |
| Back door | Rain, a bucket, a snail |
| Drawer 1 | Forks, all facing left |
| Drawer 2 | String, one of Pip's buttons |
| Drawer 3 | Takeaway menus from 1987 |

## Change of view: inside the kitchen
Replaces the outside view for play (the game page). The dollhouse (`old/kitchen.html`) may return as the opening shot or map.

A version where the player was a small, hopping bunny was tried and dropped: it felt too low, and moving and hopping were not fun. **The player is just themselves.**

- Eyes are 1.45 m up, a little above most animals, so counter tops are visible without any effort.
- 17 areas to stand in. The big arrows at the screen edges glide to whatever is next along the walls (the two tables and the island are reached by map or by tapping). The Map button shows the room from above (`src/inside/map.ts`, drawn from `SOLIDS` and `AREAS`). Two-finger scrolling looks around. Tapping the floor walks there. WASD and arrow keys also work.
- Tapping something moves in for a close look, crouching for low things and stretching for high ones. "Step back" or Esc returns to the area, and from there to the whole kitchen.
- Tapping the area name opens a list for jumping straight anywhere.
- Travel, height and gaze change in one smooth move. No bobbing, and no swinging the view towards the direction of travel.
- The room is 7 m by 6 m with four walls, 29 things that open and 80 clue spots.
- Height is still evidence for the suspects: short animals need a stool to reach high places.
- Animals step out of the way of whatever the player is looking at.

Console checks on the game page: `crumbs.slots()`, `crumbs.access()`, `crumbs.playthrough()`, `crumbs.clueWalk()`, `crumbs.questionAll()`, `crumbs.bench()`. `await crumbs.sheet("name", ["sink", "open:washer"])` saves pictures in `.sheets` for looking over the modelling. Add `?tools` to the address for the crumb hunt and clue spots.

## How the models are made
- **Animals:** sculpted in `blender/animals.py`. Run `blender/build_animals.py` then `npm run models` to rebuild the animals and the line-up picture.
- **Furniture:** laid out in `src/kitchen/room.ts` and `src/inside/furnish.ts`, then finished in Blender, which softens it, bends it slightly and bakes its shadows.
- After changing any furniture: open the game page, run `crumbs.save()` in the console, then run `blender/build_kitchen.py` and `npm run models`. Until then the page notices the mismatch and shows the plain version.
- Run Blender scripts as `blender -b --factory-startup -P blender/<script>.py -- <project folder>`.
