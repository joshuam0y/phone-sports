import test from 'node:test';
import assert from 'node:assert/strict';
import { SwingDetector } from '../js/swing.js';

// ---------- synthetic phone ----------
// World: golfer faces F, the target is along T, U is up. Right of the target line is T x U.
const D = Math.PI / 180;
const F = [0, 0, -1], T = [-1, 0, 0], U = [0, 1, 0];
const add = (...vs) => vs.reduce((a, b) => a.map((x, i) => x + b[i]));
const mul = (v, k) => v.map((x) => x * k);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const rotate = (v, axis, a) => add(mul(v, Math.cos(a)), mul(cross(axis, v), Math.sin(a)), mul(axis, dot(axis, v) * (1 - Math.cos(a))));

function random(seed) {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) | 0;
    let r = Math.imul(s ^ (s >>> 15), 1 | s);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
  const range = (a, b) => a + (b - a) * next();
  const gauss = () => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next());
  return { next, range, gauss };
}

const smooth = (s) => { s = Math.max(0, Math.min(1, s)); return s * s * s * (10 - 15 * s + 6 * s * s); };

// theta(t), twist(t) in degrees, on a 1 ms grid.
class Motion {
  constructor() { this.theta = [0]; this.twist = [0]; }
  get th() { return this.theta.at(-1); }
  get tw() { return this.twist.at(-1); }
  hold(ms) { return this.to(this.th, ms); }
  to(theta, ms, twist = this.tw) {
    const a = this.th, b = this.tw;
    for (let i = 1; i <= ms; i++) {
      this.theta.push(a + (theta - a) * smooth(i / ms));
      this.twist.push(b + (twist - b) * smooth(i / ms));
    }
    return this;
  }
  wave(amp, hz, ms, twistAmp = 0) {
    const a = this.th, b = this.tw;
    for (let i = 1; i <= ms; i++) {
      const w = Math.sin(2 * Math.PI * hz * i / 1000);
      this.theta.push(a + amp * w);
      this.twist.push(b + twistAmp * w);
    }
    return this;
  }
  // Speeds up to `peak` deg/s, passes theta=0 a little after the peak, then slows down.
  strike(peak, face, late = 0.12) {
    const back = this.th, b = this.tw;
    const shape = (s) => (s < 1 ? Math.sin(Math.PI * s / 2) ** 2 : Math.max(0, Math.cos(Math.PI * (s - 1) / 4)) ** 2);
    let area = 0;
    for (let i = 0; i < 1000; i++) area += shape((i + 0.5) / 1000 * (1 + late)) * (1 + late) / 1000;
    const rise = back / (peak * area) * 1000; // ms from the top to peak speed
    let theta = back;
    for (let i = 1; i <= rise * 3; i++) {
      theta -= peak * shape((i - 0.5) / rise) / 1000;
      this.theta.push(theta);
      const s = i / (rise * (1 + late));
      this.twist.push(s < 1 ? b + (face - b) * smooth(s) : face - 25 * smooth((s - 1) / 2));
    }
    return this;
  }
}

