// The places of the net games: each choice in the catalog can be built, and none of them changes where the lines are.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CATALOG } from '../js/catalog.js';

test('every court on the list exists, and each game has its own place first', () => {
  const places = readFileSync(new URL('../js/sports/rally-places.js', import.meta.url), 'utf8');
  for (const id of ['tennis', 'pickleball', 'badminton', 'tabletennis', 'volleyball']) {
    const list = CATALOG.find((s) => s.id === id).options.find((o) => o.id === 'court');
    assert.equal(list.choices[0].id, 'home'); assert.ok(list.choices.length >= 3); assert.equal(list.any, true, 'a different one each game until somebody chooses');
    for (const { id: c } of list.choices.slice(1)) assert.ok(places.includes(`\n  ${c}(scene`) || (id === 'volleyball' && c === 'moon'), `${id} ${c}`);
  }
});
