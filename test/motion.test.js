import test from 'node:test';
import assert from 'node:assert/strict';
import { MotionDetector, IOS_GRAVITY_SIGN } from '../js/motion.js';

// Everything here is SYNTHETIC: rigid-body arm motion with invented speeds, not recordings of people.
// It proves the maths, the signs and the logic, not that the thresholds suit real players.

// ---------- synthetic arm ----------
// World: x = player's right, y = up, -z = toward the screen. Strokes are written for a right-hander
// and mirrored for a left-hander. The phone's long axis starts at `u`.
const D = Math.PI / 180;
const add = (a, b, k = 1) => [a[0] + k * b[0], a[1] + k * b[1], a[2] + k * b[2]];
const mul = (v, k) => v.map((x) => x * k);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (v) => Math.hypot(...v);
const unit = (v) => mul(v, 1 / len(v));
// Rotate v by the rotation vector w (radians).
function turn(v, w) {
  const a = len(w);
  if (a < 1e-12) return v;
  const k = mul(w, 1 / a), c = Math.cos(a);
  return add(add(mul(v, c), cross(k, v), Math.sin(a)), k, dot(k, v) * (1 - c));
}
const elevated = (deg, azimuth = 0) => // azimuth: positive = to the right
  [Math.cos(deg * D) * Math.sin(azimuth * D), Math.sin(deg * D), -Math.cos(deg * D) * Math.cos(azimuth * D)];

function random(seed) {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) | 0;
    let r = Math.imul(s ^ (s >>> 15), 1 | s);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next, range: (a, b) => a + (b - a) * next(), pick: (a) => a[Math.floor(next() * a.length)],
    gauss: () => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next()),
  };
}

// Speed profile: rises to 1 at `s`, falls to 0 at 1. Its area is 0.5.
const bell = (x, s) => (x <= 0 || x >= 1 ? 0 : x < s ? Math.sin(Math.PI / 2 * x / s) ** 2 : Math.cos(Math.PI / 2 * (x - s) / (1 - s)) ** 2);

// A performance is a list of overlapping joint rotations about world axes, plus forearm twists.
class Arm {
  constructor(u = elevated(35)) { this.u = this.now = unit(u); this.t = 0; this.moves = []; this.strokes = []; }
  wait(ms) { this.t += ms; return this; }
  // Turn `deg` about `axis`, reaching `peak` deg/s.
  move(axis, deg, peak, { skew = 0.5, twist = 0, overlap = 0 } = {}) {
    const ms = 2000 * deg / peak;
    this.t -= Math.min(overlap, ms * 0.3);
    const m = { from: this.t, ms, axis: unit(axis), peak, skew, twist: twist * 2000 / ms };
    this.moves.push(m);
    this.t += ms;
    this.now = turn(this.now, mul(m.axis, deg * D)); // near enough: overlapping moves blend a little
    return m;
  }
  // Turn the long axis to point along `target` by the shortest way.
  aim(target, peak, options) {
    const axis = cross(this.now, target), deg = Math.atan2(len(axis), dot(this.now, target)) / D;
    return deg > 3 ? this.move(axis, deg, peak, options) : null;
  }
  wave(axis, deg, hz, ms, phase = 0, twist = 0) {
    this.moves.push({ from: this.t, ms, axis: unit(axis), wave: deg * 2 * Math.PI * hz, hz, phase, twist });
    return this;
  }
  strike(axis, deg, peak, info, options) {
    const m = this.move(axis, deg, peak, options);
    this.strokes.push({ ...info, from: m.from, to: m.from + m.ms });
    return this;
  }
}

const STEP = 2; // ms per simulated frame

