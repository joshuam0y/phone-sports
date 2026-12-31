import test from 'node:test';
import assert from 'node:assert/strict';
import { createDonkey, pickAnimals, ANIMALS, ROUNDS, TIMES, pointsFor, wordFor } from '../js/sports/donkey-core.js';
import { createOutdoors, FISH, PREY, RIBBON, TIME, preyAt } from '../js/sports/outdoors-core.js';

const people = (n) => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'P' + i, color: '#ff0000' }));
function seeded(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; }; }
const run = (g, seconds, each = () => {}) => { for (let t = 0; t < seconds && g.phase !== 'over'; t += 1 / 30) { each(g); g.update(1 / 30); } };
const until = (g, ok, limit = 60) => { for (let t = 0; t < limit && !ok(g); t += 1 / 30) g.update(1 / 30); assert.ok(ok(g), 'never got there'); };

// ---------- Pin the Tail ----------
test('pin the tail: points fall off with distance, and the words match', () => {
  assert.equal(pointsFor(0), 100);
  assert.equal(pointsFor(0.9), 0);
  assert.equal(pointsFor(2), 0);
  let last = 101;
  for (let d = 0; d <= 1; d += 0.05) { const p = pointsFor(d); assert.ok(p <= last, `points went up at ${d}`); last = p; }
  assert.ok(pointsFor(0.2) > 50, 'a pin near the tail still scores well');
  assert.equal(wordFor(0.02), 'Bullseye!');
  assert.equal(wordFor(0.8), 'Way off');
});

test('pin the tail: look, spin, blindfold, lights on, three rounds, then results', () => {
  const g = createDonkey({ players: people(2), random: seeded(3) });
  const seen = [];
  for (let i = 0; i < 20000 && g.phase !== 'over'; i++) {
    const key = `${g.phase}${g.round}`;
    if (seen.at(-1) !== key) seen.push(key);
    if (g.phase === 'blind') for (const p of g.players) { const [x, y] = ANIMALS[g.round - 1].spot; g.input(p.id, { t: 'aim', on: true, x, y }); }
    g.update(1 / 30);
  }
  assert.deepEqual(seen, ['intro1', 'look1', 'spin1', 'blind1', 'reveal1', 'look2', 'spin2', 'blind2', 'reveal2', 'look3', 'spin3', 'blind3', 'reveal3']);
  assert.equal(g.round, ROUNDS);
  const r = g.result();
  assert.equal(r.title, 'It’s a tie!');
  for (const row of r.rows) assert.equal(row.text, '300 points');
});

test('pin the tail: the pin is where the phone points, with the lights on and off, and a closer pin scores more', () => {
  const g = createDonkey({ players: people(2), random: seeded(5) });
  g.input('p0', { t: 'aim', on: true, x: 0.9, y: 0.9 });
  assert.deepEqual(g.frame().pins[0], [0.9, 0.9, 0], 'it moves over the animal already, so you see what your hand does');
  g.input('p0', { t: 'hunt', x: 0.9, y: 0.9 });
  assert.equal(g.players[0].stuck, false, 'a tap before the lights go out does nothing');
  until(g, (q) => q.phase === 'blind'); run(g, 0.7);
  const [sx, sy] = ANIMALS[0].spot;
  g.input('p0', { t: 'hunt', x: sx, y: sy });
  g.input('p1', { t: 'hunt', x: sx + 0.4, y: sy });
  const [a, b] = g.players;
  assert.ok(a.stuck && b.stuck && g.phase === 'reveal', 'everybody tapped: lights on');
  assert.equal(a.roundPts, 100);
  assert.ok(b.roundPts < a.roundPts && b.roundPts > 0);
  g.input('p0', { t: 'aim', on: true, x: 1, y: 1 }); // already stuck: ignored
  assert.equal(a.x, sx);
});

test('pin the tail: only a tap pins it; holding still or searching never does', () => {
  const g = createDonkey({ players: people(1), random: seeded(9) });
  until(g, (q) => q.phase === 'blind');
  g.input('p0', { t: 'hunt', x: 0.1, y: 0 });
  assert.equal(g.players[0].stuck, false, 'a tap in the very first moment was meant for something else');
  for (let i = 0; i < 6; i++) { g.input('p0', { t: 'aim', on: true, x: i / 10, y: 0 }); run(g, 1); }
  assert.equal(g.phase, 'blind');
  assert.equal(g.players[0].stuck, false);
  g.input('p0', { t: 'hunt', x: 0.2, y: 0 });
  assert.equal(g.players[0].stuck, true);
});

