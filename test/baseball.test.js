import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createBaseball, applyCall, advanceRunners, flight, fenceAt, contact, humanSwing, gauss, rng, WINDOW, inZone, PITCHES,
} from '../js/sports/baseball-core.js';

const player = (i, connected = true) => ({ id: 'p' + i, name: 'P' + i, color: ['#e8432e', '#2878e0', '#e39a00', '#8a44cf'][i], avatar: {}, connected });
const seated = (n, on = true) => Array.from({ length: n }, (_, i) => player(i, on));
const DT = 1 / 60;
function until(g, test, act, limit = 60 * 60 * 60) {
  let n = 0;
  while (!test(g)) { assert.ok(n++ < limit, `stuck in ${g.phase}`); act?.(g); g.update(DT); }
  return g;
}
// Swings once per pitch with the given timing error; throws when asked to.
function human(r, sigma = 0.07, take = false) {
  let pitch = -1, at = 0, swing = null;
  return (g) => {
    if (g.phase === 'ready' && g.pitcher && g.time > 0.5) g.input(g.pitcher.id, { t: 'throw', power: 0.75, spin: 0 }, 0.04);
    if (g.phase !== 'pitch' || !g.batter) return;
    if (pitch !== g.pitchNo) {
      pitch = g.pitchNo; at = g.pitch.at + sigma * gauss(r) + 0.04;
      swing = !take || inZone(g.pitch) || r() < 0.3 ? humanSwing(r) : null;
    }
    if (swing && g.clock >= at) { g.input(g.batter.id, { t: 'bat', ...swing }, 0.04); swing = null; }
  };
}

// ---- rules -------------------------------------------------------------
test('count: strikes, balls, fouls, walks and strikeouts', () => {
  let c = { balls: 0, strikes: 0 };
  const call = (k) => { const o = applyCall(c, k); c = o.count; return o.end; };
  assert.equal(call('strike'), null); assert.equal(call('foul'), null); assert.equal(call('foul'), null);
  assert.deepEqual(c, { balls: 0, strikes: 2 }); // a foul is never strike three
  assert.equal(call('ball'), null); assert.equal(call('ball'), null); assert.equal(call('ball'), null);
  assert.equal(call('ball'), 'walk');
  assert.deepEqual(c, { balls: 0, strikes: 0 });
  call('strike'); call('strike');
  assert.equal(call('strike'), 'strikeout');
});

test('runners: walks only push forced runners, hits move everyone', () => {
  const adv = (bases, kind, n) => { const o = advanceRunners(bases, kind, n, 'B'); return [o.bases, o.runs]; };
  assert.deepEqual(adv([null, null, null], 'walk'), [['B', null, null], 0]);
  assert.deepEqual(adv([null, 'x', null], 'walk'), [['B', 'x', null], 0]);
  assert.deepEqual(adv(['x', null, 'y'], 'walk'), [['B', 'x', 'y'], 0]);
  assert.deepEqual(adv(['x', 'y', 'z'], 'walk'), [['B', 'x', 'y'], 1]);
  assert.deepEqual(adv(['x', null, null], 'hit', 1), [['B', 'x', null], 0]);
  assert.deepEqual(adv(['x', 'y', 'z'], 'hit', 2), [[null, 'B', 'x'], 2]);
  assert.deepEqual(adv(['x', 'y', 'z'], 'hit', 4), [[null, null, null], 4]);
  assert.deepEqual(adv([null, null, 'z'], 'hit', 3), [[null, null, 'B'], 1]);
});

test('timing: on time goes up the middle, early pulls, late goes the other way, far off misses', () => {
  const r = () => 0.25, pitch = { x: 0, y: 0.85, type: 'fast' };
  const hit = (err, side = 1) => contact({ err, power: 0.8, lift: 0.3, pitch, side, random: r });
  assert.ok(Math.abs(hit(0).dir) < 5);
  assert.ok(hit(-0.07).dir < -12 && hit(-0.07).dir > -45);  // right-handed: early goes left
  assert.ok(hit(0.07).dir > 12);
  assert.ok(hit(-0.07, -1).dir > 12);                         // left-handed: mirrored
  assert.ok(Math.abs(hit(0.15).dir) > 45);                    // foul
  assert.equal(hit(WINDOW + 0.03), null);
  assert.equal(hit(-WINDOW - 0.03), null);
  assert.ok(hit(0).speed > hit(0.1).speed);
});