// Rotate v in place by the rotation vector w (radians): exact, and without garbage.
function spinBy(v, w) {
  const a2 = w[0] * w[0] + w[1] * w[1] + w[2] * w[2];
  if (a2 < 1e-20) return;
  const a = Math.sqrt(a2), c = Math.cos(a), s = Math.sin(a) / a;
  const k = (w[0] * v[0] + w[1] * v[1] + w[2] * v[2]) * (1 - c) / a2;
  const [x, y, z] = v;
  v[0] = x * c + (w[1] * z - w[2] * y) * s + w[0] * k;
  v[1] = y * c + (w[2] * x - w[0] * z) * s + w[1] * k;
  v[2] = z * c + (w[0] * y - w[1] * x) * s + w[2] * k;
}

// opt: hz, roll (grip), left, noise, jitter, drop, nulls, bob (walking bounce, m/s^2), seed
function record(arm, opt = {}) {
  const { hz = 60, roll = 0, left = false, noise = 1.2, accNoise = 0.15, jitter = 0.05, drop = 0, nulls = 0, bob = 0, seed = 1 } = opt;
  const r = random(seed ^ 0x5bd1e995);
  const vec = (v) => (left ? [-v[0], v[1], v[2]] : v);
  let y = unit(vec(arm.u));
  let x = unit(cross(y, Math.abs(y[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0]));
  x = turn(x, mul(y, roll * D));
  const limb = mul(unit(add(y, [0, -0.6, 0])), 0.55); // shoulder to hand; turns with part of the stroke
  const frames = [];
  const end = arm.t + 300, hand = left ? -1 : 1;
  const w = [0, 0, 0], step = [0, 0, 0], part = [0, 0, 0];
  for (let ms = 0; ms < end; ms += STEP) {
    let tw = 0;
    w[0] = w[1] = w[2] = 0;
    for (const m of arm.moves) {
      const at = ms - m.from;
      if (at < 0 || at > m.ms) continue;
      let v, k;
      if (m.wave) {
        k = Math.cos(2 * Math.PI * m.hz * at / 1000 + m.phase) * Math.min(1, at / 200, (m.ms - at) / 200);
        v = m.wave * k;
      } else {
        k = bell(at / m.ms, m.skew);
        v = m.peak * k;
      }
      tw += m.twist * k * hand;
      w[0] += m.axis[0] * v; w[1] += m.axis[1] * v * hand; w[2] += m.axis[2] * v * hand; // a mirrored turn
    }
    const total = add(w, y, tw);
    frames.push({ x: [...x], y: [...y], w: total, p: add(limb, y, 0.09), rate: len(cross(total, y)), whole: len(total) });
    for (let i = 0; i < 3; i++) { step[i] = total[i] * D * STEP / 1000; part[i] = w[i] * 0.55 * D * STEP / 1000; }
    spinBy(x, step); spinBy(y, step); spinBy(limb, part);
  }
  const samples = [];
  const bias = [0, 1, 2].map(() => r.range(-0.5, 0.5));
  for (let at = 5 + r.range(0, 1000 / hz); at < end - 5; at += 1000 / hz * (1 + jitter * (r.next() * 2 - 1))) {
    if (r.next() < drop) continue;
    const i = Math.floor(at / STEP), f = frames[i];
    const acc = add(add(frames[i + 2].p, f.p, -2), frames[i - 2].p).map((c) => c / (2 * STEP / 1000) ** 2);
    acc[1] += 9.81 + bob * Math.sin(at / 1000 * 4 * Math.PI);
    const s = { t: 5000 + at };
    [f.x, f.y, cross(f.x, f.y)].forEach((axis, k) => {
      s['r' + 'xyz'[k]] = dot(f.w, axis) + bias[k] + noise * r.gauss();
      s['g' + 'xyz'[k]] = IOS_GRAVITY_SIGN * dot(acc, axis) + accNoise * r.gauss();
    });
    if (r.next() < nulls) s.rx = s.ry = s.rz = null;
    samples.push(s);
  }
  const strokes = arm.strokes.map((s) => {
    let top = Math.floor(s.from / STEP);
    for (let i = top; i < s.to / STEP; i++) if (frames[i].rate > frames[top].rate) top = i;
    return { ...s, at: top * STEP, peak: frames[top].rate, whole: frames[top].whole };
  });
  // fastest the long axis truly turned between two moments
  const fastest = (from, to) => frames.slice(Math.max(0, Math.floor(from / STEP)), Math.ceil(to / STEP)).reduce((best, f) => Math.max(best, f.rate), 0);
  return { samples, strokes, fastest };
}

// ---------- strokes, right-handed ----------
const UP = [0, 1, 0], DOWN = [0, -1, 0], RIGHT = [1, 0, 0], LEFT = [-1, 0, 0];
const tilt = (deg) => [0, Math.cos(deg * D), Math.sin(deg * D)]; // a forehand path rising by deg
// Each stroke: where the wind-up points the racket, and the axis of the hit. Drives start with the
// racket head low and slices with it high, as they are taught.
const STROKES = {
  forehand: (r) => ({ side: 'fore', axis: tilt(r.range(0, 30)), wind: [55, 110], height: [-15, 20], twist: -20 }),
  backhand: (r) => ({ side: 'back', axis: mul(tilt(r.range(0, 30)), -1), wind: [-110, -55], height: [-15, 20], twist: 20 }),
  slice: (r) => (r.next() < 0.5
    ? { side: 'fore', axis: tilt(-r.range(15, 35)), wind: [55, 90], height: [10, 30], twist: 20 }
    : { side: 'back', axis: mul(tilt(-r.range(15, 35)), -1), wind: [-90, -55], height: [10, 30], twist: -20 }),
  overhead: (r) => ({ side: 'over', axis: [-1, r.range(-0.3, 0.3), 0], over: [80, 125], twist: -60 }),
  liftFore: (r) => ({ side: 'fore', axis: [1, r.range(0.35, 0.7), 0], under: [80, 120], twist: 0 }),
  liftBack: (r) => ({ side: 'back', axis: [1, -r.range(0.35, 0.7), 0], under: [80, 120], twist: 0 }),
};

// Ready, wind-up, optional pause, hit, follow-through, return to ready.
function stroke(arm, name, peak, r, { pause = 0, small = false } = {}) {
  const s = STROKES[name](r), ready = arm.now;
  const windPeak = small ? peak * r.range(0.4, 0.65) : Math.min(450, Math.max(100, peak * r.range(0.3, 0.5)));
  const skew = r.range(0.4, 0.6);
  let wind;
  if (s.wind) {
    const m = arm.aim(elevated(r.range(...s.height), r.range(...s.wind) * (small ? 0.4 : 1)), windPeak, { skew });
    wind = m.ms * m.peak / 2000;
  } else {
    wind = small ? r.range(35, 60) : r.range(...(s.over ?? s.under));
    arm.move(s.over ? RIGHT : LEFT, wind, windPeak, { skew });
  }
  arm.wait(pause);
  arm.strike(s.axis, wind * r.range(1.4, 1.8), peak, { ...s, name }, { skew: r.range(0.45, 0.65), twist: s.twist, overlap: pause ? 0 : r.range(0, 60) });
  arm.wait(r.next() < 0.5 ? 0 : r.range(20, 400));
  arm.aim(ready, Math.min(380, Math.max(70, peak * r.range(0.25, 0.5))));
  return arm;
}
// A sensible place to hold the racket before a small stroke of each kind.
const readyFor = (name, r) => elevated(name === 'overhead' ? r.range(55, 80) : name.startsWith('lift') ? r.range(-35, 0) : r.range(5, 45), r.range(-15, 15));

const conditions = (r, i) => ({
  hz: i % 5 === 4 ? r.pick([50, 100]) : 60, roll: r.range(0, 360), left: i % 2 === 1, seed: i + 1,
  drop: i % 3 === 2 ? 0.05 : 0, nulls: i % 3 === 2 ? 0.04 : 0, jitter: i % 3 === 2 ? 0.25 : 0.05,
});

function run(kind, samples, left, options = {}) {
  const det = new MotionDetector({ kind, handed: left ? 'left' : 'right', ...options });
  const out = [];
  for (const s of samples) { const e = det.push(s); if (e) out.push({ ...e, at: s.t - 5000 }); }
  return out;
}

// Match messages to true strokes. A message counts from just before the true peak to 100 ms after it.
class Score {
  constructor() { Object.assign(this, { n: 0, hit: 0, extra: 0, sided: 0, late: [], clean: [], power: [] }); }
  add(out, strokes, fullRate, o = {}) {
    const left = [...out], pairs = [];
    for (const s of strokes) {
      this.n++;
      const k = left.findIndex((e) => e.at > s.at - 45 && e.at < s.at + 100);
      if (k < 0) continue;
      const [e] = left.splice(k, 1);
      this.hit++;
      if (e.side === s.side) this.sided++;
      this.late.push(e.at - s.at);
      if (o.hz === 60 && !o.drop) this.clean.push(e.at - s.at); // a phone behaving itself
      // An upright racket carried round by the arm twists, and part of that twist counts as speed.
      const least = Math.min(1.1, s.peak / fullRate), most = Math.min(1.1, s.whole / fullRate);
      this.power.push(e.power < least ? e.power / least - 1 : Math.max(0, e.power / most - 1));
      pairs.push([s, e]);
    }
    this.extra += left.length;
    return pairs;
  }
  get rate() { return this.hit / this.n; }
  quantile(q, list = this.clean) { return [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(q * list.length))]; }
  report(t, label) {
    const pc = (x) => `${(100 * x).toFixed(1)}%`;
    t.diagnostic(`${label}: detected ${pc(this.rate)} of ${this.n}, extra ${this.extra}, side ${pc(this.sided / this.hit)}, `
      + `latency (60 Hz, no loss) median ${this.quantile(0.5)?.toFixed(0)} p95 ${this.quantile(0.95)?.toFixed(0)} ms, `
      + `all streams p95 ${this.quantile(0.95, this.late)?.toFixed(0)} max ${this.quantile(1, this.late)?.toFixed(0)} ms`);
  }
}

