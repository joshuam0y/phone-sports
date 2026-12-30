import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreCard, createBowling, botShot, humanShot, rng, isSplit, FUN } from '../js/sports/bowling-core.js';
import { createLane, throwBall, stepLane, simulate, PIN_SPOTS, standing, rackPins } from '../js/sports/bowling-physics.js';
import { CATALOG, cleanOptions } from '../js/catalog.js';

const rep = (n, ...r) => Array.from({ length: n }, () => r).flat();
const player = (i, connected = true) => ({ id: 'p' + i, name: 'P' + i, color: '#e8432e', avatar: {}, connected });
const seated = (n) => Array.from({ length: n }, (_, i) => player(i));

// ---- scoring -----------------------------------------------------------
test('known score cards', () => {
  const total = (rolls, frames) => scoreCard(rolls, frames).total;
  assert.equal(total(rep(12, 10)), 300);
  assert.equal(total([...rep(10, 9, 1), 9]), 190);
  assert.equal(total(rep(10, 9, 0)), 90);
  assert.equal(total([...rep(10, 5, 5), 5]), 150);
  assert.equal(total(rep(20, 0)), 0);
  assert.equal(total([...rep(5, 10, 9, 1), 10]), 200); // alternating strikes and spares
  assert.equal(total([10, 7, 3, 9, 0, 10, 0, 8, 8, 2, 0, 6, 10, 10, 10, 8, 1]), 167);
  assert.equal(total([...rep(9, 10), 9, 1, 10]), 279);
  assert.equal(total([...rep(11, 10), 0]), 290);
  assert.equal(total(rep(7, 10), 5), 150); // quick game
  assert.equal(total([...rep(5, 9, 1), 9], 5), 95);
});

test('totals stay open until the bonus balls are known', () => {
  assert.deepEqual(scoreCard([10]).frames[0], { rolls: [10], marks: ['X'], total: null });
  assert.equal(scoreCard([10, 3]).frames[0].total, null);
  assert.equal(scoreCard([10, 3, 4]).frames[0].total, 17);
  assert.equal(scoreCard([10, 3, 4]).frames[1].total, 24);
  assert.equal(scoreCard([6, 4]).frames[0].total, null);
  assert.equal(scoreCard([6, 4, 5]).frames[0].total, 15);
  assert.equal(scoreCard([10, 3]).total, 0);
});

test('marks and the last frame', () => {
  assert.deepEqual(scoreCard([0, 10]).frames[0].marks, ['-', '/']);
  const nine = rep(9, 0, 0);
  const last = (...r) => scoreCard([...nine, ...r]);
  assert.deepEqual(last(10, 10, 10).frames[9].marks, ['X', 'X', 'X']);
  assert.deepEqual(last(10, 3, 7).frames[9].marks, ['X', '3', '/']);
  assert.deepEqual(last(4, 6, 10).frames[9].marks, ['4', '/', 'X']);
  assert.deepEqual(last(0, 10, 5).frames[9].marks, ['-', '/', '5']);
  assert.equal(last(4, 5).done, true);
  assert.equal(last(4, 6).done, false);
  assert.equal(last(10, 4).done, false);
  assert.equal(last(10, 4, 5).done, true);
  assert.equal(last(10, 4, 5).total, 19);
  assert.equal(last(10).fresh, true);         // full rack after a strike
  assert.equal(last(10, 4).fresh, false);     // same pins stay up
  assert.equal(last(10, 10).fresh, true);
  assert.equal(last(4, 6).fresh, true);
  assert.equal(last(0).fresh, false);         // nothing fell: the next ten are a spare, not a strike
});

test('split detection', () => {
  assert.equal(isSplit([7, 10]), true);
  assert.equal(isSplit([5, 7]), true);
  assert.equal(isSplit([4, 6, 7, 10]), true);
  assert.equal(isSplit([1, 7, 10]), false);   // head pin standing
  assert.equal(isSplit([10]), false);
  assert.equal(isSplit([6, 10]), false);
  assert.equal(isSplit([2, 4, 5, 8]), false);
});

// ---- physics -----------------------------------------------------------
const shot = (o, seed = 1, pins) => simulate({ x: 0, angle: 0, speed: 7.5, hook: 0, ...o }, seed, pins);

test('the rack is ten pins and stays up when nothing touches it', () => {
  assert.equal(PIN_SPOTS.length, 10);
  const lane = createLane(3);
  for (let i = 0; i < 600; i++) stepLane(lane);
  assert.equal(standing(lane).length, 10);
});

test('same seed and input give exactly the same result', () => {
  for (const s of [{ x: 0.1, hook: 0.5 }, { x: -0.08 }, { x: 0.2, angle: -0.01, speed: 9 }]) {
    const a = shot(s, 77), b = shot(s, 77);
    assert.deepEqual(a.down, b.down);
    assert.deepEqual(a.lane.pins.map((p) => p.p), b.lane.pins.map((p) => p.p));
  }
});