test('power and lift shape the ball', () => {
  const r = () => 0.25, pitch = { x: 0, y: 0.85 };
  const hit = (power, lift) => contact({ err: 0, power, lift, pitch, side: 1, random: r });
  assert.ok(hit(1, 0.3).speed > hit(0.5, 0.3).speed + 5);
  assert.ok(hit(0.8, 1).loft > hit(0.8, 0).loft + 10);
  assert.ok(hit(0.8, -1).loft < 0);
});

test('flight: a big well-lifted hit clears the fence, a soft one does not', () => {
  const big = flight({ speed: 44, loft: 29, dir: 0 }), soft = flight({ speed: 30, loft: 29, dir: 0 });
  assert.equal(big.homer, true); assert.ok(big.carry > fenceAt(0) && big.carry < 160);
  assert.equal(soft.homer, false); assert.ok(soft.carry < fenceAt(0));
  assert.equal(flight({ speed: 46, loft: 29, dir: 60 }).homer, false);
  for (const p of soft.path) assert.ok(p.every(Number.isFinite) && p[1] >= 0);
});

// ---- derby -------------------------------------------------------------
test('derby: everyone gets the same number of pitches, in turn', () => {
  for (let n = 1; n <= 4; n++) {
    const g = createBaseball({ mode: 'derby', players: seated(n), random: rng(n) });
    until(g, (x) => x.phase === 'over', human(rng(n + 50)));
    for (const p of g.players) assert.equal(p.pitches, n > 2 ? 6 : 10);
    assert.equal(g.result().rows.length, n);
    assert.ok(g.result().rows.some((r) => r.winner));
  }
});

test('derby: a beginner hits some home runs, not all', () => {
  for (const sigma of [0.06, 0.08]) {
    const r = rng(7); let hr = 0; const games = 60;
    for (let i = 0; i < games; i++) {
      const g = createBaseball({ mode: 'derby', players: seated(1), random: r });
      until(g, (x) => x.phase === 'over', human(r, sigma));
      hr += g.players[0].homers;
    }
    assert.ok(hr / games > 1.2 && hr / games < 5, `sigma ${sigma}: ${hr / games} home runs per 10 pitches`);
  }
});

test('derby: a player who leaves is skipped, and the game ends', () => {
  const g = createBaseball({ mode: 'derby', players: seated(2), random: rng(3) });
  until(g, (x) => x.players[0].pitches === 2, human(rng(1)));
  g.setConnected('p0', false);
  until(g, (x) => x.phase === 'over', human(rng(2)));
  assert.equal(g.players[1].pitches, 10);
});

// ---- quick game ----------------------------------------------------------
test('hundreds of computer games end with legal results', () => {
  let runs = 0; const n = 200;
  for (let i = 0; i < n; i++) {
    const g = createBaseball({ mode: 'game', players: seated(1 + (i % 4), false), random: rng(i) });
    until(g, (x) => {
      assert.ok(x.balls < 4 && x.strikes < 3 && x.outs <= 3);
      return x.phase === 'over';
    }, null);
    assert.ok(g.inning >= 3 && g.inning <= 5);
    assert.ok(g.teams.every((t) => t.runs >= 0 && t.hits >= 0));
    runs += g.teams[0].runs + g.teams[1].runs;
    assert.ok(g.result());
  }
  assert.ok(runs / n > 2 && runs / n < 14, `${runs / n} runs per game`);
});

test('teams: people are split, computers fill in', () => {
  const sizes = (n) => createBaseball({ mode: 'game', players: seated(n), random: rng(1) }).teams.map((t) => t.members.length);
  assert.deepEqual(sizes(1), [1, 0]); assert.deepEqual(sizes(2), [1, 1]); assert.deepEqual(sizes(3), [2, 1]); assert.deepEqual(sizes(4), [2, 2]);
});

test('people against people: full games with throws and swings', () => {
  for (let i = 0; i < 40; i++) {
    const r = rng(i * 3 + 1);
    const g = createBaseball({ mode: 'game', players: seated(2 + (i % 3)), random: r });
    until(g, (x) => x.phase === 'over', human(r, 0.07, true));
  }
});