// ---------- signs ----------
test('iPhone gravity sign: face up at rest reads z = -9.8', () => {
  assert.equal(IOS_GRAVITY_SIGN, -1);
  const det = new MotionDetector({ kind: 'racket' });
  for (let i = 0; i < 30; i++) det.push({ t: i * 16, rx: 0, ry: 0, rz: 0, gx: 0, gy: 0, gz: -9.8 });
  assert.ok(det.up[2] > 0.99, `up is out of the screen: ${det.up}`);
});

test('the synthetic arm itself is right: a right-hander\'s forehand goes toward the screen', () => {
  assert.ok(cross(UP, RIGHT)[2] < 0);
  assert.ok(cross(tilt(20), RIGHT)[1] > 0, 'positive tilt rises');
  assert.ok(cross(LEFT, UP)[2] < 0, 'overhead goes forward');
});

// ---------- racket ----------
const RACKET = 900;
for (const name of Object.keys(STROKES)) {
  test(`racket ${name}: 300-1700 deg/s, both hands, any grip`, (t) => {
    const r = random(name.length * 31 + name.charCodeAt(0)), score = new Score(), paths = [];
    for (let i = 0; i < 300; i++) {
      const arm = new Arm(elevated(r.range(15, 55), r.range(-15, 15))).wait(r.range(500, 1500));
      stroke(arm, name, r.range(300, 1700), r, { pause: i % 3 ? 0 : r.range(50, 900) }).wait(500);
      const o = conditions(r, i), { samples, strokes } = record(arm, o);
      paths.push(...score.add(run('racket', samples, o.left, { fullRate: RACKET }), strokes, RACKET, o));
    }
    score.report(t, name);
    assert.ok(score.rate >= 0.98, `detected ${score.rate}`);
    assert.ok(score.extra <= 6, `extra ${score.extra}`);
    assert.ok(score.sided / score.hit >= 0.97, `side ${score.sided / score.hit}`);
    assert.ok(score.quantile(0.5) <= 25 && score.quantile(0.95) <= 40, `p95 ${score.quantile(0.95)}`);
    assert.ok(score.power.filter((p) => Math.abs(p) < 0.12).length / score.hit > 0.95, 'power');
    const share = (f) => paths.filter(([, e]) => f(e)).length / paths.length;
    if (name === 'slice') assert.ok(share((e) => e.spin < -0.1 && e.lift < 0) > 0.95, 'slice spins backward');
    if (name === 'forehand' || name === 'backhand') assert.ok(share((e) => e.spin > -0.15) > 0.95, 'drives do not slice');
    if (name.startsWith('lift')) assert.ok(share((e) => e.lift > 0.1) > 0.9, 'lifts go up');
    for (const [, e] of paths) {
      assert.deepEqual(Object.keys(e).sort(), ['at', 'lift', 'power', 'side', 'spin', 't']);
      assert.ok(e.t === 'racket' && e.power >= 0 && e.power <= 1.1 && Math.abs(e.lift) <= 1 && Math.abs(e.spin) <= 1);
    }
  });
}

