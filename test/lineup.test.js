import test from 'node:test';
import assert from 'node:assert/strict';
import { OrientationPointer } from '../js/pointer.js';
import { SteerDetector } from '../js/motion-kart.js';

test('line up: the middle stays where it was lined up, even when the game starts while pointing elsewhere', () => {
  const before = new OrientationPointer();
  before.centre({ alpha: 100, beta: 70, gamma: 0 });
  const game = new OrientationPointer(), aside = { alpha: 88, beta: 70, gamma: 0 };
  game.adopt(before.lined, aside);
  for (let i = 0; i < 60; i++) game.update(aside, 1 / 60);
  assert.ok(game.x > 0.4 && game.x < 0.55, `right of the middle ${game.x}`);
  for (let i = 0; i < 60; i++) game.update({ alpha: 100, beta: 70, gamma: 0 }, 1 / 60);
  assert.ok(Math.abs(game.x) < 0.02 && Math.abs(game.y) < 0.02, 'back in the middle');
});

test('karts: the way the phone is held in the countdown is level, not the way it was held in the garage', () => {
  const d = new SteerDetector(); let t = 0;
  const hold = (back, ms) => { const b = back * Math.PI / 180; for (let i = 0; i < ms / 17; i++) { t += 17; d.push({ t, rz: 0, gx: -9.8 * Math.cos(b), gy: 0, gz: -9.8 * Math.sin(b) }); } };
  d.expect(undefined); hold(20, 2000);
  d.expect('lineup'); hold(20, 1000); hold(60, 3000); // sits back during the countdown
  assert.ok(d.lean === 0, `${d.lean}`); d.expect(undefined); hold(60, 500);
  assert.ok(d.lean === 0, `level ${d.lean}`);
  hold(25, 800); assert.ok(d.lean > 0.8, `leaning forward ${d.lean}`);
});
