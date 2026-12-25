import { SLOTS as BASE, SOLID as BASE_SOLID, type Slot, type Vec } from "../kitchen/layout";

/** The closed-in kitchen: a little bigger, with furniture on all four walls. */
export const SIZE = { w: 7, d: 6, h: 2.6 };

export const SOLIDS: [number, number, number, number][] = [
  ...Object.values(BASE_SOLID),
  [6.5, 1.6, 7, 3.0], // sideboard
  [6.6, 3.45, 7, 4.0], // clock
  [6.45, 4.3, 6.9, 4.72], // chair by the wall
  [6.42, 5.3, 6.86, 5.74], // chair in the corner
  [0.33, 5.4, 1.12, 6], // washing machine
  [1.58, 5.5, 3.12, 6], // dresser
  [3.44, 5.3, 4.06, 5.9], // big box
  [4.18, 5.42, 4.66, 5.9], // small box
  [4.8, 5.44, 5.24, 5.88], // crate
  [5.42, 5.5, 6.18, 6], // broom cupboard
  [5.83, 2.13, 6.17, 2.47], // stool
];

export interface Area { id: string; name: string; at: [number, number]; look: Vec }
/** The view of the whole room, which stepping back always leads to. */
export const WHOLE: Area = { id: "room", name: "Whole kitchen", at: [4.25, 4.75], look: [2.6, 1.05, 1.2] };
/** Comfortable places to stand, in order round the room, and what they look at. */
export const AREAS: Area[] = [
  { id: "table", name: "Dining table", at: [3.95, 3.15], look: [5.15, 0.55, 4.05] },
  { id: "island", name: "Island", at: [3.4, 3.3], look: [3.33, 0.72, 2.2] },
  { id: "bench", name: "Window bench", at: [1.95, 2.1], look: [0.2, 0.95, 2.1] },
  { id: "sink", name: "Sink", at: [1.3, 1.55], look: [0.75, 0.95, 0.35] },
  { id: "stove", name: "Stove", at: [2.1, 1.65], look: [2.1, 1.0, 0.3] },
  { id: "counter", name: "Counter", at: [3.45, 1.58], look: [3.5, 1.1, 0.25] },
  { id: "pantry", name: "Pantry", at: [4.8, 0.05], look: [4.8, 1.05, -1.3] },
  { id: "fridge", name: "Fridge", at: [5.7, 1.95], look: [5.8, 1.0, 0.5] },
  { id: "sideboard", name: "Sideboard", at: [5.25, 2.1], look: [6.8, 1.15, 2.3] },
  { id: "clock", name: "Clock", at: [5.75, 3.15], look: [6.8, 1.15, 3.75] },
  { id: "corner", name: "Broom cupboard", at: [5.2, 4.9], look: [6.15, 0.95, 5.75] },
  { id: "boxes", name: "Boxes", at: [4.1, 4.55], look: [4.15, 0.9, 5.7] },
  { id: "dresser", name: "Dresser", at: [2.35, 4.6], look: [2.35, 0.95, 5.75] },
  { id: "washer", name: "Washing machine", at: [1.2, 4.6], look: [0.75, 0.6, 5.65] },
  { id: "backdoor", name: "Back door", at: [1.75, 4.3], look: [0, 1.0, 4.4] },
  { id: "dumbwaiter", name: "Dumbwaiter", at: [1.45, 3.4], look: [0, 1.25, 3.42] },
  { id: "little", name: "Little table", at: [3.75, 3.25], look: [2.74, 0.45, 4.0] },
];

const s = (id: string, at: Vec, opens?: string, rides?: string): Slot => ({ id, zone: id.split(".")[0], at, opens, rides });
export const SLOTS: Slot[] = [
  ...BASE,
  s("sideboard.top", [6.72, 0.92, 1.95]), s("sideboard.left", [6.72, 0.3, 1.95], "sideLeft"), s("sideboard.right", [6.72, 0.3, 2.65], "sideRight"),
  s("sideboard.floor", [6.45, 0.05, 3.2]), s("sideboard.picture", [6.96, 1.15, 2.3]),
  s("wallcab.left", [6.84, 1.95, 2.02], "wallLeft"), s("wallcab.right", [6.86, 1.95, 2.55], "wallRight"),
  s("stool.under", [6.0, 0.05, 2.3]),
  s("clock.inside", [6.8, 0.3, 3.72], "clockDoor"), s("clock.face", [6.6, 1.6, 3.72]), s("clock.side", [6.85, 0.05, 4.12]), s("clock.floor", [6.36, 0.05, 3.72]),
  s("chairs.wallseat", [6.58, 0.49, 4.42]), s("chairs.wallunder", [6.66, 0.05, 4.51]), s("chairs.cornerseat", [6.56, 0.49, 5.42]),
  s("chairs.corner", [6.88, 0.05, 5.86]),
  s("washer.drum", [0.72, 0.32, 5.62], "washer"), s("washer.top", [0.92, 0.92, 5.62]), s("washer.side", [1.35, 0.05, 5.75]),
  s("dresser.top", [1.95, 0.94, 5.68]), s("dresser.plates", [2.72, 1.32, 5.8]), s("dresser.left", [2.72, 0.24, 5.7], "dresserLeft"),
  s("dresser.right", [1.98, 0.24, 5.7], "dresserRight"), s("dresser.drawer1", [2.72, 0.78, 5.66], "dresserDrawer1", "dresserDrawer1"),
  s("dresser.drawer2", [1.98, 0.78, 5.66], "dresserDrawer2", "dresserDrawer2"),
  s("boxes.big", [3.75, 0.42, 5.6], "bigBox"), s("boxes.small", [4.42, 0.32, 5.66], "smallBox"), s("boxes.behind", [3.28, 0.05, 5.75]),
  s("boxes.board", [4.12, 1.18, 5.94]), s("boxes.crate", [4.92, 0.44, 5.56]),
  s("broom.inside", [5.8, 0.12, 5.7], "broomDoor"), s("broom.side", [6.28, 0.05, 5.86]),
];