test('light racket swings: dinks and drops, 130-220 deg/s', (t) => {
  const r = random(99), score = new Score();
  for (let i = 0; i < 500; i++) {
    const name = r.pick(Object.keys(STROKES)), arm = new Arm(readyFor(name, r)).wait(r.range(500, 1200));
    stroke(arm, name, r.range(130, 220), r, { small: true, pause: i % 3 ? 0 : r.range(50, 500) }).wait(500);
    const o = conditions(r, i), { samples, strokes } = record(arm, o);
    if (strokes[0].peak < 125) continue; // turned mostly about its own long axis: hardly a swing
    score.add(run('racket', samples, o.left), strokes, RACKET, o);
  }
  score.report(t, 'light swings');
  assert.ok(score.rate >= 0.88, `detected ${score.rate}`);
  assert.ok(score.extra <= 25, `extra ${score.extra}`);
  assert.ok(score.sided / score.hit >= 0.95);
  assert.ok(score.quantile(0.95) <= 50, `p95 ${score.quantile(0.95)}`);
});

test('table tennis exchanges at about 2 swings a second', (t) => {
  for (const pattern of ['same', 'alternate', 'mixed']) {
    const r = random(5 + pattern.length), score = new Score();
    for (let i = 0; i < 100; i++) {
      const arm = new Arm(elevated(20)).wait(800);
      const span = r.range(65, 95), speed = r.range(500, 900), first = r.next() < 0.5 ? 1 : -1;
      let at = 0, sign = first; // yaw from ready
      const go = (to, peak, hit) => {
        const dir = Math.sign(to - at), axis = mul(tilt(hit ? r.range(5, 25) : 0), dir);
        if (hit) arm.strike(axis, Math.abs(to - at), peak, { side: dir > 0 ? 'fore' : 'back' }, { twist: -15 * dir });
        else arm.move(axis, Math.abs(to - at), peak);
        at = to;
      };
      for (let k = 0; k < 8; k++) {
        const start = arm.t, peak = speed * r.range(0.9, 1.1);
        if (at * sign > -span * 0.4) go(-sign * span * 0.6, k ? Math.min(peak * 0.65, 450) : 250);
        go(sign * span * 0.6, peak, true);
        arm.wait(Math.max(0, 500 - (arm.t - start)));
        if (pattern === 'alternate' || (pattern === 'mixed' && r.next() < 0.5)) sign = -sign;
      }
      const o = conditions(r, i), { samples, strokes } = record(arm.wait(400), o);
      score.add(run('racket', samples, o.left), strokes, RACKET, o);
    }
    score.report(t, `rally ${pattern}`);
    assert.ok(score.rate >= 0.93, `${pattern} detected ${score.rate}`);
    assert.ok(score.extra / score.n <= 0.03, `${pattern} extra ${score.extra}`);
    assert.ok(score.sided / score.hit >= 0.98);
  }
});

