import "@fontsource/grandstander/600.css";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { SLOTS, ZONES, type Slot, type Zone } from "./layout";
import { buildRoom } from "./room";
import { Troupe, distToSegment } from "./animals";
import { installChecks } from "./checks";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const rad = THREE.MathUtils.degToRad;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.localClippingEnabled = true;
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.NeutralToneMapping;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color("#c9dfe0");
const camera = new THREE.PerspectiveCamera(26, 1, 0.05, 90);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enablePan = false;
controls.enableDamping = true;

const sun = new THREE.DirectionalLight("#ffecc9", 2.4);
sun.position.set(7.5, 9, 9);
sun.target.position.set(3.2, 0, 2.2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.normalBias = 0.03;
Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 22 });
scene.add(sun, sun.target, new THREE.HemisphereLight("#ffffff", "#f3d3bb", 2.2));

const room = buildRoom();
const { opens } = room;
const troupe = new Troupe(calm);
scene.add(room.root, troupe.group);

// ---------- cameras ----------
interface View { pos: THREE.Vector3; target: THREE.Vector3; fov: number; zone: Zone | null }

function viewOf(zone: Zone | null): View {
  const fov = zone?.inside ? 64 : 26;
  const target = zone ? new THREE.Vector3(...zone.target) : new THREE.Vector3(3.05, 0.35, 2.45);
  const [w, h] = zone ? [zone.w, zone.h] : [9, 6.7];
  const dist = zone?.inside ? 0.12 : (Math.max(h, w / camera.aspect) / (2 * Math.tan(rad(fov / 2)))) * 1.12;
  const pos = new THREE.Vector3().setFromSphericalCoords(dist, rad(zone?.polar ?? 62), rad(zone?.az ?? 43)).add(target);
  return { pos, target, fov, zone };
}

function limits(v: View) {
  const dist = v.pos.distanceTo(v.target);
  const az = v.zone?.az ?? 45;
  const swing = v.zone?.inside ? 62 : v.zone ? 34 : 40;
  controls.minAzimuthAngle = rad(v.zone?.inside ? -swing : Math.max(az - swing, -12));
  controls.maxAzimuthAngle = rad(v.zone?.inside ? swing : Math.min(az + swing, 102));
  controls.minPolarAngle = rad(v.zone ? 40 : 54);
  controls.maxPolarAngle = rad(v.zone?.inside ? 112 : 84);
  controls.minDistance = v.zone?.inside ? dist : dist * (v.zone ? 0.55 : 0.4);
  controls.maxDistance = v.zone?.inside ? dist : dist * 1.15;
  controls.rotateSpeed = v.zone?.inside ? -0.45 : 0.8;
}

let here: Zone | null = null;
let glide: { from: View; to: View; t: number } | null = null;

function place(v: View) {
  camera.position.copy(v.pos);
  camera.fov = v.fov;
  camera.updateProjectionMatrix();
  controls.target.copy(v.target);
  limits(v);
  controls.update();
}

function go(zone: Zone | null) {
  if (zone === here && !glide) return;
  if (here?.id === "pantry" && zone !== here) setOpen("pantryDoor", false);
  here = zone;
  if (zone?.id === "pantry") setOpen("pantryDoor", true);
  troupe.clear(zone?.clears ?? []);
  $("nav").classList.toggle("in", !!zone);
  $("where").textContent = zone?.name ?? "Tap an area";
  const to = viewOf(zone);
  if (calm) return place(to);
  controls.enabled = false;
  glide = { from: { pos: camera.position.clone(), target: controls.target.clone(), fov: camera.fov, zone }, to, t: 0 };
}
const step = (n: number) => go(ZONES[(ZONES.indexOf(here!) + n + ZONES.length) % ZONES.length]);
$("prev").onclick = () => step(-1);
$("next").onclick = () => step(1);
$("out").onclick = () => go(null);
addEventListener("keydown", (e) => {
  if (e.key === "Escape") go(null);
  if (e.key === "ArrowRight") here ? step(1) : go(ZONES[0]);
  if (e.key === "ArrowLeft") here ? step(-1) : go(ZONES[ZONES.length - 1]);
});

function resize() {
  camera.aspect = innerWidth / innerHeight;
  renderer.setSize(innerWidth, innerHeight);
  glide = null;
  controls.enabled = true;
  place(viewOf(here));
}
addEventListener("resize", resize);
resize();

// ---------- talking ----------
let hush = 0;
function say(text: string) {
  $("say").textContent = text;
  $("say").classList.add("on");
  hush = 4.2;
}

