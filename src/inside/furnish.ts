import * as THREE from "three";
import type { Kit } from "../kitchen/room";
import type { Vec } from "../kitchen/layout";
import { SIZE } from "./plan";

const C = {
  trim: "#fff3dc", sage: "#8fb79a", wood: "#b9794a", dark: "#95592f", metal: "#d9b36a", card: "#d6a672", cardIn: "#bb8a58", inside: "#c9b49a",
  cream: "#f3e6d2", rug: "#d77f86", teal: "#5f9ea8", red: "#e07a5f", yellow: "#f2c14e", green: "#7fae5e", steel: "#cdd4d4", white: "#ffffff", blue: "#8fb8d8", ink: "#4a2c20", pink: "#f0b7ae",
};

/** A small sign with real writing on it. */
export function sign(text: string, w: number, h: number, bg = "#fffaf0") {
  const c = document.createElement("canvas");
  c.width = 384;
  c.height = Math.round((384 * h) / w);
  const g = c.getContext("2d")!;
  g.fillStyle = bg;
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = C.ink;
  g.textAlign = "center";
  g.textBaseline = "middle";
  const lines = text.split("\n");
  let size = c.height / (lines.length * 1.25);
  g.font = `600 ${size}px Grandstander`;
  const widest = Math.max(...lines.map((l) => g.measureText(l).width));
  size *= Math.min(1, (c.width * 0.88) / widest);
  g.font = `600 ${size}px Grandstander`;
  lines.forEach((l, i) => g.fillText(l, c.width / 2, c.height / 2 + (i - (lines.length - 1) / 2) * size * 1.2));
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h, 8, 3), new THREE.MeshStandardMaterial({ map, roughness: 0.9 }));
}

/** Bends a flat sign round something of this radius, printed side out. */
export function wrap(m: THREE.Mesh, r: number) {
  const p = m.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i) / r;
    p.setXYZ(i, Math.sin(a) * r, p.getY(i), Math.cos(a) * r);
  }
  m.geometry.computeVertexNormals();
  return m;
}

