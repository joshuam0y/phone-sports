// Ball flight, bounce and roll. Pure: no DOM, no dependencies.
import { surfaceAt, heightAt, onPath } from './course.js';

const G = 9.81;
const DRAG = 0.0047;      // drag acceleration = DRAG * v^2
const SPIN_DECAY = 0.06;  // per second
const WIND = 0.8;         // share of the wind the ball feels
const ROLL_SLOPE = 0.7;   // share of gravity that acts along a slope (rolling sphere = 5/7)
const CUP_RADIUS = 0.25;  // generous on purpose
const CUP_SPEED = 2.8;    // faster than this and the ball runs over the hole
export const CATCH = 0.6;  // a slow putt this close to the hole is drawn in, so nobody has to tap in
const CATCH_SPEED = 0.8;
const MAX_STEP = 1 / 60;
const WALL = 0.1;         // how close the ball gets to a mini golf wall
const RAD = Math.PI / 180;

// speed: launch speed (m/s) at power 1. loft: launch angle, degrees. lift: spin lift coefficient.
// grip: how hard backspin checks the first bounce. face: how strongly face error matters.
export const CLUBS = {
  driver: { id: 'driver', name: 'Driver', carry: 210, speed: 72.25, loft: 13, lift: 0.0026, grip: 0, face: 1 },
  wood: { id: 'wood', name: '3 wood', carry: 180, speed: 61.76, loft: 16, lift: 0.0027, grip: 0.05, face: 1 },
  iron: { id: 'iron', name: '5 iron', carry: 150, speed: 51.5, loft: 21, lift: 0.0028, grip: 0.15, face: 1 },
  short: { id: 'short', name: '9 iron', carry: 118, speed: 41.74, loft: 30, lift: 0.0025, grip: 0.27, face: 0.9 },
  wedge: { id: 'wedge', name: 'Wedge', carry: 85, speed: 33.4, loft: 42, lift: 0.002, grip: 0.4, face: 0.8 },
  sand: { id: 'sand', name: 'Sand wedge', carry: 55, speed: 26.9, loft: 54, lift: 0.0016, grip: 0.5, face: 0.7 }, // short, high and soft; best out of sand
  putter: { id: 'putter', name: 'Putter', carry: 35, speed: Math.sqrt(2 * 0.9 * 35), loft: 0, lift: 0, grip: 0, face: 0.17 },
};

// friction: rolling deceleration m/s^2. bounce: vertical restitution. keep: forward speed kept per bounce.
const GROUND = {
  tee: { friction: 2.2, bounce: 0.36, keep: 0.6 },
  fairway: { friction: 2.2, bounce: 0.36, keep: 0.6 },
  green: { friction: 0.9, bounce: 0.3, keep: 0.55 },
  rough: { friction: 4.8, bounce: 0.28, keep: 0.55 },
  bunker: { friction: 12, bounce: 0.05, keep: 0.2 },
};

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const num = (v, fallback) => (Number.isFinite(v) ? v : fallback);
const bearing = (from, to) => Math.atan2(to.x - from.x, from.z - to.z);
const canopy = (tree) => tree.h * 0.22;

// ---------- suggestions ----------

