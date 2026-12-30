// One font for words and one for scores, on every device: nothing picks its own.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const root = new URL('../', import.meta.url), read = (p) => readFileSync(new URL(p, root), 'utf8');
const list = (dir, end) => readdirSync(new URL(dir, root)).filter((f) => f.endsWith(end)).map((f) => dir + f);

test('styles use the two fonts of the game', () => {
  for (const f of list('css/', '.css').filter((p) => p !== 'css/fonts.css')) for (const [, value] of read(f).matchAll(/font(?:-family)?:([^;}]+)/g)) assert.ok(/var\(--(display|digits)\)|^\s*inherit/.test(value), `${f}: ${value}`);
  for (const [, file] of read('css/fonts.css').matchAll(/url\(\.\.\/([^)]+)\)/g)) assert.ok(existsSync(new URL(file, root)), file);
  for (const page of ['index.html', 'phone.html']) assert.match(read(page), /css\/fonts\.css/);
});

test('signs and boards that are painted use them too', () => {
  for (const f of [...list('js/', '.js'), ...list('js/sports/', '.js')]) for (const [line] of read(f).matchAll(/\.font = [^;]+;/g)) assert.match(line, /\$\{(FONT|DIGITS)\}/, `${f}: ${line}`);
});
