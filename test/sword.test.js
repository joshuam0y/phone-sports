import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CROSS, MODES, SLASH, STAGES, TIMES, createSword, crossing, groupsOf, stops } from '../js/sports/sword-core.js';
import { fits, tidy } from '../js/sports/shell.js';
import { placesFrom } from '../js/tournament.js';

const random = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const DT = 1 / 30, Q = Math.PI / 2, people = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i + 1}`, connected: true }));
const make = (mode, n, seed = 1) => createSword({ mode, players: people(n), random: random(seed) });
const blade = (g, id, dir) => g.input(id, dir === null ? { t: 'blade', x: 0, y: 0.7, f: 0.7, on: false } : { t: 'blade', x: Math.cos(dir), y: Math.sin(dir), f: 0, on: true });
const slash = (g, id, dir, power = 0.7) => g.input(id, { t: 'sword', dir, power });
const fight = (g) => { while (g.phase !== 'fight') g.update(DT); };
function play(g, bot, most = 420) {
  let t = 0;
  for (; t < most && g.phase !== 'over'; t += DT) { bot(g, t); g.update(DT); }
  assert.equal(g.phase, 'over', `${g.mode} not finished after ${most} s`);
  JSON.stringify(g.frame(), (k, v) => { assert.ok(typeof v !== 'number' || Number.isFinite(v), `${k} is not a number`); return v; });
  assert.ok(g.result().title && g.result().rows.length >= g.players.length);
  return t;
}
const each = (g, f) => g.men.forEach((m) => { if (m.who >= 0) f(m, g.players[m.who].id); });
/** Watches the other one: blocks what is coming, hits the dizzy, cuts along a held blade. */
function reader(r) {
  const plan = new Map();
  return (g, m, id) => {
    const foe = m.target, s = plan.get(id) ?? { next: 0.5, seen: Q }; plan.set(id, s);
    if (g.mode === 'slice' || !foe) return;
    if (foe.at >= 0) s.seen = foe.dir;
    if (foe.tell > 0) { if (foe.long - foe.tell > 0.3) blade(g, id, Math.PI - foe.plan + Q); return; } // 0.3 s to see it
    if (foe.stun > 0.3 && !foe.hurt) { if (m.at < 0) slash(g, id, r() * 6 - 3); return; }
    if (foe.guard && (s.next -= DT * 3) < 0) { s.next = 0.6; slash(g, id, Math.PI - foe.held); return; }
    blade(g, id, Math.PI - s.seen + Q);
    if ((s.next -= DT) < 0) { s.next = 0.7 + r() * 0.6; slash(g, id, r() * 6 - 3); }
  };
}
const masher = (r) => (g, m, id) => { blade(g, id, null); if (r() < 0.25) slash(g, id, r() * 6.28 - 3.14, 1); };
const turtle = () => (g, m, id) => blade(g, id, 0);
const all = (bot) => (g) => each(g, (m, id) => bot(g, m, id));
const slicer = (r, good = 0.85) => { const done = new Set(); return (g) => { for (const [id, kind, , , , , dir, cut, slot] of g.frame().things) { const z = g.frame().things.find((x) => x[0] === id)[4]; if (kind === 4 || cut || done.has(id) || z < -1.2) continue; done.add(id); if (r() < good) slash(g, `p${g.men[slot].who}`, dir + (r() - 0.5) * 0.8); } }; };

test('sword: a blade across the path stops a slash, one along it does not; the two see left and right mirrored', () => {
  assert.ok(stops(0, -Q) && stops(Math.PI, -Q), 'flat stops a chop'); assert.ok(stops(Q, 0) && stops(Q, Math.PI), 'upright stops a side cut');
  assert.ok(!stops(0, 0) && !stops(Q, -Q));
  // A cut toward the slasher's upper right goes to the other one's upper left, so a blade from lower left to upper right lies across it.
  const up = Math.PI / 4;
  assert.ok(stops(up, up) && stops(up - Math.PI, up) && stops(up, up - Math.PI)); assert.ok(!stops(3 * up, up) && !stops(-up, up));
  assert.ok(stops(3 * up, 3 * up) && !stops(up, 3 * up) && stops(-up, 3 * up));
  for (const cut of [-Q, 0, up, 3 * up, -up]) for (const off of [-40, 40]) assert.ok(stops(Math.PI - cut + Q + off * Math.PI / 180, cut), `${cut} ${off}`); // forgiving
  assert.ok(Math.abs(crossing(3, 3 - Math.PI)) < 1e-9 && CROSS < 0.8);
});

test('sword: a duel plays the same rule: diagonal cuts against both diagonal blocks', () => {
  const up = Math.PI / 4;
  for (const [cut, held, blocked] of [[up, up, true], [up, 3 * up, false], [3 * up, 3 * up, true], [3 * up, up, false], [-3 * up, up, true], [-Q, 0, true], [-Q, Q, false], [0, Q, true]]) {
    const g = make('duel', 2); fight(g); blade(g, 'p1', held); g.update(DT); slash(g, 'p0', cut);
    for (let i = 0; i < 6; i++) g.update(DT);
    const kinds = g.events.map((e) => e[1]); assert.equal(kinds.includes('clang'), blocked, `cut ${cut} on ${held}`); assert.equal(kinds.includes('hit'), !blocked); assert.equal(g.men[0].stun > 0.5, blocked);
  }
});

test('sword: a slash that comes a little early is played as soon as it can be; one far too early is forgotten', () => {
  const g = make('duel', 2); fight(g); g.men[1].x = 4; g.men[1].z = 0; // out of reach
  const count = () => g.events.filter((e) => e[1] === 'slash').length, n = () => { const c = count(); return c; };
  slash(g, 'p0', 0); let t = 0; while (t < 0.17) { g.update(DT); t += DT; }
  assert.ok(slash(g, 'p0', Math.PI)); assert.equal(n(), 1); for (let i = 0; i < 5; i++) g.update(DT);
  assert.equal(n(), 2, 'left, right: both seen'); assert.ok(Math.abs(Math.abs(g.men[0].dir) - Math.PI) < 1e-9);
  for (let i = 0; i < 20; i++) g.update(DT);
  g.men[0].stun = 1; slash(g, 'p0', 0); for (let i = 0; i < 30; i++) g.update(DT); assert.equal(n(), 2, 'dizzy');
  assert.ok(SLASH.hit <= 0.1);
});

test('sword: neither mashing nor hiding behind a block wins', (t) => {
  const score = { masher: 0, turtle: 0 };
  for (const [name, bot] of [['masher', masher], ['turtle', turtle]]) {
    let wins = 0;
    for (let i = 0; i < 20; i++) {
      const r = random(i + 77), g = make('duel', 2, i), good = reader(r), bad = bot(r), side = i % 2;
      play(g, () => each(g, (m, id) => (m.slot === side ? good : bad)(g, m, id)));
      if (g.players[side].wins) wins++;
    }
    score[name] = wins; t.diagnostic(`reader beats ${name}: ${wins}/20`);
  }
  assert.ok(score.masher >= 14, `masher ${score.masher}`); assert.ok(score.turtle >= 18, `turtle ${score.turtle}`);
});

test('sword: two people swinging in step do not cancel each other for ever', (t) => {
  for (const equal of [true, false]) {
    const r = random(5), g = make('duel', 2, 5); fight(g); let time = 0;
    for (; time < 40 && g.phase === 'fight'; time += DT) { if (r() < 0.3) { const p = r(); slash(g, 'p0', 0, equal ? p : r()); slash(g, 'p1', 0, equal ? p : r()); } g.update(DT); }
    t.diagnostic(`shortest: ${equal ? 'equal' : 'different'} swings, a fall after ${time.toFixed(0)} s, ${g.note}`); assert.ok(time < 25, `${time}`);
  }
  const g = make('duel', 2, 5); fight(g); slash(g, 'p0', 0, 0.5); slash(g, 'p1', 0, 0.9); for (let i = 0; i < 6; i++) g.update(DT);
  assert.ok(g.men[0].hurt && !g.men[1].hurt, 'the stronger one gets through');
});

test('sword: computers warn long enough, with the direction already told; a feint still leaves time', (t) => {
  const least = {}; let from = null, dir = null, turned = 0;
  for (const seed of [2, 3, 4]) { const g = make('duel', 1, seed), bot = all(reader(random(seed))); from = null;
  play(g, () => { if (seed > 2) g.men[1].level = seed - 2; // Quinn, Storm
    const row = g.frame().men[1]; if (row[7] === 7) { if (from === null) { from = g.clock; dir = row[9]; } if (row[9] !== dir) { turned++; dir = row[9]; from = g.clock; } } else if (from !== null) { if (row[7] === 1) least[g.men[1].level] = Math.min(least[g.men[1].level] ?? 9, g.clock - from); from = null; } bot(g); }); }
  t.diagnostic(`shortest warning per rival ${JSON.stringify(least)}, feints ${turned}`); assert.ok(least[0] >= 0.85, JSON.stringify(least)); assert.ok(turned > 0); for (const v of Object.values(least)) assert.ok(v >= 0.58, JSON.stringify(least));
});

test('sword: every mode, from one person to eight, ends in good time and says who won', (t) => {
  for (const { id: mode } of MODES) for (const n of [1, 2, 3, 5, 8]) {
    const r = random(n + 20), g = make(mode, n, n), time = play(g, mode === 'slice' ? slicer(r) : all(reader(r))), result = g.result();
    t.diagnostic(`${mode} ${n}: ${time.toFixed(0)} s, ${result.title} | ${result.rows.map((x) => `${x.name} ${x.text}`).join(' | ')}`);
    assert.ok(time > 20 && time < (mode === 'duel' ? (n === 1 ? 240 : 160) : mode === 'crowd' ? (n > 4 ? 300 : 480) : mode === 'fight' ? (n === 1 ? 480 : n === 2 ? 180 : 420) : 165), `${mode} ${n}: ${time}`);
    if (n > 1) assert.equal(placesFrom(result, g.players.map((p) => ({ id: p.id, name: p.name }))).flat().length, n);
  }
  assert.deepEqual(groupsOf(5).map((x) => x.length), [3, 2]); assert.deepEqual(groupsOf(8).flat(), [0, 1, 2, 3, 4, 5, 6, 7]);
});

test('sword: the story has ten stages, each with its own fight; groups that take turns play a shorter one', (t) => {
  assert.equal(STAGES.length, 10); assert.equal(make('crowd', 5).stages.length, 4); assert.equal(make('crowd', 4).stages.length, 10);
  for (const s of STAGES) for (const n of [1, 2, 3, 4]) for (const kind of s.foes(n)) assert.ok(kind >= 1 && kind <= 6, `${s.name} ${kind}`);
  const r = random(3), g = make('crowd', 1, 3), bot = all(reader(r)), seen = [], health = []; let ph = '', helped = false;
  const time = play(g, () => { if (g.phase === 'fight' && ph !== 'fight') { seen.push(g.wave); health.push(g.men[0].hp); assert.ok(g.lives >= 0 && g.lives <= 2); assert.equal(g.left > TIMES.CROWD - 1, true, 'a fresh clock'); } ph = g.phase; helped ||= g.events.some((e) => /calls for help/.test(e[2])); bot(g); });
  t.diagnostic(`${time.toFixed(0)} s, health at the start of each stage ${health.map((h) => h.toFixed(2)).join(' ')}`);
  assert.deepEqual(seen, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]); assert.ok(g.cleared && helped); assert.equal(health[4], 1, 'whole again after the captain'); assert.ok(time > 180, `${time}`);
  // Standing still when the time is up costs a chance before it ends the game.
  const h = make('crowd', 1, 1); fight(h); h.update(DT); h.left = 0.01; h.update(DT); assert.equal(h.phase, 'fight'); assert.equal(h.lives, 1); assert.ok(h.left > 20);
});

test('sword: nobody moving still gets to the end; idle people do not beat the computer', () => {
  for (const { id: mode } of MODES) { const g = make(mode, 2, 4); play(g, () => {}, 500); if (mode === 'crowd') assert.equal(g.cleared, false); if (mode === 'slice') assert.equal(g.players[0].score, 0); }
  const g = make('duel', 1, 6); play(g, () => {}); assert.equal(g.players[0].wins, 0); assert.ok(g.result().rows[0].winner && g.result().rows[0].name !== 'P1');
});

test('sword: somebody leaving in the middle never stops it, and their fighter goes on fighting', () => {
  for (const { id: mode } of MODES) {
    const r = random(7), g = make(mode, 2, 9), bot = mode === 'slice' ? slicer(r) : all(reader(r)); let swung = 0, seen = 0;
    play(g, () => { if (g.clock > 8) g.setConnected('p1', false); for (const e of g.events) if (e[0] > seen) { seen = e[0]; if (g.clock > 12 && e[1] === 'slash' && e[3] === 1) swung++; } bot(g); }, 500);
    if (mode === 'duel' || mode === 'melee') assert.ok(swung > 1, `${mode} ${swung}`);
  }
  for (const { id: mode } of MODES) { const g = make(mode, 2, 9); play(g, () => { if (g.clock > 8) for (const p of g.players) g.setConnected(p.id, false); }, 500); }
});

test('sword: nonsense from a phone does no harm', () => {
  for (const { id: mode } of MODES) {
    const r = random(8), bad = [NaN, Infinity, -1e9, 'x', null, undefined, {}, []], junk = () => bad[Math.floor(r() * bad.length)], g = make(mode, 2, 8);
    play(g, () => { if (r() < 0.2) g.input(r() < 0.8 ? 'p0' : 'nobody', { t: ['sword', 'blade', '__proto__'][Math.floor(r() * 3)], dir: junk(), power: junk(), x: junk(), y: junk(), f: junk(), on: junk() }, junk()); g.input('p0', null); }, 500);
    for (const p of g.players) assert.ok(Number.isFinite(p.score));
  }
});

test('sword: the picture for the scene: blade angles go there and back, frames fit a watching screen', () => {
  const g = make('duel', 2);
  for (const v of [[0.7, 0, 0.7], [0, 1, 0], [-1, 0, 0], [0.5, -0.5, 0.707], [0, 0.6, -0.8]]) {
    g.input('p0', { t: 'blade', x: v[0], y: v[1], f: v[2], on: false }); const [pitch, roll] = g.frame().blade[0], n = Math.hypot(...v);
    [Math.sin(roll), Math.cos(roll) * Math.sin(pitch), Math.cos(roll) * Math.cos(pitch)].forEach((a, i) => assert.ok(Math.abs(a - v[i] / n) < 0.01, `${v}`));
  }
  const [a, b] = g.frame().men; assert.equal(a[4], 0); assert.ok(a[3] > 0 && b[3] < 0, 'the first looks to -z at the second'); assert.ok(Math.abs(Math.abs(b[4]) - Math.PI) < 0.01);
  for (const { id: mode } of MODES) {
    const h = make(mode, 3, 2), own = h.frame(), r = random(1), bot = mode === 'slice' ? slicer(r) : all(reader(r)); let most = 0;
    play(h, () => { const f = tidy(JSON.parse(JSON.stringify(h.frame()))), rows = [f.men.length, f.blade.length, f.things.length]; f.view = own.view; assert.ok(fits(f, own, {}, { men: 13, blade: 2, things: 9, bars: 5, line: 0 })); assert.deepEqual([f.men.length, f.blade.length, f.things.length], rows); most = Math.max(most, f.men.length); bot(h); });
    assert.ok(most < 20);
  }
  assert.ok(TIMES.INTRO >= 2.5);
});


test('sword: side cuts from left and right both land, and an upright block still stops them', () => {
  for (const dir of [0, Math.PI, -Math.PI]) {
    const g = make('duel', 2); fight(g);
    const [a, b] = g.men; b.x = a.x + 2.0 * Math.sin(a.face + 1.35); b.z = a.z - 2.0 * Math.cos(a.face + 1.35);
    assert.ok(slash(g, 'p0', dir));
    a.at = SLASH.hit - 0.001;
    g.update(0.002);
    assert.equal(b.hits, 1, 'side cut ' + dir);

    const h = make('duel', 2); fight(h); blade(h, 'p1', Q); h.update(DT);
    assert.ok(slash(h, 'p0', dir)); for (let i = 0; i < 5; i++) h.update(DT);
    assert.equal(h.men[1].hits, 0); assert.ok(h.events.some((e) => e[1] === 'clang'));
  }
});

for (const [name, dirs, label] of [
  ['double side cut', [0, Math.PI], 'Double side cut!'],
  ['cross cut', [Math.PI, -Q], 'Cross cut!'],
  ['triple combo', [0, Math.PI, Q], 'Triple combo!'],
]) test('sword combo: ' + name + ' adds a small bonus, and blocking ends the chain', () => {
  const g = make('duel', 2); fight(g); const [a, b] = g.men;
  const hit = (dir, guard = false) => {
    a.x = 0; a.z = 0.9; b.x = 0; b.z = -0.9; a.face = 0; b.face = Math.PI;
    a.stun = 0; a.at = -1; b.safe = 0; b.stun = 0; b.at = -1;
    blade(g, 'p1', guard ? (Math.abs(Math.cos(dir)) > 0.7 ? Q : 0) : null); g.update(0.001);
    assert.ok(slash(g, 'p0', dir));
    a.face = 0; b.x = 0; b.z = -0.9;
    g.update(0.11);
    for (let i = 0; i < 10; i++) g.update(0.04);
  };
  for (const d of dirs) hit(d);
  assert.ok(g.events.some((e) => e[1] === 'hit' && e[2] === label), JSON.stringify(g.events));
  assert.ok(a.points > dirs.length);
  hit(dirs[0], true);
  assert.deepEqual(a.chain, []);

  const plain = make('duel', 2); fight(plain);
  for (let i = 0; i < 3; i++) {
    const [x, y] = plain.men; x.x = 0; x.z = .9; y.x = 0; y.z = -.9; x.face = 0; y.face = Math.PI; y.safe = 0; x.stun = 0; x.at = -1;
    slash(plain, 'p0', 0); plain.update(.11);
    for (let j = 0; j < 10; j++) plain.update(.04);
  }
  assert.equal(plain.men[0].points, plain.men[1].hits);
});
