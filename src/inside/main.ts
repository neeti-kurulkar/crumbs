import "@fontsource/grandstander/600.css";
import * as THREE from "three";
import { makeClay } from "../clay";
import { buildRoom } from "../kitchen/room";
import { STANDS, type Slot } from "../kitchen/layout";
import { Troupe, distToSegment } from "../kitchen/animals";
import teapot from "../../cases/good-teapot.json";
import { Book } from "../game/book";
import { clueModel } from "../game/props";
import { CaseFile, type CaseData } from "../game/state";
import { SIZE, SLOTS, SOLIDS, AREAS, WHOLE, type Area } from "./plan";
import { furnish } from "./furnish";
import { closeIn } from "./shell";
import { nearestFree } from "./nav";
import { EYE, Visitor, eyeFor } from "./visitor";
import { exportRoom, useFinished } from "./finish";
import { installChecks } from "./checks";
import { buildMap } from "./map";
import { Coach } from "./coach";
import { nameOf } from "../game/cast";
import { asset } from "../asset";
import { loadModel } from "./models";
import { current, probe, setLevel, type Level } from "./quality";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- starting up ----------
const { works, level: hoped } = probe();
if (!works) {
  $("loading").textContent = "This browser cannot show 3D pictures, which the kitchen is made of. Try a different browser, or turn on hardware acceleration in its settings.";
  throw new Error("no WebGL 2");
}
const theCase: CaseData = teapot;
const file = new CaseFile(theCase, window.localStorage);
const book = new Book(file, {
  accused(who) {
    const result = file.accuse(who);
    if (result === "wrong") book.wrongGuess(who, () => {});
    else if (result !== "ignored") finale();
  },
  find: talkTo,
  visit(clue) {
    // Open whatever it is hidden in on the way
    const inside = SLOTS.find((s) => s.id === file.clue(clue).slot)?.opens;
    if (inside) opens.get(inside)!.goal = 1;
    inspect(clue);
  },
  replay() {
    file.restart();
    location.reload();
  },
});
let ready = false, keen = false;
// The introduction is there to read while the kitchen arrives
if (!file.begun) book.opening(() => (ready ? begin() : (keen = true)));
/** Lets the page draw itself and answer clicks between big jobs. */
const breathe = () => new Promise((r) => setTimeout(r, 12));
const EXPECTED = 1.4e6;
let arrived = 0;
const progress = (bytes: number) => ((arrived += bytes), ($("loading").querySelector("i")!.style.transform = `scaleX(${Math.min(1, 0.04 + (arrived / EXPECTED) * 0.9)})`));
const kitchenModel = loadModel("kitchen", progress), animalsModel = loadModel("animals", progress);
kitchenModel.catch(() => {});
animalsModel.catch(() => {});
await Promise.all([document.fonts.load("600 20px Grandstander"), breathe()]);

let quality: Level = hoped;
const renderer = new THREE.WebGLRenderer({ antialias: quality > 0, powerPreference: "high-performance" });
const SHARP = Math.min(devicePixelRatio, quality ? 1.5 : 1);
let ratio = SHARP;
renderer.setPixelRatio(ratio);
renderer.shadowMap.enabled = quality > 0;
renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.NeutralToneMapping;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color("#cfe5ea");
const camera = new THREE.PerspectiveCamera(64, 1, 0.04, 40);
camera.rotation.order = "YXZ";
scene.add(camera);

const sun = new THREE.DirectionalLight("#ffeccd", 1.9);
sun.position.set(8.5, 9.5, 10);
sun.target.position.set(3.3, 0, 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(1536, 1536);
sun.shadow.normalBias = 0.025;
sun.shadow.radius = 3;
Object.assign(sun.shadow.camera, { left: -5.4, right: 5.4, top: 5.2, bottom: -5.2, near: 1, far: 24 });
const bounce = new THREE.DirectionalLight("#ffe3cf", 1.0);
bounce.position.set(-5, 4, -4);
scene.add(sun, sun.target, bounce, new THREE.HemisphereLight("#fffdf8", "#f6dcc4", 2.25));

// The stool may not be where it usually lives, so nobody should walk round the old spot
const movedStool = theCase.arrange?.move?.stool;
if (movedStool) {
  const usual = SOLIDS.findIndex(([x0, z0, x1, z1]) => x0 < 6 && x1 > 6 && z0 < 2.3 && z1 > 2.3);
  const [x, , z] = movedStool;
  SOLIDS[usual] = [x - 0.17, z - 0.17, x + 0.17, z + 0.17];
}
const room = buildRoom(SIZE, furnish);
const { opens } = room;
// The pantry bulb only pretends to light: a real one would cost every pixel in the room
room.bulb.removeFromParent();
const shell = closeIn("#f7dd9b");
const troupe = new Troupe(calm);
// Tapping near an animal counts, however thin its neck is
for (const a of troupe.animals) {
  const tall = a.tall ? 1.5 : 1;
  const reach = new THREE.Mesh(new THREE.CylinderGeometry(a.radius * 0.8, a.radius * 0.8, tall, 12), new THREE.MeshBasicMaterial({ visible: false }));
  reach.position.y = tall / 2;
  a.root.add(reach);
}
// Colin starts beside the island, out of the way of the opening view
const colin = troupe.animals.find((a) => a.id === "colin")!;
colin.stand = "islandR";
colin.root.position.set(STANDS.islandR.at[0], 0, STANDS.islandR.at[1]);
const you = new Visitor(WHOLE.at, WHOLE.look, calm);
scene.add(room.root, shell, troupe.group);

const clayed = new Set<THREE.Material>();
const clay = (top: THREE.Object3D, strength: number) =>
  top.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const m = o.material as THREE.MeshStandardMaterial;
    if (clayed.has(m) || !m.isMeshStandardMaterial || m.map || ["eye", "pearl", "glint", "water"].includes(m.name)) return;
    clayed.add(m);
    makeClay(m, strength);
  });
