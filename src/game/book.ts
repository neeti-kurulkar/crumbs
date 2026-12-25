import { asset } from "../asset";
import { CAST, nameOf } from "./cast";
import { TRIES, type CaseFile, type Verdict } from "./state";

type Kid = Node | string | null | false;
function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> & { data?: Record<string, string> } = {}, ...kids: Kid[]): HTMLElementTagNameMap[NoInfer<K>] {
  const { data, ...rest } = props;
  const e = Object.assign(document.createElement(tag), rest);
  if (data) Object.assign(e.dataset, data);
  e.append(...kids.filter((k): k is Node | string => !!k));
  return e;
}
const portrait = (id: string, cls = "portrait") => el("img", { src: asset(`portraits/${id}.webp`), alt: "", className: cls });
/** Just the head, cut from the portrait. How far down it is depends on who it is. */
const HEAD: Record<string, number> = { gerald: 0.52, margot: 0.48, odette: 0.2, bruno: 0.27, pip: 0.55, colin: 0.27 };
const face = (id: string) => {
  const e = el("span", { className: "face" });
  e.style.backgroundImage = `url(${asset(`portraits/${id}.webp`)})`;
  e.style.setProperty("--head", String(HEAD[id]));
  return e;
};
const VERDICTS: [Verdict, string][] = [["unsure", "Not sure"], ["suspicious", "Suspicious"], ["cleared", "Cleared"]];

export interface Hooks {
  /** The player has named someone. */
  accused(who: string): void;
  /** Walk over to someone and start a conversation. */
  find(who: string): void;
  /** Go and look at a clue that was missed, once the case is over. */
  visit(clue: string): void;
  replay(): void;
}

/** The case file: what happened, who was there, and what has turned up. */
export class Book {
  private readonly root = document.getElementById("book")!;
  private readonly page = document.getElementById("page")!;
  private readonly scene = document.getElementById("scene")!;
  private tab: "case" | "suspects" | "clues" = "case";
  private who: string | null = null;
  private accusing: string | null = null;
  private unread = new Set<string>();
  private returnTo: HTMLElement | null = null;

  constructor(private readonly file: CaseFile, private readonly hooks: Hooks) {
    document.getElementById("notebook")!.onclick = () => this.open();
    document.getElementById("shut")!.onclick = () => this.close();
    this.root.addEventListener("click", (e) => e.target === this.root && this.close());
    for (const b of this.root.querySelectorAll<HTMLButtonElement>("[data-tab]")) b.onclick = () => this.show(b.dataset.tab as typeof this.tab);
    this.root.addEventListener("keydown", (e) => {
      if (e.key !== "Tab") return;
      const all = [...this.root.querySelectorAll<HTMLElement>("button:not(:disabled), textarea")].filter((x) => x.offsetParent);
      const edge = e.shiftKey ? all[0] : all[all.length - 1];
      if (document.activeElement === edge) {
        e.preventDefault();
        (e.shiftKey ? all[all.length - 1] : all[0]).focus();
      }
    });
    this.badge();
  }
  get isOpen() { return !this.root.hidden; }
  get talking() { return !this.scene.hidden; }

  /** Opens on the page asked for, or else on whatever is new. */
  open(tab?: "case" | "suspects" | "clues") {
    this.returnTo = document.activeElement as HTMLElement;
    this.root.hidden = false;
    const fresh = [...this.unread];
    if (tab || this.file.over) this.show(tab ?? "case");
    else this.show(fresh.some((u) => !u.startsWith("said:")) ? "clues" : fresh.length ? "suspects" : this.tab);
    document.getElementById("shut")!.focus();
  }
  /** Straight to the notes on one suspect, ready to write. */
  jot(who: string) {
    this.tab = "suspects";
    this.who = who;
    this.open("suspects");
    const text = this.page.querySelector("textarea")!;
    text.focus({ preventScroll: true });
    text.scrollIntoView({ block: "end" });
  }
  close() {
    this.root.hidden = true;
    this.accusing = null;
    this.returnTo?.focus?.();
  }
  /** Something new to read: a clue, or "said:" and who said it. */
  added(clue: string) {
    if (this.file.over) return;
    this.unread.add(clue);
    this.badge();
  }
  private badge() {
    const n = this.unread.size, b = document.getElementById("new")!;
    b.hidden = !n;
    b.textContent = String(n);
    document.getElementById("notebook")!.setAttribute("aria-label", n ? `Case file, ${n} new` : "Case file");
  }

