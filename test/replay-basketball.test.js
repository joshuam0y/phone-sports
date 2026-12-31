import test from 'node:test';
import assert from 'node:assert/strict';
import { attachReplays } from '../js/replay.js';
import { replay } from '../js/sports/basketball.js';

test('basketball: a block is shown again once play has stopped, from the shot before it', () => {
  const drawn = [], view = { render: (f) => drawn.push(f.n), event() {} }, r = attachReplays({ sport: { view }, module: { replay }, file: 'basketball', sound: { event() {} } });
  let n = 0; const go = (sec) => { for (let i = 0; i < sec * 60; i++) view.render({ n: n += 1.5, ball: [0, 2, 3] }, 1 / 60); };
  go(2); view.event('shot'); const at = n; go(0.3); view.event('block'); go(3); view.event('shot'); go(1); view.event('encore', 'block'); drawn.length = 0;
  let shown = 0; for (let i = 0; i < 600; i++) if (r.tick(1 / 60)) shown++;
  assert.ok(shown > 60, `${shown}`); assert.ok(Math.min(...drawn) < at && Math.max(...drawn) < at + 1.6 * 90 && Math.max(...drawn) > at + 60, `${at}: ${Math.min(...drawn)} to ${Math.max(...drawn)}`);
});

test('basketball: a replay is watched from where nobody stands right in front of the camera, and from one place all the way', () => {
  const near = { ph: 'play', ball: [0.4, 2.4, 1.4], k: [[0, 0.4, 1.4, 0, 9, 0, 0.4, 1, 0], [1, 2.4, 2.6, 0, 0, 0, 0, 1, 9], [2, -3, 6, 0, 0, 0, 0, 1, 9]] };
  const frames = [-0.3, 0, 0.5, 1, 1.4].map((s) => ({ f: near, s })), gap = (angle) => Math.min(...frames.map(({ f, s }) => { const { eye } = replay.camera(f, s, angle); return Math.min(...f.k.map((q) => Math.hypot(q[1] - eye[0], 1.8 + q[6] - eye[1], q[2] - eye[2]))); }));
  assert.ok(gap() < 1, `the usual place is right behind a hat: ${gap()}`); const angle = replay.view(frames); assert.ok(gap(angle) >= 1.7, `${gap(angle)}`);
  assert.deepEqual(replay.view(frames.map((q) => ({ ...q, f: { ...near, k: [near.k[0]] } }))), { side: 1, out: 1, up: 0 }); // nobody else about: the nicest place
  const got = [], shots = [], stage = { shot: (eye) => shots.push(eye) }, view = { stage, render() { stage.shot([0, 0, 0], [0, 0, 0], 0, 0, 40); }, event() {} };
  const plan = { ...replay, view: (all) => { got.push(all); return replay.view(all); } }, r = attachReplays({ sport: { view }, module: { replay: plan }, file: 'basketball', sound: { event() {} } });
  for (let i = 0; i < 240; i++) { if (i === 120) view.event('rise'); view.render(near, 1 / 60); } view.event('encore', ''); shots.length = 0;
  for (let i = 0; i < 600; i++) r.tick(1 / 60);
  assert.equal(got.length, 1); assert.ok(got[0].length > 10, `${got[0].length}`); assert.ok(shots.length > 60 && shots.every((e) => Math.sign(e[0]) === Math.sign(shots[0][0])));
});
