// Shrinks what Blender made (blender/*.glb) into what players download (public/models/*.glb).
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import sharp from "sharp";
import { NodeIO } from "@gltf-transform/core";
import { EXTMeshoptCompression } from "@gltf-transform/extensions";
import { dedup, reorder, weld } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from "meshoptimizer";

await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions([EXTMeshoptCompression]).registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });

/** How far a surface may move, in metres. Smaller than anyone can see from a step away. */
const SLACK = { kitchen: 0.0015, animals: 0.0014 };
const names = process.argv.slice(2).length ? process.argv.slice(2) : ["kitchen", "animals"];
for (const name of names) {
  const doc = await io.read(`blender/${name}.glb`);
  await doc.transform(weld());
  let before = 0, after = 0;
  const seen = new Set();
  for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) {
    const pos = prim.getAttribute("POSITION"), nor = prim.getAttribute("NORMAL"), col = prim.getAttribute("COLOR_0");
    const n = pos.getCount(), look = new Float32Array(n * 6), a = [], b = [];
    for (let i = 0; i < n; i++) {
      nor.getElement(i, a);
      look.set(a, i * 6);
      if (col) look.set(col.getElement(i, b).slice(0, 3), i * 6 + 3);
    }
    const index = new Uint32Array(prim.getIndices().getArray());
    before += index.length / 3;
    // Baked shading and soft edges count for as much as the shape itself
    const [lean] = MeshoptSimplifier.simplifyWithAttributes(index, new Float32Array(pos.getArray()), 3, look, 6, [0.003, 0.003, 0.003, 0.01, 0.01, 0.01], null, 0, SLACK[name], ["ErrorAbsolute"]);
    after += lean.length / 3;
    prim.setIndices(doc.createAccessor().setType("SCALAR").setArray(n > 65535 ? lean : new Uint16Array(lean)).setBuffer(doc.getRoot().listBuffers()[0]));
    for (const acc of [pos, nor, col]) {
      if (!acc || seen.has(acc)) continue;
      seen.add(acc);
      const from = acc.getArray(), size = acc.getElementSize();
      if (acc === pos) acc.setArray(from.map((v) => Math.round(v * 4096) / 4096));
      else if (acc === nor) acc.setArray(Int8Array.from(from, (v) => Math.round(v * 127))).setNormalized(true);
      else {
        // Four numbers each, so every colour starts on a tidy boundary. Twelve bits is plenty
        const out = new Uint16Array(n * 4).fill(65535), e = [];
        for (let i = 0; i < n; i++) acc.getElement(i, e).slice(0, 3).forEach((v, k) => (out[i * 4 + k] = Math.round(v * 4095) * 16));
        acc.setArray(out).setType("VEC4").setNormalized(true);
      }
    }
  }
  const { compactPrimitive } = await import("@gltf-transform/functions");
  for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) compactPrimitive(prim);
  await doc.transform(dedup(), reorder({ encoder: MeshoptEncoder }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  await io.write(`public/models/${name}.glb`, doc);
  const kb = (f) => Math.round(statSync(f).size / 1024);
  console.log(`${name}: ${before} to ${after} triangles, ${kb(`blender/${name}.glb`)} KB to ${kb(`public/models/${name}.glb`)} KB`);
}

// Zipped as well, since GitHub Pages does not do that for models. The page unzips them itself.
for (const name of names) writeFileSync(`public/models/${name}.bin`, gzipSync(readFileSync(`public/models/${name}.glb`), { level: 9 }));
mkdirSync("public/portraits", { recursive: true });
for (const file of readdirSync("blender/portraits")) await sharp(`blender/portraits/${file}`).resize({ width: 400, withoutEnlargement: true }).webp({ quality: 82 }).toFile(`public/portraits/${file.replace(".png", ".webp")}`);
