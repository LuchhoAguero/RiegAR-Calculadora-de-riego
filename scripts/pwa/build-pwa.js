import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const fromProject = path => new URL(`../../${path}`, import.meta.url);
const publicFiles = [
  "/manifest.webmanifest",
  "/sin-conexion.html",
  "/icons/riegar-192.png",
  "/icons/riegar-512.png",
  "/icons/riegar-maskable-512.png",
  "/icons/riegar-apple-180.png",
];

export default function buildPwa() {
  return {
    name: "riegar-pwa",
    apply: "build",
    enforce: "post",
    generateBundle(_options, bundle) {
      const worker = readFileSync(new URL("./service-worker.js", import.meta.url), "utf8");
      const assets = Object.keys(bundle).filter(file => file.startsWith("assets/")).sort();
      const precache = ["/index.html", ...publicFiles, ...assets.map(file => `/${file}`)];
      const revision = createHash("sha256").update(worker).update(JSON.stringify(precache));
      revision.update(readFileSync(fromProject("index.html")));
      for (const path of publicFiles) revision.update(readFileSync(fromProject(`public${path}`)));
      for (const file of assets) {
        const output = bundle[file];
        revision.update(output.type === "chunk" ? output.code : output.source);
      }

      const cacheName = `riegar-pwa-${revision.digest("hex").slice(0, 20)}`;
      this.emitFile({
        type: "asset",
        fileName: "riegar-sw.js",
        source: worker.replace("__RIEGAR_CACHE_NAME__", JSON.stringify(cacheName))
          .replace("__RIEGAR_PRECACHE_PATHS__", JSON.stringify(precache)),
      });
    },
  };
}
