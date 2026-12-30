// Two teams: who is on which, no hits between friends, and the points.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createKarts, TEAMS, POINTS, THING, STORM } from '../js/sports/kart-core.js';
import { fits, tidy } from '../js/sports/shell.js';

const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const people = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Player ${i + 1}`, color: '#123456', avatar: {} }));
const make = (n) => { const g = createKarts({ mode: 'park', way: 'teams', players: people(n), random: seeded(n + 2) }); for (const p of g.players) g.input(p.id, { t: 'button', id: 'done' }); return g; };

test('teams: six karts each, and people are shared out evenly', () => {
  for (const n of [1, 2, 3, 5, 8]) { const g = make(n), side = (t) => g.karts.filter((k) => k.team === t); assert.equal(side(1).length, 6); assert.equal(side(2).length, 6); const a = side(1).filter((k) => k.who >= 0).length; assert.ok(Math.abs(a - (n - a)) <= 1); }
  assert.ok(createKarts({ mode: 'park', players: people(2) }).karts.every((k) => k.team === 0), 'no teams in a plain race');
});

test('teams: friends drive through each other\'s traps, and a storm looks for the other team', () => {
  const g = make(4); while (g.phase !== 'race' || g.clock < 2) g.update(1 / 30); const [a, b, c] = g.karts; assert.ok(a.team === c.team && a.team !== b.team);
  const trap = (owner) => { a.safe = a.spin = a.shield = a.ducks = a.big = 0; g.things.length = 0; g.things.push({ id: 900, owner, age: 3, kind: THING.jelly, s: a.s, off: a.off, r: 1.5 }); g.update(1 / 60); };
  trap(2); assert.equal(a.spin, 0); trap(1); assert.ok(a.spin > 0);
  g.things.length = 0; a.spin = 0; a.item = STORM; g.input('p0', { t: 'button', id: 'item' }); assert.notEqual(g.karts[g.things[0].target].team, a.team);
});

test('teams: every place counts, the higher sum wins, and everybody in it is a winner', () => {
  const own = make(3).frame(), g = make(3); for (let i = 0; i < 9000 && g.phase !== 'over'; i++) { g.update(1 / 30); if (i % 60 === 0) assert.ok(fits(tidy(JSON.parse(JSON.stringify(g.frame()))), own, {}, { k: 24, ghosts: 5, things: 6, looks: 5, view: 0 })); }
  for (let i = 0; i < 40; i++) g.update(1 / 30);
  const sum = g.sums(), r = g.result(), win = sum[0] > sum[1] ? 1 : 2; assert.equal(sum[0] + sum[1], POINTS.reduce((a, b) => a + b)); assert.equal(r.title, `${TEAMS[win].name} win!`);
  assert.equal(r.rows.length, 5); assert.equal(r.rows[0].text, `${Math.max(...sum)} points`); assert.equal(r.places.flat().length, 3);
  for (const row of r.rows.slice(2)) assert.equal(row.winner, g.karts[g.players.findIndex((p) => p.name === row.name)].team === win);
});