test('a swing that never comes: wind up, then settle back to ready', (t) => {
  const r = random(17);
  let extra = 0;
  for (let i = 0; i < 200; i++) {
    const arm = new Arm(elevated(30)).wait(700), ready = arm.now, peak = r.range(120, 400);
    arm.aim(elevated(r.range(-15, 50), r.range(50, 100) * r.pick([-1, 1])), peak);
    arm.wait(r.range(0, 800)).aim(ready, Math.min(250, peak * r.range(0.4, 0.95)));
    const o = conditions(r, i);
    extra += run('racket', record(arm.wait(400), o).samples, o.left).length;
  }
  t.diagnostic(`abandoned wind-ups: ${extra} false in 200`);
  assert.ok(extra <= 4, `false ${extra}`);
});

// ---------- bat, throw, bowl ----------
// The batter stands side-on: the plate is along -z and the pitcher to a right-hander's left.
const uppercut = (deg) => [Math.sin(deg * D), Math.cos(deg * D), 0];
function batSwing(arm, peak, r) {
  arm.wave(RIGHT, r.range(3, 8), r.range(0.8, 1.6), 1200).wait(1300);
  arm.aim(elevated(r.range(35, 60), r.range(130, 160)), r.range(80, 250));
  arm.wait(r.next() < 0.5 ? 0 : r.range(50, 1500));
  arm.aim(elevated(r.range(0, 20), r.range(100, 120)), Math.min(450, peak * 0.4)); // the bat drops off the shoulder
  arm.strike(uppercut(r.range(-15, 25)), r.range(170, 230), peak, {}, { skew: 0.5, twist: -60, overlap: 150 });
  arm.wait(r.range(0, 500)).aim(elevated(55, 120), r.range(150, 420));
  return arm.wait(500);
}

