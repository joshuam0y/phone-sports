// Frisbee: the flick on the phone, how a disc flies, and both games from start to end with one to eight people.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createFrisbee, flyAt, HOLES, lineFrom, reachOf, tiltFor, holesFor, MOST } from '../js/sports/frisbee-core.js';
import { createDetector } from '../js/motion-more.js';
import { cleanInput } from '../js/arcade.js';
import { rng } from '../js/scene-util.js';
import { EVERYDAY, perform, random } from './arm-model.js';

const people = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, color: '#ff5a36', connected: true, avatar: {} })), DT = 1 / 60;

// ---------- the phone ----------
// Lying flat along the forearm, screen up. `rot` swings the forearm round the upright upper arm, `pro` tips the phone over.
const flat = { elev: 12, elbow: 82, grip: 0, rot: 15, plane: 5, lean: 3 };
const THROWS = {
  backhand: [[380, { rot: 65, trunk: 12, flex: 25 }], [230, { rot: -15, trunk: -12, elbow: 60, flex: [-25, 0.3, 1] }], [600, flat]],
  'small wrist flick': [[260, { flex: 28, rot: 35 }], [170, { flex: -28, rot: 5 }], [500, flat]],
  forehand: [[380, { rot: -35, trunk: -15, flex: -25 }], [220, { rot: 45, trunk: 12, flex: [25, 0.3, 1] }], [600, flat]],
  'without drawing back': [[190, { rot: -45, trunk: -15, flex: -30 }], [600, flat]],
};
const listen = (samples, options = {}) => { const d = createDetector({ kind: 'disc', sport: 'frisbee', handed: 'right', strength: 1, ...options }); return samples.map((s) => d.push(s)).filter(Boolean); };
for (const [name, keys] of Object.entries(THROWS)) for (const left of [false, true]) test(`disc: a ${name}${left ? ', left hand' : ''} is one throw`, () => {
  const r = random(name.length + (left ? 50 : 0)); let good = 0;
  for (let k = 0; k < 30; k++) { const pace = r.range(0.85, 1.25), out = listen(perform(flat, keys.map(([ms, to]) => [ms / pace, to]), { left, roll: 0, seed: k + 1 }).samples); if (out.length === 1 && out[0].t === 'disc' && out[0].power > 0.2) good++; }
  assert.ok(good >= 28, `${good} of 30`);
});
test('disc: tipped to a side before the flick, it bends to that side; flat it goes straight', () => {
  for (const left of [false, true]) for (const [lean, low, high] of [[-28, -1, -0.45], [0, -0.3, 0.3], [28, 0.45, 1]]) {
    // roll tips the right edge of the phone; the model mirrors it for a left hand
    const out = listen(perform(flat, THROWS.backhand, { left, roll: left ? -lean : lean, seed: 4 }).samples), x = out[0]?.x; assert.equal(out.length, 1);
    test.seen ??= []; test.seen.push([left, lean, x]); assert.ok(x !== undefined && Math.abs(x) >= 0 && ((x >= low && x <= high) || (-x >= low && -x <= high)), `${left} ${lean}: ${x}`);
  }
});
test('disc: right edge down is positive', () => {
  const d = createDetector({ kind: 'disc', handed: 'right' }), a = 25 * Math.PI / 180; // iPhone flat, face up: z is -9.8; right edge down: gravity pulls toward +x
  for (let t = 0; t < 1000; t += 16) assert.equal(d.push({ t, rx: 0, ry: 0, rz: 0, gx: 9.81 * Math.sin(a), gy: 0, gz: -9.81 * Math.cos(a) }), null);
  assert.ok(d.point.x > 0.5, `${d.point.x}`);
});
test('disc: holding, tilting to aim, walking and picking it up throw nothing', () => {
  const r = random(9), still = { 'holding it': { waves: [{ joint: 'rot', size: 4, hz: 0.6 }, { joint: 'elev', size: 3, hz: 0.8 }] }, 'tilting to aim': { waves: [{ joint: 'pro', size: 32, hz: 0.6 }, { joint: 'rot', size: 5, hz: 0.4 }] }, 'looking for the line': { waves: [{ joint: 'pro', size: 25, hz: 0.9 }, { joint: 'trunk', size: 12, hz: 0.4 }] } };
  for (const [name, o] of Object.entries(still)) for (let k = 0; k < 8; k++) assert.equal(listen(perform(flat, [[8000, {}]], { ...o, roll: 0, seed: k + 1 }).samples).length, 0, name);
  for (const [name, e] of Object.entries(EVERYDAY)) for (let k = 0; k < 6; k++) assert.equal(listen(perform(e.start, e.keys ?? [[e.ms, {}]], { waves: e.waves ?? [], roll: r.range(0, 360), seed: k + 1 }).samples).length, 0, name);
});
test('disc: the big screen takes only what it knows', () => {
  assert.deepEqual(cleanInput({ t: 'disc', seq: 1, power: 4, x: -3, evil: 1 }, ['disc']), { t: 'disc', power: 1.1, x: -1 });
  assert.equal(cleanInput({ t: 'disc', power: 1, x: 0 }, ['racket']), null); assert.equal(cleanInput({ t: 'aim', on: true, x: 0.4, y: 0 }, ['disc']).x, 0.4);
});

