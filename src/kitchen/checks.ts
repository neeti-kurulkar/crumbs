import * as THREE from "three";
import { PATHS, JUNCTIONS, STANDS, SOLID, ZONES, SLOTS, type Slot, type Zone } from "./layout";
import type { buildRoom } from "./room";
import type { Troupe } from "./animals";

interface Kit {
  room: ReturnType<typeof buildRoom>;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  troupe: Troupe;
  slotPoints: Map<Slot, THREE.Object3D>;
  viewOf(z: Zone | null): { pos: THREE.Vector3; target: THREE.Vector3; fov: number };
  advance(dt: number, t: number): void;
  hitAt: unknown;
  ignore: Set<THREE.Object3D>;
  go: unknown;
  tap(x: number, y: number): void;
  frame(dt: number): void;
}

/** Layout tests, run from the browser console as crumbs.slots(), crumbs.routes() and crumbs.crowd(). */
export function installChecks(k: Kit) {
  /** Can each clue spot be seen from its area's camera? Hidden ones must need opening. */
  const slots = (aspect = k.camera.aspect, height = innerHeight) => {
    const cam = k.camera.clone();
    const keep = k.camera.aspect;
    k.camera.aspect = cam.aspect = aspect;
    const ray = new THREE.Raycaster();
    const bad: string[] = [];
    let smallest = Infinity;
    const wasShown = k.room.loads.map((l) => l.visible);
    const was = [...k.room.opens.values()].map((o) => o.t);
    const pose = (id: string | undefined, t: number) => {
      k.room.opens.forEach((o) => o.apply(o.id === id || o.id === "pantryDoor" ? t : 0));
      k.room.root.updateMatrixWorld(true);
    };
    const sees = (zone: Zone, p: THREE.Vector3) => {
      const v = k.viewOf(zone);
      const offsets = zone.inside ? [0] : [0, -24, 24];
      return offsets.some((deg) => {
        const o = v.pos.clone().sub(v.target).applyAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(deg)).add(v.target);
        const d = o.distanceTo(p);
        ray.set(o, p.clone().sub(o).normalize());
        const h = ray.intersectObject(k.room.root, true).find((x) => {
          if (k.ignore.has(x.object)) return false;
          for (let n: THREE.Object3D | null = x.object; n; n = n.parent) if (!n.visible) return false;
          return true;
        });
        if (h && h.distance < d - 0.05) return false;
        cam.position.copy(o);
        cam.fov = v.fov;
        cam.lookAt(v.target);
        cam.updateProjectionMatrix();
        cam.updateMatrixWorld();
        const s = p.clone().project(cam);
        if (!zone.inside && (Math.abs(s.x) > 0.96 || Math.abs(s.y) > 0.92)) return false;
        smallest = Math.min(smallest, ((0.1 / d) * height) / (2 * Math.tan(THREE.MathUtils.degToRad(v.fov / 2))));
        return true;
      });
    };
    for (const slot of SLOTS) {
      const zone = ZONES.find((z) => z.id === slot.zone)!;
      if (slot.rides?.startsWith("lift")) k.room.loads.forEach((l, i) => (l.visible = i === +slot.rides![4]));
      pose(slot.opens, 1);
      const p = k.slotPoints.get(slot)!.getWorldPosition(new THREE.Vector3());
      if (!sees(zone, p)) bad.push(`${slot.id}: cannot be seen`);
      if (slot.opens) {
        k.room.opens.forEach((o) => o.apply(o.id === "pantryDoor" ? 1 : 0));
        k.room.root.updateMatrixWorld(true);
        const q = k.slotPoints.get(slot)!.getWorldPosition(new THREE.Vector3());
        if (sees(zone, q)) bad.push(`${slot.id}: visible without opening ${slot.opens}`);
      }
    }
    [...k.room.opens.values()].forEach((o, i) => o.apply(was[i]));
    k.room.loads.forEach((l, i) => (l.visible = wasShown[i]));
    k.camera.aspect = keep;
    return { spots: SLOTS.length, smallestCrumbPx: Math.round(smallest), bad };
  };

  /** Do any walking routes cut through furniture? */
  const routes = () => {
    const at = (n: string) => STANDS[n]?.at ?? JUNCTIONS[n];
    const bad: string[] = [];
    for (const [a, b] of PATHS)
      for (const [name, [x0, z0, x1, z1]] of Object.entries(SOLID)) {
        let near = Infinity;
        for (let t = 0; t <= 1; t += 0.02) {
          const x = at(a)[0] + (at(b)[0] - at(a)[0]) * t, z = at(a)[1] + (at(b)[1] - at(a)[1]) * t;
          near = Math.min(near, Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)));
        }
        if (near < 0.25) bad.push(`${a}-${b} is ${near.toFixed(2)} m from ${name}`);
      }
    return { paths: PATHS.length, bad };
  };

  /** Fast-forward the animals and watch for collisions and anyone getting stuck. */
  const crowd = (minutes = 10) => {
    const visits: Record<string, Set<string>> = {};
    let overlaps = 0, worst = Infinity, steps = 0;
    const dt = 1 / 12;
    for (let t = 0; t < minutes * 60; t += dt, steps++) {
      k.troupe.update(dt, t);
      k.troupe.animals.forEach((a, i) => {
        (visits[a.id] ??= new Set()).add(a.stand);
        for (const b of k.troupe.animals.slice(i + 1)) {
          const d = Math.hypot(a.root.position.x - b.root.position.x, a.root.position.z - b.root.position.z) - a.radius - b.radius;
          worst = Math.min(worst, d);
          if (d < -0.02) overlaps++;
        }
      });
    }
    return { minutes, overlapFrames: overlaps, closest: +worst.toFixed(2), spotsVisited: Object.fromEntries(Object.entries(visits).map(([a, s]) => [a, s.size])) };
  };

  /** Run the game forward by this many seconds straight away, even in a hidden tab. */
  const run = (seconds: number) => {
    for (let t = 0; t < seconds; t += 1 / 30) k.frame(1 / 30);
  };

  /** True cost of a frame, waiting for the graphics chip, whatever the tab is doing. */
  const bench = (frames = 60) => {
    const gl = k.renderer.getContext();
    const px = new Uint8Array(4);
    k.frame(1 / 60);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const t0 = performance.now();
    for (let i = 0; i < frames; i++) {
      k.frame(1 / 60);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    }
    const ms = (performance.now() - t0) / frames;
    return { ms: +ms.toFixed(1), possibleFps: Math.round(1000 / ms), size: [gl.drawingBufferWidth, gl.drawingBufferHeight] };
  };

  const stats = () => ({ calls: k.renderer.info.render.calls, triangles: k.renderer.info.render.triangles, opens: k.room.opens.size });
  Object.assign(window, { crumbs: { slots, routes, crowd, stats, run, bench, tap: k.tap, go: (id?: string) => (k.go as (z: Zone | null) => void)(ZONES.find((z) => z.id === id) ?? null) } });
}
