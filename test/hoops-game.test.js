// 1 on 1 and 2 on 2: the rules of js/sports/basketball-game-core.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBasketball, needFor, JUMP } from '../js/sports/basketball-core.js';
import { sportById, choicesOf } from '../js/catalog.js';

const DT = 1 / 60, people = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, color: '#fff', connected: true }));
const game = (mode, n, more = {}) => { let s = 9; return createBasketball({ mode, jump: true, players: people(n), random: () => (s = (s * 16807) % 2147483647) / 2147483647, ...more }); };
const run = (g, t) => { for (let i = 0; i < t / DT; i++) g.update(DT); };
const until = (g, ok, most = 400) => { let t = 0; for (; !ok() && t < most; t += DT) g.update(DT); assert.ok(ok(), 'it never happened'); return t; };
/** p0 has the ball, cleared, everybody else far away. */
function open(g, x, z) {
  until(g, () => g.phase === 'play'); const p = g.players[0];
  for (const b of g.bodies) if (b !== p) { b.x = 7; b.z = 11; b.stun = 9; }
  g.poss = p.team; g.cleared = true; g.shot = 12; g.expose = 0; g.ball = { ...g.ball, mode: 'hold', by: p.k }; p.x = x; p.z = z; p.leapAt = -9; p.stun = 0; p.shots = 1; p.flicks = [[0, 0]]; return p;
}
const heard = (g, kind) => g.events.some((e) => e[1] === kind);
const jumper = (g, p) => { assert.ok(g.input('p0', { t: 'leap' })); run(g, JUMP.up); assert.ok(g.input('p0', { t: 'shoot', power: needFor(g.out(p)), aim: 0 })); until(g, () => g.phase === 'score' || g.ball.mode === 'loose', 6); };

test('a basket is 2, from behind the line 3', () => {
  for (const [z, worth] of [[4.5, 2], [7.4, 3]]) { const g = game('one', 1), p = open(g, 0, z); jumper(g, p); assert.equal(g.score[p.team], worth); assert.equal(g.last.worth, worth); }
});
test('near the rim a flick up is a dunk', () => {
  const g = game('one', 1), p = open(g, 0.3, 1.6); assert.ok(g.input('p0', { t: 'leap' })); assert.equal(g.ball.mode, 'dunk'); g.input('p0', { t: 'shoot', power: 0.8 }); until(g, () => g.phase === 'score', 4); assert.equal(g.score[p.team], 2); assert.ok(heard(g, 'dunk'));
});
test('a flick forward alone never loses the ball by mistake while somebody pumps, and pumping runs', () => {
  const g = game('one', 1), p = open(g, 0, 8), z = p.z; for (let i = 0; i < 4; i++) { g.input('p0', { t: 'hoops', kind: 'pump', power: 0.6 }); run(g, 0.2); } assert.equal(g.ball.mode, 'hold'); assert.ok(p.z < z - 0.8, `${p.z}`);
});
test('the ends and the courts are a list for a vote, and each end works', () => {
  const { end, court } = { end: choicesOf('basketball', 'end'), court: choicesOf('basketball', 'court') }; assert.equal(new Set(court.map((c) => c.id)).size, court.length); assert.ok(court.length >= 4);
  court.forEach((c, i) => { for (const mode of ['racks', 'one']) assert.equal(game(mode, 1, { court: c.id }).court, i); });
  for (const e of end) {
    const g = game('one', 1, { end: e.id }); assert.equal(g.end.id, e.id); const t = until(g, () => g.phase === 'over', 900);
    if (e.target) assert.ok(Math.max(...g.score) >= e.target || t >= e.time, `${t} ${g.score}`); // 3 minutes at most else assert.ok(t >= e.time && g.score[0] !== g.score[1], `${t} ${g.score}`);
  }
  assert.ok(game('one', 1, { end: 'nonsense' }).end.id);
});
test('computers fill the empty places, and eight people all come on', () => {
  assert.equal(game('one', 1).bodies.filter((b) => b.cpu).length, 1); assert.equal(game('two', 1).bodies.filter((b) => b.cpu).length, 3); assert.equal(game('two', 4).bodies.filter((b) => b.cpu).length, 0);
  for (const mode of ['one', 'two']) {
    const g = game(mode, 8), on = new Set(), off = g.players.map(() => 0); let wait = 0, t = 0;
    for (; g.phase !== 'over' && t < 600; t += DT) { g.update(DT); g.players.forEach((p, i) => { if (g.isOn(p.k)) { on.add(i); off[i] = 0; } else wait = Math.max(wait, off[i] += DT); }); }
    assert.equal(on.size, 8, mode); assert.ok(wait < 90, `${mode}: ${wait}`);
    const { rows } = g.result(); assert.ok(rows.length >= 2 && rows.some((r) => r.winner));
  }
});
test('somebody who leaves is played by the computer', () => {
  const g = game('two', 4); until(g, () => g.phase === 'play'); g.setConnected('p0', false); until(g, () => g.phase === 'over', 900); assert.ok(Math.max(...g.score) > 0);
});
