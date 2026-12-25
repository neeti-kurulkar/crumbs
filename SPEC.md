# Crumbs: spec and build plan

A daily 3D detective game. Spin a tiny room, find the evidence, accuse an adorable animal.

## 1. Goals

- A case takes 2 to 4 minutes, and everyone gets the same case each day.
- Looking around the 3D room *is* the puzzle.
- Every case can be solved by logic, without guessing.
- It runs entirely in the browser, on phones and desktops.

**Not in version 1:** accounts, leaderboards, multiplayer, voice acting, two-culprit cases, random case generation.

## 2. A round, step by step

| Step | What the player sees | What they can do |
|---|---|---|
| Intro | Room pops open, one line describes the crime | Tap to start |
| Investigate | The diorama, six suspects, a notebook | Rotate, zoom, tap objects and suspects |
| Accuse | Suspect line-up | Pick one and confirm |
| Wrong | Offended suspect gives an alibi | Return to investigating |
| Solved | Spotlight, confession dance, excuse | Share, see streak and souvenir |
| Unsolved | After 3 wrong accusations, the culprit confesses anyway | Share, see the explanation |

After the case ends, a short recap shows how each clue narrowed the suspects.

### Rules
- Three accusations. The player may accuse at any time.
- No timer.
- Everyone tells the truth, except the culprit, who tells one lie.
- An alibi always points towards a clue that rules out that suspect.
- Red herrings are allowed, but something in the room must explain each one.
- Winning means finding the culprit within three accusations. Only a win extends the streak.

### Controls
| Action | Mouse | Touch | Keyboard |
|---|---|---|---|
| Rotate | Scroll with two fingers, or drag sideways (a held mouse button never tilts the view) | One-finger drag | ← → |
| Zoom | Wheel | Pinch | + and - |
| Inspect | Click | Tap | Tab to an item, Enter |
| Close or back | Click outside | Tap outside | Esc |

## 3. Cast

Six regulars: Gerald (frog), Margot (duck), Odette (flamingo), Bruno (bear), Pip (mouse) and Colin (goat). Personalities, relationships and usable facts are in [CHARACTERS.md](CHARACTERS.md).

- Short: Gerald, Margot, Pip. Tall: Odette, Bruno, Colin.
- Their looks never refer to a particular case. Tears, crumbs and the like are extras a case switches on.

## 4. Cases

How to write one, with the first case worked through, is in [MYSTERY-GUIDE.md](MYSTERY-GUIDE.md).

## 5. Playing a case

- **Asking questions:** tap an animal, then choose from two questions. Answers go in the case file.
- **Things to work out:** the case page lists three questions, each with one subtle hint if you ask. It never says how close you are.

### The case file
It is a red notebook in the bottom corner, always on screen. New clues are seen flying into it, and "Make a note about Pip" in a conversation opens that page.

- **Case:** what happened, and where accusations are made. After the ending, it shows how each deduction worked, with the player's own pictures.
- **Suspects:** height, hands and habits are always shown. What they said appears once asked. The player adds a verdict (not sure, suspicious, cleared), free notes and pinned clues.
- **Clues:** a picture taken when it was found, a plain description, and buttons to pin it to suspects.
- **After the ending,** the case page lists every clue that was missed, and "Show me" walks the player to it. This does not change the shared result.
- **The game never crosses anyone off or says whether a verdict is right.** Marking someone cleared only fades their picture.
- Progress and notes are saved in the browser after every change.

## 6. Daily system

- Day number is the count of local calendar days since launch, so a new case arrives at local midnight. Compute it from calendar dates, not elapsed hours, so clock changes cannot break it.
- Cases run in a fixed order. When they run out, the list repeats, labelled as a rerun.
- Four rooms rotate weekly. The kitchen is the trial room, and the other three are only built once it works.
- `localStorage` holds the current case progress, streak, history, souvenirs and settings. Refreshing resumes the case.
- A developer-only `?case=good-teapot` link opens any case.

Share text, with no spoilers beyond who was accused:

```
🍪 Crumbs #12
🐸❌ 🦆✅
3/3 crumbs found · Crumb trail 5
```

Showing animals could reveal the culprit in group chats, so **the default hides them**: `❌✅`. Animals are an opt-in setting.

**Accepted limits:** answers can be found in the code, changing the device clock changes the day, and clearing browser data loses the streak.

## 7. Look and sound

**Style: handmade clay toys in a dollhouse.**