function sample(motion, opt = {}) {
  const { hz = 60, roll = 0, down = 52, left = false, sign = 1, seed = 1, noise = 1.2, accNoise = 0.15,
    jitter = 0.05, radius = 0.6, drop = 0, nulls = 0, bob = 0, t0 = 1000 } = opt;
  const r = random(seed);
  const club = add(mul(F, Math.cos(down * D)), mul(U, -Math.sin(down * D)));
  const n = mul(cross(club, T), left ? 1 : -1); // rotating by +theta carries the club away from the target
  const side = cross(club, U); const x0 = mul(side, 1 / Math.hypot(...side));
  const X = rotate(x0, club, roll * D);
  const Z = cross(X, club);
  const { theta, twist } = motion;
  const out = [];
  for (let ms = 1; ms < theta.length - 1; ms += 1000 / hz * (1 + jitter * (r.next() - 0.5) * 2)) {
    const i = Math.floor(ms);
    const w = (theta[i + 1] - theta[i - 1]) * 500;
    const tw = (twist[i + 1] - twist[i - 1]) * 500;
    const pose = (v) => rotate(rotate(v, club, twist[i] * D), n, theta[i] * D);
    const x = pose(X), y = pose(club), z = pose(Z);
    const omega = add(mul(n, w), mul(y, tw));
    const acc = add(mul(U, 9.81 + bob * Math.sin(ms / 1000 * 2 * Math.PI * 2)), mul(y, -((w * D) ** 2) * radius));
    if (r.next() < drop) continue;
    const s = { t: t0 + ms };
    [x, y, z].forEach((axis, k) => {
      s['r' + 'xyz'[k]] = dot(omega, axis) + noise * r.gauss() + 2 * Math.sin(ms / 160 + k * 2);
      s['g' + 'xyz'[k]] = sign * dot(acc, axis) + accNoise * r.gauss();
    });
    if (r.next() < nulls) s.rx = s.ry = s.rz = null;
    out.push(s);
  }
  return out;
}

function run(samples, club = 'driver', options = {}) {
  const det = new SwingDetector(options);
  det.setClub(club);
  const events = [];
  for (const s of samples) { const e = det.push(s); if (e) events.push({ ...e, t: s.t }); }
  return { det, events, swings: events.filter((e) => e.type === 'swing'), types: events.map((e) => e.type) };
}

const fullSwing = ({ back = 150, pause = 0, peak = 800, face = 0, roll = -40, late = 0.12 } = {}) =>
  new Motion().hold(1100).to(back, Math.max(500, back * 5), roll).hold(pause).strike(peak, face, late).hold(400);

function check(result, { peak, face }, label) {
  assert.deepEqual(result.types.slice(0, 3), ['armed', 'top', 'swing'], `${label}: ${result.types}`);
  assert.equal(result.swings.length, 1, `${label}: one swing`);
  const s = result.swings[0];
  assert.ok(Math.abs(s.rate / peak - 1) < 0.1, `${label}: rate ${s.rate} for ${peak}`);
  assert.ok(Math.abs(s.faceDeg - face) < 4, `${label}: face ${s.faceDeg} for ${face}`);
}

// ---------- real swings ----------
test('positive twist about +y really is right of the target', () => {
  const club = add(mul(F, Math.cos(50 * D)), mul(U, -Math.sin(50 * D)));
  assert.ok(dot(rotate(T, club, 10 * D), cross(T, U)) > 0);
});

test('full swings: every hand, grip, rate, gravity sign and size', () => {
  const r = random(7);
  for (let i = 0; i < 400; i++) {
    const back = r.range(60, 220);
    const p = { back, peak: r.range(400, Math.min(1500, back * 11)), face: r.range(-30, 30), pause: i % 3 ? 0 : r.range(50, 700), roll: r.range(-90, 90), late: r.range(0, 0.25) };
    const o = { hz: i % 2 ? 60 : 100, left: i % 4 > 1, sign: i % 8 > 3 ? 1 : -1, roll: r.range(0, 360), down: r.range(45, 60), seed: i + 1 };
    check(run(sample(fullSwing(p), o)), p, JSON.stringify({ i, ...p, ...o }));
  }
});

test('putts, soft and firm', () => {
  const r = random(11);
  for (let i = 0; i < 200; i++) {
    const peak = r.range(40, 300);
    const back = Math.max(10, peak * r.range(0.16, 0.28));
    const p = { peak, back, face: r.range(-8, 8) };
    const m = new Motion().hold(1100).to(back, 700, r.range(-3, 3)).strike(peak, p.face).hold(300);
    check(run(sample(m, { hz: i % 2 ? 60 : 100, left: i % 4 > 1, sign: i % 8 > 3 ? 1 : -1, roll: r.range(0, 360), down: r.range(50, 65), seed: i + 500 }), 'putter'), p, JSON.stringify({ i, ...p }));
  }
});

