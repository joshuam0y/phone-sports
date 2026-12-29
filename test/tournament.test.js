import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanTour, createTour, golfPlaces, isReady, joinTour, keepBest, nextSport, placesFrom, scoreTour, standings, tourMode } from '../js/tournament.js';
import { CATALOG } from '../js/catalog.js';
import { createBowling } from '../js/sports/bowling-core.js';

const people = (...names) => names.map((name, i) => ({ id: `p${i}`, name, color: '#fff', avatar: {} }));
const points = (tour) => Object.fromEntries(standings(tour).map((p) => [p.name, p.points]));

test('the list of sports is cleaned', () => {
  assert.deepEqual(cleanTour(['golf', 'golf', 'chess', 7, '__proto__', 'tennis']), ['golf', 'tennis']);
  assert.equal(cleanTour(CATALOG.map((s) => s.id)).length, 5);
  for (const bad of [null, 'golf', {}, 4]) assert.equal(cleanTour(bad), null);
  assert.deepEqual([[], ['golf', 'tennis'], ['golf', 'tennis', 'bowling'], null].map(isReady), [false, false, true, false]);
});

test('3, 2, 1 and nothing for fourth', () => {
  const tour = createTour({ sports: ['golf', 'tennis', 'bowling'], players: people('A', 'B', 'C', 'D') });
  scoreTour(tour, [['p2'], ['p0'], ['p3'], ['p1']]);
  assert.deepEqual(points(tour), { C: 3, A: 2, D: 1, B: 0 });
  assert.equal(tour.stage, 'standings');
  scoreTour(tour, [['p1']]); // a second tap counts nothing twice
  assert.deepEqual(points(tour), { C: 3, A: 2, D: 1, B: 0 });
});

test('ties share the higher points', () => {
  const tour = createTour({ sports: ['golf', 'tennis', 'bowling'], players: people('A', 'B', 'C', 'D') });
  scoreTour(tour, [['p0', 'p1'], ['p2'], ['p3']]);
  assert.deepEqual(points(tour), { A: 3, B: 3, C: 1, D: 0 });
  nextSport(tour);
  scoreTour(tour, [['p3'], ['p0', 'p1', 'p2']]);
  assert.deepEqual(points(tour), { A: 5, B: 5, C: 3, D: 3 });
  assert.deepEqual(standings(tour).map((p) => p.place), [1, 1, 3, 3]);
});

test('a whole evening ends with the trophy, and survives JSON', () => {
  let tour = createTour({ sports: ['golf', 'tennis', 'bowling'], players: people('A', 'B') });
  const played = [tour.sports[0]];
  for (let i = 0; i < 3; i++) { scoreTour(tour, [['p1'], ['p0']]); tour = JSON.parse(JSON.stringify(tour)); const next = nextSport(tour); if (next) played.push(next); }
  assert.deepEqual(played, ['golf', 'tennis', 'bowling']);
  assert.equal(tour.stage, 'trophy');
  assert.deepEqual(points(tour), { B: 9, A: 6 });
  assert.equal(nextSport(tour), null);
});

test('leaving costs points, joining late starts at zero', () => {
  const tour = createTour({ sports: ['golf', 'tennis', 'bowling'], players: people('A') });
  assert.equal(tour.solo, true);
  scoreTour(tour, [['p0']]); nextSport(tour);
  joinTour(tour, [{ id: 'p0', name: 'Al' }, { id: 'x', name: 'Late' }]);
  assert.equal(tour.solo, false);
  scoreTour(tour, [['x']]);
  assert.deepEqual(points(tour), { Al: 3, Late: 3 });
});

test('places are read from what the sports show', () => {
  const [a, b, c, d] = people('Ann', 'Bob', 'Cat', 'Bob');
  assert.deepEqual(placesFrom({ rows: [{ name: 'Cat', text: '120', winner: true }, { name: 'Bob', text: '90' }, { name: 'Bob', text: '95' }, { name: 'Ann', text: '9' }] }, [a, b, c, d]), [['p2'], ['p3'], ['p1'], ['p0']]);
  assert.deepEqual(placesFrom({ rows: [{ name: 'Ann', text: '6 HR, best 410 ft', winner: true }, { name: 'Bob', text: '6 HR, best 410 ft', winner: true }, { name: 'Cat', text: '2 HR' }] }, [a, b, c]), [['p0', 'p1'], ['p2']]);
  assert.deepEqual(placesFrom({ rows: [{ name: 'Ann & Cat', text: '7 points' }, { name: 'Bob & Rex', text: '11 points', winner: true }] }, [a, b, c]), [['p1'], ['p0', 'p2']]);
  assert.deepEqual(placesFrom({ rows: [{ name: 'Computer', text: '3 games', winner: true }, { name: 'Ann', text: '1 games' }] }, [a]), [['p0']]);
  assert.deepEqual(placesFrom({ places: [['p1'], 'p0', ['evil']] }, [a, b]), [['p1'], ['p0']]);
  assert.deepEqual(placesFrom({ rows: [{ name: 'Bob', text: '0 left', winner: true }, { name: 'Ann', text: '40 left' }, { name: 'Cat', text: '12 left' }] }, [a, b, c]), [['p1'], ['p2'], ['p0']]);
  assert.deepEqual(placesFrom(null, [a]), []);
});

test('a real bowling result gives real places', () => {
  const g = createBowling({ mode: 'quick', players: people('A', 'B', 'C').map((p) => ({ ...p, connected: true })) });
  g.players.forEach((p, i) => p.rolls.push(...Array(10).fill([2, 4, 3][i])));
  g.phase = 'over';
  assert.deepEqual(placesFrom(g.result(), people('A', 'B', 'C')), [['p1'], ['p2'], ['p0']]);
});

test('golf: fewest strokes win, a missed hole comes last', () => {
  const p = (id, ...scores) => ({ id, scores });
  assert.deepEqual(golfPlaces([p('a', 4, 5, 3), p('b', 3, 4, 3), p('c', 4, 4, 4), p('d', null, 2, 2), p('e')], 3), [['b'], ['a', 'c'], ['d']]);
});

test('every sport has a mode in which all can compete', () => {
  for (const s of CATALOG) for (let n = 1; n <= 4; n++) { const mode = tourMode(s, n); assert.ok(s.modes.length ? s.modes.some((m) => m.id === mode) : mode === null); }
  const tennis = CATALOG.find((s) => s.id === 'tennis');
  assert.deepEqual([1, 2, 3, 4].map((n) => tourMode(tennis, n)), ['normal', 'versus', 'doubles', 'doubles']);
  assert.equal(tourMode({ modes: [{ id: 'x' }, { id: 'y' }], tour: { 2: 'y' } }, 2), 'y');
  assert.equal(tourMode({ modes: [{ id: 'x' }], tour: 'gone' }, 2), 'x');
});

test('the best of the session', () => {
  const bests = {};
  assert.equal(keepBest(bests, 'bowling', 'A', '88').isNew, true);
  assert.deepEqual(keepBest(bests, 'bowling', 'B', '70'), { text: '70', best: { value: 88, text: '88', name: 'A' }, isNew: false });
  assert.equal(keepBest(bests, 'golf', 'A', '12 strokes', true).isNew, true);
  assert.equal(keepBest(bests, 'golf', 'A', '11 strokes', true).isNew, true);
  assert.equal(keepBest(bests, 'tennis', 'A', 'n/a').isNew, false);
});
