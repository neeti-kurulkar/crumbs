/**
 * The kitchen as data. Metres; x runs along the back wall, z comes towards the
 * viewer, and the back-left corner of the room is the origin.
 * Nothing in here knows about any particular crime.
 */
export type Vec = [number, number, number];
export const ROOM = { w: 6.4, d: 5.2, h: 2.6 };

export interface Zone {
  id: string;
  name: string;
  target: Vec;
  /** What has to fit in view, in metres. */
  w: number;
  h: number;
  /** Degrees round from the front, and down from straight above. */
  az: number;
  polar: number;
  /** Look around from a fixed point instead of circling the target. */
  inside?: boolean;
  /** Standing spots cleared when the player comes to look. */
  clears: string[];
}

export const ZONES: Zone[] = [
  { id: "sink", name: "Sink", target: [0.85, 0.8, 0.4], w: 1.9, h: 2.0, az: 22, polar: 62, clears: ["sink"] },
  { id: "stove", name: "Stove", target: [2.1, 0.85, 0.4], w: 1.5, h: 2.0, az: 12, polar: 62, clears: ["stove"] },
  { id: "counter", name: "Counter", target: [3.48, 0.88, 0.4], w: 1.7, h: 2.3, az: 8, polar: 66, clears: ["counter"] },
  { id: "pantry", name: "Pantry", target: [4.79, 1.25, 0.05], w: 1, h: 1, az: 0, polar: 80, inside: true, clears: ["pantryDoor"] },
  { id: "fridge", name: "Fridge", target: [5.75, 1.0, 0.45], w: 1.6, h: 2.2, az: 4, polar: 68, clears: ["fridge", "pantryDoor"] },
  { id: "bench", name: "Window bench", target: [0.4, 0.85, 2.05], w: 2.0, h: 2.0, az: 72, polar: 62, clears: ["bench"] },
  { id: "dumbwaiter", name: "Dumbwaiter", target: [0, 1.2, 3.4], w: 1.1, h: 1.3, az: 78, polar: 76, clears: ["dumbwaiter"] },
  { id: "backdoor", name: "Back door", target: [0.2, 0.95, 4.45], w: 1.8, h: 2.3, az: 74, polar: 70, clears: ["backdoor"] },
  { id: "island", name: "Island", target: [3.32, 0.55, 2.3], w: 2.3, h: 1.6, az: 18, polar: 55, clears: ["islandF", "islandL", "islandR"] },
  { id: "feature", name: "Feature spot", target: [2.74, 0.4, 4.0], w: 1.6, h: 1.4, az: 35, polar: 60, clears: ["feature"] },
  { id: "dining", name: "Dining table", target: [5.15, 0.35, 4.05], w: 1.9, h: 1.4, az: 30, polar: 70, clears: ["diningL", "diningF", "diningR"] },
];

/** Everywhere an animal can stop, and which way (degrees) it faces. */
export const STANDS: Record<string, { at: [number, number]; face: number }> = {
  sink: { at: [0.97, 1.02], face: 40 },
  stove: { at: [2.1, 1.05], face: 40 },
  counter: { at: [3.45, 1.05], face: 40 },
  pantryDoor: { at: [4.95, 1.1], face: 40 },
  pantryIn: { at: [4.3, -0.42], face: 60 },
  fridge: { at: [5.85, 1.1], face: 20 },
  bench: { at: [1.1, 2.05], face: 60 },
  dumbwaiter: { at: [0.55, 3.4], face: 70 },
  backdoor: { at: [0.6, 4.4], face: 60 },
  islandL: { at: [1.95, 2.2], face: 30 },
  islandR: { at: [4.72, 2.2], face: 50 },
  islandF: { at: [3.32, 3.02], face: 40 },
  feature: { at: [2.74, 4.85], face: 40 },
  diningL: { at: [4.15, 4.0], face: 45 },
  diningF: { at: [5.15, 4.88], face: 40 },
  diningR: { at: [6.08, 4.0], face: 30 },
};

export const JUNCTIONS: Record<string, [number, number]> = {
  P: [4.8, -0.42], A: [1.52, 1.4], B: [3.3, 1.42], C: [5.2, 1.5], D: [5.25, 3.05], D2: [6.05, 3.05],
  E: [3.62, 3.2], F: [1.52, 3.1], G: [1.52, 4.4], G2: [1.75, 4.85], H: [3.62, 4.0], I: [3.62, 4.85],
};

export const PATHS: [string, string][] = [
  ["A", "B"], ["B", "C"], ["C", "D"], ["D", "D2"], ["D", "E"], ["E", "F"], ["F", "A"], ["F", "G"], ["G", "G2"], ["E", "H"], ["H", "I"],
  ["sink", "A"], ["stove", "A"], ["stove", "B"], ["counter", "B"], ["pantryDoor", "C"], ["pantryIn", "P"], ["P", "pantryDoor"], ["fridge", "C"],
  ["bench", "A"], ["bench", "F"], ["dumbwaiter", "F"], ["backdoor", "G"], ["islandL", "A"], ["islandL", "F"], ["islandR", "C"],
  ["islandR", "D"], ["islandF", "E"], ["feature", "G2"], ["feature", "I"], ["diningL", "H"], ["diningF", "I"], ["diningR", "D2"],
];