/** Where to aim: the hole, or the furthest good spot on the way to it. */
export function target(hole, pos) {
  const { cup, path } = hole;
  if (hole.mini) {
    // The furthest point down the lane with a clear, straight run.
    for (let i = path.length - 1; i > 0; i--) for (let k = 0; k <= 20; k++) {
      const p = i === path.length - 1 && !k ? cup : { x: path[i].x + (path[i - 1].x - path[i].x) * k / 20, z: path[i].z + (path[i - 1].z - path[i].z) * k / 20 };
      const far = Math.hypot(p.x - pos.x, p.z - pos.z), n = Math.ceil(far / 0.4);
      let clear = far > 0.3;
      for (let j = 1; clear && j <= n; j++) {
        const x = pos.x + (p.x - pos.x) * j / n, z = pos.z + (p.z - pos.z) * j / n, c = onPath(path, x, z);
        clear = Math.hypot(x - c.x, z - c.z) < hole.width - WALL && !hole.posts.some((o) => Math.hypot(x - o.x, z - o.z) < o.r + WALL);
      }
      if (clear) return p;
    }
    return cup;
  }
  if (Math.hypot(cup.x - pos.x, cup.z - pos.z) <= CLUBS.driver.carry + 15) return cup;
  // Furthest point along the fairway that a good drive reaches.
  const reach = CLUBS.driver.carry + 5;
  for (let i = path.length - 1; i > 0; i--) {
    const a = path[i - 1], b = path[i];
    for (let k = 0; k <= 20; k++) {
      const p = { x: b.x + (a.x - b.x) * k / 20, z: b.z + (a.z - b.z) * k / 20 };
      if (Math.hypot(p.x - pos.x, p.z - pos.z) <= reach) return p;
    }
  }
  return cup;
}

export function suggestAim(hole, pos) {
  return bearing(pos, target(hole, pos));
}

/** Close to the green with nothing but short grass in the way: roll it. */
function canPutt(hole, pos) {
  const { cup } = hole, far = Math.hypot(cup.x - pos.x, cup.z - pos.z), n = Math.max(1, Math.ceil(far / 0.25));
  let off = 0, cost = 0;
  for (let i = 0; i < n; i++) {
    const s = surfaceAt(hole, pos.x + (cup.x - pos.x) * i / n, pos.z + (cup.z - pos.z) * i / n), g = GROUND[s];
    if (!g || s === 'bunker') return false;
    if (s !== 'green') off += far / n;
    cost += 2 * g.friction * far / n;
  }
  return off <= 4 && cost < CLUBS.putter.speed ** 2 * 0.7;
}

/** How far a full, straight shot really goes from here: long grass and wind count. */
function fullShot(hole, pos, club, aim, wind) {
  const ball = launch({ hole: { ...hole, trees: [], water: [], sea: null }, pos, club, power: 1, faceDeg: 0, aim, wind });
  for (let i = 0; i < 900 && ball.mode === 'fly'; i++) { flyStep(hole, ball, 1 / 30); if (ball.events.length) break; }
  return Math.hypot(ball.x - pos.x, ball.z - pos.z);
}

export function suggestClub(hole, pos, wind) {
  const here = surfaceAt(hole, pos.x, pos.z);
  if (here === 'green' || canPutt(hole, pos)) return 'putter';
  const t = target(hole, pos);
  const dist = Math.hypot(t.x - pos.x, t.z - pos.z), line = bearing(pos, t);
  if (here === 'bunker') return dist <= CLUBS.sand.carry * 0.8 ? 'sand' : 'wedge';
  const order = ['sand', 'wedge', 'short', 'iron', 'wood', 'driver']; // the shortest one that gets there with a full swing
  const found = order.findIndex((c) => dist <= fullShot(hole, pos, c, line, wind) + (CLUBS[c].carry < 100 ? 3 : 8)), pick = found < 0 ? order.length - 1 : found;
  if (!hole.water.length && !hole.sea) return order[pick];
  // Avoid a club whose full shot would finish in water: first try shorter ones, then longer.
  const a = bearing(pos, t);
  const wet = (club) => {
    const full = CLUBS[club].carry;
    for (let d = full - 8; d <= full + (full < 100 ? 16 : 45); d += 4) {
      if (surfaceAt(hole, pos.x + Math.sin(a) * d, pos.z - Math.cos(a) * d) === 'water') return true;
    }
    return false;
  };
  for (const i of [0, -1, -2, -3, -4, -5, 1, 2, 3, 4, 5].map((k) => pick + k)) {
    if (order[i] && !wet(order[i])) return order[i];
  }
  return order[pick];
}

// ---------- launch ----------

