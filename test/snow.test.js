// Snow & Wakeboard: how a racer rides, that every computer gets down, tricks, gates, and a friend's own racer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSnow, slopeOf, MODES, R, SOFT } from '../js/sports/snow-core.js';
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
  for (const { id } of MODES) {
    const g = started({ mode: id }); g.setConnected('p0', false);
    for (let i = 0; i < 60 * 120 && g.runners.some((r) => !r.done); i++) { g.update(STEP); g.left = -1; g.rest = undefined; for (const r of g.runners) assert.ok(Number.isFinite(r.x + r.y + r.z) && Math.abs(r.x - g.course.mid(r.z)) < g.course.width(r.z) + SOFT && r.y > g.course.ground(r.x, r.z) - 0.6, `${id} ${r.x} ${r.y} ${r.z}`); }
    const best = Math.min(...g.runners.map((r) => r.done)); assert.ok(g.runners.every((r) => r.done) && best > 40 && best < 80, `${id} ${best}`);
  }
});

test('tilting leans that way, and somebody who only holds the phone still gets home, but not in front', () => {
  for (const s of [-1, 1]) { const g = started({}), r = g.runners[0], x = r.x; for (let i = 0; i < 90; i++) { g.input('p0', { t: 'steer', x: s, k: 0 }); g.update(STEP); } assert.ok((r.x - x) * s > 3, `${r.x - x}`); }
  let won = 0; for (const { id } of MODES) for (const seed of [1, 2, 3]) { const g = started({ mode: id, random: rng(seed) }); for (let i = 0; i < 60 * 120 && g.phase === 'race'; i++) { g.left = -1; g.update(STEP); } assert.ok(g.runners[0].done); won += g.runners[0].place === 1 ? 1 : 0; } assert.ok(won <= 2, `won ${won} of 9 without doing anything`);
});

test('a hop, a trick in the air and the boost after it; one press is one hop however often it is told', () => {
  const g = started({}), r = g.runners[0]; for (let i = 0; i < 150; i++) g.update(STEP);
  const tell = (k) => g.input('p0', cleanInput({ t: 'steer', x: 0, k, n: 1 }, ['steer'])); r.safe = 9; let hops = 0, was = 0;
  for (let i = 0; i < 80; i++) { tell(1); g.update(STEP); if (r.air && !was) hops++; was = r.air; } assert.equal(hops, 1);
  const j = g.course.jumps[0]; Object.assign(r, { x: j.x, z: j.z - 3, y: g.course.ground(j.x, j.z - 3), v: 24, vy: 0, dir: 0, air: 0, safe: 9 }); while (!r.air || r.z < j.z + j.len) g.update(STEP); for (let i = 0; i < 6; i++) g.update(STEP); tell(2); g.update(STEP); assert.ok(r.spin > 0, 'turning');
  for (let i = 0; i < 90 && r.air; i++) g.update(STEP); assert.equal(g.players[0].tally.tricks, 1); assert.ok(r.boost > 1);
});

test('a gate makes you faster; a snowman and a log slow you down, but a log can be jumped', () => {
  const at = (what, dy = 0) => { const g = started({}), r = g.runners[0]; g.runners.slice(1).forEach((o) => { o.z = -30; }); Object.assign(r, { x: what.x, z: what.z - 1.5, y: g.course.ground(what.x, what.z - 1.5) + dy, v: 20, vy: 0, dir: 0, air: dy ? 1 : 0, safe: 0, boost: 0 }); for (let i = 0; i < 10; i++) g.update(STEP); return r; };
  const c = slopeOf('pine'); assert.ok(at(c.gates[0]).boost > 0.5); assert.ok(at(c.blocks.find((b) => b.kind === 'man')).stun > 0); const log = c.blocks.find((b) => b.kind === 'log'); assert.ok(at(log).stun > 0); assert.equal(at(log, 2).stun, 0);
});

test('a friend at another computer: their own racer answers at once and stays where the host says', () => {
  for (const mode of ['neon', 'wake']) {
    const make = () => createSnow({ mode, players: people(2), random: rng(3) }), host = make(), g = make(), near = createRaceNear({ g, lead: (id) => (id === 'p1' ? 0.1 : 0) }), list = [];
    host.players[1].elsewhere = true; while (host.phase !== 'race') host.update(STEP); let worst = 0;
    for (let i = 0; i < 420; i++) {
      const now = i * STEP * 1000, msg = { t: 'steer', x: Math.sin(i / 40) * 0.8, k: Math.floor(i / 110) };
      near.tell('p1', msg, now); host.input('p1', msg); host.update(STEP); const s = JSON.parse(JSON.stringify(host.frame())); list.push({ at: now, s }); if (list.length > 14) list.shift(); if (i < 90) { near.show(list[0].s, list.slice(0, 8), list[0].at, STEP); continue; }
      const shown = near.show(list[0].s, list.slice(0, 8), list[0].at, STEP), then = list.find((q) => Math.abs(q.at - list[0].at - near.ahead * 1000) < 9); if (then) worst = Math.max(worst, Math.abs(shown.r[1][R.z] - then.s.r[1][R.z]), Math.abs(shown.r[1][R.x] - then.s.r[1][R.x]));
    }
    assert.ok(near.ahead > 0.05); assert.ok(worst < 1, `${mode} off ${worst}`);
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
