/* Artwala Academy service worker — deliberately conservative.
 * - Caches ONLY static, content-hashed assets (/_next/static/*, fonts, icons) and the offline page.
 * - NEVER caches: /api/*, /admin*, /enroll/*, HTML of other pages, cross-origin requests (Razorpay, YouTube, analytics).
 * - Navigations go to the network; only when the network fails is the offline page shown.
 *   No payment can ever be "confirmed" offline. */
const VERSION = 'aw-sw-v1';
const STATIC = VERSION + '-static';
const OFFLINE_URL = '/offline';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(STATIC).then((c) => c.add(new Request(OFFLINE_URL, { cache: 'reload' }))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

function isCacheableStatic(url) {
  return (
    url.origin === self.location.origin &&
    (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/') || /\.(woff2?|svg|png|webp|avif)$/.test(url.pathname)) &&
    !url.pathname.startsWith('/api/') &&
    !url.pathname.startsWith('/admin')
  );
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Razorpay, YouTube, analytics: untouched
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/admin') || url.pathname.startsWith('/enroll')) return;

  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(() => caches.match(OFFLINE_URL)));
    return;
  }
  if (isCacheableStatic(url)) {
    e.respondWith(
      caches.open(STATIC).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok && res.type === 'basic') cache.put(req, res.clone());
        return res;
      }),
    );
  }
});
