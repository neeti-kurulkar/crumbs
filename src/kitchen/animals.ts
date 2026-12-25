import * as THREE from "three";
import { JUNCTIONS, PATHS, STANDS } from "./layout";

type P = [number, number];
export interface Animal {
  id: string;
  name: string;
  root: THREE.Group;
  body: THREE.Group;
  mats: THREE.MeshStandardMaterial[];
  radius: number;
  tall: boolean;
  line: string;
  likes: string[];
  stand: string;
  path: P[];
  heading: number;
  wait: number;
  /** Seconds left standing still for the player. */
  held: number;
  fade: number;
}

const CAST = [
  { id: "gerald", name: "Gerald", color: "#8cc26b", tall: false, r: 0.25, stand: "sink", likes: ["sink", "backdoor"], line: "I'm not sweating. I'm a frog." },
  { id: "margot", name: "Margot", color: "#ffffff", tall: false, r: 0.27, stand: "bench", likes: ["bench", "feature"], line: "I refuse to discuss this with someone holding a notebook." },
  { id: "odette", name: "Odette", color: "#f59ab0", tall: true, r: 0.22, stand: "diningF", likes: ["diningF", "islandF", "bench"], line: "Finally. An audience." },
  { id: "bruno", name: "Bruno", color: "#a9744f", tall: true, r: 0.33, stand: "fridge", likes: ["fridge", "stove"], line: "Have you eaten? You look like you haven't eaten." },
  { id: "pip", name: "Pip", color: "#b9b4c4", tall: false, r: 0.2, stand: "pantryIn", likes: ["pantryIn", "dumbwaiter"], line: "I saw nothing. I can describe the nothing in detail." },
  { id: "colin", name: "Colin", color: "#e6d3a8", tall: true, r: 0.27, stand: "islandF", likes: ["sink", "counter", "islandF"], line: "I ate a napkin. That is a separate matter." },
];

function build(c: (typeof CAST)[number]) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const mats: THREE.MeshStandardMaterial[] = [];
  const m = (color: string) => {
    const x = new THREE.MeshStandardMaterial({ color, roughness: 0.85, transparent: true });
    mats.push(x);
    return x;
  };
  const skin = m(c.color), dark = m("#2b211d"), accent = m("#ef9a45");
  const ball = (mat: THREE.Material, x: number, y: number, z: number, sx: number, sy = sx, sz = sx) => {
    const o = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20).scale(sx, sy, sz), mat);
    o.position.set(x, y, z);
    o.castShadow = true;
    body.add(o);
    return o;
  };
  const h = c.tall ? 1.5 : 1;
  const headR = c.id === "odette" ? 0.2 : c.tall ? 0.29 : 0.24;
  const headY = h - headR;
  const bodyH = c.id === "odette" ? 0.24 : (headY - headR * 0.6) / 2;
  const bodyY = c.id === "odette" ? 0.62 : bodyH + 0.04;
  ball(skin, 0, bodyY, 0, c.r, bodyH, c.r);
  ball(skin, 0, headY, 0, headR);
  for (const s of [-1, 1]) {
    ball(dark, s * headR * 0.45, headY + headR * 0.1, headR * 0.88, 0.032, 0.04, 0.02);
    if (c.id === "gerald") ball(skin, s * 0.12, headY + 0.2, 0.05, 0.085);
    if (c.id === "bruno") ball(skin, s * 0.21, headY + 0.22, 0, 0.09);
    if (c.id === "pip") ball(skin, s * 0.2, headY + 0.17, 0, 0.14, 0.14, 0.04);
    if (c.id === "colin") ball(accent, s * 0.12, headY + 0.29, -0.04, 0.035, 0.1, 0.035);
    if (c.id === "odette") ball(accent, s * 0.07, 0.2, 0, 0.025, 0.2, 0.025);
  }
  if (c.id === "odette") ball(skin, 0, 0.98, 0, 0.06, 0.3, 0.06);
  if (c.id === "margot" || c.id === "odette") ball(accent, 0, headY - 0.04, headR + 0.03, 0.08, 0.035, 0.09);
  return { root, body, mats };
}

const NODES: Record<string, P> = { ...JUNCTIONS };
for (const [k, v] of Object.entries(STANDS)) NODES[k] = v.at;
const LINKS: Record<string, string[]> = {};
for (const [a, b] of PATHS) {
  (LINKS[a] ??= []).push(b);
  (LINKS[b] ??= []).push(a);
}
const gap = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function distToSegment(p: P, a: P, b: P) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = THREE.MathUtils.clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t);
}

