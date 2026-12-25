import * as THREE from "three";

const CELLS = 8; // noise cells per tile
const SIZE = 48; // texels per side

/** Slopes of a smooth, repeating 3D noise, worked out once so the shader only has to look them up. */
function slopeTexture() {
  let s = 1234567;
  const rand = () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 3266489917) >>> 0) / 2 ** 32;
  const grid = Float32Array.from({ length: CELLS ** 3 }, rand);
  const at = (x: number, y: number, z: number) =>
    grid[(x % CELLS) + CELLS * ((y % CELLS) + CELLS * (z % CELLS))];
  const lerp = THREE.MathUtils.lerp;
  const noise = (x: number, y: number, z: number) => {
    x = (x + CELLS) % CELLS;
    y = (y + CELLS) % CELLS;
    z = (z + CELLS) % CELLS;
    const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
    const [u, v, w] = [x - i, y - j, z - k].map((f) => f * f * (3 - 2 * f));
    const row = (b: number, c: number) => lerp(at(i, j + b, k + c), at(i + 1, j + b, k + c), u);
    return lerp(lerp(row(0, 0), row(1, 0), v), lerp(row(0, 1), row(1, 1), v), w);
  };
  const data = new Uint8Array(SIZE ** 3 * 4);
  const e = 0.05;
  const pack = (d: number) => THREE.MathUtils.clamp(Math.round((d / (2 * e) / 3 + 0.5) * 255), 0, 255);
  let n = 0;
  for (let c = 0; c < SIZE; c++)
    for (let b = 0; b < SIZE; b++)
      for (let a = 0; a < SIZE; a++) {
        const [x, y, z] = [a, b, c].map((t) => ((t + 0.5) / SIZE) * CELLS);
        data[n++] = pack(noise(x + e, y, z) - noise(x - e, y, z));
        data[n++] = pack(noise(x, y + e, z) - noise(x, y - e, z));
        data[n++] = pack(noise(x, y, z + e) - noise(x, y, z - e));
        data[n++] = 255;
      }
  const tex = new THREE.Data3DTexture(data, SIZE, SIZE, SIZE);
  tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping;
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/** Only worked out once something needs it. */
const slopes: { value: THREE.Data3DTexture | null } = { value: null };

/**
 * Turns a plain material into hand-pressed clay by tilting its normals.
 * Uses object position, so models need no UVs or texture files.
 */
export function makeClay(mat: THREE.Material, strength: number) {
  mat.userData.clay = strength;
  mat.onBeforeCompile = (shader) => {
    slopes.value ??= slopeTexture();
    shader.uniforms.uClay = { value: strength };
    shader.uniforms.uSlopes = slopes;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vClayPos;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvClayPos = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", /* glsl */ `#include <common>
        varying vec3 vClayPos;
        uniform float uClay;
        uniform highp sampler3D uSlopes;
        uniform mat3 normalMatrix;`)
      .replace("#include <normal_fragment_maps>", /* glsl */ `#include <normal_fragment_maps>
        {
          // Broad thumb dents, then finer handling marks
          vec3 g = (texture(uSlopes, vClayPos * 1.6).xyz - .5) * .43
                 + (texture(uSlopes, vClayPos.yzx * 4.3 + .37).zxy - .5) * .28;
          g = normalMatrix * g;
          normal = normalize(normal - uClay * (g - dot(g, normal) * normal));
        }`);
  };
}
