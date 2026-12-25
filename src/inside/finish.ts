import * as THREE from "three";

/** Every modelled piece of the room, in a steady order. */
function pieces(root: THREE.Object3D) {
  const out: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[] = [];
  root.traverse((o) => {
    if (o instanceof THREE.Mesh && !o.material.map) out.push(o);
  });
  return out;
}
/** Printed things. They keep their own shape, but have to bend along with whatever they are stuck to. */
function labels(root: THREE.Object3D) {
  const out: THREE.Mesh[] = [];
  root.traverse((o) => {
    if (o instanceof THREE.Mesh && o.material.map && !o.userData.still) out.push(o);
  });
  return out;
}
function labelPoints(root: THREE.Object3D) {
  const at: number[] = [], p = new THREE.Vector3();
  for (const m of labels(root)) {
    const a = m.geometry.attributes.position;
    for (let i = 0; i < a.count; i++) at.push(...p.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld).toArray().map((v) => +v.toFixed(4)));
  }
  return at;
}
const isOpenable = (o: THREE.Object3D | null): boolean => !!o && (!!(o.userData.open || o.userData.moves || o.userData.lever) || isOpenable(o.parent));
/** Changes whenever the furniture does, so stale Blender models are never used by mistake. */
const signature = (list: THREE.Mesh[]) => {
  let h = 7;
  for (const m of list) {
    m.geometry.computeBoundingBox();
    const b = m.geometry.boundingBox!;
    for (const v of [m.geometry.attributes.position.count, ...b.min.toArray(), ...b.max.toArray()]) h = (Math.imul(h, 31) + Math.round(v * 1000)) | 0;
  }
  return String(h);
};

/** Development only: hand the plain room to Blender. */
export async function exportRoom(root: THREE.Object3D) {
  root.updateMatrixWorld(true);
  const list = pieces(root);
  const p = new THREE.Vector3();
  const data = {
    signature: signature([...list, ...labels(root)]),
    labels: labelPoints(root),
    pieces: list.map((m) => {
      const a = m.geometry.index ? m.geometry.toNonIndexed().attributes.position : m.geometry.attributes.position;
      const at: number[] = [];
      for (let i = 0; i < a.count; i++) at.push(...p.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld).toArray().map((v) => +v.toFixed(4)));
      return { moves: isOpenable(m), at };
    }),
  };
  const res = await fetch("/__room", { method: "POST", body: JSON.stringify(data) });
  return `${list.length} pieces, ${res.status}`;
}

/** A copy with its own plain numbers. Packed models share one buffer between many pieces. */
function own(g: THREE.BufferGeometry) {
  const out = new THREE.BufferGeometry().setIndex(g.index);
  for (const name of ["position", "normal", "color"]) {
    const a = g.attributes[name], n = a.itemSize, data = new Float32Array(a.count * n);
    for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++) data[i * n + k] = a.getComponent(i, k);
    out.setAttribute(name, new THREE.BufferAttribute(data, n));
  }
  return out;
}

/** Swap in the versions finished in Blender: softer edges, wobble and baked shadows. */
export async function useFinished(root: THREE.Object3D, model: Promise<THREE.Object3D>) {
  root.updateMatrixWorld(true);
  const list = pieces(root);
  const homes = list.map((m) => m.matrixWorld.clone().invert());
  const mark = signature([...list, ...labels(root)]);
  try {
    const scene = await model;
    const made = scene.getObjectByName("room");
    if (made?.userData.signature !== mark) throw new Error("kitchen.glb is older than the furniture; rebuild it");
    const found = list.map((_, i) => scene.getObjectByName(`piece_${i}`) as THREE.Mesh);
    if (found.some((f) => !f)) throw new Error("kitchen.glb is missing pieces");
    scene.updateMatrixWorld(true);
    list.forEach((m, i) => {
      m.geometry = own(found[i].geometry).applyMatrix4(found[i].matrixWorld).applyMatrix4(homes[i]);
      m.material.vertexColors = true;
      m.material.needsUpdate = true;
    });
    const shift = JSON.parse(made.userData.labels) as number[], v = new THREE.Vector3();
    let n = 0;
    for (const m of labels(root)) {
      const a = m.geometry.attributes.position, home = m.matrixWorld.clone().invert();
      for (let i = 0; i < a.count; i++) {
        v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld);
        v.set(v.x + shift[n++], v.y + shift[n++], v.z + shift[n++]).applyMatrix4(home);
        a.setXYZ(i, v.x, v.y, v.z);
      }
      a.needsUpdate = true;
      m.geometry.computeVertexNormals();
    }
    return true;
  } catch (e) {
    console.warn("Using the plain furniture:", e);
    return false;
  }
}
