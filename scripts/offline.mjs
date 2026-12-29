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

// Every page shows nothing until its frame and the fonts are there. Without this, the browser only
// finds out about them after it has downloaded and started all the other scripts.
const find = (what, pattern, count) => {
  const found = urls.filter((url) => pattern.test(url));
  if (found.length !== count) throw new Error(`Expected ${count} ${what}, found ${found.length}`);
  return found;
};
const early = [
  ...find('layout script', /\/_layout-[^/]+\.js$/, 1).map((url) => `href="${url}" as="script"`),
  ...find('fonts', /\.ttf$/, 3).map((url) => `href="${url}" as="font" crossorigin`),
].map((link) => `<link rel="preload" ${link}>`);

const index = join(dist, 'index.html');
const html = readFileSync(index, 'utf8');
if (!html.includes('serviceWorker')) {
  writeFileSync(
    index,
    html
      .replace('</head>', `${early.join('')}</head>`)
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
