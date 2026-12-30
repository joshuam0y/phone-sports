// What golf says after a shot, help with putting, the two quick games and mini golf.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/rules.js';
import { COURSES } from '../js/course.js';
import { launch, stepBall } from '../js/physics.js';
import { puttLine, slopeWords, swingWords } from '../js/advice.js';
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

test('a slow putt that would stop beside the hole curls in; a chip or a quick putt does not', () => {
  const hole = { ...COURSES.lake[0], trees: [], bunkers: [], water: [], green: { x: 0, z: 0, rx: 100, rz: 100, y: 0 }, cup: { x: 0, z: -5 }, bounds: { minX: -400, maxX: 400, minZ: -400, maxZ: 400 } };
  const roll = (off, reach, club = 'putter') => { const b = launch({ hole, pos: { x: off, z: 0 }, club, power: Math.sqrt(reach / 35), aim: 0 }); if (club !== 'putter') { Object.assign(b, { mode: 'roll', vx: 0, vy: 0, vz: -Math.sqrt(1.8 * reach) }); } let n = 0; while (b.mode === 'fly' || b.mode === 'roll') { stepBall(hole, b, 1 / 60); assert.ok(n++ < 3000); } return b; };
  for (const off of [0.3, -0.45, 0.55]) for (const reach of [4.9, 5.1]) assert.equal(roll(off, reach).mode, 'holed', `${off} ${reach}`);
  assert.equal(roll(0, 4.6).mode, 'holed', 'a little short');
  assert.equal(roll(0.5, 5, 'wedge').mode, 'rest'); assert.equal(roll(0.5, 7).mode, 'rest'); assert.equal(roll(0, 4.2).mode, 'rest');
});

test('the line of a putt is the way it rolls, and the words fit the ground', () => {
  const lane = COURSES.adventure[0], pos = { x: 0, z: 0 };
  const line = puttLine({ hole: lane, pos, aim: 0, power: 0.5 }), b = launch({ hole: lane, pos, club: 'putter', power: 0.5, aim: 0, faceDeg: 0 });
  while (b.mode === 'roll') stepBall(lane, b, 1 / 60);
  assert.ok(line.length > 20 && Math.hypot(line.at(-1)[0] - b.x, line.at(-1)[1] - b.z) < 0.2);
  assert.equal(slopeWords(lane, pos, { x: 0, z: -10 }), 'Flat');
  assert.equal(slopeWords(lane, { x: 2.5, z: -19.3 }, { x: 9, z: -19.3 }), 'Over a bump');
  assert.match(slopeWords(lane, { x: 3.5, z: -19.3 }, { x: 5.8, z: -19.3 }), /^Uphill/);
  assert.match(slopeWords(lane, { x: 5.8, z: -19.3 }, { x: 8, z: -19.3 }), /^Downhill/);
  assert.match(slopeWords(lane, { x: 7, z: -18 }, { x: 7, z: -20.6 }), /rolls to the right/); // walking north, and the ground falls to the east
});

test('how hard to swing has words for every strength, always with the green mark', () => {
  assert.deepEqual([0.1, 0.3, 0.5, 0.8, 1].map((n) => swingWords(n).split(' ')[0]), ['Tiny', 'Small', 'Medium', 'Big', 'Full']);
});
