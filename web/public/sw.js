/*
  LUXA offline shell.

  This build is a static frontend with no server behind it, so the worker can only
  keep what it has already seen: the app shell, the hashed JS/CSS, the fonts and the
  images. Screens open offline only when their code was already downloaded, and
  anything that needs the network (sending a post, a room, sign-in) still needs it.
  There is no push server, so there are no background notifications.
*/
const VERSION = 'luxa-shell-1';
const SHELL = [
  '/',
  '/index.html',
  '/site.webmanifest?v=2',
  '/icons/favicon.ico',
  '/icons/favicon-16-v2.png',
  '/icons/favicon-32-v2.png',
  '/icons/favicon-v2.svg',
  '/icons/icon-192-v2.png',
  '/icons/icon-512-v2.png',
  '/icons/maskable-512-v2.png',
  '/icons/apple-touch-icon-v2.png',
];

/* Every file of the build, written in after `npm run build` by scripts/pwa-precache.mjs. */
const PRECACHE = [];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(VERSION);
      const files = [...SHELL, ...PRECACHE];
      /* Six at a time: the whole build is a few megabytes and the browser throttles a burst anyway. */
      for (let index = 0; index < files.length; index += 6) {
        const batch = files.slice(index, index + 6);
        await Promise.all(
          batch.map((url) => cache.add(new Request(url, { cache: 'reload' })).catch(() => undefined)),
        );
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      /* Only this app's own caches are ours to delete: another app on the same origin keeps its own. */
      await Promise.all(keys.filter((key) => key !== VERSION && key.startsWith('luxa-shell-')).map((key) => caches.delete(key)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Pages: always try the network first so a new build shows up, fall back to the shell.
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(VERSION);
        try {
          const fresh = await fetch(request);
          if (fresh && fresh.ok) {
            cache.put('/index.html', fresh.clone());
          }
          return fresh;
        } catch {
          return (
            (await cache.match('/index.html')) ||
            (await cache.match('/')) ||
            new Response('', { status: 503, statusText: 'Offline' })
          );
        }
      })(),
    );
    return;
  }

  // Build output is content-hashed, so a cache hit is always the right file.
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(VERSION);
        const hit = await cache.match(request);
        if (hit) return hit;
        const response = await fetch(request);
        if (response && response.ok) cache.put(request, response.clone());
        return response;
      })(),
    );
    return;
  }

  // Fonts, images, the manifest: serve what we have, refresh it in the background.
  event.respondWith(
    (async () => {
      const cache = await caches.open(VERSION);
      const hit = await cache.match(request);
      const network = fetch(request)
        .then((response) => {
          if (response && response.ok) cache.put(request, response.clone());
          return response;
        })
        .catch(() => undefined);
      return hit || (await network) || new Response('', { status: 504, statusText: 'Offline' });
    })(),
  );
});
