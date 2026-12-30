// Pin and ball physics (pure, no DOM): ten rigid bodies plus the ball, solved with impulses at a fixed step.
// Metres, y up, the ball travels toward -z, foul line at z = 0. The same seed and input always give the same result.

export const LANE = { half: 0.525, length: 18.29, gutter: 0.235, gutterY: -0.09, wall: 0.8, deckEnd: -19.42, pitY: -0.75, back: -20.7 };
export const BALL_R = 0.108;
const STEP = 1 / 300;
export const LANE_STEP = STEP;
const G = 9.81, BALL_M = 6.4, PIN_M = 1.55, IT = 0.0135, IA = 0.0017;
const CM = 0.148;                                   // centre of mass above the base
export const PIN_CM = CM;
const ROW = 0.3048 * Math.sqrt(3) / 2;
/** [x, z] of pins 1..10, seen from the bowler: 7 8 9 10 is the back row, left to right. */
export const PIN_SPOTS = [];
for (let row = 0; row < 4; row++) for (let i = 0; i <= row; i++) PIN_SPOTS.push([(i - row / 2) * 0.3048, -LANE.length - row * ROW]);

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pin outline along its axis (from the centre of mass): two capsules against other bodies, points against the floor.
const CAPS = [[0.05 - CM, 0.15 - CM, 0.057], [0.15 - CM, 0.345 - CM, 0.032]];
const FLOOR = [[-0.033, 0.06], [0.197, 0.032]];
const RIM = Array.from({ length: 8 }, (_, i) => [Math.cos(i * Math.PI / 4) * 0.0265, -CM, Math.sin(i * Math.PI / 4) * 0.0265]);

const newPin = (n, x, z) => ({ n, p: [x, CM, z], q: [0, 0, 0, 1], v: [0, 0, 0], w: [0, 0, 0], u: [0, 1, 0], awake: false, still: 0 });
export const rackPins = (numbers = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) => numbers.map((n) => ({ n, x: PIN_SPOTS[n - 1][0], z: PIN_SPOTS[n - 1][1] }));

/** guards: gutter guards are up, so the ball bounces back onto the lane. */
export function createLane(seed = 1, pins = rackPins(), guards = false) {
  const r = rng(seed);
  return {
    r, guards, time: 0, done: false, gutter: false, hitAt: 0, thrown: false, events: [],
    pins: pins.map(({ n, x, z }) => newPin(n, x + (r() - 0.5) * 0.011, z + (r() - 0.5) * 0.011)),
    ball: { p: [0, BALL_R, 0], v: [0, 0, 0], roll: 0, gone: false }, curve: 0, friction: 0,
  };
}

const HOOK_FROM = 8.5;                               // the oil ends here and the ball starts to grip
const HOOK = 0.8;                                   // sideways acceleration at full spin, m/s^2
/**
 * x = start, angle = radians (right positive), speed m/s, hook -1..1 (right positive).
 * `target` instead of `angle` picks the angle that arrives at that x, for tests and computer players.
 */
export function throwBall(lane, { x = 0, angle = 0, speed = 7.5, hook = 0, target }) {
  const a = hook * HOOK, t = (LANE.length - HOOK_FROM) / speed;
  if (target !== undefined) angle = Math.atan2(target - x - 0.5 * a * t * t, LANE.length);
  const b = lane.ball;
  b.p = [x, BALL_R, 0]; b.v = [Math.sin(angle) * speed, 0, -Math.cos(angle) * speed];
  lane.curve = a; lane.thrown = true;
  return angle;
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const invI = (pin, t) => {                          // inverse inertia times a world vector
  const k = dot(pin.u, t) * (1 / IA - 1 / IT);
  return [t[0] / IT + pin.u[0] * k, t[1] / IT + pin.u[1] * k, t[2] / IT + pin.u[2] * k];
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const rotate = (q, v) => {
  const [x, y, z, w] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]);
  return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx];
};
const pointV = (b, r) => (b.w ? [b.v[0] + b.w[1] * r[2] - b.w[2] * r[1], b.v[1] + b.w[2] * r[0] - b.w[0] * r[2], b.v[2] + b.w[0] * r[1] - b.w[1] * r[0]] : b.v);
function push(b, r, n, j) {
  const m = b.w ? PIN_M : BALL_M;
  b.v[0] += n[0] * j / m; b.v[1] += n[1] * j / m; b.v[2] += n[2] * j / m;
  if (b.w) { const d = invI(b, cross(r, n)); b.w[0] += d[0] * j; b.w[1] += d[1] * j; b.w[2] += d[2] * j; }
}
const weight = (b, r, n) => (b.w ? 1 / PIN_M + dot(cross(r, n), invI(b, cross(r, n))) : 1 / BALL_M);

