// Computers are not all the same: a range of skills in every match, in another order every time, and nobody hopeless.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { rng } from '../js/scene-util.js';
import { skillsFor, racketPlayer, beachPlayer, padPlayer, runnerOf } from '../js/sports/rivals.js';
import { pickDrivers, newMind, moods, STYLES } from '../js/sports/kart-drivers.js';
import { createKarts } from '../js/sports/kart-core.js';
import { LEVEL } from '../js/sports/rally-core.js';
import { createBoxing } from '../js/sports/boxing-core.js';

const one = [{ id: 'p0', name: 'Josh', color: '#123456', avatar: {}, connected: true }];
test('every game file can be read', async () => {
  for (const f of readdirSync(new URL('../js/sports/', import.meta.url)).filter((n) => n.endsWith('-core.js'))) await import(`../js/sports/${f}`);
});
test('skills go over the whole range, in another order every time', () => {
  const lists = Array.from({ length: 30 }, (_, i) => skillsFor(7, rng(i + 1)));
  for (const l of lists) { assert.ok(Math.min(...l) < 0.16 && Math.max(...l) > 0.84); assert.ok(l.every((v) => v >= 0 && v <= 1)); }
  assert.ok(new Set(lists.map((l) => l.indexOf(Math.max(...l)))).size >= 5, 'the best one sits somewhere else');
});
test('across a net: different people, the same strength on average, nobody who never gets a ball back', () => {
  for (const mode of ['easy', 'normal', 'hard']) {
    const all = Array.from({ length: 300 }, (_, i) => { const r = rng(i * 7 + 1); return racketPlayer(LEVEL[mode], skillsFor(1, r)[0], r); }), mean = all.reduce((a, p) => a + p.err, 0) / all.length;
    assert.ok(Math.abs(mean / LEVEL[mode].err - 1) < 0.15, `${mode} ${mean}`); assert.ok(Math.max(...all.map((p) => p.err)) < 0.27); assert.ok(new Set(all.map((p) => p.kind)).size === 5);
  }
  const r = rng(3), b = beachPlayer({ run: 1, err: 0.16, dig: 0.7, power: 0.3, jump: 0.3, block: 0, clever: 0, serve: 0.3, leaps: 0 }, 0, r), p = padPlayer({ speed: 1.35, think: 0.2, err: 0.06, dash: 1.7 }, 1, r);
  assert.ok(b.err < 0.2 && b.power >= 0.2); assert.ok(p.speed > 1.2 && p.think < 0.2);
  assert.ok(runnerOf(1, r).pace > runnerOf(0, r).pace);
});
test('kart drivers: all ways of driving, a wide range, and a grand prix keeps them', () => {
  const list = pickDrivers(11, rng(4)); assert.equal(new Set(list.map((d) => d.style)).size, Object.keys(STYLES).length);
  const a = createKarts({ mode: 'park', players: one, random: rng(2) }), b = createKarts({ mode: 'city', players: one, random: rng(9), crew: a.crew() });
  assert.deepEqual(b.karts.map((k) => k.mind.skill), a.karts.map((k) => k.mind.skill)); assert.equal(a.karts.filter((k) => k.pal).length, 3);
  const other = createKarts({ mode: 'park', players: one, random: rng(3) }); assert.notDeepEqual(other.karts.map((k) => k.mind.style), a.karts.map((k) => k.mind.style));
});
test('kart drivers: mistakes only where there is room, and a poor driver makes more', () => {
  const count = (skill, safe) => { const r = rng(8), m = newMind({ style: 'wild', skill }, r); let n = 0, was = 0; for (let t = 0; t < 600; t += 1 / 30) { moods(m, 1 / 30, { bend: 0, lap: 1, clock: t, safe }, r); if (m.slip > was) n++; was = m.slip; } return n; };
  assert.equal(count(0.5, false), 0); assert.ok(count(0, true) > count(1, true)); assert.ok(count(1, true) > 0);
});
test('boxing: the computer throws different punches, and a bout comes to its end', () => {
  const g = createBoxing({ mode: 'computer', players: one, random: rng(5) }), seen = new Set(); let t = 0;
  while (g.phase !== 'over' && t < 600) { g.update(1 / 30); t += 1 / 30; for (const f of g.box) if (f.who < 0 && f.plan) seen.add(f.plan); }
  assert.equal(g.phase, 'over'); assert.ok(seen.size >= 2, [...seen].join());
});