await breathe();
await useFinished(room.root, kitchenModel);
await breathe();
clay(room.root, 0.6);
// Little things already have baked shading; only sizeable ones are worth a live shadow
room.root.traverse((o) => {
  if (!(o instanceof THREE.Mesh)) return;
  o.geometry.computeBoundingSphere();
  if (o.geometry.boundingSphere!.radius < 0.24) o.castShadow = false;
});
clay(shell, 0.45);
clay(troupe.group, 0.8);

// The sculpted cast takes over from the stand-ins
interface Limbs { head: THREE.Object3D; arms: THREE.Object3D[] }
const limbs = new Map<string, Limbs>();
await animalsModel.then((cast) => {
  for (const a of troupe.animals) {
    const real = cast.getObjectByName(a.id)!;
    a.body.clear();
    a.body.add(real);
    real.position.set(0, 0, 0);
    a.mats.length = 0;
    const own = new Map<string, THREE.MeshStandardMaterial>();
    real.traverse((o) => {
      // Tears and the like belong to a case, not to the animal
      if (o.name.includes("_mood_")) o.visible = false;
      if (!(o instanceof THREE.Mesh)) return;
      o.castShadow = o.receiveShadow = true;
      // Each animal needs its own materials, so one can fade without the others
      if (!own.has(o.material.name)) own.set(o.material.name, o.material.clone());
      o.material = own.get(o.material.name)!;
    });
    a.mats.push(...own.values());
    // Keeps Gerald's puddle on top of the floor
    if (a.id === "gerald") real.children.filter((o) => o.name.includes("water")).forEach((o) => (o.position.y += 0.009));
    const glint = own.get("glint");
    glint?.emissive.set("#ffffff");
    const find = (n: string) => real.getObjectByName(`${a.id}_${n}`);
    limbs.set(a.id, { head: find("head")!, arms: [find("arm_L") ?? find("wing_L"), find("arm_R") ?? find("wing_R")].filter((o) => !!o) });
  }
  clay(troupe.group, 1.1);
}).catch((e) => console.warn("Using the plain animals:", e));
await breathe();

// ---------- talking ----------
let hush = 0;
const hushed = () => {
  hush = 0;
  $("say").classList.remove("on");
};
function say(text: string, seconds = 4.4) {
  $("say").textContent = text;
  $("say").classList.add("on");
  hush = seconds;
}

// ---------- clue spots and crumbs ----------
const slotPoints = new Map<Slot, THREE.Object3D>();
room.root.updateMatrixWorld(true);
for (const slot of SLOTS) {
  const p = new THREE.Object3D();
  p.position.set(...slot.at);
  room.root.add(p);
  p.updateMatrixWorld(true);
  if (slot.rides?.startsWith("lift")) room.loads[+slot.rides[4]].attach(p);
  else if (slot.rides) opens.get(slot.rides)!.part.attach(p);
  slotPoints.set(slot, p);
}
// ---------- the case, laid out in the room ----------
const everyday = (name: string) => room.root.getObjectByName(`everyday:${name}`)!;
for (const name of theCase.arrange?.remove ?? []) everyday(name).visible = false;
for (const [name, at] of Object.entries(theCase.arrange?.move ?? {})) everyday(name).position.set(at[0], at[1], at[2]);
for (const [id, line] of Object.entries(theCase.arrange?.lines ?? {})) opens.get(id)!.line = line;
const stool = everyday("stool"), stoolZ = stool.position.z;
const clues = new Map<string, THREE.Object3D>();
for (const [id, f] of Object.entries({ ...theCase.evidence, ...theCase.redHerrings })) {
  if (f.prop) {
    const o = everyday(f.prop);
    o.userData.evidence = id;
    clues.set(id, o);
    continue;
  }
  const slot = SLOTS.find((s) => s.id === f.slot)!;
  const o = clueModel(id);
  slotPoints.get(slot)!.add(o);
  clay(o, 0.5);
  clues.set(id, o);
}

const spotMat = new THREE.MeshStandardMaterial({ color: "#e2604a", emissive: "#e2604a", emissiveIntensity: 0.4 });
const spotGeo = new THREE.SphereGeometry(0.03, 14, 10);
const spots = SLOTS.map((slot) => {
  const m = new THREE.Mesh(spotGeo, spotMat);
  m.visible = false;
  slotPoints.get(slot)!.add(m);
  return m;
});
$("spots").onclick = () => {
  const on = $("spots").getAttribute("aria-pressed") !== "true";
  $("spots").setAttribute("aria-pressed", String(on));
  spots.forEach((m) => (m.visible = on));
};
const crumbMat = new THREE.MeshStandardMaterial({ color: "#eaa53a", roughness: 0.9 });
const crumbGeo = new THREE.IcosahedronGeometry(0.032, 1);
const crumbs = new Set<THREE.Mesh>();
const TOTAL = 7;
$("hunt").onclick = () => {
  crumbs.forEach((c) => c.removeFromParent());
  crumbs.clear();
  const picked: Slot[] = [];
  for (const slot of [...SLOTS].sort(() => Math.random() - 0.5)) {
    if (picked.length === TOTAL) break;
    if (picked.some((p) => p.zone === slot.zone) || (slot.opens && picked.filter((p) => p.opens).length >= 3)) continue;
    picked.push(slot);
  }
  for (const slot of picked) {
    const m = new THREE.Mesh(crumbGeo, crumbMat);
    m.castShadow = true;
    slotPoints.get(slot)!.add(m);
    crumbs.add(m);
  }
  opens.forEach((o) => (o.goal = 0));
  $("hunt").textContent = `0 of ${TOTAL} found`;
  say("Seven crumbs are hidden. Look high, low and inside things.");
};

