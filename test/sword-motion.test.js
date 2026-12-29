import test from 'node:test';
import assert from 'node:assert/strict';
import { createDetector } from '../js/motion-more.js';
import { EVERYDAY, act, perform, pose, random } from './arm-model.js';

// Sword slashes and blocks, played by the jointed arm of test/arm-model.js. Synthetic, not recordings of people.
const ready = { x: 0, y: 0, z: 0, trunk: 0, lean: 5, plane: 5, elev: 25, rot: 15, elbow: 75, pro: 0, flex: 0, grip: 45 }, home = [480, ready];
const arm = (o) => ({ ...ready, ...o });
// Wind-up, slash. In the diagonal ones the blade goes from one corner, past straight ahead, to the opposite corner. The names say where the tip goes for a right-hander; a left-hander does the mirror image.
const SLASHES = {
  down: [arm({ elev: 85, elbow: 115, grip: 75 }), arm({ elev: 50, elbow: 20, grip: 20 })],
  up: [arm({ elev: 5, elbow: 15, grip: 10 }), arm({ elev: 85, elbow: 90, grip: 70 })],
  left: [arm({ trunk: -45, plane: 80, elev: 55, rot: -5, elbow: 60, grip: 25 }), arm({ trunk: 45, plane: 0, elev: 60, rot: 50, elbow: 60, grip: 25 })],
  right: [arm({ trunk: 45, plane: -15, elev: 55, rot: 70, elbow: 90, grip: 25 }), arm({ trunk: -35, plane: 75, elev: 60, rot: 0, elbow: 30, grip: 25 })],
  'down left': [arm({ trunk: -38, plane: -20, elev: 75, rot: -45, elbow: 73, flex: 29, grip: 31 }), arm({ trunk: -21, plane: 76, elev: 0, rot: 63, elbow: 52, flex: -2, grip: 17 })],
  'down right': [arm({ trunk: 45, plane: 75, elev: 85, rot: -25, elbow: 84, flex: -23, grip: 34 }), arm({ trunk: -45, plane: 81, elev: 16, rot: 40, elbow: 47, flex: -30, grip: 19 })],
  'up left': [arm({ trunk: -44, plane: 71, elev: 19, rot: 10, elbow: 44, flex: -5, grip: 10 }), arm({ trunk: 6, plane: 69, elev: 27, rot: 11, elbow: 100, flex: 9, grip: 51 })],
  'up right': [arm({ trunk: 20, plane: 85, elev: 17, rot: 5, elbow: 45, flex: 30, grip: 21 }), arm({ trunk: -5, plane: 31, elev: 41, rot: -27, elbow: 94, flex: -25, grip: 10 })],
};
const strokeOf = (name) => ({ start: ready, hit: 1, keys: [[560, SLASHES[name][0]], [300, SLASHES[name][1]], home] });
const run = (det, samples) => samples.flatMap((s) => { const e = det.push(s); return e ? [{ ...e, at: s.t - 5000 }] : []; });
/** Which way the tip of a long blade really goes, from one pose to another. */
function truth([a, b], left) {
  const tip = (j) => { const p = pose(j); return p.p.map((v, i) => v + p.top[i] * 0.8); }, p = tip(a), q = tip(b);
  return Math.atan2(q[1] - p[1], (q[0] - p[0]) * (left ? -1 : 1));
}
const off = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) * 180 / Math.PI;
const middle = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
/** When the phone starts to turn fast (300 deg/s) within the slash, from its own gyro. */
const fastAt = (samples, hit) => { const s = samples.find((x) => x.t - 5000 > hit.from && Math.hypot(x.rx, x.ry, x.rz) > 300); return s ? s.t - 5000 : hit.at; };

for (const left of [false, true]) test(`sword: eight directions, ${left ? 'left' : 'right'} hand: felt, right way, at once`, (t) => {
  const late = [], wrong = []; let extra = 0, all = 0;
  for (const name of Object.keys(SLASHES)) {
    const want = truth(SLASHES[name], left), errors = [], delays = []; let felt = 0, spare = 0, early = 0;
    for (let i = 0; i < 20; i++) {
      const r = random(i * 31 + name.length), { samples, hit } = act(strokeOf(name), r, { pace: [0.75, 1, 1.25][i % 3], left });
      const events = run(createDetector({ kind: 'sword', handed: left ? 'left' : 'right' }), samples), k = events.findIndex((e) => e.at > hit.from && e.at < hit.to + 60);
      all++;
      if (k >= 0) { const [e] = events.splice(k, 1); felt++; errors.push(off(e.dir, want)); delays.push(e.at - fastAt(samples, hit)); }
      spare += events.length; early += events.filter((e) => e.at <= hit.from).length;
    }
    late.push(...delays); extra += spare;
    const good = errors.filter((e) => e < 45).length / errors.length;
    t.diagnostic(`${name} (${(want * 57.3).toFixed(0)}): felt ${felt}/20, off by ${middle(errors)?.toFixed(0)} deg, within 45: ${(100 * good).toFixed(0)}%, ${middle(delays)?.toFixed(0)} ms (worst ${Math.max(...delays).toFixed(0)}), extra ${spare}, ${early} of them winding up`);
    if (felt < 18 || good < 0.8 || middle(delays) >= 80) wrong.push(name);
  }
  t.diagnostic(`middle delay ${middle(late).toFixed(0)} ms, extra slashes ${extra} in ${all}`);
  assert.deepEqual(wrong, []); assert.ok(extra / all < 0.08, `extra ${extra} of ${all}`);
});

