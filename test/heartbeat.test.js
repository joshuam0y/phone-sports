// The host's page keeps the game running when nobody can see it, and karts on a friend's screen do not stop when nothing comes for a moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHeartbeat } from '../js/heartbeat.js';
import { Mirror } from '../js/sports/baseball-kit.js';
import { playout } from '../js/playout.js';

test('a hidden page keeps drawing by its worker, a seen one by the screen, and never twice', () => {
  let now = 0, hid = false, beat = null, stopped = 0, waiting = [], drawn = [], playing = true;
  const heart = createHeartbeat((t) => { drawn.push(t); heart.next(); }, () => playing, { now: () => now, ask: (fn) => waiting.push(fn), hidden: () => hid, ticker: (fn) => { beat = fn; return () => { stopped++; beat = null; }; } });
  const show = () => waiting.splice(0).forEach((fn) => fn(now));
  heart.next(); heart.next();
  for (let i = 0; i < 60; i++) { now += 16; show(); }
  assert.equal(drawn.length, 60); assert.equal(beat, null);
  hid = true; heart.look(); heart.look(); drawn = [];
  for (let i = 0; i < 90; i++) { now += 33; beat(); }
  assert.equal(drawn.length, 90, 'the game goes on'); assert.equal(waiting.length, 1, 'and only one picture is asked for');
  playing = false; drawn = []; now += 33; beat(); assert.equal(drawn.length, 0, 'nobody there: it rests');
  hid = false; heart.look(); assert.equal(stopped, 1);
  now += 16; show(); assert.equal(drawn.length, 1);
});

test('karts roll on for a moment when the line is silent, and a jump is not made longer', () => {
  playout.reset();
  const m = new Mirror(['k'], [], true, { key: 'k', most: [6, 2, 6, 0.6] }), pic = (x, z) => ({ ph: 'race', k: [[x, 0, z, 0.1, 3]] });
  const at = (stamp, s) => { playout.stamp = stamp; m.push(s); };
  at(1000, pic(0, 0)); at(1033, pic(0.8, 0)); at(1066, pic(1.6, 50));
  playout.time = 1050; assert.ok(m.now().k[0][0] > 0.8);
  playout.time = 1132; const k = m.now().k[0];
  assert.ok(Math.abs(k[0] - 3.2) < 0.01, `${k[0]}`); assert.equal(k[2], 50); assert.equal(k[4], 3);
  playout.time = 9000; assert.ok(m.now().k[0][0] < 1.6 + 0.8 * 8, 'but not for ever');
  playout.reset();
});
