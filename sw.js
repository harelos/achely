// Achely service worker v3 (19.12.2026, Achely 3.0: report.js added, new cache name so every install updates).
// - Its own cache name (achely-v3): several TBG apps share one origin (harelos.github.io),
//   so this worker never touches another app's cache.
// - Network first for this app's own files, the cached copy only when offline: an update
//   reaches existing installs on the next open (the v1 worker served its first copy forever).
// - On activate: deletes this app's older caches, removes this app's files from the legacy
//   shared cache (ac-v1), then takes control of open pages (clients.claim).
// - Never touches localStorage: saved data is not in caches.
const NAME = 'achely-v3';
const PREFIX = 'achely-';
const LEGACY = ["ac-v1"];
const SCOPE = new URL(self.registration.scope).pathname;
const CORE = ['./', './index.html', './manifest.json', './report.js', './billing.js', './tbg.js', './icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(NAME).then((c) => c.addAll(CORE)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const names = await caches.keys();
    for (const n of names) {
      if (n === NAME) continue;
      if (n.startsWith(PREFIX)) { await caches.delete(n); continue; }
      if (LEGACY.includes(n)) {
        const c = await caches.open(n);
        const keys = await c.keys();
        const mine = keys.filter((r) => new URL(r.url).pathname.startsWith(SCOPE));
        await Promise.all(mine.map((r) => c.delete(r)));
        if (mine.length === keys.length) await caches.delete(n);
      }
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin !== location.origin || !u.pathname.startsWith(SCOPE)) return;
  e.respondWith(
    fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(NAME).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.open(NAME).then((c) => c.match(req).then((r) => r || (req.mode === 'navigate' ? c.match('./index.html') : undefined))).then((r) => r || Response.error()))
  );
});
