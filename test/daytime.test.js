import test from 'node:test';
import assert from 'node:assert/strict';
import { dayLook, sunTimes } from '../js/daytime.js';

const at = (month, day, hour) => new Date(2026, month - 1, day, hour);
test('the sun is up longer in summer, and always rises before it sets', () => {
  for (let m = 1; m <= 12; m++) { const { rise, set } = sunTimes(at(m, 15, 12)); assert.ok(rise > 3 && rise < 9, `${m}: ${rise}`); assert.ok(set > 15 && set < 22, `${m}: ${set}`); }
  const length = (d) => { const s = sunTimes(d); return s.set - s.rise; };
  assert.ok(length(at(6, 21, 12)) > length(at(12, 21, 12)) + 5);
});
test('the park is lit at night and bright at noon, and never jumps', () => {
  assert.equal(dayLook(at(12, 30, 23)).lit, 1); assert.equal(dayLook(at(12, 30, 2)).stars, 1); assert.equal(dayLook(at(6, 21, 13)).lit, 0);
  for (const [m, d] of [[12, 30], [6, 21], [3, 20]]) { let last = null; for (let i = 0; i < 24 * 60; i++) { const L = dayLook(new Date(2026, m - 1, d, 0, i)); assert.ok(L.sky.every((c) => /^#[0-9a-f]{6}$/.test(c))); if (last) assert.ok(Math.abs(L.lit - last.lit) < 0.05 && Math.abs(L.sun[1] - last.sun[1]) < 0.05); last = L; } }
});
