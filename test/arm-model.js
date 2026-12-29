// A jointed arm holding a phone: trunk, shoulder, elbow, forearm and wrist angles over time become gyro and
// accelerometer readings. Synthetic: it tests directions, signs and plausible speeds, not real people.
//
// The player faces -z (the screen), x is their right, y is up. Angles in degrees, for a right-hander; `left` mirrors.
//   trunk  turn of the body, + = to the left     lean  bending forward
//   plane  where the upper arm is raised to: 0 = forward, 90 = sideways    elev  how far it is raised from hanging
//   rot    upper arm turned inward               elbow 0 = straight      pro   forearm turned
//   flex   wrist bent toward the palm            grip  angle from the forearm to the phone's top, toward the thumb
import { IOS_GRAVITY_SIGN } from '../js/motion.js';

const D = Math.PI / 180;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const add = (a, b, k = 1) => a.map((v, i) => v + k * b[i]);
const len = (v) => Math.hypot(...v);
const mul = (a, b) => a.map((r) => [0, 1, 2].map((j) => r[0] * b[0][j] + r[1] * b[1][j] + r[2] * b[2][j]));
const rotate = (m, v) => m.map((r) => dot(r, v));
const Rx = (d) => { const c = Math.cos(d * D), s = Math.sin(d * D); return [[1, 0, 0], [0, c, -s], [0, s, c]]; };
const Ry = (d) => { const c = Math.cos(d * D), s = Math.sin(d * D); return [[c, 0, s], [0, 1, 0], [-s, 0, c]]; };
const Rz = (d) => { const c = Math.cos(d * D), s = Math.sin(d * D); return [[c, -s, 0], [s, c, 0], [0, 0, 1]]; };

export function random(seed) {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) | 0;
    let r = Math.imul(s ^ (s >>> 15), 1 | s);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
  return { next, range: (a, b) => a + (b - a) * next(), pick: (a) => a[Math.floor(next() * a.length)], gauss: () => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next()) };
}

export const REST = { trunk: 0, lean: 5, plane: 10, elev: 25, rot: 20, elbow: 85, pro: 0, flex: 0, grip: 65, x: 0, y: 0, z: 0 };

/** Where the phone is: position of its middle, direction of its top and of its right edge. */
export function pose(j, roll = 0) {
  const trunk = mul(Ry(j.trunk), Rx(-j.lean));
  const upper = mul(trunk, mul(mul(Ry(-j.plane), Rx(j.elev)), Ry(j.plane + j.rot)));
  const fore = mul(mul(upper, Rx(j.elbow)), Ry(j.pro)), hand = mul(fore, Rz(-j.flex));
  const top = rotate(hand, [0, -Math.cos(j.grip * D), -Math.sin(j.grip * D)]);
  let side = rotate(hand, [1, 0, 0]);
  side = add(side.map((v) => v * Math.cos(roll * D)), cross(top, side), Math.sin(roll * D));
  let p = add([j.x, j.y, j.z], rotate(trunk, [0.2, 0.5, 0]));
  p = add(add(add(p, rotate(upper, [0, -0.3, 0])), rotate(fore, [0, -0.27, 0])), top, 0.06);
  return { p, top, side };
}

// Minimum jerk from one key to the next.
const ease = (u) => { const t = Math.max(0, Math.min(1, u)); return t * t * t * (10 - 15 * t + 6 * t * t); };

/**
 * keys: [[ms to get there, {joint: angle}], ...]. A joint may be [angle, from, to]: it moves only during that part
 * of the key (0..1), which is how the wrist fires after the elbow and the elbow after the shoulder.
 */