/** Raw face angle -> forgiving error in "effective degrees" (dead zone, then diminishing). */
function faceError(faceDeg) {
  const f = clamp(num(faceDeg, 0), -30, 30);
  const over = Math.max(0, Math.abs(f) - 3);
  return Math.sign(f) * 20 * (1 - Math.exp(-over / 20));
}

export function launch({ hole, pos, club, power, faceDeg, aim, wind }) {
  const c = CLUBS[club] || CLUBS.iron;
  const lie = surfaceAt(hole, pos.x, pos.z);
  let speed = c.speed * clamp(num(power, 0), 0.02, 1.1);
  if (c.loft) {
    if (lie === 'rough') speed *= 0.95;
    if (lie === 'bunker') speed *= c.id === 'sand' ? 0.97 : c.id === 'wedge' ? 0.9 : 0.6;
  }
  const err = faceError(faceDeg) * c.face;
  // Part of the error starts the ball off line; the rest becomes sidespin.
  const dir = num(aim, 0) + err * (c.loft ? 0.2 : 1) * RAD;
  const loft = c.loft * RAD;
  const flat = speed * Math.cos(loft);
  const ball = {
    x: pos.x, y: heightAt(hole, pos.x, pos.z), z: pos.z,
    vx: Math.sin(dir) * flat, vy: speed * Math.sin(loft), vz: -Math.cos(dir) * flat,
    spinBack: c.lift, spinSide: c.loft ? err * 0.00006 : 0, grip: c.grip,
    wind: { x: num(wind?.x, 0), z: num(wind?.z, 0) },
    putt: !c.loft, mode: c.loft ? 'fly' : 'roll', rollTime: 0, events: [], skipTrees: [], hitTrees: [],
  };
  // A ball lying under a tree can always be played out.
  hole.trees.forEach((t, i) => {
    if (Math.hypot(t.x - pos.x, t.z - pos.z) < canopy(t) + 0.5) ball.skipTrees.push(i);
  });
  return ball;
}

// ---------- stepping ----------

function hitTrees(hole, ball) {
  for (let i = 0; i < hole.trees.length; i++) {
    const t = hole.trees[i], r = canopy(t);
    const dx = ball.x - t.x, dz = ball.z - t.z;
    if (dx > r || dx < -r || dz > r || dz < -r) continue;
    const d = Math.hypot(dx, dz);
    if (d > r || ball.skipTrees.includes(i)) continue;
    const up = ball.y - heightAt(hole, t.x, t.z);
    if (up > t.h) continue;
    if (up < t.h * 0.3) {
      // Trunk: bounce off, losing most of the speed.
      const nx = d ? dx / d : 0, nz = d ? dz / d : 1;
      const vn = ball.vx * nx + ball.vz * nz;
      if (d < 0.6 && vn < 0) {
        ball.vx = (ball.vx - 2 * vn * nx) * 0.4;
        ball.vz = (ball.vz - 2 * vn * nz) * 0.4;
        ball.spinSide = 0;
        ball.events.push('tree');
      }
    } else if (!ball.hitTrees.includes(i)) {
      // Leaves: once per tree, soak up speed and drop.
      ball.hitTrees.push(i);
      ball.vx *= 0.3; ball.vy *= 0.3; ball.vz *= 0.3;
      ball.spinBack = ball.spinSide = 0;
      ball.events.push('tree');
    }
  }
}

// ---------- the hole ----------
// Slow: it drops in. Quicker and off centre: it runs round the rim, then falls in or spins out. Quick and in
// the middle: it hits the back edge and pops up. Very quick: it flies straight over.

const RIM_RIDE = 1.75;    // up to this many times the dropping speed the rim still catches it
const DROP_TIME = 0.45, CUP_DEPTH = 0.24;
const PIN_NEAR = 0.14, PIN_TALL = 3;

/** The fastest a ball may roll and still drop, when its line misses the middle by `off`. */
const dropSpeed = (off) => CUP_SPEED * Math.sqrt(1 - 0.6 * Math.min(1, off / CUP_RADIUS) ** 2);

