import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

test('every style sheet is used by one of the two pages', () => {
  const pages = ['index.html', 'phone.html'].map((f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')).join('');
  for (const f of readdirSync(new URL('../css/', import.meta.url))) if (f.endsWith('.css')) assert.ok(pages.includes(`css/${f}`), f);
});
