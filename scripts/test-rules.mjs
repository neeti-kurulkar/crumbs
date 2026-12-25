// Plays the rules of the case without a browser.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CaseFile } from "../src/game/state.ts";

const data = JSON.parse(readFileSync("cases/good-teapot.json", "utf8"));
const disk = new Map();
const store = { getItem: (k) => disk.get(k) ?? null, setItem: (k, v) => void disk.set(k, v) };

let f = new CaseFile(data, store);
assert.equal(f.find("tray"), true);
assert.equal(f.find("tray"), false, "a clue is only new once");
assert.equal(f.find("nonsense"), false);
assert.equal(f.ask("colin", "crash"), true);
assert.equal(f.ask("colin", "crash"), false);
assert.equal(f.asked("colin", "else"), false);
assert.equal(f.knows("colin:crash") && f.knows("tray") && !f.knows("bowls"), true);
f.hint(data.deductions[0]);
f.write("colin", { text: "hooves!", verdict: "cleared" });
f.togglePin("colin", "tray");
f = new CaseFile(data, store);
assert.deepEqual([...f.found], ["tray"], "clues survive a refresh");
assert.deepEqual(f.notes("colin"), { verdict: "cleared", text: "hooves!", pins: ["tray"] }, "notes survive a refresh");
assert.equal(f.asked("colin"), true);
assert.deepEqual(data.deductions.map((d) => f.hinted(d)), [true, false, false], "hints stay open after a refresh");
f.togglePin("colin", "tray");
assert.deepEqual(f.notes("colin").pins, []);

assert.equal(f.accuse("colin"), "wrong");
assert.equal(f.accuse("colin"), "ignored", "the same wrong guess is not charged twice");
assert.equal(f.triesLeft, 2);
assert.equal(f.accuse("bruno"), "right");
assert.equal(f.accuse("pip"), "ignored", "nothing changes once it is over");
assert.ok(f.missed.includes("spout") && !f.missed.includes("tray"));
f.find("spout");
assert.ok(!f.missed.includes("spout"), "missed clues can be seen afterwards");
assert.equal(f.share(), "🍪 Crumbs: The Good Teapot\n❌✅\n1 clue found");
f.restart();
assert.equal(f.found.length + f.wrong.length, 0);
for (const [who, want] of [["pip", "wrong"], ["odette", "wrong"], ["gerald", "out"]]) assert.equal(f.accuse(who), want);
assert.equal(f.over, "missed");

disk.set("crumbs:case:good-teapot:6", "{broken");
assert.equal(new CaseFile(data, store).found.length, 0, "a damaged save starts afresh");
assert.equal(new CaseFile(data, null).find("ring"), true, "works with storage switched off");
console.log("rules ok");
