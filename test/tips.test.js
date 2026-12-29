import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG } from '../js/catalog.js';
import { TIPS, pressFor, tipOf } from '../js/tips.js';

test('every sport has tips that fit on a phone', () => {
  for (const { id } of CATALOG) {
    assert.ok(TIPS[id]?.length >= 3, id);
    for (const t of TIPS[id]) assert.ok(t.length <= 62, `${id}: ${t.length} ${t}`);
    assert.notEqual(tipOf(id, 0), tipOf(id, 1));
  }
});
test('only the sports where something is let go of ask for a press', () => {
  const press = CATALOG.filter((s) => /hold/.test(pressFor(s.id, s.modes[0].id))).map((s) => s.id).sort();
  assert.deepEqual(press, ['archery', 'bowling', 'darts']);
});
