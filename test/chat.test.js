import test from 'node:test';
import assert from 'node:assert/strict';
import { besideCard, MAX_TEXT, cleanText, createLimiter } from '../js/chat.js';

test('text is trimmed, shortened and stripped of control characters', () => {
  assert.equal(cleanText('  hi \n\u202E there\u0000 '), 'hi there');
  assert.equal(Array.from(cleanText('🐐'.repeat(200))).length, MAX_TEXT);
  for (const bad of [null, undefined, 5, {}, []]) assert.equal(cleanText(bad), '');
});
test('the limiter allows a burst, then slows down', () => {
  const allow = createLimiter({ burst: 3, every: 1000 });
  assert.deepEqual([0, 1, 2, 3].map((t) => allow(100000 + t)), [true, true, true, false]);
  assert.equal(allow(101200), true);
  assert.equal(allow(101300), false);
});

test('who only watches cheers once in a while', async () => {
  const { createLimiter, FAN } = await import('../js/chat.js'), may = createLimiter(FAN); let n = 0;
  for (let t = 10000; t < 40000; t += 100) if (may(t)) n++;
  assert.ok(n >= 4 && n <= 6, `${n} in half a minute`);
});
test('a cheer goes up beside the results, never over the numbers', () => {
  const card = { left: 200, right: 1000 }; for (let n = 0; n < 6; n++) { const s = besideCard(card, 1280, n); assert.ok(s.left + s.width <= 200 || s.left >= 1000); }
  assert.deepEqual(besideCard({ left: 20, right: 1100 }, 1280, 0), { left: 1100, width: 180 }); assert.equal(besideCard({ left: 10, right: 1270 }, 1280), null);
});
