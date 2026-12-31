import test from 'node:test';
import assert from 'node:assert/strict';
import { createDetector } from '../js/motion-more.js';
import { DARTS, EVERYDAY, PUNCHES, SHOTS, act, perform, random } from './arm-model.js';

// Basketball, darts, the bow and boxing, played by the jointed arm of test/arm-model.js. Synthetic.
const run = (det, samples) => samples.flatMap((s) => { const e = det.push(s); return e ? [{ ...e, at: s.t - 5000 }] : []; });
const middle = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];

function survey(kind, stroke, pace, n = 60) {
  const r = random(Math.round(pace * 100)), out = { hit: 0, extra: 0, kinds: {}, power: [] };
  for (let i = 0; i < n; i++) {
    const left = i % 2 === 1, { samples, hit } = act(stroke, r, { pace, left });
    const events = run(createDetector({ kind, handed: left ? 'left' : 'right' }), samples);
    const k = events.findIndex((e) => e.at > hit.from + 20 && e.at < hit.to + 90);
    if (k >= 0) { const [e] = events.splice(k, 1); out.hit++; out.power.push(e.power); out.kinds[e.punch] = (out.kinds[e.punch] ?? 0) + 1; }
    out.extra += events.length;
  }
  return { ...out, rate: out.hit / n, extra: out.extra / n, power: middle(out.power) };
}

for (const [name, stroke] of Object.entries(PUNCHES)) test(`boxing: ${name}, lazy to fast, both hands`, (t) => {
  let before = 0;
  for (const pace of [0.6, 0.8, 1.1]) {
    const s = survey('box', stroke, pace), right = (s.kinds[stroke.punch] ?? 0) / s.hit;
    t.diagnostic(`${name} at ${pace}: felt ${(100 * s.rate).toFixed(0)}%, right kind ${(100 * right).toFixed(0)}%, extra ${s.extra.toFixed(2)}, power ${s.power.toFixed(2)}`);
    assert.ok(s.rate >= 0.88, `felt ${s.rate}`); assert.ok(right >= 0.92, JSON.stringify(s.kinds)); assert.ok(s.extra <= 0.12, `extra ${s.extra}`);
    assert.ok(s.power >= before, 'faster is stronger'); before = s.power;
  }
});

test('basketball: shots are felt once, from soft to strong', (t) => {
  for (const [name, stroke] of Object.entries(SHOTS)) for (const pace of [0.8, 1.1]) {
    const s = survey('shoot', stroke, pace);
    t.diagnostic(`${name} at ${pace}: felt ${(100 * s.rate).toFixed(0)}%, extra ${s.extra.toFixed(2)}, power ${s.power.toFixed(2)}`);
    assert.ok(s.rate >= 0.85, `${name} ${pace} felt ${s.rate}`); assert.ok(s.extra <= 0.05);
  }
});

for (const kind of ['box', 'shoot', 'throw']) test(`${kind}: quiet while walking, lifting and lowering the phone`, (t) => {
  let count = 0, seconds = 0;
  for (const [name, e] of Object.entries(EVERYDAY)) {
    const r = random(name.length); let n = 0;
    for (let i = 0; i < 30; i++) {
      const keys = (e.keys ?? [[e.ms, {}]]).map(([ms, to]) => [ms * r.range(0.75, 1.3), to]);
      const { samples } = perform(e.start, keys, { left: i % 2 === 1, roll: r.range(0, 360), seed: i + 1, waves: (e.waves ?? []).map((w) => ({ ...w, size: w.size * r.range(0.6, 1.3), hz: w.hz * r.range(0.9, 1.1) })) });
      n += run(createDetector({ kind }), samples).length; seconds += samples.length / 60;
    }
    t.diagnostic(`${kind}, ${name}: ${n} false in 30`);
    count += n;
  }
  assert.ok(count <= seconds / 60, `${count} false in ${seconds.toFixed(0)} s`);
});

test('boxing: standing still in the guard blocks, a hanging arm and a punch do not', () => {
  const share = (e) => {
    const det = createDetector({ kind: 'box' }), { samples } = perform(e.start, [[4000, {}]], { waves: e.waves });
    let n = 0; for (const s of samples) { det.push(s); if (det.guard) n++; }
    return n / samples.length;
  };
  assert.ok(share(EVERYDAY['standing in guard, swaying']) > 0.85);
  assert.equal(share(EVERYDAY['walking, arm hanging']), 0);
  const det = createDetector({ kind: 'box' }), { samples, hit } = act(PUNCHES.jab, random(3));
  for (const s of samples) { det.push(s); const at = s.t - 5000; if (at > hit.handAt + 20 && at < hit.to) assert.equal(det.guard, false); }
  assert.equal(det.guard, true, 'back in the guard afterwards');
});

