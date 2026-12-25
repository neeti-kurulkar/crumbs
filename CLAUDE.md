# Crumbs

A daily 3D detective game in the browser. You stand in a clay-style kitchen, look for clues, question six animals and accuse one. Frontend only: Vite, TypeScript, Three.js, with models made in Blender.

**Start here in a new session, then read `HANDOVER.md`** for where things stand and what to do next. After that, whichever of these the task needs:

| File | What is in it |
|---|---|
| `MYSTERY-GUIDE.md` | How to write a case. Read before touching `cases/` |
| `CHARACTERS.md` | The six animals: personality, secrets, relationships, facts cases can use |
| `KITCHEN.md` | The room, areas, clue slots, how models are made, console checks |
| `SPEC.md` | Rules of play, the case file, daily system, budgets, milestones |

## Run it
- `npm run dev -- --port 5199`, then open `http://localhost:5199/`. Live: https://neeti-kurulkar.github.io/crumbs/
- **`npm run deploy` publishes it.** It pushes the built game to the `gh-pages` branch. Pushing `main` alone does not update the live game.
- `old/` holds the first style test and the old dollhouse view, only for reference (`/old/style-test.html`, `/old/kitchen.html`).
- `?tools` adds a crumb hunt and shows every clue spot. `?quality=0`, `1` or `2` forces a drawing level.

## Where things are
- `cases/*.json`: one file per case
- `src/game/`: `state.ts` rules and saving (no drawing), `book.ts` case file and dialogue, `props.ts` clue models, `cast.ts` what the case file says about each animal
- `src/inside/`: `main.ts` ties it together, `visitor.ts` moving about, `nav.ts` path-finding, `plan.ts` areas and slots, `furnish.ts` furniture and contents, `finish.ts` swaps in Blender's version, `checks.ts` console checks, `map.ts` the map, `coach.ts` the guided start, `models.ts` loading, `quality.ts` drawing levels for weaker computers
- `src/kitchen/`: `room.ts` the original furniture, `layout.ts` slots and animal routes, `animals.ts` roaming
- `blender/`: `clay_kit.py` shared tools, `animals.py` the cast, `build_*.py` scripts

## Rebuilding models
Blender is at `C:/Program Files/Blender Foundation/Blender 5.3/blender.exe`. Run it in the background with `-b --factory-startup -P blender/<script>.py -- <project folder>`.
- **After any rebuild, run `npm run models`.** Blender writes to `blender/`; this shrinks the results into `public/`, which is what players download.
- **Animals changed:** `build_animals.py`. Add a name at the end to preview one animal in `blender/preview.png`. Then run `build_portraits.py` on `blender/animals.blend`.
- **Furniture changed:** open the game, run `await crumbs.save()` in the browser console, then `build_kitchen.py`. Skip this and the page falls back to plain furniture with a console warning.
- Clue models in `props.ts` need no rebuild.

## Check before saying it works
- `npx tsc --noEmit`, `node scripts/check-cases.mjs`, `node scripts/test-rules.mjs`
- In the browser console: `crumbs.opening("ring")` on a fresh case (name the clue at the scene), `crumbs.clueWalk()`, `crumbs.questionAll()`, `crumbs.playthrough()`, `crumbs.slots()`, `crumbs.access()`, `crumbs.bench()`. They mark clues as found, so finish with `crumbs.file.restart()` and `localStorage.clear()`.
- **Look at it.** `await crumbs.sheet("name", ["pantry", "open:washer"])` saves pictures to `.sheets/name.jpg`. Checks passing does not mean it looks right: floating cups and flat labels once passed them all.
- When the browser pane is hidden, animation is throttled. Use `crumbs.run(seconds)`, and trust `crumbs.bench()` over counted frames.

## What the user wants, learned the hard way
- Quirky and cute, with personality in small details.
- To be **in** the kitchen, not looking at a diorama. They stand there as themselves. A small hopping bunny was tried and disliked: too low, and moving and jumping were not fun.
- Controls nobody has to explain. Testers got lost with the mouse and never noticed the old "Case file" button. Holding the mouse button must not tilt the view.
- Being able to step back, or jump straight to another area, from anywhere.
- **If the game mentions something, it must be there in 3D.**
- Models that read clearly as what they are. Nothing floating, flat stickers on curved things, or placeholder shapes.
- A balanced mix of clues. Never a case that hangs on one trick, however clever.
- Clues that are not obvious, but a case that is clear: plain answers, and a trail that leads to the culprit.
- Big, obvious things to look at that still need thinking about: a photo with someone missing, a hurried swipe through spilled tea. Never something only one animal could leave: a paw print was too obvious. Small bits stuck to the animals, footprints, cushions and biscuits were all turned down.
- Very little help: three subtle hints per case, and no progress counters.
- The game never crosses suspects off. The player does that.
- To see a plan or design before big builds.
- Each case opens at its own crime scene, so the first thing they see is what the introduction just described.

## Decisions already made
- Name: Crumbs. A daily game, with one case a day at local midnight.
- Four rooms eventually, changing weekly. The kitchen is the trial. Rooms know nothing about crimes.
- Everyone tells the truth except the culprit, who tells one lie.
- Three accusations, no timer, spoiler-free sharing.

## Where things stand (24 December 2026)
**Done:** the kitchen, six sculpted animals, moving about, the case file with notes, and one playable case, The Good Teapot, revision 6 (film night).

**Not done yet**
- More playtesting. Two people solved revision 5. Revision 6 is out with new testers, and the case should not change until their feedback is in.
- A real phone has never been tried, only phone-sized screens on a computer.
- Speed: there are three drawing levels, chosen by a quick trial while loading. Without a graphics card it ran at about 45 to 50 frames a second in Chrome's software mode. The download is about 1.7 MB.
- The daily parts: a new case each day, streaks, souvenirs. Only one case exists. At least 30 are wanted for launch.
- The other three rooms. Sound. Idle animations beyond breathing and glancing.