test('face sign is the same for both hands', () => {
  for (const left of [false, true]) for (const face of [-20, 20]) {
    const [s] = run(sample(fullSwing({ face }), { left })).swings;
    assert.equal(Math.sign(s.faceDeg), Math.sign(face));
  }
});

test('power follows fullRate, is capped, and tempo is sensible', () => {
  const s = sample(fullSwing({ peak: 600 }));
  assert.ok(Math.abs(run(s, 'driver', { fullRate: 600 }).swings[0].power - 1) < 0.1);
  assert.ok(Math.abs(run(s, 'driver', { fullRate: 1100 }).swings[0].power - 600 / 1100) < 0.06);
  assert.equal(run(sample(fullSwing({ peak: 1400 })), 'driver', { fullRate: 600 }).swings[0].power, 1.1);
  const { tempo } = run(s).swings[0];
  assert.ok(tempo > 0.8 && tempo < 5, `tempo ${tempo}`);
});

test('backswing past 180 degrees is unwrapped', () => {
  const top = run(sample(fullSwing({ back: 215 }))).events.find((e) => e.type === 'top');
  assert.ok(Math.abs(top.angle - 215) < 5, `top ${top.angle}`);
});

test('missing gyro samples and dropped events do not lose the swing', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const p = { back: 150, peak: 800, face: 10 };
    const { swings } = run(sample(fullSwing(p), { seed, drop: 0.05, nulls: 0.05, jitter: 0.3 }));
    assert.equal(swings.length, 1, `seed ${seed}`);
    assert.ok(Math.abs(swings[0].rate / 800 - 1) < 0.12, `rate ${swings[0].rate}`);
    assert.ok(Math.abs(swings[0].faceDeg - 10) < 7, `face ${swings[0].faceDeg}`);
  }
});

test('missing gravity on some samples is fine', () => {
  const s = sample(fullSwing());
  s.forEach((x, i) => { if (i % 5 === 0) x.gx = x.gy = x.gz = null; });
  assert.equal(run(s).swings.length, 1);
});

test('two swings give two swings, and it re-arms only after holding still at address', () => {
  const m = fullSwing();
  const end = m.theta.length;
  m.to(-150, 100).hold(300).to(0, 900, 0);
  const back = m.theta.length;
  m.hold(1000).to(140, 800, -30).strike(900, -10).hold(300);
  // As on the phone: the gravity sign is known, so pointing up in the follow-through cannot arm.
  const { swings, events } = run(sample(m), 'driver', { gravitySign: 1 });
  assert.equal(swings.length, 2);
  assert.ok(Math.abs(swings[1].faceDeg + 10) < 4);
  const arms = events.filter((e) => e.type === 'armed');
  assert.equal(arms.length, 2);
  assert.ok(end < back && arms[1].t > 1000 + back, 're-armed too early');
});

test('waggle, then a real swing', () => {
  const p = { back: 150, peak: 900, face: 8 };
  const m = new Motion().hold(900).wave(14, 1.5, 2000, 4).to(150, 800, -40).strike(900, 8).hold(300);
  check(run(sample(m)), p, 'waggle');
});

// ---------- things that are not swings ----------
function none(motion, label, clubs = ['driver', 'wedge', 'putter'], opt = {}) {
  for (const club of clubs) for (const hz of [60, 100]) for (const sign of [1, -1]) {
    const r = run(sample(motion, { hz, sign, ...opt }), club);
    assert.equal(r.swings.length, 0, `${label} ${club} ${hz} Hz: ${JSON.stringify(r.events)}`);
  }
}

