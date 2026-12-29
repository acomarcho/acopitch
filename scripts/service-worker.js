// Keeps the whole website on the device, so it opens without internet after the first visit.
// offline.mjs puts two lines above this: CACHE, the name of this version, and FILES, the sha256
// of every file by its address.

const sha256 = async (response) => {
  const digest = await crypto.subtle.digest('SHA-256', await response.arrayBuffer());
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
};

const download = async ([url, expected]) => {
  // The page usually has just loaded most of these. `no-cache` keeps the browser's own copy when
  // the host says it is still the right one, and `reload` is there for when that copy is wrong.
  for (const cache of ['no-cache', 'reload']) {
    const response = await fetch(new Request(url, { cache }));
    if ((await sha256(response.clone())) === expected) return [url, response];
  }
  // Right after a deploy, Cloudflare answers files it does not have yet with the front page and
  // status 200. Then nothing is saved, the last version keeps working, and the browser tries
  // again on the next visit.
  throw new Error(`Not the right file: ${url}`);
};

const install = async () => {
  const files = await Promise.all(Object.entries(FILES).map(download));
  const cache = await caches.open(CACHE);
  await Promise.all(files.map(([url, response]) => cache.put(url, response)));
  await self.skipWaiting();
};

const activate = async () => {
  // A page that is still open loads the rest of its screens from the version it started with.
  const older = (await caches.keys()).filter((key) => key !== CACHE).slice(0, -1);
  await Promise.all(older.map((key) => caches.delete(key)));
  await self.clients.claim();
};

const answer = async (request) => {
  // Every page is the same file. The app reads the address itself.
  const wanted = request.mode === 'navigate' ? '/' : request;
  return (
    (await caches.match(wanted, { cacheName: CACHE })) ??
    (await caches.match(wanted)) ??
    fetch(request)
  );
};

self.addEventListener('install', (event) => event.waitUntil(install()));
self.addEventListener('activate', (event) => event.waitUntil(activate()));
self.addEventListener('fetch', (event) => {
  const { method, url } = event.request;
  if (method !== 'GET' || new URL(url).origin !== location.origin) return;
  event.respondWith(answer(event.request));
});
