import test from 'node:test';
import assert from 'node:assert/strict';
import { HOLES, heightAt, surfaceAt } from '../js/course.js';
import { suggestClub, suggestAim, launch, stepBall } from '../js/physics.js';
import {
  createGame, currentPlayer, startGame, addPlayer, setConnected, setClub, nudgeAim,
  applySwing, finishShot, advance, endGame,
} from '../js/rules.js';

const P = (id, extra = {}) => ({ id, name: id.toUpperCase(), color: '#123456', ...extra });
const started = (...ids) => { const g = createGame(ids.map((id) => P(id))); startGame(g); return g; };
const turn = (g) => currentPlayer(g)?.id;
const swing = (g) => {
  const ball = applySwing(g, turn(g), { power: 0.5, faceDeg: 0 });
  assert.ok(ball);
  assert.equal(g.phase, 'flight');
  return ball;
};
// Take a shot that ends in the given way, without simulating it.
function shot(g, mode, dist = 50) {
  const { cup } = HOLES[g.holeIndex];
  Object.assign(swing(g), {});
  finishShot(g, mode === 'rest' ? { mode, x: cup.x, y: 0, z: cup.z + dist } : { mode, ...cup, y: 0 });
}
const go = (g, mode, dist) => { shot(g, mode, dist); if (g.phase === 'result') advance(g); };

test('lobby to first tee', () => {
  const g = createGame([]);
  assert.equal(g.phase, 'lobby');
  assert.equal(currentPlayer(g), null);
  startGame(g);
  assert.equal(g.phase, 'lobby', 'cannot start with nobody');
  addPlayer(g, P('a')); addPlayer(g, P('b'));
  startGame(g);
  assert.equal(g.phase, 'ready');
  assert.equal(turn(g), 'a');
  const p = currentPlayer(g);
  assert.equal(p.club, suggestClub(HOLES[0], p.pos, g.wind)); // the wind counts: a strong tailwind asks for a shorter club
  assert.equal(p.aim, suggestAim(HOLES[0], p.pos));
  assert.deepEqual([p.pos.x, p.pos.z, p.strokes, p.done], [0, 0, 0, false]);
});

test('one to eight players', () => {
  const g = createGame([...'abcdefgh'].map((x) => P(x)));
  assert.equal(addPlayer(g, P('i')), null);
  assert.equal(g.players.length, 8);
});

test('everybody tees off, then farthest from the cup plays', () => {
  const g = started('a', 'b', 'c');
  go(g, 'rest', 90); assert.equal(turn(g), 'b');
  go(g, 'rest', 20); assert.equal(turn(g), 'c');
  go(g, 'rest', 40); assert.equal(turn(g), 'a');
  go(g, 'rest', 60); assert.equal(turn(g), 'a');
  go(g, 'rest', 10); assert.equal(turn(g), 'c');
  assert.equal(currentPlayer(g).club, 'sand'); // 40 m: the sand wedge reaches 55
});

test('only the current player can act, and only when ready', () => {
  const g = started('a', 'b');
  assert.equal(applySwing(g, 'b', { power: 1, faceDeg: 0 }), null);
  assert.equal(applySwing(g, 'nobody', { power: 1, faceDeg: 0 }), null);
  const aim = currentPlayer(g).aim;
  setClub(g, 'b', 'putter'); setClub(g, 'a', 'constructor'); nudgeAim(g, 'b', 1); nudgeAim(g, 'a', NaN);
  assert.notEqual(g.players[1].club, 'putter');
  assert.equal(currentPlayer(g).aim, aim);
  setClub(g, 'a', 'wedge'); nudgeAim(g, 'a', 0.1);
  assert.equal(currentPlayer(g).club, 'wedge');
  assert.ok(Math.abs(currentPlayer(g).aim - aim - 0.1) < 1e-9);
  swing(g);
  assert.equal(applySwing(g, 'a', { power: 1, faceDeg: 0 }), null);
  finishShot(g, { mode: 'rest', x: 0, y: 0, z: -100 });
  assert.equal(g.phase, 'result');
  finishShot(g, { mode: 'holed', x: 0, y: 0, z: 0 });
  assert.equal(g.players[0].done, false, 'second finishShot ignored');
});