test('bat swings', (t) => {
  const r = random(23), score = new Score();
  for (let i = 0; i < 300; i++) {
    const arm = batSwing(new Arm(elevated(55, 120)), r.range(500, 1800), r);
    const o = conditions(r, i), { samples, strokes } = record(arm, o);
    for (const [, e] of score.add(run('bat', samples, o.left, { fullRate: 1300 }), strokes, 1300, o)) {
      assert.deepEqual(Object.keys(e).sort(), ['at', 'lift', 'power', 't']);
    }
  }
  score.report(t, 'bat (ignore side)');
  assert.ok(score.rate >= 0.98 && score.extra <= 4, `detected ${score.rate}, extra ${score.extra}`);
  assert.ok(score.quantile(0.95) <= 45);
});

test('bat lift follows the path', () => {
  const lift = (rise, left) => {
    const arm = new Arm(elevated(5, 110)).wait(800);
    arm.strike(uppercut(rise), 200, 1000, {}).wait(300);
    return run('bat', record(arm, { left }).samples, left)[0].lift;
  };
  for (const left of [false, true]) assert.ok(lift(30, left) > 0.2 && lift(-30, left) < -0.2);
});

test('throws, overhand and underhand', (t) => {
  for (const under of [false, true]) {
    const r = random(31 + under), score = new Score();
    for (let i = 0; i < 200; i++) {
      const arm = new Arm(elevated(under ? 10 : 40)).wait(r.range(500, 1000)), peak = r.range(400, 1700), wind = r.range(70, 120);
      const lean = [0, r.range(-0.3, 0.3), 0];
      arm.move(under ? LEFT : RIGHT, wind, Math.min(420, peak * r.range(0.3, 0.5)));
      arm.wait(i % 3 ? 0 : r.range(50, 800));
      arm.strike(add(under ? RIGHT : LEFT, lean), wind * 1.5, peak, {}, { twist: r.range(-80, 80) });
      arm.wait(r.range(0, 300)).move(under ? LEFT : RIGHT, wind * 0.5, Math.min(350, peak * 0.4));
      const o = conditions(r, i), { samples, strokes } = record(arm.wait(500), o);
      for (const [, e] of score.add(run('throw', samples, o.left, { fullRate: 1100 }), strokes, 1100, o)) {
        assert.deepEqual(Object.keys(e).sort(), ['at', 'power', 'spin', 't']);
      }
    }
    score.report(t, `${under ? 'underhand' : 'overhand'} throw (ignore side)`);
    assert.ok(score.rate >= 0.98 && score.extra <= 3, `detected ${score.rate}, extra ${score.extra}`);
    assert.ok(score.quantile(0.95) <= 40);
  }
});