  private show(tab: typeof this.tab) {
    if (tab !== this.tab) {
      this.who = null;
      this.accusing = null;
    }
    this.tab = tab;
    for (const b of this.root.querySelectorAll<HTMLButtonElement>("[data-tab]")) b.setAttribute("aria-selected", String(b.dataset.tab === tab));
    this.page.replaceChildren(...(tab === "case" ? this.casePage() : tab === "clues" ? this.cluesPage() : this.who ? this.suspectPage(this.who) : this.lineUp()));
    this.page.scrollTop = 0;
    for (const u of [...this.unread]) if (u.startsWith("said:") ? tab === "suspects" : tab === "clues") this.unread.delete(u);
    this.badge();
  }

  // ---------- the case ----------
  private casePage(): HTMLElement[] {
    const { data, over, wrong, triesLeft } = this.file;
    const out: HTMLElement[] = [el("h2", {}, data.title), el("p", { className: "lead" }, data.intro)];
    if (over) {
      out.push(el("p", {}, over === "solved" ? "Case closed." : "Three wrong guesses. The culprit owned up anyway."), ...this.recap());
      return out;
    }
    out.push(el("p", {}, "Everyone tells the truth, except whoever did it. They will tell you one lie."), el("h3", {}, "Things to work out"));
    for (const d of data.deductions) {
      const box = el("div", { className: "question" }, el("strong", {}, d.question));
      if (this.file.hinted(d)) box.append(el("p", {}, d.hint));
      else {
        const b = el("button", {}, "Hint");
        b.setAttribute("aria-label", `Hint: ${d.question}`);
        b.onclick = () => {
          this.file.hint(d);
          b.replaceWith(el("p", {}, d.hint));
        };
        box.append(b);
      }
      out.push(box);
    }
    out.push(el("h3", {}, "Who did it?"));
    out.push(el("p", {}, `You can accuse ${triesLeft === TRIES ? "three times" : triesLeft === 1 ? "once more" : `${triesLeft} more times`}. Take as long as you like.`));
    const row = el("div", { className: "lineup small" });
    for (const c of CAST) {
      const used = wrong.includes(c.id);
      const b = el("button", { className: "suspect", disabled: used, data: { verdict: this.file.notes(c.id).verdict } }, portrait(c.id), el("span", {}, c.name), used && el("small", {}, "Not them"));
      b.setAttribute("aria-pressed", String(this.accusing === c.id));
      b.onclick = () => {
        this.accusing = c.id;
        this.show("case");
      };
      row.append(b);
    }
    out.push(row);
    if (this.accusing) {
      const go = el("button", { className: "main" }, `Accuse ${nameOf(this.accusing)}`);
      const who = this.accusing;
      go.onclick = () => {
        this.close();
        this.hooks.accused(who);
      };
      out.push(el("div", { className: "row" }, go));
    }
    return out;
  }
  /** Shown only once the case is over. */
  recap(): HTMLElement[] {
    const { data } = this.file;
    const { who: liar, topic } = data.lie;
    const out: HTMLElement[] = [el("h3", {}, `It was ${nameOf(data.culprit)}`), el("p", { className: "quote" }, `“${data.confession}”`),
      el("h3", {}, "The lie"), el("p", { className: "quote" }, `${nameOf(liar)}: “${data.statements[liar][topic]}”`), el("h3", {}, "How you could tell")];
    for (const d of data.deductions) {
      const bits = el("div", { className: "bits" });
      for (const n of d.needs) {
        const [who, about] = n.split(":"), known = this.file.knows(n);
        const pic = about ? asset(`portraits/${who}.webp`) : this.file.picture(n);
        const label = about ? `${nameOf(who)}: “${data.quotes[n]}”` : this.file.clue(n).note.split(/[.,]/)[0];
        bits.append(el("figure", {}, known && pic ? el("img", { src: pic, alt: "" }) : el("div", { className: "missed" }, "?"), el("figcaption", {}, known ? label : `${label} (you missed this)`)));
      }
      out.push(el("div", { className: "deduction" }, el("strong", {}, d.question), el("p", {}, d.because), bits));
    }
    const { missed } = this.file;
    if (missed.length) {
      out.push(el("h3", {}, "What you missed"));
      const list = el("div", { className: "missing" });
      for (const id of missed) {
        const b = el("button", {}, "Show me");
        const note = this.file.clue(id).note;
        b.setAttribute("aria-label", `Show me: ${note}`);
        b.onclick = () => {
          this.close();
          this.hooks.visit(id);
        };
        list.append(el("div", {}, el("p", {}, note), b));
      }
      out.push(list);
    } else out.push(el("p", {}, "You found every clue in the room."));
    const share = el("button", { className: "main" }, "Copy result");
    share.onclick = async () => {
      try {
        await navigator.clipboard.writeText(this.file.share());
        share.textContent = "Copied";
      } catch {
        share.replaceWith(el("pre", {}, this.file.share()));
      }
    };
    const again = el("button", {}, "Play again");
    again.onclick = () => this.hooks.replay();
    out.push(el("div", { className: "row" }, share, again));
    return out;
  }

