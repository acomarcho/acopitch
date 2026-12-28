// Adds a service worker to dist/, so the website opens without internet after the first visit.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const dist = join(import.meta.dirname, '..', 'dist');

// Browsers only allow the microphone on https, and Cloudflare serves plain http too.
const script = `if (location.origin === 'http://pitch.marcho.xyz') location.protocol = 'https:';
navigator.serviceWorker?.register('/sw.js');`;
const index = join(dist, 'index.html');
const html = readFileSync(index, 'utf8');
if (!html.includes('serviceWorker')) {
  writeFileSync(index, html.replace('</body>', `<script>${script}</script></body>`));
}

const sha256 = (data) => createHash('sha256').update(data).digest('hex');
const files = Object.fromEntries(
  readdirSync(dist, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && !['sw.js', 'metadata.json'].includes(entry.name))
    .map((entry) => join(entry.parentPath, entry.name))
    .sort()
    .map((file) => {
      const url = '/' + relative(dist, file).split(sep).join('/');
      // Many hosts redirect /index.html to /, and browsers refuse to open a saved redirect as a page.
      return [url === '/index.html' ? '/' : url, sha256(readFileSync(file))];
    })
);
const worker = readFileSync(join(import.meta.dirname, 'service-worker.js'), 'utf8');
const cache = `acopitch-${sha256(JSON.stringify(files) + worker).slice(0, 12)}`;
writeFileSync(
  join(dist, 'sw.js'),
  `const CACHE = ${JSON.stringify(cache)};\nconst FILES = ${JSON.stringify(files)};\n${worker}`
);
console.log(`Offline support added for ${Object.keys(files).length} files (${cache})`);
