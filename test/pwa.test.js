import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import buildPwa from "../scripts/pwa/build-pwa.js";

const origin = "https://riegar.example";
const scriptPath = "/assets/index-test.js";
const readPublic = path => readFileSync(new URL(`../public${path}`, import.meta.url));

function buildWorker(code = "/* RiegAR */") {
  let worker;
  buildPwa().generateBundle.call({ emitFile: file => { worker = file; } }, {}, {
    [scriptPath.slice(1)]: { type: "chunk", code },
  });
  assert.equal(worker.fileName, "riegar-sw.js");
  return worker.source;
}

async function loadWorker() {
  const listeners = {};
  const cache = new Map();
  const removed = [];
  let activeCache;
  let online = true;
  let claimed = false;
  const precached = [];

  runInNewContext(buildWorker(), {
    URL,
    Response,
    Request: class extends Request {
      constructor(path, options) { super(new URL(path, origin), options); }
    },
    self: {
      location: { origin },
      addEventListener: (type, listener) => { listeners[type] = listener; },
      clients: { claim: () => { claimed = true; } },
    },
    caches: {
      async open(name) {
        activeCache = name;
        return {
          async addAll(requests) {
            for (const request of requests) {
              const path = new URL(request.url).pathname;
              precached.push({ path, credentials: request.credentials });
              cache.set(path, new Response(`cached ${path}`));
            }
          },
          async match(path) { return cache.get(path)?.clone(); },
        };
      },
      async keys() { return [activeCache, "riegar-pwa-previous", "unrelated-cache"]; },
      async delete(name) { removed.push(name); },
    },
    async fetch(request) {
      if (!online) throw new TypeError("Offline");
      return new Response(`online ${new URL(request.url).pathname}`);
    },
  });

  async function run(type, key, fields = {}) {
    let result;
    listeners[type]({ ...fields, [key]: promise => { result = promise; } });
    return result;
  }
  await run("install", "waitUntil");
  await run("activate", "waitUntil");

  async function request(path, { mode = "navigate", method = "GET", headers = {} } = {}) {
    const url = new URL(path, origin).href;
    return run("fetch", "respondWith", { request: { url, mode, method, headers: new Headers(headers) } });
  }
  return { request, goOffline: () => { online = false; }, removed, claimed, precached };
}

test("manifest declares the standalone entry and PNGs with matching dimensions", () => {
  const manifest = JSON.parse(readPublic("/manifest.webmanifest"));
  assert.equal(manifest.start_url, "/");
  assert.equal(manifest.scope, "/");
  assert.equal(manifest.display, "standalone");
  assert.deepEqual(manifest.icons.filter(icon => icon.purpose === "any").map(icon => icon.sizes), ["192x192", "512x512"]);
  for (const icon of manifest.icons) {
    const file = readPublic(icon.src);
    assert.equal(file.subarray(1, 4).toString(), "PNG");
    assert.equal(`${file.readUInt32BE(16)}x${file.readUInt32BE(20)}`, icon.sizes);
  }
  assert.notEqual(buildWorker("first"), buildWorker("second"));
});

test("PWA serves the public guide offline, with a separate fallback for account screens", async () => {
  const worker = await loadWorker();
  assert.deepEqual(worker.removed, ["riegar-pwa-previous"]);
  assert.equal(worker.claimed, true);
  assert.ok(worker.precached.every(entry => entry.credentials === "omit"));
  assert.equal(await (await worker.request("/guia")).text(), "online /guia");
  worker.goOffline();
  assert.equal(await (await worker.request("/guia")).text(), "cached /index.html");
  assert.equal(await (await worker.request("/")).text(), "cached /index.html");
  assert.equal(await (await worker.request("/modo-de-campo")).text(), "cached /index.html");
  assert.equal(await (await worker.request("/modo-de-campo?finca=7&registro=c0b61e74-b219-47f2-9155-6437b3fd115a")).text(), "cached /index.html");
  assert.equal(await (await worker.request("/modo-de-campo?token=secreto")).text(), "cached /sin-conexion.html");
  assert.equal(await (await worker.request("/fincas/7")).text(), "cached /sin-conexion.html");
  assert.equal(await (await worker.request(scriptPath, { mode: "cors" })).text(), `cached ${scriptPath}`);
});

test("the service worker leaves requests outside the public cache untouched", async () => {
  const worker = await loadWorker();
  assert.equal(await worker.request("/api/fincas"), undefined);
  assert.equal(await worker.request("https://api.riegar.example/api/fincas", { mode: "cors" }), undefined);
  assert.equal(await worker.request("/fincas/7", { method: "POST" }), undefined);
  assert.equal(await worker.request(scriptPath, { mode: "cors", headers: { Authorization: "Bearer test" } }), undefined);
  assert.equal(await worker.request(scriptPath + "?other=value", { mode: "cors" }), undefined);
});
