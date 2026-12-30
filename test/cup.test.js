// The hole: dropping in, the rim, the flag, and the club for the next shot.
import test from 'node:test';
import assert from 'node:assert/strict';
import { launch, stepBall, suggestClub, CLUBS } from '../js/physics.js';
import { COURSES, surfaceAt, heightAt } from '../js/course.js';

const DT = 1 / 120;
const hole = { ...COURSES.lake[0], trees: [], bunkers: [], water: [], green: { x: 0, z: 0, rx: 100, rz: 100, y: 0 }, cup: { x: 0, z: -5 }, bounds: { minX: -400, maxX: 400, minZ: -400, maxZ: 400 } };
/** A ball rolling north, `off` metres beside the middle, at `speed` when it reaches the hole. */
function roll(off, speed) {
  const ball = launch({ hole, pos: { x: off, z: -4.4 }, club: 'putter', power: 0.5, aim: 0 });
  ball.vx = 0; ball.vz = -Math.sqrt(speed ** 2 + 2 * 0.9 * 0.6);
  return finish(ball);
}
function finish(ball) {
  const seen = []; let deepest = 0, n = 0;
  while (ball.mode === 'fly' || ball.mode === 'roll') {
    stepBall(hole, ball, DT); seen.push(...ball.events.splice(0));
    deepest = Math.min(deepest, ball.y - heightAt(hole, ball.x, ball.z));
    assert.ok(n++ < 6000 && Number.isFinite(ball.x + ball.y + ball.z), 'it ends');
  }
  return { ball, seen, deepest, past: -5 - ball.z };
}

test('a gentle ball falls into the hole and rattles', () => {
  for (const off of [0, 0.1, -0.2]) {
    const r = roll(off, 1.2);
    assert.equal(r.ball.mode, 'holed'); assert.ok(r.deepest < -0.15, 'it is seen falling');
    assert.ok(r.seen.includes('rattle')); assert.ok(!r.seen.includes('rim')); assert.equal(r.seen.filter((e) => e === 'holed').length, 1);
  }
});
test('a firm ball in the middle hits the back edge, pops up and drops in', () => {
  const r = roll(0, 3.6);
  assert.equal(r.ball.mode, 'holed'); assert.ok(r.seen.includes('rim')); assert.ok(r.seen.includes('lip in'));
});
test('a firm ball off centre goes round the rim: a little too fast drops, faster spins out, the same on both sides', () => {
  for (const side of [1, -1]) {
    const inn = roll(0.18 * side, 2.4), out = roll(0.18 * side, 3.6);
    assert.equal(inn.ball.mode, 'holed'); assert.ok(inn.seen.includes('lip in'));
    assert.equal(out.ball.mode, 'rest'); assert.ok(out.seen.includes('lip'));
    assert.ok(Math.abs(out.ball.x) > 0.3, 'it leaves in another direction'); assert.ok(out.ball.x * side < 0, 'round the hole');
  }
});
test('lipping out never leaves a longer putt than missing the hole altogether', () => {
  for (const speed of [3.2, 3.8, 4.4, 5]) for (const off of [0, 0.12, 0.2]) {
    const r = roll(off, speed), miss = roll(0.5, speed);
    if (r.ball.mode === 'rest') assert.ok(Math.hypot(r.ball.x, r.ball.z + 5) <= Math.hypot(miss.ball.x, miss.ball.z + 5) + 0.3, `${off} ${speed}`);
  }
});
test('much too fast goes straight over', () => { const r = roll(0, 7); assert.equal(r.ball.mode, 'rest'); assert.ok(r.past > 15); assert.ok(!r.seen.includes('rim')); });
test('a ball in the air hits the flag and drops close by', () => {
  const ball = launch({ hole, pos: { x: 0, z: -1 }, club: 'wedge', power: 0.3, aim: 0 });
  Object.assign(ball, { y: 1.5, vx: 0, vy: 0, vz: -14, spinBack: 0 });
  const r = finish(ball);
  assert.ok(r.seen.includes('flag')); assert.ok(r.ball.mode === 'holed' || Math.hypot(r.ball.x, r.ball.z + 5) < 2.5);
});
test('the club that comes up by itself can do the job, on every hole', () => {
  let short = 0, all = 0;
  for (const holes of Object.values(COURSES)) for (const h of holes) {
    if (h.mini) continue;
    for (const share of [0.95, 0.8, 0.6, 0.45, 0.3, 0.2, 0.1]) for (const side of [-12, 0, 12]) {
      const pos = { x: h.cup.x + (h.tee.x - h.cup.x) * share + side, z: h.cup.z + (h.tee.z - h.cup.z) * share }, here = surfaceAt(h, pos.x, pos.z), left = Math.hypot(pos.x - h.cup.x, pos.z - h.cup.z);
      if (here === 'water' || here === 'out' || here === 'bunker') continue;
      const club = suggestClub(h, pos); assert.ok(CLUBS[club]);
      if (left > 80 && left < 200) { all++; if (CLUBS[club].carry + 20 < left) short++; }
      if (club === 'putter') assert.ok(left < 36);
    }
  }
  console.log(`too short a club: ${short} of ${all} (water in the way)`);
  assert.ok(short / all < 0.2);
});
test('long grass and wind ask for more club, short grass by the green for the putter', () => {
  const open = { ...hole, green: { x: 0, z: 0, rx: 8, rz: 8, y: 0 }, cup: { x: 0, z: 0 }, path: [{ x: 0, z: 400 }, { x: 0, z: 0 }], width: 20 };
  assert.equal(suggestClub(open, { x: 0, z: 84 }), 'wedge');
  assert.equal(suggestClub(open, { x: 0, z: 84 }, { x: 0, z: 7 }), 'short', 'against the wind');
  assert.equal(suggestClub(open, { x: 0, z: 10 }), 'putter');
  assert.equal(suggestClub(open, { x: 0, z: 40 }), 'sand');
});
