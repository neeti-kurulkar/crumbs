import * as THREE from "three";
import { SIZE, SOLIDS } from "./plan";

const { w: W, d: D, h: H } = SIZE;

/** Checked floor with soft contact shadows painted in, so furniture sits on it. */
function floorTexture() {
  const s = 144;
  const c = document.createElement("canvas");
  c.width = W * s;
  c.height = D * s;
  const g = c.getContext("2d")!;
  for (let i = 0; i < W * 2; i++)
    for (let j = 0; j < D * 2; j++) {
      const even = (i + j) % 2;
      const shade = 1 + (((i * 7 + j * 13) % 5) - 2) * 0.012;
      const [r, gg, b] = (even ? [247, 230, 200] : [221, 140, 106]).map((v) => Math.min(255, v * shade));
      g.fillStyle = "#c98f6e";
      g.fillRect(i * s * 0.5, j * s * 0.5, s * 0.5, s * 0.5);
      g.fillStyle = `rgb(${r},${gg},${b})`;
      g.beginPath();
      g.roundRect(i * s * 0.5 + 1.5, j * s * 0.5 + 1.5, s * 0.5 - 3, s * 0.5 - 3, 7);
      g.fill();
    }
  g.fillStyle = "rgba(80,35,20,.5)";
  g.shadowColor = "rgba(80,35,20,.62)";
  g.shadowBlur = 34;
  for (const [x0, z0, x1, z1] of SOLIDS) if (x1 - x0 > 0.2 && z1 - z0 > 0.2) g.fillRect(x0 * s, z0 * s, (x1 - x0) * s, (z1 - z0) * s);
  g.lineWidth = 14;
  g.strokeStyle = "rgba(80,35,20,.35)";
  g.strokeRect(0, 0, c.width, c.height);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function gradient() {
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = 64;
  const g = c.getContext("2d")!;
  const f = g.createLinearGradient(0, 0, 0, 64);
  f.addColorStop(0, "rgba(120,60,20,.34)");
  f.addColorStop(1, "rgba(120,60,20,0)");
  g.fillStyle = f;
  g.fillRect(0, 0, 4, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Floor, the two missing walls, ceiling, lamps and a bit of garden. */
export function closeIn(wallColor: string) {
  const g = new THREE.Group();
  const std = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.88 });
  const put = (geo: THREE.BufferGeometry, m: THREE.Material, at: [number, number, number], turn: [number, number, number] = [0, 0, 0], shadow = false) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(...at);
    o.rotation.set(...turn);
    o.receiveShadow = true;
    o.castShadow = shadow;
    g.add(o);
    return o;
  };
  const floor = put(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: floorTexture(), roughness: 0.75 }), [W / 2, 0.003, D / 2], [-Math.PI / 2, 0, 0]);
  floor.userData.floor = true;
  const wall = std(wallColor);
  put(new THREE.PlaneGeometry(D, H), wall, [W, H / 2, D / 2], [0, -Math.PI / 2, 0]);
  put(new THREE.PlaneGeometry(W, H), wall, [W / 2, H / 2, D], [0, Math.PI, 0]);
  put(new THREE.PlaneGeometry(W, D), Object.assign(std("#fff6e6"), { emissive: new THREE.Color("#ffe9cc"), emissiveIntensity: 0.32 }), [W / 2, H, D / 2], [Math.PI / 2, 0, 0]);
  const wood = std("#b9794a"), trim = std("#fff3dc");
  for (const x of [1.4, 3.5, 5.6]) put(new THREE.BoxGeometry(0.16, 0.14, D), wood, [x, H - 0.06, D / 2]);
  put(new THREE.BoxGeometry(0.04, 0.13, D), trim, [W - 0.02, 0.065, D / 2]);
  put(new THREE.BoxGeometry(W, 0.13, 0.04), trim, [W / 2, 0.065, D - 0.02]);
  put(new THREE.BoxGeometry(0.04, 0.13, 0.9), trim, [0.02, 0.065, 5.55]);

  const shade = new THREE.MeshBasicMaterial({ map: gradient(), transparent: true, depthWrite: false });
  const band = new THREE.PlaneGeometry(1, 0.7);
  for (const [len, at, turn] of [
    [W, [W / 2, H - 0.35, 0.006], 0], [W, [W / 2, H - 0.35, D - 0.006], Math.PI],
    [D, [0.006, H - 0.35, D / 2], Math.PI / 2], [D, [W - 0.006, H - 0.35, D / 2], -Math.PI / 2],
  ] as [number, [number, number, number], number][]) {
    const m = put(band, shade, at, [0, turn, 0]);
    m.scale.x = len;
    m.receiveShadow = false;
  }

  // Hanging lamps
  const glow = new THREE.MeshStandardMaterial({ color: "#fff1c9", emissive: "#ffd98a", emissiveIntensity: 0.9 });
  for (const [x, z] of [[3.36, 2.2], [5.15, 4.0]]) {
    put(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 8), wood, [x, H - 0.25, z]);
    put(new THREE.SphereGeometry(0.24, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), Object.assign(std("#e07a5f"), { side: THREE.DoubleSide }), [x, H - 0.68, z]);
    put(new THREE.SphereGeometry(0.075, 18, 12), glow, [x, H - 0.68, z]);
  }

  // Garden, seen through the window and back door
  const grass = std("#a9cf8b"), bush = std("#7fb072"), far = std("#bcd9a8"), bark = std("#a9744f");
  put(new THREE.PlaneGeometry(26, 40), grass, [-13.4, -0.14, 3], [-Math.PI / 2, 0, 0]);
  for (const [x, z, r] of [[-16, -5, 5], [-18, 5, 6.5], [-16, 14, 5]]) put(new THREE.SphereGeometry(r, 24, 12), far, [x, -r * 0.45, z]);
  for (const [x, z, r] of [[-4.5, 0.4, 0.9], [-6, 3.6, 1.1], [-3.8, 5.6, 0.8]]) {
    put(new THREE.CylinderGeometry(0.12, 0.16, 1.4, 12), bark, [x, 0.5, z]);
    put(new THREE.SphereGeometry(r, 22, 14), bush, [x, 1.5 + r * 0.4, z]);
  }
  for (let i = 0; i < 9; i++) put(new THREE.BoxGeometry(0.05, 0.7, 0.22), trim, [-2.6, 0.2, 0.4 + i * 0.62]);
  put(new THREE.BoxGeometry(0.04, 0.08, 6), trim, [-2.62, 0.3, 2.9]);
  return g;
}