test('gutter balls knock down nothing', () => {
  assert.equal(shot({ angle: 0.06 }).down.length, 0);
  assert.equal(shot({ angle: -0.06, speed: 10 }).down.length, 0);
  assert.equal(shot({ angle: 0.06 }).lane.gutter, true);
});

test('every roll settles in bounded time with finite numbers and sensible places', () => {
  const r = rng(5);
  for (let i = 0; i < 120; i++) {
    const s = shot({ x: r() - 0.5, angle: (r() - 0.5) * 0.06, speed: 4.5 + r() * 6, hook: r() * 2 - 1 }, i);
    assert.ok(s.time < 12, `took ${s.time}`);
    for (const p of s.lane.pins) {
      assert.ok([...p.p, ...p.q].every(Number.isFinite));
      assert.ok(Math.abs(p.p[0]) < 1.1 && p.p[1] < 2.5 && p.p[1] > -1.5, `pin at ${p.p}`);
    }
  }
});

test('a hook to the pocket strikes more than a straight ball, and neither always', () => {
  const rate = (hook) => {
    let strikes = 0, n = 0;
    for (let i = 0; i < 96; i++) {
      // Both arrive at the pocket, spread like a decent player's.
      const target = 0.07 + ((i % 16) / 15 - 0.5) * 0.06;
      const lane = createLane(i);
      throwBall(lane, { x: 0.15, target, speed: 7.8, hook });
      while (!lane.done) stepLane(lane);
      strikes += standing(lane).length === 0; n++;
    }
    return strikes / n;
  };
  const straight = rate(0), hook = rate(-0.8);
  assert.ok(straight > 0.1 && straight < 0.65, `straight ${straight}`);
  assert.ok(hook > straight + 0.08 && hook < 0.95, `hook ${hook}`);
});

test('splits happen, and a single corner pin can be picked up', () => {
  let splits = 0;
  for (let i = 0; i < 80; i++) splits += isSplit(shot({ x: 0.01 + (i % 5) * 0.005 }, i).up);
  assert.ok(splits > 2, `${splits} splits`);
  const s = shot({ x: PIN_SPOTS[9][0] }, 4, rackPins([10]));
  assert.deepEqual(s.down, [10]);
});

// ---- match -------------------------------------------------------------
function playOut(game, { act, limit = 60 * 60 * 40 } = {}) {
  let n = 0;
  while (game.phase !== 'over') {
    assert.ok(n++ < limit, `stuck in ${game.phase}`);
    act?.(game, n);
    game.update(1 / 30, { fast: true });
  }
  return game;
}

test('hundreds of computer games finish with legal cards', () => {
  for (let i = 0; i < 500; i++) {
    const players = seated(1 + (i % 4)).map((p) => ({ ...p, connected: false }));
    const r = rng(i + 1000);
    // Most games use random pin counts (rules only); every 25th uses the real physics.
    const pinfall = i % 25 ? (up) => (r() < 0.35 ? up : Math.floor(r() * (up + 1))) : null;
    const g = playOut(createBowling({ mode: i % 3 ? 'quick' : 'full', players, random: rng(i), pinfall }));
    for (const p of g.players) {
      const c = scoreCard(p.rolls, g.frames);
      assert.equal(c.done, true);
      assert.ok(c.total >= 0 && c.total <= 300);
      assert.ok(p.rolls.every((r) => r >= 0 && r <= 10));
    }
    assert.ok(g.result().rows.some((r) => r.winner));
  }
});

test('only the current player can roll, and only while ready', () => {
  const g = createBowling({ mode: 'quick', players: seated(2), random: rng(1) });
  while (g.phase !== 'ready') g.update(0.05);
  g.input('p1', { t: 'bowl', power: 0.8, spin: 0, angle: 0 });
  assert.equal(g.phase, 'ready');
  g.input('p0', { t: 'bowl', power: 0.8, spin: 0, angle: 0 });
  assert.equal(g.phase, 'throw');
  g.input('p0', { t: 'bowl', power: 0.8, spin: 0, angle: 0 });
  assert.equal(g.phase, 'throw');
});

test('bad numbers from a phone do no harm', () => {
  const g = createBowling({ mode: 'quick', players: seated(1), random: rng(1) });
  while (g.phase !== 'ready') g.update(0.05);
  g.input('p0', { t: 'button', id: 'nope' });
  g.input('p0', { t: 'bowl', power: NaN, spin: 'x', angle: undefined });
  for (let i = 0; i < 600 && g.phase !== 'ready'; i++) g.update(0.05);
  assert.equal(g.phase, 'ready');
  assert.equal(g.players[0].rolls.length, 1);
});

