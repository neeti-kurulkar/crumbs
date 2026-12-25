import { createWriteStream, mkdirSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";

/** Lets the running page save its furniture for Blender. Development only. */
const saveRoom: Plugin = {
  name: "save-room",
  apply: "serve",
  configureServer(server) {
    // Inspection pictures: crumbs.sheet() saves them in .sheets
    server.middlewares.use("/__sheet", (req, res) => {
      const name = /^\/([a-z0-9-]+)$/.exec(req.url ?? "")?.[1];
      if (req.method !== "POST" || !name) return void res.writeHead(405).end();
      mkdirSync(".sheets", { recursive: true });
      req.pipe(createWriteStream(`.sheets/${name}.jpg`)).on("finish", () => res.end("saved"));
    });
    server.middlewares.use("/__room", (req, res) => {
      if (req.method !== "POST") return void res.writeHead(405).end();
      const file = createWriteStream("blender/room.json");
      req.pipe(file).on("finish", () => res.end("saved"));
    });
  },
};

export default defineConfig({
  // Works from any folder, such as the one GitHub Pages gives it
  base: "./",
  plugins: [saveRoom],
  build: { target: "es2022" },
});
