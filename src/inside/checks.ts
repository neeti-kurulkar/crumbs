import * as THREE from "three";
import type { Slot } from "../kitchen/layout";
import { PATHS, JUNCTIONS, STANDS } from "../kitchen/layout";
import type { buildRoom } from "../kitchen/room";
import type { Book } from "../game/book";
import type { CaseFile } from "../game/state";
import type { Troupe } from "../kitchen/animals";
import { AREAS, SLOTS, SOLIDS, type Area } from "./plan";
import { findPath, free, nearestFree } from "./nav";
import { EYE, eyeFor, type Visitor } from "./visitor";

interface Kit {
  save(): Promise<string>;
  room: ReturnType<typeof buildRoom>;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  troupe: Troupe;
  you: Visitor;
  slotPoints: Map<Slot, THREE.Object3D>;
  ignore: Set<THREE.Object3D>;
  hitAt(x: number, y: number): { animal: string; open: string; evidence: string } | null;
  frame(dt: number): void;
  step(dt: number): void;
  use(id: string): void;
  talkTo(who: string): void;
  visit(a: Area): void;
  inspect(id: string): void;
  file: CaseFile;
  book: Book;
  clues: Map<string, THREE.Object3D>;
  resize(ratio: number): void;
  tap(x: number, y: number): void;
}

