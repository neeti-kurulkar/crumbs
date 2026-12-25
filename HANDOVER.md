# Crumbs: handover

Written 24 December 2026, at the end of the first long session. `CLAUDE.md` says how the project works. This file says **where we are, how we got here, and what to do next**.

## Right now
- One case is playable from start to finish: **The Good Teapot, revision 6**.
- The user is **testing it with more people and collecting feedback**. They asked for no other changes to the case until that comes back.
- **Do not change the case on your own.** Wait for the feedback, look for patterns, suggest, then ask.
- The game was last reset to a fresh start.

## How to run it
`npm run dev -- --port 5199`, then `http://localhost:5199/`. In the desktop app, `preview_start` with the name `crumbs` does the same.

**To reset it for a new tester:** use a private window, press "Play again" after a finished case, or run `crumbs.file.restart(); localStorage.clear(); location.reload()` in the console. Each browser keeps its own progress.

## The case as it stands (spoilers)
**What happened:** it was film night upstairs. Bruno slipped down to make everyone tea as a surprise and dropped the teapot. He tidied up in the dark after the power went, hid the pieces to mend later, and pretended he had been watching.

**The one lie:** Bruno says he was "Upstairs with the others, on the cushion at the back."

| Animal | When they heard the crash | How they are cleared |
|---|---|---|
| Margot | On the sofa with Odette | Odette agrees. In the photo |
| Odette | On the sofa with Margot | Margot agrees. In the photo |
| Gerald | Behind the sofa, screaming | Margot heard him. In the photo |
| Pip | On the rug with the popcorn. **Nobody backs this up** | Only the photo shows them there. Also too small for the kettle |
| Colin | Alone in the pantry, and says so | He eats paper, but the napkins are not nibbled |
| **Bruno** | On the cushion at the back. **Nobody backs this up** | The cushion is empty in the photo |

**The main things to see:** the photo on the fridge, the big swipe through spilled tea under the shelf, six un-nibbled napkins, two untouched popcorn bowls, and the heavy kettle. There are 16 clues and 11 ways to reach the answer.

### Known soft spots, left in on purpose
The user chose to change only Pip's story after the first playtests. These are still there:
- **Bruno's "I do like it when a film ends happily"**, against Margot's "the power went off before the end", can catch him by conversation alone.
- **Colin's complaints about always being blamed** make him seem innocent. One tester ruled him out for exactly that reason.
- Suggested but not decided: Colin should be the real culprit in a later case, so players do not learn to ignore him.

### Playtests so far (revision 5, two people, both solved it)
1. Solved it at once by talking to everyone and comparing stories. Used nothing in the room.
2. Looked around, found the photo, compared it with the stories. Chose Bruno over Colin because "Colin gets blamed for everything".

Neither found or needed every clue. **Ask about future testers:** did they look around or only talk, who they suspected first, what changed their mind, how long it took, whether they had fun, and whether they could say *why* it was Bruno. If they only talked, ask whether the happy ending line did it.

## How the case got here
Useful so the same ideas are not suggested twice.

| Version | Hung on | Why it went |
|---|---|---|
| Birthday cake | A white feather | One clue solved it. Bruno and Margot had been sculpted around this case |
| Teapot 1 | Clock, tiny key, flour | Every clue cleared someone, none led to Bruno. Facts were buried in jokes |
| Teapot 2 | Cocoa-stained apron | Too easy. The user saw the apron and accused him at once |
| Only discussed | A slip of the tongue. A wiped counter. Six visits in one night | Too obvious, or hung on one trick, or not the story they wanted |
| Teapot 3 onwards | Film night, many small steps | The user's idea. Liked |

**Turned down for this case:** popcorn stuck to the animals, floury footprints, film cushions, iced biscuits, personalised mugs, Pip's drawing, a floury smudge, a missing spoon, plasters, a crooked lamp, and a paw print in the tea, which was built and then removed because nobody else has big paws.