test('sword: coming back is not a slash, left-right-left is three', (t) => {
  let singles = 0, combos = 0;
  for (let i = 0; i < 20; i++) {
    const r = random(i + 5), left = i % 2 === 1, det = () => createDetector({ kind: 'sword', handed: left ? 'left' : 'right' });
    if (run(det(), act(strokeOf(i % 4 < 2 ? 'left' : 'down'), r, { pace: r.range(0.8, 1.2), left }).samples).length === 1) singles++;
    const [a, b] = SLASHES.left, keys = [[560, a], [300, b], [40, {}], [300, a], [40, {}], [300, b], home];
    const ways = run(det(), act({ start: ready, hit: 1, keys }, r, { pace: r.range(0.85, 1.2), left }).samples).map((e) => (Math.cos(e.dir) * (left ? -1 : 1) < 0 ? 'L' : 'R')).join('');
    if (ways === 'LRL') combos++; else t.diagnostic(ways);
  }
  t.diagnostic(`one slash: ${singles}/20 once; left-right-left: ${combos}/20`);
  assert.ok(singles >= 18, `${singles}`); assert.ok(combos >= 17, `${combos}`);
});

test('sword: still across the body blocks, with the right direction; pointing ahead does not', (t) => {
  const level = arm({ elev: 60, elbow: 80, rot: 70, plane: 5, grip: 10 }), upright = arm({ elev: 20, elbow: 90, grip: 88 });
  for (const left of [false, true]) {
    const det = createDetector({ kind: 'sword', handed: left ? 'left' : 'right' }), seen = [], { samples } = perform(ready, [[500, {}], [350, level], [900, {}], [350, upright], [900, {}], [350, ready], [600, {}]], { left });
    for (const s of samples) { det.push(s); seen.push([s.t - 5000, det.blade]); }
    const at = (ms) => seen.find(([x]) => x >= ms)[1], line = (b) => Math.min(off(Math.atan2(b.y, b.x), 0), off(Math.atan2(b.y, b.x), Math.PI));
    for (const ms of [900, 2200, 3500, 4850]) t.diagnostic(`${ms}: ${JSON.stringify(at(ms))}`);
    assert.equal(at(900).on, false, 'pointing ahead'); assert.equal(at(2200).on, true, 'flat'); assert.ok(line(at(2200)) < 35, `flat is ${line(at(2200))}`);
    assert.equal(at(3500).on, true, 'upright'); assert.ok(line(at(3500)) > 55, `upright is ${line(at(3500))}`); assert.equal(at(4850).on, false, 'ahead again');
    const first = seen.find(([x, b]) => x > 1450 && b.on)[0]; assert.ok(first < 1800, `block after ${first - 1450} ms`);
  }
});

test('sword: quiet while walking, lifting and lowering the phone; nonsense is harmless', (t) => {
  let count = 0, seconds = 0;
  for (const [name, e] of Object.entries(EVERYDAY)) for (let i = 0; i < 8; i++) {
    const { samples } = perform(e.start, e.keys ?? [[e.ms, {}]], { left: i % 2 === 1, roll: i * 45, seed: i + 1, waves: e.waves ?? [] });
    const n = run(createDetector({ kind: 'sword' }), samples).length; count += n; seconds += samples.length / 60; if (n) t.diagnostic(`${name}: ${n}`);
  }
  assert.ok(count <= seconds / 30, `${count} in ${seconds}`);
  const det = createDetector({ kind: 'sword' });
  for (const s of [null, {}, { t: 1, rx: null }, { t: 2, rx: 1, ry: 1, rz: 1, gx: 0, gy: 0, gz: -9.8 }, { t: 900, rx: 1, ry: 1, rz: 1, gx: NaN }, { t: 5000, rx: 9e9, ry: 0, rz: 0, gx: 0, gy: 0, gz: -9.8 }]) det.push(s);
  assert.ok(Object.values(det.blade).every((v) => typeof v === 'boolean' || Number.isFinite(v)));
});