// Bowling: thumb goes down at ready, and lifts near the fastest point of the forward swing.
function bowl({ peak = 400, yaw = 0, twist = 0, aimed = true, release = 0, left = false, seed = 1, roll = 0, back = 70, drop = 0 }) {
  const arm = new Arm(elevated(aimed ? -20 : -80)).wait(700);
  const start = aimed ? 60 : 0;
  arm.move(LEFT, start + back, 180);
  arm.strike([Math.cos(yaw * D), 0, Math.sin(yaw * D)], back * 2, peak, {}, { twist }).wait(300);
  const { samples, strokes, fastest } = record(arm, { left, seed, roll, drop, nulls: drop });
  const det = new MotionDetector({ kind: 'bowl', fullRate: 500, handed: left ? 'left' : 'right' });
  const up = strokes[0].at + release;
  let held = false, sent = null;
  for (const s of samples) {
    const at = s.t - 5000;
    if (!held && at > 400) { held = true; det.holdStart(); }
    if (at > up && !sent) { sent = det.holdEnd(); break; }
    assert.equal(det.push(s), null);
  }
  return { sent, peak: fastest(up - 150, up) }; // let go early and the ball gets the speed reached so far
}

test('bowling: power, spin and angle', (t) => {
  const r = random(41), errors = { aimed: [], hanging: [] };
  for (let i = 0; i < 300; i++) {
    const aimed = i % 3 > 0, yaw = r.range(-20, 20), left = i % 2 === 1;
    const { sent, peak } = bowl({ peak: r.range(180, 800), yaw, twist: 0, aimed, left, seed: i + 1, roll: r.range(0, 360), release: r.range(-50, 80), drop: i % 4 ? 0 : 0.04 });
    assert.ok(sent, `released ${i}`);
    assert.deepEqual(Object.keys(sent).sort(), ['angle', 'power', 'spin', 't']);
    assert.ok(Math.abs(sent.power / Math.min(1.1, peak / 500) - 1) < 0.12, `power ${sent.power} for ${peak}`);
    // tilting the axis toward +z sends the ball right, and left once mirrored for a left-hander
    errors[aimed ? 'aimed' : 'hanging'].push(Math.abs(sent.angle * 25 - yaw * (left ? -1 : 1)));
  }
  for (const [k, e] of Object.entries(errors)) {
    e.sort((a, b) => a - b);
    t.diagnostic(`bowl angle error, ${k}: median ${e[e.length >> 1].toFixed(1)} p95 ${e[Math.floor(e.length * 0.95)].toFixed(1)} deg`);
    assert.ok(e[Math.floor(e.length * 0.95)] < 8);
  }
});

test('bowling spin: turning the hand clockwise from above curves right, either hand', () => {
  for (const left of [false, true]) {
    // twist is about the long axis, which points down, and is mirrored for a left-hander
    assert.ok(bowl({ twist: 60, left }).sent.spin * (left ? -1 : 1) > 0.3);
    assert.ok(bowl({ twist: -60, left }).sent.spin * (left ? -1 : 1) < -0.3);
    assert.ok(Math.abs(bowl({ twist: 0, left }).sent.spin) < 0.1);
  }
});

test('bowling: nothing without a swing, without a hold, or when let go in the backswing', () => {
  const det = new MotionDetector({ kind: 'bowl' });
  assert.equal(det.holdEnd(), null);
  const { samples } = record(new Arm(elevated(-20)).wait(1200));
  det.holdStart();
  for (const s of samples) det.push(s);
  assert.equal(det.holdEnd(), null);
  assert.equal(bowl({ release: -620 }).sent, null);
});