// ---------- opening things ----------
function setOpen(id: string, open: boolean) {
  const o = opens.get(id)!;
  o.goal = open ? 1 : 0;
  if (calm) o.apply((o.t = o.goal));
}

// ---------- dumbwaiter ----------
const FLOORS = ["the kitchen", "upstairs", "the cellar"];
let load = 0;
let trip = -1;
function pull() {
  if (trip >= 0) return;
  trip = 0;
  say(`Rattle, rattle. Fetching from ${FLOORS[(load + 1) % 3]}.`);
}

// ---------- clue spots and the crumb hunt ----------
const slotPoints = new Map<Slot, THREE.Object3D>();
for (const slot of SLOTS) {
  const p = new THREE.Object3D();
  p.position.set(...slot.at);
  room.root.add(p);
  room.root.updateMatrixWorld(true);
  if (slot.rides?.startsWith("lift")) room.loads[+slot.rides[4]].attach(p);
  else if (slot.rides) opens.get(slot.rides)!.part.attach(p);
  slotPoints.set(slot, p);
}
const spotMat = new THREE.MeshStandardMaterial({ color: "#e2604a", emissive: "#e2604a", emissiveIntensity: 0.35 });
const spotGeo = new THREE.SphereGeometry(0.045, 14, 10);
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
const crumbGeo = new THREE.IcosahedronGeometry(0.05, 1);
const crumbs = new Set<THREE.Mesh>();
function hunt() {
  crumbs.forEach((c) => c.removeFromParent());
  crumbs.clear();
  const mixed = [...SLOTS].sort(() => Math.random() - 0.5);
  const picked: Slot[] = [];
  for (const slot of mixed) {
    if (picked.length === 5) break;
    if (picked.some((p) => p.zone === slot.zone)) continue;
    if (slot.opens && picked.filter((p) => p.opens).length >= 2) continue;
    picked.push(slot);
  }
  for (const slot of picked) {
    const m = new THREE.Mesh(crumbGeo, crumbMat);
    m.castShadow = true;
    slotPoints.get(slot)!.add(m);
    crumbs.add(m);
  }
  opens.forEach((_, id) => setOpen(id, false));
  say("Five crumbs are hidden. Two are inside something.");
  $("hunt").textContent = "0 of 5 found";
}
$("hunt").onclick = () => {
  go(null);
  hunt();
};

// ---------- tapping ----------
const ray = new THREE.Raycaster();
const shown = (o: THREE.Object3D | null): boolean => !o || (o.visible && shown(o.parent));
const spotSet = new Set<THREE.Object3D>(spots);

function hitAt(x: number, y: number) {
  ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera);
  for (const h of ray.intersectObjects([room.root, troupe.group], true)) {
    if (!shown(h.object) || spotSet.has(h.object)) continue;
    let animal = "", open = "", zone = "", lever = false;
    for (let o: THREE.Object3D | null = h.object; o; o = o.parent) {
      animal ||= o.userData.animal ?? "";
      open ||= o.userData.open ?? "";
      zone ||= o.userData.zone ?? "";
      lever ||= !!o.userData.lever;
    }
    if (animal && troupe.animals.find((a) => a.id === animal)!.fade < 0.6) continue;
    return { ...h, animal, open, zone, lever };
  }
  return null;
}

/** Crumbs are small, so accept a tap that lands close to one in plain sight. */
function crumbNear(x: number, y: number) {
  const p = new THREE.Vector3();
  for (const c of crumbs) {
    if (!shown(c)) continue;
    c.getWorldPosition(p).project(camera);
    const sx = ((p.x + 1) / 2) * innerWidth, sy = ((1 - p.y) / 2) * innerHeight;
    if (Math.hypot(sx - x, sy - y) < 24 && hitAt(sx, sy)?.object === c) return c;
  }
  return null;
}