/** Run from the browser console: crumbs.slots(), crumbs.access(), crumbs.bench(). */
export function installChecks(k: Kit) {
  const ray = new THREE.Raycaster();
  const shown = (o: THREE.Object3D | null): boolean => !o || (o.visible && shown(o.parent));
  const clear = (eye: THREE.Vector3, p: THREE.Vector3) => {
    const d = eye.distanceTo(p);
    ray.set(eye, p.clone().sub(eye).normalize());
    ray.far = d - 0.04;
    return !ray.intersectObject(k.room.root, true).some((h) => !k.ignore.has(h.object) && shown(h.object));
  };

  /** A glimpse through a crack does not count: most of a crumb-sized thing has to show. */
  const sees = (eye: THREE.Vector3, p: THREE.Vector3) => {
    if (!clear(eye, p)) return false;
    const side = p.clone().sub(eye).cross(new THREE.Vector3(0, 1, 0)).normalize().multiplyScalar(0.028);
    const up = new THREE.Vector3(0, 0.028, 0);
    return [side, side.clone().negate(), up, up.clone().negate()].filter((o) => clear(eye, p.clone().add(o))).length >= 3;
  };

  /** Can each clue spot be seen standing up, or only with a closer look? */
  const slots = (from = 0, to = SLOTS.length) => {
    const lying = [...k.clues.values()].filter((o) => o.visible);
    lying.forEach((o) => (o.visible = false));
    const how: Record<string, string[]> = { standing: [], "close look": [] };
    const bad: string[] = [];
    const loads = k.room.loads.map((l) => l.visible);
    for (const slot of SLOTS.slice(from, to)) {
      if (slot.rides?.startsWith("lift")) k.room.loads.forEach((l, i) => (l.visible = i === +slot.rides![4]));
      const usual = slot.replaces ? k.room.root.getObjectByName(`everyday:${slot.replaces}`) : undefined;
      const usually = usual?.visible;
      if (usual) usual.visible = false;
      const pose = (open: boolean) => {
        k.room.opens.forEach((o) => o.apply((open && o.id === slot.opens) || o.id === "pantryDoor" ? 1 : 0));
        k.room.root.updateMatrixWorld(true);
        return k.slotPoints.get(slot)!.getWorldPosition(new THREE.Vector3());
      };
      const p = pose(true);
      const floor: [number, number][] = [];
      for (let a = 0; a < 16; a++) for (const r of [0.75, 1.15, 1.6]) {
        const x = p.x + Math.cos((a / 16) * Math.PI * 2) * r, z = p.z + Math.sin((a / 16) * Math.PI * 2) * r;
        if (free(x, z)) floor.push([x, z]);
      }
      const ways: [string, THREE.Vector3[]][] = [
        ["standing", floor.map(([x, z]) => new THREE.Vector3(x, EYE, z))],
        ["close look", floor.map(([x, z]) => new THREE.Vector3(x, eyeFor(p.y), z))],
      ];
      const way = ways.find(([, eyes]) => eyes.some((e) => sees(e, p)))?.[0];
      if (way) how[way].push(slot.id);
      else bad.push(`${slot.id}: cannot be seen`);
      if (slot.opens) {
        const q = pose(false);
        const peek = ways.flatMap(([, eyes]) => eyes).find((e) => sees(e, q));
        if (peek) bad.push(`${slot.id}: visible without opening ${slot.opens}, from ${peek.toArray().map((v) => v.toFixed(2))}`);
      }
      if (usual) usual.visible = usually!;
    }
    k.room.opens.forEach((o) => o.apply(o.t));
    k.room.loads.forEach((l, i) => (l.visible = loads[i]));
    lying.forEach((o) => (o.visible = true));
    return { counts: Object.fromEntries(Object.entries(how).map(([w, s]) => [w, s.length])), closeLook: how["close look"], bad };
  };

  /** Can every area be walked to, and do animals miss the furniture? */
  const access = () => {
    const bad: string[] = [];
    for (const a of AREAS) {
      const to = nearestFree(a.at[0], a.at[1])!;
      if (!findPath([4.25, 4.75], to)) bad.push(`cannot walk to ${a.id}`);
      if (Math.hypot(to[0] - a.at[0], to[1] - a.at[1]) > 0.15) bad.push(`${a.id} stands inside furniture`);
    }
    const at = (n: string) => STANDS[n]?.at ?? JUNCTIONS[n];
    for (const [a, b] of PATHS) for (const [x0, z0, x1, z1] of SOLIDS) for (let t = 0; t <= 1; t += 0.05) {
      const x = at(a)[0] + (at(b)[0] - at(a)[0]) * t, z = at(a)[1] + (at(b)[1] - at(a)[1]) * t;
      const d = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
      if (d < 0.24) {
        bad.push(`animal route ${a}-${b} is ${d.toFixed(2)} m from furniture at ${x0}, ${z0}`);
        break;
      }
    }
    return { areas: AREAS.length, opens: k.room.opens.size, spots: SLOTS.length, bad };
  };

  const run = (seconds: number) => {
    for (let t = 0; t < seconds; t += 1 / 30) k.step(1 / 30);
    k.frame(1 / 60);
  };
  /** Open everything by playing, and check that what is inside ends up in front of your eyes. */
  const playthrough = () => {
    const bad: string[] = [];
    const lying = [...k.clues.values()].filter((o) => o.visible);
    lying.forEach((o) => (o.visible = false));
    const go = (s: number) => {
      for (let t = 0; t < s; t += 1 / 30) k.step(1 / 30);
    };
    k.room.opens.forEach((o) => (o.goal = 0));
    go(1);
    for (const o of k.room.opens.values()) {
      k.use(o.id);
      for (let i = 0; i < 200 && k.you.busy; i++) k.step(1 / 30);
      go(0.8);
      if (!o.goal) bad.push(`${o.id} did not open`);
      k.frame(0.001);
      k.camera.updateMatrixWorld();
      k.room.root.updateMatrixWorld(true);
      for (const slot of SLOTS.filter((s) => s.opens === o.id && !/lift[12]/.test(s.rides ?? ""))) {
        const p = k.slotPoints.get(slot)!.getWorldPosition(new THREE.Vector3());
        const s = p.clone().project(k.camera);
        if (Math.abs(s.x) > 0.95 || Math.abs(s.y) > 0.9) bad.push(`${slot.id} is off screen (${s.x.toFixed(2)}, ${s.y.toFixed(2)})`);
        else if (!sees(k.camera.position, p)) bad.push(`${slot.id} is hidden from where you stand`);
      }
      o.goal = 0;
      go(0.6);
    }
    lying.forEach((o) => (o.visible = true));
    return { opens: k.room.opens.size, bad };
  };
  const tappable = (o: THREE.Object3D, id: string) => {
    const b = new THREE.Box3().setFromObject(o), p = new THREE.Vector3();
    return [0.05, 0.5, 0.92].some((y) => [0.3, 0.5, 0.7].some((x) => {
      p.set(b.min.x + (b.max.x - b.min.x) * x, b.min.y + (b.max.y - b.min.y) * y, (b.min.z + b.max.z) / 2).project(k.camera);
      return k.hitAt(((p.x + 1) / 2) * innerWidth, ((1 - p.y) / 2) * innerHeight)?.evidence === id;
    }));
  };
  /** Can every clue be walked up to, seen clearly and tapped? Opens what needs opening. */
  const clueWalk = () => {
    const bad: string[] = [], seen: string[] = [];
    const go = (s: number) => {
      for (let t = 0; t < s; t += 1 / 30) k.step(1 / 30);
    };
    for (const [id, o] of k.clues) {
      const find = k.file.clue(id), slot = SLOTS.find((s) => s.id === find.slot);
      k.room.opens.forEach((x) => (x.goal = 0));
      go(0.6);
      if (slot?.opens) {
        k.use(slot.opens);
        go(4);
      }
      k.inspect(id);
      for (let i = 0; i < 200 && k.you.busy; i++) k.step(1 / 30);
      go(0.5);
      k.frame(0.001);
      k.camera.updateMatrixWorld();
      const p = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
      const s = p.clone().project(k.camera);
      const at = [((s.x + 1) / 2) * innerWidth, ((1 - s.y) / 2) * innerHeight] as const;
      const got = k.hitAt(...at);
      if (Math.abs(s.x) > 0.9 || Math.abs(s.y) > 0.85) bad.push(`${id} is off screen`);
      else if (got?.evidence !== id && !tappable(o, id)) bad.push(`${id} is behind ${got?.animal || got?.open || "something"}`);
      else seen.push(id);
    }
    return { seen: seen.length, of: k.clues.size, bad };
  };
  /** Start the case as a player does, and check the scene of the crime ends up in front of you. */
  const opening = (clue: string) => {
    document.querySelector<HTMLButtonElement>("#scene .main")!.click();
    document.querySelector<HTMLButtonElement>("#scene .main")!.click();
    run(6);
    k.camera.updateMatrixWorld();
    const p = new THREE.Box3().setFromObject(k.clues.get(clue)!).getCenter(new THREE.Vector3()).project(k.camera);
    const got = k.hitAt(((p.x + 1) / 2) * innerWidth, ((1 - p.y) / 2) * innerHeight);
    return { inView: Math.abs(p.x) < 0.8 && Math.abs(p.y) < 0.8, clear: got?.evidence === clue, blockedBy: got?.animal ?? "", at: [+p.x.toFixed(2), +p.y.toFixed(2)] };
  };
  /** Walk over to every animal, wherever it happens to be, and check it is there and it answers. */
  const questionAll = () => {
    const bad: string[] = [];
    for (const a of k.troupe.animals) {
      k.talkTo(a.id);
      for (let i = 0; i < 200 && k.you.busy; i++) k.step(1 / 30);
      run(0.6);
      if (!k.book.asking) bad.push(`${a.id} could not be reached`);
      const p = a.root.position, y = a.tall ? 1.15 : 0.7;
      k.camera.updateMatrixWorld();
      const s = new THREE.Vector3(p.x, y, p.z).project(k.camera);
      const seen = k.hitAt(((s.x + 1) / 2) * innerWidth, ((1 - s.y) / 2) * innerHeight)?.animal;
      if (seen !== a.id) bad.push(`${a.id} is hidden by ${seen || "something"} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
      document.querySelectorAll<HTMLButtonElement>("#talk button:not(.main):not(.jot)").forEach((b) => b.click());
      k.book.hush();
      if (!Object.keys(k.file.data.topics).every((t) => k.file.asked(a.id, t))) bad.push(`${a.id} did not answer`);
    }
    return { asked: k.troupe.animals.length, bad };
  };
  const bench = (frames = 40) => {
    const gl = k.renderer.getContext(), px = new Uint8Array(4);
    const wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    k.frame(1 / 60);
    wait();
    const t0 = performance.now();
    for (let i = 0; i < frames; i++) {
      k.frame(1 / 60);
      wait();
    }
    const ms = (performance.now() - t0) / frames;
    return { ms: +ms.toFixed(1), possibleFps: Math.round(1000 / ms), calls: k.renderer.info.render.calls, triangles: k.renderer.info.render.triangles, size: [gl.drawingBufferWidth, gl.drawingBufferHeight] };
  };
  const visit = (id: string) => {
    k.visit(AREAS.find((b) => b.id === id)!);
    run(5);
  };
  /** Photograph areas or opened things for looking over the modelling. Saved in .sheets by the dev server. */
  const sheet = async (name: string, ids: string[], cols = 3, w = 330, h = 240) => {
    const c = Object.assign(document.createElement("canvas"), { width: w * cols * 2, height: h * Math.ceil(ids.length / cols) * 2 });
    const g = c.getContext("2d")!;
    k.troupe.group.visible = false;
    ids.forEach((id, i) => {
      const o = k.room.opens.get(id.replace("open:", ""));
      k.room.opens.forEach((x) => (x.goal = 0));
      if (id.startsWith("open:")) k.use(o!.id);
      else k.visit(AREAS.find((a) => a.id === id)!);
      for (let t = 0; t < 5; t += 1 / 30) k.step(1 / 30);
      k.frame(0.001);
      const src = k.renderer.domElement, scale = Math.max((w * 2) / src.width, (h * 2) / src.height);
      const [sw, sh] = [(w * 2) / scale, (h * 2) / scale];
      const [x, y] = [(i % cols) * w * 2, Math.floor(i / cols) * h * 2];
      g.drawImage(src, (src.width - sw) / 2, (src.height - sh) / 2, sw, sh, x, y, w * 2 - 4, h * 2 - 4);
      g.fillStyle = "#000";
      g.font = "26px sans-serif";
      g.fillText(id, x + 10, y + 30);
    });
    k.troupe.group.visible = true;
    const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), "image/jpeg", 0.85));
    return (await fetch(`/__sheet/${name}`, { method: "POST", body: blob })).text();
  };
  const open = (...ids: string[]) => k.room.opens.forEach((o) => (o.goal = ids.includes(o.id) ? 1 : 0));
  Object.assign(window, { crumbs: { slots, access, playthrough, opening, clueWalk, questionAll, inspect: k.inspect, talkTo: k.talkTo, file: k.file, book: k.book, run, resize: k.resize, use: k.use, bench, open, visit, save: k.save, sheet, tap: k.tap, you: k.you } });
}