test('aim buttons move the start and stay on the lane', () => {
  const g = createBowling({ mode: 'quick', players: seated(1), random: rng(1) });
  while (g.phase !== 'ready') g.update(0.05);
  const x = g.aim.x;
  g.input('p0', { t: 'button', id: 'right' });
  assert.ok(g.aim.x > x);
  for (let i = 0; i < 50; i++) g.input('p0', { t: 'button', id: 'right' });
  assert.ok(g.aim.x <= 0.45);
  const a = g.aim.angle;
  g.input('p0', { t: 'button', id: 'aimLeft' });
  assert.ok(g.aim.angle < a);
});

test('leaving in any phase never stops the game, and coming back works', () => {
  for (const phase of ['intro', 'ready', 'throw', 'roll', 'result']) {
    const g = createBowling({ mode: 'quick', players: seated(2), random: rng(9) });
    let n = 0;
    while (g.phase !== phase) {
      assert.ok(n++ < 5000);
      if (g.phase === 'ready') g.input('p0', { t: 'bowl', power: 0.8, spin: 0, angle: 0.1 });
      g.update(1 / 60);
    }
    g.setConnected('p0', false); g.setConnected('p1', false);
    if (phase === 'result') g.setConnected('p1', true);
    playOut(g, { act: (x) => { if (x.phase === 'ready' && x.current.connected) x.input(x.current.id, { t: 'bowl', power: 0.7, spin: 0, angle: 0 }); } });
    assert.ok(g.result());
  }
});

test('a player who does nothing is played for after a while', () => {
  playOut(createBowling({ mode: 'quick', players: seated(1), random: rng(2) }));
});

test('a beginner averages about 90 to 140', () => {
  const r = rng(42);
  let sum = 0; const n = 40;
  for (let i = 0; i < n; i++) {
    const g = createBowling({ mode: 'full', players: seated(1), random: r });
    playOut(g, { act: (x) => { if (x.phase === 'ready') x.input('p0', { t: 'bowl', ...humanShot(r) }); } });
    sum += scoreCard(g.players[0].rolls).total;
  }
  assert.ok(sum / n > 90 && sum / n < 140, `average ${sum / n}`);
});

test('frames survive JSON, so watchers can mirror', () => {
  const g = createBowling({ mode: 'full', players: seated(3), random: rng(2) });
  for (let i = 0; i < 400; i++) {
    if (g.phase === 'ready') g.input(g.current.id, { t: 'bowl', ...botShot(g, rng(i)) });
    g.update(1 / 60);
    const f = g.frame();
    assert.deepEqual(JSON.parse(JSON.stringify(f)), f);
    assert.ok(JSON.stringify(f).length < 2500);
  }
});

test('the bowlers next door: most balls take pins, some take all, a few none', async () => {
  const { knock } = await import('../js/sports/bowling-neighbours.js');
  const { rng } = await import('../js/scene-util.js').then((m) => (m.rng ? m : import('../js/sports/baseball-kit.js')));
  const r = rng(4), all = Array.from({ length: 400 }, () => knock(r));
  assert.ok(all.every((k) => k.down.every((i) => i >= 0 && i < 10) && Math.abs(k.aim) < 0.7));
  const part = (f) => all.filter(f).length / 400;
  assert.ok(part((k) => k.down.length === 10) > 0.2 && part((k) => !k.down.length) > 0.01 && part((k) => k.down.length > 2) > 0.7);
});

test('gutter guards are off unless somebody asks for them; with them no ball is lost', () => {
  const g = createBowling({ mode: 'quick', players: seated(1), random: rng(3) }); assert.equal(g.guards, false); assert.equal(g.frame().guards, 0);
  const def = CATALOG.find((d) => d.id === 'bowling'); assert.equal(cleanOptions(def, 'full', null).guards, 'off'); assert.equal(cleanOptions(def, 'full', { guards: 'on' }).guards, 'on');
  for (const angle of [0.06, -0.06, 0.03]) {
    const lane = createLane(5, rackPins(), true); throwBall(lane, { angle, speed: 7 }); while (!lane.done) stepLane(lane);
    assert.equal(lane.gutter, false); assert.ok(lane.events.includes('rail')); assert.ok(standing(lane).length < 10, `${angle}`);
  }
});

test('every strike is celebrated, never the same way twice in a row, and only a strike', () => {
  const r = rng(6), seen = [], g = createBowling({ mode: 'full', players: seated(1), random: rng(8), pinfall: (up) => (r() < 0.7 ? up : 3) }); let was = '';
  playOut(g, { act: (x) => { if (x.phase === 'ready') x.input('p0', { t: 'bowl', power: 0.7 }); if (x.phase === 'result' && was !== 'result') { const [kind, , fun] = x.frame().last; assert.equal(FUN.includes(fun), kind === 'strike'); if (fun) seen.push(fun); } was = x.phase; } });
  assert.ok(seen.length > 4 && seen.every((f, i) => f !== seen[i - 1])); assert.equal(new Set(seen).size, FUN.length);
});
