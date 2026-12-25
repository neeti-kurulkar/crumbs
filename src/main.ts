import "@fontsource/grandstander/600.css";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { makeClay } from "./clay";

const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const bubble = document.querySelector<HTMLDivElement>("#bubble")!;
const ask = document.querySelector<HTMLButtonElement>("#ask")!;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.VSMShadowMap;
// Shadows only change when a new pose is struck
renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color("#c9dfe0");

const camera = new THREE.PerspectiveCamera(26, 1, 0.5, 40);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0.62, 0);
controls.enablePan = false;
controls.enableDamping = true;
// Stay in front of the two cutaway walls
controls.minAzimuthAngle = THREE.MathUtils.degToRad(5);
controls.maxAzimuthAngle = THREE.MathUtils.degToRad(85);
controls.minPolarAngle = THREE.MathUtils.degToRad(48);
controls.maxPolarAngle = THREE.MathUtils.degToRad(84);

// Warm key light from over the viewer's shoulder, so both walls stay bright
const sun = new THREE.DirectionalLight("#ffecc9", 2.7);
sun.position.set(2.3, 5.2, 4.4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.radius = 5;
sun.shadow.blurSamples = 10;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
Object.assign(sun.shadow.camera, { left: -3.2, right: 3.2, top: 3.2, bottom: -3.2, near: 1, far: 13 });
const fill = new THREE.DirectionalLight("#ffd9c9", 0.7);
fill.position.set(-1, 2.5, 5);
scene.add(sun, fill, new THREE.HemisphereLight("#ffffff", "#f3d3bb", 2.2));

function resize() {
  const { innerWidth: w, innerHeight: h } = window;
  camera.aspect = w / h;
  // Pull back on narrow screens so the whole room fits
  const dist = 10.2 * Math.max(1, 1.12 / camera.aspect);
  controls.minDistance = dist * 0.3;
  controls.maxDistance = dist * 1.1;
  camera.position.sub(controls.target).setLength(dist).add(controls.target);
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}
camera.position.setFromSphericalCoords(8.6, THREE.MathUtils.degToRad(68), THREE.MathUtils.degToRad(43)).add(controls.target);
addEventListener("resize", resize);
resize();

const gltf = await new GLTFLoader().loadAsync("/old/style-test.glb");
const model = gltf.scene;
const margot = model.getObjectByName("margot")!;
const isMargot = new Set<THREE.Object3D>();
margot.traverse((o) => isMargot.add(o));

const seen = new Set<string>();
model.traverse((o) => {
  if (!(o instanceof THREE.Mesh)) return;
  o.castShadow = o.receiveShadow = true;
  const m = o.material as THREE.MeshStandardMaterial;
  if (seen.has(m.uuid)) return;
  seen.add(m.uuid);
  if (m.name === "flame") {
    m.emissive.set("#ff9d1c");
    m.emissiveIntensity = 0.7;
  } else if (m.name === "glint") {
    m.emissive.set("#ffffff");
  } else if (m.name !== "eye" && m.name !== "pearl") {
    makeClay(m, isMargot.has(o) ? 1.3 : 0.7);
  }
});
scene.add(model);

const head = model.getObjectByName("margot_head")!;
const wings = [model.getObjectByName("margot_wing_L")!, model.getObjectByName("margot_wing_R")!];
const groundY = margot.position.y;
const facing = 0.62;
margot.rotation.y = facing;

const lines = [
  "I refuse to discuss dessert with someone holding a notebook.",
  "Crumbs? On my beak? That is face powder.",
  "Do you have any idea what these pearls cost?",
];
let line = 0;
let poked = -10;
const clock = new THREE.Timer();

function question() {
  bubble.textContent = lines[line++ % lines.length];
  bubble.classList.add("on");
  poked = clock.getElapsed();
}
ask.addEventListener("click", question);

const pointer = new THREE.Vector2(0, 0);
const ray = new THREE.Raycaster();
let down = { x: 0, y: 0 };
const setPointer = (e: PointerEvent) => pointer.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
const overMargot = () => {
  ray.setFromCamera(pointer, camera);
  return isMargot.has(ray.intersectObject(model, true)[0]?.object);
};
addEventListener("pointermove", (e) => {
  setPointer(e);
  if (!e.buttons) renderer.domElement.style.cursor = overMargot() ? "pointer" : "grab";
});
renderer.domElement.addEventListener("pointerdown", (e) => (down = { x: e.clientX, y: e.clientY }));
renderer.domElement.addEventListener("pointerup", (e) => {
  setPointer(e);
  if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6 && overMargot()) question();
});

const look = { yaw: 0, pitch: 0 };
const anchor = new THREE.Vector3();

/** One stop-motion pose. */
function pose(t: number) {
  const since = t - poked;
  // Glance towards the pointer, or away in disdain just after a question
  const local = margot.worldToLocal(camera.position.clone());
  const toCamera = Math.atan2(local.x, local.z);
  const snub = since > 0.5 && since < 3.2;
  const yaw = snub ? toCamera - 0.75 : toCamera * 0.6 + pointer.x * 0.5;
  const pitch = snub ? -0.2 : -pointer.y * 0.16;
  look.yaw += (THREE.MathUtils.clamp(yaw, -0.9, 0.9) - look.yaw) * 0.32;
  look.pitch += (pitch - look.pitch) * 0.32;
  const wobble = calm ? 0 : 1;
  head.rotation.set(look.pitch, look.yaw, Math.sin(t * 1.3) * 0.03 * wobble);

  const breath = Math.sin(t * 2.4) * 0.012 * wobble;
  const hop = !calm && since < 0.5 ? Math.sin((since / 0.5) * Math.PI) : 0;
  const land = !calm && since >= 0.5 && since < 0.75 ? 0.09 : 0;
  margot.position.y = groundY + hop * 0.13;
  margot.scale.set(1 - breath * 0.6 + land - hop * 0.04, 1 + breath - land + hop * 0.07, 1 - breath * 0.6 + land - hop * 0.04);
  const flap = hop * 0.9 + (0.03 + breath) * wobble;
  wings[0].rotation.z = flap;
  wings[1].rotation.z = -flap;
}

const STEP = 1 / 12;
let nextPose = 0;
renderer.setAnimationLoop(() => {
  clock.update();
  const t = clock.getElapsed();
  if (t >= nextPose) {
    pose(t);
    renderer.shadowMap.needsUpdate = true;
    nextPose = t + STEP;
  }
  controls.update();
  if (t - poked > 4.5) bubble.classList.remove("on");
  anchor.set(0, 1.22, 0).applyMatrix4(margot.matrixWorld).project(camera);
  const half = bubble.offsetWidth / 2 + 10;
  const x = THREE.MathUtils.clamp(((anchor.x + 1) / 2) * innerWidth, half, innerWidth - half);
  const y = Math.max(((1 - anchor.y) / 2) * innerHeight, bubble.offsetHeight + 10);
  bubble.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
  renderer.render(scene, camera);
});
