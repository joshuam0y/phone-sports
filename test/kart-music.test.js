import test from 'node:test';
import assert from 'node:assert/strict';
import { musicMood, TRACK_SONGS } from '../js/kart-music.js';
import { createKarts } from '../js/sports/kart-core.js';

const row = (lap, place, done = 0) => [0, 0, 0, 0, 0, 0, 0.8, 0, 0, 0, 0, 1, 0, 0, lap, place, done];
const frame = (ph, rows, run, t = 20) => ({ ph, t, k: rows, run, view: [0], left: -1 });

test('kart music: one song for each of the eight tracks', () => {
  assert.deepEqual([...TRACK_SONGS].sort(), ['candy', 'castle', 'city', 'coaster', 'crater', 'moon', 'park', 'volcano']);
});

test('kart music: loud in the race, louder and more intense on the last lap and the countdown', () => {
  const mid = musicMood(frame('race', [row(1, 1), row(1, 2)], [0.3, 3, 3]), 3, {});
  assert.ok(mid.level >= 0.8 && mid.heat === 0, 'normal race');
  const count = musicMood(frame('grid', [row(1, 1)], [0, 3, 3]), 3, {});
  assert.ok(count.heat > 0.5, 'countdown');
  const last = musicMood(frame('race', [row(3, 1), row(3, 2)], [0.3, 3, 3]), 3, {});
  assert.ok(last.heat >= 0.6 && last.level > mid.level, 'last lap');
  const stretch = musicMood(frame('race', [row(3, 1), row(3, 2)], [0.85, 3, 3]), 3, {});
  assert.equal(stretch.heat, 1, 'final stretch');
  const close = musicMood(frame('race', [row(3, 1), row(3, 2)], [0.4, 0.4, 3]), 3, {});
  assert.equal(close.heat, 1, 'close finish');
  assert.equal(musicMood(null, 3, {}).level, 0);
});

test('kart music: someone taking 1st turns up the excitement for a moment', () => {
  const m = {};
  musicMood(frame('race', [row(1, 1), row(1, 2)], [0.3, 3, 3], 10), 3, m);
  const same = musicMood(frame('race', [row(1, 1), row(1, 2)], [0.3, 3, 3], 11), 3, m);
  assert.equal(same.heat, 0);
  const took = musicMood(frame('race', [row(1, 2), row(1, 1)], [0.3, 3, 3], 12), 3, m);
  assert.ok(took.heat >= 0.9, 'lead changed');
  const later = musicMood(frame('race', [row(1, 2), row(1, 1)], [0.3, 3, 3], 20), 3, m);
  assert.equal(later.heat, 0, 'settles down');
});

test('kart music: the race frame says how far round the leader is and the gap to 2nd', () => {
  const g = createKarts({ mode: 'park', players: [{ id: 'p0', name: 'A', color: '#fff', avatar: {} }] });
  const f = g.frame();
  assert.equal(f.run.length, 3);
  assert.equal(f.run[2], 3);
  assert.ok(f.run.every(Number.isFinite));
  assert.equal(f.k[0].length, 23); // see K in kart-scene.js
});
