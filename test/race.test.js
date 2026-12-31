// The obstacle race: how a runner moves, that a computer gets home, places to start again.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, createRunner, moveRunner, STEP, DID } from '../js/sports/runner-core.js';
import { createRace, R } from '../js/sports/race-core.js';
import { createRaceNear } from '../js/sports/race-near.js';
import { cleanInput } from '../js/arcade.js';
import { rng } from '../js/scene-util.js';

const people = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, color: '#ff5a36', avatar: {}, handed: 'right' }));
const flat = (...more) => createWorld({ pieces: [{ x: 0, y: 0, z: 0, w: 8, d: 20 }, ...more] });
/** steps: [how many steps, input]; the highest point and everything that happened. */
function play(world, r, steps) { let t = 0, high = 0, did = 0, time = 0; for (const [n, input] of steps) for (let i = 0; i < n; i++) { t += STEP; moveRunner(r, { x: 0, y: 0, hold: false, n: 0, ...input }, world, t); high = Math.max(high, r.y); did |= r.did; if (r.ground < 0) time += STEP; } return { high, did, time }; }

test('running and jumping: quick to start and stop, higher while held, forgiving at the edge', () => {
  const r = createRunner(0, 0, -8); play(flat(), r, [[20, { y: 1 }]]); assert.ok(r.vz > 7, 'full speed in a third of a second'); play(flat(), r, [[12, {}]]); assert.equal(r.vz, 0);
  const tap = play(flat(), createRunner(), [[2, { hold: true, n: 1 }], [60, { n: 1 }]]), held = play(flat(), createRunner(), [[60, { hold: true, n: 1 }]]);
  assert.ok(tap.high > 0.5 && held.high > tap.high + 0.7 && held.high < 2.3, `${tap.high} ${held.high}`);
  const late = createRunner(0, 0, 9.5); play(flat(), late, [[8, { y: 1 }]]); while (late.ground >= 0) play(flat(), late, [[1, { y: 1 }]]); assert.ok(play(flat(), late, [[4, { y: 1 }], [1, { y: 1, n: 1 }]]).did & DID.jump, 'just after the edge');
  const early = createRunner(0, 0.5, 0); early.ground = -1; early.vy = -3; assert.ok(play(flat(), early, [[1, { n: 1 }], [20, { n: 1 }]]).did & DID.jump, 'just before the landing');
  const gap = createRunner(0, 0, 8); assert.ok(!(play(flat({ x: 0, y: 0, z: 18, w: 8, d: 10 }), gap, [[14, { y: 1 }], [90, { y: 1, hold: true, n: 1 }]]).did & DID.fall)); assert.ok(gap.z > 13);
  const mover = createWorld({ pieces: [{ x: 0, y: 0, z: 0, w: 4, d: 4, move: { axis: 'x', amp: 2, period: 4, phase: 0 } }] }), on = createRunner(); play(mover, on, [[60, {}]]); assert.ok(Math.abs(on.x - 2) < 0.4, `a floor that moves takes you along: ${on.x}`);
  const hit = createWorld({ pieces: [{ x: 0, y: 0, z: 0, w: 12, d: 12 }], hits: [{ kind: 'bar', x: 0, y: 0.5, z: 0, len: 4, speed: 2, phase: 0 }] }), stands = createRunner(2, 0, 1); assert.ok(play(hit, stands, [[120, {}]]).did & DID.hit);
});

