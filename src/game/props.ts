import { asset } from "../asset";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { sign, wrap } from "../inside/furnish";

const CHINA = "#4f9aa3", PINK = "#f58fae", INK = "#3a2219";
type Vec = [number, number, number];

/** The things a case leaves lying about. Built round their own origin, facing +z unless noted. */
export function clueModel(id: string): THREE.Group {
  const g = new THREE.Group();
  const put = (geo: THREE.BufferGeometry, color: string, at: Vec, turn: Vec = [0, 0, 0], rough = 0.85) => {
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: rough }));
    m.position.set(...at);
    m.rotation.set(...turn);
    m.receiveShadow = true;
    g.add(m);
    return m;
  };
  const ball = (c: string, at: Vec, r: Vec, turn: Vec = [0, 0, 0]) => put(new THREE.SphereGeometry(1, 18, 12).scale(...r), c, at, turn);
  const flat = (c: string, at: Vec, r: number, h: number) => put(new THREE.CylinderGeometry(r, r, h, 36), c, at);

  /** An unseen patch that takes taps, for things with gaps in the middle. */
  const pad = (w: number, d: number, at: Vec) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ visible: false }));
    m.position.set(...at);
    m.rotation.x = -Math.PI / 2;
    g.add(m);
  };

  switch (id) {
    case "ring": {
      // Dust everywhere except where the teapot stood
      const dust = new THREE.Shape();
      for (let i = 0; i <= 48; i++) {
        const a = (i / 48) * Math.PI * 2, r = 0.155 + Math.sin(i * 2.3) * 0.007;
        i ? dust.lineTo(Math.cos(a) * r * 1.25, Math.sin(a) * r * 0.86) : dust.moveTo(r * 1.25, 0);
      }
      dust.holes.push(new THREE.Path().absarc(0, 0, 0.082, 0, Math.PI * 2, true));
      put(new THREE.ShapeGeometry(dust, 24), "#d9cbb4", [0, -0.027, 0], [-Math.PI / 2, 0, 0]);
      pad(0.36, 0.24, [0, -0.02, 0]);
      break;
    }
    case "flour": {
      // Bread board, then a soft drift of flour over it and out to the edge of the counter
      put(new RoundedBoxGeometry(0.76, 0.022, 0.5, 2, 0.01), "#b9794a", [0, -0.034, 0.02]);
      const c = Object.assign(document.createElement("canvas"), { width: 512, height: 360 });
      const x = c.getContext("2d")!;
      const drift = (px: number, py: number, r: number, a: number) => {
        const f = x.createRadialGradient(px, py, 0, px, py, r);
        f.addColorStop(0, `rgba(255,253,247,${a})`);
        f.addColorStop(0.55, `rgba(255,253,247,${a * 0.85})`);
        f.addColorStop(1, "rgba(255,253,247,0)");
        x.fillStyle = f;
        x.fillRect(px - r, py - r, r * 2, r * 2);
      };
      for (let i = 0; i < 90; i++) drift(256 + Math.cos(i * 2.4) * 200 * Math.sqrt(i / 90), 180 + Math.sin(i * 2.4) * 128 * Math.sqrt(i / 90), 44 + (i % 5) * 9, 0.75);
      for (let i = 0; i < 260; i++) drift(256 + Math.cos(i * 1.7) * (170 + ((i * 37) % 80)), 180 + Math.sin(i * 1.7) * (110 + ((i * 53) % 62)), 2 + (i % 4), 0.9);
      const map = new THREE.CanvasTexture(c);
      map.colorSpace = THREE.SRGBColorSpace;
      const dusting = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.6), new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 1, emissive: "#ffffff", emissiveMap: map, emissiveIntensity: 0.1 }));
      dusting.position.set(0, -0.019, 0.02);
      dusting.rotation.x = -Math.PI / 2;
      dusting.receiveShadow = true;
      g.add(dusting);
      // A sieve, put down after the job was done
      put(new THREE.TorusGeometry(0.085, 0.013, 8, 28), "#cdd4d4", [-0.24, 0.0, -0.17], [Math.PI / 2, 0, 0]);
      flat("#e4e8e6", [-0.24, -0.018, -0.17], 0.08, 0.008);
      put(new THREE.CapsuleGeometry(0.011, 0.12, 4, 8), "#b9794a", [-0.1, 0.0, -0.17], [0, 0, Math.PI / 2]);
      break;
    }
    case "poster": {
      // Hangs on the front wall, so it faces -z
      const p = sign("FILM NIGHT\nupstairs at nine\nTHE GOOSE WHO\nWENT TOO FAR\npopcorn for everybody", 0.36, 0.42, "#f9d98a");
      p.position.set(0, 0.14, -0.028);
      p.rotation.set(0, Math.PI, 0.03);
      g.add(p);
      ball("#e0628c", [0, 0.335, -0.036], [0.014, 0.014, 0.01]);
      break;
    }
    case "clock-face": {
      // Twenty to three. Faces -x
      const face = new THREE.Group();
      face.rotation.y = -Math.PI / 2;
      face.position.set(-0.016, 0, 0.01);
      const hand = (len: number, w: number, clock: number) => {
        const h = new THREE.Mesh(new THREE.BoxGeometry(w, len, 0.012).translate(0, len / 2 - 0.018, 0), new THREE.MeshStandardMaterial({ color: INK, roughness: 0.8 }));
        h.rotation.z = -clock * Math.PI * 2;
        face.add(h);
      };
      hand(0.115, 0.026, (2 + 40 / 60) / 12);
      hand(0.165, 0.018, 40 / 60);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.2, 24), new THREE.MeshBasicMaterial({ visible: false }));
      disc.position.z = 0.012;
      face.add(disc);
      // Where the teapot caught it
      for (const [x, y, len, tilt] of [[-0.13, -0.262, 0.15, 0.22], [-0.1, -0.282, 0.09, 0.3], [-0.17, -0.247, 0.06, 0.1]]) {
        const s = new THREE.Mesh(new THREE.CapsuleGeometry(0.0055, len, 3, 8), new THREE.MeshStandardMaterial({ color: CHINA, roughness: 0.6 }));
        s.position.set(x, y, 0.0);
        s.rotation.z = Math.PI / 2 + tilt;
        face.add(s);
      }
      g.add(face);
      break;
    }
    case "splash": {
      const wet = (x: number, z: number, rx: number, rz: number) => put(new THREE.SphereGeometry(1, 24, 8).scale(rx, 0.006, rz), "#6b3f24", [x, -0.044, z], [0, 0, 0], 0.22);
      wet(0, 0, 0.13, 0.17);
      wet(-0.1, 0.13, 0.07, 0.08);
      wet(0.07, -0.17, 0.05, 0.06);
      for (const [x, z, s] of [[-0.2, 0.08, 0.018], [-0.17, -0.12, 0.024], [0.03, 0.24, 0.02], [-0.05, -0.25, 0.013]]) wet(x, z, s, s * 1.2);
      // Broken pieces of the good teapot, some lying on others
      [[0.0, 0.04, 0.05, 0.4], [-0.07, -0.05, 0.04, 1.9], [0.075, -0.07, 0.036, 3.1], [-0.1, 0.09, 0.042, 4.2], [0.06, 0.13, 0.03, 5.4], [-0.17, 0.0, 0.028, 0.9], [-0.02, -0.15, 0.034, 2.5]].forEach(([x, z, s, a], i) => {
        const chip = new THREE.Shape([[-s, -s * 0.5], [s * 0.35, -s * 0.8], [s, s * 0.1], [s * 0.2, s * 0.75], [-s * 0.55, s * 0.6]].map(([u, v]) => new THREE.Vector2(u, v)));
        put(new THREE.ExtrudeGeometry(chip, { depth: 0.007, bevelEnabled: true, bevelSize: 0.0022, bevelThickness: 0.0022, bevelSegments: 2 }), i % 3 === 1 ? "#6fb4bb" : CHINA, [x, -0.036 + (i % 2) * 0.004, z], [-Math.PI / 2 + 0.16 * (i % 3) - 0.12, 0.14 * (i % 2), a], 0.35);
      });
      pad(0.4, 0.5, [-0.03, -0.034, 0]);
      break;
    }
    case "photo": {
      const c = Object.assign(document.createElement("canvas"), { width: 512, height: 480 });
      const x = c.getContext("2d")!;
      x.fillStyle = "#fffdf6";
      x.fillRect(0, 0, 512, 480);
      x.fillStyle = "#3a2219";
      x.font = "600 46px Grandstander";
      x.fillText("Film night!", 34, 452);
      const map = new THREE.CanvasTexture(c);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 4;
      const img = new Image();
      img.onload = () => {
        x.drawImage(img, 26, 26, 460, 345);
        map.needsUpdate = true;
      };
      img.src = asset("photos/film-night.jpg");
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.253), new THREE.MeshStandardMaterial({ map, roughness: 0.6 }));
      m.position.set(-0.1, 0.1, -0.034);
      m.rotation.z = 0.05;
      m.receiveShadow = true;
      g.add(m);
      ball("#5f9ea8", [-0.105, 0.215, -0.022], [0.022, 0.022, 0.013]);
      break;
    }
    case "smudge": {
      // Spilled tea, with one hurried swipe through it. No telling what did the swiping
      const W = 768, H = 512;
      const c = Object.assign(document.createElement("canvas"), { width: W, height: H });
      const x = c.getContext("2d")!;
      // The swipe runs up and to the right in a shallow curve
      const swipe = (t: number) => [205 + 390 * t, 352 - 190 * t - 62 * Math.sin(Math.PI * t)] as const;
      const nearest = (px: number, py: number) => {
        let best = { d: 1e9, t: 0, side: 0 };
        for (let i = 0; i <= 24; i++) {
          const t = i / 24, [a, b] = swipe(t), d = Math.hypot(px - a, py - b);
          if (d < best.d) best = { d, t, side: Math.sign(py - b) * d };
        }
        return best;
      };
      let seed = 5;
      const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < 9500; i++) {
        const a = rand() * Math.PI * 2, r = Math.sqrt(rand());
        const edge = 1 + 0.12 * Math.sin(a * 5) + 0.08 * Math.sin(a * 9 + 1);
        // Most of it in one heap, with stray leaves further out
        const far = i % 9 === 0 ? 1.32 : 1;
        const px = 396 + Math.cos(a) * r * 268 * edge * far, py = 254 + Math.sin(a) * r * 186 * edge * far;
        const { d, t, side } = nearest(px, py);
        const wide = 74 + 9 * Math.sin(t * 13);
        // Swept clean, apart from thin streaks dragged along with it
        const streak = Math.sin(side * 0.23 + Math.sin(t * 5) * 0.6) > 0.86;
        const swept = d < wide;
        if (swept && !(streak && rand() < 0.5) && rand() > 0.02) continue;
        const [a0, b0] = swipe(Math.max(0, t - 0.04)), [a1, b1] = swipe(Math.min(1, t + 0.04));
        x.save();
        x.translate(px, py);
        x.rotate(swept ? Math.atan2(b1 - b0, a1 - a0) + (rand() - 0.5) * 0.25 : rand() * 3.1);
        x.fillStyle = ["#3b2a1c", "#4a3522", "#2c2017", "#5a4a2a"][i % 4];
        x.fillRect(-4 - rand() * 3, -1.4, 8 + rand() * 6, 2.8);
        x.restore();
      }
      // What the swipe pushed along ends up in a ridge
      for (let i = 0; i < 900; i++) {
        const [ex, ey] = swipe(1), a = -1.35 + rand() * 1.9, r = 66 + rand() * 30;
        x.save();
        x.translate(ex + Math.cos(a) * r, ey + Math.sin(a) * r);
        x.rotate(rand() * 3.1);
        x.fillStyle = ["#3b2a1c", "#2c2017"][i % 2];
        x.fillRect(-5, -1.4, 10, 2.8);
        x.restore();
      }
      const map = new THREE.CanvasTexture(c);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 8;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.48), new THREE.MeshStandardMaterial({ map, alphaTest: 0.35, roughness: 1 }));
      m.position.set(-0.02, -0.0305, 0.05);
      m.rotation.x = -Math.PI / 2;
      m.receiveShadow = true;
      g.add(m);
      // The caddy it came from, on its side
      const tin = new THREE.Group();
      tin.position.set(-0.27, 0.02, -0.14);
      tin.rotation.set(Math.PI / 2, 0, -1.0);
      const side = (geo: THREE.BufferGeometry, color: string, y: number) => {
        const t = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.5, side: THREE.DoubleSide }));
        t.position.y = y;
        t.castShadow = t.receiveShadow = true;
        tin.add(t);
      };
      side(new THREE.CylinderGeometry(0.058, 0.058, 0.13, 26, 1, true), "#7fae5e", 0);
      side(new THREE.CylinderGeometry(0.0595, 0.0595, 0.045, 26, 1, true), "#fff3dc", 0);
      side(new THREE.CircleGeometry(0.058, 26).rotateX(Math.PI / 2), "#6b9a50", -0.065);
      g.add(tin);
      const label = sign("TEA", 0.07, 0.034);
      wrap(label, 0.0605);
      tin.add(label);
      put(new THREE.CylinderGeometry(0.061, 0.061, 0.02, 26), "#6b9a50", [0.33, -0.03, -0.17]);
      pad(0.66, 0.44, [-0.02, -0.027, 0.05]);
      break;
    }
    case "chips": {
      [[0, 0, 0.032, 0.5], [0.085, 0.05, 0.022, 2.2]].forEach(([x, z, s, a], i) => {
        const chip = new THREE.Shape([[-s, -s * 0.5], [s * 0.35, -s * 0.8], [s, s * 0.1], [s * 0.2, s * 0.75], [-s * 0.55, s * 0.6]].map(([u, v]) => new THREE.Vector2(u, v)));
        put(new THREE.ExtrudeGeometry(chip, { depth: 0.008, bevelEnabled: true, bevelSize: 0.0022, bevelThickness: 0.0022, bevelSegments: 2 }), CHINA, [x, -0.044, z], [-Math.PI / 2 + 0.1 * i, 0.08, a], 0.35);
      });
      pad(0.22, 0.16, [0.04, -0.03, 0.02]);
      break;
    }
    case "shard": {
      const s = 0.026;
      const chip = new THREE.Shape([[-s, -s * 0.6], [s * 0.4, -s * 0.8], [s, s * 0.2], [0, s * 0.8]].map(([u, v]) => new THREE.Vector2(u, v)));
      put(new THREE.ExtrudeGeometry(chip, { depth: 0.008, bevelEnabled: true, bevelSize: 0.0022, bevelThickness: 0.0022, bevelSegments: 2 }), CHINA, [0.05, -0.135, -0.12], [-Math.PI / 2, 0, 0.6], 0.35);
      put(new THREE.CylinderGeometry(0.024, 0.024, 0.008, 22), "#e2604a", [-0.03, -0.134, -0.13]);
      for (const d of [-0.007, 0.007]) put(new THREE.CylinderGeometry(0.003, 0.003, 0.01, 8), INK, [-0.03 + d, -0.133, -0.13]);
      pad(0.18, 0.12, [0.01, -0.12, -0.13]);
      break;
    }
    case "kettle": {
      const steel = "#d8645a", y0 = -0.03;
      put(new THREE.LatheGeometry([[0, 0], [0.115, 0], [0.135, 0.02], [0.138, 0.08], [0.11, 0.145], [0.06, 0.172], [0, 0.176]].map(([r, y]) => new THREE.Vector2(r, y)), 34), steel, [-0.04, y0, -0.02], [0, 0, 0], 0.45);
      put(new THREE.TorusGeometry(0.1, 0.013, 9, 26, Math.PI), INK, [-0.04, y0 + 0.15, -0.02]);
      ball(INK, [-0.04, y0 + 0.19, -0.02], [0.018, 0.016, 0.018]);
      const pour = new THREE.CatmullRomCurve3([[0.06, y0 + 0.06, 0.03], [0.12, y0 + 0.09, 0.06], [0.15, y0 + 0.155, 0.075]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
      const snout = put(new THREE.TubeGeometry(pour, 12, 0.021, 14), steel, [0, 0, 0], [0, 0, 0], 0.45);
      (snout.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
      ball(steel, [0.05, y0 + 0.055, 0.025], [0.035, 0.035, 0.035]);
      put(new THREE.TorusGeometry(0.021, 0.005, 7, 16), "#f2c14e", [0.15, y0 + 0.155, 0.075], [1.2, 0.35, 0], 0.5);
      put(new THREE.TorusGeometry(0.137, 0.006, 7, 34), "#f2c14e", [-0.04, y0 + 0.055, -0.02], [Math.PI / 2, 0, 0], 0.5);
      break;
    }
    case "bowls": {
      const pop = (x: number, y: number, z: number) => {
        const bits: THREE.BufferGeometry[] = [];
        for (let i = 0; i < 26; i++) {
          const a = i * 2.4, r = 0.062 * Math.sqrt(i / 26);
          for (const [dx, dy, dz] of [[0, 0, 0], [0.008, 0.006, 0.003], [-0.006, 0.005, 0.007]])
            bits.push(new THREE.SphereGeometry(0.0095, 7, 5).translate(x + Math.cos(a) * r + dx, y + 0.02 * (1 - i / 26) + (i % 3) * 0.005 + dy, z + Math.sin(a) * r + dz));
        }
        put(mergeGeometries(bits), "#fff3cf", [0, 0, 0]);
      };
      const shape = [[0, 0], [0.04, 0], [0.078, 0.05], [0.07, 0.05], [0.036, 0.01], [0, 0.01]].map(([r, y]) => new THREE.Vector2(r, y));
      const bowl = (c: string, x: number, y: number, z: number, tilt = 0) => {
        const m = put(new THREE.LatheGeometry(shape, 26), c, [x, y, z], [tilt, 0, 0]);
        (m.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
      };
      // Four empty and stacked, two still full
      ["#8fb8d8", "#f0b7ae", "#7fae5e", "#f2c14e"].forEach((c, i) => bowl(c, -0.17, -0.055 + i * 0.019, 0.02, i === 3 ? 0.06 : 0));
      for (const [x, z, c] of [[0.02, 0.06, "#e07a5f"], [0.19, 0.02, "#fffaf0"]] as const) {
        bowl(c, x, -0.055, z);
        pop(x, -0.018, z);
      }
      for (const [x, z] of [[-0.08, 0.11], [-0.05, 0.14], [0.1, 0.14]]) ball("#fff3cf", [x, -0.048, z], [0.011, 0.009, 0.01]);
      pad(0.52, 0.26, [0.01, 0.0, 0.03]);
      break;
    }
    case "candles": {
      flat("#8fb8d8", [0, -0.05, 0], 0.13, 0.012);
      [[-0.055, 0.0, 0.05, "#fff3dc"], [0.045, 0.045, 0.032, "#f0b7ae"], [0.04, -0.05, 0.065, "#fff3dc"]].forEach(([x, z, h, c]) => {
        const [px, pz, ph] = [+x, +z, +h];
        put(new THREE.CylinderGeometry(0.02, 0.024, ph, 16), String(c), [px, -0.044 + ph / 2, pz]);
        // Wax that ran down and set
        for (let i = 0; i < 4; i++) ball(String(c), [px + Math.cos(i * 1.7) * 0.022, -0.04 + (i % 2) * 0.008, pz + Math.sin(i * 1.7) * 0.022], [0.012, 0.007 + (i % 3) * 0.004, 0.012]);
        put(new THREE.CapsuleGeometry(0.0022, 0.01, 3, 6), INK, [px, -0.038 + ph, pz], [0.4, 0, 0.3]);
      });
      put(new RoundedBoxGeometry(0.085, 0.026, 0.055, 2, 0.004), "#c65f49", [0.19, -0.042, 0.07], [0, 0.4, 0]);
      const m = sign("MATCHES", 0.07, 0.034, "#f2c14e");
      m.position.set(0.19, -0.0275, 0.07);
      m.rotation.set(-Math.PI / 2, 0, 0.4);
      g.add(m);
      put(new THREE.CylinderGeometry(0.0022, 0.0022, 0.05, 6), "#e8cfa0", [0.12, -0.05, 0.12], [Math.PI / 2, 0, 0.8]);
      pad(0.4, 0.3, [0.05, -0.02, 0.02]);
      break;
    }
    case "box": {
      // Lying on its back with one corner gone. The bite is not subtle
      const w = 0.11, h = 0.16;
      const card = new THREE.Shape();
      card.moveTo(-w, -h);
      card.lineTo(w, -h);
      card.lineTo(w, h * 0.15);
      card.absarc(w - 0.012, h * 0.42, 0.036, -Math.PI / 2 + 0.2, Math.PI - 0.5, true);
      card.absarc(w - 0.065, h * 0.66, 0.036, -0.5, Math.PI - 0.3, true);
      card.lineTo(-w * 0.1, h);
      card.lineTo(-w, h);
      put(new THREE.ExtrudeGeometry(card, { depth: 0.055, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 1 }), "#f2c14e", [0, -0.055, 0], [-Math.PI / 2, 0, 0.35]);
      const front = sign("GOAT-MEAL", 0.17, 0.06, "#e2604a");
      front.position.set(-0.012, 0.0035, 0.035);
      front.rotation.set(-Math.PI / 2, 0, 0.35);
      g.add(front);
      for (const [x, z] of [[0.16, -0.05], [0.19, 0.01], [0.13, -0.13], [0.2, -0.1]]) ball("#d9a35a", [x, -0.05, z], [0.012, 0.006, 0.012]);
      break;
    }
    case "napkins": {
      // Fanned out, so every crisp corner shows
      ["#ffffff", "#f7b9b0", "#ffffff", "#a9d0e6", "#ffffff", "#f6d98a"].forEach((c, i) => {
        const n = new THREE.Group();
        n.position.set(-0.005, -0.031 + i * 0.0042, 0.085);
        n.rotation.y = 0.95 - i * 0.38;
        g.add(n);
        const square = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.0034, 0.15).translate(0, 0, -0.085), new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 }));
        square.castShadow = square.receiveShadow = true;
        n.add(square);
        // Embossed border, to make the whole edge easy to read
        for (const [w, d, x, z] of [[0.083, 0.003, 0, -0.149], [0.003, 0.118, -0.041, -0.09], [0.003, 0.118, 0.041, -0.09]]) {
          const line = new THREE.Mesh(new THREE.BoxGeometry(w, 0.0012, d), new THREE.MeshStandardMaterial({ color: c === "#ffffff" ? "#e07a5f" : "#ffffff", roughness: 0.95 }));
          line.position.set(x, 0.002, z);
          n.add(line);
        }
      });
      pad(0.36, 0.24, [0, 0.002, 0.0]);
      break;
    }
    case "tray":
    case "mugs": {
      // A tray laid for six
      const at: Vec = [0.23, -0.022, 0.06];
      put(new RoundedBoxGeometry(0.42, 0.016, 0.29, 2, 0.008), "#d9b36a", [at[0], at[1], at[2]]);
      for (const s of [-1, 1]) put(new THREE.TorusGeometry(0.035, 0.007, 6, 16, Math.PI), "#b9794a", [at[0] + s * 0.205, at[1] + 0.006, at[2]], [0, Math.PI / 2, 0]);
      ["#e07a5f", "#8fb8d8", "#f2c14e", "#7fae5e", "#f0b7ae", "#fffaf0"].forEach((c, i) => {
        const [x, z] = [at[0] + ((i % 3) - 1) * 0.122, at[2] + (i < 3 ? -0.062 : 0.068)];
        const cup = put(new THREE.LatheGeometry([[0, 0], [0.034, 0], [0.041, 0.075], [0.036, 0.075], [0.03, 0.01], [0, 0.01]].map(([r, y]) => new THREE.Vector2(r, y)), 22), c, [x, at[1] + 0.009, z]);
        (cup.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
        put(new THREE.TorusGeometry(0.019, 0.006, 6, 14), c, [x + 0.047, at[1] + 0.046, z]);
        if (id === "mugs") put(new RoundedBoxGeometry(0.028, 0.026, 0.028, 2, 0.009), i % 2 ? "#ffd9df" : "#ffffff", [x, at[1] + 0.056, z], [0.3, i, 0.2]);
      });
      pad(0.44, 0.3, [at[0], at[1] + 0.03, at[2]]);
      break;
    }
    case "apron": {
      // Bruno's other apron, slumped in the drum. Faces -z
      const c = Object.assign(document.createElement("canvas"), { width: 256, height: 300 });
      const x = c.getContext("2d")!;
      x.fillStyle = "#f6ebd2";
      x.fillRect(0, 0, 256, 300);
      const blot = (px: number, py: number, r: number, a: number) => {
        x.fillStyle = `rgba(107,63,36,${a})`;
        x.beginPath();
        x.ellipse(px, py, r, r * 1.15, 0.3, 0, Math.PI * 2);
        x.fill();
      };
      for (const [px, py, r] of [[118, 112, 52], [150, 140, 40], [92, 146, 34], [126, 176, 30], [70, 100, 13], [186, 112, 11], [172, 194, 9], [132, 216, 12]]) blot(px, py, r, 0.88);
      x.fillStyle = "#d97b6c";
      x.beginPath();
      x.roundRect(84, 214, 88, 56, 16);
      x.fill();
      const map = new THREE.CanvasTexture(c);
      map.colorSpace = THREE.SRGBColorSpace;
      const cloth = new THREE.PlaneGeometry(0.27, 0.3, 26, 30), p = cloth.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const [u, v] = [p.getX(i) / 0.135, p.getY(i) / 0.15];
        const narrow = v > 0.25 ? 1 - Math.min(1, (v - 0.25) / 0.2) * 0.42 : 1;
        p.setXYZ(i, p.getX(i) * narrow, p.getY(i) * 0.92, Math.sin(u * 7 + v * 2) * 0.009 + Math.sin(v * 6) * 0.008 - u * u * 0.03);
      }
      cloth.computeVertexNormals();
      const m = new THREE.Mesh(cloth, new THREE.MeshStandardMaterial({ map, roughness: 0.95, side: THREE.DoubleSide }));
      m.position.set(0.0, 0.088, -0.05);
      m.rotation.set(0.32, Math.PI, 0.1);
      m.scale.setScalar(1.12);
      g.add(m);
      // Neck strap, flopped forward
      const strap = new THREE.CatmullRomCurve3([[0.075, 0.23, 0.0], [0.09, 0.27, -0.03], [0.0, 0.26, -0.075], [-0.07, 0.225, -0.05], [-0.06, 0.215, -0.02]].map(([u, v, w]) => new THREE.Vector3(u, v, w)));
      put(new THREE.TubeGeometry(strap, 20, 0.008, 7), "#f6ebd2", [0, 0, 0]);
      break;
    }
    case "spout": {
      const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, -0.06, 0), new THREE.Vector3(-0.01, 0.0, 0.015), new THREE.Vector3(0.0, 0.05, 0.04), new THREE.Vector3(0.025, 0.08, 0.065)]);
      const t = put(new THREE.TubeGeometry(curve, 14, 0.023, 12), CHINA, [0, 0, 0], [0, 0, 0], 0.45);
      (t.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
      put(new THREE.TorusGeometry(0.023, 0.006, 7, 16), CHINA, [0.025, 0.08, 0.065], [0.85, 0.5, 0], 0.45);
      put(new THREE.CircleGeometry(0.02, 16), "#6b3f24", [0.024, 0.078, 0.064], [-0.72, 0.4, 0], 0.4);
      break;
    }
    case "leaflet": {
      const page = new THREE.Shape([[-0.12, -0.15], [0.12, -0.15], [0.12, 0.02]].map(([x, y]) => new THREE.Vector2(x, y)));
      // Colin's work
      for (const [x, y, r] of [[0.11, 0.05, 0.032], [0.075, 0.085, 0.034], [0.03, 0.11, 0.034]]) page.absarc(x, y, r, -Math.PI / 2 + 0.3, Math.PI + 0.35, true);
      page.lineTo(-0.02, 0.15);
      page.lineTo(-0.12, 0.15);
      put(new THREE.ShapeGeometry(page), "#fffaf0", [0, -0.046, 0], [-Math.PI / 2, 0, -Math.PI / 2]);
      const words = sign("MENDING\nCHINA\nAT HOME", 0.2, 0.12);
      words.position.set(-0.052, -0.043, 0);
      words.rotation.set(-Math.PI / 2, 0, -Math.PI / 2);
      g.add(words);
      break;
    }
    case "feather": {
      const vane = new THREE.Shape();
      const n = 34;
      // Down one side with a couple of splits, and back up the other
      for (let i = 0; i <= n * 2; i++) {
        const t = i <= n ? i / n : 2 - i / n, side = i <= n ? 1 : -1;
        const split = side > 0 && (i === 11 || i === 21) ? 0.4 : side < 0 && i === 50 ? 0.45 : 1;
        const x = -0.055 + t * 0.15, y = side * Math.sin(Math.PI * Math.pow(t, 0.8)) * 0.03 * split;
        i ? vane.lineTo(x, y) : vane.moveTo(x, y);
      }
      put(new THREE.ExtrudeGeometry(vane, { depth: 0.002, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.0015, bevelSegments: 1 }), PINK, [0, -0.042, 0], [-Math.PI / 2, 0.06, 0.5]);
      const quill = put(new THREE.CapsuleGeometry(0.0026, 0.19, 3, 6), "#fbdbe4", [0, -0.036, 0], [Math.PI / 2, 0, 0]);
      quill.rotation.set(0, 0.5, Math.PI / 2 - 0.06);
      pad(0.2, 0.09, [0, -0.032, 0]);
      break;
    }
    case "puddle": {
      const wet = (x: number, z: number, rx: number, rz: number) => put(new THREE.SphereGeometry(1, 26, 8).scale(rx, 0.007, rz), "#9ccbe4", [x, -0.043, z], [0, 0, 0], 0.08);
      wet(0, 0, 0.17, 0.12);
      wet(0.13, 0.05, 0.08, 0.06);
      wet(-0.17, 0.07, 0.045, 0.035);
      wet(0.23, -0.05, 0.022, 0.018);
      break;
    }
  }
  g.userData.evidence = id;
  return g;
}
