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

test('karts: held a little crooked in the countdown is straight ahead, for both ways of holding it', () => {
  for (const top of [1, -1]) for (const crooked of [-10, -5, 8, 12]) {
    const d = new SteerDetector(); let t = 0;
    const hold = (deg, ms) => { const a = deg * Math.PI / 180, f = -9.8 * Math.cos(0.6); for (let i = 0; i < ms / 17; i++) { t += 17; d.push({ t, rz: 0, gx: f * Math.cos(a) * top, gy: f * Math.sin(a) * top, gz: -9.8 * Math.sin(0.6) }); } };
    hold(0, 500); d.expect('lineup'); hold(crooked, 3000); d.expect(undefined); hold(crooked, 300);
    assert.equal(d.steer, 0, `${crooked}: ${d.steer}`);
    hold(crooked + 25, 800); const right = d.steer; hold(crooked - 25, 800);
    assert.ok(right > 0.4 && Math.abs(right + d.steer) < 0.03, `as much to the left as to the right: ${right} ${d.steer}`);
  }
});

test('karts: somebody who turns the wheel hard in the countdown does not move the middle', () => {
  const d = new SteerDetector(); let t = 0;
  const hold = (deg, ms) => { const a = deg * Math.PI / 180; for (let i = 0; i < ms / 17; i++) { t += 17; d.push({ t, rz: 0, gx: -9.8 * Math.cos(a), gy: -9.8 * Math.sin(a), gz: 0 }); } };
  d.expect('lineup'); hold(0, 1500); hold(45, 1500); d.expect(undefined); hold(0, 600); assert.equal(d.steer, 0);
});
