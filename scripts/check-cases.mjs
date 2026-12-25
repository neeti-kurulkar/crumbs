// Checks that every case is fair: one culprit, no wasted clue, no loose ends.
import { readdirSync, readFileSync } from "node:fs";

const CAST = ["gerald", "margot", "odette", "bruno", "pip", "colin"];
const plan = ["src/kitchen/layout.ts", "src/inside/plan.ts"].map((f) => readFileSync(f, "utf8")).join("\n");
const slots = new Set([...plan.matchAll(/s\("([a-z]+\.[A-Za-z0-9]+)"/g)].map((m) => m[1]));
let failed = 0;
for (const file of readdirSync("cases").filter((f) => f.endsWith(".json"))) {
  const c = JSON.parse(readFileSync(`cases/${file}`, "utf8"));
  const bad = [];
  const things = { ...c.evidence, ...c.redHerrings };
  const real = (n) => (n.includes(":") ? !!c.statements[n.split(":")[0]]?.[n.split(":")[1]] : !!things[n]);
  const left2 = (ss) => CAST.filter((a) => ss.every((s) => s.leaves.includes(a)));
  const left = (ds) => CAST.filter((a) => ds.every((d) => d.fits.includes(a)));
  if (left(c.deductions).join() !== c.culprit) bad.push(`all deductions together leave: ${left(c.deductions).join(", ") || "nobody"}`);
  for (const d of c.deductions) {
    // Players miss one clue and misread another, so everything important needs at least three
    if (d.needs.length < 3) bad.push(`"${d.id}" has only ${d.needs.length} clues behind it`);
    if (!d.needs.some((n) => !n.includes(":"))) bad.push(`"${d.id}" has nothing to find, only things people say`);
    if (!d.question || !d.hint) bad.push(`"${d.id}" needs a question and a hint`);
    if (d.hint?.length > 70) bad.push(`the hint for "${d.id}" says too much`);
    for (const n of d.needs.filter((x) => x.includes(":") && real(x))) {
      const [who, topic] = n.split(":");
      if (!c.quotes[n] || !c.statements[who][topic].includes(c.quotes[n])) bad.push(`"${n}" needs a quote that they really said`);
    }
    for (const n of d.needs) if (!real(n)) bad.push(`"${d.id}" needs missing "${n}"`);
  }
  if (!c.scene?.first?.line || !c.evidence[c.scene.first.clue]) bad.push("the scene needs a first clue to teach new players with");
  if (!c.scene?.line || !plan.includes(`{ id: "${c.scene.area}", name:`) || c.scene.look?.length !== 3 || c.scene.stand?.length !== 2) bad.push("the case needs a scene of the crime to open on");
  // Balance: many small steps, none decisive, and more than one way to the answer
  const steps = c.inferences ?? [];
  for (const s of steps) {
    if (s.from.length < 2) bad.push(`"${s.id}" rests on a single clue`);
    if (s.leaves.length < 2 && s.from.length < 3) bad.push(`"${s.id}" gives the answer away too easily`);
    if (!s.leaves.includes(c.culprit)) bad.push(`"${s.id}" wrongly clears the culprit`);
    for (const n of s.from) if (!real(n)) bad.push(`"${s.id}" uses missing "${n}"`);
  }
  const routes = [];
  for (let m = 1; m < 1 << steps.length; m++) {
    const set = steps.filter((_, i) => m & (1 << i));
    if (left2(set).join() !== c.culprit) continue;
    if (!set.some((x) => left2(set.filter((y) => y !== x)).join() === c.culprit)) routes.push(set.map((s) => s.id));
  }
  if (routes.length < 4) bad.push(`only ${routes.length} ways to work it out`);
  for (const s of steps) if (routes.every((r) => r.includes(s.id))) bad.push(`everything depends on "${s.id}"`);
  // Everyone innocent needs at least two separate things that clear them
  for (const a of CAST) {
    const clears = steps.filter((s) => !s.leaves.includes(a)).map((s) => s.id);
    if (a !== c.culprit && clears.length < 2) bad.push(`${a} is only cleared by: ${clears.join(", ") || "nothing"}`);
    if (a !== c.culprit) console.log(`     ${a} is cleared by ${clears.join("; ")}`);
  }
  // Something has to lead to the culprit, not just away from everyone else
  if (!c.deductions.some((d) => d.fits.join() === c.culprit)) bad.push("nothing points at the culprit");
  if (c.lie.who !== c.culprit || !c.statements[c.lie.who]?.[c.lie.topic]) bad.push("the lie has to be told by the culprit");
  for (const a of CAST) {
    for (const t of Object.keys(c.topics)) {
      const said = c.statements[a]?.[t];
      if (!said) bad.push(`${a} has no answer about "${t}"`);
      else if (said.length > 150) bad.push(`${a}'s answer about "${t}" is too long to take in (${said.length})`);
    }
    if (a === c.culprit) continue;
    const d = c.deductions.find((x) => x.id === c.alibis[a]?.deduction);
    if (!d || d.fits.includes(a)) bad.push(`${a}'s alibi does not clear them`);
  }
  for (const [id, r] of Object.entries(c.redHerrings)) if (!real(r.explainedBy)) bad.push(`red herring "${id}" is never explained`);
  const used = new Map();
  for (const [id, e] of Object.entries(things)) {
    if (e.prop) continue;
    if (!slots.has(e.slot)) bad.push(`"${id}" uses unknown slot ${e.slot}`);
    if (used.has(e.slot)) bad.push(`"${id}" and "${used.get(e.slot)}" share ${e.slot}`);
    used.set(e.slot, id);
  }
  console.log(`${bad.length ? "FAIL" : "ok  "} ${c.title}: ${left(c.deductions).join(", ")}`);
  for (const d of c.deductions) console.log(`     ${d.question}  ${d.needs.length} clues, leaves ${d.fits.join(", ")}`);
  console.log(`     ${routes.length} different ways to reach the answer:`);
  bad.forEach((b) => console.log("     - " + b));
  failed += bad.length;
}
process.exit(failed ? 1 : 0);
