import test from 'node:test';
import assert from 'node:assert/strict';
import { BANDIT, BOSS, bossAt, createHunt, DEER, FRIEND, HEARTS, KINDS, MODES, placeOf, project, RIDE, ROUNDS, SPOT, TARGET } from '../js/sports/hunt-core.js';

const people = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, color: '#ff0000' }));
const seeded = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
const until = (g, ok, each = () => {}, limit = 140) => { for (let t = 0; t < limit && !ok(g); t += 1 / 30) { each(g); g.update(1 / 30); } assert.ok(ok(g), 'never got there'); };
const make = (mode, n = 2, seed = 5) => createHunt({ mode, players: people(n), random: seeded(seed) });
const where = (g, a) => { if (a[1] === SPOT) { const b = bossAt(g.clock - g.boss.since); return project(b[0] + a[4], b[1] + a[6], b[2] - 1.2, g.clock); } const [x, y, d] = placeOf(a, g.clock); return project(x, y, d, g.clock); };
const seen = (g, a) => { const [x, y] = where(g, a); return !a[9] && Math.abs(x) < 0.95 && Math.abs(y) < 0.95; };
const fire = (g, id, x, y) => g.input(id, { t: 'hunt', x, y });
const rest = (g, sec) => { for (let i = 0; i < Math.round(sec * 30); i++) g.update(1 / 30); };
/** Shoots everything that is no friend, one shot each `gap` seconds. */
const hunter = (id, gap = 0.3) => { let last = -9; return (g) => { if (g.clock - last < gap) return; const a = g.prey.find((q) => !q[2] && seen(g, q)); if (!a) return; last = g.clock; const [x, y] = where(g, a); fire(g, id, x, y); }; };
/** A scene with exactly one animal in it. */
const only = (g, kind, friend = 0) => { g.next = 1e9; g.prey.length = 0; g.prey.push([999, kind, friend, g.clock - 1, 0, 0, 1.5, 15, -1, 0, 0]); const [x, y] = where(g, g.prey[0]); return [x, y]; };

test('hunting: a hit scores, a miss and a second shot right behind it do not, a friend costs points', () => {
  const g = make('points'); until(g, (q) => q.phase === 'play');
  const [p] = g.players; let [x, y] = only(g, TARGET);
  fire(g, 'p0', x, y > 0 ? -0.9 : 0.9); assert.equal(p.pts, 0); assert.equal(p.shots, 1);
  fire(g, 'p0', x, y); assert.equal(p.shots, 1, 'too soon after the last shot');
  rest(g, 0.3); [x, y] = where(g, g.prey[0]); fire(g, 'p0', x, y); assert.equal(p.pts, KINDS[TARGET].points); assert.ok(g.prey[0][9] > 0);
  rest(g, 0.3); [x, y] = only(g, DEER, 1); const before = p.pts; fire(g, 'p0', x, y); assert.equal(p.pts, before + FRIEND); assert.equal(p.combo, 0);
});

test('hunting: hits in a row count more, a miss starts over', () => {
  const g = make('points'), [p] = g.players; until(g, (q) => q.phase === 'play'); const won = [];
  for (let i = 0; i < 6; i++) { rest(g, 0.3); const [x, y] = only(g, TARGET), b = p.pts; fire(g, 'p0', x, y); won.push(p.pts - b); }
  assert.deepEqual(won, [10, 10, 10, 10, 20, 20]);
  rest(g, 0.3); only(g, TARGET); fire(g, 'p0', 0.9, 0.9); assert.equal(p.combo, 0);
});

test('hunting: with a slow connection the shot counts where the animal was when the phone fired', () => {
  const g = make('points'), [p] = g.players; until(g, (q) => q.phase === 'play'); only(g, BANDIT); g.prey[0][4] = -2; g.prey[0][5] = 0; g.prey[0][1] = DEER; g.prey[0][5] = 5;
  const [x, y] = where(g, g.prey[0]); for (let i = 0; i < 6; i++) g.update(1 / 30);
  g.input('p0', { t: 'hunt', x, y }, 0.2); assert.equal(p.hits, 1);
});

