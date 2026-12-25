/** The rules of a case, with no drawing in sight. */
export interface Find {
  slot?: string;
  prop?: string;
  note: string;
  /** A photograph or page worth studying, shown large. */
  image?: string;
  caption?: string;
}
export interface Deduction { id: string; question: string; fits: string[]; needs: string[]; hint: string; because: string }
export interface CaseData {
  id: string;
  /** Goes up when the clues change, so old saves are not mixed with new ones. */
  revision: number;
  title: string;
  intro: string;
  /** The scene of the crime, where the player starts. */
  scene: { area: string; stand: number[]; eye: number; look: number[]; line: string; /** The clue a new player is shown how to find. */ first: { clue: string; line: string } };
  culprit: string;
  /** The questions you can ask, by short name. */
  topics: Record<string, string>;
  deductions: Deduction[];
  /** Small steps of reasoning. Only the fairness checker reads these. */
  inferences?: { id: string; from: string[]; leaves: string[] }[];
  /** The part of each answer that mattered, for the ending. */
  quotes: Record<string, string>;
  /** The one untrue thing anybody says. */
  lie: { who: string; topic: string };
  evidence: Record<string, Find>;
  redHerrings: Record<string, Find & { explainedBy: string }>;
  statements: Record<string, Record<string, string>>;
  alibis: Record<string, { line: string; deduction: string }>;
  confession: string;
  souvenir: string;
  arrange?: { remove?: string[]; /** New remarks for things whose usual contents have changed. */ lines?: Record<string, string>; move?: Record<string, number[]> };
}
export type Verdict = "unsure" | "suspicious" | "cleared";
export interface Notes { verdict: Verdict; text: string; pins: string[] }
interface Saved { found: string[]; pictures: Record<string, string>; asked: string[]; hinted: string[]; notes: Record<string, Notes>; wrong: string[]; over: "" | "solved" | "missed"; begun: boolean; /** Clues found by the time it ended. Sightseeing afterwards does not count. */ tally?: number }

export const TRIES = 3;
const blank = (): Saved => ({ found: [], pictures: {}, asked: [], hinted: [], notes: {}, wrong: [], over: "", begun: false });

export class CaseFile {
  private s: Saved;
  private readonly key: string;
  readonly data: CaseData;
  private readonly store: Pick<Storage, "getItem" | "setItem"> | null;
  constructor(data: CaseData, store: Pick<Storage, "getItem" | "setItem"> | null) {
    this.data = data;
    this.store = store;
    this.key = `crumbs:case:${data.id}:${data.revision}`;
    this.s = blank();
    try {
      const old = JSON.parse(store?.getItem(this.key) ?? "null");
      if (old && typeof old === "object") this.s = { ...blank(), ...old };
    } catch {
      // A damaged save just means starting again
    }
  }
  private save() {
    try {
      this.store?.setItem(this.key, JSON.stringify(this.s));
    } catch {
      // Storage full or switched off: carry on without saving
    }
  }

  get begun() { return this.s.begun; }
  get over() { return this.s.over; }
  get found(): readonly string[] { return this.s.found; }
  get wrong(): readonly string[] { return this.s.wrong; }
  get triesLeft() { return TRIES - this.s.wrong.length; }
  clue(id: string): Find { return this.data.evidence[id] ?? this.data.redHerrings[id]; }
  /** Everything that was lying about and never noticed. */
  get missed() { return Object.keys({ ...this.data.evidence, ...this.data.redHerrings }).filter((id) => !this.s.found.includes(id)); }
  picture(id: string) { return this.s.pictures[id] ?? ""; }
  /** Has this animal been asked this, or anything at all? */
  asked(who: string, topic?: string) { return this.s.asked.some((a) => (topic ? a === `${who}:${topic}` : a.startsWith(`${who}:`))); }
  /** Does the player know this yet? Either a clue, or "who:topic" for something said. */
  knows(need: string) { return this.s.found.includes(need) || this.s.asked.includes(need); }
  hinted(d: Deduction) { return this.s.hinted.includes(d.id); }
  hint(d: Deduction) {
    if (!this.hinted(d)) this.s.hinted.push(d.id);
    this.save();
  }
  notes(who: string): Readonly<Notes> { return this.s.notes[who] ?? { verdict: "unsure", text: "", pins: [] }; }

  begin() {
    this.s.begun = true;
    this.save();
  }
  /** Returns true the first time. */
  find(id: string) {
    if (!this.clue(id) || this.s.found.includes(id)) return false;
    this.s.found.push(id);
    this.save();
    return true;
  }
  addPicture(id: string, image: string) {
    this.s.pictures[id] = image;
    this.save();
  }
  ask(who: string, topic: string) {
    const key = `${who}:${topic}`;
    const first = !this.s.asked.includes(key);
    if (first) this.s.asked.push(key);
    this.save();
    return first;
  }
  write(who: string, change: Partial<Notes>) {
    this.s.notes[who] = { ...this.notes(who), ...change };
    this.save();
  }
  togglePin(who: string, clue: string) {
    const pins = this.notes(who).pins;
    this.write(who, { pins: pins.includes(clue) ? pins.filter((p) => p !== clue) : [...pins, clue] });
  }
  accuse(who: string): "right" | "wrong" | "out" | "ignored" {
    if (this.s.over || this.s.wrong.includes(who)) return "ignored";
    if (who === this.data.culprit) {
      this.s.over = "solved";
      this.s.tally = this.s.found.length;
      this.save();
      return "right";
    }
    this.s.wrong.push(who);
    if (this.s.wrong.length >= TRIES) {
      this.s.over = "missed";
      this.s.tally = this.s.found.length;
    }
    this.save();
    return this.s.over ? "out" : "wrong";
  }
  restart() {
    this.s = blank();
    this.save();
  }
  /** Gives nothing away: no names, no animals. */
  share() {
    const marks = "❌".repeat(this.s.wrong.length) + (this.s.over === "solved" ? "✅" : "");
    const n = this.s.tally ?? this.s.found.length;
    return `🍪 Crumbs: ${this.data.title}\n${marks}\n${n} ${n === 1 ? "clue" : "clues"} found`;
  }
}