// ---------- must stay silent ----------
const NEGATIVES = {
  'walking, arm hanging': (r) => new Arm(elevated(-r.range(70, 88))).wave(RIGHT, r.range(10, 28), r.range(0.8, 1.05), 10000, r.range(0, 6), 10).wait(10000),
  'walking, phone held in front': (r) => new Arm(elevated(r.range(10, 50))).wave(RIGHT, r.range(1, 5), r.range(1.6, 2.1), 10000).wave(UP, r.range(2, 8), 0.95, 10000, 1).wait(10000),
  fidgeting: (r) => {
    const arm = new Arm(elevated(r.range(0, 60)));
    for (let k = 0; k < 4; k++) arm.wave([r.gauss(), r.gauss(), r.gauss()], r.range(2, 8), r.range(0.3, 1.8), 10000, r.range(0, 6), r.range(0, 60));
    return arm.wait(10000);
  },
  'rolling it in the hand': (r) => new Arm(elevated(r.range(0, 60))).wave(UP, 3, 1, 10000, 0, r.range(200, 500)).wait(10000),
  'lowering and raising to read': (r) => {
    const arm = new Arm(elevated(50));
    for (let k = 0; k < 3; k++) {
      const far = r.range(90, 130), axis = [-1, r.range(-0.2, 0.2), 0];
      arm.wait(r.range(200, 1500)).move(axis, far, r.range(120, 330));
      arm.wait(r.range(200, 1500)).move(mul(axis, -1), far, r.range(120, 330));
    }
    return arm.wait(400);
  },
};
const recordings = {}; // slow to make, so the three kinds share them
function negatives(name) {
  const r = random(61 + name.length);
  return recordings[name] ??= Array.from({ length: 30 }, (_, i) => {
    const arm = NEGATIVES[name](r), o = { ...conditions(r, i), bob: name.startsWith('walking') ? r.range(1, 4) : 0 };
    return { samples: record(arm, o).samples, left: o.left, seconds: arm.t / 1000 };
  });
}
for (const kind of ['racket', 'bat', 'throw']) {
  test(`${kind}: silent while walking, fidgeting and lowering the phone`, (t) => {
    for (const name of Object.keys(NEGATIVES)) {
      let extra = 0, seconds = 0;
      for (const x of negatives(name)) {
        extra += run(kind, x.samples, x.left).length;
        seconds += x.seconds;
      }
      t.diagnostic(`${kind}, ${name}: ${extra} false in ${seconds.toFixed(0)} s`);
      assert.ok(extra / seconds <= (kind === 'racket' ? 1 / 60 : 1 / 300), `${name}: ${extra} in ${seconds.toFixed(0)} s`);
    }
  });
}

// ---------- robustness ----------
test('bad input is harmless', () => {
  for (const kind of ['racket', 'bat', 'bowl', 'throw']) {
    const det = new MotionDetector({ kind });
    for (const s of [null, undefined, {}, { t: NaN }, { t: 1, rx: null }, { t: 2, rx: 1, ry: 1, rz: 1 }, { t: 2, rx: 1, ry: 1, rz: 1, gx: 0, gy: 0, gz: 0 }]) assert.equal(det.push(s), null);
    assert.equal(det.holdEnd(), null);
  }
  assert.throws(() => new MotionDetector({ kind: 'golf' }));
});

test('a long gap in the middle of a wind-up does not fire, and the next swing works', () => {
  const r = random(3), arm = new Arm().wait(800);
  stroke(arm, 'forehand', 900, r).wait(900);
  stroke(arm, 'forehand', 900, r).wait(400);
  const { samples, strokes } = record(arm);
  const cut = samples.filter((s) => s.t - 5000 < strokes[0].from || s.t - 5000 > strokes[0].to);
  const out = run('racket', cut, false);
  assert.equal(out.length, 1);
  assert.equal(out[0].side, 'fore');
});