export function perform(start, keys, { left = false, hz = 60, roll = 0, noise = 1.2, accNoise = 0.15, jitter = 0.05, drop = 0, seed = 1, before = 600, after = 500, waves = [] } = {}) {
  const r = random(seed ^ 0x51ab), first = { ...REST, ...start }, spans = [];
  let t = before, now = { ...first };
  const marks = [];
  for (const [ms, to] of keys) {
    for (const [k, v] of Object.entries(to)) {
      const [end, a, b] = Array.isArray(v) ? v : [v, 0, 1];
      spans.push({ k, from: now[k], to: end, a: t + ms * a, b: t + ms * b });
      now = { ...now, [k]: end };
    }
    marks.push({ from: t, to: t + ms });
    t += ms;
  }
  const total = t + after, at = (ms) => {
    const j = { ...first };
    for (const s of spans) if (ms > s.a) j[s.k] += (s.to - s.from) * ease((ms - s.a) / (s.b - s.a));
    for (const w of waves) j[w.joint] += w.size * Math.sin(2 * Math.PI * w.hz * ms / 1000 + (w.phase ?? 0)) * Math.min(1, ms / 300);
    const p = pose(j, roll);
    return left ? { p: [-p.p[0], p.p[1], p.p[2]], top: [-p.top[0], p.top[1], p.top[2]], side: [-p.side[0], p.side[1], p.side[2]] } : p;
  };
  const H = 2, motion = (ms) => { // turning rate in the world (deg/s) and acceleration, by differences
    const a = at(ms - H), b = at(ms), c = at(ms + H), w = [0, 0, 0];
    for (const axis of ['top', 'side']) { const d = add(c[axis], a[axis], -1).map((v) => v / (2 * H / 1000)); const x = cross(b[axis], d); for (let i = 0; i < 3; i++) w[i] += x[i]; }
    const third = cross(b.side, b.top), t2 = cross(c.side, c.top), t0 = cross(a.side, a.top), x = cross(third, add(t2, t0, -1).map((v) => v / (2 * H / 1000)));
    return { ...b, third, w: w.map((v, i) => (v + x[i]) / 2 / D), acc: add(add(c.p, a.p), b.p, -2).map((v) => v / (H / 1000) ** 2), v: add(c.p, a.p, -1).map((v) => v / (2 * H / 1000)) };
  };
  const samples = [];
  for (let ms = 5 + r.range(0, 1000 / hz); ms < total; ms += 1000 / hz * (1 + jitter * (r.next() * 2 - 1))) {
    if (r.next() < drop) continue;
    const m = motion(ms), acc = add(m.acc, [0, 9.81, 0]), s = { t: 5000 + ms };
    [m.side, m.top, m.third].forEach((axis, i) => {
      s['r' + 'xyz'[i]] = dot(m.w, axis) + noise * r.gauss();
      s['g' + 'xyz'[i]] = IOS_GRAVITY_SIGN * dot(acc, axis) + accNoise * r.gauss();
    });
    samples.push(s);
  }
  // The fastest moment of each key: of the turning of the phone's long axis, and of the hand.
  const strokes = marks.map(({ from, to }) => {
    const best = { from, to, at: from, peak: 0, handAt: from, speed: 0, accel: 0 };
    for (let ms = from; ms < to; ms += 4) {
      const m = motion(ms), rate = len(cross(m.w, m.top)), speed = len(m.v);
      if (rate > best.peak) { best.peak = rate; best.at = ms; }
      if (speed > best.speed) { best.speed = speed; best.handAt = ms; }
      best.accel = Math.max(best.accel, len(m.acc));
    }
    return best;
  });
  return { samples, strokes };
}

const vary = (r, to, by = 0.12) => Object.fromEntries(Object.entries(to).map(([k, v]) => {
  const w = (x) => x * (1 + by * r.gauss() * 0.7) + ('xyz'.includes(k) ? 0 : 2 * r.gauss()); // x, y and z are metres
  return [k, Array.isArray(v) ? [w(v[0]), v[1], v[2]] : w(v)];
}));
/** A stroke with a person's variation. `pace` 1 = lively, 0.5 = lazy. Returns samples and the stroke that counts. */
export function act(stroke, r, { pace = 1, left = false, ...o } = {}) {
  const keys = stroke.keys.map(([ms, to]) => [ms / pace * r.range(0.9, 1.1), vary(r, to)]);
  const out = perform(vary(r, stroke.start ?? {}), keys, { left, roll: r.range(0, 360), seed: Math.floor(r.next() * 1e9), ...o });
  return { ...out, hit: out.strokes[stroke.hit ?? 1] };
}

