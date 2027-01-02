// Grand prix: four tracks, the same karts in each, and the points between them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createKarts, MODES, POINTS } from '../js/sports/kart-core.js';
import { createPoints, prixTracks, LEGS } from '../js/sports/kart-prix.js';
import { KART_CUPS, cleanOptions, cleanTracks, drawTracks, sportById } from '../js/catalog.js';

const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const people = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Player ${i + 1}`, color: '#123456', avatar: {} }));

test('grand prix: four different tracks, the chosen one first', () => {
  for (const m of MODES) { const t = prixTracks(m.id); assert.equal(t.length, LEGS); assert.equal(new Set(t).size, 4); assert.equal(t[0], m.id); assert.ok(t.every((id) => MODES.some((q) => q.id === id))); }
  assert.deepEqual(prixTracks('nonsense'), prixTracks(MODES[0].id));
});

test('grand prix: the next race has the same drivers and karts, goes straight to the grid, and is three laps', () => {
  const a = createKarts({ mode: 'park', players: people(3), random: seeded(4) });
  a.input('p1', { t: 'button', id: 'body-2' }); a.players[0].look.wheels = 1; for (const p of a.players) a.input(p.id, { t: 'button', id: 'done' });
  while (a.phase === 'garage') a.update(1 / 30);
  const b = createKarts({ mode: prixTracks('park')[1], players: people(3), random: seeded(99), crew: a.crew() });
  assert.equal(b.phase, 'grid'); assert.equal(b.track.laps, 3); assert.equal(b.level, a.level);
  assert.deepEqual(b.racers.map((r) => [r.name, r.color, r.who]), a.racers.map((r) => [r.name, r.color, r.who]));
  assert.deepEqual(b.players.map((p) => [p.look, p.driftAuto]), a.players.map((p) => [p.look, p.driftAuto]));
  assert.deepEqual(b.frame().looks, a.frame().looks);
  for (let i = 0; i < 400; i++) b.update(1 / 30); assert.equal(b.phase, 'race');
});

test('grand prix: points add up, the table is best first, and the last race breaks a tie', () => {
  const racers = [{ name: 'Ann', color: '#111', who: 0 }, { name: 'Bob', color: '#222', who: 1 }, { name: 'Robo', color: '#333', who: -1 }], p = createPoints(racers);
  p.add([0, 1, 2]); assert.deepEqual(p.table().map((r) => r.slice(0, 4)), [['Ann', POINTS[0], POINTS[0], 1], ['Bob', POINTS[1], POINTS[1], 1], ['Robo', POINTS[2], POINTS[2], 0]]);
  p.add([1, 0, 2]); assert.equal(p.of(0), p.of(1)); assert.equal(p.place(1), 1, 'Bob won the last one'); assert.equal(p.place(0), 2);
  p.add([2, 1, 0]); const r = p.result(['a', 'b']); assert.equal(r.title, 'Bob wins the grand prix!'); assert.deepEqual(r.places, [['b'], ['a']]);
  assert.equal(r.rows.length, 3); assert.equal(r.rows[0].winner, true); assert.equal(r.rows.find((q) => q.name === 'Robo').cpu, true);
  assert.equal(r.rows.reduce((n, q) => n + Number(q.text.match(/(\d+) points/)[1]), 0), 3 * (POINTS[0] + POINTS[1] + POINTS[2]));
});

test('grand prix: two cups hold all eight tracks, picked tracks are raced in their order, nonsense is not', () => {
  assert.deepEqual(KART_CUPS.flatMap(([, , ids]) => ids).sort(), MODES.map((m) => m.id).sort());
  const own = 'moon-park-castle-city', karts = sportById('karts'), of = (way, tracks) => cleanOptions(karts, 'park', { way, tracks });
  assert.deepEqual(prixTracks('park', own), own.split('-')); assert.deepEqual(of('prix', own), { way: 'prix', tracks: own }); assert.deepEqual(of('prix', 'random'), { way: 'prix', tracks: 'random' });
  for (const bad of ['moon-moon-park-city', 'moon-park', 'moon-park-city-nowhere', '', null, 7, { a: 1 }]) { assert.deepEqual(of('prix', bad), { way: 'prix' }); assert.deepEqual(prixTracks('candy', bad), prixTracks('candy')); }
  assert.deepEqual(of('race', own), { way: 'race' }, 'a single race has one track');
});

test('grand prix: a surprise is four different tracks, and every track comes up', () => {
  const random = seeded(3), met = new Set();
  for (let i = 0; i < 60; i++) { const t = drawTracks(random); assert.equal(cleanTracks(t), t); for (const id of t.split('-')) met.add(id); }
  assert.equal(met.size, MODES.length);
});