function drop(ball) {
  if (ball.rimmed) ball.events.push('lip in');
  ball.mode = 'roll'; ball.vy = 0; ball.ride = null;
  ball.drop = { time: 0, bounced: false };
}

/** Inside the hole: it falls, knocks against the sides and settles. */
function dropStep(hole, ball, dt) {
  const { cup } = hole, floor = heightAt(hole, cup.x, cup.z), d = ball.drop, side = CUP_RADIUS * 0.7;
  d.time += dt;
  ball.vy -= G * dt;
  ball.x += ball.vx * dt; ball.y += ball.vy * dt; ball.z += ball.vz * dt;
  const dx = ball.x - cup.x, dz = ball.z - cup.z, out = Math.hypot(dx, dz);
  if (out > side) {
    const nx = dx / out, nz = dz / out, v = ball.vx * nx + ball.vz * nz;
    ball.x = cup.x + nx * side; ball.z = cup.z + nz * side;
    if (v > 0) { ball.vx = (ball.vx - 1.6 * v * nx) * 0.7; ball.vz = (ball.vz - 1.6 * v * nz) * 0.7; }
    if (v > 0.5) ball.events.push('rattle');
  }
  if (ball.y < floor - CUP_DEPTH) {
    ball.y = floor - CUP_DEPTH; ball.vy = d.bounced ? 0 : 0.9;
    if (!d.bounced) ball.events.push('rattle');
    d.bounced = true;
  }
  if (d.time < DROP_TIME) return;
  ball.drop = null;
  finish(ball, 'holed', 'holed');
  ball.x = cup.x; ball.z = cup.z; ball.y = floor - CUP_DEPTH;
}

/** Round the edge of the hole, slowing down. */
function rideStep(hole, ball, dt) {
  const { cup } = hole, r = ball.ride;
  r.speed = Math.max(0.3, r.speed - 3 * dt);
  const turn = r.speed / CUP_RADIUS * dt;
  r.angle += r.way * turn; r.left -= turn;
  r.far += (CUP_RADIUS - r.far) * Math.min(1, dt * 14);
  ball.x = cup.x + Math.cos(r.angle) * r.far; ball.z = cup.z + Math.sin(r.angle) * r.far;
  ball.y = heightAt(hole, ball.x, ball.z);
  ball.vx = -Math.sin(r.angle) * r.way * r.speed; ball.vz = Math.cos(r.angle) * r.way * r.speed;
  if (r.speed < r.falls) return drop(ball);
  if (r.left > 0) return;
  ball.ride = null; ball.clear = 0.35;
  ball.events.push('lip');
}

function hitPin(hole, ball, px, py, pz) {
  const { cup } = hole, sx = ball.x - px, sz = ball.z - pz, len2 = sx * sx + sz * sz;
  const t = len2 ? clamp(((cup.x - px) * sx + (cup.z - pz) * sz) / len2, 0, 1) : 0;
  const x = px + sx * t, y = py + (ball.y - py) * t, z = pz + sz * t, up = y - heightAt(hole, cup.x, cup.z);
  if (Math.hypot(x - cup.x, z - cup.z) > PIN_NEAR || up < 0.25 || up > PIN_TALL) return;
  // Most of the speed goes into the flag; it drops down close to the hole.
  ball.x = x; ball.y = y; ball.z = z;
  ball.vx *= -0.07; ball.vz *= -0.07; ball.vy *= 0.3;
  ball.spinBack = ball.spinSide = 0; ball.pinned = true;
  ball.events.push('flag');
}

