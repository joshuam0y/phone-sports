import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createBaseball, applyCall, advanceRunners, flight, fenceAt, contact, humanSwing, gauss, rng, WINDOW, inZone, PITCHES, planPlay, BASES, INNINGS, pitchAt,
} from '../js/sports/baseball-core.js';
import { tidy } from '../js/sports/shell.js';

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

// ---- running and fielding --------------------------------------------------
const randomPlays = function* (n, seed = 3) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const hit = contact({ err: 0.07 * gauss(r), ...humanSwing(r), pitch: { x: 0, y: 0.85 }, random: r, window: 0.15 }); if (!hit) continue;
    const bases = [r() < 0.4 ? 1 : null, r() < 0.4 ? 2 : null, r() < 0.4 ? 3 : null], outs = Math.floor(r() * 3);
    yield { bases, outs, play: planPlay(flight(hit), bases, outs, r) };
  }
};
test('every play: nobody gets lost, nobody shares a base, and the text fits what happened', () => {
  const seen = new Set();
  for (const { bases, outs, play } of randomPlays(4000)) {
    const before = bases.filter((b) => b !== null).length + 1, on = play.bases.filter((b) => b !== null);
    assert.equal(new Set(on).size, on.length); assert.ok(outs + play.out.length <= 3, play.text);
    if (play.kind === 'foul') { assert.deepEqual(play.bases, bases); continue; }
    if (outs + play.out.length < 3) assert.equal(on.length + play.runs + play.out.length, before, `${play.text} ${bases}`);
    assert.ok(play.end > 0 && play.end < 13); seen.add(play.text.replace(/^(Off|To|Into).*! /, ''));
  }
  for (const t of ['Single!', 'Double!', 'Caught!', 'DIVING CATCH!', 'Out at first', 'Out by a step!', 'Safe by a step!', 'DOUBLE PLAY!', 'Caught, but the runner scores']) assert.ok(seen.has(t), `never: ${t}`);
});
test('runners decide well: never out by choice, and they go when they beat the throw', () => {
  let tagged = 0, held = 0, extra = 0;
  for (const { bases, outs, play } of randomPlays(6000, 9)) {
    if (play.kind === 'hit') { assert.equal(play.out.length, 0, play.text); if (play.runners.some((r) => r.id === 2 && r.to === 4) && play.text.includes('Single')) extra++; }
    if (play.air && bases[2] !== null && outs < 2) { if (play.runs) tagged++; else held++; assert.equal(play.out.length, 1); }
    if (play.close?.safe && play.throws.length) { const h = play.throws.find((t) => t.base === play.close.base); if (h) assert.ok(h.t1 >= play.close.t, 'the ball comes after the runner'); }
  }
  assert.ok(tagged > 20 && held > 20 && extra > 20, `${tagged} ${held} ${extra}`);
});
test('no steals: between pitches runners stay near their base', () => {
  const r = rng(6), g = createBaseball({ mode: 'game', players: seated(1), random: r }), h = human(r); let looked = 0;
  for (let i = 0; i < 40000 && g.phase !== 'over'; i++) {
    h(g); g.update(DT); if (!['ready', 'windup', 'pitch'].includes(g.phase)) continue;
    const f = g.frame(), on = f.bases.map((b, k) => (b ? k + 1 : 0)).filter(Boolean); assert.equal(f.run.length, on.length);
    f.run.forEach(([, x, z, , what], k) => { looked++; assert.equal(what, 0); assert.ok(Math.hypot(x - BASES[on[k]][0], z - BASES[on[k]][1]) < 4.2); });
  }
  assert.ok(looked > 1000);
});
test('a frame says who is on base: a person by seat, the computer by 1', () => {
  const r = rng(2), g = createBaseball({ mode: 'game', players: seated(3), random: r }), h = human(r), seen = new Set();
  until(g, (x) => { const f = x.frame(); f.bases.forEach((b) => { if (b) { seen.add(b); if (b > 1) assert.ok(g.teams[f.half].members.includes(b - 2), 'somebody of the team that bats'); } }); return x.phase === 'over'; }, h);
  assert.deepEqual([...seen].sort(), [2, 3, 4]);
  const c = createBaseball({ mode: 'game', players: seated(1), random: rng(5) }); let cpu = false;
  until(c, (x) => { const f = x.frame(); if (f.half) f.bases.forEach((b) => { assert.ok(b < 2); cpu ||= b === 1; }); return x.phase === 'over'; }, human(rng(5)));
  assert.ok(cpu);
});

