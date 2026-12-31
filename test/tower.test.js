// The tower climb: the way up is always there, the water, the bubbles, three rounds, a friend's computer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createTower, buildTower, waterAt, ROOF, UP, TIMES } from '../js/sports/tower-core.js';
import { chance, STEP } from '../js/sports/runner-match.js';

const people = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, color: '#ff5a36', avatar: {}, handed: 'right' }));
const go = (g, until, dt = 0.05) => { for (let i = 0; i < 9000 && !until(g); i++) g.update(dt); };

test('from every floor of every tower the next one can be reached', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const { pieces } = buildTower(seed), row = (n) => pieces.filter((p) => Math.abs(p.y - n * UP) < 0.01);
    for (let n = 0; n < ROOF / UP; n++) for (const p of row(n)) assert.ok(row(n + 1).some((q) => !q.tile && Math.abs(q.x - p.x) - (q.w + p.w) / 2 < 1.4), `tower ${seed}, floor ${n}`);
  }
  assert.deepEqual(JSON.stringify(buildTower(7).pieces), JSON.stringify(buildTower(7).pieces));
  assert.ok(waterAt(4) < 0 && waterAt(60) > 40 && waterAt(60) < ROOF);
});

test('computers climb, the round ends in time, three rounds give points and one winner', () => {
  const g = createTower({ players: people(1), level: 'hard', random: chance(4) }); g.setConnected('p0', false); let rounds = 0, top = 0, was = '';
  for (let i = 0; i < 20 * 260 && g.phase !== 'over'; i++) { g.update(0.05); if (g.phase !== was && g.phase === 'race') rounds++; was = g.phase; top = Math.max(top, ...g.runners.map((r) => r.top)); assert.ok(g.clock <= TIMES.ROUND + 0.1); }
  assert.equal(g.phase, 'over'); assert.equal(rounds, 3); assert.ok(top > ROOF / 2, `${top}`); const r = g.result(); assert.equal(r.rows.length, 8); assert.equal(r.rows.filter((q) => q.winner).length, 1); assert.equal(g.runners.reduce((a, q) => a + q.points, 0), 3 * 28);
});

test('somebody who stands still: two bubbles on Easy, then a splash; the same at every frame rate', () => {
  const g = createTower({ players: people(1), level: 'easy', rounds: '1', random: chance(2) }), r = g.runners[0], seen = []; go(g, () => { for (const e of g.events) if (!seen.includes(e[0])) { seen.push(e[0]); if (e[3] === 0 && ['bubble', 'splash'].includes(e[1])) seen.push(e[1]); } return g.phase === 'over'; });
  assert.deepEqual(seen.filter((e) => typeof e === 'string'), ['bubble', 'bubble', 'splash']); assert.ok(r.gone > 25, `${r.gone}`);
  const ends = [30, 144].map((fps) => { const q = createTower({ players: people(2), random: chance(3) }); for (let i = 0; i < fps * 20; i++) q.update(1 / fps); return q.runners.map((o) => [o.x, o.y]); }); assert.deepEqual(ends[0], ends[1]);
});

test('JUMP goes up through the floor above and lands on it; a friend\'s computer goes on from the host\'s numbers', () => {
  const g = createTower({ players: people(2), random: chance(5) }), far = createTower({ players: people(2), random: chance(9) }); go(g, () => g.phase === 'race'); g.players[1].elsewhere = true; const r = g.runners[1], p = g.world.pieces.find((q) => q.y === UP); for (const o of g.runners) if (o !== r) o.gone = 1; Object.assign(r, { x: p.x }); go(g, () => r.ground === 0, STEP);
  g.input('p1', { t: 'run', x: 0, y: 1, j: true, k: 1 }); for (let i = 0; i < 12; i++) g.update(STEP); const f = JSON.parse(JSON.stringify(g.frame())); far.sync(f.seed); far.input('p1', { t: 'run', x: 0, y: 1, j: true, k: 1 }); const q = far.restore(f.own[0]);
  for (let i = 1; i <= 40; i++) { g.update(STEP); far.forward(q, f.own[0][1] + i * STEP); } assert.equal(r.ground, p.id); assert.ok(Math.abs(q.x - r.x) + Math.abs(q.y - r.y) < 0.1, `${q.y} ${r.y}`);
});
