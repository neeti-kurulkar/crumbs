const KEY = "crumbs:learned";
type Step = "off" | "clue" | "open" | "reading" | "free";

/** Shows a new player the ropes, one thing at a time, by having them do it. */
export class Coach {
  private step: Step = "off";
  private left = 0;
  private readonly box = document.getElementById("coach")!;
  private readonly text = this.box.querySelector("p")!;
  private readonly skip = this.box.querySelector("button")!;
  private readonly ring = document.getElementById("ring")!;
  private readonly notebook = document.getElementById("notebook")!;
  private readonly touch = matchMedia("(pointer: coarse)").matches;

  constructor(private readonly first: { clue: string; line: string }) {
    this.skip.onclick = () => this.finish();
  }
  get learned() { return localStorage.getItem(KEY) === "yes"; }
  get running() { return this.step !== "off"; }

  start(alreadyFound: boolean) {
    if (this.learned) return;
    if (alreadyFound) this.toOpen();
    else this.show("clue", this.touch ? this.first.line.replace("Click", "Tap") : this.first.line);
  }
  /** A clue has just landed in the case file. Any clue will do. */
  found() {
    if (this.step === "clue") this.toOpen();
  }
  private toOpen() {
    this.show("open", `Clues go in your case file. ${this.touch ? "Tap" : "Click"} it to open it.`);
  }
  private show(step: Step, text: string, button = "Skip") {
    this.step = step;
    this.text.textContent = text;
    this.skip.textContent = button;
    this.box.hidden = false;
    this.notebook.classList.toggle("look", step === "open");
  }
  private finish() {
    localStorage.setItem(KEY, "yes");
    this.step = "off";
    this.box.hidden = this.ring.hidden = true;
    this.notebook.classList.remove("look");
  }
  /** `spot` is where the first clue is on screen, if it can be seen. */
  update(dt: number, spot: () => [number, number] | null, reading: boolean, busy: boolean, map: boolean) {
    if (this.step === "off") return;
    if (reading && this.step !== "reading" && this.step !== "free") {
      this.show("reading", "");
      this.box.hidden = true;
      localStorage.setItem(KEY, "yes");
    } else if (!reading && this.step === "reading") {
      this.show("free", this.touch
        ? "The rest is up to you. Drag to look around, tap the floor to walk, or use the map to go anywhere."
        : "The rest is up to you. Use the arrow keys to turn and walk, two fingers to look around, or the map to go anywhere.", "Got it");
      this.left = 25;
    } else if (this.step === "free" && !reading && !map && (this.left -= dt) < 0) return this.finish();
    // "This shelf" makes no sense once the player has wandered off
    const at = this.step === "clue" ? spot() : null;
    this.box.hidden = map || this.step === "reading" || (this.step === "clue" && !at);
    this.ring.hidden = !at || busy || map;
    if (at) this.ring.style.transform = `translate(${at[0]}px, ${at[1]}px)`;
  }
}
