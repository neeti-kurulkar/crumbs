import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { ROOM, type Vec } from "./layout";

export interface Openable {
  id: string;
  name: string;
  part: THREE.Object3D;
  /** 0 shut, 1 open. */
  t: number;
  goal: number;
  apply(t: number): void;
  line: string;
}

const COLORS = {
  floor: "#efdcc0", wall: "#f7dd9b", fixed: "#f3e6d2", top: "#fff6e6", opens: "#8fb79a", dark: "#7b6656",
  wood: "#c98f62", prop: "#e3a587", glass: "#cfe7ee", rug: "#e8a3a0", inside: "#c9b49a", metal: "#d9b36a",
};
const mats = new Map<string, THREE.MeshStandardMaterial>();
export const mat = (c: string) => {
  if (!mats.has(c)) mats.set(c, new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 }));
  return mats.get(c)!;
};

/** What furniture builders outside this file get to work with. */
export interface Kit {
  root: THREE.Group;
  add(geo: THREE.BufferGeometry, c: string, at: Vec, parent?: THREE.Object3D): THREE.Mesh;
  box(c: string, at: Vec, size: Vec, parent?: THREE.Object3D, r?: number): THREE.Mesh;
  drum(c: string, at: Vec, r: number, h: number, parent?: THREE.Object3D, r2?: number): THREE.Mesh;
  shell(x0: number, y0: number, x1: number, y1: number, z1?: number, c?: string): void;
  door(id: string, name: string, line: string, x0: number, y0: number, x1: number, y1: number, hinge: 1 | -1, z?: number): THREE.Group;
  openable(id: string, name: string, line: string, at: Vec, apply: (g: THREE.Group, t: number) => void): THREE.Group;
  part(id: string): THREE.Object3D;
  loads: THREE.Group[];
  /** Build in a zone, optionally inside a turned group. */
  within(zone: string, group: THREE.Object3D | null, build: () => void): void;
}

/** Colours for things that open, once the room is dressed rather than blocked out. */
const PAINT: Record<string, string> = {
  fridgeDoor: "#a9cfd0", freezerDoor: "#a9cfd0", pantryDoor: "#b9794a", backDoor: "#5f9ea8", ovenDoor: "#f3e6d2", potLid: "#e07a5f",
  breadLid: "#f0cf8e", hatch: "#b9794a", benchLid: "#b9794a", binLid: "#d9b36a", clockDoor: "#95592f", washer: "#a9cfd0", broomDoor: "#d77f86",
};