function tryCup(hole, ball, px, pz, landed) {
  const { cup } = hole, floor = heightAt(hole, cup.x, cup.z);
  if (ball.clear > 0 || ball.y - floor > 0.25) return;
  const sx = ball.x - px, sz = ball.z - pz, len2 = sx * sx + sz * sz;
  const t = len2 ? clamp(((cup.x - px) * sx + (cup.z - pz) * sz) / len2, 0, 1) : 0;
  const dx = px + sx * t - cup.x, dz = pz + sz * t - cup.z, near = Math.hypot(dx, dz);
  if (near > CUP_RADIUS) return;
  const v = Math.hypot(ball.vx, ball.vz);
  if (ball.mode === 'fly') {
    if (v <= CUP_SPEED && ball.vy <= 0 || landed && v <= CUP_SPEED) { ball.x = px + sx * t; ball.z = pz + sz * t; return drop(ball); }
    if (landed && v < 12) { // down on the rim: up it hops
      ball.vx *= 0.4; ball.vz *= 0.4; ball.vy = Math.max(ball.vy, 2.2);
      ball.rimmed = true; ball.clear = 0.1; ball.events.push('rim');
    }
    return;
  }
  // How far its line passes from the middle.
  const off = v > 0.05 ? Math.min(CUP_RADIUS, Math.abs((px - cup.x) * ball.vz - (pz - cup.z) * ball.vx) / v) : near;
  const falls = dropSpeed(off);
  if (v <= falls) { ball.x = px + sx * t; ball.z = pz + sz * t; return drop(ball); }
  if (t >= 1) return; // not past the middle yet
  if (off < CUP_RADIUS * 0.4) {
    if (v > CUP_SPEED * 2.1) return;
    const stays = v <= CUP_SPEED * 1.5;
    ball.x = px + sx * t; ball.z = pz + sz * t; ball.y = floor;
    ball.vx *= stays ? 0.06 : 0.5; ball.vz *= stays ? 0.06 : 0.5; ball.vy = stays ? 2 : 1.7;
    ball.mode = 'fly'; ball.spinBack = ball.spinSide = 0; ball.grip = 0;
    ball.rimmed = true; ball.clear = 0.1;
    ball.events.push('rim');
    if (!stays) ball.events.push('lip');
  } else if (v <= falls * RIM_RIDE) {
    const quick = (v / falls - 1) / (RIM_RIDE - 1); // 0 only just too fast, 1 as fast as the rim can hold
    ball.ride = { angle: Math.atan2(dz, dx), way: Math.sign(dx * ball.vz - dz * ball.vx) || 1, far: near, speed: v * 0.8, falls: falls * 0.75, left: 3.2 - 2.5 * quick };
    ball.rimmed = true;
    ball.events.push('rim');
  }
}

function finish(ball, mode, event) {
  ball.mode = mode;
  ball.vx = ball.vy = ball.vz = 0;
  if (event) ball.events.push(event);
}

/** How steep the ground is: rise per metre towards +x and +z. */
export function slope(hole, x, z) {
  const e = 0.1;
  return [
    (heightAt(hole, x + e, z) - heightAt(hole, x - e, z)) / (2 * e),
    (heightAt(hole, x, z + e) - heightAt(hole, x, z - e)) / (2 * e),
  ];
}

function flyStep(hole, ball, dt) {
  const { vx, vy, vz } = ball;
  // Aerodynamic forces depend on velocity relative to the moving air.
  const ax = vx - ball.wind.x * WIND, az = vz - ball.wind.z * WIND;
  const v = Math.hypot(ax, vy, az), flat = Math.hypot(ax, az) || 1e-9;
  const fx = ax / flat, fz = az / flat;
  // Lift is perpendicular to the velocity, in the vertical plane; sidespin pushes right (-fz, fx).
  const lift = ball.spinBack * v, side = ball.spinSide * v * v, drag = DRAG * v;
  ball.vx += (-drag * ax - lift * vy * fx - side * fz) * dt;
  ball.vy += (-G - drag * vy + lift * flat) * dt;
  ball.vz += (-drag * az - lift * vy * fz + side * fx) * dt;
  const keep = 1 - SPIN_DECAY * dt;
  ball.spinBack *= keep; ball.spinSide *= keep;
  ball.x += (vx + ball.vx) / 2 * dt;
  ball.y += (vy + ball.vy) / 2 * dt;
  ball.z += (vz + ball.vz) / 2 * dt;

  const ground = heightAt(hole, ball.x, ball.z);
  if (ball.y > ground) return;
  ball.y = ground;
  const surface = surfaceAt(hole, ball.x, ball.z);
  if (surface === 'water') return finish(ball, 'water', 'splash');
  if (surface === 'out') return finish(ball, 'out');

  const g = GROUND[surface], [gx, gz] = slope(hole, ball.x, ball.z);
  const n = 1 / Math.hypot(gx, 1, gz), nx = -gx * n, nz = -gz * n;
  const vn = ball.vx * nx + ball.vy * n + ball.vz * nz;
  if (vn >= 0) return;
  const keepT = g.keep * (1 - ball.grip), up = -vn * g.bounce;
  ball.vx = (ball.vx - vn * nx) * keepT + up * nx;
  ball.vy = (ball.vy - vn * n) * keepT + up * n;
  ball.vz = (ball.vz - vn * nz) * keepT + up * nz;
  ball.spinBack = 0; ball.spinSide *= 0.2; ball.grip *= 0.5;
  ball.events.push('bounce');
  if (up < 1.2) { ball.mode = 'roll'; ball.vy = 0; }
}

