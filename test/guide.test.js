// The How to play page is written by tools/guide.mjs from the catalog and the lessons. A new game or a changed lesson means: run it again.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CATALOG } from '../js/catalog.js';
import { html } from '../tools/guide.mjs';

test('the How to play page is up to date: node tools/guide.mjs writes it', () => {
  assert.equal(readFileSync(new URL('../guide.html', import.meta.url), 'utf8'), html);
  for (const page of ['../index.html', '../README.md']) assert.match(readFileSync(new URL(page, import.meta.url), 'utf8'), new RegExp(`\\b${CATALOG.length} games`), 'the number of games');
});