// Wind-up, hit, back to ready. Timings are of a relaxed adult in a living room, not of an athlete.
const back = [450, { trunk: 0, plane: 10, elev: 25, rot: 20, elbow: 85, pro: 0, flex: 0, grip: 65, lean: 5 }];
export const STROKES = {
  tennis: {
    forehand: { side: 'fore', keys: [[450, { trunk: -50, plane: 95, elev: 45, rot: 0, elbow: 50, flex: -35 }], [330, { trunk: 40, plane: 5, elev: 80, rot: 45, elbow: [95, 0.3, 1], flex: [15, 0.25, 0.9] }], back] },
    backhand: { side: 'back', keys: [[450, { trunk: 50, plane: -20, elev: 45, rot: 75, elbow: 95, flex: 25 }], [330, { trunk: -25, plane: 75, elev: 75, rot: 5, elbow: [20, 0.1, 0.8], flex: [-20, 0.25, 0.9] }], back] },
    'two-handed backhand': { side: 'back', keys: [[450, { trunk: 70, plane: -30, elev: 45, rot: 70, elbow: 60, flex: 20 }], [330, { trunk: -45, plane: 20, elev: 85, rot: 20, elbow: 75, flex: [-25, 0.25, 0.9] }], back] },
    'serve with racket drop': { side: 'over', keys: [[650, { trunk: -35, plane: 80, elev: 95, rot: -80, elbow: 125, grip: 60 }], [300, { trunk: 25, plane: 20, elev: [150, 0, 0.6], rot: [20, 0.2, 0.8], elbow: [12, 0.15, 0.75], grip: [15, 0.3, 0.9], lean: 20 }], [250, { elev: 60, plane: -10, elbow: 25 }], back] },
    'simple serve': { side: 'over', keys: [[500, { trunk: -15, plane: 50, elev: 95, rot: -50, elbow: 100 }], [280, { trunk: 15, plane: 10, elev: [95, 0.2, 1], rot: 10, elbow: [20, 0.1, 0.9], grip: [30, 0.2, 1], lean: 15 }], back] },
  },
  pickleball: {
    drive: { side: 'fore', keys: [[350, { trunk: -30, plane: 80, elev: 35, rot: 0, elbow: 60, flex: -20 }], [280, { trunk: 25, plane: 10, elev: 60, rot: 40, elbow: 85, flex: [10, 0.2, 0.9] }], back] },
    'backhand punch': { side: 'back', keys: [[300, { trunk: 20, rot: 65, elbow: 100, flex: 20 }], [240, { trunk: -5, plane: 30, elev: 45, rot: 10, elbow: 50, flex: -10 }], back] },
    'forehand dink': { side: 'fore', soft: true, start: { elev: 35, elbow: 40, grip: 40 }, keys: [[350, { plane: 45, rot: 0, trunk: -10 }], [330, { plane: 10, elev: 48, rot: 25, trunk: 5 }], [600, { plane: 10, elev: 35, rot: 20, elbow: 40, trunk: 0 }]] },
    'backhand dink': { side: 'back', soft: true, start: { elev: 35, elbow: 40, grip: 40 }, keys: [[350, { rot: 55, trunk: 12 }], [330, { plane: 25, elev: 48, rot: 10, trunk: 0 }], [600, { plane: 10, elev: 35, rot: 20, elbow: 40, trunk: 0 }]] },
    'underhand serve': { side: 'under', start: { elev: 5, elbow: 15, grip: 30, rot: 0, plane: 15 }, keys: [[450, { elev: -40, elbow: 10, trunk: -20 }], [380, { elev: 55, elbow: 35, trunk: 15, grip: [45, 0.3, 0.9] }], [700, { elev: 5, elbow: 15, trunk: 0, grip: 30 }]] },
    'soft underhand serve': { side: 'under', start: { elev: 5, elbow: 15, grip: 30, rot: 0, plane: 15 }, keys: [[500, { elev: -25, elbow: 10 }], [430, { elev: 40, elbow: 25 }], [800, { elev: 5, elbow: 15 }]] },
    smash: { side: 'over', keys: [[420, { plane: 45, elev: 95, rot: -45, elbow: 95 }], [260, { plane: 10, elev: 90, rot: 10, elbow: 25, grip: 35 }], back] },
  },
  badminton: {
    smash: { side: 'over', keys: [[450, { trunk: -30, plane: 75, elev: 95, rot: -60, elbow: 115, pro: -40 }], [220, { trunk: 15, plane: 20, elev: [125, 0, 0.7], rot: [25, 0.2, 0.9], elbow: [12, 0.1, 0.8], pro: [60, 0.4, 1], grip: [25, 0.3, 1] }], [200, { elev: 60, plane: 0 }], back] },
    clear: { side: 'over', keys: [[450, { trunk: -20, plane: 70, elev: 100, rot: -55, elbow: 105 }], [260, { trunk: 10, plane: 25, elev: 120, rot: 10, elbow: [18, 0.1, 0.85], grip: [30, 0.3, 1] }], [250, { elev: 70 }], back] },
    'wrist flick overhead': { side: 'over', start: { elev: 80, elbow: 80, grip: 55 }, keys: [[260, { elbow: 110, grip: 80 }], [170, { elbow: 60, grip: 30, elev: 90 }], [400, { elev: 80, elbow: 80, grip: 55 }]] },
    drive: { side: 'fore', keys: [[280, { trunk: -20, plane: 70, elev: 60, rot: -10, elbow: 80, flex: -35 }], [190, { trunk: 5, plane: 25, elev: 70, rot: 30, elbow: 45, flex: [20, 0.2, 1] }], back] },
    'backhand flick': { side: 'back', keys: [[280, { rot: 70, elbow: 95, elev: 50, flex: 30 }], [180, { rot: 20, plane: 30, elbow: 45, flex: [-25, 0.2, 1] }], back] },
    'short serve': { side: 'under', soft: true, start: { elev: 20, elbow: 55, grip: 25, plane: 20 }, keys: [[350, { elev: 0, elbow: 45 }], [330, { elev: 28, elbow: 68 }], [600, { elev: 20, elbow: 55 }]] },
    'underarm lift': { side: 'under', start: { elev: 25, elbow: 50, grip: 40 }, keys: [[320, { elev: 5, elbow: 20, grip: 20 }], [220, { elev: 55, elbow: 60, grip: 55 }], back] },
  },
  tabletennis: {
    'forehand drive': { side: 'fore', keys: [[230, { trunk: -20, plane: 55, rot: -15, elbow: 80, flex: -15 }], [190, { trunk: 10, plane: 15, elev: 45, rot: 40, elbow: 100, flex: 10 }], [260, back[1]]] },
    'backhand drive': { side: 'back', keys: [[230, { trunk: 8, rot: 65, elbow: 105, flex: 25 }], [180, { trunk: 0, plane: 20, elev: 40, rot: 5, elbow: 70, flex: -20 }], [260, back[1]]] },
    'forehand topspin': { side: 'fore', keys: [[260, { trunk: -25, plane: 50, elev: 15, rot: -10, elbow: 55, grip: 45 }], [210, { trunk: 15, plane: 10, elev: 60, rot: 40, elbow: 110, grip: 65 }], [280, back[1]]] },
    'small forehand': { side: 'fore', soft: true, keys: [[230, { rot: -5, plane: 25, trunk: -6 }], [190, { rot: 28, plane: 8, trunk: 5 }], [350, back[1]]] },
    'small backhand': { side: 'back', soft: true, keys: [[230, { rot: 48, flex: 10 }], [190, { rot: 10, flex: -8 }], [350, back[1]]] },
  },
};

