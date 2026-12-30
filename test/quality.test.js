import test from 'node:test';
import assert from 'node:assert/strict';
import { createQuality, createSportQuality, MIN_QUALITY } from '../js/quality.js';

const SMOOTH = 1000 / 60;

function play(q, ms, duration) {
  let changes = 0;
  for (let t = 0; t < duration; t += ms) if (q.update(ms)) changes++;
  return changes;
}

for (const [name, make, between] of [
  ['main scene', createQuality, 20.3],
  ['sports', createSportQuality, 25],
]) {
  test(`${name}: quality drops after sustained lag but stops at 0.75`, () => {
    const q = make();
    assert.equal(q.value, 1);
    play(q, 40, 30000);
    assert.equal(q.value, MIN_QUALITY);
    assert.equal(MIN_QUALITY, 0.75);
  });

  test(`${name}: quality climbs back in steps after smooth frames`, () => {
    const q = make();
    play(q, 40, 30000);
    play(q, SMOOTH, 2000);
    assert.equal(q.value, 0.75, 'a short smooth patch is not enough');
    let previous = q.value, rises = 0;
    for (let t = 0; t < 30000; t += SMOOTH) {
      if (!q.update(SMOOTH)) continue;
      assert.ok(q.value > previous);
      assert.ok(q.value <= 1);
      assert.ok(q.value <= previous * 1.1 + 0.011);
      previous = q.value;
      rises++;
    }
    assert.equal(q.value, 1);
    assert.ok(rises >= 3);
  });

  test(`${name}: frame times between the two thresholds keep the current quality`, () => {
    const q = make();
    assert.equal(play(q, between, 20000), 0);
    assert.equal(q.value, 1);
    play(q, 40, 30000);
    assert.equal(play(q, between, 20000), 0);
    assert.equal(q.value, 0.75);
  });

  test(`${name}: loading and isolated spikes do not lower quality`, () => {
    const q = make();
    for (const ms of [2000, 200, 120, 100, 90, 80]) q.update(ms);
    q.reset();
    play(q, SMOOTH, 1000);
    for (let i = 0; i < 20; i++) {
      q.update(i % 2 ? 1500 : 180);
      play(q, SMOOTH, 300);
    }
    assert.equal(q.value, 1);
  });
}

test('sustained very slow frames still lower quality', () => {
  const q = createQuality();
  play(q, 300, 12000);
  assert.equal(q.value, 0.75);
});

test('a failed recovery waits longer before the next attempt', () => {
  const q = createQuality();
  play(q, 40, 30000);

  function untilChange(ms) {
    let t = 0;
    while (t < 60000) {
      t += ms;
      if (q.update(ms)) return t;
    }
    throw new Error('quality never changed');
  }

  const first = untilChange(SMOOTH);
  assert.ok(q.value > 0.75);
  untilChange(40);
  assert.equal(q.value, 0.75);
  const second = untilChange(SMOOTH);
  assert.ok(second > first + 2000);
});

test('invalid frame times are ignored', () => {
  const q = createQuality();
  play(q, SMOOTH, 1000);
  for (const ms of [0, -5, NaN, Infinity]) assert.equal(q.update(ms), false);
  assert.equal(q.value, 1);
});

test('the clock measures real frame times and skipped frames', () => {
  let now = 0;
  const q = createQuality({ clock: () => now });
  const tick = (ms) => { now += ms; return q.tick(); };
  for (let i = 0; i < 100; i++) tick(SMOOTH);
  tick(5000);
  for (let i = 0; i < 100; i++) { now += 5000; q.skip(); }
  tick(SMOOTH);
  assert.equal(q.value, 1);
  for (let i = 0; i < 300; i++) tick(40);
  assert.equal(q.value, 0.75);
});