test('club and aim are suggested afresh each turn', () => {
  const g = started('a');
  setClub(g, 'a', 'putter'); nudgeAim(g, 'a', 1);
  go(g, 'rest', 50);
  const p = currentPlayer(g);
  assert.equal(p.club, suggestClub(HOLES[0], p.pos, g.wind)); // the wind counts: a strong tailwind asks for a shorter club
  assert.equal(p.aim, suggestAim(HOLES[0], p.pos));
});

test('water and out of bounds cost one and replay from the same spot', () => {
  for (const [mode, words] of [['water', /water, \+1/i], ['out', /out of bounds, \+1/i]]) {
    const g = started('a');
    go(g, 'rest', 60);
    const before = { ...currentPlayer(g).pos };
    shot(g, mode);
    assert.match(g.message, words);
    advance(g);
    assert.deepEqual(currentPlayer(g).pos, before);
    assert.equal(currentPlayer(g).strokes, 3);
  }
});

test('messages for scores', () => {
  const finishIn = (n) => {
    const g = started('a');
    for (let i = 1; i < n; i++) go(g, 'rest', 5);
    shot(g, 'holed');
    assert.equal(g.phase, 'holeOver');
    assert.equal(g.players[0].scores[0], n);
    return g.message;
  };
  assert.match(finishIn(1), /hole in one/i);
  assert.match(finishIn(2), /birdie!/i);
  assert.match(finishIn(3), /par/i);
  assert.match(finishIn(4), /bogey/i);
  assert.match(finishIn(5), /double bogey/i);
});

test('pick up at par + 5, penalties included', () => {
  const g = started('a');
  for (let i = 0; i < 7; i++) { go(g, 'rest', 30); assert.equal(g.phase, 'ready'); }
  shot(g, 'water');
  assert.equal(g.phase, 'holeOver');
  assert.equal(g.players[0].scores[0], 8);
  assert.match(g.message, /shots is the limit/);
});

test('through the last hole to game over and a new game', () => {
  const g = started('a', 'b');
  for (let i = 0; i < 3; i++) {
    assert.equal(g.holeIndex, i);
    go(g, 'holed'); go(g, 'rest', 5); go(g, 'holed');
    assert.equal(g.phase, 'holeOver');
    advance(g);
  }
  assert.equal(g.phase, 'gameOver');
  assert.match(g.message, /A wins/);
  assert.deepEqual(g.players.map((p) => p.scores), [[1, 1, 1], [2, 2, 2]]);
  assert.equal(currentPlayer(g), null);
  advance(g);
  assert.equal(g.phase, 'ready');
  assert.equal(g.holeIndex, 0);
  assert.deepEqual(g.players.map((p) => p.scores), [[], []]);
});

test('disconnecting on your own turn passes it; reconnecting keeps your place', () => {
  const g = started('a', 'b');
  setConnected(g, 'a', false);
  assert.equal(turn(g), 'b');
  setConnected(g, 'a', true);
  assert.equal(turn(g), 'b', 'no turn stealing');
  go(g, 'rest', 50);
  assert.equal(turn(g), 'a');
  go(g, 'rest', 80);
  assert.equal(turn(g), 'a');
  setConnected(g, 'a', false);
  assert.equal(turn(g), 'b');
  addPlayer(g, P('a', { name: 'New name' }));
  assert.equal(g.players.length, 2);
  assert.equal(g.players[0].connected, true);
  assert.equal(g.players[0].name, 'New name');
  assert.equal(g.players[0].strokes, 1);
});

test('disconnecting in flight lets the shot finish', () => {
  const g = started('a', 'b');
  swing(g);
  setConnected(g, 'a', false);
  assert.equal(g.phase, 'flight');
  assert.equal(turn(g), 'a');
  finishShot(g, { mode: 'rest', x: 1, y: 0, z: -90 });
  assert.deepEqual(g.players[0].pos.z, -90);
  advance(g);
  assert.equal(turn(g), 'b');
});

test('disconnecting between shots', () => {
  const g = started('a', 'b', 'c');
  shot(g, 'rest', 50);
  assert.equal(turn(g), 'b');
  setConnected(g, 'b', false);
  assert.equal(g.phase, 'result');
  advance(g);
  assert.equal(turn(g), 'c');
});