const ray = new THREE.Raycaster();
const shown = (o: THREE.Object3D | null): boolean => !o || (o.visible && shown(o.parent));
const spotSet = new Set<THREE.Object3D>(spots);


// ---------- tapping ----------
function hitAt(x: number, y: number) {
  ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera);
  for (const h of ray.intersectObjects([room.root, shell, troupe.group], true)) {
    if (!shown(h.object) || spotSet.has(h.object)) continue;
    let animal = "", open = "", evidence = "", lever = false;
    for (let o: THREE.Object3D | null = h.object; o; o = o.parent) {
      animal ||= o.userData.animal ?? "";
      open ||= o.userData.open ?? "";
      evidence ||= o.userData.evidence ?? "";
      lever ||= !!o.userData.lever;
    }
    if (animal && troupe.animals.find((a) => a.id === animal)!.fade < 0.6) continue;
    return { point: h.point, object: h.object, animal, open, evidence, lever, up: h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : new THREE.Vector3(0, 1, 0) };
  }
  return null;
}
function crumbNear(x: number, y: number) {
  const p = new THREE.Vector3();
  for (const c of crumbs) {
    if (!shown(c)) continue;
    c.getWorldPosition(p).project(camera);
    if (p.z > 1) continue;
    const sx = ((p.x + 1) / 2) * innerWidth, sy = ((1 - p.y) / 2) * innerHeight;
    if (Math.hypot(sx - x, sy - y) < 26 && hitAt(sx, sy)?.object === c) return c;
  }
  return null;
}

/** Animals and open doors, so nobody walks through either. */
/** Small clues deserve a forgiving tap. */
function clueNear(x: number, y: number) {
  const p = new THREE.Vector3(), box = new THREE.Box3();
  let best = "", near = 30;
  for (const [id, o] of clues) {
    if (!shown(o)) continue;
    box.setFromObject(o).getCenter(p);
    if (camera.position.distanceTo(p) > 4) continue;
    p.project(camera);
    if (p.z > 1) continue;
    const sx = ((p.x + 1) / 2) * innerWidth, sy = ((1 - p.y) / 2) * innerHeight, d = Math.hypot(sx - x, sy - y);
    if (d < near && hitAt(sx, sy)?.evidence === id) [best, near] = [id, d];
  }
  return best;
}

const crowd = () => {
  const list = troupe.animals.map((a) => ({ at: [a.root.position.x, a.root.position.z] as [number, number], r: a.radius }));
  const hinge = new THREE.Vector3(), mid = new THREE.Vector3(), box = new THREE.Box3();
  for (const o of opens.values()) {
    if (o.t < 0.4 || o.id === "pantryDoor" || o.id === "backDoor" || o.id.startsWith("wall") || !/Door|cup|side|dresser(Left|Right)|washer/.test(o.id)) continue;
    o.part.getWorldPosition(hinge);
    box.setFromObject(o.part).getCenter(mid);
    for (const k of [0.6, 1.2, 1.8]) list.push({ at: [hinge.x + (mid.x - hinge.x) * k, hinge.z + (mid.z - hinge.z) * k], r: 0.03 });
  }
  return list;
};
const here = (x: number, z: number) => Math.hypot(you.x - x, you.z - z);

/** Which way each opening thing faces, worked out from the wall it stands against. */
const shut = new Map<string, { centre: THREE.Vector3; low: number; wide: number; out: [number, number] }>();
for (const o of opens.values()) {
  const b = new THREE.Box3().setFromObject(o.part);
  const c = b.getCenter(new THREE.Vector3());
  const out: [number, number] = o.id.startsWith("drawer") || c.z < 0.85 ? [0, 1] : c.z > 5.2 ? [0, -1] : c.x < 1 ? [1, 0] : [-1, 0];
  shut.set(o.id, { centre: c, low: b.min.y, wide: out[0] ? b.max.z - b.min.z : b.max.x - b.min.x, out });
}

/** What the player is busy with. Animals keep out of the way of it. */
let focus: [number, number] | null = null;
let area: Area | null = WHOLE;
let close = false;