function dart(stroke, r, { pace = 1, left = false, release = 60, aim = null } = {}) {
  const keys = aim ? [[500, aim], [350, {}], ...stroke.keys] : stroke.keys, hit = aim ? 3 : 1;
  const { samples, strokes } = act({ ...stroke, keys }, r, { pace, left }), det = createDetector({ kind: 'dart' });
  let held = false;
  for (const s of samples) {
    const at = s.t - 5000;
    if (!held && at > 250) { det.holdStart(); held = true; }
    const e = det.push(s); if (e) return e;
    if (release !== null && at > strokes[hit].at + release) return det.holdEnd();
  }
  return null;
}
test('darts: the flick throws, and lands where the hand aimed before it', () => {
  for (const [name, stroke] of Object.entries(DARTS)) for (const pace of [0.7, 1]) {
    const r = random(7), all = Array.from({ length: 40 }, (_, i) => dart(stroke, r, { pace, left: i % 2 === 1, release: i % 4 ? r.range(-20, 200) : null }));
    assert.ok(all.filter(Boolean).length >= 38, `${name} ${pace}: ${all.filter(Boolean).length} of 40`);
    const off = all.filter(Boolean).map((e) => Math.hypot(e.x, e.y));
    assert.ok(middle(off) < 0.25, `${name} ${pace}: aim moved ${middle(off)}`);
  }
});
test('darts: a gentle flick, a push without the wrist and a slow throw after a quick pull back all count', () => {
  const start = { elev: 30, elbow: 65, grip: 0, plane: 5, rot: 0 }, ways = {
    gentle: { start, hit: 1, keys: [[320, { grip: 14 }], [260, { grip: -14, elbow: 60 }], [400, { grip: 0, elbow: 65 }]] },
    push: { start: { elev: 22, elbow: 105, grip: -40, plane: 5, rot: 0 }, hit: 1, keys: [[300, {}], [260, { elev: 60, elbow: 55, grip: -28 }], [500, { elev: 22, elbow: 105, grip: -40 }]] },
    'quick back': { start, hit: 1, keys: [[110, { grip: 26 }], [300, { grip: -20 }], [400, { grip: 0 }]] },
  };
  for (const [name, stroke] of Object.entries(ways)) for (const thumb of ['lifts', 'stays']) {
    const r = random(11), n = Array.from({ length: 40 }, (_, i) => dart(stroke, r, { left: i % 2 === 1, release: thumb === 'lifts' ? r.range(0, 250) : null })).filter(Boolean).length;
    assert.ok(n >= 34, `${name}, the thumb ${thumb}: ${n} of 40`);
  }
});
test('darts: aiming about with the button held throws nothing', () => {
  for (let i = 0; i < 12; i++) {
    const det = createDetector({ kind: 'dart' }), { samples } = perform(level, [[500, { trunk: -8 }], [500, { trunk: 7, elev: 36 }], [450, { elev: 25 }], [500, { trunk: 0, elev: 30 }]], { seed: i + 1, before: 300 });
    det.holdStart(); for (const s of samples) assert.equal(det.push(s), null); assert.equal(det.holdEnd(), null);
  }
});
test('darts: letting go without a flick throws nothing', () => {
  const det = createDetector({ kind: 'dart' }), { samples } = perform({ elev: 30, elbow: 65, grip: 0 }, [[1200, { elev: 34 }]]);
  det.holdStart(); for (const s of samples) assert.equal(det.push(s), null);
  assert.equal(det.holdEnd(), null);
  assert.equal(createDetector({ kind: 'dart' }).holdEnd(), null);
});

const level = { elev: 30, elbow: 65, grip: 0, plane: 0, rot: 0, lean: 0 }; // pointing at the screen
test('tilting a held phone moves the aim: right is right, up is up, for both hands', () => {
  for (const kind of ['dart', 'bow']) for (const left of [false, true]) {
    const at = (to) => {
      const det = createDetector({ kind }), { samples } = perform(level, [[1500, {}], [700, to]], { left, before: 300, after: 300 });
      det.holdStart(); for (const s of samples) det.push(s);
      return det.aim;
    };
    const side = left ? -1 : 1;
    assert.ok(at({ trunk: -7 }).x * side > 0.35, 'turning right');
    assert.ok(at({ trunk: 7 }).x * side < -0.35);
    assert.ok(at({ elev: 36 }).y > 0.3 && at({ elev: 24 }).y < -0.3);
    assert.ok(Math.abs(at({ trunk: -90 }).x) <= 1, 'never past the edge');
  }
});

test('the bow: hold still and it draws, tilt aims, let go shoots', () => {
  const shoot = (holdMs, moves = [[2600, {}]], waves = []) => {
    const det = createDetector({ kind: 'bow' }), { samples } = perform(level, moves, { before: 300, waves });
    det.holdStart();
    for (const s of samples) { if (s.t - 5000 > holdMs) return det.holdEnd(); assert.equal(det.push(s), null); }
    return det.holdEnd();
  };
  assert.equal(shoot(150), null, 'hardly drawn');
  const full = shoot(2000);
  assert.equal(full.draw, 1); assert.ok(full.steady > 0.8); assert.ok(Math.hypot(full.x, full.y) < 0.1, JSON.stringify(full));
  const up = shoot(2400, [[1100, {}], [500, { elev: 36 }], [1200, {}]]);
  assert.ok(up.y > 0.3 && Math.abs(up.x) < 0.2, `tilted up: ${JSON.stringify(up)}`);
  assert.ok(shoot(2000, [[2600, {}]], [{ joint: 'trunk', size: 3, hz: 2 }, { joint: 'elev', size: 3, hz: 2.3 }]).steady < full.steady - 0.2, 'a shaking hand is felt');
});