test('a beginner has a fair chance against the computer', () => {
  const r = rng(11); let win = 0, lose = 0, own = 0; const n = 120;
  for (let i = 0; i < n; i++) {
    const g = createBaseball({ mode: 'game', players: seated(1), random: r });
    until(g, (x) => x.phase === 'over', human(r, 0.07, true));
    const [a, b] = g.teams.map((t) => t.runs); win += a > b; lose += a < b; own += a;
  }
  assert.ok(win / n > 0.35 && win / n < 0.8, `wins ${win} loses ${lose} of ${n}, ${own / n} runs`);
});

test('disconnect in every phase, then come back', () => {
  for (const mode of ['derby', 'game']) for (const phase of ['intro', 'ready', 'windup', 'pitch', 'play', 'result', 'change']) for (const back of [false, true]) {
    const r = rng(5), g = createBaseball({ mode, players: seated(2), random: r }), h = human(r);
    until(g, (x) => x.phase === phase || x.phase === 'over', h);
    assert.equal(g.phase, phase, `${mode} never reached ${phase}`);
    g.setConnected('p0', false); g.setConnected('p1', false);
    if (back) { for (let i = 0; i < 90; i++) g.update(DT); g.setConnected('p0', true); g.setConnected('p1', true); }
    until(g, (x) => x.phase === 'over', back ? h : null);
  }
});

test('connected people who do nothing do not stop the game', () => {
  for (const mode of ['derby', 'game']) until(createBaseball({ mode, players: seated(2), random: rng(8) }), (g) => g.phase === 'over');
});

test('swings are judged at the time they were made', () => {
  const run = (late, lag) => {
    const g = createBaseball({ mode: 'derby', players: seated(1), random: rng(4) });
    until(g, (x) => x.phase === 'pitch' && x.clock >= x.pitch.at + late);
    g.input('p0', { t: 'bat', power: 0.8, lift: 0.3 }, lag);
    return g.swing;
  };
  assert.ok(Math.abs(run(0.1, 0.1).err) < 0.03);
  assert.ok(run(0.1, 0).err > 0.07);
  assert.ok(run(0.24, 0.15).hit, 'a slow network must not lose a good swing');
});

test('one swing per pitch; wrong player and junk are ignored', () => {
  const g = createBaseball({ mode: 'derby', players: seated(2), random: rng(4) });
  until(g, (x) => x.phase === 'pitch' && x.clock >= x.pitch.at - 0.3);
  g.input('p1', { t: 'bat', power: 0.8, lift: 0 }, 0); assert.equal(g.swing, null);
  g.input('p0', { t: 'bat', power: NaN, lift: 'x' }, NaN); assert.ok(g.swing);
  const s = g.swing; g.input('p0', { t: 'bat', power: 1, lift: 0 }, 0); assert.equal(g.swing, s);
  until(g, (x) => x.phase === 'ready');
});

test('a human pitcher picks the pitch and the place', () => {
  const g = createBaseball({ mode: 'game', players: seated(2), random: rng(2) });
  until(g, (x) => x.phase === 'ready');
  const id = g.pitcher.id;
  g.input(id, { t: 'button', id: 'slow' }); g.input(id, { t: 'button', id: 'right' }); g.input(id, { t: 'button', id: 'right' });
  g.input(id, { t: 'throw', power: 0.75, spin: 0 }, 0);
  assert.equal(g.phase, 'windup'); assert.equal(g.pitch.type, 'slow');
  assert.ok(g.pitch.x > 0.32, 'two steps right is off the plate');
  assert.ok(PITCHES.slow.time > PITCHES.fast.time);
});

test('frames are small plain data and never NaN', () => {
  const r = rng(3), g = createBaseball({ mode: 'game', players: seated(3), random: r }), h = human(r);
  for (let i = 0; i < 6000 && g.phase !== 'over'; i++) {
    h(g); g.update(DT);
    const f = g.frame(), j = JSON.stringify(f);
    assert.deepEqual(JSON.parse(j), f); assert.ok(j.length < 1800, `${j.length}`);
  }
});