/** Glide in for a proper look at something, then act. */
function approach(at: THREE.Vector3, out: [number, number], dist: number, act: () => void, look = at, eye = eyeFor(look.y)) {
  focus = [at.x, at.z];
  close = true;
  area = AREAS.reduce((a, b) => (Math.hypot(a.look[0] - at.x, a.look[2] - at.z) <= Math.hypot(b.look[0] - at.x, b.look[2] - at.z) ? a : b));
  const front = (p: [number, number]) => (p[0] - at.x) * out[0] + (p[1] - at.z) * out[1] > dist * 0.6;
  const [ox, oz] = [at.x + out[0] * dist, at.z + out[1] * dist];
  // The spot straight in front is worth waiting for: animals there are already moving off
  const to = nearestFree(ox, oz, [], front) ?? nearestFree(ox, oz);
  if (to) you.goTo(to, eye, [look.x, look.y, look.z], crowd(), act);
}
function visit(a: Area, slower = 1) {
  book.hush();
  area = a;
  close = false;
  focus = [a.look[0], a.look[2]];
  you.goTo(nearestFree(a.at[0], a.at[1])!, EYE, a.look, crowd(), null, slower);
}
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Places against the walls, in order going round to the right. */
const RING = AREAS.filter((a) => !["table", "island", "little"].includes(a.id));
/** Whatever is next to what you are looking at: 1 for the right, -1 for the left. */
function beside(n: 1 | -1): Area {
  const away = (a: Area) => wrap(you.yaw - Math.atan2(you.x - a.look[0], you.z - a.look[2])) * n;
  const i = area ? RING.indexOf(area) : -1;
  if (i >= 0 && (you.busy || Math.abs(away(RING[i])) < 0.5)) return RING[(i + n + RING.length) % RING.length];
  const turn = (a: Area) => (away(a) > 0.25 ? away(a) : away(a) + Math.PI * 2);
  return RING.reduce((a, b) => (turn(a) <= turn(b) ? a : b));
}
/** From a close look to the area, and from an area to the whole kitchen. */
const stepBack = () => visit(close && area ? area : WHOLE);
const map = $("map");
const showMap = (on: boolean) => {
  map.hidden = !on;
  $("where").setAttribute("aria-expanded", String(on));
};
const plan = buildMap(map, (a) => {
  showMap(false);
  visit(a);
});
$("where").onclick = () => showMap(!!map.hidden);
const sides = ([["left", -1], ["right", 1]] as const).map(([id, n]) => {
  $(id).onclick = () => visit(beside(n), 1.7);
  return { button: $(id), name: $(id).querySelector("span")!, n };
});
$("back").onclick = stepBack;

let load = 0, trip = -1;
const FLOORS = ["the kitchen", "upstairs", "the cellar"];

