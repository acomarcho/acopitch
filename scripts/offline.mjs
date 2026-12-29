// Gets dist/ ready for the web: a page that starts faster, and a service worker, so the website
// opens without internet after the first visit.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const dist = join(import.meta.dirname, '..', 'dist');

// Browsers only allow the microphone on https, and Cloudflare serves plain http too.
const script = `if (location.origin === 'http://pitch.marcho.xyz') location.protocol = 'https:';
navigator.serviceWorker?.register('/sw.js');`;
const urls = readdirSync(dist, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && !['sw.js', 'metadata.json'].includes(entry.name))
  .map((entry) => '/' + relative(dist, join(entry.parentPath, entry.name)).split(sep).join('/'))
  .sort();

// Every page shows nothing until the fonts are there. Without this, the browser only finds out about
// them after it has downloaded and started the scripts.
const fonts = urls.filter((url) => url.endsWith('.ttf'));
if (fonts.length !== 3) throw new Error(`Expected 3 fonts, found ${fonts.length}`);
const preloads = fonts.map((url) => `<link rel="preload" href="${url}" as="font" crossorigin>`);

const index = join(dist, 'index.html');
const html = readFileSync(index, 'utf8');
if (!html.includes('serviceWorker')) {
  // Every screen has a small script of its own. Expo would load it at the first tap, and React then
  // waits 300 ms before it shows the screen. When it is already there, the screen opens at once.
  const screens = urls
    .filter((url) => url.endsWith('.js') && !html.includes(url))
    .map((url) => `<script src="${url}" defer></script>`);
  const entry = '<script src="/_expo/static/js/web/entry-';
  if (html.split(entry).length !== 2) throw new Error('Expected 1 entry script in index.html');
  writeFileSync(
    index,
    html
      .replace('</head>', `${preloads.join('')}</head>`)
      .replace(entry, `${screens.join('')}${entry}`)
      .replace('</body>', `<script>${script}</script></body>`)
  );
}

const sha256 = (data) => createHash('sha256').update(data).digest('hex');
const files = Object.fromEntries(
  // Many hosts redirect /index.html to /, and browsers refuse to open a saved redirect as a page.
  urls.map((url) => [url === '/index.html' ? '/' : url, sha256(readFileSync(join(dist, url)))])
);
const worker = readFileSync(join(import.meta.dirname, 'service-worker.js'), 'utf8');
const cache = `acopitch-${sha256(JSON.stringify(files) + worker).slice(0, 12)}`;
writeFileSync(
  join(dist, 'sw.js'),
  `const CACHE = ${JSON.stringify(cache)};\nconst FILES = ${JSON.stringify(files)};\n${worker}`
);
console.log(`Offline support added for ${Object.keys(files).length} files (${cache})`);
