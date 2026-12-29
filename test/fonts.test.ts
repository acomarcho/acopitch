import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { assert, it } from 'vitest';

const ROOT = join(import.meta.dirname, '..');
const FONTS = join(ROOT, 'assets/fonts');
/** Not in the original fonts either, so the system draws it. */
const FROM_SYSTEM = '♭';

/** Tells whether a font has a character, from the list of ranges in its `cmap` table (format 4). */
const readFont = (file: string) => {
  const font = readFileSync(join(FONTS, file));
  const cmap = font.readUInt32BE(font.indexOf('cmap') + 8);
  const table = cmap + font.readUInt32BE(cmap + 8);
  assert.strictEqual(font.readUInt16BE(table), 4);
  const size = font.readUInt16BE(table + 6);
  const ends = table + 14;
  const starts = ends + size + 2;
  const ranges = Array.from({ length: size / 2 }, (_, i) => ({
    start: font.readUInt16BE(starts + 2 * i),
    end: font.readUInt16BE(ends + 2 * i),
  }));
  return (code: number) => ranges.some(({ start, end }) => start <= code && code <= end);
};

it('has every character of the source in every font', () => {
  const source = readdirSync(join(ROOT, 'src'), { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.tsx?$/.test(file))
    .map((file) => readFileSync(join(ROOT, 'src', file), 'utf8'))
    .join('');
  const used = [...new Set(source)].filter((char) => char >= ' ' && !FROM_SYSTEM.includes(char));
  const fonts = readdirSync(FONTS).filter((file) => file.endsWith('.ttf'));
  assert.strictEqual(fonts.length, 3);
  for (const font of fonts) {
    const has = readFont(font);
    assert.deepStrictEqual(
      used.filter((char) => !has(char.codePointAt(0)!)),
      [],
      `${font} misses these. Reword the text, or add them to LETTERS in scripts/make-fonts.py`
    );
  }
});
