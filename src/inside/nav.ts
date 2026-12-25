import { SIZE, SOLIDS } from "./plan";

export type P = [number, number];
const BODY = 0.19;
const CELL = 0.1;
const Z0 = -1.6;
const NX = Math.round(SIZE.w / CELL), NZ = Math.round((SIZE.d - Z0) / CELL);

export function free(x: number, z: number, others: { at: P; r: number }[] = []) {
  if (others.some((o) => Math.hypot(o.at[0] - x, o.at[1] - z) < o.r + BODY)) return false;
  // The pantry, through its doorway
  if (z < 0.2) return z > -0.98 && x > (z < -0.7 ? 4.45 : 4.52) && x < 5.08;
  if (x < BODY || x > SIZE.w - BODY || z > SIZE.d - BODY) return false;
  return !SOLIDS.some(([x0, z0, x1, z1]) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)) < BODY);
}

const clearLine = (a: P, b: P, others: { at: P; r: number }[]) => {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.05);
  for (let i = 1; i <= n; i++) if (!free(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, others)) return false;
  return true;
};

/** The free spot nearest to a point, optionally preferring one side of it. */
export function nearestFree(x: number, z: number, others: { at: P; r: number }[] = [], keep: (p: P) => boolean = () => true): P | null {
  let best: P | null = null, score = Infinity;
  for (let i = 0; i < NX; i++)
    for (let j = 0; j < NZ; j++) {
      const p: P = [(i + 0.5) * CELL, Z0 + (j + 0.5) * CELL];
      const d = Math.hypot(p[0] - x, p[1] - z);
      if (d < score && keep(p) && free(p[0], p[1], others)) [best, score] = [p, d];
    }
  return best;
}

/** Shortest walk across the floor. */
export function findPath(from: P, to: P, others: { at: P; r: number }[] = []): P[] | null {
  const key = (p: P) => Math.floor(p[0] / CELL) + NX * Math.floor((p[1] - Z0) / CELL);
  const centre = (k: number): P => [((k % NX) + 0.5) * CELL, Z0 + (Math.floor(k / NX) + 0.5) * CELL];
  const start = key(from), goal = key(to);
  const cost = new Map([[start, 0]]);
  const prev = new Map<number, number>();
  const heap: [number, number][] = [[0, start]];
  const done = new Set<number>();
  while (heap.length) {
    let m = 0;
    for (let i = 1; i < heap.length; i++) if (heap[i][0] < heap[m][0]) m = i;
    const [, k] = heap.splice(m, 1)[0];
    if (done.has(k)) continue;
    done.add(k);
    if (k === goal) {
      const path: P[] = [to];
      for (let n = prev.get(k); n !== undefined && n !== start; n = prev.get(n)) path.unshift(centre(n));
      // Straighten it out
      const out: P[] = [];
      let here = from;
      for (let i = 0; i < path.length; ) {
        let j = path.length - 1;
        while (j > i && !clearLine(here, path[j], others)) j--;
        out.push((here = path[j]));
        i = j + 1;
      }
      return out;
    }
    const [x, z] = centre(k);
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++) {
        if (!dx && !dz) continue;
        const p: P = [x + dx * CELL, z + dz * CELL];
        const n = key(p);
        if (done.has(n) || (n !== goal && !free(p[0], p[1], others))) continue;
        const c = cost.get(k)! + Math.hypot(dx, dz) * CELL;
        if (c < (cost.get(n) ?? Infinity)) {
          cost.set(n, c);
          prev.set(n, k);
          heap.push([c + Math.hypot(p[0] - to[0], p[1] - to[1]), n]);
        }
      }
  }
  return null;
}