export function buildRoom(size = ROOM, dress?: (kit: Kit) => void) {
  const root = new THREE.Group();
  const opens = new Map<string, Openable>();
  let zone = "";
  let into: THREE.Object3D = root;

  /** Things behind a wall are trimmed so they never peek over or round it. */
  let behind: "back" | "left" | "" = "";
  const trims = { back: [new THREE.Plane(), new THREE.Plane()], left: [new THREE.Plane(), new THREE.Plane()] };
  const trimmed = (c: string) => {
    const key = c + behind;
    if (!mats.has(key)) mats.set(key, Object.assign(mat(c).clone(), { clippingPlanes: trims[behind as "back" | "left"] }));
    return mats.get(key)!;
  };

  const add = (geo: THREE.BufferGeometry, c: string, at: Vec, parent = into) => {
    if (dress && c === COLORS.opens && parent.userData.open) c = PAINT[parent.userData.open] ?? c;
    const m = new THREE.Mesh(geo, behind ? trimmed(c) : mat(c));
    m.position.set(...at);
    m.castShadow = m.receiveShadow = true;
    if (zone) m.userData.zone = zone;
    parent.add(m);
    return m;
  };
  const box = (c: string, at: Vec, size: Vec, parent = into, r = 0.02) =>
    add(new RoundedBoxGeometry(...size, dress && Math.min(...size) < 0.14 ? 1 : 2, Math.min(r, Math.min(...size) * 0.45)), c, at, parent);
  const drum = (c: string, at: Vec, r: number, h: number, parent = into, r2 = r) =>
    add(new THREE.CylinderGeometry(r, r2, h, dress ? (r > 0.45 ? 56 : r > 0.12 ? 28 : r > 0.02 ? 18 : 10) : 28), c, at, parent);

  /** An open-fronted cabinet: back, sides, top and bottom. */
  const shell = (x0: number, y0: number, x1: number, y1: number, z1 = 0.66, c = COLORS.fixed) => {
    const [w, h, cx, cy, t] = [x1 - x0, y1 - y0, (x0 + x1) / 2, (y0 + y1) / 2, 0.04];
    box(dress && c === COLORS.glass ? "#dceae8" : COLORS.inside, [cx, cy, 0.04], [w, h, t]);
    box(c, [x0 + t / 2, cy, z1 / 2], [t, h, z1]);
    box(c, [x1 - t / 2, cy, z1 / 2], [t, h, z1]);
    box(c, [cx, y0 + t / 2, z1 / 2], [w, t, z1]);
    box(c, [cx, y1 - t / 2, z1 / 2], [w, t, z1]);
  };

  const openable = (id: string, name: string, line: string, at: Vec, apply: (g: THREE.Group, t: number) => void) => {
    const g = new THREE.Group();
    g.position.set(...at);
    g.userData.open = id;
    into.add(g);
    opens.set(id, { id, name, line, part: g, t: 0, goal: 0, apply: (t) => apply(g, t) });
    return g;
  };
  const swing = (deg: number) => (g: THREE.Group, t: number) => (g.rotation.y = THREE.MathUtils.degToRad(deg) * t);
  const tip = (deg: number) => (g: THREE.Group, t: number) => (g.rotation.x = THREE.MathUtils.degToRad(deg) * t);

  /** A front-facing door; hinge is -1 for the left edge, 1 for the right. */
  const door = (id: string, name: string, line: string, x0: number, y0: number, x1: number, y1: number, hinge: 1 | -1, z = 0.7) => {
    const w = x1 - x0 - 0.02;
    const g = openable(id, name, line, [hinge < 0 ? x0 + 0.01 : x1 - 0.01, (y0 + y1) / 2, z], swing(hinge * 112));
    box(COLORS.opens, [(-hinge * w) / 2, 0, 0], [w, y1 - y0 - 0.02, 0.05], g);
    add(new THREE.SphereGeometry(0.035, 14, 10), COLORS.metal, [-hinge * (w - 0.09), (y1 - y0) * 0.22, 0.05], g);
    return g;
  };

  // ---------- shell ----------
  const { w: W, d: D, h: H } = size;
  const slab = box(COLORS.floor, [W / 2, -0.12, D / 2], [W + 0.3, 0.24, D + 0.3], root, 0.06);
  slab.position.x -= 0.08;
  slab.position.z -= 0.08;
  const wall = (len: number, holes: [number, number, number, number][]) => {
    const shape = new THREE.Shape([[-0.15, 0], [len, 0], [len, H], [-0.15, H]].map(([x, y]) => new THREE.Vector2(x, y)));
    for (const [a, b, c, d] of holes)
      shape.holes.push(new THREE.Path([[a, b], [a, d], [c, d], [c, b]].map(([x, y]) => new THREE.Vector2(x, y))));
    return new THREE.ExtrudeGeometry(shape, { depth: 0.15, bevelEnabled: false });
  };
  add(wall(W, [[4.32, 0.001, 5.26, 2.1]]), COLORS.wall, [0, 0, -0.15]);
  add(wall(D, [[1.55, 1.05, 2.6, 2.05], [3.15, 0.95, 3.65, 1.65], [3.85, 0.001, 4.75, 2.05]]), COLORS.wall, [0, 0, 0]).rotation.y = -Math.PI / 2;

  // ---------- sink ----------
  zone = "sink";
  shell(0.1, 0.06, 1.48, 0.86);
  box(COLORS.top, [0.79, 0.89, 0.36], [1.42, 0.07, 0.74]);
  box(COLORS.glass, [0.8, 0.925, 0.4], [0.5, 0.02, 0.4]);
  const tap = add(new THREE.TorusGeometry(0.1, 0.022, 10, 20, Math.PI), COLORS.metal, [0.8, 1.08, 0.2]);
  tap.rotation.y = Math.PI / 2;
  if (!dress) box(COLORS.metal, [0.8, 1.0, 0.1], [0.04, 0.16, 0.04]);
  box(COLORS.wood, [1.25, 0.95, 0.4], [0.32, 0.04, 0.4]);
  door("sinkDoor", "Cupboard", "Eleven sponges. Nobody has bought a sponge in years.", 0.42, 0.08, 1.18, 0.84, -1);
  box(COLORS.fixed, [0.26, 0.46, 0.68], [0.3, 0.76, 0.04]);
  box(COLORS.fixed, [1.33, 0.46, 0.68], [0.28, 0.76, 0.04]);
  add(new THREE.CylinderGeometry(0.17, 0.14, 0.5, 24, 1, true), COLORS.prop, [0.27, 0.26, 0.95]).material = Object.assign(mat(COLORS.prop).clone(), { side: THREE.DoubleSide });
  drum(COLORS.dark, [0.27, 0.42, 0.95], 0.15, 0.02);
  const bin = openable("binLid", "Bin", "Colin has been here. The lid has bite marks.", [0.27, 0.53, 0.79], tip(-100));
  if (!dress) drum(COLORS.opens, [0, 0, 0.16], 0.18, 0.05, bin);

  // ---------- stove ----------
  zone = "stove";
  shell(1.54, 0.06, 2.68, 0.86);
  box(COLORS.dark, [2.11, 0.89, 0.36], [1.14, 0.07, 0.74]);
  for (const x of [1.8, 2.38]) drum(COLORS.metal, [x, 0.93, 0.38], 0.15, 0.015);
  const oven = openable("ovenDoor", "Oven", "Somebody's mittens, lightly toasted.", [2.11, 0.14, 0.7], tip(92));
  box(COLORS.opens, [0, 0.33, 0], [1.13, 0.7, 0.05], oven);
  box(COLORS.glass, [0, 0.33, 0.025], [0.7, 0.34, 0.02], oven);
  box(COLORS.metal, [0, 0.58, 0.06], [0.7, 0.04, 0.05], oven);
  add(new THREE.CylinderGeometry(0.16, 0.15, 0.2, 28, 1, true), COLORS.prop, [2.38, 1.04, 0.35]).material = Object.assign(mat(COLORS.prop).clone(), { side: THREE.DoubleSide });
  drum(dress ? "#e8893c" : COLORS.dark, [2.38, 1.07, 0.35], 0.145, 0.02);
  const pot = openable("potLid", "Pot", "Soup of the day. The day was Tuesday.", [2.38, 1.16, 0.35], (g, t) => {
    g.position.set(2.38 - t * 0.33, 1.16 + Math.sin(t * Math.PI) * 0.16 - t * 0.17, 0.35);
  });
  drum(COLORS.opens, [0, 0, 0], 0.17, 0.035, pot);
  add(new THREE.SphereGeometry(0.035, 14, 10), COLORS.metal, [0, 0.04, 0], pot);
  if (!dress) box(COLORS.fixed, [2.11, 1.95, 0.25], [1.0, 0.3, 0.5]);

  // ---------- counter ----------
  zone = "counter";
  shell(2.74, 0.06, 3.48, 0.86);
  shell(3.48, 0.06, 4.22, 0.86);
  box(COLORS.top, [3.48, 0.89, 0.36], [1.5, 0.07, 0.74]);
  door("cupLeft", "Cupboard", "Lids. No boxes. Only lids.", 2.76, 0.08, 3.47, 0.84, -1);
  door("cupRight", "Cupboard", "Boxes. No lids. A rivalry begins.", 3.49, 0.08, 4.2, 0.84, 1);
  box(COLORS.wood, [3.48, 1.65, 0.17], [1.4, 0.06, 0.32]);
  if (!dress) {
    for (const x of [2.95, 3.2]) drum(COLORS.prop, [x, 1.76, 0.18], 0.07, 0.15);
    add(new THREE.SphereGeometry(0.12, 20, 14), COLORS.prop, [3.45, 1.03, 0.28]);
  }
  box(COLORS.inside, [3.85, 0.94, 0.36], [0.5, 0.03, 0.34]);
  box(COLORS.wood, [3.85, 1.06, 0.2], [0.5, 0.26, 0.03]);
  for (const x of [3.61, 4.09]) box(COLORS.wood, [x, 1.06, 0.36], [0.03, 0.26, 0.34]);
  const bread = openable("breadLid", "Bread bin", "One baguette, sleeping.", [3.85, 1.19, 0.2], tip(-105));
  box(COLORS.opens, [0, 0.01, 0.165], [0.5, 0.03, 0.35], bread);
  box(COLORS.opens, [0, -0.12, 0.335], [0.5, 0.25, 0.03], bread);

  // ---------- pantry ----------
  zone = "pantry";
  behind = "back";
  const px0 = 3.9, px1 = 5.7, pz = -1.55, ph = 2.35;
  box(COLORS.floor, [(px0 + px1) / 2, -0.08, pz / 2 - 0.02], [px1 - px0, 0.16, -pz + 0.02]);
  box(COLORS.fixed, [(px0 + px1) / 2, ph / 2, pz], [px1 - px0 + 0.1, ph, 0.08]);
  box(COLORS.fixed, [px0, ph / 2, pz / 2 - 0.06], [0.08, ph, -pz - 0.1]);
  box(COLORS.fixed, [px1, ph / 2, pz / 2 - 0.06], [0.08, ph, -pz - 0.1]);
  box(COLORS.fixed, [(px0 + px1) / 2, ph, pz / 2 - 0.04], [px1 - px0 + 0.1, 0.08, -pz]);
  for (const y of [0.55, 1.2, 1.75]) {
    box(COLORS.wood, [4.8, y, -1.34], [1.7, 0.05, 0.34]);
    box(COLORS.wood, [5.52, y, -0.7], [0.28, 0.05, 0.95]);
    box(COLORS.wood, [4.08, y, -1.0], [0.28, 0.05, 0.4]);
  }
  for (const [x, y, z] of [[4.45, 1.32, -1.36], [5.2, 1.32, -1.36], [4.6, 0.67, -1.36], [5.5, 1.32, -0.95], [4.9, 1.87, -1.36], [5.5, 0.67, -0.5], [4.3, 1.87, -1.36]])
    if (!dress) drum(COLORS.prop, [x, y, z], 0.08, 0.2);
  if (!dress) add(new THREE.SphereGeometry(0.2, 20, 14), COLORS.inside, [5.25, 0.17, -1.3]).scale.y = 0.9;
  const bulb = new THREE.PointLight("#ffd58a", 0, 2.6, 1.2);
  bulb.position.set(4.8, 2.0, -0.75);
  root.add(bulb);
  const bulbMesh = add(new THREE.SphereGeometry(0.06, 14, 10), "#ffe9b8", [4.8, 2.05, -0.75]);
  bulbMesh.castShadow = false;
  behind = "";
  const pantry = openable("pantryDoor", "Pantry", "Smells of onions and secrets.", [4.33, 1.04, 0.02], swing(-100));
  box(COLORS.opens, [0.46, 0, 0], [0.92, 2.06, 0.06], pantry);
  add(new THREE.SphereGeometry(0.045, 14, 10), COLORS.metal, [0.8, -0.02, 0.07], pantry);

  // ---------- fridge ----------
  zone = "fridge";
  shell(5.4, 0.08, 6.28, 1.2, 0.66, COLORS.glass);
  shell(5.4, 1.2, 6.28, 1.82, 0.66, COLORS.glass);
  box(COLORS.glass, [5.84, 0.62, 0.34], [0.8, 0.03, 0.56]);
  if (!dress) box(COLORS.prop, [6.08, 0.72, 0.35], [0.2, 0.16, 0.24]);
  door("fridgeDoor", "Fridge", "One lettuce. It has given up.", 5.4, 0.1, 6.28, 1.19, 1, 0.71);
  door("freezerDoor", "Freezer", "Peas, and a snowball labelled 'evidence?'", 5.4, 1.21, 6.28, 1.81, 1, 0.71);

  // ---------- window bench ----------
  zone = "bench";
  box(COLORS.fixed, [0.36, 0.05, 2.08], [0.72, 0.1, 1.64]);
  box(COLORS.fixed, [0.03, 0.25, 2.08], [0.05, 0.4, 1.64]);
  box(COLORS.fixed, [0.69, 0.25, 2.08], [0.05, 0.4, 1.64]);
  for (const z of [1.28, 1.82, 2.88]) box(COLORS.fixed, [0.36, 0.25, z], [0.7, 0.4, 0.05]);
  box(COLORS.rug, [0.36, 0.48, 1.54], [0.72, 0.09, 0.58], root, 0.04);
  const lid = openable("benchLid", "Bench", "Six blankets and a very old biscuit.", [0.03, 0.46, 2.36], (g, t) => (g.rotation.z = THREE.MathUtils.degToRad(80) * t));
  box(COLORS.opens, [0.34, 0.02, 0], [0.7, 0.08, 1.04], lid, 0.03);
  box(COLORS.top, [0.08, 1.03, 2.08], [0.26, 0.05, 1.25]);
  for (const z of [1.55, 2.08, 2.6]) box(COLORS.top, [-0.06, 1.55, z], [0.07, 1.0, 0.06]);
  for (const y of [1.55, 2.04]) box(COLORS.top, [-0.06, y, 2.08], [0.07, 0.06, 1.05]);
  if (!dress) {
    for (const z of [1.42, 2.74]) box(COLORS.rug, [0.05, 1.55, z], [0.08, 1.15, 0.26], root, 0.035);
    drum(COLORS.prop, [0.1, 1.12, 1.8], 0.07, 0.14);
    add(new THREE.SphereGeometry(0.11, 16, 12), COLORS.opens, [0.1, 1.27, 1.8]);
  }

  // ---------- dumbwaiter ----------
  zone = "dumbwaiter";
  for (const z of [3.12, 3.68]) box(COLORS.wood, [0.01, 1.3, z], [0.08, 0.82, 0.07]);
  for (const y of [0.92, 1.68]) box(COLORS.wood, [0.01, y, 3.4], [0.1, 0.07, 0.63]);
  behind = "left";
  box(COLORS.inside, [-0.52, 1.3, 3.4], [0.04, 2.6, 0.6]);
  for (const z of [3.12, 3.68]) box(COLORS.inside, [-0.33, 1.3, z], [0.36, 2.6, 0.04]);
  const lift = new THREE.Group();
  lift.position.set(-0.3, 0.98, 3.4);
  lift.userData.moves = true;
  root.add(lift);
  box(COLORS.wood, [0, 0, 0], [0.32, 0.04, 0.48], lift);
  const loads = [0, 1, 2].map((i) => {
    const g = new THREE.Group();
    lift.add(g);
    g.visible = i === 0;
    return g;
  });
  if (!dress) {
    drum(COLORS.prop, [-0.05, 0.07, -0.13], 0.07, 0.1, loads[0]);
    box(COLORS.rug, [-0.05, 0.09, -0.13], [0.14, 0.14, 0.14], loads[1]);
    add(new THREE.ConeGeometry(0.09, 0.2, 18), COLORS.metal, [-0.05, 0.12, -0.13], loads[2]);
  }
  behind = "";
  const hatch = openable("hatch", "Hatch", "Sign: small animals only. Yes, Bruno, this means you.", [0.03, 1.3, 3.4], (g, t) => (g.position.y = 1.3 + t * 0.66));
  box(COLORS.opens, [0, 0, 0], [0.04, 0.68, 0.5], hatch);
  box(COLORS.metal, [0.03, -0.24, 0], [0.04, 0.04, 0.2], hatch);
  box(COLORS.top, [0.02, 1.32, 3.82], [0.03, 0.28, 0.1]);
  const lever = new THREE.Group();
  lever.position.set(0.05, 1.32, 3.82);
  lever.userData.lever = true;
  root.add(lever);
  box(COLORS.metal, [0.06, 0.05, 0], [0.04, 0.16, 0.04], lever);
  add(new THREE.SphereGeometry(0.05, 14, 10), COLORS.rug, [0.07, 0.15, 0], lever);

  // ---------- back door ----------
  zone = "backdoor";
  const back = openable("backDoor", "Back door", "A bucket, a puddle, and a snail minding its business.", [-0.08, 1.02, 3.87], swing(-75));
  box(COLORS.opens, [0, 0, 0.43], [0.06, 2.0, 0.86], back);
  box(COLORS.glass, [0.01, 0.45, 0.43], [0.06, 0.6, 0.5], back);
  add(new THREE.SphereGeometry(0.045, 14, 10), COLORS.metal, [0.07, -0.05, 0.76], back);
  behind = "left";
  box(COLORS.fixed, [-0.62, -0.06, 4.3], [0.95, 0.12, 1.1]);
  behind = "";
  box(COLORS.wood, [0.62, 0.02, 4.4], [0.6, 0.04, 0.8]);
  box(COLORS.wood, [0.03, 1.6, 4.98], [0.05, 0.09, 0.34]);
  if (!dress) add(new THREE.CylinderGeometry(0.12, 0.1, 0.5, 20), COLORS.prop, [0.25, 0.25, 5.0]);

  // ---------- island ----------
  zone = "island";
  const [ix0, ix1] = [2.4, 4.26];
  box(COLORS.fixed, [3.33, 0.24, 2.2], [1.86, 0.4, 0.76]);
  box(COLORS.fixed, [3.33, 0.6, 1.84], [1.86, 0.4, 0.05]);
  for (const x of [ix0 + 0.02, 3.02, 3.64, ix1 - 0.02]) box(COLORS.fixed, [x, 0.6, 2.2], [0.04, 0.4, 0.76]);
  box(COLORS.wood, [3.33, 0.81, 2.2], [1.98, 0.07, 0.88], root, 0.03);
  const jokes = ["Forks, all facing left. Unsettling.", "String, more string, and a button of Pip's.", "Takeaway menus from 1987."];
  [2.72, 3.33, 3.94].forEach((x, i) => {
    const g = openable(`drawer${i + 1}`, "Drawer", jokes[i], [x, 0.6, 2.24], (p, t) => (p.position.z = 2.24 + t * 0.42));
    box(COLORS.opens, [0, 0.004, 0.36], [0.57, 0.332, 0.05], g);
    box(COLORS.inside, [0, -0.1, 0.02], [0.52, 0.03, 0.66], g);
    for (const sx of [-0.25, 0.25]) box(COLORS.inside, [sx, -0.03, 0.02], [0.03, 0.17, 0.66], g);
    add(new THREE.SphereGeometry(0.035, 14, 10), COLORS.metal, [0, 0, 0.41], g);
  });
  // Fruit bowl
  add(new THREE.SphereGeometry(0.17, 22, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), COLORS.prop, [3.7, 1.0, 2.15]).material = Object.assign(mat(COLORS.prop).clone(), { side: THREE.DoubleSide });

  // ---------- feature spot: a plain table until a case replaces it ----------
  zone = "feature";
  drum(COLORS.rug, [2.74, 0.008, 4.0], 0.7, 0.016);
  drum(COLORS.wood, [2.74, 0.51, 4.0], 0.33, 0.06);
  drum(COLORS.wood, [2.74, 0.26, 4.0], 0.05, 0.46);
  drum(COLORS.wood, [2.74, 0.035, 4.0], 0.17, 0.05);

  // ---------- dining ----------
  zone = "dining";
  drum(COLORS.rug, [5.15, 0.008, 4.05], 0.95, 0.016);
  drum(COLORS.wood, [5.15, 0.56, 4.0], 0.55, 0.06);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + 0.3;
    drum(COLORS.wood, [5.15 + Math.cos(a) * 0.4, 0.27, 4.0 + Math.sin(a) * 0.4], 0.035, 0.5);
  }
  for (const x of [5.7]) {
    drum(COLORS.wood, [x, 0.36, 4.62], 0.17, 0.05);
    drum(COLORS.wood, [x, 0.18, 4.62], 0.05, 0.34, into, 0.12);
  }

  dress?.({
    root, add, box, drum, shell, door, openable, loads,
    part: (id) => opens.get(id)!.part,
    within(z, group, build) {
      const was = [zone, into] as const;
      zone = z;
      if (group) {
        root.add(group);
        into = group;
      }
      build();
      [zone, into] = was;
    },
  });

  // Fixed furniture is fused, one mesh per area and material, to keep drawing cheap
  root.updateMatrixWorld(true);
  const fuse = (top: THREE.Object3D) => {
  const fixed = new Map<string, THREE.Mesh[]>();
  const inverse = top.matrixWorld.clone().invert();
  const gather = (o: THREE.Object3D) => {
    if (o !== top && (o.userData.open || o.userData.moves || o.userData.lever)) return;
    if (o instanceof THREE.Mesh && o.children.length === 0) {
      const key = `${o.userData.zone ?? ""}|${o.material.uuid}|${o.castShadow}`;
      fixed.set(key, [...(fixed.get(key) ?? []), o]);
    }
    o.children.forEach(gather);
  };
  gather(top);
  for (const group of fixed.values()) {
    // A lone piece still needs its stretching baked in, or the clay texture stretches with it
    if (group.length < 2 && group[0].scale.equals(new THREE.Vector3(1, 1, 1))) continue;
    const parts = group.map((m) => {
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      if (!g.attributes.uv) g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      return g.applyMatrix4(inverse.clone().multiply(m.matrixWorld));
    });
    const one = new THREE.Mesh(mergeGeometries(parts), group[0].material);
    one.castShadow = group[0].castShadow;
    one.receiveShadow = true;
    one.userData = group[0].userData;
    group.forEach((m) => m.removeFromParent());
    top.add(one);
  }
  };
  fuse(root);
  opens.forEach((o) => fuse(o.part));
  root.children.filter((o) => o.name.startsWith("everyday:")).forEach(fuse);

  const edge = (plane: THREE.Plane, eye: THREE.Vector3, on: Vec, along: Vec, keep: Vec) => {
    const p = new THREE.Vector3(...on);
    const n = p.clone().sub(eye).cross(new THREE.Vector3(...along)).normalize();
    if (n.dot(new THREE.Vector3(...keep)) < 0) n.negate();
    plane.setFromNormalAndCoplanarPoint(n, p);
  };
  const trim = (eye: THREE.Vector3) => {
    edge(trims.back[0], eye, [0, H, 0], [1, 0, 0], [0, -1, 0]);
    edge(trims.back[1], eye, [W, 0, 0], [0, 1, 0], [-1, 0, 0]);
    edge(trims.left[0], eye, [0, H, 0], [0, 0, 1], [0, -1, 0]);
    edge(trims.left[1], eye, [0, 0, D], [0, 1, 0], [0, 0, -1]);
  };

  return { trim, root, opens, lift, loads, lever, bulb };
}
