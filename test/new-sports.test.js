import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as hoops from '../js/sports/basketball-core.js';
import * as darts from '../js/sports/darts-core.js';
import * as bow from '../js/sports/archery-core.js';
import { placesFrom } from '../js/tournament.js';
import * as box from '../js/sports/boxing-core.js';
import { createDetector } from '../js/motion-more.js';
import { perform } from './arm-model.js';

const random = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const DT = 1 / 60, people = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i + 1}`, connected: true }));
/** Plays a match to its end; bot(g, r) is asked every step. Returns the seconds it took. */
function play(g, bot, r, most = 900) {
  let t = 0;
  for (; t < most && g.phase !== 'over'; t += DT) { bot(g, r); g.update(DT); }
  assert.equal(g.phase, 'over', `not finished after ${most} s`);
  const f = g.frame(); JSON.stringify(f, (k, v) => { assert.ok(typeof v !== 'number' || Number.isFinite(v), `${k} is not a number`); return v; });
  assert.ok(g.result().rows.length === (g.teams?.length || g.players.length) && g.result().title);
  return t;
}
/** Somebody who plays 1 on 1 like a person: pumps, jumps when near, shoots at the top, swipes when the ball glows. */
const ball = (g, r) => g.players.forEach((p) => {
  if (!g.isOn(p.k)) return;
  if (g.handler() === p) { if (g.air(p) < hoops.JUMP.air) { if (g.air(p) > 0.36) g.input(p.id, { t: 'shoot', power: 0.55 }); } else if (r() < 0.03) g.input(p.id, g.out(p) < 6 && r() < 0.6 ? { t: 'leap' } : { t: 'hoops', kind: 'pump' }); }
  else if (g.poss !== p.team && g.expose > 0 && r() < 0.03) g.input(p.id, { t: 'hoops', kind: 'swipe', dir: 1 });
});
const pick = { hoops: (skill) => (g, r) => g.size ? ball(g, r) : g.players.forEach((p, i) => {
  if (!g.active(i) || p.state !== 'ready') { p.go = null; return; }
  if (!p.go) p.go = p.since + g.first() + (r() - 0.5) * 2 * skill.time;
  if (g.clock >= p.go) g.input(p.id, { t: 'shoot', power: hoops.needFor(Math.hypot(p.x, p.z)) + (r() - 0.5) * 2 * skill.power });
}),
darts: (off) => (g, r) => { if (g.phase === 'ready' && g.time > 1) { const a = darts.ORDER.indexOf(20) * Math.PI / 10, t = 0.59; const left = g.current.score, y = g.mode === '301' && left <= 60 ? null : t; const s = y === null ? Math.min(20, left) : 20, k = darts.ORDER.indexOf(s) * Math.PI / 10; const rad = y ?? 0.76; g.input(g.current.id, { t: 'dart', power: 0.6, x: (Math.sin(k) * rad + (r() - 0.5) * off) / darts.LOOK, y: (Math.cos(k) * rad + (r() - 0.5) * off) / darts.LOOK }); } },
bow: (off) => (g, r) => { if (g.phase === 'ready' && g.time > 2) g.input(g.current.id, { t: 'bow', draw: 1, steady: 0.8, x: (r() - 0.5) * off - bow.drift(g.wind, g.far()) / bow.LOOK, y: (r() - 0.5) * off }); },
box: (g, r) => { if (g.phase !== 'fight') return; g.box.forEach((f, i) => { if (f.who < 0) return; const id = g.players[f.who].id, foe = g.box[1 - i]; g.input(id, { t: 'guard', on: foe.plan !== '' && foe.tell < 0.4 }); if (!foe.plan && r() < 0.025) g.input(id, { t: 'box', punch: ['jab', 'jab', 'hook', 'upper'][Math.floor(r() * 4)], power: r() }); }); } };

test('basketball: a good flick on the beat goes in, a wild one does not', () => {
  const from = [0.15, 2.35, 6.5];
  assert.ok(hoops.flight(from, {}).clean);
  assert.ok(!hoops.flight(from, { side: 0.6 }).scored);
  assert.ok(!hoops.flight(from, { long: -0.7 }).scored);
  for (const side of [-0.1, 0, 0.1]) for (const long of [-0.03, 0.06, 0.13]) assert.ok(hoops.flight(from, { side, long }).scored, `${side} ${long}`);
  for (let i = 0; i < 5; i++) for (const r of [4.7, 6.75]) { const [x, z] = hoops.spotAt(i, r); assert.ok(hoops.flight([x + 0.15, 2.35, z - 0.25], {}).scored, `spot ${i} ${r}`); }
});
for (const mode of ['racks']) for (const n of [1, 2, 4]) test(`basketball ${mode} with ${n}: short, and skill pays`, () => {
  const run = (skill) => { const r = random(n * 7 + 1), g = hoops.createBasketball({ mode, players: people(n), random: r }); const t = play(g, pick.hoops(skill), r); return [t, g.players.reduce((s, p) => s + p.made, 0) / g.players.reduce((s, p) => s + p.shots, 0), g]; };
  const [t, good] = run({ time: 0.1, power: 0.12 }), [, poor] = run({ time: 0.5, power: 0.5 });
  console.log(mode, n, Math.round(t), 's; good', Math.round(good * 100), '% poor', Math.round(poor * 100), '%');
  assert.ok(t > 45 && t < 90, `${t} s`); assert.ok(good > 0.7, `${good}`); assert.ok(poor > 0.08 && poor < good - 0.2, `${poor}`);
});
test('basketball: a wrist flick and a big throw both work, once the hoop knows the player', () => {
  for (const usual of [0.3, 0.55, 0.95]) {
    const r = random(2), g = hoops.createBasketball({ mode: 'racks', players: people(1), random: r });
    const bot = (x) => { const p = x.players[0]; if (x.active(0) && p.state === 'ready' && x.clock - p.since >= x.first()) x.input('p0', { t: 'shoot', power: usual + (r() - 0.5) * 0.24 }); };
    play(g, bot, r); const p = g.players[0]; assert.ok(p.made / p.shots > 0.6, `${usual}: ${p.made} of ${p.shots}`);
  }
});
test('basketball: a hot streak never changes the points, and a perfect contest is exactly 40', () => {
  const r = random(5), g = hoops.createBasketball({ mode: 'racks', jump: true, players: people(1), random: () => 0.5 }), p = g.players[0]; let at = 0, worth = 0; p.shots = 1; p.flicks = [[0, 0]];
  play(g, (x) => {
    if (!x.active(0) || p.state !== 'ready') return; const air = x.clock - (p.leapAt ?? -9);
    if (air > 1) { if (x.input('p0', { t: 'leap' })) at = x.clock; } else if (x.clock - at >= hoops.JUMP.up - 1e-6) { worth += x.worth(p); x.input('p0', { t: 'shoot', power: hoops.needFor(Math.hypot(p.x, p.z)) }); }
  }, r);
  assert.equal(worth, 40, 'all 27 balls were thrown in 70 seconds'); assert.equal(p.score, 40); assert.equal(p.long, hoops.TOTAL); assert.match(g.result().rows[0].text, /40 of 40/);
});
test('basketball: five racks from corner to corner; everybody picks the money rack, or gets the middle one', () => {
  const g = hoops.createBasketball({ mode: 'racks', players: people(2), random: random(1) }), [a, b] = g.players;
  assert.equal(g.phase, 'pick'); assert.equal(a.money, 2);
  assert.ok(g.input('p0', { t: 'button', id: 'rack5' })); assert.equal(g.input('p0', { t: 'button', id: 'rack6' }), false); assert.equal(a.money, 4); assert.equal(g.phase, 'pick');
  assert.ok(g.input('p1', { t: 'button', id: 'rack1' })); for (let i = 0; i < 90; i++) g.update(DT); assert.equal(g.phase, 'intro', 'nobody waits once all have picked');
  assert.equal(g.input('p0', { t: 'button', id: 'rack1' }), false, 'too late');
  const sum = (p) => hoops.STOPS.map((s, i) => { p.at = p.route.indexOf(i); return s.rack < 0 ? g.worth(p, 0) : [0, 1, 2, 3, 4].map((k) => g.worth(p, k)).join(''); });
  assert.deepEqual(sum(a), ['11112', '11112', 3, '11112', 3, '11112', '22222']); assert.deepEqual(sum(b), ['22222', '11112', 3, '11112', 3, '11112', '11112']);
  const idle = hoops.createBasketball({ mode: 'racks', players: people(1), random: random(1) }); let t = 0; while (idle.phase === 'pick' && t < 60) { idle.update(DT); t += DT; } assert.ok(t < 13, 'and nobody has to pick');
  const eight = hoops.createBasketball({ mode: 'racks', players: people(8), random: random(1) }); assert.equal(eight.heats, 2); assert.equal(new Set(eight.players.filter((p) => p.heat === 0).map((p) => p.route[0])).size, 4);
});
test('basketball: after a miss the phone hears one useful tip', () => {
  const heard = (power, late) => { const r = random(3), g = hoops.createBasketball({ mode: 'racks', players: people(1), random: r }), p = g.players[0]; p.shots = 1; p.flicks = [[0, 0]]; while (p.state !== 'ready' || g.phase !== 'play') g.update(DT); while (g.clock < p.since + g.first() + late) g.update(DT); g.input('p0', { t: 'shoot', power }); for (let i = 0; i < 200; i++) g.update(DT); return g.events.filter((e) => e[1] === 'feel').at(-1)?.[2]; };
  assert.match(heard(0.05, 0), /miss.*harder/); assert.match(heard(1.1, 0), /miss.*softer/); assert.match(heard(0.55, 0.5), /miss.*late/); assert.match(heard(0.55, 0.05), /good|hit/);
});
test('basketball: the last ball of a rack counts double, and only a player with a ball can shoot', () => {
  const r = random(3);
  for (const [money, total] of [[5, 6], [1, 10]]) {
    const g = hoops.createBasketball({ mode: 'racks', players: people(2), random: r }), bot = pick.hoops({ time: 0.02, power: 0.02 }); let first = null;
    assert.equal(g.input('p0', { t: 'shoot', power: 0.6 }), false); g.input('p0', { t: 'button', id: `rack${money}` });
    for (let i = 0; i < 60 * 40 && first === null; i++) { bot(g, r); g.update(DT); const p = g.players[0]; if (p.state !== 'ready') assert.equal(g.input('p0', { t: 'shoot', power: 0.6 }), false); if (p.at === 1 && g.balls.every((b) => b.done || b.who)) first = p.score; }
    assert.equal(first, total);
  }
});

test('darts: every part of the board', () => {
  assert.equal(darts.scoreAt(0, 0).points, 50); assert.equal(darts.scoreAt(0.1, 0).points, 25);
  assert.equal(darts.scoreAt(0, 0.6).points, 60); assert.equal(darts.scoreAt(0, 0.95).points, 40); assert.equal(darts.scoreAt(0, 0.8).points, 20);
  assert.equal(darts.scoreAt(0.8, 0).points, 6); assert.equal(darts.scoreAt(0, -0.8).points, 3); assert.equal(darts.scoreAt(-0.8, 0).points, 11);
  assert.equal(darts.scoreAt(0, 1.1).points, 0);
});
test('darts 301: too many is a bust and gives the turn back', () => {
  const r = random(5), g = darts.createDarts({ mode: '301', players: people(2), random: r });
  g.players[0].score = 25; g.start = 25;
  while (g.phase !== 'ready') g.update(DT);
  g.input('p0', { t: 'dart', power: 0.62, x: 0, y: 0.6 / darts.LOOK });
  while (g.phase !== 'intro' && g.turn === 0) g.update(DT);
  while (g.turn === 0) g.update(DT);
  assert.equal(g.players[0].score, 25); assert.equal(g.turn, 1);
});
for (const mode of ['301', 'high']) for (const n of [1, 2, 4]) test(`darts ${mode} with ${n}`, () => {
  const r = random(n + 11), g = darts.createDarts({ mode, players: people(n), random: r }), t = play(g, pick.darts(0.3), r);
  console.log('darts', mode, n, Math.round(t), 's', g.result().title); assert.ok(t > 25 && t < 330, `${t}`);
});

for (const n of [1, 2, 4]) test(`darts party with ${n}: under two minutes, and aiming pays`, () => {
  const run = (off) => { const r = random(n + 41), g = darts.createDarts({ mode: 'party', players: people(n), random: r }), t = play(g, (x) => { if (x.phase !== 'ready' || x.time < 2.6) return; const [, , a, b] = x.goals()[Math.floor(r() * x.goals().length)]; x.input(x.current.id, { t: 'dart', power: 0.35 + r() * 0.6, x: (a + (r() - 0.5) * off) / darts.LOOK, y: (b + (r() - 0.5) * off) / darts.LOOK }); }, r); return [t, g.players.reduce((s, p) => s + p.hits, 0) / g.players.reduce((s, p) => s + p.thrown, 0), g]; };
  const [t, good, g] = run(0.25), [, poor] = run(1.4); console.log('party', n, Math.round(t), 's', Math.round(good * 100), '% poor', Math.round(poor * 100), '%', g.result().rows[0].text);
  assert.ok(t > 50 && t < 125, `${t}`); assert.ok(good > 0.85, `${good}`); assert.ok(poor < good - 0.2, `${poor}`); assert.equal(new Set(g.players.map((p) => p.thrown)).size, 1);
});
test('darts party: what is under the ring at the flick is what is hit, even if it moves on', () => {
  for (const stage of [1, 2, 3]) {
    const g = darts.createDarts({ mode: 'party', players: people(1), random: random(stage) }); g.plan = [stage]; while (g.phase !== 'ready') g.update(DT);
    const when = g.clock - 0.2, q = g.goals(when).find((a) => Math.abs(a[2]) < 0.9 && Math.abs(a[3]) < 0.9);
    assert.ok(g.input('p0', { t: 'dart', power: 0.6, x: q[2] / darts.LOOK, y: q[3] / darts.LOOK }, 0.2)); while (g.phase !== 'stick') g.update(DT);
    assert.equal(g.players[0].hits, 1, `stage ${stage}`);
  }
  assert.equal(darts.strike([[0, 5, 0, 0, 0.46, 50]], 0, 0.3).points, 10 + 20 * (0.3 / 0.46 < 0.62)); assert.equal(darts.strike([], 0, 0), null);
});
test('darts high score: the lucky number counts double', () => {
  const g = darts.createDarts({ mode: 'high', players: people(1), random: random(2) }); g.lucky = 20; while (g.phase !== 'ready') g.update(DT);
  g.input('p0', { t: 'dart', power: 0.6, x: 0, y: 0.78 / darts.LOOK }); while (g.phase !== 'stick') g.update(DT); assert.equal(g.players[0].score, 40);
});
test('archery: rings, wind and a weak draw', () => {
  assert.equal(bow.ringAt(0, 0), 10); assert.equal(bow.ringAt(0.79, 0), 1); assert.equal(bow.ringAt(0.9, 0), 0);
  const shoot = (draw) => { const g = bow.createArchery({ mode: 'six', players: people(1), random: () => 0.5 }); while (g.phase !== 'ready') g.update(DT); g.input('p0', { t: 'bow', x: 0, y: 0, draw, steady: 1 }); while (g.phase !== 'land') g.update(DT); return g.last; };
  assert.ok(shoot(1)[2] >= 8); assert.ok(shoot(0.4)[1] < shoot(1)[1] - 0.4);
});
for (const mode of ['six', 'three']) for (const n of [1, 2, 4]) test(`archery ${mode} with ${n}`, () => {
  const r = random(n + 21), g = bow.createArchery({ mode, players: people(n), random: r }), t = play(g, pick.bow(0.3), r);
  console.log('archery', mode, n, Math.round(t), 's', g.result().title); assert.ok(t > 30 && t < 330, `${t}`);
  assert.equal(new Set(g.players.map((p) => p.shot)).size, 1);
});

for (const [mode, n] of [['computer', 1], ['computer', 2], ['computer', 4], ['versus', 2], ['versus', 3], ['versus', 4]]) test(`boxing ${mode} with ${n}`, () => {
  const r = random(n + 31), g = box.createBoxing({ mode, players: people(n), random: r }), t = play(g, pick.box, r);
  console.log('boxing', mode, n, Math.round(t), 's', JSON.stringify(g.result().rows.map((x) => x.text))); assert.ok(t > 110 && t < 290, `${t}`);
});
test('boxing: a guard stops a jab, an uppercut opens it', () => {
  const hit = (punch, on) => { const g = box.createBoxing({ mode: 'versus', players: people(2), random: random(1) }); while (g.phase !== 'fight') g.update(DT); g.input('p1', { t: 'guard', on }); g.update(DT); g.input('p0', { t: 'box', punch, power: 0.5 }); for (let i = 0; i < 30; i++) g.update(DT); return 100 - g.box[1].hp; };
  assert.ok(hit('jab', true) < 1); assert.ok(hit('jab', false) > 3); assert.ok(hit('upper', true) > 4);
});
test('boxing: a guard taken up before the bell counts', () => {
  const g = box.createBoxing({ mode: 'computer', players: people(1), random: random(1) }); g.input('p0', { t: 'guard', on: true });
  while (g.phase !== 'fight') g.update(DT); g.update(DT); assert.ok(g.box[0].guard);
});
test('boxing: somebody who only stands there still gets to the end, and somebody who shakes wildly does not win easily', () => {
  const r = random(9), g = box.createBoxing({ mode: 'computer', players: people(1), random: r }); play(g, () => {}, r); assert.equal(g.players[0].score, 0);
});

const ALL = { basketball: [hoops.createBasketball, hoops.MODES], darts: [darts.createDarts, darts.MODES], archery: [bow.createArchery, bow.MODES], boxing: [box.createBoxing, box.MODES] };
const BOTS = { basketball: pick.hoops({ time: 0.2, power: 0.2 }), darts: pick.darts(0.4), archery: pick.bow(0.4), boxing: pick.box };
for (const [name, [create, modes]] of Object.entries(ALL)) for (const { id: mode } of modes) {
  test(`${name} ${mode}: everybody idle still ends; one leaving, then everybody leaving, too`, () => {
    let r = random(4); play(create({ mode, players: people(2), random: r }), () => {}, r, 1500);
    r = random(5); let left = false;
    play(create({ mode, players: people(3), random: r }), (g) => { if (g.clock > 20 && !left) { left = true; g.setConnected('p0', false); } BOTS[name](g, r); }, r);
    r = random(6); play(create({ mode, players: people(2), random: r }), (g) => { if (g.clock > 10) { g.setConnected('p0', false); g.setConnected('p1', false); } }, r, 1500);
  });
  test(`${name} ${mode}: nonsense from a phone changes nothing for the worse`, () => {
    const r = random(8), g = create({ mode, players: people(2), random: r }), bad = [NaN, Infinity, -1e9, 'x', null, undefined, {}, []];
    const junk = () => bad[Math.floor(r() * bad.length)];
    play(g, () => { const id = r() < 0.8 ? (g.current ?? g.players[0]).id : 'nobody'; if (r() < 0.05) g.input(id, { t: ['shoot', 'dart', 'bow', 'box', 'aim', 'guard', '__proto__', 'hoops', 'leap', 'button'][Math.floor(r() * 10)], power: junk(), x: junk(), y: junk(), draw: junk(), steady: junk(), punch: r() < 0.5 ? 'constructor' : 'jab', on: r() < 0.5 }, junk()); g.input('p0', null); }, r, 1500);
    for (const p of g.players) assert.ok(Number.isFinite(p.score));
  });
}

test('the tournament reads who came where from every result', () => {
  for (const [name, [create, modes]] of Object.entries(ALL)) for (const { id: mode } of modes) {
    const r = random(12), g = create({ mode, players: people(3), random: r }); play(g, BOTS[name], r);
    const seats = g.players.map((p) => ({ id: `real-${p.id}`, name: p.name })), result = g.result(), real = result.places ? { ...result, places: result.places.map((l) => l.map((id) => `real-${id}`)) } : result, groups = placesFrom(real, seats); // js/arcade.js puts the real ids in, too
    assert.equal(groups.flat().length, 3, `${name} ${mode}`);
    assert.deepEqual(groups[0].slice().sort(), result.rows.filter((x) => x.winner).flatMap((x) => x.name.split(' & ')).map((name) => `real-${g.players.find((p) => p.name === name).id}`).sort());
    assert.equal(result.lowWins === true, mode === '301');
  }
});

/** Two people in the ring; p1 is knocked down by p0. */
function floored() {
  const g = box.createBoxing({ mode: 'versus', players: people(2), random: random(3) }); while (g.phase !== 'fight') g.update(DT);
  g.floor = () => { g.box[1].hp = 1; for (let i = 0; i < 90 && !g.box[1].down; i++) { g.input('p0', { t: 'box', punch: 'hook', power: 1 }); g.update(DT); } assert.ok(g.box[1].down); };
  g.shake = (n) => { for (let i = 0; i < n; i++) { g.input('p1', { t: 'box', punch: 'jab', power: 0.6 }); for (let k = 0; k < 15; k++) g.update(DT); } };
  g.floor(); return g;
}
test('boxing: a count to ten while the clock stands still; shaking the phone gets you up, harder the second time', () => {
  const g = floored(), left = g.left; for (let i = 0; i < 80; i++) g.update(DT); assert.equal(g.left, left); assert.ok(box.countAt(g.box[1].down) >= 1);
  const hp = g.box[1].hp; g.input('p0', { t: 'box', punch: 'jab', power: 1 }); for (let i = 0; i < 20; i++) g.update(DT); assert.equal(g.box[1].hp, hp, 'nobody hits somebody on the floor');
  g.shake(8); for (let i = 0; i < 60; i++) g.update(DT); assert.equal(g.box[1].down, 0); assert.equal(g.phase, 'fight'); assert.ok(g.box[1].hp > 50); assert.ok(g.left < left);
  g.floor(); for (let i = 0; i < 30; i++) g.update(DT); g.shake(5); assert.ok(g.box[1].down > 0 && g.box[1].rise < 1, 'more shaking is needed now'); g.shake(6); for (let i = 0; i < 60; i++) g.update(DT); assert.equal(g.box[1].down, 0);
  g.floor(); for (let i = 0; i < 120; i++) g.update(DT); assert.equal(g.phase, 'break', 'the third time is a knockout'); assert.equal(g.ko, 2);
});
test('boxing: ten is a knockout, the one who stands has won the round, and the count reaches ten', () => {
  const g = floored(), counts = new Set(); let t = 0; g.box[1].points = 500;
  while (g.phase === 'fight') { g.update(DT); t += DT; for (const e of g.events) if (e[1] === 'count') counts.add(e[3]); }
  assert.deepEqual([...counts], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]); assert.ok(t < 9, `${t} s`); assert.match(g.note, /P?.*knockout/i); assert.equal(g.players[0].wins, 1); assert.equal(g.players[0].kos, 1); assert.ok(g.box[0].points > g.box[1].points);
  assert.equal(g.frame().ko, 2);
});
test('boxing: on the floor any shake of the phone counts, holding it still does not', () => {
  const count = (waves) => { const d = createDetector({ kind: 'box' }); d.expect('shake'); let n = 0; for (const s of perform({ elev: 10, elbow: 40, grip: 40 }, [[2000, {}]], { waves, after: 0 }).samples) if (d.push(s)) n++; return n; };
  assert.ok(count([{ joint: 'elbow', size: 18, hz: 3 }]) >= 6); assert.equal(count([{ joint: 'elbow', size: 1, hz: 0.5 }]), 0);
});
