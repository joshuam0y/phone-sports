// The surprise course, the map of a hole, and distances in yards and feet.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/rules.js';
import { COURSES } from '../js/course.js';
import { CLUBS } from '../js/physics.js';
import { landing } from '../js/advice.js';
import { holeFrom, holeKey, holeView } from '../js/hole-map.js';
import { far, farParts, mph, yards } from '../js/units.js';

test('a surprise course is another one than last time, and all of them come up', () => {
  let n = 0; const random = () => (n = (n * 16807 + 11) % 2147483647) / 2147483647;
  const g = R.createGame([{ id: 'a', name: 'a', color: '#fff' }], { random }), seen = new Set();
  for (let i = 0, last = ''; i < 60; i++) {
    R.startGame(g, 'any');
    assert.ok(R.ROUNDS.includes(g.course)); assert.notEqual(g.course, last);
    last = g.course; seen.add(last); R.endGame(g);
  }
  assert.equal(seen.size, R.ROUNDS.length);
  R.startGame(g, 'snow'); assert.equal(g.course, 'snow', 'a chosen course stays the chosen one');
});

test('the map shows ball, flag and landing spot of every hole, flag above the ball, and left stays left', () => {
  for (const [course, holes] of Object.entries(COURSES)) holes.forEach((hole, i) => {
    assert.deepEqual(holeKey(hole), [course, i]); assert.equal(holeFrom([course, i]), hole);
    const pos = hole.tee, land = landing({ hole, pos: { x: pos.x, z: pos.z }, club: 'driver', wind: { x: 3, z: 2 }, aim: 0.3, power: 1 });
    for (const [w, h] of [[150, 190], [300, 460], [240, 120]]) {
      const v = holeView(hole, pos, w, h, land), ball = v.to(pos), cup = v.to(hole.cup), l = v.to(land);
      for (const [x, y] of [ball, cup, l]) assert.ok(x >= 0 && x <= w && y >= 0 && y <= h, `${course} ${i}: ${x} ${y} on ${w}x${h}`);
      assert.ok(cup[1] < ball[1] && Math.abs(cup[0] - ball[0]) < 0.01);
      const back = v.from(...l); assert.ok(Math.hypot(back[0] - land.x, back[1] - land.z) < 1e-6);
    }
  });
  assert.equal(holeFrom(['toString', 0]), null); assert.equal(holeFrom(null), null); assert.equal(holeFrom(['lake', 99]), null);
});

test('yards for shots, feet for putts', () => {
  assert.equal(yards(CLUBS.iron.carry), 164); assert.deepEqual(farParts(100), ['109', 'yards']);
  assert.equal(far(3), '10 feet'); assert.equal(far(0.3), '1 foot'); assert.equal(far(0), '1 foot'); assert.equal(mph(4.47), 10);
});
