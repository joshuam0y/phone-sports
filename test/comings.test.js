import test from 'node:test';
import assert from 'node:assert/strict';
import { createComings } from '../js/comings.js';
import { ofHere, wordsHere } from '../js/whose.js';

function desk() {
  const said = [], timers = new Map(); let n = 0;
  const c = createComings((text, good) => said.push([text, good]), { later: (fn) => { timers.set(++n, fn); return n; }, stop: (id) => timers.delete(id) });
  return { c, said, wait() { const all = [...timers.values()]; timers.clear(); for (const fn of all) fn(); } };
}

test('a phone that is gone for a while is named, and so is its return', () => {
  const { c, said, wait } = desk();
  c.left('a', 'Dennis'); assert.deepEqual(said, []); wait();
  assert.deepEqual(said, [['Dennis\u2019s phone lost connection', false]]);
  assert.equal(c.back('a', 'Dennis'), 'back'); assert.deepEqual(said[1], ['Dennis is back', true]);
  assert.equal(c.back('a', 'Dennis'), null);
});

test('a phone that only blinked is never mentioned, somebody new is not "back", and leaving on purpose says so', () => {
  const { c, said, wait } = desk();
  c.left('a', 'Josh'); assert.equal(c.back('a', 'Josh'), 'blip'); wait(); assert.deepEqual(said, []);
  assert.equal(c.back('b', 'Mom'), null);
  c.left('b', 'Mom', true); wait(); assert.deepEqual(said, [['Mom left the room', false]]);
  c.left('x', undefined); wait(); assert.equal(said.length, 1);
});

test('a friend\u2019s computer is named after the people at it', () => {
  const { c, said, wait } = desk();
  c.screenLeft(['Dennis', 'Ana']); wait(); assert.equal(c.screenBack(), 'back'); assert.equal(c.screenBack(), null);
  assert.deepEqual(said.map((s) => s[0]), ['Dennis and Ana\u2019s computer lost connection', 'Dennis and Ana\u2019s computer is back']);
});

test('a screen only says what the people in front of it have to do', () => {
  const hud = { prompt: 'Swing!', call: ['GO!'], to: 1, away: 'Dennis is bowling' };
  assert.deepEqual(wordsHere(hud, new Set([0])), { prompt: 'Dennis is bowling', call: null });
  assert.deepEqual(wordsHere(hud, new Set([1])), { prompt: 'Swing!', call: ['GO!'] });
  assert.deepEqual(wordsHere(hud, null), { prompt: 'Swing!', call: ['GO!'] }, 'everybody at one screen');
  assert.equal(wordsHere({ prompt: 'Look!' }, new Set([0])).prompt, 'Look!', 'words for everybody');
  assert.deepEqual(ofHere([{ s: 2 }, null, { s: 0 }], new Set([0]), (p) => p.s), [{ s: 0 }]);
});