  // ---------- suspects ----------
  private lineUp(): HTMLElement[] {
    const row = el("div", { className: "lineup" });
    for (const c of CAST) {
      const n = this.file.notes(c.id);
      const b = el("button", { className: "suspect", data: { verdict: n.verdict } }, portrait(c.id), el("span", {}, c.name), el("small", {}, n.verdict === "unsure" ? c.kind : VERDICTS.find((v) => v[0] === n.verdict)![1]));
      b.onclick = () => {
        this.who = c.id;
        this.show("suspects");
      };
      row.append(b);
    }
    return [el("h2", {}, "Suspects"), row, el("p", { className: "hint" }, "Pick someone to see what you know and keep notes on them.")];
  }
  private suspectPage(id: string): HTMLElement[] {
    const c = CAST.find((x) => x.id === id)!, i = CAST.indexOf(c), n = this.file.notes(id);
    const jump = (step: number, label: string) => {
      const to = CAST[(i + step + CAST.length) % CAST.length];
      const b = el("button", {}, label);
      b.setAttribute("aria-label", `See ${to.name}`);
      b.onclick = () => {
        this.who = to.id;
        this.show("suspects");
      };
      return b;
    };
    const all = el("button", {}, "All suspects");
    all.onclick = () => {
      this.who = null;
      this.show("suspects");
    };
    const facts = el("dl", {});
    for (const [k, v] of [["Height", c.height], ["Hands", c.hands], ["Known for", c.known]]) facts.append(el("dt", {}, k), el("dd", {}, v));

    const verdict = el("div", { className: "choices" });
    verdict.setAttribute("role", "group");
    verdict.setAttribute("aria-label", `What you think of ${c.name}`);
    for (const [v, label] of VERDICTS) {
      const b = el("button", { data: { verdict: v } }, label);
      b.setAttribute("aria-pressed", String(n.verdict === v));
      b.onclick = () => {
        this.file.write(id, { verdict: v });
        for (const o of verdict.querySelectorAll("button")) o.setAttribute("aria-pressed", String(o === b));
        head.dataset.verdict = v;
      };
      verdict.append(b);
    }
    const text = el("textarea", { value: n.text, rows: 4, maxLength: 1200, placeholder: `Anything about ${c.name} worth remembering` });
    text.setAttribute("aria-label", `Your notes about ${c.name}`);
    text.oninput = () => this.file.write(id, { text: text.value });

    const pins = el("div", { className: "pins" });
    for (const clue of this.file.found) {
      const b = el("button", { className: "pin" }, this.file.picture(clue) && el("img", { src: this.file.picture(clue), alt: "" }), el("span", {}, this.file.clue(clue).note));
      b.setAttribute("aria-pressed", String(n.pins.includes(clue)));
      b.onclick = () => {
        this.file.togglePin(id, clue);
        b.setAttribute("aria-pressed", String(this.file.notes(id).pins.includes(clue)));
      };
      pins.append(b);
    }
    const seek = el("button", { className: "main" }, `Go and find ${c.name}`);
    seek.onclick = () => {
      this.close();
      this.hooks.find(id);
    };
    const head = el("div", { className: "card", data: { verdict: n.verdict } }, portrait(id, "portrait big"),
      el("div", {}, el("h2", {}, c.name), el("p", { className: "lead" }, `${c.kind}. ${c.blurb}`), facts));
    return [
      el("div", { className: "row between" }, all, el("div", { className: "row" }, jump(-1, "←"), jump(1, "→"))),
      head,
      el("h3", {}, "What they told you"),
      ...(this.file.asked(id)
        ? Object.entries(this.file.data.topics).map(([t, q]) => el("div", { className: "answer" }, el("small", {}, q), el("p", { className: this.file.asked(id, t) ? "quote" : "hint" }, this.file.asked(id, t) ? `“${this.file.data.statements[id][t]}”` : "Not asked yet")))
        : [el("p", { className: "hint" }, "Nothing yet.")]),
      !this.file.over && Object.keys(this.file.data.topics).some((t) => !this.file.asked(id, t)) ? seek : el("span", { hidden: true }),
      el("h3", {}, "What you think"),
      verdict,
      text,
      el("h3", {}, "Clues about them"),
      this.file.found.length ? pins : el("p", { className: "hint" }, "Clues you find can be pinned here."),
    ];
  }

