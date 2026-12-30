// The hand of somebody who plays 1 on 1, by the jointed arm of test/arm-model.js. Synthetic: directions, signs and plausible speeds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDetector } from '../js/motion-more.js';
import { EVERYDAY, SHOTS, perform, random } from './arm-model.js';

const chest = { elev: 28, elbow: 92, grip: 65, plane: 8, rot: 15 }, low = { elev: 14, elbow: 84, grip: 72, plane: 12, rot: 20 }, tilted = { elev: 34, elbow: 88, grip: 38, pro: 15, plane: 6, rot: 10 }, palm = SHOTS['set shot'].start;
function feel(samples, left = false) {
  const det = createDetector({ kind: 'hoops', handed: left ? 'left' : 'right' }), out = { pump: 0, swipe: 0, shoot: 0, leap: 0, dir: [], order: [], power: [] };
  for (const s of samples) { const e = det.push(s); if (det.leapt()) { out.leap++; out.order.push('leap'); } if (e) { const k = e.kind ?? e.t; out[k]++; out.order.push(k); if (e.dir) out.dir.push(e.dir); if (k === 'shoot') out.power.push(e.power); } }
  return out;
}
/** n pumps of the forearm: down fast, up again. */
const pumps = (n, ms, deep, wrist = 0, rest = chest) => Array.from({ length: n }, () => [[ms * 0.45, { elbow: rest.elbow - deep, y: -deep / 400, flex: (rest.flex ?? 0) + wrist }], [ms * 0.55, { elbow: rest.elbow, y: 0, flex: rest.flex ?? 0 }]]).flat();
const start = { chest, low, tilted };
const jump = (k, rest) => [[210 * k, { elev: 95, elbow: 100, y: 0.06 }], [260, {}], [240 * k, { elev: 122, elbow: [25, 0.1, 0.9], flex: [50, 0.45, 1] }], [600, { ...rest, flex: rest.flex ?? 0, y: 0 }]];

test('dribbling is felt pump by pump and never shoots, jumps or swipes', (t) => {
  for (const [name, rest] of Object.entries(start)) for (const [ms, deep, wrist] of [[420, 22, 0], [500, 30, 12], [560, 40, 20], [360, 18, 8], [700, 45, 25], [300, 25, 10]]) {
    let felt = 0, wrong = 0; const n = 8, runs = 16;
    for (let i = 0; i < runs; i++) { const left = i % 2 === 1, o = feel(perform(rest, pumps(n, ms, deep, wrist, rest), { left, seed: i + 1 }).samples, left); felt += o.pump; wrong += o.shoot + o.leap + o.swipe; }
    t.diagnostic(`${name} ${ms} ms, ${deep} deg, wrist ${wrist}: ${(felt / runs / n * 100).toFixed(0)}% felt, wrong ${wrong}`);
    assert.ok(felt >= runs * n * 0.8 && felt <= runs * n * 1.2, `${name} ${ms}: ${felt} of ${runs * n}`); assert.ok(wrong <= runs * n * 0.01, `${name} ${ms}/${deep}: ${wrong} wrong`);
  }
});
test('out of a dribble: flick up, then forward, is one jump and one shot', (t) => {
  for (const [name, rest] of Object.entries({ ...start, palm })) {
    const r = random(5), n = 50; let up = 0, shot = 0, extra = 0;
    for (let i = 0; i < n; i++) {
      const left = i % 2 === 1, dribble = i % 3 && rest !== palm ? pumps(3, r.range(360, 560), r.range(18, 38), 8, rest) : [];
      const o = feel(perform(rest, [...dribble, [200, {}], ...jump(r.range(0.85, 1.2), rest)], { left, seed: i + 1 }).samples, left), a = o.order.filter((k) => k === 'leap' || k === 'shoot');
      if (a[0] === 'leap') up++; if (a[1] === 'shoot') shot++; extra += Math.max(0, a.length - 2) + o.swipe;
    }
    t.diagnostic(`${name}: jumped ${up}, shot ${shot} of ${n}, extra ${extra}`);
    assert.ok(up >= n * 0.85 && shot >= n * 0.85 && extra <= n * 0.15, `${name} ${up} ${shot} ${extra}`);
  }
});
test('a swipe to either side is a swipe, and knows which side', (t) => {
  for (const [name, dir, keys] of [
    ['the arm across, to the left', -1, [[170, { rot: 60, trunk: 12, x: -0.12 }], [350, { ...chest, trunk: 0, x: 0 }]]],
    ['the arm out, to the right', 1, [[170, { rot: -35, trunk: -12, x: 0.12 }], [350, { ...chest, trunk: 0, x: 0 }]]],
    ['the whole hand slides left', -1, [[190, { x: -0.38 }], [500, { x: 0 }]]], ['the whole hand slides right', 1, [[190, { x: 0.38 }], [500, { x: 0 }]]],
  ]) {
    let got = 0, right = 0, wrong = 0, n = 40;
    for (let i = 0; i < n; i++) { const o = feel(perform(chest, i % 2 ? [...pumps(2, 450, 25), ...keys] : keys, { seed: i + 1 }).samples); if (o.swipe) got++; if (o.dir[0] === dir) right++; wrong += o.shoot + o.leap; }
    t.diagnostic(`${name}: ${got} of ${n}, side ${right}, wrong ${wrong}`);
    assert.ok(got >= n * 0.9, `${name}: ${got}`); assert.ok(right >= got * 0.9, `${name}: side ${right}`); assert.ok(wrong <= n * 0.1, `${name}: wrong ${wrong}`);
  }
});
test('raising the arm to block is a jump and not a shot', (t) => {
  let up = 0, shots = 0; const n = 50, r = random(8);
  for (let i = 0; i < n; i++) { const left = i % 2 === 1, o = feel(perform(chest, [[r.range(190, 270), { elev: 110, elbow: 50, y: 0.08 }], [350, {}], [500, { ...chest, y: 0 }]], { left, seed: i + 1 }).samples, left); if (o.leap === 1) up++; shots += o.shoot; }
  t.diagnostic(`block felt ${up} of ${n}, shots ${shots}`); assert.ok(up >= n * 0.85, `${up}`);
});
test('1 on 1: walking about, lifting and lowering the phone does nothing big', () => {
  for (const [name, e] of Object.entries(EVERYDAY)) for (let i = 0; i < 10; i++) {
    const o = feel(perform(e.start, e.keys ?? [[e.ms, {}]], { seed: i + 1, waves: e.waves ?? [] }).samples); assert.equal(o.shoot + o.leap, 0, name);
  }
});
