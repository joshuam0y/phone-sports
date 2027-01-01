// Ski & Snowboard: how a racer rides, that every computer gets down, tricks, gates, and a friend's own racer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSnow, slopeOf, MODES, GEAR, R, SOFT } from '../js/sports/snow-core.js';
import { createRaceNear } from '../js/sports/race-near.js';
import { STEP } from '../js/sports/runner-core.js';
import { cleanInput } from '../js/arcade.js';
import { hillOf } from '../js/plaza-snow.js';
import { planPark } from '../js/plaza.js';
import { CATALOG } from '../js/catalog.js';
import { rng } from '../js/scene-util.js';

const people = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, color: '#ff5a36', avatar: {}, handed: 'right' }));
const started = (o) => { const g = createSnow({ mode: 'pine', players: people(1), random: rng(3), ...o }); while (g.phase !== 'race') g.update(STEP); return g; };

test('every course can be ridden: all computers get home in about a minute, nobody leaves the slope', () => {
  for (const { id } of MODES) for (const gear of GEAR) {
    const g = started({ mode: id, gear }); g.setConnected('p0', false);
    for (let i = 0; i < 60 * 120 && g.runners.some((r) => !r.done); i++) { g.update(STEP); g.left = -1; g.rest = undefined; for (const r of g.runners) assert.ok(Number.isFinite(r.x + r.y + r.z) && Math.abs(r.x - g.course.mid(r.z)) < g.course.width(r.z) + SOFT && r.y > g.course.ground(r.x, r.z) - 0.6, `${id} ${r.x} ${r.y} ${r.z}`); }
    const best = Math.min(...g.runners.map((r) => r.done)); assert.ok(g.runners.every((r) => r.done) && best > 40 && best < 80, `${id} ${best}`);
  }
});

test('tilting leans that way, and somebody who only holds the phone still gets home, but not in front', () => {
  for (const s of [-1, 1]) { const g = started({}), r = g.runners[0], x = r.x; for (let i = 0; i < 90; i++) { g.input('p0', { t: 'steer', x: s, k: 0 }); g.update(STEP); } assert.ok((r.x - x) * s > 3, `${r.x - x}`); }
  let won = 0; for (const { id } of MODES) for (const seed of [1, 2, 3]) { const g = started({ mode: id, random: rng(seed) }); for (let i = 0; i < 60 * 120 && g.phase === 'race'; i++) { g.left = -1; g.update(STEP); } assert.ok(g.runners[0].done); won += g.runners[0].place === 1 ? 1 : 0; } assert.ok(won <= 2, `won ${won} of 9 without doing anything`);
});

const tell = (g, more) => g.input('p0', cleanInput({ t: 'steer', x: 0, k: 0, f: 0, n: 1, ...more }, ['steer']));
const toRamp = (g, r, n = 0) => { const j = g.course.jumps[n], x = g.course.rampX(j, j.z - 3); Object.assign(r, { x, z: j.z - 3, y: g.course.ground(x, j.z - 3), v: 24, vy: -g.course.steep(j.z - 3) * 24, dir: Math.atan(g.course.turn(j.z)), air: 0, safe: 9, wait: 0 }); return j; };

test('one tap is one hop however often it is told, and never a trick', () => {
  const g = started({}), r = g.runners[0]; for (let i = 0; i < 150; i++) g.update(STEP); r.safe = 9; let hops = 0, was = 0;
  for (let i = 0; i < 80; i++) { tell(g, { k: 1 }); g.update(STEP); if (r.air && !was) hops++; was = r.air; } assert.equal(hops, 1);
  const j = toRamp(g, r); let k = 1; for (let i = 0; i < 150 && r.z < j.z + 40; i++) { if (i % 5 === 0) k++; tell(g, { k }); g.update(STEP); assert.equal(r.spin, 0); } assert.ok(!g.players[0].tally?.tricks);
});

test('a flick off a ramp is a trick with a boost after it, also when it comes a little early; one for each jump', () => {
  for (const early of [false, true]) {
    const g = started({}), r = g.runners[0]; for (let i = 0; i < 60; i++) g.update(STEP); const j = toRamp(g, r); let f = 0;
    for (let i = 0; i < 90 && !(early ? r.z > j.z + j.len * 0.5 : r.air && r.z > j.z + j.len); i++) { r.safe = 9; g.update(STEP); }
    tell(g, { f: ++f }); for (let i = 0; i < 12; i++) g.update(STEP); assert.ok(r.spin > 0, `turning ${early}`);
    for (let i = 0; i < 120 && r.air; i++) { if (i % 6 === 0) tell(g, { f: ++f }); g.update(STEP); } assert.ok([1, 2].includes(g.players[0].tally.tricks), 'one trick, a big one counts two'); assert.ok(r.boost > 1);
  }
});

test('flicking and tapping all the time gets nobody a trick from flat snow, and nobody in front', () => {
  for (const seed of [1, 2, 3]) {
    const g = started({ random: rng(seed) }), r = g.runners[0]; let n = 0, from = 0;
    for (let i = 0; i < 60 * 120 && g.phase === 'race'; i++) { if (i % 12 === 0) n++; tell(g, { k: n, f: n }); g.left = -1; const was = r.spin; g.update(STEP); if (!was && r.spin > 0) { from++; assert.ok(r.high > 0, 'only off a ramp'); } }
    assert.ok(from < 12, `${from} tricks`); assert.ok(r.place > 1, `place ${r.place}`);
  }
});

