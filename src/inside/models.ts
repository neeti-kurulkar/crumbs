import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { asset } from "../asset";

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

/** Fetches a model, zipped where the browser can unzip, and reports how much has arrived. */
export async function loadModel(name: "kitchen" | "animals", progress: (bytes: number) => void) {
  const zipped = "DecompressionStream" in window;
  const res = await fetch(asset(`models/${name}.${zipped ? "bin" : "glb"}`));
  if (!res.ok || !res.body) throw new Error(`${name} did not load (${res.status})`);
  const parts: Uint8Array<ArrayBuffer>[] = [];
  const reader = res.body.getReader();
  for (let r = await reader.read(); !r.done; r = await reader.read()) {
    parts.push(r.value);
    progress(r.value.length);
  }
  const blob = new Blob(parts);
  const data = await (zipped ? new Response(blob.stream().pipeThrough(new DecompressionStream("gzip"))) : new Response(blob)).arrayBuffer();
  return (await loader.parseAsync(data, "")).scene;
}