export function furnish(k: Kit) {
  const { box, drum, add } = k;
  const { w: W, d: D } = SIZE;
  const onRight = (z: number, y = 0) => {
    const g = new THREE.Group();
    g.position.set(W, y, z);
    g.rotation.y = -Math.PI / 2;
    return g;
  };
  const onFront = (x: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0, D);
    g.rotation.y = Math.PI;
    return g;
  };
  const ball = (c: string, at: Vec, r: number | Vec, parent?: THREE.Object3D) => {
    const size = typeof r === "number" ? r : Math.max(...r);
    const m = add(new THREE.SphereGeometry(1, size > 0.09 ? 18 : size > 0.035 ? 12 : 8, size > 0.09 ? 12 : size > 0.035 ? 8 : 6), c, at, parent);
    typeof r === "number" ? m.scale.setScalar(r) : m.scale.set(...r);
    return m;
  };
  const rod = (c: string, at: Vec, r: number, len: number, tilt: Vec, parent?: THREE.Object3D) => {
    const m = add(new THREE.CapsuleGeometry(r, len, r > 0.03 ? 4 : 2, r > 0.03 ? 10 : 6), c, at, parent);
    m.rotation.set(...tilt);
    return m;
  };
  /** Something turned on a wheel: plates, cups, bowls. */
  const turned = (c: string, at: Vec, profile: [number, number][], parent?: THREE.Object3D) => add(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 26), c, at, parent);
  const plate = (c: string, rim: string, at: Vec, r: number, turn: Vec, parent?: THREE.Object3D) => {
    const p = turned(c, at, [[0, 0.004], [r * 0.6, 0], [r, 0.016], [r, 0.026], [r * 0.62, 0.012], [0, 0.014]], parent);
    p.rotation.set(...turn);
    const e = add(new THREE.TorusGeometry(r * 0.965, 0.008, 6, 30), rim, at, parent);
    e.rotation.set(...turn);
    e.rotateX(Math.PI / 2);
    e.translateZ(-0.022);
  };
  const cup = (c: string, at: Vec, turn = 0, parent?: THREE.Object3D) => {
    turned(c, at, [[0, 0], [0.032, 0], [0.036, 0.008], [0.056, 0.05], [0.06, 0.078], [0.053, 0.078], [0.048, 0.05], [0, 0.014]], parent);
    const h = add(new THREE.TorusGeometry(0.022, 0.007, 6, 14), c, [at[0] + Math.cos(turn) * 0.068, at[1] + 0.045, at[2] + Math.sin(turn) * 0.068], parent);
    h.rotation.y = -turn;
  };
  const flower = (c: string, x: number, y0: number, z: number, dx: number, dz: number, h: number) => {
    const [tx, tz] = [x + dx, z + dz];
    const stem = new THREE.CatmullRomCurve3([new THREE.Vector3(x + dx * 0.15, y0, z + dz * 0.15), new THREE.Vector3(x + dx * 0.45, y0 + h * 0.55, z + dz * 0.45), new THREE.Vector3(tx, y0 + h, tz)]);
    add(new THREE.TubeGeometry(stem, 8, 0.0065, 6), C.green, [0, 0, 0]);
    ball("#6b9a50", [x + dx * 0.5, y0 + h * 0.5, z + dz * 0.5], [0.03, 0.007, 0.013]).rotation.set(0, -Math.atan2(dz, dx), 0.6);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ball(c, [tx + Math.cos(a) * 0.026, y0 + h + 0.006, tz + Math.sin(a) * 0.026], [0.022, 0.009, 0.015]).rotation.y = -a;
    }
    ball(c === C.yellow ? C.dark : C.yellow, [tx, y0 + h + 0.013, tz], [0.015, 0.011, 0.015]);
  };
  const write = (text: string, w: number, h: number, at: Vec, turn: Vec, parent: THREE.Object3D = k.root, bg?: string) => {
    const m = sign(text, w, h, bg);
    m.position.set(...at);
    m.rotation.set(...turn);
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  /** A paper label glued round a jar. `at` is the middle of the jar at label height, `r` its radius there. */
  const label = (text: string, at: Vec, r: number, w = 0.11, turn = 0, parent: THREE.Object3D = k.root) => {
    const m = write(text, w, w * 0.42, at, [0, turn, 0], parent);
    wrap(m, r + 0.0022);
    return m;
  };
  const drawer = (id: string, line: string, x: number, y: number, w: number, h: number, depth: number, z: number) => {
    const g = k.openable(id, "Drawer", line, [x, y, z], (p, t) => (p.position.z = z + t * depth * 0.95));
    box(C.sage, [0, 0, 0], [w, h, 0.05], g);
    box(C.inside, [0, -h * 0.32, -depth / 2], [w - 0.06, 0.03, depth], g);
    for (const sx of [-1, 1]) box(C.inside, [sx * (w / 2 - 0.045), -h * 0.1, -depth / 2], [0.03, h * 0.5, depth], g);
    ball(C.metal, [0, 0, 0.045], 0.032, g);
    return g;
  };

  // ---------- right wall ----------
  const sideboard = onRight(1.6);
  k.within("sideboard", sideboard, () => {
    k.shell(0, 0.06, 0.7, 0.82, 0.44);
    k.shell(0.7, 0.06, 1.4, 0.82, 0.44);
    box(C.wood, [0.7, 0.845, 0.24], [1.46, 0.05, 0.5]);
    k.door("sideLeft", "Sideboard", "Board games, mostly missing dice.", 0.02, 0.08, 0.69, 0.8, -1, 0.47);
    k.door("sideRight", "Sideboard", "A radio, humming to itself.", 0.71, 0.08, 1.38, 0.8, 1, 0.47);
    [C.red, C.blue, C.yellow, C.green].forEach((c, i) => box(c, [0.35 + (i % 2) * 0.03, 0.14 + i * 0.075, 0.17], [0.44, 0.065, 0.22]));
    ["SNAKES & LADDERS", "GUESS THE GOOSE", "SNAP (47 CARDS)", "WHO DID IT?"].forEach((t, i) => write(t, 0.3, 0.036, [0.35 + (i % 2) * 0.03, 0.14 + i * 0.075, 0.295], [0, 0, 0], sideboard));
    box(C.teal, [1.05, 0.25, 0.16], [0.4, 0.26, 0.16], undefined, 0.05);
    for (const r of [0.025, 0.045, 0.062]) add(new THREE.TorusGeometry(r, 0.004, 5, 22), C.dark, [0.96, 0.25, 0.257]);
    drum(C.cream, [0.96, 0.25, 0.245], 0.075, 0.02).rotation.x = Math.PI / 2;
    for (const y of [0.2, 0.3]) ball(C.metal, [1.16, y, 0.25], 0.025);
    rod(C.metal, [1.2, 0.47, 0.16], 0.008, 0.2, [0, 0, -0.4]);
    box(C.dark, [0.7, 1.15, 0.02], [0.5, 0.36, 0.03]);
    write("Employee\nof the month:\nnobody", 0.42, 0.28, [0.7, 1.15, 0.038], [0, 0, 0], k.root.children[k.root.children.length - 1]);
    turned(C.pink, [1.2, 0.868, 0.2], [[0, 0], [0.05, 0], [0.075, 0.05], [0.066, 0.11], [0.045, 0.14], [0.056, 0.165], [0.048, 0.165], [0.036, 0.14], [0, 0.03]]);
    [[0, 0, 0.27], [0.09, 0.02, 0.2], [-0.085, 0.03, 0.21], [0.03, -0.075, 0.22], [-0.03, 0.09, 0.18]].forEach(([dx, dz, h], i) => flower([C.red, C.yellow, C.white, C.yellow, C.red][i], 1.2, 1.0, 0.2, dx, dz, h));
  });
  // Out of reach from the floor on purpose: this is what the stool is for
  const highCabs = onRight(1.6, 0.35);
  k.within("wallcab", highCabs, () => {
    k.shell(0.1, 1.45, 0.7, 2.1, 0.3);
    k.shell(0.7, 1.45, 1.3, 2.1, 0.3);
    k.door("wallLeft", "High cupboard", "Teacups, stacked by an optimist.", 0.11, 1.47, 0.69, 2.08, -1, 0.33);
    k.door("wallRight", "High cupboard", "Sprinkles. Dangerously low.", 0.71, 1.47, 1.29, 2.08, 1, 0.33);
    // Each cup sits in the one below, more or less
    [C.red, C.blue, C.cream, C.yellow, C.teal].forEach((c, i) => cup(c, [0.27 + [0, 0.007, -0.005, 0.01, 0.002][i], 1.49 + i * 0.062, 0.15], 0.5 + i * 1.1));
    plate(C.white, C.blue, [0.52, 1.49, 0.15], 0.085, [0, 0, 0]);
    cup(C.white, [0.52, 1.504, 0.15], 0.6);
    // A big jar with a very thin layer of sprinkles left in it
    turned("#e6f0ee", [1.12, 1.49, 0.14], [[0, 0], [0.078, 0], [0.084, 0.02], [0.084, 0.17], [0.068, 0.2], [0.068, 0.215], [0, 0.215]]);
    drum(C.pink, [1.12, 1.518, 0.14], 0.0855, 0.03);
    drum(C.red, [1.12, 1.722, 0.14], 0.076, 0.04);
    for (let i = 0; i < 22; i++) {
      const a = i * 2.4;
      rod([C.red, C.yellow, C.blue, C.green, C.white][i % 5], [1.12 + Math.cos(a) * 0.086, 1.508 + (i % 4) * 0.007, 0.14 + Math.sin(a) * 0.086], 0.0035, 0.01, [i, a, i * 2]);
    }
    for (let i = 0; i < 7; i++) rod([C.red, C.yellow, C.blue][i % 3], [0.9 + ((i * 5) % 7) * 0.018, 1.494, 0.13 + ((i * 3) % 5) * 0.022], 0.0045, 0.012, [Math.PI / 2, 0, i * 1.3]);
    label("SPRINKLES", [1.12, 1.6, 0.14], 0.084, 0.12, 0, highCabs);
  });
  k.within("clock", onRight(3.5), () => {
    k.shell(0, 0.04, 0.46, 1.3, 0.34, C.dark);
    k.door("clockDoor", "Grandfather clock", "Tick. Tock. A sandwich.", 0.01, 0.06, 0.45, 1.28, -1, 0.37);
    box(C.dark, [0.23, 1.6, 0.18], [0.56, 0.6, 0.4], undefined, 0.06);
    drum(C.trim, [0.23, 1.6, 0.39], 0.21, 0.03).rotation.x = Math.PI / 2;
    rod(C.metal, [0.23, 0.95, 0.12], 0.012, 0.5, [0, 0, 0.12]);
    ball(C.metal, [0.265, 0.66, 0.12], [0.075, 0.075, 0.025]);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      box(C.dark, [0.23 + Math.sin(a) * 0.172, 1.6 + Math.cos(a) * 0.172, 0.407], i % 3 ? [0.012, 0.012, 0.01] : [0.02, 0.036, 0.01]).rotation.z = -a;
    }
    add(new THREE.TorusGeometry(0.212, 0.018, 8, 34), C.metal, [0.23, 1.6, 0.4]);
    box("#7c4524", [0.23, 1.92, 0.18], [0.62, 0.07, 0.44], undefined, 0.03);
    for (const x of [0.02, 0.44]) ball(C.metal, [x, 1.985, 0.3], 0.03);
    // Half a sandwich, cut corner to corner
    [["#c98f52", 0.03, 0.098], ["#f6e6c4", 0.006, 0.118], [C.green, 0.016, 0.128], [C.red, 0.018, 0.144], ["#f3cf6b", 0.014, 0.16], ["#f6e6c4", 0.006, 0.17], ["#c98f52", 0.03, 0.187]].forEach(([c, h, y], i) => {
      const s = add(new THREE.CylinderGeometry(0.105 + (i === 2 ? 0.012 : 0), 0.105 + (i === 2 ? 0.012 : 0), +h, 3), String(c), [0.29, +y, 0.15]);
      s.rotation.y = 0.35;
    });
  });

  // ---------- front wall ----------
  k.within("washer", onFront(1.1), () => {
    k.shell(0, 0.04, 0.75, 0.84, 0.56, C.trim);
    box(C.trim, [0.375, 0.845, 0.29], [0.78, 0.05, 0.6]);
    for (const x of [0.07, 0.68]) box(C.trim, [x, 0.44, 0.565], [0.14, 0.8, 0.03]);
    const panel = new THREE.Shape([[-0.26, -0.37], [0.26, -0.37], [0.26, 0.42], [-0.26, 0.42]].map(([x, y]) => new THREE.Vector2(x, y)));
    panel.holes.push(new THREE.Path().absarc(0, 0, 0.215, 0, Math.PI * 2, true));
    add(new THREE.ExtrudeGeometry(panel, { depth: 0.03, bevelEnabled: false, curveSegments: 30 }), C.trim, [0.375, 0.41, 0.55]);
    const barrel = add(new THREE.CylinderGeometry(0.225, 0.225, 0.42, 34, 1, true), C.steel, [0.375, 0.41, 0.34]);
    barrel.rotation.x = Math.PI / 2;
    barrel.material = Object.assign((barrel.material as THREE.MeshStandardMaterial).clone(), { side: THREE.BackSide });
    drum("#aab4b5", [0.375, 0.41, 0.135], 0.225, 0.02).rotation.x = Math.PI / 2;
    add(new THREE.TorusGeometry(0.222, 0.018, 8, 34), C.steel, [0.375, 0.41, 0.582]);
    box(C.steel, [0.375, 0.72, 0.585], [0.2, 0.07, 0.02], undefined, 0.009);
    for (const [x, c] of [[0.2, C.red], [0.55, C.teal]] as const) drum(c, [x, 0.75, 0.59], 0.035, 0.03).rotation.x = Math.PI / 2;
    const g = k.openable("washer", "Washing machine", "One sock. Only ever one.", [0.12, 0.41, 0.6], (p, t) => (p.rotation.y = -1.95 * t));
    drum(C.sage, [0.255, 0, 0], 0.265, 0.05, g).rotation.x = Math.PI / 2;
    drum("#cfe7ee", [0.255, 0, 0.022], 0.18, 0.03, g).rotation.x = Math.PI / 2;
  });
  k.within("dresser", onFront(3.1), () => {
    k.shell(0, 0.06, 0.75, 0.62, 0.44);
    k.shell(0.75, 0.06, 1.5, 0.62, 0.44);
    k.shell(0, 0.62, 0.75, 0.88, 0.44);
    k.shell(0.75, 0.62, 1.5, 0.88, 0.44);
    box(C.wood, [0.75, 0.9, 0.24], [1.56, 0.05, 0.52]);
    k.door("dresserLeft", "Dresser", "Good plates. For guests. There are never guests.", 0.01, 0.08, 0.74, 0.6, -1, 0.47);
    k.door("dresserRight", "Dresser", "A cake tin shaped like a fish.", 0.76, 0.08, 1.49, 0.6, 1, 0.47);
    const a = drawer("dresserDrawer1", "Candles, all half burnt.", 0.375, 0.75, 0.7, 0.22, 0.38, 0.46);
    const b = drawer("dresserDrawer2", "Corks. Somebody is building something.", 1.125, 0.75, 0.7, 0.22, 0.38, 0.46);
    // Candles lying down: wax, a melted end and a burnt wick
    [C.red, C.cream, C.blue, C.yellow, C.pink].forEach((c, i) => {
      const [x, len] = [-0.24 + i * 0.075, 0.08 + ((i * 3) % 4) * 0.026];
      drum(c, [x, -0.036, -0.16], 0.019, len, a).rotation.x = Math.PI / 2;
      ball(c, [x, -0.036, -0.16 - len / 2], [0.022, 0.021, 0.014], a);
      rod(C.ink, [x, -0.034, -0.18 - len / 2], 0.003, 0.012, [Math.PI / 2, 0, 0], a);
    });
    box(C.dark, [0.2, -0.045, -0.14], [0.1, 0.035, 0.065], a, 0.008);
    write("MATCHES", 0.085, 0.04, [0.2, -0.026, -0.14], [-Math.PI / 2, 0, 0], a, "#f2c14e");
    // Corks, some already glued into a small and ambitious tower
    for (let i = 0; i < 8; i++) {
      const c = drum(C.card, [-0.2 + ((i * 5) % 8) * 0.038, -0.045, -0.1 - ((i * 3) % 5) * 0.045], 0.0165, 0.042, b);
      c.rotation.set(Math.PI / 2, 0, i * 1.7);
    }
    for (const [x, y, z] of [[0.17, 0, 0], [0.206, 0, 0], [0.17, 0, 0.036], [0.206, 0, 0.036], [0.188, 1, 0.018]]) drum(C.card, [x, -0.04 + y * 0.042, -0.18 + z], 0.0165, 0.042, b);
    for (let i = 0; i < 6; i++) plate(C.white, C.blue, [0.24, 0.1 + i * 0.02, 0.2], 0.14, [0, 0, 0]);
    turned(C.teal, [0.53, 0.1, 0.2], [[0, 0], [0.05, 0], [0.1, 0.05], [0.112, 0.09], [0.102, 0.09], [0.088, 0.05], [0, 0.016]]);
    ball(C.metal, [1.22, 0.17, 0.16], [0.16, 0.07, 0.09]);
    const tail = add(new THREE.ConeGeometry(0.09, 0.12, 4), C.metal, [1.4, 0.17, 0.16]);
    tail.rotation.z = Math.PI / 2;
    tail.scale.z = 0.4;
    ball(C.ink, [1.1, 0.2, 0.235], 0.014);
    // Open shelves above
    box(C.cream, [0.75, 1.5, 0.02], [1.5, 1.16, 0.03]);
    for (const x of [0.02, 1.48]) box(C.sage, [x, 1.5, 0.13], [0.04, 1.16, 0.24]);
    for (const y of [1.24, 1.62, 2.08]) box(C.wood, [0.75, y, 0.14], [1.5, 0.04, 0.26]);
    // Plates standing on edge, leaning on the back
    [["#a9cbe0", C.blue], [C.white, C.red], ["#f6cfc7", C.red], [C.white, C.blue], ["#f7e3a6", C.metal]].forEach(([c, rim], i) => {
      const y = i < 2 ? 1.26 : 1.64, x = i < 2 ? 0.9 + i * 0.34 : 0.32 + (i - 2) * 0.43;
      plate(c, rim, [x, y + 0.128, 0.075], 0.13, [Math.PI / 2 - 0.2, 0, 0]);
    });
    for (const y of [1.272, 1.652]) box(C.dark, [0.75, y, 0.225], [1.42, 0.024, 0.014], undefined, 0.006);
    // Utensil pot, short enough for the shelf above
    turned(C.yellow, [0.2, 0.925, 0.24], [[0, 0], [0.062, 0], [0.072, 0.02], [0.07, 0.11], [0.076, 0.12], [0.066, 0.12], [0.06, 0.02], [0, 0.014]]);
    for (const [x, z, c, tip] of [[-0.03, 0.01, C.wood, 0], [0.028, -0.015, C.steel, 1], [0.01, 0.03, C.wood, 2], [-0.005, -0.03, C.steel, 0]] as const) {
      rod(c, [0.2 + x * 1.35, 1.05, 0.24 + z * 1.2], 0.0065, 0.13, [z * 6, 0, -x * 6]);
      const top: Vec = [0.2 + x * 1.95, 1.135, 0.24 + z * 1.75];
      if (tip === 1) for (const t of [-1, 0, 1]) rod(c, [top[0] + t * 0.01, top[1] + 0.012, top[2]], 0.003, 0.03, [0, 0, 0]);
      else ball(c, top, tip === 2 ? [0.022, 0.03, 0.008] : [0.02, 0.027, 0.011]);
    }
  });
  const carton = (id: string, line: string, x: number, z: number, w: number, h: number, turn: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = turn;
    k.within("boxes", g, () => {
      box(C.cardIn, [0, 0.02, 0], [w, 0.03, w]);
      for (const s of [-1, 1]) {
        box(C.card, [s * (w / 2), h / 2, 0], [0.025, h, w], undefined, 0.008);
        box(C.card, [0, h / 2, s * (w / 2)], [w, h, 0.025], undefined, 0.008);
      }
      const lid = k.openable(id, "Box", line, [0, h, 0], (p, t) => p.children.forEach((c) => c.userData.side && (c.rotation.z = -c.userData.side * 2.3 * t)));
      for (const s of [-1, 1]) {
        const flap = new THREE.Group();
        flap.position.set(s * (w / 2), 0, 0);
        flap.userData = { side: s, moves: true };
        lid.add(flap);
        box(C.card, [(-s * w) / 4, 0.01, 0], [w / 2 - 0.008, 0.02, w], flap, 0.006);
      }
      write(id === "bigBox" ? "THIS WAY UP" : "FRAGILE-ISH", w * 0.6, 0.09, [0, h * 0.55, -w / 2 - 0.014], [0, Math.PI, 0], g, "#d6a672");
    });
    return g;
  };
  const big = carton("bigBox", "Packing peanuts. Pip denies eating any.", 3.75, 5.6, 0.54, 0.48, 0.08);
  k.within("boxes", null, () => {
    // Filled up, then heaped with loose peanuts on top
    box("#ecdcc0", [0, 0.17, 0], [0.5, 0.3, 0.5], big, 0.03);
    for (let i = 0; i < 120; i++) {
      const [x, z] = [(((i * 0.618034) % 1) - 0.5) * 0.46, (((i * 0.754878 + 0.3) % 1) - 0.5) * 0.46];
      const heap = 0.05 * (1 - (x * x + z * z) / 0.11);
      const p = rod(i % 5 ? (i % 2 ? "#fff6e2" : "#f7e8cc") : C.pink, [x, 0.33 + heap + (i % 3) * 0.009, z], 0.016, 0.022, [i * 1.3, i * 2.1, i * 0.7], big);
      p.scale.x = 1.15;
    }
  });
  const small = carton("smallBox", "A single roller skate.", 4.42, 5.66, 0.42, 0.38, -0.12);
  k.within("boxes", null, () => {
    box(C.red, [-0.07, 0.17, 0.05], [0.11, 0.08, 0.24], small, 0.035);
    box(C.red, [-0.07, 0.23, 0.12], [0.1, 0.12, 0.1], small, 0.04);
    for (const [x, z] of [[-0.12, -0.03], [-0.02, -0.03], [-0.12, 0.13], [-0.02, 0.13]]) drum(C.yellow, [x, 0.1, z], 0.035, 0.03, small).rotation.z = Math.PI / 2;
    // Crate to climb on
    for (const y of [0.07, 0.2, 0.33]) for (const s of [-1, 1]) {
      box(C.wood, [5.02 + s * 0.2, y, 5.66], [0.03, 0.1, 0.42]);
      box(C.wood, [5.02, y, 5.66 + s * 0.2], [0.42, 0.1, 0.03]);
    }
    for (let i = 0; i < 4; i++) box(C.wood, [4.86 + i * 0.107, 0.385, 5.66], [0.095, 0.03, 0.43]);
    // Notice board
    box(C.dark, [4.12, 1.32, D - 0.02], [0.96, 0.62, 0.03]);
    box(C.card, [4.12, 1.32, D - 0.04], [0.88, 0.54, 0.02]);
  });
  write("LOST\none button\nask for Pip", 0.24, 0.24, [4.36, 1.42, D - 0.053], [0, Math.PI, 0.06]);
  write("Bin rota\nColin\nColin\nColin", 0.2, 0.26, [3.9, 1.42, D - 0.053], [0, Math.PI, -0.05], k.root, "#ffe9b0");
  k.within("broom", onFront(6.15), () => {
    k.shell(0, 0.04, 0.7, 2.0, 0.44, C.pink);
    k.door("broomDoor", "Broom cupboard", "A broom, a mop, and an awkward silence.", 0.01, 0.06, 0.69, 1.98, -1, 0.47);
    rod(C.wood, [0.17, 0.95, 0.14], 0.018, 1.3, [0, 0, 0.05]);
    box(C.red, [0.2, 0.3, 0.14], [0.17, 0.045, 0.07], undefined, 0.018);
    for (let i = 0; i < 15; i++) rod(i % 2 ? C.yellow : "#dba93a", [0.2 + (i - 7) * 0.0145, 0.19, 0.125 + (i % 3) * 0.016], 0.0095, 0.19, [0, 0, (i - 7) * 0.022]);
    rod(C.wood, [0.54, 0.95, 0.14], 0.018, 1.3, [0, 0, -0.05]);
    box(C.teal, [0.51, 0.31, 0.14], [0.13, 0.04, 0.06], undefined, 0.016);
    for (let i = 0; i < 16; i++) rod(i % 3 ? C.white : "#e8e2d4", [0.51 + ((i % 8) - 3.5) * 0.024, 0.19, 0.115 + Math.floor(i / 8) * 0.05], 0.014, 0.2, [(i % 2) * 0.08, 0, ((i % 8) - 3.5) * 0.06]);
  });

  // ---------- chairs and stool ----------
  const chair = (x: number, z: number, turn: number, c: string) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = turn;
    k.within("chairs", g, () => {
      box(c, [0, 0.42, 0], [0.42, 0.05, 0.42], undefined, 0.024);
      for (const a of [-1, 1]) for (const b of [-1, 1]) box(c, [a * 0.17, 0.2, b * 0.17], [0.045, 0.4, 0.045]);
      for (const a of [-1, 1]) box(c, [a * 0.17, 0.66, -0.18], [0.045, 0.46, 0.045]);
      for (const y of [0.64, 0.84]) box(c, [0, y, -0.18], [0.4, 0.09, 0.035]);
    });
  };
  chair(6.66, 4.51, -Math.PI / 2, C.teal);
  chair(6.64, 5.52, -Math.PI / 2 - 0.5, C.red);

  // ---------- finishing touches ----------
  k.within("sink", null, () => {
    // Basin rim, taps and a dish rack
    for (const s of [-1, 1]) {
      box(C.trim, [0.8 + s * 0.27, 0.94, 0.4], [0.05, 0.045, 0.48], undefined, 0.022);
      box(C.trim, [0.8, 0.94, 0.4 + s * 0.22], [0.58, 0.045, 0.05], undefined, 0.022);
      drum(C.metal, [0.8 + s * 0.13, 0.97, 0.1], 0.022, 0.09);
      ball(s < 0 ? C.red : C.blue, [0.8 + s * 0.13, 1.03, 0.1], [0.042, 0.02, 0.042]);
    }
    drum(C.metal, [0.8, 1.02, 0.1], 0.024, 0.18);
    for (let i = 0; i < 4; i++) {
      const p = drum(i % 2 ? C.white : C.pink, [1.13 + i * 0.045, 1.05, 0.28], 0.085, 0.012);
      p.rotation.z = Math.PI / 2 - 0.16;
    }
    box(C.yellow, [0.42, 0.95, 0.56], [0.13, 0.04, 0.085], undefined, 0.012).rotation.y = 0.3;
    box(C.green, [0.42, 0.976, 0.56], [0.13, 0.014, 0.085], undefined, 0.006).rotation.y = 0.3;
    for (const [x, z, r] of [[0.68, 0.32, 0.028], [0.72, 0.3, 0.02], [0.7, 0.36, 0.022], [0.9, 0.5, 0.024], [0.94, 0.48, 0.016]]) ball(C.white, [x, 0.936, z], [r, r * 0.8, r]);
  });
  const tiles = (zone: string, x0: number, x1: number) => k.within(zone, null, () => {
    const n = Math.round((x1 - x0) / 0.19), w = (x1 - x0) / n;
    for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++)
      box((i + r) % 2 ? C.trim : "#d98c6a", [x0 + w * (i + 0.5), 1.0 + r * 0.17, 0.012], [w - 0.01, 0.16, 0.03], undefined, 0.012);
  });
  tiles("sink", 0.02, 1.5);
  tiles("stove", 1.5, 2.7);
  tiles("counter", 2.7, 4.22);
  k.within("stove", null, () => {
    // Hood and chimney
    const hood = add(new THREE.CylinderGeometry(0.34, 0.66, 0.34, 4, 1), C.cream, [2.11, 1.93, 0.27]);
    hood.rotation.y = Math.PI / 4;
    hood.scale.z = 0.62;
    hood.scale.x = 1.05;
    box(C.wood, [2.11, 1.75, 0.27], [0.98, 0.06, 0.58], undefined, 0.025);
    box(C.cream, [2.11, 2.34, 0.17], [0.4, 0.54, 0.3], undefined, 0.02);
    for (let i = 0; i < 4; i++) drum(i === 2 ? C.red : C.metal, [1.75 + i * 0.24, 0.885, 0.745], 0.032, 0.035).rotation.x = Math.PI / 2;
    for (const x of [1.8, 2.38]) for (let i = 0; i < 3; i++) add(new THREE.TorusGeometry(0.045 + i * 0.04, 0.007, 6, 28), C.ink, [x, 0.942, 0.38]).rotation.x = Math.PI / 2;
    // Tea towel on the oven handle
    box(C.blue, [2.32, 0.6, 0.79], [0.2, 0.27, 0.02], k.part("ovenDoor"), 0.008).position.set(0.2, 0.46, 0.095);
    for (const s of [-1, 1]) box(C.dark, [2.38 + s * 0.185, 1.08, 0.35], [0.06, 0.03, 0.05], undefined, 0.013);
    // Ladle and spatula on hooks
    for (const [x, c] of [[1.62, C.metal], [2.6, C.wood]] as const) {
      ball(C.dark, [x, 1.6, 0.03], 0.018);
      rod(c, [x, 1.47, 0.045], 0.01, 0.2, [0, 0, 0]);
      c === C.metal ? ball(c, [x, 1.34, 0.055], [0.05, 0.04, 0.035]) : box(c, [x, 1.33, 0.045], [0.07, 0.1, 0.014]);
    }
  });
  k.within("counter", null, () => {
    for (const x of [3.0, 3.96]) {
      box(C.dark, [x, 1.56, 0.12], [0.045, 0.13, 0.2], undefined, 0.018);
      box(C.dark, [x, 1.5, 0.03], [0.045, 0.2, 0.035], undefined, 0.014);
    }
    ball(C.red, [4.05, 1.73, 0.17], [0.05, 0.05, 0.05]);
  });
  k.within("fridge", null, () => {
    for (const x of [5.5, 6.18]) for (const z of [0.12, 0.56]) ball(C.metal, [x, 0.05, z], [0.05, 0.05, 0.05]);
    const door = k.part("fridgeDoor");
    for (const [x, y, c] of [[-0.3, 0.32, C.red], [-0.52, 0.1, C.yellow], [-0.25, -0.1, C.green]] as const) ball(c, [x, y, 0.035], [0.03, 0.03, 0.02], door);
    const note = sign("buy lettuce\n(happier one)", 0.2, 0.18);
    note.position.set(-0.3, 0.22, 0.029);
    note.rotation.z = 0.06;
    door.add(note);
  });
  k.within("bench", null, () => {
    // Gathered curtains on a rail
    for (const [z0, s] of [[1.24, 1], [2.92, -1]]) for (let i = 0; i < 6; i++) {
      const f = rod(i % 2 ? "#e39aa0" : C.pink, [0.07 + (i % 2) * 0.022, 1.56, z0 + s * i * 0.052], 0.036, 1.02, [s * i * 0.012, 0, 0]);
      f.scale.x = 0.8;
    }
    for (const z of [1.36, 2.8]) box(C.red, [0.095, 1.32, z], [0.075, 0.05, 0.33], undefined, 0.022);
    rod(C.wood, [0.09, 2.17, 2.08], 0.02, 1.95, [Math.PI / 2, 0, 0]);
    for (const z of [1.08, 3.08]) ball(C.wood, [0.09, 2.17, z], 0.045);
    // Plant in a pot
    drum("#c96a48", [0.1, 1.11, 1.8], 0.07, 0.12, undefined, 0.052);
    drum("#c96a48", [0.1, 1.175, 1.8], 0.079, 0.03);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, m = ball(i % 3 ? C.green : "#6b9a50", [0.1 + Math.cos(a) * 0.05, 1.27 + (i % 3) * 0.035, 1.8 + Math.sin(a) * 0.055], [0.02, 0.085, 0.036]);
      m.rotation.set(Math.sin(a) * 0.65, -a, -Math.cos(a) * 0.65);
    }
    // Cushions
    for (const [z, c, y, dot, turn] of [[1.42, C.teal, 0.68, C.cream, 0.12], [1.7, C.yellow, 0.66, C.red, -0.2]] as const) {
      const g = new THREE.Group();
      g.position.set(0.17, y, z);
      g.rotation.set(turn, 0, 0.38);
      k.root.add(g);
      // Plump in the middle, pinched at the corners
      const pillow = new THREE.BoxGeometry(0.3, 0.3, 0.13, 10, 10, 4);
      const p = pillow.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const [u, v] = [p.getX(i) / 0.15, p.getY(i) / 0.15];
        const fat = Math.sqrt(Math.max(0, (1 - u ** 4) * (1 - v ** 4))) * 0.95 + 0.08;
        p.setXYZ(i, p.getX(i) * (1 - 0.1 * (1 - v * v)), p.getY(i) * (1 - 0.1 * (1 - u * u)), p.getZ(i) * fat);
      }
      pillow.rotateY(Math.PI / 2);
      pillow.computeVertexNormals();
      add(pillow, c, [0, 0, 0], g);
      ball(dot, [0.064, 0, 0], [0.012, 0.022, 0.022], g);
    }
  });
  k.within("backdoor", null, () => {
    const door = k.part("backDoor");
    for (const y of [-0.62, -0.28]) box("#4f8b94", [0.035, y, 0.43], [0.02, 0.26, 0.62], door, 0.009);
    box(C.trim, [0.055, 0.45, 0.43], [0.02, 0.6, 0.035], door, 0.008);
    box(C.trim, [0.055, 0.45, 0.43], [0.02, 0.035, 0.5], door, 0.008);
    for (const z of [3.8, 4.8]) box(C.trim, [0.015, 1.05, z], [0.06, 2.1, 0.1], undefined, 0.02);
    box(C.trim, [0.015, 2.11, 4.3], [0.07, 0.12, 1.12], undefined, 0.025);
    for (let i = 0; i < 6; i++) box(i % 2 ? C.wood : "#d9a066", [0.62, 0.043, 4.07 + i * 0.132], [0.56, 0.012, 0.1]);
    for (const y of [0.05, 0.45]) add(new THREE.TorusGeometry(0.115 + y * 0.03, 0.014, 8, 24), C.dark, [0.25, y + 0.03, 5.0]).rotation.x = Math.PI / 2;
  });
  k.within("pantry", null, () => {
    const door = k.part("pantryDoor");
    for (const [y, h] of [[0.42, 0.78], [-0.5, 0.86]]) box("#a56a3e", [0.46, y, 0.034], [0.64, h, 0.02], door, 0.009);
    for (const x of [4.27, 5.31]) box(C.trim, [x, 1.06, 0.015], [0.1, 2.12, 0.05], undefined, 0.02);
    box(C.trim, [4.79, 2.15, 0.015], [1.16, 0.12, 0.06], undefined, 0.025);
  });
  k.within("island", null, () => {
    for (const x of [2.72, 3.33, 3.94]) box("#e6d5bb", [x, 0.23, 2.585], [0.5, 0.28, 0.02], undefined, 0.009);
    box(C.wood, [2.62, 0.865, 2.02], [0.42, 0.03, 0.28], undefined, 0.014);
    box(C.steel, [2.7, 0.888, 2.0], [0.2, 0.008, 0.04]);
    ball(C.steel, [2.79, 0.888, 2.0], [0.035, 0.004, 0.02]);
    rod(C.dark, [2.55, 0.892, 2.0], 0.014, 0.08, [0, 0, Math.PI / 2]);
  });
  for (const [zone, x, z, r] of [["dining", 5.15, 4.05, 0.95], ["feature", 2.74, 4.0, 0.7]] as const) k.within(zone, null, () => {
    const ring = add(new THREE.RingGeometry(r * 0.74, r * 0.84, 48), "#f7cfc6", [x, 0.0185, z]);
    ring.rotation.x = -Math.PI / 2;
    ring.castShadow = false;
  });
  k.within("dining", null, () => {
    // Flowers, kept clear of the middle of the table
    drum(C.teal, [5.36, 0.67, 3.72], 0.045, 0.16, undefined, 0.06);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05, [dx, dz] = [Math.cos(a) * 0.06, Math.sin(a) * 0.06];
      rod(C.green, [5.36 + dx * 0.5, 0.81, 3.72 + dz * 0.5], 0.005, 0.14, [dz * 3, 0, -dx * 3]);
      ball([C.pink, C.yellow, C.white][i % 3], [5.36 + dx, 0.9 + (i % 2) * 0.03, 3.72 + dz], [0.036, 0.024, 0.036]);
      ball(C.red, [5.36 + dx, 0.92 + (i % 2) * 0.03, 3.72 + dz], 0.012);
    }
  });

  // ---------- what is inside the original furniture ----------
  k.within("sink", null, () => {
    for (let i = 0; i < 11; i++) {
      const row = i < 5 ? 0 : i < 9 ? 1 : 2, n = i - [0, 5, 9][row];
      const y = 0.14 + row * 0.085, x = 0.52 + row * 0.06 + n * 0.135;
      box(C.yellow, [x, y, 0.2], [0.12, 0.05, 0.16], undefined, 0.012);
      box(C.green, [x, y + 0.03, 0.2], [0.12, 0.02, 0.16]);
    }
    // A lid with three goat-sized bites out of the edge
    const lid = new THREE.Shape();
    for (let i = 0; i <= 90; i++) {
      const a = (i / 90) * Math.PI * 2;
      let r = 0.185;
      for (const b of [1.15, 1.62, 2.1]) {
        const d = Math.abs(a - b) / 0.23;
        if (d < 1) r = Math.min(r, 0.185 - 0.05 * Math.sqrt(1 - d * d));
      }
      const [x, y] = [Math.cos(a) * r, Math.sin(a) * r];
      i ? lid.lineTo(x, y) : lid.moveTo(x, y);
    }
    const top = add(new THREE.ExtrudeGeometry(lid, { depth: 0.03, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 }), C.metal, [0, 0.02, 0.16], k.part("binLid"));
    top.rotation.x = Math.PI / 2;
    ball(C.dark, [0, 0.036, 0.16], [0.045, 0.02, 0.02], k.part("binLid"));
    // Scraps: an apple core, a peel and a paper ball he missed
    rod("#f3e3b8", [0.21, 0.45, 0.92], 0.018, 0.035, [0.4, 0, 0.9]);
    for (const s of [-1, 1]) ball(C.red, [0.21 + s * 0.026, 0.45 + s * 0.018, 0.92], [0.026, 0.026, 0.028]);
    for (let i = 0; i < 4; i++) ball(C.yellow, [0.33 + Math.cos(i * 1.57) * 0.028, 0.442, 0.96 + Math.sin(i * 1.57) * 0.028], [0.036, 0.008, 0.014]).rotation.y = -i * 1.57;
    ball("#fffaf0", [0.27, 0.45, 1.02], [0.036, 0.032, 0.034]);
  });
  k.within("stove", null, () => {
    // Rack: rails all round, resting on runners
    for (let i = 0; i < 9; i++) rod(C.steel, [1.66 + i * 0.112, 0.25, 0.34], 0.008, 0.54, [Math.PI / 2, 0, 0]);
    for (const z of [0.075, 0.61]) rod(C.steel, [2.11, 0.25, z], 0.011, 0.94, [0, 0, Math.PI / 2]);
    for (const x of [1.6, 2.62]) box(C.steel, [x, 0.236, 0.34], [0.05, 0.018, 0.56], undefined, 0.008);
    // Mittens, lightly toasted
    for (const [x, s] of [[1.9, 1], [2.32, -1]]) {
      ball(C.red, [x, 0.3, 0.27], [0.085, 0.04, 0.12]);
      ball(C.red, [x + s * 0.085, 0.297, 0.33], [0.03, 0.028, 0.06]).rotation.y = s * 0.55;
      box(C.trim, [x, 0.298, 0.41], [0.155, 0.074, 0.06], undefined, 0.028);
      ball(C.dark, [x - s * 0.02, 0.332, 0.22], [0.05, 0.012, 0.045]);
      ball(C.dark, [x + s * 0.03, 0.334, 0.29], [0.022, 0.009, 0.02]);
    }
    for (const [x, z] of [[2.32, 0.3], [2.45, 0.33], [2.36, 0.43]]) ball(C.green, [x, 1.082, z], 0.018);
  });
  k.within("counter", null, () => {
    [C.red, C.blue, C.yellow, C.metal, C.green, C.white].forEach((c, i) => {
      const m = drum(c, [2.9 + i * 0.085, 0.24, 0.2], 0.13 - (i % 3) * 0.015, 0.02);
      m.rotation.z = Math.PI / 2 - 0.22;
      ball(C.ink, [2.885 + i * 0.085, 0.245, 0.2], 0.016);
    });
    [[C.blue, 0.0, 0], [C.red, 0.26, 0], [C.yellow, 0.05, 1], [C.green, 0.28, 1]].forEach(([c, x, row]) => {
      const [bx, by] = [3.7 + +x, 0.18 + +row * 0.15];
      box(String(c), [bx, by - 0.05, 0.2], [0.2, 0.02, 0.2]);
      for (const s of [-1, 1]) {
        box(String(c), [bx + s * 0.095, by, 0.2], [0.014, 0.11, 0.2]);
        box(String(c), [bx, by, 0.2 + s * 0.095], [0.2, 0.11, 0.014]);
      }
    });
    rod("#d9984a", [3.82, 1.0, 0.32], 0.05, 0.3, [0, 0, Math.PI / 2]);
    for (let i = 0; i < 4; i++) box("#f0c98a", [3.69 + i * 0.085, 1.045, 0.32], [0.016, 0.012, 0.07]).rotation.y = 0.4;
    // A checked cloth to sleep on
    box(C.blue, [3.84, 0.96, 0.33], [0.43, 0.012, 0.25], undefined, 0.005);
    for (const z of [0.25, 0.33, 0.41]) box(C.white, [3.84, 0.9675, z], [0.43, 0.004, 0.022], undefined, 0.001);
    for (const x of [3.7, 3.84, 3.98]) box(C.white, [x, 0.968, 0.33], [0.022, 0.004, 0.25], undefined, 0.001);
  });
  k.within("counter", null, () => {
    [C.red, C.teal, C.yellow].forEach((c, i) => {
      drum(c, [2.92 + i * 0.24, 1.755, 0.17], 0.068, 0.15, undefined, 0.058);
      drum(C.ink, [2.92 + i * 0.24, 1.826, 0.17], 0.056, 0.012);
      add(new THREE.TorusGeometry(0.04, 0.013, 8, 18), c, [2.995 + i * 0.24, 1.755, 0.17]);
    });
  });
  // Everyday things a case may move or take away
  const everyday = (name: string, zone: string, at: Vec, turn: number, build: () => void) => {
    const g = new THREE.Group();
    g.name = `everyday:${name}`;
    g.position.set(...at);
    g.rotation.y = turn;
    g.userData.moves = true;
    k.within(zone, g, build);
  };
  everyday("teapot", "counter", [3.68, 1.68, 0.18], 0, () => {
    ball(C.teal, [0, 0.105, 0], [0.125, 0.105, 0.125]);
    rod(C.teal, [-0.13, 0.125, 0], 0.024, 0.09, [0, 0, 0.8]);
    add(new THREE.TorusGeometry(0.055, 0.015, 8, 20), C.teal, [0.13, 0.115, 0]);
    ball(C.teal, [0, 0.2, 0], [0.07, 0.025, 0.07]);
    ball(C.metal, [0, 0.235, 0], 0.022);
  });
  everyday("hands", "clock", [6.585, 1.6, 3.73], -Math.PI / 2, () => {
    box(C.ink, [0, 0.06, 0], [0.022, 0.14, 0.012]);
    box(C.ink, [0.045, 0, 0], [0.11, 0.022, 0.012]);
  });
  everyday("sock", "washer", [1.1, 0, D], Math.PI, () => {
    // The sock: leg, heel, toe and two stripes
    rod(C.red, [0.43, 0.29, 0.36], 0.042, 0.11, [0, 0, 0.35]);
    ball(C.white, [0.455, 0.225, 0.37], 0.045);
    rod(C.red, [0.41, 0.218, 0.42], 0.04, 0.07, [Math.PI / 2, 0, 0.5]);
    ball(C.white, [0.38, 0.216, 0.475], [0.04, 0.036, 0.04]);
    for (const t of [0.03, 0.075]) drum(C.white, [0.42 - t * 0.35, 0.3 + t * 0.9, 0.36], 0.045, 0.016).rotation.z = 0.35;
  });
  everyday("stool", "stool", [6.0, 0, 2.3], 0, () => {
    drum(C.wood, [0, 0.43, 0], 0.17, 0.05);
    for (let i = 0; i < 3; i++) rod(C.dark, [Math.cos(i * 2.09) * 0.11, 0.2, Math.sin(i * 2.09) * 0.11], 0.02, 0.36, [Math.sin(i * 2.09) * -0.12, 0, Math.cos(i * 2.09) * 0.12]);
  });
  pantry();
  k.within("fridge", null, () => {
    // It has given up
    ball("#cfe3a0", [6.02, 0.7, 0.33], [0.06, 0.055, 0.06]);
    for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + ring * 0.8 + 0.3, out = [0.075, 0.034][ring];
      const g = new THREE.Group();
      g.position.set(6.0 + Math.cos(a) * out, [0.668, 0.705][ring], 0.33 + Math.sin(a) * out);
      // Outer leaves have slumped onto the shelf
      g.rotation.set(0, -a, ring ? 0.3 - i * 0.2 : -0.22);
      k.root.add(g);
      // One broad, crinkly leaf
      const leaf = new THREE.SphereGeometry(1, 26, 10).scale(ring ? 0.075 : 0.1, 0.012, ring ? 0.07 : 0.098);
      const p = leaf.attributes.position;
      for (let v = 0; v < p.count; v++) {
        const [x, z] = [p.getX(v), p.getZ(v)], edge = Math.hypot(x, z) / 0.1;
        p.setY(v, p.getY(v) + edge * edge * (0.013 * Math.sin(Math.atan2(z, x) * 9 + i) - (ring ? 0 : 0.02)));
      }
      leaf.computeVertexNormals();
      add(leaf, ring ? "#a9cc70" : "#86b052", [0, 0, 0], g);
      ball("#e3efc0", [-0.012, 0.011, 0], [0.06, 0.005, 0.007], g);
    }
    box(C.green, [6.05, 1.3, 0.25], [0.24, 0.1, 0.18], undefined, 0.045);
    for (let i = 0; i < 7; i++) ball("#9cc46f", [5.95 + (i % 4) * 0.05, 1.25, 0.39 + (i % 2) * 0.05], 0.018);
    ball(C.white, [5.62, 1.32, 0.27], 0.08);
  });
  write("evidence?", 0.17, 0.07, [5.62, 1.275, 0.38], [-0.5, 0, 0]);
  write("peas", 0.12, 0.05, [6.05, 1.31, 0.343], [0, 0, 0], k.root, "#dff0c4");
  k.within("bench", null, () => {
    [C.red, C.cream, C.teal, C.yellow, C.pink, C.blue].forEach((c, i) => box(c, [0.35, 0.13 + (i % 3) * 0.075, 2.02 + Math.floor(i / 3) * 0.6 + (i > 2 ? 0.05 : 0)], [0.5, 0.07, 0.32], undefined, 0.03));
    drum("#c98b45", [0.36, 0.32, 2.67], 0.055, 0.022);
    for (let i = 0; i < 4; i++) ball(C.dark, [0.36 + Math.cos(i * 1.7) * 0.028, 0.333, 2.67 + Math.sin(i * 1.7) * 0.028], 0.008);
  });
  k.within("dumbwaiter", null, () => {
    drum(C.blue, [-0.06, 0.07, -0.13], 0.055, 0.1, k.loads[0], 0.045);
    box(C.pink, [-0.05, 0.045, -0.12], [0.2, 0.05, 0.1], k.loads[1], 0.024);
    box(C.pink, [-0.09, 0.08, -0.12], [0.11, 0.07, 0.11], k.loads[1], 0.03);
    drum("#c9553f", [-0.07, 0.065, -0.13], 0.085, 0.09, k.loads[2]);
    drum("#f3cf6b", [-0.07, 0.112, -0.13], 0.074, 0.01, k.loads[2]);
  });
  // Glued to the wall, which does not bend
  write("Small animals only.\nYes, Bruno, this means you.", 0.46, 0.14, [0.004, 0.78, 3.4], [0, Math.PI / 2, 0]).userData.still = true;
  k.within("backdoor", null, () => {
    turned(C.steel, [-0.72, 0, 4.45], [[0, 0], [0.1, 0], [0.135, 0.24], [0.145, 0.245], [0.132, 0.25], [0.122, 0.235], [0.09, 0.02], [0, 0.02]]);
    drum("#8fc0d8", [-0.72, 0.2, 4.45], 0.118, 0.012);
    add(new THREE.TorusGeometry(0.14, 0.008, 6, 24, Math.PI), C.dark, [-0.72, 0.24, 4.45]).rotation.set(0.5, 0.4, 0);
    ball("#9cc7dc", [-0.45, 0.004, 4.42], [0.2, 0.008, 0.13]);
    ball("#d9b48a", [-0.34, 0.03, 4.0], [0.085, 0.025, 0.035]);
    ball(C.red, [-0.37, 0.075, 4.0], [0.055, 0.055, 0.035]);
    for (const z of [3.985, 4.015]) rod("#d9b48a", [-0.275, 0.07, z], 0.006, 0.04, [0, 0, -0.3]);
    // A yellow raincoat and a striped scarf
    for (const z of [4.88, 5.09]) ball(C.metal, [0.075, 1.575, z], 0.02);
    const coat = new THREE.Group();
    coat.position.set(0.1, 1.55, 4.87);
    k.root.add(coat);
    const skirt = add(new THREE.CylinderGeometry(0.075, 0.135, 0.4, 22), C.yellow, [0, -0.27, 0], coat);
    skirt.scale.x = 0.42;
    ball(C.yellow, [0, -0.08, 0], [0.042, 0.055, 0.09], coat);
    add(new THREE.TorusGeometry(0.045, 0.016, 7, 18), "#d9a52f", [0, -0.035, 0], coat).rotation.x = Math.PI / 2;
    add(new THREE.TorusGeometry(0.016, 0.004, 5, 12), C.dark, [-0.02, 0.0, 0], coat);
    for (const s of [-1, 1]) {
      rod(C.yellow, [0.005, -0.23, s * 0.115], 0.03, 0.2, [s * 0.2, 0, 0], coat);
      drum("#d9a52f", [0.005, -0.345, s * 0.139], 0.034, 0.03, coat);
    }
    for (const y of [-0.17, -0.26, -0.35]) ball(C.dark, [0.052, y, 0], [0.008, 0.012, 0.012], coat);
    for (const [z, len, x] of [[5.065, 0.44, 0.1], [5.115, 0.34, 0.115]] as const) for (let i = 0; i < 8; i++)
      box(i % 2 ? C.cream : C.red, [x, 1.55 - (i + 0.5) * (len / 8), z], [0.028, len / 8 + 0.004, 0.062], undefined, 0.011);
    rod(C.red, [0.1, 1.56, 5.09], 0.026, 0.05, [Math.PI / 2, 0, 0]);
    // An umbrella stand you could actually stand an umbrella in
    turned("#d98c6a", [0.25, 0, 5.0], [[0, 0], [0.1, 0], [0.125, 0.5], [0.112, 0.5], [0.088, 0.03], [0, 0.03]]);
    for (const [dx, dz, c, tilt] of [[0.03, 0.03, C.teal, -0.1], [-0.035, -0.03, C.red, 0.1]] as const) {
      const u = new THREE.Group();
      u.position.set(0.25 + dx, 0.06, 5.0 + dz);
      u.rotation.set(tilt, 0, tilt);
      k.root.add(u);
      add(new THREE.CylinderGeometry(0.045, 0.012, 0.42, 10), c, [0, 0.26, 0], u);
      drum(C.trim, [0, 0.4, 0], 0.047, 0.02, u);
      rod(C.dark, [0, 0.55, 0], 0.009, 0.16, [0, 0, 0], u);
      add(new THREE.TorusGeometry(0.032, 0.011, 7, 14, Math.PI), C.dark, [0.032, 0.63, 0], u);
    }
  });
  k.within("island", null, () => {
    for (let i = 0; i < 5; i++) {
      box(C.steel, [0.08, -0.07, -0.18 + i * 0.05], [0.22, 0.01, 0.014], k.part("drawer1"));
      for (let t = -1; t <= 1; t++) box(C.steel, [-0.075, -0.07, -0.18 + i * 0.05 + t * 0.011], [0.1, 0.008, 0.005], k.part("drawer1"));
    }
    // Balls of string, wound
    for (const [x, z, c, d, r] of [[-0.13, -0.12, C.red, "#c65f49", 0.055], [-0.14, 0.02, C.cream, "#d8c8ab", 0.05], [0.14, -0.13, C.teal, "#4a8089", 0.05]] as const) {
      ball(c, [x, -0.035, z], r, k.part("drawer2"));
      for (let i = 0; i < 4; i++) add(new THREE.TorusGeometry(r * 0.985, 0.0045, 5, 22), d, [x, -0.035, z], k.part("drawer2")).rotation.set(i * 0.8, i * 0.9, 0);
      rod(c, [x + r * 1.2, -0.08, z + 0.03], 0.004, 0.06, [Math.PI / 2, 0, 1.1], k.part("drawer2"));
    }
    drum(C.yellow, [0.13, -0.075, 0.2], 0.03, 0.012, k.part("drawer2"));
    for (const s of [-1, 1]) ball(C.ink, [0.13 + s * 0.009, -0.069, 0.2], 0.004, k.part("drawer2"));
    ["Noodle\nHut 1987", "Soup!\n1987", "Pie Man\n1987"].forEach((t, i) => write(t, 0.13, 0.2, [-0.15 + i * 0.14, -0.078 + i * 0.002, -0.12], [-Math.PI / 2, 0, (i - 1) * 0.15], k.part("drawer3"), ["#ffe0a8", "#f6c9c1", "#cfe3d2"][i]));
    for (const [x, z, c] of [[3.65, 2.12, C.red], [3.76, 2.1, "#ef9a3d"], [3.7, 2.21, C.green]] as const) {
      ball(c, [x, 0.935, z], [0.062, 0.058, 0.062]);
      rod(C.dark, [x + 0.004, 0.998, z], 0.005, 0.018, [0, 0, 0.25]);
      if (c !== "#ef9a3d") ball("#6b9a50", [x + 0.022, 1.002, z], [0.02, 0.004, 0.011]).rotation.z = 0.35;
    }
  });

  /** Shelves on three sides. The middle of each shelf front stays clear for clues. */
  function pantry() {
    k.within("pantry", null, () => {
      // Boarded walls and floor
      for (let i = 0; i < 9; i++) box(i % 2 ? "#ead7b4" : "#f1e2c4", [4.0 + i * 0.2, 1.17, -1.495], [0.192, 2.3, 0.03], undefined, 0.01);
      for (let i = 0; i < 7; i++) for (const s of [-1, 1]) box(i % 2 ? "#ead7b4" : "#f1e2c4", [4.8 + s * 0.845, 1.17, -0.27 - i * 0.2], [0.03, 2.3, 0.192], undefined, 0.01);
      for (let i = 0; i < 9; i++) box(i % 2 ? "#c08a5a" : "#cc9865", [4.0 + i * 0.2, 0.004, -0.83], [0.194, 0.014, 1.34], undefined, 0.005);
      // Shelf lips and brackets
      for (const y of [0.55, 1.2, 1.75]) {
        box(C.dark, [4.8, y - 0.008, -1.165], [1.18, 0.062, 0.02], undefined, 0.009);
        for (const x of [4.4, 5.2]) box(C.dark, [x, y - 0.09, -1.4], [0.035, 0.14, 0.16], undefined, 0.014);
        for (const z of [-0.35, -0.95]) box(C.dark, [5.6, y - 0.09, z], [0.12, 0.14, 0.035], undefined, 0.014);
      }
      box("#8c5a34", [4.8, 2.12, -0.95], [1.66, 0.045, 0.045], undefined, 0.018);

      /** Glass jar: what is in it, then a cloth or wooden lid. */
      const jar = (x: number, y: number, z: number, r: number, h: number, fill: string, lid: string, cloth = false) => {
        drum("#dcebe8", [x, y + h * 0.5, z], r, h);
        drum(fill, [x, y + h * 0.42, z], r * 1.03, h * 0.74);
        if (cloth) {
          ball(lid, [x, y + h + 0.008, z], [r * 1.12, 0.022, r * 1.12]);
          drum(lid, [x, y + h - 0.016, z], r * 1.1, 0.028, undefined, r * 1.24);
        } else {
          drum(lid, [x, y + h + 0.012, z], r * 0.98, 0.036);
          ball(lid, [x, y + h + 0.042, z], 0.018);
        }
      };
      const tin = (x: number, y: number, z: number, c: string, band: string, r = 0.052, h = 0.12) => {
        drum("#cfd3d1", [x, y + h / 2, z], r, h);
        drum(c, [x, y + h / 2, z], r * 1.03, h * 0.78);
        drum(band, [x, y + h / 2, z], r * 1.045, h * 0.2);
      };
      const bottle = (x: number, y: number, z: number, c: string, h = 0.24) => {
        drum(c, [x, y + h * 0.32, z], 0.04, h * 0.64);
        ball(c, [x, y + h * 0.64, z], [0.04, 0.03, 0.04]);
        drum(c, [x, y + h * 0.82, z], 0.015, h * 0.32);
        drum(C.card, [x, y + h, z], 0.017, 0.03);
      };
      const [low, mid, high] = [0.578, 1.228, 1.778];

      // Back, middle: jars of dry things, at eye level
      jar(4.12, mid, -1.36, 0.075, 0.24, "#e8c06a", C.wood);
      jar(4.31, mid, -1.38, 0.068, 0.19, "#b5533c", C.wood);
      jar(4.49, mid, -1.36, 0.078, 0.22, "#d98f4e", C.red, true);
      jar(5.09, mid, -1.36, 0.08, 0.21, "#7c5a8c", C.ink, true);
      jar(5.28, mid, -1.38, 0.066, 0.25, "#f0e3c0", C.wood);
      label("PASTA", [4.12, mid + 0.1, -1.36], 0.0773);
      label("BEANS", [4.31, mid + 0.08, -1.38], 0.07, 0.1);
      label("ONIONS", [4.49, mid + 0.09, -1.36], 0.0804);
      label("SECRETS", [5.09, mid + 0.09, -1.36], 0.0824, 0.13);
      label("RICE", [5.28, mid + 0.1, -1.38], 0.068, 0.09);
      for (let i = 0; i < 3; i++) tin(4.68 + i * 0.12, mid, -1.43, [C.teal, C.red, C.yellow][i], C.cream);
      // Back, top: things nobody has needed since 1987
      for (const [x, c, d] of [[4.16, C.red, C.cream], [4.29, C.red, C.cream], [4.225, C.red, C.cream]] as const) tin(x, x === 4.225 ? high + 0.122 : high, -1.36, c, d, 0.055);
      drum(C.metal, [4.62, high + 0.09, -1.36], 0.13, 0.18, undefined, 0.11);
      for (const s of [-1, 1]) add(new THREE.TorusGeometry(0.035, 0.01, 6, 14), C.dark, [4.62 + s * 0.14, high + 0.12, -1.36]);
      ball(C.metal, [4.62, high + 0.185, -1.36], [0.135, 0.03, 0.135]);
      bottle(4.88, high, -1.38, "#6e8f5a");
      bottle(4.98, high, -1.36, "#a8573f", 0.28);
      bottle(5.07, high, -1.39, "#d9b35c", 0.22);
      box(C.card, [5.33, high + 0.09, -1.36], [0.26, 0.18, 0.2], undefined, 0.012);
      write("DO NOT\nOPEN (PIP)", 0.18, 0.076, [5.33, high + 0.1, -1.257], [0, 0, 0]);
      // Back, bottom: heavy things
      // A wheel of cheese, with the start already made
      drum("#c9553f", [4.23, low + 0.055, -1.37], 0.135, 0.11);
      drum("#f3cf6b", [4.23, low + 0.112, -1.37], 0.118, 0.012);
      const wedge = add(new THREE.CylinderGeometry(0.085, 0.085, 0.085, 3), "#f3cf6b", [4.36, low + 0.043, -1.22]);
      wedge.rotation.y = 0.5;
      wedge.scale.z = 0.7;
      for (const [x, y, z] of [[4.385, 0.06, -1.185], [4.345, 0.035, -1.183]]) ball("#d9a93f", [x, low + y, z], 0.011);
      jar(4.52, low, -1.37, 0.085, 0.23, "#c23b45", C.pink, true);
      jar(4.71, low, -1.4, 0.075, 0.2, "#e08a35", C.pink, true);
      label("JAM", [4.52, low + 0.1, -1.37], 0.0876, 0.09);
      label("MORE JAM", [4.71, low + 0.09, -1.4], 0.0773, 0.12);
      for (let i = 0; i < 6; i++) ball(i % 2 ? "#f6dcc0" : "#fbeedd", [5.19 + (i % 3) * 0.075, low + 0.075, -1.4 + Math.floor(i / 3) * 0.09], [0.03, 0.038, 0.03]);
      box("#c9b49a", [5.265, low + 0.028, -1.355], [0.27, 0.05, 0.22], undefined, 0.018);

      // Right side
      for (let i = 0; i < 3; i++) box([C.teal, C.pink, C.yellow][i], [5.52, mid + 0.03 + i * 0.052, -1.0], [0.2, 0.046, 0.26 - i * 0.03], undefined, 0.02);
      jar(5.53, mid, -0.32, 0.07, 0.2, "#8a5a36", C.wood);
      label("COCOA", [5.53, mid + 0.09, -0.32], 0.0722, 0.11, -Math.PI / 2);
      // Basket of apples
      drum("#c79a5e", [5.52, low + 0.055, -0.45], 0.125, 0.11, undefined, 0.1);
      for (const y of [0.03, 0.075, 0.108]) add(new THREE.TorusGeometry(0.108 + y * 0.18, 0.012, 6, 22), "#a87843", [5.52, low + y, -0.45]).rotation.x = Math.PI / 2;
      for (let i = 0; i < 6; i++) ball(i % 3 ? C.red : C.green, [5.52 + Math.cos(i * 1.05) * 0.062, low + 0.13 + (i % 2) * 0.012, -0.45 + Math.sin(i * 1.05) * 0.062], 0.04);
      for (let i = 0; i < 4; i++) tin(5.52, low + (i > 2 ? 0.122 : 0), i > 2 ? -0.86 : -0.75 - i * 0.11, [C.green, C.blue, C.green, C.blue][i], C.white);
      for (let i = 0; i < 3; i++) box(["#e9d9b6", "#cfe0d6", "#f0c9b8"][i], [5.53, high + 0.12, -0.42 - i * 0.1], [0.16, 0.24, 0.075], undefined, 0.02);
      bottle(5.53, high, -0.86, "#7a3f52", 0.3);
      bottle(5.53, high, -1.0, "#6e8f5a", 0.26);

      // Left side
      jar(4.06, low, -1.02, 0.08, 0.2, "#f3e8d0", C.blue, true);
      jar(4.06, high, -1.05, 0.07, 0.18, "#d8a24a", C.green, true);
      drum(C.teal, [4.06, mid + 0.06, -1.12], 0.055, 0.12, undefined, 0.045);

      // Hanging from the rail
      for (const [x, n, c, r] of [[4.2, 6, "#d9a066", 0.046], [5.36, 6, "#f2e6d2", 0.036]] as const) {
        rod("#c7a873", [x, 1.93, -0.95], 0.007, 0.34, [0, 0, 0]);
        for (let i = 0; i < n; i++) {
          const a = i * 2.2;
          ball(c, [x + Math.cos(a) * 0.036, 2.0 - i * 0.062, -0.95 + Math.sin(a) * 0.036], [r, r * 1.1, r]);
        }
      }
      for (const [x, c] of [[4.55, "#7d9b58"], [5.02, "#9a8bb8"]] as const) {
        for (let i = 0; i < 7; i++) {
          const a = i * 0.9;
          const s = rod(i % 3 ? "#86a262" : c, [x + Math.cos(a) * 0.03, 1.96, -0.95 + Math.sin(a) * 0.03], 0.012, 0.18, [Math.sin(a) * 0.22, 0, -Math.cos(a) * 0.22]);
          s.scale.z = 0.7;
        }
        drum(C.red, [x, 2.05, -0.95], 0.02, 0.022);
      }

      // On the floor: flour, potatoes and a barrel
      ball("#efe2c6", [5.3, 0.17, -1.3], [0.185, 0.19, 0.16]);
      drum("#efe2c6", [5.3, 0.33, -1.3], 0.125, 0.1, undefined, 0.15);
      add(new THREE.TorusGeometry(0.125, 0.026, 8, 24), "#e2d1ae", [5.3, 0.385, -1.3]).rotation.x = Math.PI / 2;
      ball(C.white, [5.3, 0.378, -1.3], [0.115, 0.035, 0.115]);
      rod(C.wood, [5.35, 0.45, -1.28], 0.012, 0.12, [0.3, 0, -0.5]);
      label("FLOUR", [5.3, 0.2, -1.325], 0.187, 0.17);
      for (const y of [0.06, 0.15, 0.24]) {
        for (const s of [-1, 1]) {
          box(C.wood, [5.5, y, -0.62 + s * 0.2], [0.3, 0.07, 0.02], undefined, 0.008);
          box(C.wood, [5.5 + s * 0.15, y, -0.62], [0.02, 0.07, 0.42], undefined, 0.008);
        }
      }
      for (let i = 0; i < 11; i++) ball(i % 2 ? "#c79a68" : "#b88753", [5.41 + (i % 3) * 0.088, 0.2 + Math.floor(i / 6) * 0.045, -0.78 + (Math.floor(i / 3) % 4) * 0.105], [0.05, 0.038, 0.042]).rotation.set(i, i * 2, 0);
      ball("#a56a3e", [4.13, 0.25, -1.27], [0.17, 0.235, 0.17]);
      for (const y of [0.1, 0.25, 0.4]) add(new THREE.TorusGeometry(y === 0.25 ? 0.172 : 0.14, 0.013, 6, 28), C.ink, [4.13, y, -1.27]).rotation.x = Math.PI / 2;
      drum("#8c5a34", [4.13, 0.462, -1.27], 0.1, 0.02);
      ball(C.metal, [4.13, 0.17, -1.09], 0.022);

      // Enamel lampshade over the bulb
      const shade = add(new THREE.CylinderGeometry(0.05, 0.17, 0.1, 24, 1, true), C.teal, [4.8, 2.14, -0.75]);
      shade.material = Object.assign((shade.material as THREE.MeshStandardMaterial).clone(), { side: THREE.DoubleSide });
      rod(C.dark, [4.8, 2.26, -0.75], 0.008, 0.14, [0, 0, 0]);
    });
  }
}
