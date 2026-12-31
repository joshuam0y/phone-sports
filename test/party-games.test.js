// The party games: every one ends in time with somebody in front, the rules of each, the points over all four.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createParty, GAMES, WIDE, DEEP } from '../js/sports/party-core.js';
import { chance, STEP } from '../js/sports/runner-match.js';

const people = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, color: '#ff5a36', avatar: {}, handed: 'right' }));
const make = (mode, n = 1, seed = 3, level = 'normal') => createParty({ mode, players: people(n), level, random: chance(seed) });
const until = (g, done, dt = 0.05) => { let i = 0; while (!done(g) && i++ < 9000) g.update(dt); assert.ok(done(g), `${g.mode} ${g.phase}`); };

test('all four in a row: each ends in time, somebody is first, the points add up', () => {
  const g = make('all'), first = [], legs = new Set(); g.setConnected('p0', false); let was = '';
  until(g, () => { if (g.phase !== was) { was = g.phase; if (['show', 'over'].includes(was)) { first.push(g.runners.filter((r) => r.place === 1).length); assert.ok(g.clock > 15 && g.clock < 48, `${g.game.id} ${g.clock}`); } } legs.add(g.game.id); for (const r of g.runners) if (g.game.id !== 'tiles') assert.ok(Math.abs(r.x) <= WIDE && Math.abs(r.z) <= DEEP && r.y > -0.5); return g.phase === 'over'; });
  assert.equal(legs.size, GAMES.length); assert.equal(first.length, 4); assert.ok(first.every((n) => n >= 1 && n < 5), first.join()); const r = g.result(); assert.equal(r.rows.length, 8); assert.ok(r.rows[0].winner); assert.ok(Math.max(...g.runners.map((q) => q.points)) <= 28);
});

test('falling tiles: who stands still falls, two bubbles on Easy bring them back', () => {
  const g = make('tiles', 1, 5, 'easy'), r = g.runners[0]; until(g, () => g.phase === 'race'); let bubbles = 0, was = 0; until(g, () => { if (r.out > 0 && !was) bubbles++; was = r.out > 0; return r.gone; }); assert.equal(bubbles, 2); assert.ok(r.place > 1);
});

test('coins count one, the big one three; tag and the ball go over by touch and do not come straight back', () => {
  const c = make('coins', 1); until(c, () => c.phase === 'race'); const r = c.runners[0]; for (const q of c.runners) if (q !== r) c.put(q, 7, 0, 5); c.things = [{ id: 900, x: r.x, y: 0, z: r.z, kind: 0 }, { id: 901, x: r.x, y: 0, z: r.z, kind: 1 }]; const before = r.count; c.update(STEP * 1.5); assert.equal(r.count - before, 4);
  for (const mode of ['tag', 'potato']) {
    const g = make(mode, 2), [a, b] = g.runners; until(g, () => g.phase === 'race' && (mode === 'tag' || g.fuse)); for (const q of g.runners) { q.it = 0; if (q.i > 1) g.put(q, 7, 0, -5 + q.i); }
    g.put(a, -5, 0, -4); g.put(b, -4.4, 0, -4); a.it = 1; a.free = b.free = 0; g.update(STEP * 1.5); assert.ok(!a.it && b.it, mode); for (let i = 0; i < 20; i++) g.update(STEP); assert.ok(!a.it, `${mode}: not straight back`);
  }
  const p = make('potato', 1, 4); until(p, () => p.phase === 'race' && p.fuse); const holder = p.runners.find((q) => q.it); for (const q of p.runners) q.free = 99; until(p, () => holder.gone); assert.ok(holder.gone < 10); assert.equal(p.alive().length, 7);
});

test('a friend\'s computer builds the same roof and goes on from the host\'s numbers; the same at every frame rate', () => {
  const g = make('all', 2), far = make('all', 2, 8); until(g, () => g.phase === 'race'); g.players[1].elsewhere = true; g.input('p1', { t: 'run', x: 0.4, y: 1, j: false, k: 0 }); g.update(STEP); const f = JSON.parse(JSON.stringify(g.frame())), r = g.runners[1]; far.sync(f.leg); far.input('p1', { t: 'run', x: 0.4, y: 1, j: false, k: 0 }); for (const q of g.runners) if (q !== r) q.gone = 1; const q = far.restore(f.own[0]);
  for (let i = 1; i < 12; i++) { g.update(STEP); far.forward(q, f.own[0][1] + i * STEP); } assert.ok(Math.abs(q.x - r.x) + Math.abs(q.z - r.z) < 0.15, `${q.x} ${r.x}`);
  const ends = [30, 144].map((fps) => { const h = make('tag', 1); while (h.ticks < 480 || h.phase !== 'race') h.update(1 / fps); assert.equal(h.ticks, 480); return h.runners.map((o) => [o.x, o.z, o.count]); }); assert.deepEqual(ends[0], ends[1]);
});