test('nonsense and gaps are harmless', () => {
  for (const kind of ['shoot', 'dart', 'bow', 'box']) {
    const det = createDetector({ kind }); det.holdStart();
    for (const s of [null, {}, { t: NaN }, { t: 1, rx: null }, { t: 2, rx: 1, ry: 1, rz: 1, gx: 0, gy: 0, gz: -9.8 }, { t: 900, rx: 1, ry: 1, rz: 1, gx: NaN }, { t: 5000, rx: 9e9, ry: 0, rz: 0, gx: 0, gy: 0, gz: -9.8 }]) det.push(s);
    det.holdEnd(); assert.equal(det.aim, null);
  }
});

test('boxing: punches thrown one after another are told apart', () => {
  const names = Object.keys(PUNCHES), n = { all: 0, right: 0, spare: 0 };
  for (let i = 0; i < 24; i++) {
    const r = random(i + 40), left = i % 2 === 1, pace = r.range(0.75, 1.15), keys = [], marks = [];
    let t = 400;
    for (let k = 0; k < 8; k++) {
      const p = PUNCHES[r.pick(names)], ms = p.keys.map((key) => key[0] / pace);
      p.keys.forEach(([, to], q) => keys.push([ms[q], to]));
      marks.push({ punch: p.punch, from: t, to: t + ms.slice(0, p.hit + 1).reduce((a, b) => a + b) + 160 });
      t += ms.reduce((a, b) => a + b) + 450; keys.push([450, {}]);
    }
    const det = createDetector({ kind: 'box', handed: left ? 'left' : 'right' }), found = [];
    for (const s of perform(PUNCHES.jab.start, keys, { left, before: 400, seed: i + 1 }).samples) { const e = det.push(s); if (e) found.push([s.t - 5000, e.punch]); }
    for (const m of marks) { n.all++; if (found.some(([at, punch]) => at >= m.from && at < m.to && punch === m.punch)) n.right++; }
    n.spare += found.filter(([at]) => !marks.some((m) => at >= m.from && at < m.to)).length;
  }
  assert.ok(n.right / n.all > 0.9, JSON.stringify(n)); assert.ok(n.spare / n.all < 0.08, JSON.stringify(n));
});

test('the bow: a jolt when the thumb goes down leaves the aim in the middle', () => {
  for (const left of [false, true]) {
    const det = createDetector({ kind: 'bow' }), { samples } = perform(level, [[60, { z: 0.03 }], [1800, {}]], { left, before: 300 });
    det.holdStart(); for (const s of samples) det.push(s);
    const shot = det.holdEnd(); assert.equal(shot.draw, 1); assert.ok(Math.hypot(shot.x, shot.y) < 0.2, `${shot.x} ${shot.y}`);
  }
});

test('pitching: over, from the side, from below and a twist are told apart, for both hands', () => {
  const start = { elev: 30, elbow: 95, grip: 40, plane: 15, rot: 0, trunk: 0, lean: 5, pro: 0, flex: 0 }, back = [700, start];
  const over = (pro) => ({ start, keys: [[480, { trunk: -15, plane: 45, elev: 95, rot: -45, elbow: 105, pro: -Math.sign(pro) * 25 }], [270, { trunk: 13, plane: 10, elev: [90, 0.2, 1], rot: 10, elbow: [32, 0.1, 0.9], pro: [pro, 0.2, 1], grip: [24, 0.2, 1] }], back] });
  const WAYS = { over: over(0), out: over(75), in: over(-65), side: { start, keys: [[480, { trunk: -30, plane: 75, elev: 70, rot: -60, elbow: 80 }], [270, { trunk: 25, plane: 15, elev: 65, rot: 40, elbow: [30, 0.1, 0.9] }], back] }, under: { start, keys: [[450, { elev: -35, elbow: 15, grip: 40 }], [330, { elev: 60, elbow: 35, grip: [60, 0.3, 0.9] }], back] } };
  for (const [way, motion] of Object.entries(WAYS)) for (const left of [false, true]) {
    let right = 0;
    for (let i = 0; i < 20; i++) { const d = createDetector({ kind: 'throw', handed: left ? 'left' : 'right' }), out = []; for (const s of act(motion, random(i + 1), { left, seed: i + 1 }).samples) { const e = d.push(s); if (e) out.push(e); } if (out.length === 1 && out[0].style === way) right++; }
    assert.ok(right >= 16, `${way}, ${left ? 'left' : 'right'}: ${right} of 20`);
  }
});
