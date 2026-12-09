const cacheName = __RIEGAR_CACHE_NAME__;
const precachePaths = __RIEGAR_PRECACHE_PATHS__;
const staticPaths = new Set(precachePaths);
// These routes can render the static shell. Account data still comes from the API or IndexedDB.
const publicPages = new Set(["/", "/guia", "/modo-de-campo"]);
const fieldParams = {
  finca: /^[1-9]\d{0,9}$/,
  registro: /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/,
};

function canRenderOffline(url) {
  if (!publicPages.has(url.pathname)) return false;
  if (!url.search) return true;
  return url.pathname === "/modo-de-campo" && [...url.searchParams].every(([key, value]) =>
    Object.hasOwn(fieldParams, key) && fieldParams[key].test(value) && url.searchParams.getAll(key).length === 1);
}

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(precachePaths.map(path => new Request(path, { credentials: "omit", cache: "reload" })));
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith("riegar-pwa-") && name !== cacheName).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

async function navigate(request, url) {
  try {
    return await fetch(request);
  } catch {
    const cache = await caches.open(cacheName);
    const path = canRenderOffline(url) ? "/index.html" : "/sin-conexion.html";
    return (await cache.match(path)) || Response.error();
  }
}

self.addEventListener("fetch", event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin ||
    url.pathname === "/api" || url.pathname.startsWith("/api/") || request.headers.has("Authorization")) return;

  if (request.mode === "navigate") {
    event.respondWith(navigate(request, url));
  } else if (!url.search && staticPaths.has(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(cacheName);
      return (await cache.match(url.pathname)) || fetch(request);
    })());
  }
});
