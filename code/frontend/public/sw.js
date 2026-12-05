// LUXA service worker (slice 10). Two rules shape everything here:
//   1. It NEVER caches /api/*. Every call that decides a role, a price, a standing or a support amount goes to the
//      network, because the server is the only authority and a stale cached answer would be a lie.
//   2. It caches only what it can prove is static: the app shell, the hashed build assets, the fonts, the icons.
// A navigation that misses the cache gets the offline page, never a blank screen.

const VERSION = 'luxa-v1';
const SHELL = `${VERSION}-shell`;
const ASSETS = `${VERSION}-assets`;
const SHELL_FILES = ['/', '/index.html', '/boot.js', '/offline.html', '/offline.css', '/manifest.webmanifest',
  '/icons/icon-192.png', '/icons/icon-512.png', '/favicon.svg', '/version.json'];
const MAX_ASSETS = 120;

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(SHELL);
    await Promise.all(SHELL_FILES.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => null)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

/** Anything under /api/ is off limits: no read, no write, no cache. */
const isApi = (url) => url.pathname.startsWith('/api/');
/** The build ships hashed files under /a/, plus fonts and icons: those never change under the same name. */
const isStatic = (url) => /^\/a\//.test(url.pathname) || /^\/(fonts|icons)\//.test(url.pathname) || url.pathname === '/favicon.svg';

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (isApi(url)) return; // straight to the network, uncached, untouched

  // a page: try the network first so a signed-in page is never served from an old shell, fall back to cache, then offline
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        const c = await caches.open(SHELL);
        c.put('/index.html', fresh.clone()).catch(() => null);
        return fresh;
      } catch {
        return (await caches.match('/index.html')) || (await caches.match('/offline.html')) || Response.error();
      }
    })());
    return;
  }

  // a static file, or anything the shell already holds: cache first, then the network
  if (isStatic(url) || SHELL_FILES.includes(url.pathname)) {
    e.respondWith((async () => {
      const hit = await caches.match(req);
      if (hit) return hit;
      try {
        const fresh = await fetch(req);
        if (fresh.ok && isStatic(url)) {
          const c = await caches.open(ASSETS);
          c.put(req, fresh.clone()).catch(() => null);
          const keys = await c.keys();
          if (keys.length > MAX_ASSETS) await Promise.all(keys.slice(0, keys.length - MAX_ASSETS).map((k) => c.delete(k)));
        }
        return fresh;
      } catch {
        return Response.error();
      }
    })());
  }
});