const fist = { elev: 20, elbow: 95, grip: 70, plane: 5, rot: 25 };
const guard = [320, { trunk: 0, lean: 5, pro: 0, x: 0, y: 0, z: 0, ...fist }];
export const PUNCHES = {
  jab: { punch: 'jab', start: fist, hit: 0, keys: [[260, { elev: 78, elbow: 22, trunk: 12, plane: -5, z: -0.12 }], guard] },
  'jab with a turning fist': { punch: 'jab', start: fist, hit: 0, keys: [[260, { elev: 80, elbow: 15, trunk: 18, plane: 0, pro: 70, z: -0.1 }], guard] },
  hook: { punch: 'hook', start: fist, hit: 1, keys: [[220, { trunk: -15, plane: 60, elev: 55, rot: 10 }], [250, { trunk: 50, plane: 0, elev: 80, rot: 40, elbow: 80 }], guard] },
  uppercut: { punch: 'upper', start: fist, hit: 1, keys: [[260, { elev: -5, elbow: 85, y: -0.12 }], [260, { elev: 75, elbow: 100, y: 0.05, trunk: 12 }], guard] },
};
// The phone lies along the hand, which is bent back under an imagined ball beside the forehead.
const ball = { elev: 55, elbow: 105, pro: 85, flex: -45, grip: 5, plane: 5, rot: 0 };
export const SHOTS = {
  'set shot': { start: ball, hit: 1, keys: [[350, { y: -0.2, elev: 40, elbow: 115 }], [330, { y: 0.02, elev: 125, elbow: [15, 0.1, 0.9], flex: [50, 0.45, 1] }], [600, { ...ball, y: 0 }]] },
  'held like a remote, flicked up and over': { start: { elev: 40, elbow: 90, grip: 20, pro: 20 }, hit: 1, keys: [[320, { elbow: 125 }], [260, { elev: 85, elbow: 40, grip: 5 }], [600, { elev: 40, elbow: 90, grip: 20 }]] },
};
// Pinched beside the face, pointing at the board.
const pinch = { elev: 72, elbow: 75, grip: -55, plane: 5, rot: 0, lean: 5 };
export const DARTS = {
  'dart throw': { start: pinch, hit: 1, keys: [[350, { elbow: 100 }], [190, { elbow: 35, elev: 78, grip: [-20, 0.4, 1] }], [500, pinch]] },
  'small flick': { start: { elev: 30, elbow: 65, grip: 0, plane: 5, rot: 0 }, hit: 1, keys: [[260, { grip: 22 }], [150, { grip: -22, elbow: 60 }], [400, { grip: 0, elbow: 65 }]] },
};
export const EVERYDAY = {
  'standing in guard, swaying': { start: fist, ms: 8000, waves: [{ joint: 'trunk', size: 4, hz: 0.5 }, { joint: 'elev', size: 3, hz: 0.7 }, { joint: 'y', size: 0.02, hz: 0.5 }] },
  'walking, arm hanging': { start: { elev: 0, elbow: 12, grip: 50, rot: 0 }, ms: 8000, waves: [{ joint: 'elev', size: 20, hz: 0.9 }, { joint: 'elbow', size: 8, hz: 0.9 }, { joint: 'y', size: 0.025, hz: 1.8 }] },
  'walking, reading the phone': { start: { elev: 25, elbow: 90, grip: 30, pro: 60 }, ms: 8000, waves: [{ joint: 'elev', size: 3, hz: 1.8 }, { joint: 'elbow', size: 4, hz: 1.8 }, { joint: 'trunk', size: 6, hz: 0.9 }, { joint: 'y', size: 0.03, hz: 1.8 }] },
  'lifting the phone to read': { start: { elev: 0, elbow: 10, grip: 25 }, keys: [[700, { elev: 30, elbow: 105, pro: 60 }]] },
  'lowering the phone': { start: { elev: 30, elbow: 105, grip: 25, pro: 60 }, keys: [[650, { elev: 0, elbow: 10, pro: 0 }]] },
  'taking up the guard': { start: { elev: 0, elbow: 10, grip: 60 }, keys: [[600, fist]] },
  'lowering the guard': { start: fist, keys: [[600, { elev: 0, elbow: 10 }]] },
};
