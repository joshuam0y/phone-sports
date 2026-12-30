import test from 'node:test';
import assert from 'node:assert/strict';
import { clockText, showClock } from '../js/clock.js';

test('a clock reads like the one in a stadium', () => {
  assert.deepEqual([75, 60, 59.2, 10, 9, 0, -3, NaN].map((s) => clockText(s)), ['1:15', '1:00', '1:00', '0:10', '0:09', '0:00', '0:00', '0:00']);
  assert.deepEqual([75, 10, 9.99, 0.04].map((s) => clockText(s, true)), ['1:15', '0:10', '9.9', '0.0']);
});
test('no time, no clock; the last ten seconds are marked', () => {
  const el = { hidden: false, textContent: '', dataset: {} };
  showClock(el, null); assert.equal(el.hidden, true);
  showClock(el, 42); assert.deepEqual([el.hidden, el.textContent, el.dataset.late], [false, '0:42', 'false']);
  showClock(el, 7.35, true); assert.deepEqual([el.textContent, el.dataset.late], ['7.3', 'true']);
});