// ---- lengths, pitching, batters ---------------------------------------------
test('one, three or five innings, two more at most', () => {
  for (const [mode, n] of Object.entries(INNINGS)) for (let i = 0; i < 25; i++) {
    const g = createBaseball({ mode, players: seated(1, false), random: rng(i) }); until(g, (x) => x.phase === 'over');
    assert.ok(g.inning >= n && g.inning <= n + 2, `${mode}: ${g.inning}`); assert.equal(g.mode, mode);
    assert.equal(g.line[0].reduce((a, b) => a + b, 0), g.teams[0].runs);
  }
});
test('a pitch goes where the phone pointed; harder is quicker and wilder', () => {
  const pitch = (power, x, y, seed) => { const g = createBaseball({ mode: 'game', players: seated(2), random: rng(seed) }); until(g, (q) => q.phase === 'ready'); g.input(g.pitcher.id, { t: 'aim', x: -1, y: -1 }); g.input(g.pitcher.id, { t: 'throw', power, spin: 0, x, y }); return g.pitch; };
  const spread = (power) => { let sum = 0; for (let i = 0; i < 300; i++) sum += Math.abs(pitch(power, 0.3, 0.2, i).x - 0.186); return sum / 300; };
  const left = pitch(0.7, -0.4, 0, 1), right = pitch(0.7, 0.4, 0, 1); assert.ok(left.x < -0.1 && right.x > 0.1);
  assert.ok(pitch(1.05, 0, 0, 1).time < pitch(0.5, 0, 0, 1).time - 0.1); assert.ok(pitch(1.05, 0, 0, 1).mph > pitch(0.5, 0, 0, 1).mph + 5);
  assert.ok(spread(1.1) > spread(0.7) * 2 && spread(0.7) < 0.06);
});
test('computer batters swing at strikes, let balls go, and chase more with two strikes', () => {
  const rate = (x, strikes, balls = 0, type = 'fast') => { let n = 0; for (let i = 0; i < 300; i++) {
    const g = createBaseball({ mode: 'game', players: seated(1), random: rng(i) }); g.half = 1; g.seat = { bat: -1, pitch: 0 }; g.phase = 'pitch'; g.clock = 0; g.strikes = strikes; g.balls = balls;
    g.pitch = { type, x, y: 0.85, dx: PITCHES[type].dx, time: 1, at: 1, mph: 90, from: [0, 1.8, -16] }; g.update(DT); if (g.bot.at < 90) n++; } return n / 300; };
  assert.ok(rate(0, 0) > 0.55 && rate(0, 2) > 0.85); assert.ok(rate(0.55, 0) < 0.35); assert.ok(rate(0.55, 2) > rate(0.55, 0) + 0.05); assert.ok(rate(0, 0, 3) < 0.4);
  assert.ok(rate(0.55, 0, 0, 'slider') > rate(0.55, 0) + 0.04, 'a slider that starts as a strike is chased');
});
test('the winning run in the last inning ends it, and the frame says so', () => {
  let n = 0;
  for (let i = 0; i < 60; i++) { const r = rng(i), g = createBaseball({ mode: 'inning', players: seated(2), random: r }); until(g, (x) => x.phase === 'over', human(r)); if (g.walkOff) { n++; assert.ok(g.teams[1].runs > g.teams[0].runs); assert.match(g.note.text, /WALK-OFF/); assert.equal(g.frame().off, 1); } }
  assert.ok(n > 5, `${n}`);
});
test('a friend\'s screen gets the same kinds of values in every frame of every mode', () => {
  for (const mode of ['derby', ...Object.keys(INNINGS)]) for (const n of [1, 2, 8]) {
    const r = rng(n), players = Array.from({ length: n }, (_, i) => ({ ...player(i % 4), id: 'p' + i, name: 'P' + i })), g = createBaseball({ mode, players, random: r }), h = human(r);
    for (let i = 0; i < 20000 && g.phase !== 'over'; i++) {
      h(g); if (g.pitcher && i % 20 === 0) g.input(g.pitcher.id, { t: 'aim', x: r() - 0.5, y: r() - 0.5 }); g.update(DT); if (i % 3) continue;
      const raw = g.frame(), s = tidy(JSON.parse(JSON.stringify(raw))); assert.deepEqual(s, raw);
      assert.ok(s.run.length <= 4 && s.run.every((q) => q.length === 6 && q.every(Number.isFinite))); assert.equal(s.bases.length, 3);
      if (s.field) assert.ok(s.field.length === 9 && s.field.every((q) => q.length === 3 && [0, 1, 2, 3, 4, 5].includes(q[2])));
      if (s.ball) assert.ok(s.ball.length === 3 && s.ball.every(Number.isFinite)); if (s.aim) assert.ok(s.aim.length === 2 && s.aim.every(Number.isFinite));
    }
  }
});