test('hunting: the ride is about 90 seconds, there is always something to shoot, and the boss comes for everybody', () => {
  for (const n of [1, 2, 5, 8]) {
    const g = make('points', n, 3 + n); until(g, (q) => q.phase === 'play'); const start = g.clock; let empty = 0, longest = 0;
    until(g, (q) => q.boss, (q) => { empty = q.prey.some((a) => seen(q, a)) ? 0 : empty + 1 / 30; longest = Math.max(longest, empty); });
    assert.ok(Math.abs(g.clock - start - RIDE) < 0.2); assert.ok(longest < 5, `nothing to see for ${longest.toFixed(1)} s`);
    until(g, (q) => q.phase === 'over'); const took = g.clock - start; assert.ok(took > 80 && took < 100, String(took));
    assert.equal(g.won, false); assert.ok(g.prey.every((a) => a[9]), 'nothing hangs in the air at the end');
  }
});

test('hunting: two people who aim well beat the Goose King together', () => {
  const g = make('team'), both = [hunter('p0'), hunter('p1', 0.4)]; until(g, (q) => q.phase === 'over', (q) => both.forEach((f) => f(q)));
  assert.equal(g.won, true); assert.ok(g.clock < RIDE + BOSS); assert.match(g.result().title, /beat the Goose King/); assert.equal(g.result().rows.at(-1).name, 'Together');
});

test('hunting: two teams add up their points', () => {
  const g = make('sides', 4), f = hunter('p1'); until(g, (q) => q.phase === 'over', f);
  assert.deepEqual(g.players.map((p) => p.side), [0, 1, 0, 1]); assert.equal(g.result().title, 'Blue team wins!');
});

test('hunting: last one standing takes hearts for friends and ends when one is left', () => {
  const g = make('hearts'), [a, b] = g.players; until(g, (q) => q.phase === 'play');
  for (let i = 0; i < HEARTS; i++) { assert.equal(g.phase, 'play'); rest(g, 0.3); const [x, y] = only(g, DEER, 1); fire(g, 'p0', x, y); assert.equal(a.hearts, HEARTS - 1 - i); }
  assert.equal(g.phase, 'over'); assert.equal(b.hearts, HEARTS); assert.equal(g.result().rows.find((r) => r.winner).name, 'P1');
});

test('hunting: quick draw goes to the first hit, and too soon sits out the round', () => {
  const g = make('draw'), [a, b] = g.players; until(g, (q) => q.duel); fire(g, 'p0', 0, 0); assert.equal(a.early, 1);
  until(g, (q) => q.duel.id >= 0); rest(g, 0.25); let [x, y] = where(g, g.prey[0]); fire(g, 'p0', x, y); assert.equal(a.wins, 0);
  fire(g, 'p1', x, y); assert.equal(b.wins, 1); assert.ok(b.best > 0.2 && b.best < 0.35);
  until(g, (q) => q.phase === 'over', (q) => { if (q.duel.id >= 0 && !q.duel.over && q.clock - q.duel.at > 0.4) { [x, y] = where(q, q.prey[0]); fire(q, 'p1', x, y); } });
  assert.equal(g.duel.round, ROUNDS); assert.equal(b.wins, ROUNDS);
});

test('hunting: what a friend\'s screen gets stays small in every mode, even with eight', () => {
  for (const m of MODES) { const g = make(m.id, 8, 9), f = [0, 2, 5].map((i) => hunter(`p${i}`)); let most = 0; until(g, (q) => q.phase === 'over', (q) => { f.forEach((h) => h(q)); most = Math.max(most, JSON.stringify(q.frame()).length); }); assert.ok(most < 2600, `${m.id}: ${most}`); }
});