// ---------- the flight and the course ----------
test('frisbee: a disc bends to the side it was tilted to, and the wind pushes', () => {
  const line = { x: 0, z: 0, face: 0, range: 60 }; assert.ok(flyAt(line, 0.5, 0, 1).x > 10); assert.ok(flyAt(line, -0.5, 0, 1).x < -10); assert.ok(Math.abs(flyAt(line, 0, 0, 1).x) < 1e-9); assert.ok(flyAt(line, 0, 1, 1).x > 2);
  assert.ok(flyAt(line, 0, 0, 0.5).y > 2); assert.ok(Math.abs(reachOf(0.4) - reachOf(0.9)) < 0.05, 'any normal flick goes as far'); assert.ok(reachOf(0.05) < 0.75);
});
test('frisbee: from every tee and from anywhere there is a tilt that misses the trees and gets there', () => {
  for (const hole of HOLES) for (const [x, z] of [[-4, 0], [0, 0], [4, 0], [-9, 20], [8, 24]]) {
    const line = lineFrom(x, z, hole), tilt = tiltFor(line, hole, 0), p = {}; assert.ok(Math.abs(tilt) < 0.98, `${hole.name} ${tilt}`);
    if (z === 0) for (let s = 0; s <= 1; s += 0.02) { flyAt(line, tilt, 0, s, p); for (const [tx, tz, r] of hole.trees) assert.ok(Math.hypot(p.x - tx, p.z - tz) > r, `${hole.name} from ${x}: tree at ${s.toFixed(2)}`); }
    if (line.d < 62) { flyAt(line, tilt, 0, 1, p); assert.ok(Math.hypot(p.x - hole.basket[0], p.z - hole.basket[1]) < 1.6, `${hole.name} ends ${p.x},${p.z}`); }
  }
});
/** skill: how close to the right tilt. */
function play(mode, n, seed, skill, drop = () => {}) {
  const r = rng(seed), g = createFrisbee({ mode, players: people(n), random: r }); let t = 0; const wait = Array(n).fill(0); let longest = 0;
  for (; g.phase !== 'over' && t < 900; t += DT) {
    drop(g, t);
    g.players.forEach((p, i) => {
      if (!g.ready(p)) { p.think = 0; if (g.phase === 'play' && !p.holed) longest = Math.max(longest, wait[i] += DT); return; } wait[i] = 0;
      if ((p.think = (p.think ?? 0) + DT) < 1.6 + (i % 3) * 0.4) return; p.think = 0;
      const want = mode === 'course' ? tiltFor(p.line, HOLES[g.stage], g.wind) : aim(g, p); g.input(p.id, { t: 'disc', power: 0.45 + r() * 0.4, x: skill * want + (r() - 0.5) * 0.35 * (1.3 - skill) });
    });
    g.update(DT);
  }
  assert.equal(g.phase, 'over'); return { g, t, longest };
}
function aim(g, p) { const f = g.frame().rings, to = f[p.id.charCodeAt(1) % f.length]; if (!to) return 0; const a = to[3] / Math.cos(p.line.face); return (to[2] - p.line.x - Math.tan(p.line.face) * to[3]) / (0.42 * a * a / p.line.range); }
for (const n of [1, 2, 5, 8]) test(`frisbee rings with ${n}: over in two minutes, and aiming pays`, () => {
  const good = play('rings', n, n + 3, 1), bad = play('rings', n, n + 3, 0), sum = (x) => x.g.players.reduce((a, p) => a + p.score, 0) / n;
  console.log('frisbee rings', n, Math.round(good.t), 's', Math.round(sum(good)), 'against', Math.round(sum(bad))); assert.ok(good.t > 80 && good.t < 125, `${good.t}`); assert.ok(sum(good) > sum(bad) * 1.25 && sum(bad) > 30); assert.ok(good.g.rings.length <= 9);
});
for (const n of [1, 2, 5, 8]) test(`frisbee course with ${n}: everybody at once, in a few throws`, () => {
  const good = play('course', n, n + 5, 1), bad = play('course', n, n + 5, 0), mean = (x) => x.g.players.reduce((a, p) => a + p.score, 0) / n;
  console.log('frisbee course', n, Math.round(good.t), 's', mean(good).toFixed(1), 'and', Math.round(bad.t), 's', mean(bad).toFixed(1), 'par', good.g.par());
  assert.ok(good.t < 240 && bad.t < 300, `${good.t} ${bad.t}`); assert.ok(mean(good) < mean(bad)); assert.ok(mean(good) <= good.g.par() + 2); assert.ok(mean(bad) <= holesFor(n) * (MOST + 1)); assert.equal(good.g.result().rows.length, n); assert.ok(good.longest < 12, `waits ${good.longest}`);
});
test('frisbee: somebody who leaves or never throws does not hold the others up', () => {
  const { g, t } = play('course', 3, 8, 1, (m, s) => { if (s > 3 && s < 3.1) m.setConnected('p1', false); }); assert.ok(t < 240); assert.equal(g.result().rows.length, 3);
  const alone = createFrisbee({ mode: 'course', players: people(1), random: rng(4) }); let s = 0; for (; alone.phase !== 'over' && s < 900; s += DT) alone.update(DT); assert.ok(s < 500, `${s}`);
});
test('frisbee: two rings in one throw count double, the pond gives the disc back at the shore', () => {
  const g = createFrisbee({ mode: 'rings', players: people(1), random: rng(1) }); while (g.phase !== 'play') g.update(DT); g.update(DT);
  g.rings = [{ id: 90, row: 0, kind: 0, x: 0, z: 12, r: 1.4, amp: 0, pace: 1, phase: 0, born: 0 }, { id: 91, row: 1, kind: 1, x: 0, z: 17, r: 1.1, amp: 0, pace: 1, phase: 0, born: 0 }]; g.input('p0', { t: 'disc', power: 0.6, x: 0 }); for (let i = 0; i < 120; i++) g.update(DT); assert.equal(g.players[0].score, 10 + 40);
  const c = createFrisbee({ mode: 'course', players: people(1), random: rng(1) }); c.stage = 2; while (c.phase !== 'play') c.update(DT); const p = c.players[0]; p.card[2] = 0; const [px, pz, rx, rz] = HOLES[2].pond;
  p.line = lineFrom(0, 0, HOLES[2]); c.input('p0', { t: 'disc', power: 0.05, x: 0 }); while (p.on === 2) c.update(DT); assert.ok(c.events.some((e) => e[1] === 'splash')); assert.ok(((p.disc.at.x - px) / rx) ** 2 + ((p.disc.at.z - pz) / rz) ** 2 >= 1); assert.equal(p.score, 1);
});
