import { createHash, webcrypto } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';

import { assert, describe, it } from 'vitest';

const WORKER = readFileSync(join(import.meta.dirname, '../scripts/service-worker.js'), 'utf8');
const SITE = 'https://pitch.test';
const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

type Site = Record<string, string>;
type Handler = (event: {
  request?: object;
  waitUntil: (work: Promise<unknown>) => void;
  respondWith: (answer: Promise<Response>) => void;
}) => void;

/** One browser: what it saved stays there while the website changes. */
const makeBrowser = () => {
  const saved = new Map<string, Map<string, Response>>();
  /** Copies in the browser's own cache that the host still calls right. */
  const kept: Site = {};
  const pathOf = (request: string | { url: string }) =>
    new URL(typeof request === 'string' ? request : request.url, SITE).pathname;
  const caches = {
    open: async (name: string) => {
      const files = saved.get(name) ?? new Map<string, Response>();
      saved.set(name, files);
      return { put: async (url: string, response: Response) => void files.set(url, response) };
    },
    keys: async () => [...saved.keys()],
    delete: async (name: string) => saved.delete(name),
    match: async (request: string | { url: string }, options?: { cacheName: string }) =>
      [...saved]
        .filter(([name]) => !options || name === options.cacheName)
        .map(([, files]) => files.get(pathOf(request)))
        .find((hit) => hit !== undefined)
        ?.clone(),
  };

  /** Loads the worker of a release while the host serves `online`. */
  const visit = async (release: Site, online: Site) => {
    const handlers = new Map<string, Handler>();
    const files = Object.fromEntries(
      Object.entries(release).map(([url, text]) => [url, sha256(text)])
    );
    const name = `acopitch-${sha256(JSON.stringify(files)).slice(0, 12)}`;
    runInNewContext(
      `const CACHE = ${JSON.stringify(name)};\nconst FILES = ${JSON.stringify(files)};\n${WORKER}`,
      {
        URL,
        caches,
        crypto: webcrypto,
        location: { origin: SITE },
        Request: class {
          url: string;
          cache: string;
          constructor(url: string, options: { cache: string }) {
            this.url = SITE + url;
            this.cache = options.cache;
          }
        },
        // Like Cloudflare: a file it doesn't have is the front page, with status 200.
        fetch: async (request: { url: string; cache: string }) => {
          const path = pathOf(request);
          const copy = request.cache === 'reload' ? undefined : kept[path];
          return new Response(copy ?? online[path] ?? online['/']);
        },
        self: {
          addEventListener: (type: string, handler: Handler) => handlers.set(type, handler),
          skipWaiting: async () => {},
          clients: { claim: async () => {} },
        },
      }
    );
    const start = (type: string) =>
      new Promise<unknown>((resolve) =>
        handlers.get(type)!({ waitUntil: resolve, respondWith: () => {} })
      );
    /** Opens an address with the host gone, so only saved files can answer. */
    const open = async (url: string, mode = 'no-cors') => {
      online = {};
      const response = await new Promise<Response>((resolve) =>
        handlers.get('fetch')!({
          request: { url: SITE + url, method: 'GET', mode },
          waitUntil: () => {},
          respondWith: resolve,
        })
      );
      return response.text();
    };
    return { install: () => start('install'), activate: () => start('activate'), open };
  };
  return { saved, kept, visit };
};

const FIRST: Site = { '/': 'page 1', '/entry-1.js': 'code 1', '/memory-1.js': 'memory 1' };
const SECOND: Site = { '/': 'page 2', '/entry-2.js': 'code 2', '/memory-2.js': 'memory 2' };

const rejects = async (work: Promise<unknown>) => {
  const error = await work.then(() => undefined, String);
  assert.include(error, 'Not the right file');
};

describe('the offline copy of the website', () => {
  it('opens any page without internet', async () => {
    const worker = await makeBrowser().visit(FIRST, FIRST);
    await worker.install();
    await worker.activate();
    assert.strictEqual(await worker.open('/guess/guess-middle-2', 'navigate'), 'page 1');
    assert.strictEqual(await worker.open('/entry-1.js'), 'code 1');
  });

  it('saves nothing while the host sends the front page for a new script', async () => {
    const browser = makeBrowser();
    const { '/entry-2.js': _, ...missing } = SECOND;
    await rejects((await browser.visit(SECOND, missing)).install());
    assert.strictEqual(browser.saved.size, 0);
  });

  it('saves nothing while the host still has the old front page', async () => {
    const browser = makeBrowser();
    await rejects((await browser.visit(SECOND, { ...SECOND, '/': 'page 1' })).install());
    assert.strictEqual(browser.saved.size, 0);
  });

  it('uses what the browser just downloaded, and replaces a wrong copy', async () => {
    const browser = makeBrowser();
    browser.kept['/entry-1.js'] = 'code 1';
    browser.kept['/memory-1.js'] = 'cut off';
    const { '/entry-1.js': _, ...online } = FIRST;
    const worker = await browser.visit(FIRST, online);
    await worker.install();
    assert.strictEqual(await worker.open('/entry-1.js'), 'code 1');
    assert.strictEqual(await worker.open('/memory-1.js'), 'memory 1');
  });

  it('keeps the last version for pages that are still open, and drops older ones', async () => {
    const browser = makeBrowser();
    const third: Site = { '/': 'page 3', '/entry-3.js': 'code 3' };
    for (const site of [FIRST, SECOND]) {
      const worker = await browser.visit(site, site);
      await worker.install();
      await worker.activate();
      if (site === SECOND) {
        assert.strictEqual(await worker.open('/', 'navigate'), 'page 2');
        assert.strictEqual(await worker.open('/memory-1.js'), 'memory 1');
      }
    }
    const worker = await browser.visit(third, third);
    await worker.install();
    await worker.activate();
    assert.strictEqual(browser.saved.size, 2);
    assert.strictEqual(await worker.open('/memory-2.js'), 'memory 2');
  });
});