test('pin the tail: time runs out, and a phone that left does not hold up the others', () => {
  const g = createDonkey({ players: people(2), random: seeded(2) });
  g.setConnected('p1', false);
  until(g, (q) => q.phase === 'blind');
  run(g, TIMES.blind + 0.5);
  assert.notEqual(g.phase, 'blind');
  assert.ok(g.players.every((p) => p.stuck));
  run(g, 200);
  assert.equal(g.phase, 'over');
  assert.equal(g.result().rows.length, 2);
});

// ---------- Fishing ----------
const fisher = (mode = 'fish', n = 1, seed = 4) => {
  const g = createOutdoors({ mode, players: people(n), random: seeded(seed) });
  until(g, (q) => q.phase === 'play');
  return g;
};
const cast = (g, id = 'p0') => { g.input(id, { t: 'cast', power: 0.7 }); until(g, () => g.players.find((p) => p.id === id).fs === 'wait' || g.players.find((p) => p.id === id).fs === 'nibble'); };

test('fishing: cast, wait for the bite, pull up, reel it in, and the weight counts', () => {
  const g = fisher();
  const p = g.players[0];
  assert.equal(p.fs, 'cast');
  cast(g);
  until(g, () => p.fs === 'bite');
  g.input('p0', { t: 'jerk', power: 0.8 });
  assert.equal(p.fs, 'reel');
  for (let i = 0; i < 3000 && p.fs === 'reel'; i++) { g.input('p0', { t: 'reel', v: p.tension > 0.7 ? 0 : 0.9 }); g.update(1 / 30); }
  assert.equal(p.fs, 'show');
  assert.equal(p.caught, 1);
  assert.ok(p.kg > 0 && FISH.some((f) => f[0] !== 'Old boot') );
  until(g, () => p.fs === 'cast');
  until(g, (q) => q.phase === 'over', TIME.fish + 10);
  const r = g.result();
  assert.equal(r.rows.length, 1);
  assert.match(r.rows[0].text, /lb, 1 caught/);
});

test('fishing: pulling up before the bite loses the fish, and a missed bite swims away', () => {
  const g = fisher();
  const p = g.players[0];
  cast(g);
  g.input('p0', { t: 'jerk', power: 0.8 });
  assert.equal(p.fs, 'cast');
  assert.equal(p.caught, 0);
  cast(g);
  until(g, () => p.fs === 'bite');
  until(g, () => p.fs !== 'bite');
  assert.equal(p.fs, 'cast');
  assert.equal(p.caught, 0);
});

test('fishing: reeling without stopping breaks the line, never reeling lets it swim off', () => {
  for (const [v, word, seed] of [[1, /Snap/, 5], [0, /swam off/, 4]]) {
    const g = fisher('fish', 1, seed);
    const p = g.players[0];
    cast(g);
    until(g, () => p.fs === 'bite');
    g.input('p0', { t: 'jerk', power: 0.8 });
    for (let i = 0; i < 3000 && p.fs === 'reel'; i++) { if (v) g.input('p0', { t: 'reel', v }); g.update(1 / 30); }
    assert.equal(p.fs, 'cast');
    assert.match(p.said, word);
    assert.equal(p.caught, 0);
  }
});

test('fishing: the one with the most weight wins', () => {
  const g = fisher('fish', 2, 11);
  const [a, b] = g.players;
  run(g, TIME.fish + 5, () => {
    if (a.fs === 'cast') g.input('p0', { t: 'cast', power: 0.9 });
    if (a.fs === 'bite') g.input('p0', { t: 'jerk', power: 0.8 });
    if (a.fs === 'reel') g.input('p0', { t: 'reel', v: a.tension > 0.7 ? 0 : 0.8 });
  });
  assert.equal(g.phase, 'over');
  assert.ok(a.kg > 0);
  assert.equal(b.kg, 0);
  const r = g.result();
  assert.equal(r.title, 'P0 wins!');
  assert.equal(r.rows[0].name, 'P0');
});

// ---------- Hunting ----------
const hunter = (n = 1, seed = 6, mode = 'hunt') => {
  const g = createOutdoors({ mode, players: people(n), random: seeded(seed) });
  until(g, (q) => q.phase === 'play' && (mode !== 'both' || q.part() === 'hunt'));
  until(g, (q) => q.prey.some((a) => !a[8]));
  return g;
};
// On the field, not just coming in from the edge (shots only reach -1..1).
let clockNow = 0;
const inside = (a) => !a[8] && Math.abs(preyAt(a, clockNow)[0]) < 0.85;
const shootAt = (g, a, id = 'p0') => { const [x, y] = preyAt(a, g.clock); g.input(id, { t: 'aim', on: true, x, y }); g.input(id, { t: 'hunt', x, y }); };