/** Shortest walk between two spots that keeps clear of the given circles. */
export function route(from: string, to: string, avoid: { at: P; r: number }[]): string[] | null {
  const best: Record<string, number> = { [from]: 0 };
  const prev: Record<string, string> = {};
  const open = new Set([from]);
  while (open.size) {
    const n = [...open].reduce((a, b) => (best[a] <= best[b] ? a : b));
    open.delete(n);
    if (n === to) {
      const out = [to];
      while (out[0] !== from) out.unshift(prev[out[0]]);
      return out;
    }
    for (const k of LINKS[n] ?? []) {
      if (STANDS[k] && k !== to && k !== "pantryDoor") continue;
      // Someone already beside our starting point must not trap us there
      if (avoid.some((o) => distToSegment(o.at, NODES[n], NODES[k]) < o.r && !(n === from && gap(o.at, NODES[k]) >= gap(o.at, NODES[n])))) continue;
      const d = best[n] + gap(NODES[n], NODES[k]);
      if (d < (best[k] ?? Infinity)) {
        best[k] = d;
        prev[k] = n;
        open.add(k);
      }
    }
  }
  return null;
}

export class Troupe {
  readonly group = new THREE.Group();
  readonly animals: Animal[];
  /** Spots the player is looking at, which animals should leave alone. */
  blocked = new Set<string>();
  /** The player, when they are in the room too. */
  guest: { at: P; r: number } | null = null;
  constructor(readonly still: boolean) {
    this.animals = CAST.map((c, i) => {
      const parts = build(c);
      const face = THREE.MathUtils.degToRad(STANDS[c.stand].face);
      const [x, z] = STANDS[c.stand].at;
      parts.root.position.set(x, 0, z);
      parts.root.rotation.y = face;
      parts.root.userData.animal = c.id;
      this.group.add(parts.root);
      return { ...c, ...parts, radius: c.r, path: [], heading: face, wait: 3 + i * 2.5, held: 0, fade: 1 };
    });
  }

  private at(a: Animal): P {
    return [a.root.position.x, a.root.position.z];
  }

  send(a: Animal, options: string[]) {
    const others = this.animals.filter((b) => b !== a);
    const taken = new Set(others.map((b) => b.stand));
    const avoid = others.flatMap((b) => [this.at(b), ...b.path].map((at) => ({ at, r: a.radius + b.radius + 0.04 })));
    if (this.guest) avoid.push({ at: this.guest.at, r: this.guest.r + a.radius });
    for (const to of options) {
      if (to === a.stand || taken.has(to) || this.blocked.has(to)) continue;
      const names = route(a.stand, to, avoid);
      if (!names) continue;
      // Two walkers may only move at once if their whole routes stay apart
      const mine = names.map((n) => NODES[n]);
      const clash = others.some((b) => b.path.length && b.path.some((p, i) => {
        const q = i ? b.path[i - 1] : this.at(b);
        return mine.some((m, j) => j > 0 && [0, 0.25, 0.5, 0.75, 1].some((t) =>
          distToSegment([q[0] + (p[0] - q[0]) * t, q[1] + (p[1] - q[1]) * t], mine[j - 1], m) < a.radius + b.radius + 0.05));
      }));
      if (clash) continue;
      a.stand = to;
      a.path = mine.slice(1);
      return true;
    }
    return false;
  }

  /** Ask everyone standing in these spots to step aside. */
  clear(stands: string[]) {
    this.blocked = new Set(stands);
  }

  update(dt: number, t: number) {
    const shuffled = Object.keys(STANDS).sort(() => Math.random() - 0.5);
    for (const a of this.animals) {
      a.held = Math.max(0, a.held - dt);
      if (a.held > 0) continue;
      if (a.path.length) {
        const [x, z] = this.at(a), next = a.path[0];
        const d = gap([x, z], next), step = dt * (a.tall ? 0.95 : 0.8);
        if (d <= step) {
          a.root.position.set(next[0], 0, next[1]);
          a.path.shift();
          if (!a.path.length) {
            a.wait = 8 + Math.random() * 12;
            a.heading = THREE.MathUtils.degToRad(STANDS[a.stand].face);
          }
        } else {
          a.root.position.x += ((next[0] - x) / d) * step;
          a.root.position.z += ((next[1] - z) / d) * step;
          a.heading = Math.atan2(next[0] - x, next[1] - z);
        }
        continue;
      }
      a.wait -= dt;
      const inTheWay = this.blocked.has(a.stand);
      const walking = this.animals.filter((b) => b.path.length).length;
      if (inTheWay && walking < 3) {
        this.send(a, shuffled);
      } else if (!this.still && a.wait <= 0) {
        if (walking >= 2 || !this.send(a, Math.random() < 0.5 ? [...a.likes, ...shuffled] : shuffled)) a.wait = 2;
      }
    }
    for (const a of this.animals) {
      let turn = a.heading - a.root.rotation.y;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      a.root.rotation.y += turn * Math.min(1, dt * 7);
      const going = a.path.length > 0 && a.held === 0;
      const bob = going ? Math.abs(Math.sin(t * 9)) * 0.07 : 0;
      a.body.position.y = bob;
      a.body.rotation.z = going ? Math.sin(t * 9) * 0.09 : 0;
      a.body.scale.y = 1 + (this.still ? 0 : Math.sin(t * 2.2 + a.radius * 40) * 0.012);
    }
  }
}
