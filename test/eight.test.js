// Five to eight people: every turn sport ends, everybody gets the same number of turns, and nobody waits for ages.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/rules.js';
import { createPlaza, cleanPeople, liftTags } from '../js/plaza.js';
import { createCrowd } from '../js/crowd.js';
import { CATALOG, usualMode } from '../js/catalog.js';
import { upNext } from '../js/arcade.js';
import { createTour, joinTour, nextSport, prizesFor, scoreTour, tourMode, tourView, cleanView } from '../js/tournament.js';
import { createBowling, humanShot, shortCard } from '../js/sports/bowling-core.js';
import { rng } from '../js/sports/bowling-physics.js';
import { createDarts } from '../js/sports/darts-core.js';
import { createArchery } from '../js/sports/archery-core.js';
import { STOPS, TOTAL, createBasketball } from '../js/sports/basketball-core.js';
import { createBaseball, humanSwing } from '../js/sports/baseball-core.js';

const people = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Player ${i + 1}`, color: R.COLORS[i], avatar: null, connected: true, handed: 'right' }));
const AIM = 5; // seconds somebody takes before a throw
const LIMIT = 6 * 60, WAIT = 90;

/** Plays to the end like people do; returns {seconds, longest wait for a turn, turns of everybody}. */
function play(g, act, turnOf = () => g.turn) {
  const dt = 1 / 20, last = g.players.map(() => 0);
  let t = 0, wait = 0, before = null;
  for (; g.phase !== 'over' && t < 1800; t += dt) {
    act(g, t);
    g.update(dt);
    const now = turnOf(g);
    if (now !== before) { if (now >= 0) wait = Math.max(wait, t - last[now]); if (before >= 0 && before !== null) last[before] = t; before = now; }
  }
  assert.equal(g.phase, 'over');
  assert.equal(g.result().rows.length, g.teams?.length || g.players.length);
  return { t, wait };
}
const readied = (g) => g.phase === 'ready' && g.time >= AIM;
const report = [];
const tell = (name, n, r) => report.push(`${name} with ${n}: ${(r.t / 60).toFixed(1)} min, longest wait ${Math.round(r.wait)} s`);

const SPORTS = {
  bowling(n, r) { // pin counts of a fair beginner instead of the physics
    const g = createBowling({ mode: usualMode('bowling', n), players: people(n), random: r, pinfall: (up) => (r() < 0.3 ? up : Math.floor(r() * (up + 1))) });
    const out = play(g, () => { if (g.phase === 'ready' && g.time >= AIM + 2.6) g.input(g.current.id, { t: 'bowl', ...humanShot(r) }); }); // 2.6: the ball needs time to get there
    assert.ok(g.players.every((p) => g.card(p).done));
    return out;
  },
  darts(n, r) {
    const g = createDarts({ mode: usualMode('darts', n), players: people(n), random: r });
    const out = play(g, () => { if (g.phase === 'ready' && g.time >= 3.5) g.input(g.current.id, { t: 'dart', power: 0.6, x: 0.3 * r(), y: 0.3 * r() }); });
    assert.equal(new Set(g.players.map((p) => p.thrown)).size, 1);
    return out;
  },
  archery(n, r) {
    const g = createArchery({ mode: usualMode('archery', n), players: people(n), random: r });
    const out = play(g, () => { if (readied(g)) g.input(g.current.id, { t: 'bow', x: 0.2 * r(), y: 0.2 * r(), draw: 1, steady: 0.8 }); });
    assert.ok(g.players.every((p) => p.shot === g.total));
    return out;
  },
  basketball(n, r) {
    const g = createBasketball({ mode: 'racks', players: people(n), random: r });
    let close = 9;
    const out = play(g, () => {
      if (g.phase === 'play' && g.time > 3) g.players.forEach((p, i) => g.players.slice(i + 1).forEach((q) => { if (p.state === 'ready' && q.state === 'ready') close = Math.min(close, Math.hypot(p.x - q.x, p.z - q.z)); }));
      for (const p of g.players) if (p.state === 'ready' && g.clock - p.since > g.first()) g.input(p.id, { t: 'shoot', power: 0.55 });
    }, () => (g.phase === 'play' ? g.players.findIndex((p) => p.heat === g.heat) : -1)); // one of each group stands for all of it
    assert.ok(close > 1.1, `shooters stand apart: ${close}`);
    assert.ok(g.players.every((p) => p.shots > 15), String(g.players.map((p) => p.shots)));
    return out;
  },
  baseball(n, r) {
    const g = createBaseball({ mode: 'derby', players: people(n), random: r });
    const out = play(g, () => { if (g.phase === 'pitch' && !g.swing && g.clock >= g.pitch.at - 0.02) g.input(g.players[g.seat.bat].id, { t: 'bat', ...humanSwing(r) }); });
    assert.ok(g.players.every((p) => p.pitches === g.each));
    return out;
  },
};
for (const [name, run] of Object.entries(SPORTS)) test(`${name}: 5 to 8 people get equal turns in 6 minutes, and wait 90 s at most`, () => {
  for (const n of [3, 4, 5, 6, 7, 8]) { const r = run(n, rng(n)); tell(name, n, r); if (n > 4) assert.ok(r.t < LIMIT && r.wait < WAIT, `${n} people: ${r.t} s, wait ${r.wait} s`); }
});

test('the longer modes also work with eight', () => {
  const r = rng(5);
  play(createDarts({ mode: '301', players: people(8), random: r }), (g) => { if (g.phase === 'ready' && g.time > 1) g.input(g.current.id, { t: 'dart', power: 0.6, x: 0, y: 0.45 }); });
  play(createArchery({ mode: 'three', players: people(8), random: r }), (g) => { if (g.phase === 'ready' && g.time > 1) g.input(g.current.id, { t: 'bow', x: 0, y: 0, draw: 1, steady: 1 }); });
  const racks = createBasketball({ mode: 'racks', players: people(8), random: r });
  tell('basketball racks', 8, play(racks, (g) => { for (const p of g.players) if (p.state === 'ready' && g.clock - p.since > g.first()) g.input(p.id, { t: 'shoot', power: 0.55 }); }));
  assert.ok(racks.players.every((p) => p.at === STOPS.length && p.shots === TOTAL), 'everybody gets round all five racks');
  const game = createBaseball({ mode: 'game', players: people(8), random: r });
  assert.deepEqual(game.teams.map((t) => t.members.length), [4, 4]);
  assert.equal(game.teams[1].short, 'Player 5’s team');
  play(game, () => {}, () => -1);
});

test('bowling for a crowd: one ball a turn, every pin counts, a strike gives five more', () => {
  assert.equal(shortCard([10, 3, 0], 3).total, 18);
  assert.equal(shortCard([10], 3).done, false);
  const g = createBowling({ mode: 'short', players: people(8), random: rng(1), pinfall: (up) => up }), turns = [];
  play(g, () => { if (g.phase === 'ready') { turns.push(g.turn); assert.equal(g.pins.length, 10); g.input(g.current.id, { t: 'bowl', power: 0.7, spin: 0, angle: 0 }); } });
  assert.deepEqual(turns, [0, 1, 2, 3, 4, 5, 6, 7, 0, 1, 2, 3, 4, 5, 6, 7, 0, 1, 2, 3, 4, 5, 6, 7]);
  assert.equal(g.result().rows[0].text, '45 points');
});

test('a crowd counts down from 101, and somebody can get there', () => {
  const g = createDarts({ mode: '301', players: people(8), random: rng(3) });
  assert.deepEqual([g.current.score, g.each], [101, 2]);
  play(g, () => { if (g.phase === 'ready' && g.time > 1) g.input(g.current.id, { t: 'dart', power: 0.6, x: 0, y: g.current.score >= 50 ? 0 : 2 }); });
});

test('people who leave a full game are passed over', () => {
  const r = rng(8), g = createDarts({ mode: 'high', players: people(8), random: r });
  for (const i of [1, 2, 5]) g.setConnected(`p${i}`, false);
  const seen = new Set();
  play(g, () => { if (g.phase === 'ready' && g.time > 1) { seen.add(g.turn); g.input(g.current.id, { t: 'dart', power: 0.6, x: 0, y: 0 }); } });
  assert.deepEqual([...seen].sort(), [0, 3, 4, 6, 7]);
});

// ---------- golf ----------
const golfers = (n, course) => { const r = rng(n), g = R.createGame(people(n), { random: r }); R.startGame(g, course); return g; };
test('golf: one hole for a crowd, everybody holes out, another hole next time', () => {
  for (const n of [5, 6, 7, 8]) {
    const g = golfers(n, usualMode('golf', n)), hole = R.holeOf(g);
    assert.equal(R.courseOf(g).length, 1);
    assert.equal(hole.par, 3);
    const order = [];
    let shots = 0;
    while (g.phase === 'ready' && shots < 100) {
      const p = R.currentPlayer(g), near = p.strokes >= 2;
      if (!p.strokes) order.push(p.id);
      assert.ok(R.applySwing(g, p.id, { power: 0.7, faceDeg: 0 }));
      shots++;
      R.finishShot(g, near ? { mode: 'holed' } : { mode: 'rest', x: hole.cup.x, z: hole.cup.z + 20 / (p.strokes + 1) });
      if (g.phase === 'result') R.advance(g);
    }
    assert.equal(g.phase, 'holeOver');
    assert.deepEqual(order, people(n).map((p) => p.id));
    assert.equal(shots, 3 * n);
    R.advance(g);
    assert.equal(g.phase, 'gameOver');
    assert.match(g.message, /tie on 3/);
    report.push(`golf one hole with ${n}: about ${(shots * 1.15 * 13 / 60).toFixed(1)} min`);
    const before = g.short;
    R.advance(g);
    assert.notEqual(g.short.course, before.course);
    assert.deepEqual(R.holeOf(JSON.parse(JSON.stringify(g))), R.holeOf(g), 'survives a refresh');
  }
});

test('a full room gives the seat of somebody who left to a new friend', () => {
  const g = golfers(8, 'lake'), extra = { id: 'new', name: 'New', color: '#000000' };
  assert.equal(R.addPlayer(g, extra), null);
  R.applySwing(g, 'p0', { power: 0.5, faceDeg: 0 }); R.finishShot(g, { mode: 'rest', x: 0, z: -40 }); R.advance(g);
  assert.equal(R.currentPlayer(g).id, 'p1');
  R.setConnected(g, 'p0', false);
  assert.ok(R.addPlayer(g, extra));
  assert.equal(g.players.length, 8);
  assert.equal(R.currentPlayer(g).id, 'p1', 'the turn stays where it was');
  assert.equal(R.teesNext(g).id, 'p2');
});

// ---------- the room ----------
test('eight people in the park start apart from each other and from the fountain', () => {
  const ids = people(8).map((p) => p.id), plaza = createPlaza(CATALOG.map((s) => s.id));
  plaza.setMembers(ids);
  const spots = ids.map((id) => plaza.person(id));
  spots.forEach((a, i) => spots.slice(i + 1).forEach((b) => assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 1)));
  for (let t = 0; t < 2; t += 0.05) plaza.update(0.05, t * 1000);
  assert.ok(ids.every((id) => plaza.person(id).h === 0));
  assert.equal(Object.keys(cleanPeople(plaza.snapshot((id) => id))).length, 8);
});

test('names over heads do not cover each other', () => {
  const tag = (x, y, up = 0) => ({ x, y, w: 120, h: 24, up }), row = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => tag(100 + i * 60, 300 + (i % 2) * 5));
  const up = liftTags(row), at = row.map((t, i) => ({ ...t, y: t.y - up[i] }));
  at.forEach((a, i) => at.slice(i + 1).forEach((b) => assert.ok(Math.abs(a.x - b.x) >= 120 || Math.abs(a.y - b.y) >= 24, JSON.stringify([a, b]))));
  assert.deepEqual(liftTags([tag(0, 100), tag(300, 100)]), [0, 0]);
  assert.deepEqual(liftTags([tag(0, 100), tag(10, 110)]), [15, 0], 'the nearer one stays');
  assert.deepEqual(liftTags([tag(0, 103, 1), tag(10, 100)]), [28, 0], 'and they do not swap for a few pixels');
});

test('seven people wait beside the shot without standing in each other', () => {
  for (const club of ['driver', 'putter']) {
    const c = createCrowd(), ids = people(7).map((p) => p.id);
    c.setShot('x', { x: 0, z: 0 }, 0, club);
    c.setMembers(ids);
    for (let t = 0; t < 1.5; t += 0.05) c.update(0.05, t * 1000);
    const at = ids.map((id) => c.spot(id));
    at.forEach((a, i) => at.slice(i + 1).forEach((b) => assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 0.75)));
  }
});

test('who is next on the scoreboard', () => {
  const rows = people(8).map((p, i) => ({ name: p.name, active: i === 6, off: i === 7 }));
  assert.equal(upNext(rows), 0);
  assert.equal(upNext(rows.map((r) => ({ ...r, active: true }))), -1);
  assert.equal(upNext(rows.slice(5, 7)), -1);
  assert.equal(upNext(rows.map((r, i) => ({ ...r, done: i < 6 }))), -1, 'nobody is next when only the last one still has a turn');
});

test('a tournament with eight uses the short versions and lists everybody', () => {
  const mode = (id, n) => tourMode(CATALOG.find((s) => s.id === id), n);
  assert.deepEqual(['golf', 'bowling', 'darts', 'boxing'].map((id) => mode(id, 8)), ['one', 'short', 'party', 'versus']);
  assert.deepEqual(['golf', 'bowling'].map((id) => mode(id, 4)), ['any', 'quick']);
  assert.deepEqual([1, 2, 3, 4, 5, 8].map((n) => usualMode('bowling', n)), ['full', 'full', 'quick', 'quick', 'short', 'short']);
  const tour = createTour({ sports: ['golf', 'bowling', 'darts'], players: people(8) });
  scoreTour(tour, people(8).map((p) => [p.id]));
  const view = cleanView(tourView(tour, null, (id) => id));
  assert.deepEqual(view.list.map((p) => p.id), people(8).map((p) => p.id));
});

test('tournament points with eight: something for everybody, ties and a late friend', () => {
  const tour = createTour({ sports: ['golf', 'bowling', 'darts'], players: people(8) }), points = () => cleanView(tourView(tour, null, (id) => id)).list.map((p) => [p.id, p.total]);
  scoreTour(tour, [['p0'], ['p1', 'p2'], ['p3'], ['p4'], ['p5'], ['p6'], ['p7']]);
  assert.deepEqual(points(), [['p0', 8], ['p1', 7], ['p2', 7], ['p3', 5], ['p4', 4], ['p5', 3], ['p6', 2], ['p7', 1]]);
  const now = [...people(7), { ...people(1)[0], id: 'p8', name: 'Late' }];
  tour.players = tour.players.filter((p) => p.id !== 'p7'); joinTour(tour, now); nextSport(tour);
  scoreTour(tour, [['p8'], ['p0']]);
  assert.equal(points().find(([id]) => id === 'p8')[1], 8);
  assert.equal(points()[0][1], 15);
  assert.deepEqual(prizesFor(4), [3, 2, 1]);
});

test('eight colours that also stay apart for colour-blind eyes, with readable white text', () => {
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const EYES = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0.1523, 1.0526, -0.2049], [0.1145, 0.7863, 0.0992], [-0.0039, -0.0481, 1.052]], [[0.3673, 0.8606, -0.228], [0.2801, 0.6725, 0.0474], [-0.0118, 0.0429, 0.9689]]];
  const lab = (h, m) => {
    const c = rgb(h), [r, g, b] = m.map((q) => Math.max(0, Math.min(1, q[0] * c[0] + q[1] * c[1] + q[2] * c[2])));
    const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116), x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95), y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  };
  assert.equal(new Set(R.COLORS).size, 8);
  for (const m of EYES) R.COLORS.forEach((a, i) => R.COLORS.slice(i + 1).forEach((b) => { const p = lab(a, m), q = lab(b, m); assert.ok(Math.hypot(...p.map((v, k) => v - q[k])) > 17, `${a} ${b}`); }));
  for (const c of R.COLORS) { const [r, g, b] = rgb(c); assert.ok(1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05) > 2.2, c); }
});
test.after(() => console.log(report.join('\n')));