test('hunting: hitting an animal scores its points, a ribbon friend costs points, a miss scores nothing', () => {
  const g = hunter(1, 6);
  const p = g.players[0];
  clockNow = g.clock;
  until(g, (q) => { clockNow = q.clock; return q.prey.some(inside); });
  const good = g.prey.find(inside);
  shootAt(g, good);
  assert.equal(p.huntPts, PREY[good[1]].points);
  assert.equal(p.hits, 1);
  run(g, 0.4);
  g.input('p0', { t: 'hunt', x: 0, y: 0.99 });
  assert.equal(p.huntPts, PREY[good[1]].points);
  until(g, (q) => { clockNow = q.clock; return q.prey.some((a) => inside(a) && a[2]); }, 60);
  run(g, 0.4);
  const friend = g.prey.find((a) => inside(a) && a[2]);
  shootAt(g, friend);
  assert.equal(p.huntPts, PREY[good[1]].points + RIBBON);
  assert.equal(p.oops, 1);
  assert.ok(RIBBON < 0);
});

test('hunting: shots too close together count once, and fishing messages do nothing while hunting', () => {
  const g = hunter(1, 8);
  const p = g.players[0];
  g.input('p0', { t: 'cast', power: 1 });
  assert.equal(p.fs, 'cast');
  const before = p.shots;
  g.input('p0', { t: 'hunt', x: 0, y: 0 });
  g.input('p0', { t: 'hunt', x: 0, y: 0 });
  assert.equal(p.shots, before + 1);
});

test('hunting: animals keep moving across the field, and the game ends on time with results', () => {
  const g = hunter(2, 12);
  const a = g.prey.find((q) => !q[8]);
  const x1 = preyAt(a, g.clock)[0], x2 = preyAt(a, g.clock + 0.5)[0];
  assert.notEqual(x1, x2);
  until(g, (q) => q.phase === 'over', TIME.hunt + 10);
  const r = g.result();
  assert.equal(r.rows.length, 2);
  assert.match(r.rows[0].text, /points/);
});

test('both: fishing first, then hunting, and the scores add up', () => {
  const g = createOutdoors({ mode: 'both', players: people(1), random: seeded(21) });
  until(g, (q) => q.phase === 'play');
  assert.equal(g.part(), 'fish');
  const p = g.players[0];
  until(g, (q) => q.part() === 'hunt', 70);
  assert.ok(g.clock - g.start >= 59);
  clockNow = g.clock;
  until(g, (q) => { clockNow = q.clock; return q.prey.some(inside); });
  const good = g.prey.find(inside);
  shootAt(g, good);
  assert.ok(p.huntPts > 0);
  until(g, (q) => q.phase === 'over', TIME.both);
  assert.match(g.result().rows[0].text, /lb \+ \d+ points/);
});

test('pin the tail: the picture slides in the dark, so the same hand misses and the moved spot is a bullseye', () => {
  for (let kind = 0; kind < ANIMALS.length; kind++) for (let seed = 1; seed < 9; seed++) {
    const g = createDonkey({ players: people(2), random: seeded(seed), animals: [kind], slide: true }), [sx, sy] = ANIMALS[kind].spot;
    until(g, (q) => q.phase === 'look'); assert.deepEqual(g.frame().shift, [0, 0], 'it stands still while you look');
    until(g, (q) => q.phase === 'blind'); run(g, 0.7);
    const [dx, dy] = g.frame().shift; assert.ok(Math.abs(dx) >= 0.19 && Math.abs(sx + dx) < 0.85 && Math.abs(sy + dy) < 0.85, 'always in reach');
    g.input('p0', { t: 'hunt', x: sx + dx, y: sy + dy }); g.input('p1', { t: 'hunt', x: sx, y: sy });
    assert.equal(g.players[0].roundPts, 100); assert.ok(g.players[1].roundPts < 85, `holding still is not enough: ${g.players[1].roundPts}`);
    assert.deepEqual(g.frame().order, [1, 0], 'the best one is shown last');
    assert.ok(Math.abs(g.frame().stuck[0][2] - sx) < 0.01, 'the tail is kept where it is on the picture');
  }
});

test('pin the tail: three different animals, tails on both sides, and one quick peek in the dark', () => {
  for (let seed = 1; seed < 60; seed++) { const three = pickAnimals(seeded(seed)); assert.equal(new Set(three).size, 3); assert.ok(three.every((i) => ANIMALS[i])); assert.ok(three.some((i) => ANIMALS[i].spot[0] < 0) && three.some((i) => ANIMALS[i].spot[0] > 0)); }
  const g = createDonkey({ players: people(1), random: seeded(2), slide: true }); let on = 0, news = 0;
  until(g, (q) => q.phase === 'blind'); const before = g.eventId;
  while (g.phase === 'blind') { on += g.frame().peek; g.update(1 / 30); } news = g.frame().ev.filter((e) => e[0] > before && e[1] === 'peek').length;
  assert.ok(on >= 13 && on <= 17, `about half a second: ${on}`); assert.equal(news, 1);
});