function tap(x: number, y: number) {
  if (glide) return;
  const crumb = crumbNear(x, y);
  if (crumb) {
    crumb.removeFromParent();
    crumbs.delete(crumb);
    const found = 5 - crumbs.size;
    $("hunt").textContent = crumbs.size ? `${found} of 5 found` : "Hide 5 crumbs";
    return say(crumbs.size ? "Crumb found." : "All five found. Oh, crumbs.");
  }
  const hit = hitAt(x, y);
  if (!hit) return;
  if (hit.animal) {
    const a = troupe.animals.find((b) => b.id === hit.animal)!;
    a.held = 4;
    a.heading = Math.atan2(camera.position.x - a.root.position.x, camera.position.z - a.root.position.z);
    return say(`${a.name}: “${a.line}”`);
  }
  const zone = ZONES.find((z) => z.id === hit.zone) ?? null;
  if (zone && zone !== here) return go(zone);
  if (hit.lever) return pull();
  if (hit.open) {
    const o = opens.get(hit.open)!;
    const open = o.goal === 0;
    setOpen(hit.open, open);
    if (open) say(o.line);
  }
}
let down = { x: 0, y: 0 };
renderer.domElement.addEventListener("pointerdown", (e) => (down = { x: e.clientX, y: e.clientY }));
renderer.domElement.addEventListener("pointerup", (e) => {
  if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 8) tap(e.clientX, e.clientY);
});
renderer.domElement.addEventListener("pointermove", (e) => {
  if (e.buttons || e.pointerType === "touch") return;
  const h = hitAt(e.clientX, e.clientY);
  renderer.domElement.style.cursor = h && (h.animal || h.open || h.lever || (h.zone && h.zone !== here?.id)) ? "pointer" : "grab";
});

// ---------- every frame ----------
const ease = (t: number) => t * t * (3 - 2 * t);
function advance(dt: number, t: number) {
  for (const o of opens.values()) {
    // The pantry door stands ajar when someone is inside, so nobody just vanishes
    let goal = o.goal;
    if (o.id === "pantryDoor") {
      const near = troupe.animals.filter((a) => a.root.position.z < 1.15 && Math.abs(a.root.position.x - 4.8) < 0.95);
      const passing = near.some((a) => a.path.length && (a.stand === "pantryIn" || a.root.position.z < 0.6));
      const occupied = near.some((a) => a.root.position.z < 0);
      goal = Math.max(goal, passing ? 1 : occupied ? 0.3 : 0);
      room.bulb.intensity = goal > 0 ? 3 : 0;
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
    const away = Math.min(1, Math.sin(Math.min(trip, 1) * Math.PI) * 1.4);
    room.lift.position.y = 0.98 + (load === 1 ? 1 : -1) * away * 0.95;
    room.lever.rotation.x = Math.sin(Math.min(1, trip * 4) * Math.PI) * 0.8;
    if (trip >= 1) {
      trip = -1;
      room.lift.position.y = 0.98;
      say(`Ding. A load from ${FLOORS[load]}.`);
    }
  }
  troupe.update(dt, t);
  // Anyone standing between the camera and what is being looked at turns see-through
  for (const a of troupe.animals) {
    const p = a.root.position;
    const c = camera.position, q = controls.target;
    const between = !!here && !glide && a.held === 0 &&
      distToSegment([p.x, p.z], [c.x, c.z], [q.x, q.z]) < a.radius + 0.35 && Math.hypot(c.x - p.x, c.z - p.z) < Math.hypot(c.x - q.x, c.z - q.z);
    a.fade += ((between ? 0.16 : 1) - a.fade) * Math.min(1, dt * 8);
    a.mats.forEach((m) => {
      m.opacity = a.fade;
      m.depthWrite = a.fade > 0.6;
    });
  }
}

const POSE = 1 / 12;
let last = performance.now(), owed = 0, time = 0;
function frame(dt: number) {
  owed += dt;
  time += dt;
  if (owed >= POSE) {
    advance(owed, time);
    owed = 0;
    renderer.shadowMap.needsUpdate = true;
  }
  if ((hush -= dt) < 0) $("say").classList.remove("on");
  if (glide) {
    glide.t = Math.min(1, glide.t + dt / 0.85);
    const k = ease(glide.t);
    camera.position.lerpVectors(glide.from.pos, glide.to.pos, k);
    camera.fov = THREE.MathUtils.lerp(glide.from.fov, glide.to.fov, k);
    camera.updateProjectionMatrix();
    camera.lookAt(new THREE.Vector3().lerpVectors(glide.from.target, glide.to.target, k));
    if (glide.t === 1) {
      const to = glide.to;
      glide = null;
      controls.enabled = true;
      place(to);
    }
  } else controls.update();
  room.trim(camera.position);
  renderer.render(scene, camera);
}
renderer.setAnimationLoop((now) => {
  frame(Math.min(0.1, (now - last) / 1000));
  last = now;
});

if (import.meta.env.DEV)
  installChecks({ room, camera, renderer, troupe, slotPoints, viewOf, advance, hitAt, ignore: spotSet, go, tap, frame });
