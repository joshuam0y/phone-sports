// Every way to play, map and choice has a drawing of its own, so that nobody has to read to pick.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG, iconOf } from '../js/catalog.js';
import { MODE_ICONS } from '../js/mode-icons.js';

test('every way to play and every choice has its own drawing', () => {
  for (const s of CATALOG) {
    if (s.id !== 'karts' && s.modes.length > 1) { // the kart tracks have pictures of the track itself
      assert.ok(s.modes.every((m) => m.icon), `${s.id}: a mode has no drawing`);
      assert.equal(new Set(s.modes.map((m) => iconOf(s, m))).size, s.modes.length, `${s.id}: two modes look the same`);
    }
    for (const o of s.options ?? []) {
      assert.ok(o.choices.every((c) => c.icon), `${s.id}/${o.id}: a choice has no drawing`);
      assert.equal(new Set(o.choices.map((c) => c.icon)).size, o.choices.length, `${s.id}/${o.id}: two choices look the same`);
    }
  }
});

test('every drawing is used and complete', () => {
  const ids = new Set(CATALOG.flatMap((s) => [...s.modes.flatMap((m) => [`${s.id}/${m.id}`, `*/${m.id}`]), ...(s.options ?? []).flatMap((o) => o.choices.map((c) => `${o.id}/${c.id}`))]));
  for (const [id, icon] of Object.entries(MODE_ICONS)) { assert.ok(ids.has(id), `${id} is not in the catalog`); assert.doesNotMatch(icon, /undefined|NaN/, id); }
});