/** a gets pushed along n, b (may be null: the building) the other way. */
function contact(list, a, b, point, n, depth, bounce, friction) {
  const ra = [point[0] - a.p[0], point[1] - a.p[1], point[2] - a.p[2]];
  const rb = b && [point[0] - b.p[0], point[1] - b.p[1], point[2] - b.p[2]];
  const va = pointV(a, ra), vb = b ? pointV(b, rb) : [0, 0, 0];
  const vn = (va[0] - vb[0]) * n[0] + (va[1] - vb[1]) * n[1] + (va[2] - vb[2]) * n[2];
  list.push({ a, b, ra, rb, n, friction, j: 0, k: 1 / (weight(a, ra, n) + (b ? weight(b, rb, n) : 0)),
    aim: Math.max(vn < -0.35 ? -vn * bounce : 0, Math.min(0.7, Math.max(0, depth - 0.0006) * 0.12 / STEP)) });
  return vn;
}

function closest(p1, d1, p2, d2) {                   // parameters of the nearest points of two segments
  const r = [p1[0] - p2[0], p1[1] - p2[1], p1[2] - p2[2]];
  const a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r), c = dot(d1, r), b = dot(d1, d2), den = a * e - b * b;
  const cl = (v) => Math.min(1, Math.max(0, v));
  let s = den > 1e-9 ? cl((b * f - c * e) / den) : 0.5, t = (b * s + f) / e;
  if (t < 0) { t = 0; s = cl(-c / a); } else if (t > 1) { t = 1; s = cl((b - c) / a); }
  return [s, t];
}
const along = (pin, y) => [pin.p[0] + pin.u[0] * y, pin.p[1] + pin.u[1] * y, pin.p[2] + pin.u[2] * y];

function floorContacts(list, pin, pt, r) {
  const x = pt[0], z = pt[2], low = pt[1] - r, ax = Math.abs(x), side = Math.sign(x) || 1;
  const floor = z < LANE.deckEnd ? LANE.pitY : ax > LANE.half ? LANE.gutterY : 0;
  const depth = floor - low;
  if (depth > 0) {
    // Deep under the lane surface means that it came from the side: push it back there.
    if (depth > 0.035 && floor === 0) contact(list, pin, null, pt, ax > LANE.half - 0.12 ? [side, 0, 0] : [0, 1, 0], 0.004, 0.1, 0.2);
    else contact(list, pin, null, [x, low, z], [0, 1, 0], depth, 0.22, floor < -0.5 ? 0.9 : 0.27);
  }
  if (ax + r > LANE.wall && z > LANE.back) contact(list, pin, null, [side * LANE.wall, pt[1], z], [-side, 0, 0], ax + r - LANE.wall, 0.45, 0.2);
  if (z - r < LANE.back) contact(list, pin, null, [x, pt[1], LANE.back], [0, 0, 1], LANE.back - z + r, 0.08, 0.4);
}

