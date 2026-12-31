// Wakeboard: points for tricks over the wave of a boat. What good, careful and careless riders get, how a jump works, and a friend's own rider.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createWake, MODES, R, SEA, TRICKS, FIELD } from '../js/sports/wake-core.js';
import { createRaceNear } from '../js/sports/race-near.js';
import { STEP } from '../js/sports/runner-core.js';
import { rng } from '../js/scene-util.js';

const people = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, color: '#ff5a36', avatar: {}, handed: 'right' }));
const started = (o) => { const g = createWake({ mode: 'wake', players: people(1), random: rng(3), ...o }); while (g.phase !== 'race') g.update(STEP); return g; };
const ride = (seed, plan) => { const g = started({ random: rng(seed) }), m = { f: 0, s: 1 }; for (let i = 0; i < 60 * 120 && g.phase !== 'over'; i++) { g.input('p0', { t: 'steer', ...plan(g.runners[0], g.clock, m, g) }); g.update(STEP); } assert.equal(g.phase, 'over'); return g; };
/** Somebody who rides from side to side, flicks when the phone says so and holds it level in the air. */
const good = (r, t, m, g) => { if (r.air > 0.5) { m.up = true; return { x: 0, f: m.f }; } if (m.up) { m.up = false; m.s = r.o > 0 ? -1 : 1; } if (Math.abs(r.o) > 7 && r.o * m.s > 0) m.s = -m.s; if (g.moment(r) === 'wave' && t - (m.last ?? -9) > 1.6 && Math.abs(Math.abs(r.o) - SEA.wave) < 0.6) { m.last = t; m.f++; } return { x: m.s, f: m.f }; };

test('about 75 seconds on the open sea, and the most points win', () => {
  assert.deepEqual(MODES.map((m) => m.id), ['wake']); const g = ride(1, good); assert.ok(g.clock > 60 && g.clock < 95, `${g.clock}`); assert.ok(!g.lowIsBest); assert.equal(g.runners.length, FIELD);
  const { rows } = g.result(), points = rows.map((r) => Number.parseInt(r.text, 10)); assert.deepEqual(points, [...points].sort((a, b) => b - a)); assert.ok(rows[0].winner); assert.equal(g.soloScore(), g.runners[0].score);
});

test('good timing is what counts: idle gets nothing, flicking all the time next to nothing', () => {
  for (const seed of [1, 2]) {
    const well = ride(seed, good).runners[0].score, idle = ride(seed, () => ({ x: 0, f: 0 })).runners[0].score, spam = ride(seed, (r, t) => ({ x: Math.sin(t * 1.3), f: Math.floor(t / 0.3) })).runners[0].score, still = ride(seed, (r, t) => ({ x: 0, f: Math.floor(t / 0.9) })).runners[0].score;
    assert.equal(idle, 0); assert.ok(well > 1200, `good ${well}`); assert.ok(spam < well * 0.35 && still < well * 0.1, `good ${well}, flicking ${spam}, flicking without riding ${still}`);
  }
});

test('the computers come close enough to be beaten and never leave the rope', () => {
  for (const level of ['easy', 'normal', 'hard']) { const g = started({ level, random: rng(4) }); while (g.phase !== 'over') { g.update(STEP); for (const r of g.runners) assert.ok(Math.abs(r.o) <= SEA.edge); } const best = Math.max(...g.runners.slice(1).map((r) => r.score)); assert.ok(best > 200 && best < 5000, `${level} ${best}`); }
});

test('higher jumps are better tricks, and a tilted landing is a splash', () => {
  for (let i = 1; i < TRICKS.length; i++) assert.ok(TRICKS[i].points > TRICKS[i - 1].points);
  let splash = 0, clean = 0; for (const seed of [1, 2]) { splash += ride(seed, (r, t, m, g) => { const p = good(r, t, m, g); return r.air > 0.5 ? { ...p, x: 1 } : p; }).players[0].tally?.splashes ?? 0; clean += ride(seed, good).players[0].tally?.splashes ?? 0; }
  assert.ok(splash > clean + 3, `tilted ${splash}, level ${clean}`);
});

test('a friend at another computer: their own rider answers at once and stays where the host says', () => {
  const make = () => createWake({ mode: 'wake', players: people(2), random: rng(3) }), host = make(), g = make(), near = createRaceNear({ g, lead: (id) => (id === 'p1' ? 0.1 : 0) }), list = [];
  host.players[1].elsewhere = true; while (host.phase !== 'race') host.update(STEP); let worst = 0;
  for (let i = 0; i < 420; i++) {
    const now = i * STEP * 1000, msg = { t: 'steer', x: Math.sin(i / 40) * 0.8, f: Math.floor(i / 110) }; near.tell('p1', msg, now); host.input('p1', msg); host.update(STEP);
    const s = JSON.parse(JSON.stringify(host.frame())); list.push({ at: now, s }); if (list.length > 14) list.shift(); if (i < 90) { near.show(list[0].s, list.slice(0, 8), list[0].at, STEP); continue; }
    const shown = near.show(list[0].s, list.slice(0, 8), list[0].at, STEP), then = list.find((q) => Math.abs(q.at - list[0].at - near.ahead * 1000) < 9); if (then) worst = Math.max(worst, Math.abs(shown.r[1][R.z] - then.s.r[1][R.z]), Math.abs(shown.r[1][R.x] - then.s.r[1][R.x]));
  }
  assert.ok(near.ahead > 0.05); assert.ok(worst < 1, `off ${worst}`);
});

test('the numbers a friend\'s screen expects are the numbers that are sent', async () => {
  const { readFileSync } = await import('node:fs');
  for (const [file, make] of [['snow', 'createSnow'], ['wake', 'createWake']]) {
    const core = await import(`../js/sports/${file}-core.js`), g = core[make]({ mode: file === 'wake' ? 'wake' : 'pine', players: [{ id: 'a', name: 'A', avatar: {}, connected: true }] });
    assert.match(readFileSync(new URL(`../js/sports/${file}.js`, import.meta.url), 'utf8'), new RegExp(`own: ${g.ownSize},`), file);
  }
});
