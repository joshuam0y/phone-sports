import test from 'node:test';
import assert from 'node:assert/strict';
import { PLANS, attachReplays, createRun, createTape, mix } from '../js/replay.js';
import { createBowling } from '../js/sports/bowling-core.js';

const sound = { event() {} };

test('in-between frames blend positions and leave counters, words and different strokes alone', () => {
  assert.deepEqual(mix({ x: 0.5, n: 3, w: 'a', l: [1.5, 2] }, { x: 1.5, n: 4, w: 'b', l: [2.5, 3] }, 0.5), { x: 1, n: 3, w: 'a', l: [2, 2] });
  assert.deepEqual(mix([1, 2], [1, 2, 3], 0.5), [1, 2]);
  assert.equal(mix(null, { a: 1 }, 0.5), null);
  assert.deepEqual(mix({ t0: 1.5, x: 0.1 }, { t0: 2.5, x: 9.9 }, 0.5), { t0: 1.5, x: 0.1 });
});

test('the tape forgets the oldest frames and never changes afterwards', () => {
  const tape = createTape(2, 0.05), live = { x: 0.5 };
  for (let i = 0; i <= 50; i++) { live.x = i / 10 + 0.05; tape.add(i / 10, live); }
  assert.ok(tape.start >= 2.99 && tape.end === 5);
  assert.ok(Math.abs(tape.at(4.55).x - 4.6) < 1e-9);
  assert.ok(tape.at(99).x < 5.06);
});

test('every replay lasts about three seconds', () => {
  for (const [name, plan] of Object.entries(PLANS)) {
    const tape = createTape();
    for (let t = 0; t < 8; t += 1 / 60) tape.add(t, { t });
    const run = createRun(plan, 4, tape);
    let time = 0, passed = 0;
    for (let now; (now = run.tick(1 / 60)) !== false;) if (now) { time += 1 / 60; passed += now.passed; }
    assert.ok(time > 2.4 && time < 4, `${name}: ${time}`);
    assert.equal(passed, 1);
  }
});

test('a strike is replayed, the score stands still meanwhile, and it can be skipped', () => {
  const g = createBowling({ mode: 'quick', players: [{ id: 'p0', name: 'A', color: '#fff', avatar: {}, connected: true }], random: () => 0.5 });
  const drawn = [], cams = [], events = [];
  const stage = { shot: (...a) => cams.push(a) };
  const view = { stage, event: (k) => events.push(k), render(f, dt) { drawn.push(f); stage.shot([0, 0, 0], [0, 0, 1], 5, dt, 30); } };
  const rep = attachReplays({ sport: { view }, file: 'bowling', sound });
  let seen = 0;
  const step = () => { if (rep.tick(1 / 60)) return true; g.update(1 / 60); const f = g.frame(); for (const e of f.ev) if (e[0] > seen) { seen = e[0]; view.event(e[1]); } view.render(f, 1 / 60); return false; };
  for (let tries = 0; tries < 60 && !rep.active; tries++) {
    for (let i = 0; i < 200 && g.phase !== 'ready'; i++) if (step()) break;
    if (rep.active || g.phase === 'over') break;
    g.input('p0', { t: 'bowl', power: 0.75 + (tries % 5) * 0.05, spin: (tries % 3) * 0.1, angle: 0 });
    for (let i = 0; i < 900 && !rep.active && g.phase !== 'ready' && g.phase !== 'over'; i++) step();
  }
  if (!events.includes('strike')) { view.event('crash'); for (let i = 0; i < 60; i++) view.render(g.frame(), 1 / 60); view.event('strike'); for (let i = 0; i < 60 && !rep.active; i++) step(); }
  assert.equal(rep.active, true);
  const before = JSON.stringify([g.phase, g.time, g.players[0].rolls]);
  for (let i = 0; i < 40; i++) assert.equal(step(), true);
  assert.equal(JSON.stringify([g.phase, g.time, g.players[0].rolls]), before);
  assert.notDeepEqual(cams.at(-1)[0], [0, 0, 0]);
  rep.stop();
  assert.equal(rep.active, false);
  view.render(g.frame(), 1 / 60);
  assert.deepEqual(cams.at(-1).slice(0, 3), [[0, 0, 0], [0, 0, 1], 0]);
  assert.equal(attachReplays({ sport: {}, file: 'bowling', sound }), null);
});

test('a replay runs on until the great moment is over, however long that took', () => {
  const tape = createTape(13);
  let t = 0;
  for (; t < 9; t += 1 / 60) tape.add(t, { t });
  const run = createRun(PLANS.baseball, 3, tape, 0.9, 9); // hit at 3 s, over the wall at 9 s
  let last = 0;
  for (let now; (now = run.tick(1 / 60)) !== false;) if (now) last = now.t; else { t += 1 / 60; tape.add(t, { t }); }
  assert.ok(last > 9.6, `stopped at ${last}`);
});

test('a golf replay shows the ball drop: the tape is read when it starts, not when it is ordered', () => {
  const tape = createTape();
  let t = 0;
  for (; t < 5; t += 1 / 60) tape.add(t, { t });
  const run = createRun(PLANS.golf, 5, tape);
  let last = 0;
  for (let now; (now = run.tick(1 / 60)) !== false;) if (now) last = now.t; else { t += 1 / 60; tape.add(t, { t }); }
  assert.ok(last > 5.5, `stopped at ${last}`);
});
