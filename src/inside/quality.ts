import * as THREE from "three";
import { makeClay } from "../clay";

/** 2: everything. 1: simpler light. 0: also no moulded surface or live shadows, for computers without a graphics card. */
export type Level = 0 | 1 | 2;

/** What there is to draw with, asked before the real drawing surface is made. */
export function probe(): { works: boolean; level: Level } {
  const gl = document.createElement("canvas").getContext("webgl2");
  if (!gl) return { works: false, level: 0 };
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  const asked = new URLSearchParams(location.search).get("quality");
  if (asked && /^[012]$/.test(asked)) return { works: true, level: +asked as Level };
  if (/swiftshader|llvmpipe|softpipe|basic render|software/i.test(name)) return { works: true, level: 0 };
  return { works: true, level: matchMedia("(pointer: coarse)").matches ? 1 : 2 };
}

/** Keeps shine where it matters: eyes, pearls and puddles. */
const SHINY = ["eye", "pearl", "glint", "water"];
const swapped = new Map<THREE.Material, THREE.Material>();
let level: Level = 2;

function simpler(m: THREE.Material) {
  if (!(m instanceof THREE.MeshStandardMaterial) || (level === 1 && SHINY.includes(m.name))) return null;
  let l = swapped.get(m);
  if (!l) {
    const { color, map, vertexColors, transparent, opacity, depthWrite, side, emissive, emissiveIntensity, name, visible, alphaTest, flatShading } = m;
    l = new THREE.MeshLambertMaterial({ color, map, vertexColors, transparent, opacity, depthWrite, side, emissive, emissiveIntensity, name, visible, alphaTest, flatShading });
    l.userData = m.userData;
    if (level === 1 && m.userData.clay) makeClay(l, m.userData.clay);
    swapped.set(m, l);
  } else if (level === 0) plain(l);
  return l;
}
const plain = (m: THREE.Material) => {
  if (!m.userData.clay) return;
  m.onBeforeCompile = () => {};
  m.customProgramCacheKey = () => "plain";
  m.needsUpdate = true;
};
/** The replacement for a material somebody is holding on to, if it has one. */
export const current = <T extends THREE.Material>(m: T) => (swapped.get(m) ?? m) as T;

/** Goes over everything in the scene. Quality only ever goes down, so the picture never flips back and forth. */
export function setLevel(to: Level, scene: THREE.Object3D) {
  level = to;
  if (level === 2) return;
  const done = new Set<THREE.Material>();
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const one = (m: THREE.Material) => {
      const l = simpler(m);
      if (l) return l;
      if (level === 0 && m instanceof THREE.MeshLambertMaterial && !done.has(m)) plain(m);
      done.add(m);
      return m;
    };
    o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material);
  });
}
