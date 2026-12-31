// Nobody ever leaves the map: in every game with somebody to move, people push in every direction, jump and flick without a plan, and stay where the ground is.
// The park has the same test in plaza.test.js and playground.test.js, air hockey in airhockey.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createKarts } from '../js/sports/kart-core.js';
import { MODES as TRACKS } from '../js/sports/kart-tracks.js';
import { createSnow, slopeOf, MODES as SLOPES, GEAR, SOFT } from '../js/sports/snow-core.js';
import { createWake, SEA } from '../js/sports/wake-core.js';
import { createParty, WIDE, DEEP } from '../js/sports/party-core.js';
import { createTower, SIDE } from '../js/sports/tower-core.js';
import { createRace } from '../js/sports/race-core.js';
import { createDash, MODES as STREETS } from '../js/sports/dash-core.js';
import { createFight } from '../js/sports/sword-fight-core.js';
import { createBasketball } from '../js/sports/basketball-core.js';
import { rng } from '../js/scene-util.js';

const people = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, color: '#ff5a36', avatar: {}, handed: 'right', connected: true }));
const WAYS = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];

for (const { id: mode, way = 'race' } of [...TRACKS, { id: 'moon', way: 'battle' }]) test(`karts on ${mode}, ${way}: hard left, hard right and zigzag, never past the fence`, () => {
  const g = createKarts({ mode, way, players: people(4), random: rng(5) }); for (const p of g.players) g.input(p.id, { t: 'button', id: 'done' });
  for (let i = 0; i < 30 * 70 && g.phase !== 'over'; i++) {
    g.players.forEach((p, j) => { g.input(p.id, { t: 'steer', x: [-1, 1, Math.sign(Math.sin(i / 25)), Math.sign(Math.sin(i / 90))][j] }); if (i % 40 === j * 9) g.input(p.id, { t: 'button', id: j % 2 ? 'item' : 'drift' }); });
    g.update(1 / 30); if (g.phase !== 'race') continue;
    for (const k of g.karts) { const limit = g.track.at(k.s).w + g.track.verge + g.track.cutRoom(k.s, k.off); assert.ok(Math.abs(k.off) < limit + 0.2 && Number.isFinite(k.x + k.y + k.z), `kart ${k.i} is ${k.off} beside the road, the fence stands at ${limit}`); assert.ok(k.y > g.track.at(k.s).y - 12, 'far under the road'); }
  }
});

for (const { id: mode } of SLOPES) for (const gear of GEAR) test(`snow on ${mode}, ${gear}: never beside the slope, never in the snow, never inside a ramp`, () => {
  const g = createSnow({ mode, gear, players: people(6), random: rng(2) }); let n = 0, side = 0;
  for (let i = 0; i < 60 * 150 && g.phase !== 'over'; i++) {
    if (i % 17 === 0) n++; g.players.forEach((p, j) => g.input(p.id, { t: 'steer', x: [-1, 1, Math.sign(Math.sin(i / 30)), Math.sign(Math.sin(i / 70)), 0, Math.sin(i / 50)][j], k: j % 2 ? n : 0, f: j % 3 ? n : 0 })); g.left = -1; g.update(1 / 60);
    for (const r of g.runners) {
      assert.ok(Math.abs(r.x - g.course.mid(r.z)) <= g.course.width(r.z) + SOFT && r.z < g.course.flag + 80, `${r.x} ${r.z}`); assert.ok(r.y > g.course.ground(r.x, r.z) - 0.6, 'under the snow'); if (r.did & 256) side++;
    }
  }
  if (gear === 'board') assert.ok(side > 0, 'somebody met the side of a ramp');
});

for (const { id: mode } of SLOPES) test(`ramps on ${mode}: up the front they fly, from the side it is a wall that costs speed`, () => {
  const { jumps } = slopeOf(mode, 'board'), long = (n) => jumps[n].len;
  jumps.forEach((_, n) => {
    const at = (x, z, dir) => { const g = createSnow({ mode, players: people(1), random: rng(1) }); while (g.phase !== 'race') g.update(1 / 60); const r = g.runners[0], j = g.course.jumps[n]; g.runners.slice(1).forEach((o) => { o.z = -30; }); Object.assign(r, { x: g.course.rampX(j, j.z + z) + x * (j.w / 2), z: j.z + z, dir: dir + Math.atan(g.course.turn(j.z + z)), v: 20, vy: 0, air: 0, safe: 9 }); r.y = g.course.ground(r.x, r.z); return { g, r, j }; };
    const up = at(0, -3, 0); let most = 0; for (let i = 0; i < 60; i++) { up.g.update(1 / 60); most = Math.max(most, up.r.y - up.g.course.snow(up.r.x, up.r.z)); } assert.ok(most > up.j.h * 0.9, `ramp ${n}: only ${most} high`);
    for (const s of [-1, 1]) { const { g, r, j } = at(s * 1.35, 0.45 * long(n), -s * 0.7); let met = false, slow = r.v;
      for (let i = 0; i < 24; i++) { g.input('p0', { t: 'steer', x: -s, k: 0, f: 0 }); g.update(1 / 60); met ||= Boolean(r.did & 256); slow = Math.min(slow, r.v); if (r.z > j.z && r.z < j.z + j.len) assert.ok(Math.abs(r.x - g.course.rampX(j, r.z)) >= j.w / 2, `ramp ${n}: inside it`); }
      assert.ok(met && slow < 16, `ramp ${n}, side ${s}: ${met} ${slow}`); }
  });
});

