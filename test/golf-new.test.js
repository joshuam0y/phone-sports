// What golf says after a shot, help with putting, the two quick games and mini golf.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/rules.js';
import { readShot, shotParts } from '../js/units.js';

const YD = 0.9144;
const people = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: 'ABCDEFGH'[i], color: '#fff' }));

test('after a shot: how far it went and how far from the flag, in plain words', () => {
  assert.deepEqual(shotParts(142 * YD, 32 * YD), ['142 yards', '32 from the flag']);
  assert.deepEqual(shotParts(142 * YD, 3), ['142 yards', '10 feet from the flag']);
  const g = R.createGame(people(2)); R.startGame(g, 'lake');
  const cup = R.holeOf(g).cup;
  R.applySwing(g, 'p0', { power: 0.8, faceDeg: 0 });
  R.finishShot(g, { mode: 'rest', x: cup.x, y: 0, z: cup.z + 3 });
  assert.equal(g.message, 'On the green! 139 yards, 10 feet from the flag');
  assert.deepEqual(readShot(g.message), { head: 'On the green!', far: '139 yards', rest: '10 feet from the flag' });
  for (const other of ['Birdie!', 'In the water, +1', 'Picked up at 8. On to the next!', '', undefined]) assert.equal(readShot(other), null);
});