test('everybody disconnected: nothing breaks and play resumes', () => {
  const g = started('a', 'b');
  setConnected(g, 'a', false); setConnected(g, 'b', false);
  assert.equal(g.phase, 'ready');
  assert.equal(applySwing(g, turn(g), { power: 1, faceDeg: 0 }), null);
  advance(g);
  setConnected(g, 'a', true);
  assert.equal(turn(g), 'a');
  swing(g);
  setConnected(g, 'a', false);
  finishShot(g, { mode: 'rest', x: 0, y: 0, z: -90 });
  advance(g);
  assert.equal(g.phase, 'ready');
  setConnected(g, 'b', true);
  assert.equal(turn(g), 'b');
  assert.ok(applySwing(g, 'b', { power: 1, faceDeg: 0 }));
});

test('hole ends when the only unfinished player leaves; their hole is blank', () => {
  const g = started('a', 'b');
  go(g, 'holed');
  setConnected(g, 'b', false);
  assert.equal(g.phase, 'holeOver');
  assert.deepEqual(g.players.map((p) => p.scores), [[1], [null]]);
  advance(g);
  assert.equal(turn(g), 'a');
  setConnected(g, 'b', true);
  go(g, 'holed'); go(g, 'holed');
  assert.deepEqual(g.players[1].scores, [null, 1]);
});

test('a finished player returning alone ends the hole', () => {
  const g = started('a', 'b');
  go(g, 'holed');
  setConnected(g, 'a', false); setConnected(g, 'b', false);
  assert.equal(g.phase, 'ready');
  setConnected(g, 'a', true);
  assert.equal(g.phase, 'holeOver');
});

test('joining mid-game', () => {
  const g = started('a');
  go(g, 'holed'); advance(g);
  addPlayer(g, P('b'));
  assert.deepEqual(g.players[1].scores, [null]);
  assert.equal(turn(g), 'a');
  go(g, 'rest', 50);
  assert.equal(turn(g), 'b');
  assert.equal(g.players[1].pos.z, 0);
  // Joining during a flight does not disturb it.
  swing(g);
  addPlayer(g, P('c'));
  assert.equal(turn(g), 'b');
  finishShot(g, { mode: 'holed', x: 0, y: 0, z: 0 });
  advance(g);
  assert.equal(turn(g), 'c');
  go(g, 'holed'); go(g, 'holed');
  assert.equal(g.phase, 'holeOver');
  // Between holes: starts on the next one.
  addPlayer(g, P('d'));
  assert.deepEqual(g.players[3].scores, [null, null]);
  advance(g);
  assert.equal(g.players[3].done, false);
  for (let i = 0; i < 4; i++) go(g, 'holed');
  advance(g);
  assert.equal(g.phase, 'gameOver');
  assert.match(g.message, /A wins/, 'only complete cards can win');
});

test('wind: chosen per hole, 0-7 m/s, injectable, passed to the ball', () => {
  const g = createGame([P('a')], { random: () => 0.5 });
  startGame(g);
  assert.ok(Math.abs(Math.hypot(g.wind.x, g.wind.z) - 3.5) < 1e-6);
  assert.deepEqual(swing(g).wind, g.wind);
  let n = 0;
  const h = createGame([P('a')], { random: () => [0.1, 0.2, 0.99, 0.7, 0.4, 0.6][n++ % 6] });
  startGame(h);
  const first = { ...h.wind };
  go(h, 'holed'); advance(h);
  assert.notDeepEqual(h.wind, first);
  assert.ok(Math.hypot(h.wind.x, h.wind.z) <= 7);
});

test('extra player fields survive joining, reconnecting and a new game', () => {
  const g = createGame([P('a', { avatar: { hat: 'cap' }, scores: 'junk' })]);
  addPlayer(g, P('b', { avatar: { hat: 'none' } }));
  assert.deepEqual(g.players[0].scores, []);
  startGame(g);
  addPlayer(g, P('b', { avatar: { hat: 'crown' } }));
  for (let i = 0; i < 3; i++) { go(g, 'holed'); go(g, 'holed'); advance(g); }
  advance(g);
  assert.equal(g.phase, 'ready');
  assert.deepEqual(g.players.map((p) => p.avatar), [{ hat: 'cap' }, { hat: 'crown' }]);
});