**The lesson:** what you can see should narrow it down. The culprit's own *story* should be what gives them away.

## Working with this user
- **Offer a few short ideas with one recommendation, and let them choose.** They turn down a lot, quickly, and that is how they find what they want. If several in a row miss, ask what puts them off.
- **Do only what they asked.** "Do only the Pip one" meant exactly that. If something else has to change with it, say so.
- **Do not build something they have not agreed to.** The popcorn idea was stopped halfway for this reason.
- They notice visual faults straight away. Look at every new model up close before showing it.
- They like being told honestly when something is weak, with the reason.
- Plain language, short messages, and spoilers marked as spoilers.

## What to do next
In rough order, but the user decides:
1. **Watch new players use the December 25 controls** (map, edge arrows, notebook, guided start). Offered but not agreed: an "I know who did it" button on the notebook.
   **Wait for the playtest feedback on the case**, add it to `MYSTERY-GUIDE.md`, and adjust the case.
2. **Case two.** Read `MYSTERY-GUIDE.md` first, and agree the story before building. Ideas are listed there. Consider making Colin guilty.
3. **Choosing between cases.** Only one case can load now: `src/inside/main.ts` imports `good-teapot.json` directly, and `scripts/test-rules.mjs` tests that file by name. A second case needs a way to pick by date, plus `?case=` for testing. `SPEC.md` describes the daily rules.
4. **Speed.** Much improved on 25 December: simpler models, three drawing levels, and still views are only redrawn when an animal moves. Check how it feels on real weak laptops and phones.
5. **A real phone.** Never tried.
6. **Then:** streaks, souvenirs, sound, the other three rooms, and about 30 cases for launch.

## Things that will trip you up
- **The guided start shows once per browser.** `localStorage.clear()` brings it back for a new tester; "Play again" does not.
- **Hover labels only appear on things that do something**: animals, closed doors and drawers, the lever, the photo. Place names and "Walk here" annoyed the user. Small clues get no label, so sweeping the mouse does not find them.
- **`main` is the code and `gh-pages` is the live game.** Publish with `npm run deploy`. The repository is public, so keep private things out of it, and remember these notes contain spoilers.
- **Changing the drawing size wipes the picture.** Always render again straight away (`setRatio`, `resize`), or the page flashes. That was the blue blinking of 25 December.
- **Raise `revision` in the case file** when clues or answers change, and change the number in `scripts/test-rules.mjs` to match (`crumbs:case:good-teapot:6`).
- **Furniture changes need three steps:** `await crumbs.save()` in the browser console, `build_kitchen.py` in Blender, which takes about a minute, then `npm run models`. Otherwise the page shows plain furniture and a console warning. Clue models in `props.ts` do not need this.
- **Old warnings linger in the browser console.** Check whether they say "from an earlier page load".
- **Screenshots can fail when the app's window is hidden.** `crumbs.sheet()` saves pictures to `.sheets` instead. Delete that folder afterwards.
- **Test commands mark clues as found.** Always reset at the end, or the next tester starts halfway through.
- **Editing files while a browser test runs reloads the page** and breaks the test.
- **Animals wander**, so a clue or another animal is sometimes blocked for a moment. In tests, `X is hidden by Y` in `questionAll()` is usually this, not a bug.
- **Unused clue models** from older versions are still in `props.ts`: flour, clock-face, splash, mugs, apron and leaflet. They are free to reuse.
- `blender/build_photo_film_night.py` shows how to stage a photo clue with the real animals.

## Which file to read for what
| For | Read |
|---|---|
| How the project works, and what the user likes | `CLAUDE.md` |
| Writing or changing a case | `MYSTERY-GUIDE.md` |
| The animals | `CHARACTERS.md` |
| The room, slots and models | `KITCHEN.md` |
| Rules of play, the daily system, budgets | `SPEC.md` |
