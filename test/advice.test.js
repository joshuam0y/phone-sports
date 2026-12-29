import test from 'node:test';
import assert from 'node:assert/strict';
import { powerNeeded, shapeOf, tipFor } from '../js/advice.js';
import { launch, stepBall, suggestAim, suggestClub } from '../js/physics.js';
import { COURSES } from '../js/course.js';

test('a straight shot with the power asked for ends near the hole', () => {
  const hole = COURSES.lake[0], wind = { x: 0, z: 0 };
  for (const share of [1, 0.4, 0.12, 0.03]) {
    const pos = { x: hole.cup.x + (hole.tee.x - hole.cup.x) * share, z: hole.cup.z + (hole.tee.z - hole.cup.z) * share }, club = suggestClub(hole, pos);
    const power = powerNeeded({ hole, pos, club, wind });
    assert.ok(power > 0 && power <= 1, `${club} ${power}`);
    const ball = launch({ hole, pos, club, power, faceDeg: 0, aim: suggestAim(hole, pos), wind });
    for (let i = 0; i < 3000 && ['fly', 'roll'].includes(ball.mode); i++) stepBall(hole, ball, 1 / 60);
    const left = Math.hypot(ball.x - hole.cup.x, ball.z - hole.cup.z);
    assert.ok(ball.mode === 'holed' || left < 8, `${club}: ${left.toFixed(1)} m left`);
  }
});
test('out of reach asks for full power', () => {
  const hole = COURSES.lake[1];
  assert.equal(powerNeeded({ hole, pos: hole.tee, club: 'driver', wind: { x: 0, z: 0 } }), 1);
  assert.equal(powerNeeded({ hole, pos: null, club: 'driver' }), null);
});
test('slice and hook swap for left-handed players', () => {
  assert.equal(shapeOf(2), 'Straight');
  assert.equal(shapeOf(20), 'Big slice right');
  assert.equal(shapeOf(20, 'left'), 'Big hook right');
  assert.equal(shapeOf(-9), 'Slight hook left');
});
test('one tip, about what cost the most', () => {
  const tip = (o) => tipFor({ power: 0.7, need: 0.7, faceDeg: 0, club: 'iron', ...o });
  assert.match(tip({}), /Great/);
  assert.match(tip({ power: 1 }), /softer.*70%/);
  assert.match(tip({ power: 0.4 }), /harder.*70%/);
  assert.match(tip({ faceDeg: 22 }), /slice/);
  assert.match(tip({ faceDeg: 22, handed: 'left' }), /hook/);
  assert.match(tip({ need: 1, power: 1.1 }), /Great/);
});