- **Room:** a cutaway with two slightly wonky walls and a thick floor, floating on a plain pastel background. The camera swings about 80 degrees, so the backs of the walls never show.
- **Shapes:** chunky and rounded, with no sharp edges or thin parts. Props are about 20% too big.
- **Animals:** head about half the total height, small dot eyes set wide, stubby limbs, one accessory each. Each must be recognisable as a black silhouette.
- **Surface:** matte clay with faint dents and thumbprints, strongest on the animals. No fur or feather strands: feathers and tufts are pressed clay shapes.
- **Colour:** butter-yellow walls, sage cupboards, cream and terracotta floor. Animals use stronger colours than the room, so they stand out.
- **Light:** warm window light with soft shadows.
- **Movement:** characters animate at about 12 poses a second for a stop-motion feel. The camera stays smooth.

### How it is made
- All characters, clues and key props are original Blender models. References guide mood and proportions only and are never copied.
- Small background props may come from libraries if the licence allows it, after restyling. Record the source, author and licence of each.
- Each animal starts from simple rounded shapes, merged so they blend like clay, then simplified for the browser. Eyes, beaks and accessories stay separate.
- Dents and thumbprints are calculated in the browser from surface position, so models need no texture maps. Soft contact shadows are baked into vertex colours in Blender.
- Check the look in Three.js early, because Blender materials do not transfer exactly.

### Style test, before any other art
Margot beside one kitchen corner with the cake, shown in the browser. Agree the look here before making the rest.

### Presentation
- Clues get no glow. A gentle wiggle appears after 45 seconds without finding anything.
- Squashy idle breathing. Suspects' eyes follow the pointer.
- Mumbled, pitch-shifted chatter per animal. Sound starts after the first tap and has a mute button.

**Accessibility:** colour is never the only clue, text has strong contrast, all items are reachable by keyboard, and reduced-motion settings turn off wiggles and camera swoops.

## 8. Technical design

- **Stack:** Vite, TypeScript and Three.js. Menus and notebook are plain HTML over the canvas.
- **Assets:** Blender to GLB with compressed meshes. One GLB per room, one per animal.
- **Animals:** shared skeleton where proportions allow, with idle, talk, offended and confess animations. Odette's long neck and legs may need her own rig.
- **Rooms and cases are separate.** Room models contain no clues. Cases place props into named slots (see KITCHEN.md).
- **Naming:** `slot_*` for places a case can use, `open_*` for things that open, `stand_*` for suspect positions.
- **Lighting:** baked where possible, with one live shadow-casting light.

| Budget | Target |
|---|---|
| First load | Under 6 MB |
| Triangles on screen | Under 150,000 |
| Draw calls | Under 100 |
| Frame rate | 60 fps desktop, at least 30 fps on a mid-range phone |

```
src/
  main.ts          startup
  game/            round state, accusations, daily, saves, sharing
  scene/           renderer, camera, picking, animation
  ui/              notebook, line-up, results
cases/             one JSON file per case
public/models/     GLB files, shrunk by `npm run models`
blender/           source .blend files
scripts/           case checker
```

Game rules stay separate from Three.js, so they can be tested without a browser.

## 9. Build plan

### Milestone 1: Is it fun? (grey boxes)
Simple shapes for the room and suspects, with the complete teapot case.
- [ ] Project setup, camera, picking
- [ ] Notebook, questions, accusations, ending
- [ ] Case checker and rule tests

**Done when** someone who hasn't read this spec can finish the case unaided. If finding clues is dull, fix that before making any art.

### Milestone 2: Is it cute? (one finished slice)
- [ ] Style test: Margot and one kitchen corner, approved in the browser
- [ ] Kitchen and its props
- [ ] The other five suspects
- [ ] Animations, lighting, sounds

**Done when** the teapot case looks finished and meets the budgets on a real phone.

### Milestone 3: Is it daily?
- [ ] Day selection, saves, streak, sharing, souvenirs
- [ ] Six more cases, all in the kitchen

**Done when** seven days can be played in sequence by changing the date, and all cases pass the checker.

### Milestone 4: Launch
- [ ] Accessibility, phone and browser testing
- [ ] Build the other three rooms
- [ ] At least 30 cases across the four rooms
- [ ] Publish to static hosting

## 10. Main risks

| Risk | Response |
|---|---|
| Finding clues becomes pixel hunting | Generous tap areas, delayed wiggle, test in Milestone 1 |
| Players memorise the traits | Use facts that change daily |
| Six characters take too long | Shared body and rig, approve Margot before the rest |
| Cases run out | Data-only cases, reusable rooms, 30 ready at launch |
