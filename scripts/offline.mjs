// Adds a service worker to dist/, so the website opens without internet after the first visit.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const dist = join(import.meta.dirname, '..', 'dist');
const files = readdirSync(dist, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && !['sw.js', 'metadata.json'].includes(entry.name))
  .map((entry) => join(entry.parentPath, entry.name));

const hash = createHash('sha256');
for (const file of files.sort()) hash.update(readFileSync(file));
const cache = `acopitch-${hash.digest('hex').slice(0, 12)}`;
const urls = files
  .map((file) => '/' + relative(dist, file).split(sep).join('/'))
  // Many hosts redirect /index.html to /, and browsers refuse to open a saved redirect as a page.
  .map((url) => (url === '/index.html' ? '/' : url));

writeFileSync(
  join(dist, 'sw.js'),
  `const CACHE = ${JSON.stringify(cache)};
const FILES = ${JSON.stringify(urls)};
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map((url) => new Request(url, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== location.origin) return;
  // Every page is the same file. The app reads the address itself.
  const wanted = event.request.mode === 'navigate' ? '/' : event.request;
  event.respondWith(caches.match(wanted).then((hit) => hit ?? fetch(event.request)));
});
`
);

// Browsers only allow the microphone on https, and Cloudflare serves plain http too.
const script = `if (location.origin === 'http://pitch.marcho.xyz') location.protocol = 'https:';
navigator.serviceWorker?.register('/sw.js');`;
const index = join(dist, 'index.html');
const html = readFileSync(index, 'utf8');
if (!html.includes('serviceWorker')) {
  writeFileSync(
    index,
    html.replace('</body>', `<script>${script}</script></body>`)
  );
}
console.log(`Offline support added for ${urls.length} files (${cache})`);