test('the game is plain JSON at every phase and can be resumed from it', () => {
  let g = createGame([P('a'), P('b')]);
  const trip = () => { const c = JSON.parse(JSON.stringify(g)); assert.deepEqual(c, g); g = c; };
  trip(); startGame(g); trip();
  shot(g, 'rest', 40); trip(); advance(g); trip();
  go(g, 'holed'); go(g, 'holed'); trip(); advance(g); trip();
  assert.equal(g.holeIndex, 1);
});

// ---------- a bot plays the course ----------

function simulate(hole, args) {
  const ball = launch({ hole, faceDeg: 0, ...args });
  for (let i = 0; i < 6000 && (ball.mode === 'fly' || ball.mode === 'roll'); i++) stepBall(hole, ball, 1 / 60);
  return ball;
}
function choose(hole, p, wind) {
  let best = null;
  const spread = p.club === 'putter' ? 0.03 : 0.12;
  for (let power = 0.1; power <= 1.001; power += 0.05) {
    for (let k = -3; k <= 3; k++) {
      const delta = k / 3 * spread;
      const b = simulate(hole, { pos: p.pos, club: p.club, power, aim: p.aim + delta, wind });
      let cost = Math.hypot(b.x - hole.cup.x, b.z - hole.cup.z);
      if (b.mode === 'holed') cost = -1;
      if (b.mode === 'water' || b.mode === 'out') cost += 500;
      if (!best || cost < best.cost) best = { cost, power, delta };
    }
  }
  return best;
}
// Seeded so the test is repeatable.
const seeded = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;

function playRound(seed, powerError, faceDeg) {
  const random = seeded(seed), g = createGame([P('bot')], { random });
  startGame(g);
  for (let guard = 0; g.phase !== 'gameOver' && guard < 100; guard++) {
    const hole = HOLES[g.holeIndex], p = currentPlayer(g);
    const plan = choose(hole, p, g.wind);
    nudgeAim(g, 'bot', plan.delta);
    const ball = applySwing(g, 'bot', {
      power: plan.power * (1 + (random() - 0.5) * 2 * powerError), faceDeg: (random() - 0.5) * 2 * faceDeg });
    while (ball.mode === 'fly' || ball.mode === 'roll') stepBall(hole, ball, 1 / 120);
    finishShot(g, ball);
    advance(g);
    if (g.phase === 'holeOver') advance(g);
  }
  assert.equal(g.phase, 'gameOver');
  return g.players[0].scores;
}

test('a careful bot plays all three holes in wind near par', () => {
  for (const seed of [11, 222, 3333]) {
    const s = playRound(seed, 0, 0);
    console.log(`careful bot: ${s}`);
    s.forEach((n, i) => assert.ok(n <= HOLES[i].par + 1, `hole ${i + 1}: ${n}`));
  }
});

test('a sloppy bot (power +-10%, face +-20 deg) still gets round', () => {
  let sum = 0;
  for (const seed of [5, 66, 777, 8888]) {
    const s = playRound(seed, 0.1, 20);
    console.log(`sloppy bot: ${s}`);
    sum += s.reduce((a, b) => a + b, 0) / 4;
  }
  assert.ok(sum <= 20, `average ${sum}, par 12`);
});

test('ending a game in any phase goes back to a clean lobby that can start again', () => {
  for (const phase of ['ready', 'flight', 'result', 'gameOver']) {
    const g = started('a', 'b', 'c');
    setConnected(g, 'c', false);
    if (phase !== 'ready') swing(g);
    if (phase === 'gameOver') g.players.forEach((p) => { p.scores = [3, 4, 5]; });
    g.phase = phase;
    endGame(g);
    assert.equal(g.phase, 'lobby');
    assert.deepEqual(g.players.map((p) => [p.id, p.strokes, p.scores.length, p.done]), [['a', 0, 0, false], ['b', 0, 0, false]]);
    startGame(g);
    assert.equal(turn(g), 'a');
  }
});