/** Where the inside of each opening thing is, so that is what you end up looking at. */
const insides = new Map<string, THREE.Vector3>();
for (const o of opens.values()) {
  const s = shut.get(o.id)!, p = s.centre.clone();
  if (o.id.includes("rawer")) p.add(new THREE.Vector3(s.out[0] * 0.2, 0, s.out[1] * 0.2));
  else if (o.id === "clockDoor" || o.id === "backDoor") p.y = 0.45;
  else if (o.id === "broomDoor") p.y = 0.8;
  insides.set(o.id, p);
}
/** Which way to stand when looking at something: out from its wall, or wherever you are. */
function outFrom(c: THREE.Vector3): [number, number] {
  if (c.z < 1.15) return [0, 1];
  if (c.z > 5.2) return [0, -1];
  if (c.x < 1) return [1, 0];
  if (c.x > 6.3) return [-1, 0];
  const d = here(c.x, c.z) || 1;
  return [(you.x - c.x) / d, (you.z - c.z) / d];
}
/** A closer look at a clue, which also goes in the case file. */
let snap = "", lookAt = "", landing = "";
function inspect(id: string) {
  const c = new THREE.Box3().setFromObject(clues.get(id)!).getCenter(new THREE.Vector3());
  const found = () => {
    if (file.find(id)) {
      snap = landing = id;
      book.added(id);
    }
    if (file.clue(id).image) {
      hushed();
      lookAt = id;
    } else say(file.clue(id).note, 8);
  };
  approach(c, outFrom(c), c.y > 1.5 ? 1.05 : c.z < 0 ? 1.2 : 0.85, found);
}
/** Cuts a picture for the case file out of what is on screen. */
function picture(id: string) {
  const p = new THREE.Box3().setFromObject(clues.get(id)!).getCenter(new THREE.Vector3()).project(camera);
  const src = renderer.domElement, side = Math.min(src.width, src.height) * 0.62;
  const x = THREE.MathUtils.clamp(((p.x + 1) / 2) * src.width - side / 2, 0, src.width - side);
  const y = THREE.MathUtils.clamp(((1 - p.y) / 2) * src.height - side / 2, 0, src.height - side);
  const c = Object.assign(document.createElement("canvas"), { width: 240, height: 240 });
  c.getContext("2d")!.drawImage(src, x, y, side, side, 0, 0, 240, 240);
  file.addPicture(id, c.toDataURL("image/jpeg", 0.8));
}
/** Shows the clue going into the case file, so nobody wonders where it went. */
function fly(id: string) {
  const notebook = $("notebook");
  const land = () => {
    coach.found();
    if (!calm) notebook.animate([{ scale: 1 }, { scale: 1.18 }, { scale: 1 }], { duration: 380, easing: "ease-out" });
  };
  const large = file.clue(id).image, src = large ? asset(large) : file.picture(id);
  if (calm || !src) return land();
  const card = Object.assign(document.createElement("img"), { className: "flying", src, alt: "" });
  document.body.append(card);
  const to = notebook.getBoundingClientRect();
  const x = to.left + to.width / 2 - innerWidth / 2, y = to.top + to.height / 2 - innerHeight / 2;
  card.animate([
    { transform: "translate(-50%, -50%) scale(.7) rotate(-3deg)", opacity: 0 },
    { transform: "translate(-50%, -50%) scale(1) rotate(-3deg)", opacity: 1, offset: 0.14, easing: "linear" },
    { transform: "translate(-50%, -50%) scale(1) rotate(-3deg)", opacity: 1, offset: 0.5, easing: "cubic-bezier(.6, 0, .8, .6)" },
    { transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) scale(.22) rotate(8deg)`, opacity: 1 },
  ], { duration: 1700, easing: "ease-out" }).onfinish = () => {
    card.remove();
    land();
  };
}

/** Everyone else waits while you walk up to the culprit. */
function finale() {
  const a = troupe.animals.find((b) => b.id === theCase.culprit)!;
  a.path = [];
  a.held = 1e6;
  const p = a.root.position, d = here(p.x, p.z) || 1;
  a.heading = Math.atan2(you.x - p.x, you.z - p.z);
  const to = nearestFree(p.x + ((you.x - p.x) / d) * 1.5, p.z + ((you.z - p.z) / d) * 1.5, crowd()) ?? you.position;
  focus = null;
  you.goTo(to, EYE, [p.x, a.tall ? 1.15 : 0.7, p.z], crowd(), () => book.ending(() => (a.held = 0)));
}

/** Walk up to an animal, wherever it has got to, and ask it things. */
function talkTo(who: string) {
  book.hush();
  focus = null;
  const a = troupe.animals.find((b) => b.id === who)!;
  const p = a.root.position, d = here(p.x, p.z) || 1;
  // It stays put from the moment you set off
  a.held = 1e6;
  close = true;
  area = AREAS.reduce((m, n) => (Math.hypot(m.look[0] - p.x, m.look[2] - p.z) <= Math.hypot(n.look[0] - p.x, n.look[2] - p.z) ? m : n));
  const talk = () => {
    a.heading = Math.atan2(you.x - p.x, you.z - p.z);
    hushed();
    book.question(who, () => (a.held = 0));
  };
  // Near enough to chat, not nose to nose, with no wall or furniture in between
  const open = (q: [number, number]) => {
    for (let t = 0.1; t < 1; t += 0.1) {
      const [x, z] = [q[0] + (p.x - q[0]) * t, q[1] + (p.z - q[1]) * t];
      if (SOLIDS.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1)) return false;
    }
    return true;
  };
  const good = (q: [number, number]) => Math.hypot(q[0] - p.x, q[1] - p.z) > 0.9 && q[1] < 0.2 === p.z < 0.2 && open(q);
  // Try the nicest spot first. Some free corners cannot actually be walked to, so move on to the next
  const stuck: [number, number][] = [];
  const fresh = (q: [number, number]) => good(q) && !stuck.some((s) => Math.hypot(s[0] - q[0], s[1] - q[1]) < 0.3);
  const look: [number, number, number] = [p.x, a.tall ? 0.95 : 0.52, p.z];
  for (let i = 0; i < 8; i++) {
    const to = i === 0 && d < 1.7 && good(you.position) ? you.position : nearestFree(p.x + ((you.x - p.x) / d) * 1.25, p.z + ((you.z - p.z) / d) * 1.25, i < 5 ? crowd() : [], fresh);
    if (!to) continue;
    if (you.goTo(to, a.tall ? EYE : 1.12, look, crowd(), talk)) return;
    stuck.push(to);
  }
  // Failing that, call across the room
  you.goTo(you.position, EYE, look, [], talk);
}

function use(id: string) {
  const o = opens.get(id)!, s = shut.get(id)!, inside = insides.get(id)!;
  const toggle = () => {
    o.goal = o.goal ? 0 : 1;
    if (o.goal) say(o.line);
  };
  const [ox, oz] = you.position;
  const ahead = (ox - s.centre.x) * s.out[0] + (oz - s.centre.z) * s.out[1];
  // Already here for a close look: no need to shuffle about
  if (close && !you.busy && o.goal && ahead > 0 && here(s.centre.x, s.centre.z) < 1.6) return toggle();
  const reach = id === "pantryDoor" ? 1.35 : id === "backDoor" ? 1.1 : id.includes("rawer") ? 1.0 : id.endsWith("Box") || id === "binLid" ? 0.75 : Math.max(0.95, Math.min(1.25, s.wide + 0.32));
  approach(s.centre, s.out, reach, toggle, inside, id.includes("rawer") ? EYE + 0.1 : undefined);
}

function tap(x: number, y: number) {
  book.hush();
  const crumb = crumbNear(x, y);
  if (crumb) {
    const p = crumb.getWorldPosition(new THREE.Vector3());
    if (camera.position.distanceTo(p) < 2.3) {
      crumb.removeFromParent();
      crumbs.delete(crumb);
      $("hunt").textContent = crumbs.size ? `${TOTAL - crumbs.size} of ${TOTAL} found` : `Hide ${TOTAL} crumbs`;
      return say(crumbs.size ? "Crumb found." : "All seven found. Oh, crumbs.");
    }
  }
  const hit = hitAt(x, y);
  const clue = hit?.evidence || (hit?.animal ? "" : clueNear(x, y));
  if (clue) return inspect(clue);
  if (!hit) return;
  const { point } = hit;
  if (hit.animal) return talkTo(hit.animal);
  if (hit.lever)
    return approach(new THREE.Vector3(0.1, 1.2, 3.55), [1, 0], 1.0, () => {
      if (trip >= 0) return;
      trip = 0;
      say(`Rattle, rattle. Fetching from ${FLOORS[(load + 1) % 3]}.`);
    });
  if (hit.open) return use(hit.open);
  focus = null;
  if (hit.object.userData.floor || (hit.up.y > 0.7 && point.y < 0.08)) {
    const to = nearestFree(point.x, point.z, crowd());
    if (!to) return;
    if (Math.hypot(to[0] - point.x, to[1] - point.z) < 0.4) {
      close = false;
      area = null;
      you.goTo(to, EYE, null, crowd());
      return;
    }
    // Tapped floor that is under something: crouch and look there
    const d = Math.hypot(you.x - point.x, you.z - point.z) || 1;
    return approach(point, [(you.x - point.x) / d, (you.z - point.z) / d], 1.05, () => {});
  }
  const flatUp = new THREE.Vector2(hit.up.x, hit.up.z);
  if (flatUp.length() < 0.3) flatUp.set(you.x - point.x, you.z - point.z);
  flatUp.normalize();
  approach(point, [flatUp.x, flatUp.y], 0.95, () => {});
}

let drag: { x: number; y: number; far: number; touch: boolean } | null = null;
/** Where the mouse is, while it is over the room. */
let mouse: { x: number; y: number } | null = null;
/** How much further two-finger scrolling still has to turn the view. */
const pan = { yaw: 0, pitch: 0 };
addEventListener("wheel", (e) => {
  if (e.target instanceof Element && e.target.closest("#book, #scene, #map, #talk")) return;
  e.preventDefault();
  if (e.ctrlKey) return;
  const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? innerHeight : 1;
  let dx = THREE.MathUtils.clamp(e.deltaX * unit, -140, 140), dy = THREE.MathUtils.clamp(e.deltaY * unit, -140, 140);
  // Fingers never move perfectly straight: a sideways swipe should not tilt the view, or the other way round
  if (Math.abs(dx) > Math.abs(dy) * 1.8) dy = 0;
  else if (Math.abs(dy) > Math.abs(dx) * 1.8) dx = 0;
  pan.yaw -= dx * 0.0022;
  pan.pitch -= dy * 0.0016;
}, { passive: false });
/** What clicking would do, for things that do something. Small clues stay quiet, so sweeping the mouse about does not find them. */
function label(h: NonNullable<ReturnType<typeof hitAt>>) {
  if (h.animal) return `Talk to ${nameOf(h.animal)}`;
  if (h.evidence && file.clue(h.evidence).image) return "Look at the photo";
  if (h.lever) return "Pull the lever";
  const o = opens.get(h.open);
  return o && !o.goal ? `Open ${o.name.toLowerCase()}` : "";
}
let pointed = "";
function point() {
  const over = mouse && !drag && !book.asking && !book.isOpen && !book.talking && map.hidden;
  const key = over ? [mouse!.x, mouse!.y, you.x.toFixed(2), you.z.toFixed(2), you.yaw.toFixed(2), you.pitch.toFixed(2), Math.floor(time * 2)].join() : "";
  if (key === pointed) return;
  pointed = key;
  const h = over && !you.busy ? hitAt(mouse!.x, mouse!.y) : null, text = h ? label(h) : "", tip = $("tip");
  tip.classList.toggle("on", !!text);
  if (h) canvas.style.cursor = h.animal || h.open || h.lever ? "pointer" : "grab";
  if (!text) return;
  tip.textContent = text;
  const left = mouse!.x + 18 + tip.offsetWidth > innerWidth - 8 ? mouse!.x - 14 - tip.offsetWidth : mouse!.x + 18;
  tip.style.transform = `translate(${left}px, ${Math.min(mouse!.y + 16, innerHeight - 48)}px)`;
}
const canvas = renderer.domElement;
canvas.addEventListener("pointerdown", (e) => {
  showMap(false);
  drag = { x: e.clientX, y: e.clientY, far: 0, touch: e.pointerType === "touch" };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener("pointermove", (e) => {
  if (drag) {
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.far += Math.hypot(dx, dy);
    if (drag.far > 10) {
      const k = (camera.fov * Math.PI) / 180 / innerHeight;
      // Holding a mouse button only ever turns. Looking up and down is for two fingers, or a finger on a touchscreen
      you.drag(dx * k * 1.25, drag.touch ? dy * k * 1.25 : 0);
    }
    drag.x = e.clientX;
    drag.y = e.clientY;
  }
  mouse = e.pointerType === "touch" ? null : { x: e.clientX, y: e.clientY };
});
canvas.addEventListener("pointerleave", () => (mouse = null));
canvas.addEventListener("pointerup", (e) => {
  if (drag && drag.far <= 10) tap(e.clientX, e.clientY);
  drag = null;
});
canvas.addEventListener("pointercancel", () => (drag = null));

const keys = new Set<string>();
addEventListener("keydown", (e) => {
  if (book.talking || (e.target instanceof HTMLElement && e.target.closest("textarea"))) {
    if (e.code === "Escape" && book.isOpen) book.close();
    return;
  }
  if (book.isOpen) {
    if (e.code === "Escape") book.close();
    return;
  }
  if (book.asking && e.code === "Escape") return book.hush();
  if (e.code === "KeyN") return book.open();
  if (e.code === "Escape") map.hidden ? stepBack() : showMap(false);
  keys.add(e.code);
});
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", () => keys.clear());
const held = (...codes: string[]) => (codes.some((c) => keys.has(c)) ? 1 : 0);

/** Something other than the view or the animals has changed, so the picture has to be drawn again. */
let stale = true;
function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 0.8 ? 74 : 58;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  renderer.render(scene, camera);
}
addEventListener("resize", resize);
resize();

// ---------- every pose ----------
const ease = (t: number) => t * t * (3 - 2 * t);
function advance(dt: number, t: number) {
  for (const o of opens.values()) {
    let goal = o.goal;
    if (o.id === "pantryDoor") {
      const inside = troupe.animals.filter((a) => a.root.position.z < 0.05 && Math.abs(a.root.position.x - 4.8) < 0.95);
      const passing = troupe.animals.some((a) => a.path.length && Math.abs(a.root.position.x - 4.8) < 0.6 && a.root.position.z < 1.15 && (a.stand === "pantryIn" || a.root.position.z < 0.6));
      goal = Math.max(goal, passing || you.z < 0.4 ? 1 : inside.length ? 0.3 : 0);
      room.bulb.intensity = goal > 0 ? 2.4 : 0;
    }
    if (o.t !== goal) {
      const d = dt * 2.6;
      o.t = Math.abs(goal - o.t) <= d ? goal : o.t + Math.sign(goal - o.t) * d;
      o.apply(ease(o.t));
    }
  }
  if (trip >= 0) {
    const before = trip;
    trip += dt / 1.8;
    if (before < 0.5 && trip >= 0.5) {
      load = (load + 1) % 3;
      room.loads.forEach((g, i) => (g.visible = i === load));
    }
    room.lift.position.y = 0.98 + (load === 1 ? 1 : -1) * Math.min(1, Math.sin(Math.min(trip, 1) * Math.PI) * 1.4) * 0.95;
    room.lever.rotation.x = Math.sin(Math.min(1, trip * 4) * Math.PI) * 0.8;
    if (trip >= 1) {
      trip = -1;
      room.lift.position.y = 0.98;
      say(`Ding. A load from ${FLOORS[load]}.`);
    }
  }
  // The stool shuffles out of the way of the cupboard behind it
  if (movedStool) stool.position.z = stoolZ + ease(Math.max(opens.get("cupRight")!.t, opens.get("cupLeft")!.t * 0.4)) * 0.62;
  troupe.guest = { at: [you.x, you.z], r: 0.3 };
  troupe.clear(Object.keys(STANDS).filter((s) => Math.hypot(STANDS[s].at[0] - you.x, STANDS[s].at[1] - you.z) < 0.62 ||
    (!!focus && distToSegment(STANDS[s].at, [you.x, you.z], focus) < 0.6)));
  // Walkers wait rather than barge into the player
  for (const a of troupe.animals) {
    const n = a.path[0], d = here(a.root.position.x, a.root.position.z);
    if (n && d < a.radius + 0.42 && Math.hypot(n[0] - you.x, n[1] - you.z) < d) a.held = Math.max(a.held, 0.3);
  }
  troupe.update(dt, t);
  for (const a of troupe.animals) {
    const d = here(a.root.position.x, a.root.position.z);
    const between = !!focus && !you.busy && a.held === 0 && d < 1.7 && distToSegment([a.root.position.x, a.root.position.z], [you.x, you.z], focus) < a.radius + 0.12;
    a.fade += ((between || d < a.radius + 0.24 ? 0.15 : 1) - a.fade) * Math.min(1, dt * 8);
    for (const m of a.mats) {
      m.transparent = a.fade < 0.98;
      m.opacity = m.transparent ? a.fade : 1;
      m.depthWrite = a.fade > 0.6;
    }
    const l = limbs.get(a.id);
    if (l) {
      const want = Math.atan2(you.x - a.root.position.x, you.z - a.root.position.z) - a.root.rotation.y;
      const turn = Math.atan2(Math.sin(want), Math.cos(want));
      const going = a.path.length > 0 && a.held === 0;
      const seen = d < 3 && Math.abs(turn) < 1.7 && !going;
      l.head.rotation.y += ((seen ? THREE.MathUtils.clamp(turn, -0.8, 0.8) : calm ? 0 : Math.sin(t * 0.5 + a.radius * 50) * 0.25) - l.head.rotation.y) * 0.25;
      l.head.rotation.z = calm ? 0 : Math.sin(t * 1.1 + a.radius * 30) * 0.03;
      const swing = calm ? 0 : going ? Math.sin(t * 9) * 0.28 : Math.sin(t * 1.6 + a.radius * 20) * 0.035;
      // Hands that hold something together must move together
      l.arms.forEach((arm, i) => (arm.rotation.x = a.id === "gerald" || a.id === "pip" ? swing * 0.25 : i ? -swing : swing));
    }
  }
}

const POSE = 1 / 12;
let owed = 0, time = 0, quiet = 0;
function step(dt: number) {
  owed += dt;
  time += dt;
  if (owed >= POSE) {
    advance(owed, time);
    stale = true;
    owed = 0;
    // Breathing barely moves a shadow, so a still room redraws them only now and then
    const lively = trip >= 0 || troupe.animals.some((a) => a.path.length) || [...opens.values()].some((o) => o.t % 1 !== 0);
    if (lively || ++quiet % 5 === 0) renderer.shadowMap.needsUpdate = true;
  }
  if ((hush -= dt) < 0) $("say").classList.remove("on");
  const turn = held("ArrowLeft") - held("ArrowRight");
  if (turn) you.drag(turn * dt * 1.9, 0);
  const panning = Math.abs(pan.yaw) + Math.abs(pan.pitch) > 0.0008;
  if (panning) {
    const some = calm ? 1 : 1 - Math.exp(-dt * 16);
    you.drag(pan.yaw * some, pan.pitch * some);
    pan.yaw *= 1 - some;
    pan.pitch *= 1 - some;
  }
  const f = held("KeyW", "ArrowUp") - held("KeyS", "ArrowDown"), r = held("KeyD") - held("KeyA");
  const len = Math.hypot(f, r) || 1, [sin, cos] = [Math.sin(you.yaw), Math.cos(you.yaw)];
  you.update(dt, [(-sin * f + cos * r) / len, (-cos * f - sin * r) / len], !!drag || panning);
}

let sincePoint = 0, seen = "", drew = false;
const coach = new Coach(theCase.scene.first);
/** Where the first clue is on screen, for the marker that points it out. */
function firstSpot(): [number, number] | null {
  const p = new THREE.Box3().setFromObject(clues.get(theCase.scene.first.clue)!).getCenter(new THREE.Vector3());
  if (camera.position.distanceTo(p) > 3) return null;
  p.project(camera);
  return p.z > 1 || Math.abs(p.x) > 1 || Math.abs(p.y) > 1 ? null : [((p.x + 1) / 2) * innerWidth, ((1 - p.y) / 2) * innerHeight];
}
function frame(dt: number) {
  step(dt);
  camera.position.set(you.x, you.eye, you.z);
  camera.rotation.set(you.pitch, you.yaw, 0);
  $("moves").hidden = book.asking;
  for (const s of sides) {
    s.button.hidden = book.asking;
    const to = beside(s.n).name;
    if (s.name.textContent !== to) s.name.textContent = to;
  }
  if (!map.hidden) plan.place(you.x, you.z, you.yaw, area);
  coach.update(dt, firstSpot, book.isOpen, you.busy || book.talking || book.asking, !map.hidden);
  if ((sincePoint += dt) > 0.08) {
    sincePoint = 0;
    point();
  }
  $("back").hidden = area === WHOLE && !close;
  // A still view only needs drawing when an animal breathes. Resting saves batteries, and weak computers
  const view = [you.x, you.eye, you.z, you.yaw, you.pitch].join();
  drew = stale || view !== seen || !!snap;
  if (drew) renderer.render(scene, camera);
  stale = false;
  seen = view;
  if (snap && !you.busy) {
    picture(snap);
    snap = "";
  }
  if (lookAt && !snap && !you.busy) {
    const id = lookAt, isNew = landing === id;
    book.look(id, () => isNew && fly(id));
    lookAt = "";
    if (isNew) landing = "";
  } else if (landing && !snap && !you.busy) {
    fly(landing);
    landing = "";
  }
}
// ---------- keeping up ----------
function setRatio(r: number) {
  ratio = r;
  renderer.setPixelRatio(r);
  // Changing the size wipes the picture. Unless it is drawn again this instant, the page flashes
  renderer.render(scene, camera);
}
function simplify(to: Level) {
  quality = to;
  setLevel(to, scene);
  for (const a of troupe.animals) a.mats.splice(0, a.mats.length, ...a.mats.map(current));
  if (to === 0) {
    renderer.shadowMap.enabled = sun.castShadow = false;
    sun.intensity = 1.5;
    troupe.animals.forEach(blob);
  }
  stale = true;
}
/** A soft spot under each animal, where the live shadow would have been. */
const blobMat = new THREE.MeshBasicMaterial({ color: "#5a2a16", transparent: true, opacity: 0.24, depthWrite: false });
function blob(a: (typeof troupe.animals)[number]) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(a.radius * 1.15, 28), blobMat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.007;
  m.raycast = () => {};
  a.root.add(m);
}
/** Draws the whole kitchen a few times and waits for each, to see how long a picture takes here. */
function trial() {
  const gl = renderer.getContext(), px = new Uint8Array(4), times: number[] = [];
  for (let i = 0; i < 4; i++) {
    const t = performance.now();
    renderer.render(scene, camera);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    if (i) times.push(performance.now() - t);
  }
  return Math.min(...times);
}
if (quality < 2) simplify(quality);
camera.position.set(you.x, you.eye, you.z);
camera.rotation.set(you.pitch, you.yaw, 0);
renderer.shadowMap.needsUpdate = true;
const fixed = new URLSearchParams(location.search).has("quality");
let took = trial();
while (took > 17 && quality > 0 && !fixed) {
  await breathe();
  simplify((quality - 1) as Level);
  took = trial();
}
if (took > 22) setRatio(Math.max(0.6, ratio * Math.sqrt(22 / took)));

let last = performance.now(), slow = 0, count = 0, rest = 0, flowing = false;
renderer.setAnimationLoop((now) => {
  const ms = now - last;
  last = now;
  frame(Math.min(0.1, ms / 1000));
  rest -= ms;
  // Only pictures drawn one straight after another say anything about speed, and a hidden tab says nothing
  if (flowing && drew && ms < 400 && !document.hidden) {
    slow += ms;
    count++;
  }
  flowing = drew;
  if (count < 40) return;
  const mean = slow / count;
  slow = count = 0;
  if (mean < 26 || rest > 0 || fixed) return;
  // It only ever gets lighter, a step at a time, so it cannot flicker back and forth
  rest = 4000;
  if (ratio > 0.8) setRatio(Math.max(0.75, ratio * 0.82));
  else if (quality > 0) simplify((quality - 1) as Level);
  else if (ratio > 0.5) setRatio(Math.max(0.5, ratio * 0.85));
});
// If the graphics driver restarts, cover up until the picture is back
canvas.addEventListener("webglcontextlost", () => ($("loading").hidden = false));
canvas.addEventListener("webglcontextrestored", () => {
  $("loading").hidden = true;
  renderer.shadowMap.needsUpdate = stale = true;
});
/** Straight to the scene of the crime. */
const begin = () => {
  file.begin();
  const { area: where, stand, eye, look, line } = theCase.scene;
  area = AREAS.find((a) => a.id === where)!;
  close = true;
  focus = [look[0], look[2]];
  you.goTo(nearestFree(stand[0], stand[1])!, eye, [look[0], look[1], look[2]], crowd(), () => {
    say(line, 9);
    coach.start(false);
  });
};
ready = true;
$("loading").hidden = true;
if (keen) begin();
else if (file.begun && !file.over) coach.start(file.found.length > 0);
// The crumb hunt and clue spots are for testing: add ?tools to the address
$("testing").hidden = !new URLSearchParams(location.search).has("tools");

if (import.meta.env.DEV) installChecks({ save: () => exportRoom(buildRoom(SIZE, furnish).root), room, camera, renderer, troupe, you, slotPoints, ignore: spotSet, frame, step, tap, talkTo, use, visit, inspect, file, book, clues, hitAt, resize: setRatio });