export function stepLane(lane) {
  const { ball, pins } = lane, dt = STEP, list = [];
  lane.time += dt;
  if (!lane.thrown) return;

  // Ball on the lane.
  if (!ball.gone) {
    const near = ball.p[2] > -LANE.length + 0.35;
    if (!lane.gutter && near) {
      if (ball.p[2] < -HOOK_FROM) ball.v[0] += lane.curve * dt;
      ball.v[2] += 0.12 * dt;
    }
    const rail = LANE.half - BALL_R * 0.55;
    if (lane.guards && near && Math.abs(ball.p[0]) > rail) {
      const side = Math.sign(ball.p[0]); ball.p[0] = side * rail;
      if (ball.v[0] * side > 0) { ball.v[0] *= -0.6; lane.curve *= -0.3; lane.events.push('rail'); }
    }
    if (!lane.gutter && ball.p[2] > LANE.deckEnd && Math.abs(ball.p[0]) > LANE.half) {
      if (near) { lane.gutter = true; lane.events.push('gutter'); }
      else if (Math.abs(ball.p[0]) > LANE.half + 0.1) lane.edge = true;
    }
    if (lane.gutter || lane.edge) {
      const mid = Math.sign(ball.p[0]) * (LANE.half + LANE.gutter / 2);
      ball.v[0] += ((mid - ball.p[0]) * 60 - ball.v[0] * 11) * dt;
    }
    ball.v[1] -= G * dt;
    if (ball.v[2] > -1.2 && ball.p[2] > LANE.back + 0.4) ball.v[2] -= 3 * dt; // always reaches the pit
  }

  for (let i = 0; i < pins.length; i++) {
    const p = pins[i];
    if (p.awake) { p.v[1] -= G * dt; }
  }
  // Ball against pins.
  if (!ball.gone && !lane.gutter && ball.p[2] < -LANE.length + 0.4) for (const p of pins) if (!p.gone) {
    const dx = p.p[0] - ball.p[0], dz = p.p[2] - ball.p[2];
    if (dx * dx + dz * dz > 0.17) continue;
    for (const [y0, y1, r] of CAPS) {
      const a = along(p, y0), l = y1 - y0, d = [ball.p[0] - a[0], ball.p[1] - a[1], ball.p[2] - a[2]];
      const t = Math.min(l, Math.max(0, dot(d, p.u))), c = along(p, y0 + t);
      const n = [c[0] - ball.p[0], c[1] - ball.p[1], c[2] - ball.p[2]], len = Math.sqrt(dot(n, n)) || 1e-6, depth = r + BALL_R - len;
      if (depth <= 0) continue;
      n[0] /= len; n[1] /= len; n[2] /= len;
      p.awake = true; p.still = 0;
      const vn = contact(list, p, ball, [c[0] - n[0] * r, c[1] - n[1] * r, c[2] - n[2] * r], n, depth, 0.62, 0.1);
      if (vn < -0.8) { if (!lane.hitAt) { lane.hitAt = lane.time; lane.events.push('crash'); } else if (vn < -2) lane.events.push('pin'); }
      break;
    }
  }
  // Pins against pins.
  for (let i = 0; i < pins.length; i++) for (let k = i + 1; k < pins.length; k++) {
    const a = pins[i], b = pins[k];
    if ((!a.awake && !b.awake) || a.gone || b.gone) continue;
    const dx = a.p[0] - b.p[0], dy = a.p[1] - b.p[1], dz = a.p[2] - b.p[2];
    if (dx * dx + dy * dy + dz * dz > 0.2) continue;
    for (const ca of CAPS) for (const cb of CAPS) {
      const la = ca[1] - ca[0], lb = cb[1] - cb[0], pa = along(a, ca[0]), pb = along(b, cb[0]);
      const [s, t] = closest(pa, [a.u[0] * la, a.u[1] * la, a.u[2] * la], pb, [b.u[0] * lb, b.u[1] * lb, b.u[2] * lb]);
      const qa = along(a, ca[0] + s * la), qb = along(b, cb[0] + t * lb);
      const n = [qa[0] - qb[0], qa[1] - qb[1], qa[2] - qb[2]], len = Math.sqrt(dot(n, n)), depth = ca[2] + cb[2] - len;
      if (depth <= 0 || len < 1e-6) continue;
      n[0] /= len; n[1] /= len; n[2] /= len;
      a.awake = b.awake = true;
      const vn = contact(list, a, b, [qb[0] + n[0] * cb[2], qb[1] + n[1] * cb[2], qb[2] + n[2] * cb[2]], n, depth, 0.58, 0.12);
      if (vn < -1.5) lane.events.push('pin');
      if (vn < -0.05) a.still = b.still = 0;
    }
  }
  for (const p of pins) if (p.awake) {
    if (p.p[1] - 0.27 < (p.p[2] < LANE.deckEnd ? LANE.pitY : 0) || Math.abs(p.p[0]) > 0.55 || p.p[2] < LANE.back + 0.3) {
      for (const r of RIM) { const o = rotate(p.q, r); floorContacts(list, p, [p.p[0] + o[0], p.p[1] + o[1], p.p[2] + o[2]], 0); }
      for (const [y, r] of FLOOR) floorContacts(list, p, along(p, y), r);
    }
  }

  for (let it = 0; it < 7; it++) for (const c of list) {
    const va = pointV(c.a, c.ra), vb = c.b ? pointV(c.b, c.rb) : [0, 0, 0], n = c.n;
    const d = [va[0] - vb[0], va[1] - vb[1], va[2] - vb[2]], vn = dot(d, n);
    const j = Math.max(0, c.j + (c.aim - vn) * c.k), dj = j - c.j; c.j = j;
    if (dj) { push(c.a, c.ra, n, dj); if (c.b) push(c.b, c.rb, n, -dj); }
    const t = [d[0] - n[0] * vn, d[1] - n[1] * vn, d[2] - n[2] * vn], vt = Math.sqrt(dot(t, t));
    if (vt > 1e-5 && c.j > 0) {
      t[0] /= vt; t[1] /= vt; t[2] /= vt;
      const f = -Math.min(c.friction * c.j * 0.35, vt * c.k * 0.6);
      push(c.a, c.ra, t, f); if (c.b) push(c.b, c.rb, t, -f);
    }
  }

  if (!ball.gone) {
    for (let i = 0; i < 3; i++) ball.p[i] += ball.v[i] * dt;
    const floor = (ball.p[2] < LANE.deckEnd - 0.05 ? LANE.pitY : lane.gutter || lane.edge ? Math.max(LANE.gutterY, -(Math.abs(ball.p[0]) - LANE.half) * 1.2) : 0) + BALL_R;
    if (ball.p[1] < floor) { ball.p[1] = floor; if (ball.v[1] < 0) ball.v[1] = 0; }
    ball.p[1] = Math.min(ball.p[1], BALL_R + 0.12);
    const w = LANE.wall - BALL_R; if (Math.abs(ball.p[0]) > w) { ball.p[0] = Math.sign(ball.p[0]) * w; ball.v[0] *= -0.3; }
    ball.roll += -ball.v[2] / BALL_R * dt;
    if (ball.p[2] < LANE.back + 0.35) { ball.gone = true; ball.v = [0, 0, 0]; lane.pitAt = lane.time; lane.events.push('pit'); }
  }
  let busy = false;
  for (const p of pins) if (p.awake) {
    const { v, w, q } = p;
    const lin = 1 - 0.12 * dt, ang = 1 - (p.u[1] > 0.97 ? 2.2 : 0.9) * dt;
    const vv = Math.sqrt(dot(v, v)), ww = Math.sqrt(dot(w, w)), kv = Math.min(1, 14 / (vv || 1)) * lin, kw = Math.min(1, 60 / (ww || 1)) * ang;
    for (let i = 0; i < 3; i++) { v[i] *= kv; w[i] *= kw; p.p[i] += v[i] * dt; }
    const h = dt / 2, [x, y, z, s] = q;
    q[0] += h * (w[0] * s + w[1] * z - w[2] * y); q[1] += h * (w[1] * s + w[2] * x - w[0] * z);
    q[2] += h * (w[2] * s + w[0] * y - w[1] * x); q[3] += h * (-w[0] * x - w[1] * y - w[2] * z);
    const l = Math.sqrt(q[0] ** 2 + q[1] ** 2 + q[2] ** 2 + q[3] ** 2); for (let i = 0; i < 4; i++) q[i] /= l;
    p.u = rotate(q, [0, 1, 0]);
    if (p.p[1] < -0.35) { p.awake = false; p.gone = true; continue; }
    p.still = vv < 0.09 && ww < 0.7 ? p.still + dt : 0;
    if (p.still > 0.35 && (p.u[1] > 0.998 || p.u[1] < 0.5)) p.awake = false; else busy = true;
  }
  const since = lane.time - (lane.hitAt || lane.pitAt || lane.time);
  if (ball.gone && (!busy && lane.time - lane.pitAt > 0.4 || since > 5) || lane.time > 11.5) lane.done = true;
}

const up = (p) => p.u[1] > 0.94 && p.p[1] > CM - 0.03 && p.p[1] < CM + 0.05 && p.p[2] > LANE.deckEnd && Math.abs(p.p[0]) < LANE.half;
export const standing = (lane) => lane.pins.filter(up).map((p) => p.n);
/** Standing pins with the places they slid to, ready for the next ball. */
export const keepPins = (lane) => lane.pins.filter(up).map((p) => ({ n: p.n, x: p.p[0], z: p.p[2] }));

export function simulate(shot, seed = 1, pins) {
  const lane = createLane(seed, pins), before = lane.pins.map((p) => p.n);
  throwBall(lane, shot);
  while (!lane.done) stepLane(lane);
  const left = standing(lane);
  return { lane, up: left, down: before.filter((n) => !left.includes(n)), time: lane.time };
}
