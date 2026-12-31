// 1 on 1 and 2 on 2: the rules of js/sports/basketball-game-core.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBasketball, needFor, JUMP } from '../js/sports/basketball-core.js';
import { DUNK } from '../js/sports/basketball-game-core.js';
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

/** The ball in p0's hands, one computer standing right there. */
function guarded(g, x, z, dx = 0, dz = -1) { const p = open(g, x, z), q = g.manOf(p); q.x = x + dx; q.z = z + dz; q.stun = 0; q.leapAt = -9; return [p, q]; }
const play = (g) => until(g, () => g.phase === 'play');

test('check ball: the defender hands it over at the top, and only then it starts', () => {
  for (const mode of ['one', 'two']) for (let k = 0; k < 4; k++) {
    const g = game(mode, 1 + k % 2, { end: '11' }); until(g, () => g.phase === 'set'); const giver = g.bodies[g.ball.by], taker = g.bodies[g.starter];
    assert.notEqual(giver.team, g.poss); assert.equal(taker.team, g.poss); const t = until(g, () => g.phase === 'play', 5); assert.ok(heard(g, 'check')); assert.equal(g.ball.by, taker.k); assert.ok(t < 3.6, `${t}`);
  }
});
test('no dunk through somebody: a defender in the lane makes it a lay-up, an open lane a dunk', () => {
  const g = game('one', 1), [p] = guarded(g, 0.2, 2.1); p.push = 0.9; assert.equal(g.canDunk(p), false); assert.ok(g.input('p0', { t: 'leap' })); assert.equal(g.ball.mode, 'hold');
  const h = game('one', 1), q = open(h, 0.2, 2.2); q.push = 0; assert.equal(h.canDunk(q), false, 'from there it takes a run'); q.push = 0.9; assert.ok(h.canDunk(q)); h.input('p0', { t: 'leap' }); until(h, () => h.phase === 'score', 3); assert.equal(h.last.how, 'dunk'); assert.equal(q.act, 'hang');
});
test('a dunk goes as high as the rim, hangs there, and comes down without a jump', () => {
  const g = game('one', 1), p = open(g, 0.2, 1.6); g.input('p0', { t: 'leap' }); let top = 0, before = 0, step = 0; for (let i = 0; i < 130; i++) { g.update(DT); const y = g.frame().k.find((r) => r[0] === p.k)[6]; top = Math.max(top, y); step = Math.max(step, Math.abs(y - before)); before = y; }
  assert.ok(Math.abs(top - DUNK.high) < 0.02, `${top}`); assert.ok(step < 0.09, `${step}`); assert.ok(before < 0.01, `${before}`);
});
test('2 on 2: a flick forward with both feet on the floor is a pass, after a jump it is a shot', () => {
  const g = game('mates', 1), p = open(g, 0, 6.5), mate = g.mates(p)[0]; mate.x = 5; mate.z = 5; mate.stun = 0;
  assert.ok(g.input('p0', { t: 'shoot', power: 0.5 })); assert.equal(g.ball.mode, 'pass'); until(g, () => g.ball.mode === 'hold', 3); assert.equal(g.ball.by, mate.k);
  const h = game('mates', 1), q = open(h, 0, 6.5); h.input('p0', { t: 'leap' }); run(h, JUMP.up); h.input('p0', { t: 'shoot', power: 0.6 }); assert.equal(h.ball.mode, 'shot');
  const late = game('mates', 1), r = open(late, 0, 6.5); late.input('p0', { t: 'leap' }); run(late, JUMP.air + 0.15); late.input('p0', { t: 'shoot', power: 0.6 }); assert.equal(late.ball.mode, 'shot', 'a bit late is still a shot'); assert.ok(r);
});
test('nobody walks through anybody, and a pump into somebody moves them back', () => {
  const g = game('one', 1), [p, q] = guarded(g, 0, 6, 0, -0.95); let least = 9; const z = q.z;
  for (let i = 0; i < 90 && g.phase === 'play' && g.ball.mode === 'hold'; i++) { if (i % 24 === 0) g.input('p0', { t: 'hoops', kind: 'pump' }); g.update(DT); least = Math.min(least, g.far(p, q)); }
  assert.ok(least > 0.7, `${least}`); assert.ok(heard(g, 'bump')); assert.ok(q.z < z - 0.3, `${q.z} from ${z}`);
});
test('over the line: a whistle, and the ball goes to the other side', () => {
  const g = game('one', 1), p = open(g, 5, 4), was = g.poss; g.ball = { mode: 'loose', by: p.k, touch: p.k, at: g.clock, time: 0.6, from: [6.5, 1.5, 4], spot: { x: 9, z: 4 }, x: 6.5, y: 1.5, z: 4 }; p.x = -6; p.stun = 2;
  until(g, () => g.phase === 'out', 2); assert.ok(heard(g, 'whistle')); assert.equal(g.poss, 1 - was); until(g, () => g.phase === 'play', 6); assert.equal(g.bodies[g.ball.by].team, 1 - was);
});
test('in the lane: a swipe as the pass comes by takes it, far from it nothing happens', () => {
  let near = 0, away = 0;
  for (let k = 0; k < 20; k++) for (const close of [true, false]) {
    let s = 50 + k; const g = game('two', 2, { random: () => (s = (s * 16807) % 2147483647) / 2147483647 }); play(g); const p = g.players[0], foe = g.players[1], mate = g.mates(p)[0];
    for (const b of g.bodies) { b.x = -7; b.z = 10; b.stun = 3; } Object.assign(p, { x: -4, z: 6, stun: 0, leapAt: -9 }); Object.assign(mate, { x: 4, z: 6, stun: 0 }); Object.assign(foe, { x: 0, z: close ? 5.6 : 1.5, stun: 0 });
    g.poss = p.team; g.cleared = true; g.shot = 12; g.expose = 0; g.ball = { mode: 'hold', by: p.k, x: -4, y: 1, z: 6 }; g.input('p0', { t: 'shoot', power: 0.5 }); assert.equal(g.ball.mode, 'pass'); run(g, 0.3); g.input('p1', { t: 'hoops', kind: 'swipe', dir: 1 }); run(g, 0.5);
    if (g.ball.by === foe.k) close ? near++ : away++;
  }
  assert.ok(near >= 13, `${near} of 20`); assert.equal(away, 0);
});
test('a rebound belongs to whoever goes up for it at the right moment', () => {
  let got = 0; const n = 24;
  for (let k = 0; k < n; k++) {
    let s = 900 + k * 7; const g = game('one', 2, { random: () => (s = (s * 16807) % 2147483647) / 2147483647 }); play(g); const p = g.players[0], q = g.players[1]; p.stun = q.stun = 0; g.poss = q.team; g.cleared = true; g.shot = 12; g.ball = { mode: 'hold', by: q.k, x: 0, y: 1, z: 6 }; q.x = 0; q.z = 6; q.handAt = -9; q.flicks = [[0, 0], [0, 0], [0, 0]];
    p.x = 3; p.z = 3; g.input('p1', { t: 'leap' }); run(g, JUMP.up); g.input('p1', { t: 'shoot', power: 1.1, aim: 0.5 }); if (g.ball.mode !== 'shot' || g.ball.f.scored) { got++; continue; }
    until(g, () => g.ball.mode !== 'shot' || g.clock - g.ball.at > g.ball.drop - 0.45, 5); if (g.ball.mode !== 'shot') { got++; continue; } p.x = g.ball.spot.x + 0.5; p.z = g.ball.spot.z; q.x = g.ball.spot.x - 0.6; q.z = g.ball.spot.z; g.input('p0', { t: 'leap' }); until(g, () => g.ball.mode === 'hold', 4); if (g.ball.by === p.k) got++;
  }
  assert.ok(got >= n * 0.85, `${got} of ${n}`);
});