// ---- the arm makes the pitch ---------------------------------------------------
test('how the arm threw is the pitch: seven of them, and a tapped square is the spot', () => {
  const throwIt = (style, power, n) => { const g = createBaseball({ mode: 'game', players: seated(2), random: rng(5) }); until(g, (q) => q.phase === 'ready'); const id = g.pitcher.id; if (n !== undefined) assert.equal(g.input(id, { t: 'button', id: `z${n}` }), true); g.input(id, { t: 'throw', power, spin: 0, style }); return g.pitch; };
  const got = [['over', 0.9], ['over', 0.45], ['side', 0.7], ['under', 0.8], ['under', 0.4], ['out', 0.8], ['in', 0.8]].map((a) => throwIt(...a).type);
  assert.deepEqual(got, ['fast', 'slow', 'slider', 'rise', 'knuckle', 'curve', 'screw']);
  assert.equal(throwIt('constructor', 0.8).type, 'fast');
  for (let n = 0; n < 9; n++) { const p = throwIt('over', 0.7, n), x = (n % 3 - 1) * 0.23, y = 0.85 + (1 - Math.floor(n / 3)) * 0.24; assert.ok(Math.hypot(p.x - x, p.y - y) < 0.25, `square ${n}`); }
  assert.equal(createBaseball({ mode: 'game', players: seated(2), random: rng(5) }).input('nobody', { t: 'button', id: 'z4' }), false);
});
test('every pitch leaves the hand and arrives where it should, wobble or not', () => {
  for (const [type, f] of Object.entries(PITCHES)) {
    const p = { type, x: 0.2, y: 0.9, dx: f.dx, time: f.time, from: [-0.45, 1.85, -16.4] }, a = pitchAt(p, 0), b = pitchAt(p, f.time);
    assert.ok(Math.hypot(a[0] - p.from[0], a[1] - p.from[1]) < 1e-9 && Math.hypot(b[0] - 0.2, b[1] - 0.9, b[2]) < 1e-9, type);
    for (let i = 1; i < 40; i++) assert.ok(pitchAt(p, f.time * i / 40)[1] > 0.1, `${type} stays off the ground`);
  }
});
test('the batter never sees the spot on the big screen; a computer that bats does not mind', () => {
  const g = createBaseball({ mode: 'game', players: seated(2), random: rng(5) }); until(g, (q) => q.phase === 'ready'); assert.ok(g.pitcher && g.batter); assert.equal(g.frame().aim, null);
  const h = createBaseball({ mode: 'game', players: seated(1), random: rng(5) }); until(h, (q) => q.phase === 'ready' && q.pitcher && !q.batter); assert.equal(h.frame().aim.length, 2);
});
