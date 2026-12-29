import test from 'node:test';
import assert from 'node:assert/strict';
import { createCrowd } from '../js/crowd.js';

const local = (s, aim = 0) => ({ r: s.x * Math.cos(aim) + s.z * Math.sin(aim), f: s.x * Math.sin(aim) - s.z * Math.cos(aim) });
function crowd(ids, club = 'driver', aim = 0) {
  const c = createCrowd();
  c.setShot('me', { x: 0, z: 0 }, aim, club);
  c.setMembers(ids);
  return c;
}
const run = (c, seconds, each = () => {}) => { const bumps = []; for (let t = 0; t < seconds * 60; t++) { each(t * 1000 / 60); bumps.push(...c.update(1 / 60, t * 1000 / 60)); } return bumps; };

test('nobody can reach the golfer or the line of play, however they push', () => {
  for (const club of ['driver', 'putter']) for (let a = 0; a < 16; a++) {
    const c = crowd(['a', 'b', 'c'], club);
    run(c, 6, (now) => { for (const id of ['a', 'b', 'c']) { c.move(id, Math.cos(a / 16 * 6.283), Math.sin(a / 16 * 6.283), now); if (now % 700 < 17) c.jump(id); }
      for (const id of ['a', 'b', 'c']) { const { r, f } = local(c.spot(id)); assert.ok(Math.abs(r) > 2.3 && f > 0.4 && f < 6.3, `${club} ${r} ${f}`); } });
  }
});
test('aiming does not move the others until it turns a long way', () => {
  const c = crowd(['a']);
  const before = c.spot('a');
  c.setShot('me', { x: 0, z: 0 }, 0.4, 'driver');
  assert.deepEqual(c.spot('a'), before);
  c.setShot('me', { x: 0, z: 0 }, 1.5, 'driver');
  assert.ok(Math.abs(local(c.spot('a'), 1.5).r) > 1.2);
});
test('people bump, are pushed apart and never overlap', () => {
  const c = crowd(['a', 'b']);
  const bumps = run(c, 4, (now) => {
    const a = local(c.spot('a')), b = local(c.spot('b'));
    c.move('a', b.r - a.r, b.f - a.f, now);
  });
  assert.ok(bumps.length > 0);
  const a = c.spot('a'), b = c.spot('b');
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 0.7);
});
test('a silent stick stops, a jump lands, bad input is ignored', () => {
  const c = crowd(['a']);
  c.move('a', 0, 1, 0);
  run(c, 3);
  assert.ok(c.spot('a').speed < 0.02);
  c.jump('a');
  c.update(1 / 60, 0);
  assert.ok(c.spot('a').h > 0);
  run(c, 2);
  assert.equal(c.spot('a').h, 0);
  for (const bad of [NaN, Infinity, 'x', null, {}]) c.move('a', bad, bad, 0);
  run(c, 1);
  assert.ok(Number.isFinite(c.spot('a').x));
});
test('the area moves to the dry side, and people keep their place in it', () => {
  const c = crowd(['a', 'b']);
  c.setShot('b', { x: 50, z: -100 }, 0, 'iron', (x) => x > 51);
  c.setMembers(['a', 'me']);
  assert.ok(c.spot('a').x < 48);
  assert.equal(c.spot('b'), null);
});
