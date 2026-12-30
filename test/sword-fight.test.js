// The fight with health bars: what a hit, a block, a rest and a super hit are worth, who fights whom, and that no cheap way wins.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSword } from '../js/sports/sword-core.js';
import { FIGHTERS, HEALTH, LADDER, SPAN, SUPER } from '../js/sports/sword-fight-core.js';
import { ARENAS } from '../js/sports/sword-arenas.js';
import { fits, tidy } from '../js/sports/shell.js';

const random = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const DT = 1 / 30, Q = Math.PI / 2, people = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i + 1}`, connected: true }));
const make = (n, seed = 1, more = { arena: 'water' }) => createSword({ mode: 'fight', players: people(n), random: random(seed), ...more });
const blade = (g, id, dir) => g.input(id, dir === null ? { t: 'blade', x: 0, y: 0.7, f: 0.7, on: false } : { t: 'blade', x: Math.cos(dir), y: Math.sin(dir), f: 0, on: true });
const slash = (g, id, dir, power = 0.7) => g.input(id, { t: 'sword', dir, power });
const run = (g, seconds) => { for (let t = 0; t < seconds; t += DT) g.update(DT); };
const start = (n, seed) => { const g = make(n, seed); while (g.phase !== 'fight') g.update(DT); return g; };
const kinds = (g) => g.events.map((e) => e[1]);
const idOf = (g, m) => g.players[m.who].id;
/** Plays to the end; bot(g, me, id). */
function play(g, bot, most = 900) { let t = 0; for (; t < most && g.phase !== 'over'; t += DT) { if (g.phase === 'fight') for (const m of g.men) if (m.who >= 0) bot(g, m, idOf(g, m)); g.update(DT); } assert.equal(g.phase, 'over'); return t; }
/** Somebody who sees the warning late, sometimes blocks, and swings now and then. */
const person = (r, { block = 0.7, every = 1.3, power = 0.6 } = {}) => { const s = new Map(); return (g, m, id) => {
  const q = s.get(id) ?? { next: 1, will: null }, foe = g.men[1 - m.slot]; s.set(id, q);
  if (foe.tell > 0 && foe.fill >= 1) { q.will ??= r() < block; blade(g, id, null); if (q.will && foe.long - foe.tell > 0.45) slash(g, id, 0, power); return; } // a super hit: strike first
  if (foe.tell > 0) { q.will ??= r() < block; if (q.will) { if (foe.long - foe.tell > 0.35) blade(g, id, Math.PI - foe.plan + Q); return; } } else { q.will = null; blade(g, id, null); }
  if ((q.next -= DT) < 0) { q.next = every * (0.7 + r() * 0.6); slash(g, id, [0, Math.PI, -Q, Q][Math.floor(r() * 4)], power * (0.8 + r() * 0.4)); }
}; };
const masher = (r, power = 0.45) => (g, m, id) => { blade(g, id, null); if (r() < 0.3) slash(g, id, r() * 6 - 3, power); };

test('fight: a harder swing takes more health, a block saves nearly all of it and fills the bar', () => {
  const loss = (power, held) => { const g = start(2); if (held !== undefined) blade(g, 'p1', held); g.update(DT); slash(g, 'p0', -Q, power); run(g, 0.2); return [HEALTH - g.men[1].hp, g.men[1].fill, g.men[0].stun, kinds(g)]; };
  const [soft] = loss(0.4), [hard, , , ev] = loss(1), [saved, fill, dizzy, stopped] = loss(1, 0), [wrong] = loss(1, Q);
  assert.ok(soft > 4 && hard > soft * 2, `${soft} ${hard}`); assert.ok(ev.includes('hit') && !ev.includes('clang'));
  assert.ok(saved < hard * 0.15 && fill >= 0.2 && dizzy > 0.4 && stopped.includes('clang'), `${saved} ${fill} ${dizzy}`); assert.equal(wrong, hard, 'held along the cut it does not help');
});

test('fight: fast little swings are worth much less than calm big ones', () => {
  const total = (gap, power) => { const g = start(2); let next = 0; for (let t = 0; t < 6 && g.phase === 'fight'; t += DT) { if (t >= next) { next += gap; slash(g, 'p0', 0, power); } g.men[1].fill = g.men[0].fill = 0; g.update(DT); } return HEALTH - g.men[1].hp; };
  const calm = total(1, 0.8), quick = total(0.25, 0.4), wild = total(0.25, 1); assert.ok(calm > quick * 2.5 && calm > wild * 1.3, `${calm.toFixed(0)} against ${quick.toFixed(0)} and ${wild.toFixed(0)}`);
  const g = start(2); for (let i = 0; i < 40; i++) { slash(g, 'p0', 0, 0.4); g.update(DT); } assert.equal(g.frame().bars[0][4], 1, 'out of breath');
});

test('fight: hits in a row are counted, and end when hit back or blocked', () => {
  const g = start(2); for (let i = 1; i <= 3; i++) { slash(g, 'p0', 0); run(g, 0.9); assert.equal(g.frame().bars[0][1], i); }
  slash(g, 'p1', 0); run(g, 0.3); assert.equal(g.frame().bars[0][1], 0); assert.equal(g.frame().bars[1][1], 1);
  run(g, 3); assert.equal(g.frame().bars[1][1], 0, 'too long ago');
});

test('fight: a full bar turns the next big swing into one super hit; a soft swinger gets it at the third try; no block stops it', () => {
  const ready = () => { const g = start(2); g.men[0].fill = 1; return g; };
  const g = ready(); slash(g, 'p0', 0, 0.8); run(g, 0.2); assert.ok(Math.abs(HEALTH - g.men[1].hp - SUPER) < 1); assert.equal(g.men[0].fill, 0); assert.ok(g.men[1].down > 0 && kinds(g).includes('super') && kinds(g).includes('smash'));
  slash(g, 'p0', 0, 0.8); run(g, 0.5); assert.ok(HEALTH - g.men[1].hp < SUPER + 1, 'nobody is hit while lying down');
  const w = ready(); w.men[1].safe = 1; slash(w, 'p0', 0, 1); run(w, 0.2); assert.equal(w.men[0].fill, 1, 'not spent on somebody who cannot be hit yet');
  const s = ready(); for (const last of [false, false, true]) { slash(s, 'p0', 0, 0.35); run(s, 0.1); assert.equal(s.men[0].fill === 0, last); run(s, 1.2); }
  const b = ready(); blade(b, 'p1', Q); b.update(DT); slash(b, 'p0', 0, 1); run(b, 0.2); assert.ok(Math.abs(HEALTH - b.men[1].hp - SUPER) < 1); assert.ok(b.men[1].down > 0 && kinds(b).includes('broken') && !kinds(b).includes('clang'));
  const f = start(2); f.men[0].fill = 0.97; slash(f, 'p0', 0); run(f, 0.2); assert.ok(f.events.some((e) => e[1] === 'full') && f.events.some((e) => e[1] === 'feel' && /Super hit ready/.test(e[2])));
});

test('fight: no health left ends the round slowly, with a splash; two rounds win; the next round starts whole again', () => {
  const g = start(2); g.men[1].hp = 1; slash(g, 'p0', 0); run(g, 0.2); assert.equal(g.phase, 'between'); assert.equal(g.frame().slow, 1); assert.equal(g.frame().how, 1);
  const x = g.men[1].x; run(g, 0.5); assert.ok(g.men[1].x - x < 1.2, 'slow'); run(g, 3); assert.ok(g.men[1].wet && g.men[1].x > 5 && kinds(g).includes('splash')); assert.ok(g.men[0].cheer);
  while (g.phase !== 'fight') g.update(DT); assert.equal(g.round, 2); assert.deepEqual(g.men.map((m) => m.hp), [HEALTH, HEALTH]); assert.ok(g.men[1].fill > 0.3, 'something to come back with');
  g.men[0].hp = 1; slash(g, 'p1', 0); run(g, 0.2); while (g.phase !== 'fight') g.update(DT); assert.equal(g.round, 3); g.men[1].hp = 1; slash(g, 'p0', 0); run(g, 0.2);
  while (g.phase !== 'over') g.update(DT); assert.deepEqual(g.result().rows.map((r) => [r.name, r.winner, r.text]), [['P1', true, '2 rounds won'], ['P2', false, '1 round won']]);
});

test('fight: when the time is up the one with more health wins; the same health gets a little more time', () => {
  const g = start(2); assert.ok(g.left > SPAN.ROUND - 0.1); g.men[0].hp = 60; g.left = 0.01; g.update(DT); assert.equal(g.phase, 'between'); assert.equal(g.winner, 1); assert.equal(g.frame().how, 2); run(g, 1); assert.ok(g.men[0].lying);
  const h = start(2); h.left = 0.01; h.update(DT); assert.equal(h.phase, 'fight'); assert.ok(h.left > 5 && h.frame().extra === 1); h.left = 0.01; h.update(DT); assert.equal(h.phase, 'between');
});

test('fight: everybody fights, the winner goes on, and the screen can say who is next', (t) => {
  for (let n = 2; n <= 8; n++) {
    const g = make(n, n), bot = person(random(n)), seen = new Set(), pairs = []; let match = -1, longest = 0;
    const time = play(g, (...a) => { bot(...a); if (match === g.fought) return; match = g.fought; pairs.push(g.men.map((m) => m.who)); for (const m of g.men) { if (!seen.has(m.who)) longest = Math.max(longest, g.clock); seen.add(m.who); } });
    t.diagnostic(`${n} people: ${time.toFixed(0)} s, everybody has started after ${longest.toFixed(0)} s`);
    assert.equal(pairs.length, n - 1); assert.equal(seen.size, n); assert.equal(g.result().rows.filter((x) => x.winner).length, 1);
    assert.ok(longest < 150 && time < 420);
    if (n === 4) assert.deepEqual(pairs.slice(0, 2), [[0, 1], [2, 3]]);
    assert.deepEqual(make(n).frame().line, Array.from({ length: n - 2 }, (_, i) => i + 2));
  }
});

test('fight: calm players beat mashers and people who only hide', (t) => {
  for (const [name, bad] of [['little swings', masher(random(3))], ['wild swings', masher(random(4), 1)], ['hiding', (g, m, id) => blade(g, id, 0)]]) {
    let won = 0; for (let i = 0; i < 20; i++) { const g = make(2, i), good = person(random(i + 50), { every: 0.95, power: 0.75 }), side = i % 2; play(g, (h, m, id) => (m.who === side ? good : bad)(h, m, id)); if (g.players[side].wins) won++; }
    t.diagnostic(`against ${name}: ${won} of 20`); assert.ok(won >= 14, `${name} ${won}`);
  }
});

test('fight: the ladder gets harder; a gentle player beats the first, a good one gets far, nobody who stands still gets anywhere', (t) => {
  const far = (options, seeds = 20) => { let sum = 0, first = 0, all = 0, time = 0; for (let i = 0; i < seeds; i++) { const g = make(1, i + 1); time += play(g, person(random(i + 9), options)); sum += g.beaten; first += g.beaten > 0; all += g.beaten === FIGHTERS.length; } return { mean: sum / seeds, first: first / seeds, all: all / seeds, time: Math.round(time / seeds) }; };
  const gentle = far({ block: 0.25, every: 1.8, power: 0.5 }), usual = far({ block: 0.6, every: 1.3, power: 0.65 }), good = far({ block: 0.85, every: 1.05, power: 0.8 });
  t.diagnostic(JSON.stringify({ gentle, usual, good })); assert.ok(gentle.first >= 0.85); assert.ok(gentle.mean < usual.mean && usual.mean < good.mean + 0.01); assert.ok(good.all >= 0.4 && gentle.all <= 0.25, 'the last one is a real fight');
  const g = make(1, 2); play(g, () => {}); assert.equal(g.beaten, 0); assert.equal(g.result().rows[0].name, FIGHTERS[0].name);
  for (const f of FIGHTERS) assert.ok(f.tip && f.name.length <= 14); assert.equal(make(1).frame().men[1][12], LADDER);
});

test('fight: the first lost match against a computer gives one more try', () => {
  const g = make(1, 3); while (g.tries) g.update(DT); assert.equal(g.level, 0); assert.equal(g.phase, 'intro'); assert.deepEqual(g.men.map((m) => m.wins), [0, 0]); while (g.phase !== 'over') g.update(DT); assert.equal(g.beaten, 0);
});

test('fight: a friend\'s screen takes every frame, and frames stay small', () => {
  for (const n of [1, 3, 8]) { const g = make(n, 4), own = make(n, 9).frame(), bot = person(random(2)); let big = 0;
    play(g, (...a) => { bot(...a); const s = tidy(JSON.parse(JSON.stringify(g.frame()))); assert.ok(fits(s, own, {}, { men: 13, blade: 2, bars: 5, line: 0, view: 0 })); assert.ok(s.men.length === 2 && s.bars.length === 2 && s.blade.length === 2); big = Math.max(big, JSON.stringify(s).length); }); assert.ok(big < 1400, `${big}`); }
});

test('fight: a computer tells its super hit for longer, and a hit before it lands stops it', () => {
  const g = start(1); g.men[1].fill = 1; g.men[1].wait = 0; while (!g.men[1].tell) g.update(DT); assert.ok(g.men[1].long >= 1.5); assert.equal(g.frame().bars[1][3], 1);
  g.men[1].skill = { ...g.men[1].skill, tough: 1 }; slash(g, 'p0', 0); run(g, 0.2); assert.equal(g.men[1].tell, 0); assert.ok(g.men[1].fill < 0.7 && kinds(g).includes('saved'));
});

test('fight: the arenas are plain data; one can be chosen, otherwise every fight is somewhere else', () => {
  assert.deepEqual(ARENAS.map((a) => a.id), ['water', 'castle', 'volcano', 'city']); for (const a of ARENAS) assert.ok(a.name && JSON.stringify(a));
  for (const n of [1, 5]) { const g = make(n, 4, { from: 2 }), bot = person(random(3)), seen = []; let last = -1; play(g, (...a) => { bot(...a); const key = `${g.fought}`; if (key !== last) { last = key; seen.push(g.frame().arena); } }); assert.equal(seen[0], 2); assert.ok(seen.length > 2); for (let i = 1; i < seen.length; i++) assert.equal(seen[i], (seen[i - 1] + 1) % 4); }
  for (const { id, land } of ARENAS) { const g = make(2, 1, { arena: id }); while (g.phase !== 'fight') g.update(DT); assert.equal(ARENAS[g.frame().arena].id, id); g.men[1].hp = 1; slash(g, 'p0', 0); run(g, 3.5); assert.ok(kinds(g).includes(land)); assert.ok(g.men[1].h < 0 && Number.isFinite(g.men[1].h)); }
  assert.ok(make(2, 1, { arena: '__proto__', from: NaN }).frame().arena >= 0);
});