test('wakeboard: the rope keeps everybody behind the boat, whatever they do', () => {
  const g = createWake({ mode: 'wake', players: people(4), random: rng(7) });
  for (let i = 0; i < 60 * 100 && g.phase !== 'over'; i++) { g.players.forEach((p, j) => g.input(p.id, { t: 'steer', x: [-1, 1, Math.sign(Math.sin(i / 40)), Math.sin(i / 90)][j], f: Math.floor(i / 21) })); g.update(1 / 60); for (const r of g.runners) assert.ok(Math.abs(r.o) <= SEA.edge && Number.isFinite(r.y) && r.y > -3, `${r.o} ${r.y}`); }
  assert.equal(g.phase, 'over');
});

/** Runs with everybody pushing a way of their own, and tells what they did. */
function runs(g, seconds, each) {
  for (let i = 0, k = 0; i < 60 * seconds && g.phase !== 'over'; i++) { if (i % 25 === 0) k++; g.players.forEach((p, j) => { const [x, y] = WAYS[(j + Math.floor(i / 600)) % 8]; g.input(p.id, { t: 'run', x, y, j: j % 2 > 0 && i % 25 < 9, k: j % 2 ? k : 0, u: 0 }); }); g.update(1 / 60); each(g); }
}
/** Falling into the sea is part of the game; staying there is not. */
const comeBack = (g, most) => { const lost = new Map(); return () => { for (const r of g.runners) { const n = r.out > 0 ? (lost.get(r) ?? 0) + 1 / 60 : 0; lost.set(r, n); assert.ok(n < most, `runner ${r.i} is gone for ${n} seconds`); assert.ok(Number.isFinite(r.x + r.y + r.z)); } }; };

for (const mode of ['coins', 'tag', 'potato']) test(`party, ${mode}: nobody gets off the roof`, () => {
  runs(createParty({ mode, players: people(8), random: rng(4) }), 70, (g) => { for (const r of g.runners) assert.ok(Math.abs(r.x) <= WIDE && Math.abs(r.z) <= DEEP && r.y > -0.5, `${r.x} ${r.y} ${r.z}`); });
});
test('tower: nobody gets past the walls', () => { runs(createTower({ mode: 'tower', players: people(8), random: rng(4) }), 70, (g) => { for (const r of g.runners) assert.ok(Math.abs(r.x) <= SIDE + 0.5 && Math.abs(r.z) < 2, `${r.x} ${r.z}`); }); });
for (const mode of ['pier', 'night']) test(`obstacle race, ${mode}: whoever falls off the pier is back at once`, () => { const g = createRace({ mode, players: people(8), random: rng(4) }), back = comeBack(g, 2.5); runs(g, 60, () => { back(); for (const r of g.runners) assert.ok(Math.abs(r.x) < 14 && r.z > -16, `${r.x} ${r.z}`); }); });
for (const { id: mode } of STREETS) test(`team dash, ${mode}: nobody leaves the street for long`, () => { const g = createDash({ mode, players: people(4), random: rng(4) }), back = comeBack(g, 9); runs(g, 60, () => { back(); for (const r of g.runners) assert.ok(Math.abs(r.z) < 1e4 && Math.abs(r.x) < 4, `${r.x}`); }); });

test('sword fight: nobody goes past the edge of the arena', () => {
  for (const n of [1, 2, 4]) { const g = createFight({ players: people(n), random: rng(3) }),  dirs = [0, 1.57, 3.14, -1.57];
    for (let i = 0; i < 60 * 90 && g.phase !== 'over'; i++) { if (i % 20 === 0) g.players.forEach((p, j) => g.input(p.id, { t: 'sword', dir: dirs[(i / 20 + j) % 4], speed: 1, power: 1 })); g.update(1 / 60); for (const m of g.men) assert.ok(Math.abs(m.x) <= 7.3 && Number.isFinite(m.x), `${m.x}`); } }
});
test('basketball: everybody stays around the court', () => {
  for (const mode of ['one', 'two']) { const g = createBasketball({ mode, jump: true, players: people(mode === 'one' ? 2 : 4), random: rng(6) });
    for (let i = 0; i < 60 * 80 && g.phase !== 'over'; i++) { if (i % 9 === 0) g.players.forEach((p, j) => g.input(p.id, [{ t: 'hoops', kind: 'pump' }, { t: 'hoops', kind: 'swipe', dir: j % 2 ? 1 : -1 }, { t: 'leap' }, { t: 'shoot', power: 0.6, aim: 0 }][(i / 9 + j) % 7] ?? { t: 'hoops', kind: 'pump' })); g.update(1 / 60); for (const b of g.bodies) assert.ok(Math.abs(b.x) <= 7.6 && b.z >= -0.8 && b.z <= 11, `${b.x} ${b.z}`); } }
});