const LOOP_PULL = 1.5; // gentle: a loop is easy to get round
export const loopSpeed = (loop) => 2 * Math.sqrt(LOOP_PULL * loop.r); // the slowest ball that gets round
/** Rolling past the foot of a loop: up it goes. */
function enterLoop(hole, ball, px, pz) {
  for (const loop of hole.loops ?? []) {
    const fx = Math.sin(loop.dir), fz = -Math.cos(loop.dir), was = (px - loop.x) * fx + (pz - loop.z) * fz, now = (ball.x - loop.x) * fx + (ball.z - loop.z) * fz;
    const side = -(ball.x - loop.x) * fz + (ball.z - loop.z) * fx, v = ball.vx * fx + ball.vz * fz;
    if (was > 0 || now <= 0 || v <= 0 || Math.abs(side) > hole.width) continue;
    ball.loop = { ...loop, turn: 0, speed: v, side }; ball.events.push('loop');
    return;
  }
}
/** Round the loop: slower towards the top. Too slow, and it rolls back out the way it came. */
function loopStep(hole, ball, dt) {
  const l = ball.loop, fx = Math.sin(l.dir), fz = -Math.cos(l.dir);
  l.speed -= LOOP_PULL * Math.sin(l.turn) * dt;
  if (Math.abs(l.speed) < 0.05 && Math.abs(l.turn - Math.PI) < 0.3) l.speed = 0.1; // never stuck at the top
  l.turn += l.speed / l.r * dt;
  const out = l.turn >= 2 * Math.PI, back = l.turn <= 0, t = clamp(l.turn, 0, 2 * Math.PI), ease = (v) => clamp(v, 0, 1);
  const track = LOOP_SHIFT * (t / Math.PI - 1), side = t < 1 ? l.side + (track - l.side) * ease(t) : track * ease((2 * Math.PI - t) / 0.8);
  const ahead = out ? 0.02 : back ? -0.02 : Math.sin(t) * l.r;
  ball.x = l.x + fx * ahead - fz * side; ball.z = l.z + fz * ahead + fx * side;
  ball.y = heightAt(hole, l.x, l.z) + l.r * (1 - Math.cos(t));
  ball.vx = fx * l.speed * Math.cos(t); ball.vz = fz * l.speed * Math.cos(t); ball.vy = l.speed * Math.sin(t);
  if (out || back) { ball.vy = 0; ball.loop = null; }
}
/** How far the track of a loop leans to the side, so that the way out lies beside the way in. */
export const LOOP_SHIFT = 0.3;

