import { AREAS, SIZE, SOLIDS, WHOLE, type Area } from "./plan";

const TOP = 1.75, HIGH = SIZE.d + TOP + 0.1;
const ROUND = 1.2;

/** The kitchen from above, with every place you can go to written where it is. */
export function buildMap(root: HTMLElement, go: (a: Area) => void) {
  const things = SOLIDS.map(([x0, z0, x1, z1]) => {
    const w = x1 - x0, h = z1 - z0;
    // The two square footprints in the open are round tables
    const table = Math.abs(w - h) < 0.01 && w > 0.62 && w < ROUND && x0 > 1 && x1 < 6;
    return `<rect x="${x0}" y="${z0}" width="${w}" height="${h}" rx="${table ? w / 2 : Math.min(0.09, w / 3, h / 3)}"/>`;
  }).join("");
  const plan = document.createElement("div");
  plan.className = "plan";
  plan.innerHTML = `<svg viewBox="-0.1 ${-TOP} ${SIZE.w + 0.2} ${HIGH}" aria-hidden="true">
    <rect class="floor" x="3.9" y="-1.6" width="1.8" height="1.7" rx=".12"/><rect class="floor" x="0" y="0" width="${SIZE.w}" height="${SIZE.d}" rx=".16"/>
    <g class="things">${things}</g><g class="you"><path d="M0 0L-.5-.85A1 1 0 0 1 .5-.85Z"/><circle r=".17"/></g></svg>`;
  const buttons = new Map<string, HTMLButtonElement>();
  const add = (a: Area, into: HTMLElement) => {
    const b = document.createElement("button");
    b.textContent = a.name;
    b.onclick = () => go(a);
    buttons.set(a.id, b);
    into.append(b);
    return b;
  };
  for (const a of AREAS) {
    const x = Math.min(SIZE.w - 0.75, Math.max(0.75, a.look[0])), z = Math.min(SIZE.d - 0.35, Math.max(a.id === "pantry" ? -0.85 : 0.35, a.look[2]));
    const b = add(a, plan);
    b.style.left = `${((x + 0.1) / (SIZE.w + 0.2)) * 100}%`;
    b.style.top = `${((z + TOP) / HIGH) * 100}%`;
  }
  const foot = document.createElement("div");
  foot.className = "foot";
  add(WHOLE, foot);
  const help = document.createElement("p");
  help.textContent = matchMedia("(pointer: coarse)").matches ? "Drag to look around. Tap the floor to walk." : "Arrow keys: ← → turn, ↑ ↓ walk. Two fingers or scroll: look around.";
  foot.append(help);
  root.append(plan, foot);

  const you = plan.querySelector<SVGGElement>(".you")!;
  return {
    /** Moves the marker to where the player is and which way they face. */
    place(x: number, z: number, yaw: number, area: Area | null) {
      you.setAttribute("transform", `translate(${x.toFixed(2)} ${z.toFixed(2)}) rotate(${((-yaw * 180) / Math.PI).toFixed(1)})`);
      for (const [id, b] of buttons) b.toggleAttribute("aria-current", id === area?.id);
    },
  };
}
