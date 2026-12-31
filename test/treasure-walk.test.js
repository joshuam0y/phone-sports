// Treasure Walk: rolling, walking, the chest, the spaces, the coins of the party games; and the second obstacle course.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createParty, PRIZES } from '../js/sports/party-core.js';
import { SPOTS, SPACES, BOARD } from '../js/sports/party-board.js';
import { MODES } from '../js/sports/board.js';
import { createRace } from '../js/sports/race-core.js';
import { chance, STEP } from '../js/sports/runner-match.js';
import { sportById } from '../js/catalog.js';

const people = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, color: '#ff5a36', avatar: {}, handed: 'right' }));
const make = (n = 1, seed = 3, rounds = '3') => createParty({ mode: 'board', players: people(n), rounds, random: chance(seed) });
const until = (g, done, dt = 0.05) => { let i = 0; while (!done(g) && i++ < 9000) g.update(dt); assert.ok(done(g), `${g.game.id} ${g.phase}`); };

test('the board: 24 spaces in a ring, each beside the next; the menu knows the game', () => {
  assert.equal(SPOTS.length, SPACES); SPOTS.forEach((s, i) => { const q = SPOTS[(i + 1) % SPACES], d = Math.hypot(s.x - q.x, s.z - q.z); assert.ok(d > 1.9 && d < 3, `${i} ${d}`); });
  assert.deepEqual(sportById('board').modes, MODES);
});

test('a whole game: walk and party game in turn, three or five times, and the most coins win', () => {
  for (const [rounds, n] of [['3', 3], ['5', 5]]) {
    const g = make(2, 4, rounds); for (const p of g.players) g.setConnected(p.id, false); const legs = []; let was = -1; until(g, () => { if (g.leg !== was) { was = g.leg; legs.push(g.game.id); } for (const r of g.runners) assert.ok(r.points >= 0); return g.phase === 'over'; });
    assert.equal(legs.length, n * 2); legs.forEach((id, i) => assert.equal(id === 'board', i % 2 === 0)); assert.equal(new Set(legs.filter((id) => id !== 'board').slice(0, 4)).size, Math.min(4, n));
    const r = g.result(); assert.equal(r.rows.length, 8); assert.ok(r.rows[0].winner); assert.match(r.rows[0].text, /coins?$/);
  }
});

test('a tap on ROLL rolls once; who is asleep rolls by themselves; everybody walks as far as the die says', () => {
  const g = make(2, 6); until(g, () => g.phase === 'race'); const [a, b] = g.runners, from = a.space; for (let i = 0; i < 20; i++) g.update(STEP); assert.equal(a.die, 0);
  g.input('p0', { t: 'run', x: 0, y: 0, j: true, k: 1 }); g.update(STEP * 1.5); const die = a.die; assert.ok(die >= 1 && die <= 6); g.input('p0', { t: 'run', x: 0, y: 0, j: true, k: 2 }); g.update(STEP * 1.5); assert.equal(a.die, die); assert.equal(b.die, 0);
  until(g, () => g.part === 1, STEP); assert.ok(b.die > 0); until(g, () => a.left === 0, STEP); assert.equal(a.space, (from + die) % SPACES);
});

test('the chest is worth ten and moves on; a crab never takes more than there is; the magnet takes from the first', () => {
  const g = make(1, 8); until(g, () => g.phase === 'race'); const [a, b] = g.runners; for (const r of g.runners) { r.die = 1; r.left = 0; r.done1 = r !== a; } g.part = 1; g.chest = (a.space + 1) % SPACES; a.left = 1; const at = g.chest; until(g, () => a.left === 0, STEP); assert.equal(a.points, 10); assert.notEqual(g.chest, at);
  const land = (r, kind) => { r.space = SPOTS.find((s) => s.kind === kind).i; r.slid = false; r.left = 0; BOARD.land(g, r); };
  a.points = 2; land(a, 'crab'); assert.equal(a.points, 0); b.points = 9; land(a, 'magnet'); assert.deepEqual([a.points, b.points], [3, 6]); land(a, 'wave'); assert.deepEqual([a.left, a.back], [3, 1]); assert.equal(PRIZES.length, 8);
});

test('a friend\'s computer shows the game the host has drawn', () => {
  const g = make(2, 9), far = make(2, 77); until(g, () => g.leg === 1 && g.phase === 'race'); const f = g.frame(); far.sync(f.leg, f.which); assert.equal(far.game.id, g.game.id); far.sync(2, g.frame().which); until(g, () => g.leg === 2); const h = g.frame(); far.sync(h.leg, h.which); assert.equal(far.game.id, 'board'); assert.equal(h.own.length, 0); assert.equal(h.things.length, 9);
});

test('Midnight Marina: harder, but every computer gets home, and so does somebody who only pushes the stick', () => {
  for (const level of ['easy', 'normal', 'hard']) {
    const g = createRace({ mode: 'night', players: people(1), level, random: chance(5) }); g.setConnected('p0', false);
    for (let i = 0; i < 20 * 170; i++) { g.update(0.05); g.left = -1; g.rest = undefined; if (g.runners.every((r) => r.done)) break; } assert.ok(g.runners.every((r) => r.done), `${level}: ${g.runners.map((r) => r.done || r.z)}`);
  }
  const g = createRace({ mode: 'night', players: people(1), random: chance(3) }), r = g.runners[0]; assert.equal(r.help, 0);
  for (let i = 0; i < 20 * 178 && !r.done; i++) { g.input('p0', { t: 'run', x: Math.max(-1, Math.min(1, -r.x * 0.5)), y: 1, j: false, k: 0 }); g.left = -1; g.update(0.05); } assert.ok(r.done, `stands at ${r.z}`);
});