/** Solid things at floor level, as x0, z0, x1, z1. Routes must miss these. */
export const SOLID: Record<string, [number, number, number, number]> = {
  backRun: [0, 0, 4.22, 0.7],
  jambLeft: [3.9, -0.15, 4.32, 0],
  jambRight: [5.26, -0.15, 5.4, 0],
  fridge: [5.38, 0, 6.3, 0.7],
  bench: [0, 1.25, 0.72, 2.9],
  island: [2.38, 1.8, 4.28, 2.6],
  feature: [2.42, 3.68, 3.06, 4.32],
  dining: [4.6, 3.45, 5.7, 4.55],
  bin: [0.1, 0.78, 0.44, 1.12],
  stool: [5.53, 4.45, 5.87, 4.79],
  umbrellas: [0.13, 4.88, 0.37, 5.12],
};

export interface Slot {
  id: string;
  zone: string;
  at: Vec;
  /** The thing that has to be opened first. */
  opens?: string;
  /** Only free once this everyday thing has been moved. */
  replaces?: string;
  /** Moves with the thing it is attached to. */
  rides?: string;
}

const s = (id: string, at: Vec, opens?: string, rides?: string): Slot => ({ id, zone: id.split(".")[0], at, opens, rides });

/** Where a case may put things. */
export const SLOTS: Slot[] = [
  s("sink.basin", [0.8, 0.96, 0.4]), s("sink.rack", [1.25, 1.0, 0.42]), s("sink.wall", [0.8, 1.4, 0.04]),
  s("sink.under", [0.8, 0.3, 0.45], "sinkDoor"), s("sink.bin", [0.27, 0.47, 0.95], "binLid"), s("sink.floor", [1.15, 0.05, 0.95]),
  s("stove.top", [1.8, 0.97, 0.42]), s("stove.pot", [2.38, 1.13, 0.35], "potLid"), s("stove.oven", [2.1, 0.45, 0.42], "ovenDoor"),
  s("stove.wall", [2.1, 1.35, 0.04]), s("stove.floor", [2.5, 0.05, 0.95]),
  s("counter.top", [3.15, 0.97, 0.45]), s("counter.breadbin", [3.85, 1.03, 0.45], "breadLid"), s("counter.left", [3.12, 0.3, 0.45], "cupLeft"),
  s("counter.right", [3.84, 0.3, 0.45], "cupRight"), s("counter.shelf", [3.92, 1.74, 0.2]), { ...s("counter.teapot", [3.68, 1.72, 0.18]), replaces: "teapot" }, s("counter.floor", [3.05, 0.05, 0.98]),
  s("pantry.back", [4.8, 1.32, -1.2]), s("pantry.low", [5.05, 0.67, -1.18]), s("pantry.left", [4.08, 1.32, -0.95]),
  s("pantry.right", [5.5, 1.32, -0.6]), s("pantry.sack", [5.25, 0.44, -1.2]), s("pantry.floor", [4.75, 0.06, -0.8]),
  s("fridge.shelf", [5.84, 0.78, 0.45], "fridgeDoor"), s("fridge.low", [5.84, 0.22, 0.48], "fridgeDoor"),
  s("fridge.freezer", [5.84, 1.36, 0.45], "freezerDoor"), s("fridge.front", [5.8, 0.9, 0.79], undefined, "fridgeDoor"), s("fridge.top", [5.84, 1.89, 0.5]),
  s("bench.seat", [0.42, 0.56, 1.55]), s("bench.inside", [0.42, 0.36, 2.3], "benchLid"), s("bench.sill", [0.1, 1.1, 2.35]),
  s("bench.curtain", [0.12, 1.5, 1.3]), s("bench.floor", [0.95, 0.05, 2.6]),
  s("dumbwaiter.kitchen", [-0.22, 1.07, 3.4], "hatch", "lift0"), s("dumbwaiter.upstairs", [-0.22, 1.07, 3.4], "hatch", "lift1"),
  s("dumbwaiter.cellar", [-0.22, 1.07, 3.4], "hatch", "lift2"),
  s("backdoor.mat", [0.6, 0.07, 4.2]), s("backdoor.hooks", [0.12, 1.45, 4.98]), s("backdoor.umbrellas", [0.25, 0.6, 5.0]),
  s("backdoor.outside", [-0.5, 0.07, 4.15], "backDoor"),
  s("island.top", [2.95, 0.88, 2.25]), s("island.napkins", [2.8, 0.88, 2.42]), s("island.drawer1", [2.72, 0.66, 2.36], "drawer1", "drawer1"),
  s("island.drawer2", [3.33, 0.66, 2.36], "drawer2", "drawer2"), s("island.drawer3", [3.94, 0.66, 2.36], "drawer3", "drawer3"),
  s("island.floor", [4.15, 0.05, 2.85]),
  s("feature.main", [2.74, 0.6, 4.0]), s("feature.floor", [3.2, 0.05, 4.4]),
  s("dining.top", [5.15, 0.65, 4.05]), s("dining.under", [5.3, 0.06, 4.15]), s("dining.seat", [5.7, 0.44, 4.62]),
];