test('eight on the pier: every computer gets home, whatever the level; the same at every frame rate', () => {
  for (const level of ['easy', 'normal', 'hard']) {
    const g = createRace({ mode: 'pier', players: people(1), level, random: rng(5) }); g.setConnected('p0', false);
    for (let i = 0; i < 20 * 150 && g.phase !== 'over'; i++) { g.update(0.05); g.left = -1; g.rest = undefined; if (g.runners.every((r) => r.done)) break; }
    assert.ok(g.runners.every((r) => r.done), `${level}: ${g.runners.map((r) => r.done || r.z)}`); const best = Math.min(...g.runners.map((r) => r.done)); assert.ok(best > 40 && best < 80, `${best}`);
  }
  const ends = [30, 60, 144].map((fps) => { const g = createRace({ mode: 'pier', players: people(2), random: rng(3) }); g.input('p0', { t: 'run', x: 0, y: 1, j: false, k: 0 }); for (let i = 0; i < fps * 20; i++) g.update(1 / fps); return g.runners.map((r) => [r.x, r.y, r.z]); });
  assert.deepEqual(ends[0], ends[1]); assert.deepEqual(ends[1], ends[2]);
});

test('one press of JUMP is one jump, however often the phone tells it', () => {
  const g = createRace({ mode: 'pier', players: people(1), random: rng(3) }); while (g.phase !== 'race') g.update(STEP);
  for (let i = 0; i < 90; i++) { g.input('p0', cleanInput({ t: 'run', x: 0, y: 1, j: i > 20 && i < 30, k: i > 20 ? 1 : 0, n: i }, ['run'])); g.update(STEP); }
  assert.equal(g.players[0].tally.jumps, 1);
});

test('a fall costs a second: back at the last checkpoint; somebody who only pushes the stick still gets home', () => {
  const g = createRace({ mode: 'pier', players: people(2), random: rng(3) }), r = g.runners[0], c = g.course.checks[2];
  while (g.phase !== 'race') g.update(0.05);
  Object.assign(r, { x: c.x, y: c.y, z: c.z + 1, last: c.y, cp: 1 }); g.update(0.05); assert.equal(r.cp, 2); r.x = 40; for (let i = 0; i < 40; i++) g.update(0.05); assert.ok(r.out > 0 || r.z >= c.z - 0.1); for (let i = 0; i < 25; i++) g.update(0.05);
  assert.ok(r.out <= 0 && Math.abs(r.z - c.z) < 2.5 && r.y > c.y - 0.5, `${r.x} ${r.y} ${r.z}`);
  for (let i = 0; i < 20 * 170 && !r.done && g.phase === 'race'; i++) { g.input('p0', { t: 'run', x: Math.max(-1, Math.min(1, -r.x * 0.5)), y: 1, j: false, k: 0 }); g.left = -1; g.update(0.05); }
  assert.ok(r.done, `stands at ${r.z}`); assert.ok(g.clock < 160);
});

test('a friend at another computer: their own runner answers at once and stays where the host says', () => {
  const host = createRace({ mode: 'pier', players: people(2), random: rng(3) }), g = createRace({ mode: 'pier', players: people(2), random: rng(3) }), near = createRaceNear({ g, lead: (id) => (id === 'p1' ? 0.1 : 0) }), list = [];
  host.players[1].elsewhere = true; while (host.phase !== 'race') host.update(STEP); let worst = 0;
  for (let i = 0; i < 300; i++) {
    const now = i * STEP * 1000, msg = { t: 'run', x: 0, y: 1, j: i % 70 > 40 && i % 70 < 60, k: Math.floor((i + 29) / 70) };
    near.tell('p1', msg, now); host.input('p1', msg); host.update(STEP); const s = JSON.parse(JSON.stringify(host.frame())); list.push({ at: now, s }); if (list.length > 14) list.shift();
    if (i < 90) { near.show(list[0].s, list.slice(0, 8), list[0].at, STEP); continue; }
    const shown = near.show(list[0].s, list.slice(0, 8), list[0].at, STEP), then = list.find((q) => Math.abs(q.at - list[0].at - near.ahead * 1000) < 9); if (then) worst = Math.max(worst, Math.abs(shown.r[1][R.z] - then.s.r[1][R.z]));
  }
  assert.ok(near.ahead > 0.05, `ahead ${near.ahead}`); assert.ok(worst < 0.6, `off ${worst}`);
});