test('walking', () => {
  none(new Motion().wave(22, 0.9, 12000, 12), 'arm swinging', undefined, { down: 70, bob: 3 });
  none(new Motion().hold(900).wave(25, 0.9, 12000, 12), 'walking off after arming', ['driver', 'iron', 'wedge'], { down: 70, bob: 3 });
});
test('waggle', () => {
  none(new Motion().hold(900).wave(15, 2, 5000, 6).hold(900), 'waggle', ['driver', 'iron', 'wedge']);
  none(new Motion().hold(900).wave(4, 1.2, 5000, 2).hold(900), 'putter waggle', ['putter']);
});
test('raising the phone to read it and lowering it again', () => {
  for (const ms of [450, 700, 1200]) {
    none(new Motion().hold(900).to(125, ms, 30).hold(800).to(0, ms, 0).hold(1200), `raise ${ms}`);
    none(new Motion().hold(900).to(125, ms, 30).hold(800).to(-4, ms, 0).to(0, 300).hold(1200), `overshoot ${ms}`);
    none(new Motion().hold(900).to(125, ms).hold(6000).to(0, ms).hold(900), `long read ${ms}`);
  }
});
test('slowly coming back from a backswing', () => {
  none(new Motion().hold(900).to(150, 900, -30).hold(200).to(0, 2200, 0).hold(1000), 'slow return', ['driver', 'iron', 'wedge']);
  none(new Motion().hold(900).to(150, 900, -30).hold(200).to(-20, 2600, 0).hold(1000), 'slow return past the ball', ['driver', 'iron', 'wedge']);
  none(new Motion().hold(900).to(20, 700).to(0, 1200).hold(900), 'putter slow return', ['putter']);
});
test('fumbled, dropped and irregular samples', () => {
  const s = sample(new Motion().hold(900).wave(15, 1.5, 5000));
  const r = random(3);
  const messy = s.filter(() => r.next() > 0.3).flatMap((x) => (r.next() < 0.1 ? [x, x, { ...x, t: x.t - 30 }] : [x]));
  assert.equal(run(messy).swings.length, 0);
  const det = new SwingDetector();
  for (const bad of [{}, null, { t: NaN }, { t: 5, rx: null, ry: null, rz: null }, { t: 6, rx: 1, ry: NaN, rz: 0, gx: 0, gy: 9, gz: 0 }]) assert.equal(det.push(bad), null);
});
test('a gap in the middle of a swing cancels it, then it recovers', () => {
  const m = fullSwing().to(0, 900, 0).hold(1500).to(150, 800, -40).strike(800, 0).hold(300);
  const s = sample(m);
  const top = 1000 + 1100 + 750;
  const { swings, types } = run(s.filter((x) => x.t < top - 200 || x.t > top + 300));
  assert.equal(swings.length, 1);
  assert.ok(types.includes('reset'));
});
test('a clock that restarts does not freeze it', () => {
  const det = new SwingDetector();
  let n = 0;
  for (const t0 of [900000, 0]) for (const s of sample(fullSwing(), { t0 })) if (det.push(s)?.type === 'swing') n++;
  assert.equal(n, 2);
});
test('once the gravity sign is known, holding the phone upright to read it does not arm', () => {
  for (const sign of [1, -1]) {
    const upright = sample(new Motion().hold(1500), { down: -60, sign });
    const address = sample(new Motion().hold(1500), { down: 52, sign });
    assert.equal(run(upright, 'driver', { gravitySign: sign }).types.length, 0);
    assert.deepEqual(run(address, 'driver', { gravitySign: sign }).types, ['armed']);
  }
});

test('natural swings that do not come back exactly through address still count, once', () => {
  for (const hz of [60, 100]) for (const club of ['driver', 'wedge']) {
    const cases = {
      'stops short': new Motion().hold(700).to(120, 650, -30).to(28, 230, 5).hold(1500),
      'short and quick': new Motion().hold(700).to(55, 400).to(8, 170).hold(1500),
      'eases into the ball': new Motion().hold(700).to(130, 700, -30).to(-3, 330, 5).hold(1500),
      'shaky hands': new Motion().wave(1.6, 3, 1200, 1).to(140, 700, -40).strike(600, 5).hold(1500),
    };
    for (const [label, m] of Object.entries(cases)) {
      const { swings, events } = run(sample(m, { hz }), club);
      assert.equal(swings.length, 1, `${label} ${club} ${hz}: ${JSON.stringify(events)}`);
      assert.ok(Math.abs(swings[0].faceDeg) < 40, label);
    }
  }
});
