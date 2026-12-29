import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanInput, createLag, createSeen } from '../js/arcade.js';
import { CATALOG, HOLD, cleanChoice, holdFor } from '../js/catalog.js';
import { TUNING } from '../js/motion.js';
import { RALLY_MODES, SPORT } from '../js/sports/rally-core.js';
import { MODES as BASEBALL } from '../js/sports/baseball-core.js';
import { MODES as BOWLING } from '../js/sports/bowling-core.js';

test('the menu matches the sport modules', () => {
  const modes = Object.fromEntries(CATALOG.map((s) => [s.id, s.modes]));
  assert.equal(CATALOG.length, 7);
  for (const id of Object.keys(SPORT)) {
    assert.deepEqual(modes[id], RALLY_MODES.map(({ id: m, name }) => ({ id: m, name })));
    assert.equal(CATALOG.find((s) => s.id === id).name, SPORT[id].name);
  }
  assert.deepEqual(modes.baseball, BASEBALL);
  assert.deepEqual(modes.bowling, BOWLING);
  for (const s of CATALOG) {
    assert.ok(holdFor(s));
    for (const kind of s.inputs) { assert.ok(TUNING[kind]); assert.ok(HOLD[kind]); }
  }
});

test('a choice from a phone is always one that exists', () => {
  assert.deepEqual(cleanChoice('bowling', 'quick'), { sport: 'bowling', mode: 'quick' });
  assert.deepEqual(cleanChoice('bowling', 'nonsense'), { sport: 'bowling', mode: 'full' });
  assert.deepEqual(cleanChoice('golf', 'quick'), { sport: 'golf', mode: 'lake' });
  for (const bad of ['chess', '__proto__', null, {}, 7]) assert.equal(cleanChoice(bad), null);
});

test('input is limited to its own fields and ranges', () => {
  assert.deepEqual(cleanInput({ t: 'racket', seq: 1, power: 9, side: 'fore', lift: -4, spin: NaN, evil: 1 }, ['racket']),
    { t: 'racket', power: 1.1, side: 'fore', lift: -1, spin: 0 });
  assert.deepEqual(cleanInput({ t: 'bowl', power: 0.5, spin: 0.2, angle: 3 }, ['bowl']), { t: 'bowl', power: 0.5, spin: 0.2, angle: 1 });
  assert.equal(cleanInput({ t: 'racket', power: 1, side: 'constructor' }, ['racket']), null);
  assert.equal(cleanInput({ t: 'racket', power: '1', side: 'fore' }, ['racket']), null);
  assert.equal(cleanInput({ t: 'bat', power: 1 }, ['racket']), null, 'the wrong kind for this sport');
  assert.deepEqual(cleanInput({ t: 'button', id: 'left' }, ['bowl'], [{ id: 'left' }]), { t: 'button', id: 'left' });
  assert.equal(cleanInput({ t: 'button', id: 'left' }, ['bowl'], []), null, 'not on that phone now');
});

test('a repeated message counts once', () => {
  const seen = createSeen(3);
  assert.deepEqual([5, 5, 6, 5, 7, 8, undefined].map(seen), [true, false, true, false, true, true, false]);
});

test('lag is half the median round trip, within limits', () => {
  const lag = createLag();
  assert.equal(lag.seconds, 0);
  for (const ms of [80, 90, 4000, NaN, -5, 100]) lag.add(ms);
  assert.equal(lag.seconds, 0.05);
  for (let i = 0; i < 7; i++) lag.add(3000);
  assert.equal(lag.seconds, 0.25);
});
