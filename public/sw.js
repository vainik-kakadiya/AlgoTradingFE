/*
 * Service worker: makes the app installable and lets the app shell open without a network.
 *
 * What is cached:
 *   - index.html (the app shell), refreshed from the network on every navigation;
 *   - the hashed build files in /assets/ that the current index.html references (they never change);
 *   - small static files: icons, manifest, favicon.
 *
 * What is never cached: /api, /ws, /docs, /redoc, /openapi.json and /healthz. Every piece of
 * trading data, and the login session, always comes from the backend, so nothing private is stored
 * on the device and logging out leaves nothing behind.
 *
 * Updates: navigations are network-first, so a new deploy is picked up on the next load. Bump
 * VERSION only when this file's own caching logic changes.
 */
const VERSION = 'v1';
const SHELL_CACHE = `algolab-shell-${VERSION}`;
const ASSET_CACHE = 'algolab-assets';
const BYPASS = /^\/(api|ws|docs|redoc|openapi\.json|healthz)(\/|$)/;

// Caching is an optimisation only. Storage can be full, disabled or broken on a device, so a failed
// cache read or write must never fail the request itself: fall back to the plain network response.
const safePut = (cache, req, res) => cache.put(req, res).catch(() => undefined);
const orNetwork = (promise, req) => promise.catch(() => fetch(req));

self.addEventListener('install', (event) => {
  event.waitUntil(
    fetch('/index.html', { cache: 'no-store' })
      .then((res) => (res.ok ? storeShell(res) : undefined))
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== SHELL_CACHE && k !== ASSET_CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || BYPASS.test(url.pathname)) return;

  if (req.mode === 'navigate') {
    event.respondWith(navigate(event));
  } else if (url.pathname.startsWith('/assets/')) {
    event.respondWith(orNetwork(cacheFirst(req), req));
  } else {
    event.respondWith(orNetwork(staleWhileRevalidate(event), req));
  }
});

/** Network first; when offline, fall back to the cached shell (the router then renders the page). */
async function navigate(event) {
  try {
    const res = await fetch(event.request);
    if (res.ok && (res.headers.get('content-type') || '').includes('text/html')) {
      event.waitUntil(storeShell(res.clone()).catch(() => undefined));
    }
    return res;
  } catch {
    const cached = await caches.match('/index.html', { cacheName: SHELL_CACHE }).catch(() => undefined);
    return cached || new Response('Offline and the app is not cached yet.', { status: 503, headers: { 'Content-Type': 'text/plain' } });
  }
}

/** Saves index.html, caches the build files it references and drops build files from older deploys. */
async function storeShell(res) {
  const html = await res.clone().text();
  await (await caches.open(SHELL_CACHE)).put('/index.html', res);
  // Only reached when the shell was stored, so build files are never pruned on a failing cache.
  const urls = [...new Set([...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]))];
  const assets = await caches.open(ASSET_CACHE);
  await Promise.all(
    urls.map(async (u) => {
      if (await assets.match(u)) return;
      const r = await fetch(u);
      if (r.ok) await assets.put(u, r);
    }),
  );
  // index.html lists every chunk the app loads (no lazy-loaded routes), so anything else is stale.
  const keep = new Set(urls.map((u) => new URL(u, self.location.origin).href));
  for (const key of await assets.keys()) if (!keep.has(key.url)) await assets.delete(key);
}

async function cacheFirst(req) {
  const cache = await caches.open(ASSET_CACHE);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) await safePut(cache, req, res.clone());
  return res;
}

async function staleWhileRevalidate(event) {
  const cache = await caches.open(SHELL_CACHE);
  const hit = await cache.match(event.request);
  const refresh = fetch(event.request)
    .then(async (res) => {
      if (res.ok) await safePut(cache, event.request, res.clone());
      return res;
    })
    .catch(() => undefined);
  if (hit) {
    event.waitUntil(refresh);
    return hit;
  }
  return (await refresh) || new Response('', { status: 504 });
}