function rollStep(hole, ball, dt) {
  const surface = surfaceAt(hole, ball.x, ball.z);
  if (surface === 'water') return finish(ball, 'water', 'splash');
  if (surface === 'out') return finish(ball, 'out');
  ball.rollTime += dt;
  // Friction creeps up after a while so a ball can never trickle for ever.
  const friction = GROUND[surface].friction * (1 + Math.max(0, ball.rollTime - 9) * 0.5);
  const cx = hole.cup.x - ball.x, cz = hole.cup.z - ball.z, near = Math.hypot(cx, cz), pace = Math.hypot(ball.vx, ball.vz);
  if (ball.putt && near < CATCH && near > 0 && pace < CATCH_SPEED && !(ball.clear > 0)) { // it curls in
    const k = Math.min(1, dt * 8), v = Math.max(pace, 0.6);
    ball.vx += (cx / near * v - ball.vx) * k; ball.vz += (cz / near * v - ball.vz) * k;
    ball.x += ball.vx * dt; ball.z += ball.vz * dt; ball.vy = 0; ball.y = heightAt(hole, ball.x, ball.z);
    return;
  }
  const [gx, gz] = slope(hole, ball.x, ball.z);
  const ax = -G * ROLL_SLOPE * gx, az = -G * ROLL_SLOPE * gz;
  let vx = ball.vx + ax * dt, vz = ball.vz + az * dt;
  const v = Math.hypot(vx, vz), left = v - friction * dt;
  if (left <= 0.02 && Math.hypot(ax, az) <= friction) return finish(ball, 'rest');
  const k = v > 0 ? Math.max(left, 0) / v : 0;
  vx *= k; vz *= k;
  const px = ball.x, pz = ball.z;
  ball.x += (ball.vx + vx) / 2 * dt;
  ball.z += (ball.vz + vz) / 2 * dt;
  ball.vx = vx; ball.vz = vz; ball.vy = 0;
  if (hole.mini) {
    const c = onPath(hole.path, ball.x, ball.z), out = Math.hypot(ball.x - c.x, ball.z - c.z), edge = hole.width - WALL;
    if (out > edge) bank(ball, c, edge, (ball.x - c.x) / out, (ball.z - c.z) / out);
    for (const p of hole.posts) {
      const d = Math.hypot(ball.x - p.x, ball.z - p.z) || 1e-6, near = p.r + WALL;
      if (d < near) bank(ball, p, near, (ball.x - p.x) / d, (ball.z - p.z) / d);
    }
  }
  ball.y = heightAt(hole, ball.x, ball.z);
  if (hole.loops?.length) enterLoop(hole, ball, px, pz);
}

/** Back to `far` from `from` along (nx, nz), with the speed across it turned around. */
function bank(ball, from, far, nx, nz) {
  ball.x = from.x + nx * far; ball.z = from.z + nz * far;
  const outward = from.r ? -1 : 1, v = (ball.vx * nx + ball.vz * nz) * outward;
  if (v <= 0) return;
  ball.vx -= 1.75 * v * nx * outward; ball.vz -= 1.75 * v * nz * outward;
  if (v > 0.4) ball.events.push('wall');
}

export function stepBall(hole, ball, dt) {
  const n = Math.max(1, Math.ceil(dt / MAX_STEP - 1e-6)), h = dt / n;
  for (let i = 0; i < n; i++) {
    if (ball.mode !== 'fly' && ball.mode !== 'roll') return ball;
    if (ball.drop) { dropStep(hole, ball, h); continue; }
    if (ball.loop) { loopStep(hole, ball, h); continue; }
    if (ball.ride) { rideStep(hole, ball, h); continue; }
    const px = ball.x, py = ball.y, pz = ball.z, heard = ball.events.length, flying = ball.mode === 'fly';
    if (flying) flyStep(hole, ball, h); else rollStep(hole, ball, h);
    if (ball.mode === 'water' || ball.mode === 'out') return ball;
    if (ball.clear > 0) ball.clear -= h;
    if (flying && !ball.pinned && !ball.rimmed) hitPin(hole, ball, px, py, pz);
    tryCup(hole, ball, px, pz, flying && ball.events.slice(heard).includes('bounce'));
    if (ball.drop || ball.ride) continue;
    if (ball.mode !== 'rest') hitTrees(hole, ball);
  }
  return ball;
}
