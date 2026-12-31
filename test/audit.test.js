// What a check of every game found on Dec 30: points as in the real sport, and words and numbers a normal person can read.
import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreCard } from '../js/sports/bowling-core.js';
import { createBoxing } from '../js/sports/boxing-core.js';
import { createKarts } from '../js/sports/kart-core.js';
import { golfStats } from '../js/rules.js';
import { inches, pounds } from '../js/units.js';

const people = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, color: '#ff5a36', connected: true }));

test('basketball 1 on 1 and 2 on 2 start: a parameter once hid the function that makes their words', async () => {
  const { createSport } = await import('../js/sports/basketball.js');
  for (const mode of ['one', 'two', 'racks']) {
    let why = ''; try { createSport({ mode, canvas: null, players: people(2) }); } catch (err) { why = err.message; } // no canvas here, so the picture itself fails
    assert.doesNotMatch(why, /is not a function/, mode);
  }
});

/** One round between two people. land: [who punches, how often]; floor: who goes down and gets up again. */
function round({ land = [], floor = -1 }) {
  const g = createBoxing({ mode: 'versus', players: people(2), random: () => 0.5 }), run = (s) => { for (let i = 0; i < s * 60; i++) g.update(1 / 60); };
  while (g.phase !== 'fight') g.update(1 / 60);
  for (const [who, n] of land) for (let i = 0; i < n; i++) { g.input(`p${who}`, { t: 'box', punch: 'jab', power: 0.5 }); run(0.8); }
  if (floor >= 0) { g.box[floor].hp = 1; g.input(`p${1 - floor}`, { t: 'box', punch: 'hook', power: 1 }); run(1.5); for (let i = 0; i < 40 && g.box[floor].down; i++) { g.input(`p${floor}`, { t: 'box', punch: 'jab', power: 1 }); run(0.25); } }
  g.left = 0.01; while (g.phase === 'fight') g.update(1 / 60);
  return g;
}
test('boxing is counted as by real judges: 10 for the round, 9 for the other, one less for a knock-down', () => {
  const won = round({ land: [[0, 3]] }); assert.deepEqual(won.players.map((p) => p.card), [10, 9]); assert.match(won.note, /P0 wins the round, 10 to 9/);
  assert.deepEqual(round({}).players.map((p) => p.card), [10, 10], 'an even round');
  assert.deepEqual(round({ floor: 1 }).players.map((p) => p.card), [10, 8]);
  const hard = round({ land: [[1, 3]], floor: 1 }); assert.deepEqual(hard.players.map((p) => p.card), [10, 8], 'a knock-down weighs more than a few jabs');
});

test('bowling: the running number has the pins of a strike in it at once', () => {
  assert.equal(scoreCard([10], 5).total, 0); assert.equal(scoreCard([10], 5).soFar, 10); assert.equal(scoreCard([10, 3], 5).soFar, 13);
  const done = scoreCard([10, 3, 4], 5); assert.equal(done.soFar, 24); assert.equal(done.soFar, done.total);
});

test('grand prix: what somebody did in the races before is still counted in the next one', () => {
  const g = createKarts({ mode: 'park', way: 'race', players: people(1).map((p) => ({ ...p, tally: { boosts: 4, lap: 20 } })) }), { labels, rows } = g.stats();
  assert.equal(rows[0].values[labels.indexOf('Boosts')], '4');
});

test('numbers people know: fairways in percent, a catch in pounds and inches', () => {
  const s = golfStats([{ id: 'a', tally: { good: 3, tees: 4 } }]); assert.deepEqual([s.labels, s.rows[0].values], [['Fairways hit'], ['75%']]);
  assert.equal(pounds(2.4), '5.3 lb'); assert.equal(inches(56), '22 inches');
});
