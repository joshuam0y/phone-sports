import test from 'node:test';
import assert from 'node:assert/strict';
import { createWatch, GUESS_TIME } from '../js/watch.js';
import * as R from '../js/rules.js';

test('watching: people walk and jump along the edge and never leave it', () => {
  const w = createWatch(); w.sync(['a', 'b']);
  w.move('a', 5); w.move('nobody', 1); w.move('b', NaN); w.jump('b'); w.jump('b');
  let top = 0; for (let i = 0; i < 600; i++) { w.frame(1 / 60); top = Math.max(top, w.fans()[1][2]); }
  const [a, b] = w.fans(); assert.equal(a[1], 0.98); assert.ok(top > 0.15 && top < 0.6); assert.equal(b[2], 0, 'back on the ground');
  w.sync(['b']); assert.deepEqual(w.fans().map((f) => f[0]), ['b']);
});
test('watching: a computer follows the first pick of the people at it, until they play again', () => {
  const w = createWatch(); w.sync(['a', 'b']); w.pick('x', 'c'); assert.equal(w.follow(['x', 'a', 'b']), null);
  w.pick('b', 'c'); assert.equal(w.follow(['a', 'b']), 'c'); assert.equal(w.follow(['a']), null);
  w.pick('b', null); assert.equal(w.follow(['b']), null);
  w.pick('b', 'c'); w.sync(['a']); assert.equal(w.follow(['b']), null);
});
test('guess the winner: one guess, only at the start, one point, and again in the next game', () => {
  const w = createWatch(); w.sync(['a', 'b']); assert.ok(!w.guess('a', 'c', 0), 'no game yet');
  w.round(1, 1000); assert.ok(w.guess('a', 'c', 2000)); assert.ok(!w.guess('a', 'd', 3000)); assert.ok(!w.guess('b', 'd', 1000 + GUESS_TIME * 1000 + 1));
  assert.deepEqual(w.settle(['c']), ['a']); assert.deepEqual(w.settle(['c']), [], 'counted once'); assert.deepEqual(w.guessed('a'), { who: 'c', right: true, points: 1 });
  w.round(1, 9000); assert.ok(w.guessed('a'), 'the same game'); w.round(2, 9000); assert.equal(w.guessed('a'), null); assert.ok(w.guess('a', 'd', 9001)); assert.deepEqual(w.settle(['c']), []); assert.equal(w.points('a'), 1);
});
test('watching from another computer: the same picture, and nonsense gets nowhere', () => {
  const w = createWatch(), far = createWatch(), alias = (id) => ({ a: 'p2', c: 'p0' })[id]; w.sync(['a']); w.pick('a', 'c');
  far.apply(JSON.parse(JSON.stringify(w.snapshot(alias)))); assert.equal(far.fans()[0][0], 'p2'); assert.equal(far.follow(['p2']), 'p0');
  far.apply({ fans: [['<b>', 1, 1, 1], ['p1', 'x', 0, 1], ['p3', 9, 9, 1], 7], picks: { p1: '<i>', __proto__: 1 } }); assert.deepEqual(far.fans(), [['p3', 1, 2, 1]]); assert.equal(far.follow(['p1']), null);
  far.apply(null); assert.deepEqual(far.fans(), []);
});
test('eighteen colours: all different, each with a name, and white words stay readable on them', () => {
  assert.equal(new Set(R.ALL_COLORS).size, 18); assert.equal(new Set(R.COLOR_NAMES).size, 18); assert.deepEqual(R.ALL_COLORS.slice(0, 8), R.COLORS);
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const lab = (h) => { const [r, g, b] = rgb(h), f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116), x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95), y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; };
  R.ALL_COLORS.forEach((a, i) => { const [r, g, b] = rgb(a); assert.ok(1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05) > 2.2, a); for (const c of R.ALL_COLORS.slice(i + 1)) { const p = lab(a), q = lab(c); assert.ok(Math.hypot(...p.map((v, k) => v - q[k])) > 20, `${a} ${c}`); } });
});
