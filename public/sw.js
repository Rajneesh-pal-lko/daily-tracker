/* Lets the site open without internet. Always prefers the newest files when online. */
const CACHE = 'daily-tracker-v13';

/* Keeps the page and every file it names, so the first visit is enough to work offline. */
async function keepPage() {
  const cache = await caches.open(CACHE);
  const res = await fetch('./', { cache: 'no-cache' });
  if (!res.ok) throw new Error('page not available');
  const html = await res.clone().text();
  await cache.put('./', res);
  const files = new Set(html.match(/\/[\w./-]*_next\/static\/[\w./~-]+\.(?:js|css|woff2)/g) || []);
  await Promise.all([...files].map(f => cache.add(f).catch(() => {})));
}

self.addEventListener('install', e => e.waitUntil(keepPage().then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k.startsWith('daily-tracker-') && k !== CACHE).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  /* Requests to Google (your data) are never kept here. */
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});