test('skis and a snowboard are two sports: a slalom without ramps, ramps and tricks', () => {
  for (const { id } of MODES) { const ski = slopeOf(id, 'ski'), board = slopeOf(id, 'board'); assert.equal(ski.jumps.length, 0); assert.ok(ski.gates.length > board.gates.length * 1.5 && board.jumps.length >= 6, `${ski.gates.length} ${board.gates.length} ${board.jumps.length}`); }
  const g = started({ gear: 'ski' }), r = g.runners[0]; let k = 0, f = 0, best = 0;
  for (let i = 0; i < 60 * 40; i++) { const next = g.course.gates.find((q) => q.z > r.z + 1); r.safe = 9; if (next) r.x += Math.max(-0.12, Math.min(0.12, next.x - r.x)); if (i % 30 === 0) f++; tell(g, { k, f }); g.update(STEP); assert.equal(r.spin, 0, 'no tricks on skis'); best = Math.max(best, r.flow); }
  assert.ok(best >= 3, `gates in a row make them faster: ${best}`);
});

test('a gate makes you faster; a snowman and a log slow you down, but a log can be jumped', () => {
  const at = (what, dy = 0) => { const g = started({}), r = g.runners[0]; g.runners.slice(1).forEach((o) => { o.z = -30; }); Object.assign(r, { x: what.x, z: what.z - 1.5, y: g.course.ground(what.x, what.z - 1.5) + dy, v: 20, vy: 0, dir: 0, air: dy ? 1 : 0, safe: 0, boost: 0 }); for (let i = 0; i < 10; i++) g.update(STEP); return r; };
  const c = slopeOf('pine'); assert.ok(at(c.gates[0]).boost > 0.5); assert.ok(at(c.blocks.find((b) => b.kind === 'man')).stun > 0); const log = c.blocks.find((b) => b.kind === 'log'); assert.ok(at(log).stun > 0); assert.equal(at(log, 2).stun, 0);
});

test('a friend at another computer: their own racer answers at once and stays where the host says', () => {
  for (const gear of ['board', 'ski']) {
    const mode = 'neon', make = () => createSnow({ mode, gear, players: people(2), random: rng(3) }), host = make(), g = make(), near = createRaceNear({ g, lead: (id) => (id === 'p1' ? 0.1 : 0) }), list = [];
    host.players[1].elsewhere = true; while (host.phase !== 'race') host.update(STEP); let worst = 0;
    for (let i = 0; i < 420; i++) {
      const now = i * STEP * 1000, msg = { t: 'steer', x: Math.sin(i / 40) * 0.8, k: Math.floor(i / 110), f: Math.floor(i / 70) };
      near.tell('p1', msg, now); host.input('p1', msg); host.update(STEP); const s = JSON.parse(JSON.stringify(host.frame())); list.push({ at: now, s }); if (list.length > 14) list.shift(); if (i < 90) { near.show(list[0].s, list.slice(0, 8), list[0].at, STEP); continue; }
      const shown = near.show(list[0].s, list.slice(0, 8), list[0].at, STEP), then = list.find((q) => Math.abs(q.at - list[0].at - near.ahead * 1000) < 9); if (then) worst = Math.max(worst, Math.abs(shown.r[1][R.z] - then.s.r[1][R.z]), Math.abs(shown.r[1][R.x] - then.s.r[1][R.x]));
    }
    assert.ok(near.ahead > 0.05); assert.ok(worst < 1, `${gear} off ${worst}`);
  }
});

test('the snow mountain stands behind its spot in the park and on no other game', () => {
  const spots = planPark(CATALOG.map((c) => c.id)), hill = hillOf(spots); assert.ok(hill); for (const s of spots) assert.ok(Math.hypot(s.x - hill.x, s.z - hill.z) > 12, s.id);
});

test('the count of gates and tricks never pops up as a bare number', async () => {
  const { createShell } = await import('../js/sports/shell.js'), said = [], g = started({});
  const shell = createShell({ id: 'snow', g, view: { render() {}, event() {} }, send() {}, toast: (t) => said.push(t), react() {}, hud: () => ({ info: '' }), phoneState: () => ({}) });
  for (const text of ['7', '12', 'Race over!']) { g.event('gate', text, 0); shell.update(STEP); }
  assert.deepEqual(said, ['Race over!']);
});

test('a late flick still lands: up to half of the way through the air it is a trick, later it is nothing, and never a fall', () => {
  for (const { id } of MODES) for (let n = 0; n < slopeOf(id).jumps.length; n++) for (const late of [0, 0.3, 0.5, 0.8]) {
    const g = started({ mode: id, gear: 'board' }), r = g.runners[0]; const j = toRamp(g, r, n); let air = 0, told = false, fell = false, length = 0;
    const probe = started({ mode: id, gear: 'board' }), q = probe.runners[0]; toRamp(probe, q, n); for (let i = 0; i < 300; i++) { q.safe = 9; probe.update(STEP); if (q.air) length += STEP; else if (length) break; }
    for (let i = 0; i < 300; i++) { r.safe = 9; g.update(STEP); if (r.air) { air += STEP; if (!told && air >= length * late) { told = true; tell(g, { f: 1 }); } } else if (air) break; fell ||= r.stun > 0; }
    assert.ok(length > 0.6, `${id} ramp ${n} at ${j.z}: ${length.toFixed(2)} s in the air`); assert.ok(!fell && !r.stun, `${id} ramp ${n}, ${late}: fell`);
    if (late <= 0.5) assert.ok(g.players[0].tally?.tricks >= 1, `${id} ramp ${n}, ${late} of ${length.toFixed(2)} s`);
  }
});
