// 🜂 Lumina Service Worker — PWA offline shell
//
// Strategy:
//   • Network-first for /api/*  (always try the live backend; fall back to a
//     synthetic 503 so the app's localBrain fallback can take over)
//   • Cache-first for static assets (HTML shell, JS bundles, images, fonts)
//   • Stale-while-revalidate for the root navigation so the user always sees
//     SOMETHING immediately, even offline
//
// Bump CACHE_VERSION to force a re-cache on the next install.

const CACHE_VERSION = "lumina-v1.0.0";
const SHELL_CACHE = `${CACHE_VERSION}-shell`;
const RUNTIME_CACHE = `${CACHE_VERSION}-runtime`;

// Pre-cache the minimum shell needed for cold offline launch.
const PRECACHE_URLS = [
  "/",
  "/manifest.json",
  "/icon-192.png",
  "/icon-512.png",
  "/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      // Best-effort — don't fail install if one URL 404s
      await Promise.all(
        PRECACHE_URLS.map((u) =>
          cache.add(u).catch((e) => console.warn("[SW] precache miss", u, e))
        )
      );
      // Activate the new SW immediately so the user gets fresh assets
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      // Purge old caches from previous versions
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => !k.startsWith(CACHE_VERSION))
          .map((k) => caches.delete(k))
      );
      await self.clients.claim();
    })()
  );
});

// ─── Fetch routing ──────────────────────────────────────────────────────
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return; // only handle GETs (POST chat-stream always goes to network)

  const url = new URL(req.url);

  // 🛰  API: network-first, no caching (SSE streams break in caches anyway)
  if (url.pathname.startsWith("/api/")) {
    event.respondWith(
      fetch(req).catch(
        () =>
          new Response(
            JSON.stringify({
              offline: true,
              error: "Network unavailable. Lumina's local brain is responding.",
            }),
            {
              status: 503,
              headers: { "Content-Type": "application/json" },
            }
          )
      )
    );
    return;
  }

  // 🪟 Same-origin navigation requests: stale-while-revalidate
  if (req.mode === "navigate" || (req.destination === "document")) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(RUNTIME_CACHE);
        const cached = await cache.match("/");
        const network = fetch(req)
          .then((res) => {
            // Cache the latest shell under "/"
            if (res.ok) cache.put("/", res.clone()).catch(() => {});
            return res;
          })
          .catch(() => cached);
        return cached || network;
      })()
    );
    return;
  }

  // 🖼  Same-origin static assets: cache-first then network
  if (url.origin === self.location.origin) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(RUNTIME_CACHE);
        const cached = await cache.match(req);
        if (cached) return cached;
        try {
          const res = await fetch(req);
          if (res.ok && res.status === 200) {
            cache.put(req, res.clone()).catch(() => {});
          }
          return res;
        } catch (e) {
          // Last-ditch — try shell cache
          const fallback = await caches.match(req);
          if (fallback) return fallback;
          throw e;
        }
      })()
    );
    return;
  }

  // 🌐 Cross-origin (Tailwind CDN, font-awesome, etc.): cache-first with
  //    silent network fallback. These are CORS-restricted so we use no-cors
  //    opaque responses.
  event.respondWith(
    (async () => {
      const cache = await caches.open(RUNTIME_CACHE);
      const cached = await cache.match(req);
      if (cached) return cached;
      try {
        const res = await fetch(req);
        if (res && (res.ok || res.type === "opaque")) {
          cache.put(req, res.clone()).catch(() => {});
        }
        return res;
      } catch (e) {
        if (cached) return cached;
        throw e;
      }
    })()
  );
});

// ─── Optional: respond to messages from the page (skip-waiting refresh) ──
self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});