  // ---------- clues ----------
  private cluesPage(): HTMLElement[] {
    const { found } = this.file;
    if (!found.length) return [el("h2", {}, "Clues"), el("p", { className: "hint" }, "Nothing yet. Look closely at anything that seems out of place.")];
    const list = el("div", { className: "clues" });
    for (const id of [...found].reverse()) {
      const who = el("div", { className: "faces" });
      who.setAttribute("role", "group");
      who.setAttribute("aria-label", "Pin this clue to");
      for (const c of CAST) {
        const b = el("button", { title: c.name }, face(c.id));
        b.setAttribute("aria-label", `Pin to ${c.name}`);
        b.setAttribute("aria-pressed", String(this.file.notes(c.id).pins.includes(id)));
        b.onclick = () => {
          this.file.togglePin(c.id, id);
          b.setAttribute("aria-pressed", String(this.file.notes(c.id).pins.includes(id)));
        };
        who.append(b);
      }
      const large = this.file.clue(id).image, pic = large ? asset(large) : this.file.picture(id);
      const closer = this.file.clue(id).image ? el("button", {}, "Look closer") : null;
      if (closer) closer.onclick = () => this.look(id, () => this.page.querySelector<HTMLElement>("button")?.focus());
      list.append(el("article", { className: this.unread.has(id) ? "clue fresh" : "clue" }, pic ? el("img", { src: pic, alt: "" }) : el("div", { className: "missed" }), el("div", {}, el("p", {}, this.file.clue(id).note), closer, el("small", {}, "Pin to"), who)));
    }
    return [el("h2", {}, "Clues"), list];
  }

  // ---------- photographs ----------
  /** Holds a photo up for a proper look. */
  look(clue: string, done: () => void = () => {}) {
    const { image, caption, note } = this.file.clue(clue);
    const go = el("button", { className: "main" }, "Put it back");
    go.onclick = () => {
      this.leave();
      done();
    };
    this.scene.replaceChildren(el("div", { className: "print" }, el("img", { src: asset(image!), alt: note }), el("p", {}, caption ?? ""), go));
    this.scene.hidden = false;
    go.focus();
  }

  // ---------- questions ----------
  private readonly talk = document.getElementById("talk")!;
  private done: (() => void) | null = null;
  get asking() { return !this.talk.hidden; }
  question(who: string, done: () => void) {
    this.hush();
    this.done = done;
    const answer = el("p", { className: "quote", hidden: true });
    const asks = el("div", { className: "row" });
    const jot = el("button", { className: "jot", hidden: true }, "Make a note");
    jot.setAttribute("aria-label", `Make a note about ${nameOf(who)}`);
    jot.onclick = () => this.jot(who);
    for (const [t, q] of Object.entries(this.file.data.topics)) {
      const b = el("button", { className: this.file.asked(who, t) ? "old" : "" }, q);
      b.onclick = () => {
        if (this.file.ask(who, t)) this.added(`said:${who}:${t}`);
        b.className = "old";
        answer.hidden = jot.hidden = false;
        answer.textContent = `“${this.file.data.statements[who][t]}”`;
      };
      asks.append(b);
    }
    const bye = el("button", { className: "main" }, "Done");
    bye.onclick = () => this.hush();
    asks.append(bye);
    this.talk.replaceChildren(el("div", { className: "who" }, face(who), el("strong", {}, nameOf(who)), jot), answer, asks);
    this.talk.hidden = false;
  }
  /** Ends a conversation, if there is one. */
  hush() {
    this.talk.hidden = true;
    this.done?.();
    this.done = null;
  }

  // ---------- scenes: opening, wrong guesses and the ending ----------
  private stage(...kids: Kid[]) {
    this.scene.replaceChildren(el("div", { className: "stage" }, ...kids));
    this.scene.hidden = false;
    this.scene.querySelector<HTMLButtonElement>("button.main")?.focus();
  }
  private leave() {
    this.scene.hidden = true;
  }
  opening(done: () => void) {
    const next = el("button", { className: "main" }, "Meet the suspects");
    next.onclick = () => {
      const row = el("div", { className: "lineup" });
      for (const c of CAST) row.append(el("div", { className: "suspect" }, portrait(c.id), el("span", {}, c.name), el("small", {}, c.blurb)));
      const go = el("button", { className: "main" }, "Look around");
      go.onclick = () => {
        this.leave();
        done();
      };
      this.stage(el("h2", {}, "Everyone who was home"), row, el("p", {}, "Ask them all about last night. Everyone tells the truth, except whoever did it. They will tell you one lie."), go);
    };
    this.stage(el("h1", {}, this.file.data.title), el("p", { className: "lead" }, this.file.data.intro), el("p", {}, "Look around, talk to everyone, and work out what happened."), next);
  }
  wrongGuess(who: string, done: () => void) {
    const n = this.file.triesLeft;
    const go = el("button", { className: "main" }, "Keep looking");
    go.onclick = () => {
      this.leave();
      done();
    };
    this.stage(portrait(who, "portrait big"), el("h2", {}, `It was not ${nameOf(who)}`), el("p", { className: "quote" }, `“${this.file.data.alibis[who].line}”`),
      el("p", {}, n === 1 ? "You can accuse one more time." : `You can accuse ${n} more times.`), go);
  }
  ending(done: () => void) {
    const c = this.file.data.culprit;
    const go = el("button", { className: "main" }, "How it happened");
    go.onclick = () => {
      this.leave();
      this.tab = "case";
      this.open("case");
      done();
    };
    this.stage(portrait(c, "portrait big"), el("h2", {}, this.file.over === "solved" ? `Yes. It was ${nameOf(c)}.` : `It was ${nameOf(c)} all along`), el("p", { className: "quote" }, `“${this.file.data.confession}”`), go);
  }
}
