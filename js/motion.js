// Turns raw phone motion into racket strokes, bat swings, throws, basketball shots and bowls. Darts, the bow and
// boxing build on it in motion-more.js. Pure: no DOM, no clock of its own.
//
// There is no address pose here, so a swing is recognised by its place in a chain of "moves".
// A move is one continuous turn of the phone's long axis; it ends when the turn stops or reverses.
//   wind-up (slower) -> hit (faster, opposite way) -> return or next wind-up (slower)
// A hit is reported at the first sign that its speed has peaked. A move without a wind-up before it
// must be fast to count, because it could itself be the wind-up of something faster.
//
// World frame: y is up. Which way the screen lies is unknown, and only bowling needs a guess at it.

const DEG = Math.PI / 180;

// Safari hands on CoreMotion's gravity + userAcceleration unchanged (WebKit, WebCoreMotionManager.mm), and
// CoreMotion's gravity points down: face up at rest is z = -9.8. The W3C spec says +9.8.
// Multiplying a reading by this gives a vector that points UP at rest.
export const IOS_GRAVITY_SIGN = -1;

export const TUNING = {
  gapMs: 130,          // longer without gyro data and the current move is forgotten
  quietRate: 35,       // deg/s; slower than this is not a move
  tiltGain: 1.5,       // per second; pull of the accelerometer on the vertical when it can be trusted
  tiltFastGain: 12,    // the same for the first tiltFastMs, and after a gap
  tiltFastMs: 400,
  tiltMaxRate: 150,    // deg/s; faster than this the accelerometer is ignored
  tiltMaxError: 1.5,   // m/s^2 away from 1 g
  peakDrop: 0.985,     // one sample this far below the best is a peak; two falling samples are too
  peakFall: 3,         // deg/s; the same, so that noise on a slow swing is not a peak
  minArc: 9,           // deg turned before the peak
  windArc: 9,          // deg; smallest wind-up
  windMs: 1500,        // a wind-up is forgotten this long after it ends
  lightRate: 300,      // deg/s; below this a hit must beat its wind-up by windLight, above by windRatio
  windLight: 1.25,
  windRatio: 1.1,
  followRatio: 0.75,   // right after a hit, a move the other way must reach this share of it
  askedRate: 330,      // deg/s; enough for a stroke on the side the ball comes to
  followRest: 480,     // deg/s; the most followRatio can ask for once the follow-through has stopped
  restMs: 150,         // quiet for this long is a stop
  followMs: 1500,      // a finished swing is forgotten this long after it stops
  busyMoves: 4,        // this many moves without a hit in busyMs is fidgeting: a hit must reach busyRate
  busyMs: 2500,
  busyRate: 230,
  hangingRate: 330,    // deg/s; phone pointing at the floor: slower is an arm swinging while walking
  scoopRate: 1150,     // deg/s; an underhand serve is slower than a hand thrown up from below for a jump
  servingRate: 200,    // deg/s; the same when the game is waiting for an underhand serve
  loweringRate: 400,   // deg/s; falling from upright without tipping back first: slower is lowering the phone
  shootingRate: 250,   // deg/s; the same for a basketball shot that was drawn back first
  raisingRate: 330,    // deg/s; coming up after hanging still for raisingMs: slower is lifting it to read
  raisingMs: 600,
  // arc, level, levelRate: a bat first drops off the shoulder, which is a tip downward rather than a turn around;
  //   below levelRate (risingRate for an uppercut) at least `level` of the turn must be around the vertical, the
  //   right way for the hand
  // carry: deg/s of twist from which an upright racket is taken to be carried round by the arm
  // min: slowest hit after a wind-up; solo: slowest without one; refractory: ms between reports
  racket: { fullRate: 900, min: 105, solo: 600, refractory: 170, carry: 220 },
  bat: { fullRate: 1150, min: 250, solo: 300, wrongWay: 900, refractory: 700, arc: 40, level: 0.8, levelRate: 600, risingRate: 400, fallingRate: 460 },
  throw: { fullRate: 1100, min: 340, solo: 560, refractory: 500 },
  shoot: { leap: 1.1, sharp: 20, fullRate: 1200, min: 220, solo: 470, refractory: 450 },
  // windowMs: a thumb lifts late, so the release is looked for this far back. loose: deg/s of twist every arm has
  bowl: { fullRate: 500, min: 90, windowMs: 260, aimMs: 90, angle: 25, spin: 135, loose: 15 },
  // reach: deg from the middle to the edge of the aim; moving: deg/s from which the hand is throwing, not aiming
  dart: { fullRate: 620, min: 95, reach: 16, moving: 82, settled: 50, windowMs: 700, autoMs: 260, push: 0.62 },
  // drawMs: how long the button is held until the string is fully back
  bow: { fullRate: 1, reach: 11, drawMs: 850, least: 0.35, backMs: 90 },
  // Track & Field: pumps and flicks are told in motion-track.js; this entry lets the menu know the kind
  track: { fullRate: 900 },
  // speeds of the sword in deg/s. A slash is told at once when it is `sure`, or `early` but gaining speed fast (gain, deg/s^2);
  // a slow one (min) at its peak. solo, soloSure: the same without a wind-up before it. arc: deg swung before its direction counts. back: the way back is slower than this share of
  // the slash. across: how much of the blade must lie in front of the body for a block. lean: radians
  sword: { fullRate: 1200, min: 300, solo: 600, soloSure: 820, sure: 650, early: 450, gain: 5500, arc: 20, back: 0.8, backMs: 1000, refractory: 170, carry: 160, still: 80, guardMs: 110, across: 0.8, lean: 0.4 },
  // speeds of the fist in m/s; push: m/s^2. up: share of the speed that makes an uppercut; turn, back: deg turned
  // inward for a hook, or outward to wind one up
  // full: deg of tilt for the wheel right over; dead: deg around the middle that count as straight (motion-kart.js)
  steer: { full: 38, dead: 2.5 },
  // a frisbee (motion-disc.js), deg/s round the upright axis: min with and solo without drawing back; level: share of the turn that is round that axis.
  // full, dead: deg tipped to a side for the whole bend, and for none; moving: from here on the arm is throwing, not aiming
  disc: { fullRate: 720, min: 165, solo: 330, arc: 11, level: 0.6, refractory: 700, full: 38, dead: 4, moving: 60, calmMs: 160 },
  // air hockey: the thumb does it all (phone-slide.js); this entry lets the menu know the kind
  slide: { fullRate: 1 },
  // Basketball 1 on 1 (motion-hoops.js). pump, rest: m/s down and back; pumpMs, swipeMs: between two; swipe: m/s sideways, turn: deg/s round
  hoops: { fullRate: 1200, pump: 0.32, rest: 0.08, pumpMs: 170, swipe: 1.5, turn: 330, swipeMs: 550, above: 1.2, armedMs: 1300, plain: 330, busy: 760 },
  // reachX, reachY: deg from the middle to the edge; tip: how much a sideways tip counts next to turning; backMs: a shot is aimed this long before the tap
  point: { fullRate: 1, reachX: 27, reachY: 20, tip: 0.6, backMs: 50 }, hunt: { fullRate: 1, reachX: 24, reachY: 17, tip: 0.6, backMs: 50 },
  // deg/s. min, solo: slowest cast with and without drawing back first; jerk, any: a pull up, or any other way; lift: m/s. still, full: share of a lively circle
  rod: { fullRate: 620, min: 150, solo: 330, arc: 12, refractory: 700, jerk: 170, any: 330, lift: 0.75, still: 0.14, full: 0.62 },
  box: { fullRate: 3.4, min: 1, push: 7, refractory: 260, returnMs: 650, up: 0.6, turn: 30, back: 12, guardMs: 180 },
};

// The same detector, set for each racket game: how fast a full stroke is, and how small one may be.
// leap: m/s upward from which a lift of the hand is a jump, if it also starts with a push of `sharp` m/s^2.
// scoop: m/s upward from which any lift counts while a ball is there to be bumped or set, however gentle.
// raise: the same before a spike or a block, where a gentle lift is a jump as well (`leapt` calls it 'soft'). airborne: ms between the flick up and the swing down.
// overRate: a full stroke with the phone raised (a spike, an overhead serve) is about twice as fast as a full scoop from below.
// over: does the game have overhead strokes? A table tennis bat held up is not one.
export const RACKETS = {
  tennis: { fullRate: 1100, solo: 650 },
  pickleball: { fullRate: 880, min: 90, solo: 580, windLight: 1.08, carry: 60 },
  badminton: { leap: 1.5, sharp: 26, fullRate: 1000, solo: 680, refractory: 260, windRatio: 0.9, windLight: 1.08, carry: 60 },
  volleyball: { leap: 1.3, sharp: 24, scoop: 0.5, raise: 0.7, airborne: 110, fullRate: 900, overRate: 1750, min: 80, solo: 520, refractory: 260, windRatio: 0.9, windLight: 1.08, carry: 60 },
  tabletennis: { fullRate: 950, min: 80, solo: 700, refractory: 220, over: false, minArc: 7, windArc: 7, windRatio: 1, windLight: 1.08, carry: 60 },
};

const num = Number.isFinite;
const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const plus = (a, b, k = 1) => [a[0] + k * b[0], a[1] + k * b[1], a[2] + k * b[2]];
const size = (v) => Math.hypot(v[0], v[1], v[2]);

function multiply(a, b) {
  return [
    a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
    a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
    a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
    a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0],
  ];
}

// Rotation vector (deg) as a quaternion.
function fromVector([x, y, z]) {
  const angle = Math.hypot(x, y, z) * DEG;
  if (angle < 1e-9) return [1, 0, 0, 0];
  const k = Math.sin(angle / 2) / angle * DEG;
  return [Math.cos(angle / 2), x * k, y * k, z * k];
}

function normalise(q) {
  const n = Math.hypot(...q);
  return q.map((c) => c / n);
}

function apply([w, x, y, z], [a, b, c]) {
  const tx = 2 * (y * c - z * b), ty = 2 * (z * a - x * c), tz = 2 * (x * b - y * a);
  return [a + w * tx + y * tz - z * ty, b + w * ty + z * tx - x * tz, c + w * tz + x * ty - y * tx];
}

const inverse = ([w, x, y, z]) => [w, -x, -y, -z];

// Highest point of the parabola through three (t, v) samples, if the middle one is the highest.
function crest(a, b, c) {
  if (!a || b.v < a.v || b.v < c.v) return b.v;
  const l = (b.v - a.v) / (b.t - a.t), r = (c.v - b.v) / (c.t - b.t);
  const curve = (r - l) / (c.t - a.t);
  if (curve >= 0) return b.v;
  const slope = l + curve * (b.t - a.t);
  return Math.min(b.v * 1.1, b.v - slope * slope / (4 * curve));
}

const KINDS = ['racket', 'bat', 'bowl', 'throw', 'shoot', 'dart', 'bow', 'box', 'sword', 'point', 'hunt', 'rod', 'disc'];
export const maths = { clamp, dot, cross, plus, size, apply };

export class MotionDetector {
  constructor({ kind, sport, fullRate, strength = 1, handed = 'right' } = {}) {
    if (!KINDS.includes(kind)) throw new Error(`unknown motion kind: ${kind}`);
    this.kind = kind;
    this.limits = { ...TUNING[kind], ...(kind === 'racket' && Object.hasOwn(RACKETS, sport ?? '') ? RACKETS[sport] : null) };
    this.fullRate = fullRate > 0 ? fullRate : this.limits.fullRate * strength; // strength: the setting in the phone's menu
    this.stroke = null;
    this.side = null;
    this.hand = handed === 'left' ? -1 : 1;
    this.reset();
  }

  /**
   * What the game is waiting for. 'under', an underhand serve: a soft swing up from a hanging arm counts now.
   * 'over', a high ball or an overhead serve: a swing up from behind the back is not mistaken for a scoop.
   * 'serve', in volleyball: a gentle swing up from below counts, and one from above does too.
   * side: 'fore' or 'back', where the ball is coming to. Taking the arm across to the backhand side turns the same way
   * as a forehand, so a quick turn the other way than the ball asks for is getting ready: it is reported with
   * `setup`, and the real stroke still counts after it.
   */
  expect(stroke, side = null) { this.stroke = ['under', 'over', 'serve'].includes(stroke) ? stroke : null; this.side = ['fore', 'back'].includes(side) ? side : null; }

  reset() {
    this.q = null; // phone -> world
    this.rate = 0; // current speed of the long axis, deg/s
    this.carried = 0; // share of a twist that is the arm carrying an upright racket round
    this.facing = null; // where the phone pointed when it was last held still
    this.last = null;
    this.accel = null;
    this.fastUntil = -Infinity;
    this.hold = null;
    this.#forget();
  }

  #forget() {
    this.move = null;
    this.wind = null;   // the last move, if it was not a hit: {axis, peak, end}
    this.follow = null; // the last hit, until the phone has come back from it: {axis, peak, rested}
    this.quietAt = null;
    this.firedAt = -Infinity;
    this.idle = [];     // when the moves since the last hit ended
    this.trail = [];    // the last three speeds
  }

  // The direction of up, in phone axes.
  get up() { return this.q ? apply(inverse(this.q), [0, 1, 0]) : [0, 0, 0]; }

  push(s) {
    if (!s || !num(s.t)) return null;
    if (num(s.gx) && num(s.gy) && num(s.gz)) this.accel = [s.gx, s.gy, s.gz].map((v) => v * IOS_GRAVITY_SIGN);
    if (!num(s.rx) || !num(s.ry) || !num(s.rz)) return null; // bridged by the next good sample

    const last = this.last, t = s.t, r = [s.rx, s.ry, s.rz];
    const dt = last ? t - last.t : 0;
    if (last && dt <= 0 && dt > -1000) return null; // duplicate or out of order
    this.last = { t, r };
    const broken = !last || dt < 0 || dt > TUNING.gapMs;
    if (broken) {
      this.fastUntil = t + TUNING.tiltFastMs;
      this.#forget();
      if (this.hold) this.holdStart();
    }
    if (!this.q) {
      if (!this.accel || size(this.accel) < 5) return null;
      this.q = [1, 0, 0, 0];
      this.#level(1);
    }
    if (!broken) {
      this.q = normalise(multiply(this.q, fromVector(r.map((v, i) => (v + last.r[i]) / 2 * dt / 1000))));
    }
    if (this.accel && size(r) < TUNING.tiltMaxRate && Math.abs(size(this.accel) - 9.81) < TUNING.tiltMaxError) {
      this.#level(Math.min(1, (t < this.fastUntil ? TUNING.tiltFastGain : TUNING.tiltGain) * Math.min(dt, 100) / 1000));
    }

    const long = apply(this.q, [0, 1, 0]);
    const spin = apply(this.q, r);
    const twist = dot(spin, long);
    const pure = plus(spin, long, -twist); // the turn of the long axis itself
    // Held upright, a racket carried round by the arm only twists. What tells that from rolling the phone in the
    // hand is the pull of the arm's circle, so a twist counts as far as the accelerometer feels one.
    const pull = this.accel ? plus(apply(this.q, this.accel), [0, 1, 0], -9.81) : [0, 0, 0]; // what the hand does, m/s^2
    if (this.limits.carry) {
      const turn = twist * DEG;
      const felt = clamp((size(pull) - 2) / Math.max(2.5, 0.22 * turn * turn) - 0.25, 0, 1) * clamp(Math.abs(twist) / this.limits.carry - 0.5, 0, 1);
      this.carried += (Math.abs(long[1]) * felt - this.carried) * clamp(dt / 45, 0.1, 1); // evened out: it is noisy
    }
    const carried = this.carried;
    const swing = carried ? plus(pure, long, twist * carried) : pure;
    this.rate = size(swing);
    const now = { t, dt: broken ? 0 : dt, v: this.rate, swing, pure, long, twist, loose: twist * (1 - carried), pull };
    return this.handle(now);
  }

  /** True once after a quick lift of the hand: a jump, in badminton. 'soft' after a gentle one, in volleyball. Never a stroke by itself. */
  leapt() { const l = this.leap || false; this.leap = false; return l; }
  get jumpedAt() { return Math.max(this.leapAt ?? -Infinity, this.softAt ?? -Infinity); }
  // How fast the hand is going up, in m/s, forgotten within a moment so that errors do not add up.
  #lift({ t, dt, pull }) {
    this.rising = Math.max(0, ((this.rising ?? 0) + pull[1] * dt / 1000) * Math.exp(-dt / 300));
    // The same, but a hand on its way down has to be caught first: the end of a dip before a scoop is no scoop.
    const vy = (this.climb ?? 0) + pull[1] * dt / 1000; this.climb = vy * Math.exp(-dt / (vy > 0 ? 300 : 900));
    // A flick up starts sharply; the arm going back for a smash rises just as fast, but gently.
    this.push1 = (this.push1 ?? 0) + (pull[1] - (this.push1 ?? 0)) * Math.min(1, dt / 30);
    if (this.push1 > this.limits.sharp) this.sharpAt = t;
    if (this.limits.scoop && this.stroke === 'under') {
      if (this.climb < this.limits.scoop * 0.5) this.scoopReady = true;
      if (this.climb >= this.limits.scoop && this.scoopReady && t - (this.leapAt ?? -Infinity) > 180) { this.leap = true; this.scoopReady = this.leapReady = false; this.leapAt = t; }
      return;
    }
    if (this.limits.airborne && t - this.firedAt < 300 && (this.stroke === 'over' || this.struck)) return; // the end of a swing lifts the hand as well
    if (this.rising < 0.6) this.leapReady = true;
    if (this.rising >= this.limits.leap && t - (this.sharpAt ?? -Infinity) < 150 && this.leapReady !== false && t - (this.leapAt ?? -Infinity) > 900) { this.leap = true; this.leapReady = false; this.leapAt = t; return; }
    if (!this.limits.raise || this.stroke !== 'over') return;
    if (this.climb < this.limits.raise * 0.5) this.raiseReady = true;
    if (this.climb >= this.limits.raise && this.raiseReady && t - Math.max(this.leapAt ?? -Infinity, this.softAt ?? -Infinity) > 500) { this.leap ||= 'soft'; this.raiseReady = false; this.softAt = t; }
  }

  /** One reading in world terms. The detectors in motion-more.js have their own. */
  handle(now) {
    if (this.limits.leap) { this.#lift(now); now.climb = this.climb; }
    if (this.kind === 'bowl') {
      if (this.hold) this.#track(now);
      return null;
    }
    return this.#follow(now);
  }

  // Tips the world so that the accelerometer's up is `share` of the way closer to real up.
  #level(share) {
    const seen = apply(this.q, this.accel), n = size(seen);
    let axis = cross(seen, [0, 1, 0]);
    const sine = size(axis) / n;
    if (sine < 1e-6) {
      if (seen[1] > 0) return;
      axis = [1, 0, 0]; // exactly upside down
    }
    const k = Math.atan2(sine, seen[1] / n) / DEG * share / size(axis);
    this.q = normalise(multiply(fromVector(axis.map((v) => v * k)), this.q));
  }

  // ---------- moves ----------
  #follow(now) {
    const { t, v, swing } = now;
    this.trail.push(now);
    if (this.trail.length > 3) this.trail.shift();

    if (v < TUNING.quietRate) {
      this.quietAt ??= t;
      if (this.move) this.#endMove(t);
      if (t - this.quietAt >= TUNING.restMs && Math.abs(now.long[1]) < 0.9) this.facing = now.long; // ready: roughly at the screen
      if (this.follow && t - this.quietAt >= TUNING.restMs) this.follow.rested = true;
      if (this.follow && t - this.quietAt >= TUNING.followMs) this.follow = null;
      // Back from a swing and standing still: the return was not a wind-up.
      if (this.wind?.home && t - this.quietAt >= TUNING.restMs) this.wind = null;
      return null;
    }
    this.quietAt = null;
    if (this.move && dot(swing, this.move.lead) < 0) this.#endMove(t);
    if (!this.move && this.wind && t - this.wind.end > TUNING.windMs) this.wind = null;
    const m = this.move ??= {
      turned: [0, 0, 0], tipped: [0, 0, 0], lead: swing, arc: 0, peak: 0, best: 0, falling: 0, fired: false,
      from: t, startHeight: now.long[1], topHeight: now.long[1], height: 0,
    };

    const step = now.dt / 1000;
    m.turned = plus(m.turned, swing, step);
    // An upright phone turning left or right also turns around its own length.
    if (this.kind === 'shoot') m.yaw = (m.yaw ?? 0) + (swing[1] + now.long[1] * now.loose * Math.abs(now.long[1])) * step;
    m.tipped = plus(m.tipped, now.pure, step);
    m.lowest = Math.min(m.lowest ?? 1, now.long[1]);
    m.arc += v * step;
    m.rise = (m.rise ?? 0) + (now.climb ?? 0) * step;
    m.height += now.long[1] * v * step;
    m.topHeight = Math.max(m.topHeight, now.long[1]);
    m.lead = plus(m.lead.map((c) => c * 0.8), swing, 0.2); // recent direction, so that loops are followed
    m.peak = Math.max(m.peak, v);
    if (m.fired || m.setup) return null;

    // Has the speed just peaked?
    if (v >= m.best) {
      m.best = v;
      m.top = now;
      m.falling = 0;
      return null;
    }
    m.falling = v < this.trail.at(-2).v ? m.falling + 1 : 0;
    if (v > Math.min(m.best * TUNING.peakDrop, m.best - TUNING.peakFall) && m.falling < 2) return null;
    const { best, top } = m;
    m.best = v; // if this was only a dip, the next rise is judged again
    m.falling = 0;
    if (!this.#isHit(m, best, top)) return null;

    const k = this.trail.indexOf(top);
    const peak = k > 0 ? crest(this.trail[k - 1], top, this.trail[k + 1]) : best;
    const said = this.#message(m, top, peak);
    if (this.kind === 'racket') {
      this.ago = t - top.t; // the hit was then, not now: ms, for whoever judges its timing
      if (this.stroke === 'serve') { // which motions are surely the hit, so that nobody waits to see whether a better one follows
        const against = (w, arc) => Boolean(w) && size(w.axis) > arc && dot(w.axis, m.turned) < 0;
        const turned = against(this.wind, 40) || (this.before && t - this.before.t < 1500 && against(this.before, 0)); // the other way than the arm went back
        if ((m.lowest < -0.25 || this.raised === false) && said.lift > 0.5 && peak < TUNING.scoopRate) said.go = 'low'; // a scoop from the hanging arm; a jump is faster
        else if (this.raised ? top.climb < -0.5 : turned && top.climb < -2.5) said.go = 'down'; // the hand was up and comes down
        else if (turned) said.go = top.climb > 1 ? 'up' : 'on'; // up: after a dip, for a jump
        this.before = { t, axis: m.turned };
      }
    }
    if (this.kind === 'racket' && this.side && this.stroke === null && ['fore', 'back'].includes(said.side) && said.side !== this.side) {
      m.setup = true; // it ends as a wind-up
      return { ...said, setup: true };
    }
    m.fired = true;
    this.firedAt = t;
    this.struck = top.climb < -2.5; // with force from above, not a dip
    this.wind = null;
    this.idle = [];
    m.peak = peak;
    return said;
  }

  #endMove(t) {
    const m = this.move;
    this.move = null;
    if (Math.abs(m.rise) > 0.08) this.raised = m.rise > 0; // is the hand up, as before an overhand serve?
    if (m.fired) {
      this.follow = { axis: m.turned, peak: m.peak, rested: false };
      this.wind = null;
      return;
    }
    const windArc = this.limits.windArc ?? TUNING.windArc;
    if (m.arc >= windArc / 2) this.idle = [...this.idle.slice(1 - TUNING.busyMoves), t];
    if (m.arc >= windArc) {
      this.wind = { axis: m.turned, peak: m.peak, end: t, home: !!this.follow };
      this.follow = null;
    }
  }

  #isHit(m, rate, top) {
    const { limits, wind, follow } = this;
    if (m.arc < (limits.arc ?? limits.minArc ?? TUNING.minArc) || top.t - this.firedAt < (limits.airborne && rate > 600 && (this.stroke === 'serve' ? this.before && dot(this.before.axis, m.turned) < 0 : top.t - this.jumpedAt < 700 && top.climb < 0) ? limits.airborne : limits.refractory)) return false;

    if (limits.scoop && this.stroke === 'under' && top.climb < -0.25) return false; // the hand goes down: a dip before the scoop
    const least = this.stroke === 'under' || this.stroke === 'serve' ? limits.min * 0.7 : limits.min;
    let need = limits.solo;
    if (follow) {
      const share = follow.peak * TUNING.followRatio;
      need = Math.max(least, follow.rested ? Math.min(share, TUNING.followRest) : share);
    } else if (wind && dot(wind.axis, m.turned) < 0) {
      const ratio = rate < TUNING.lightRate ? limits.windLight ?? TUNING.windLight : limits.windRatio ?? TUNING.windRatio;
      need = Math.min(limits.solo, Math.max(least, wind.peak * ratio));
    }
    if (this.limits.scoop && top.t - this.jumpedAt < 1200) need = Math.min(need, TUNING.askedRate * 0.6); // in the air: any swing down is the spike
    if (this.stroke === 'serve' && (wind ?? follow) && dot((wind ?? follow).axis, m.turned) < 0) need = Math.min(need, TUNING.askedRate * 0.6); // arm back, then forward: a serve, however gentle
    // The way the ball asks for: after getting ready on that side, or resting there since the last stroke, a relaxed swing is enough.
    if (this.kind === 'racket' && this.side && this.stroke === null && (wind || follow?.rested) && m.turned[1] * this.hand * (this.side === 'fore' ? 1 : -1) > 0.35 * size(m.turned)) need = Math.min(need, TUNING.askedRate);
    if (this.kind === 'shoot' && Math.abs(m.turned[1]) > 0.75 * size(m.turned)) return false; // up and over, not round
    if (this.kind === 'bat' && m.turned[1] * this.hand < 0) need = Math.max(need, limits.wrongWay);
    if (this.kind === 'bat') {
      // Down is the bat leaving the shoulder, up is somebody swinging for the fence.
      const path = cross(top.pure, top.long), rise = path[1] / Math.max(1, size(path));
      if (rise < -0.2) need = Math.max(need, limits.fallingRate);
      if (top.swing[1] * this.hand < limits.level * rate) need = Math.max(need, rise > 0.15 ? limits.risingRate : limits.levelRate);
    }

    const upright = Math.abs(m.turned[1]) < 0.55 * size(m.turned); // swings up and down, not around
    const serve = (this.stroke === 'under' || this.stroke === 'serve') && this.kind === 'racket';
    if (upright && m.height / m.arc < -0.8) need = Math.max(need, serve ? TUNING.servingRate : TUNING.hangingRate);
    if (upright && !serve && m.startHeight < -0.6 && wind && m.from - wind.end > TUNING.raisingMs) need = Math.max(need, TUNING.raisingRate);
    const falling = top.long[1] < m.startHeight && m.topHeight < m.startHeight + 0.03;
    if (upright && falling) need = Math.max(need, this.kind === 'shoot' && wind ? TUNING.shootingRate : TUNING.loweringRate);
    if (this.idle.length >= TUNING.busyMoves && top.t - this.idle[0] < TUNING.busyMs) need = Math.max(need, TUNING.busyRate);
    return rate >= need && !this.unlikely?.(rate, m, top); // unlikely: what a detector built on this one knows better
  }

  // ---------- messages ----------
  #message(m, top, peak) {
    const raised = this.limits.overRate && (this.stroke === 'over' || (this.stroke !== 'under' && m.topHeight > 0.6)); // it has passed over the top
    const power = clamp(peak / (raised ? this.fullRate * this.limits.overRate / this.limits.fullRate : this.fullRate), 0, 1.1);
    const path = cross(top.pure, top.long); // where the phone's far end is going
    const lift = clamp(path[1] / Math.max(1, size(path), 0.6 * top.v), -1, 1);
    if (this.kind === 'bat') return { t: 'bat', power, lift };
    // How far the flick went round instead of straight up and over: -1 left, 1 right.
    if (this.kind === 'shoot') { const yaw = m.yaw ?? m.turned[1]; return { t: 'shoot', power, aim: clamp(-yaw / Math.max(1, size([m.turned[0], yaw, m.turned[2]])), -1, 1) }; }

    const high = m.height / m.arc; // average height of the far end, -1..1
    if (this.kind === 'throw') {
      // Right positive = the hand turning clockwise seen from above.
      return { t: 'throw', power, spin: clamp(top.twist / Math.max(300, peak) * (high > 0 ? -1 : 1), -1, 1) };
    }

    // Overhead: the far end goes up and over rather than round. A proper serve starts with it hanging down behind
    // the back, so what counts is where it is at its fastest.
    const around = m.turned[1] / size(m.turned), tip = Math.hypot(m.tipped[0], m.tipped[2]);
    // A lift from below comes up in front of the player, where rising means moving back toward them.
    const { facing } = this, forward = facing ? path[0] * facing[0] + path[2] * facing[2] : 0;
    const over = this.limits.over !== false && this.stroke !== 'under' && tip > Math.abs(m.turned[1]) * (this.stroke === 'over' ? 0.7 : 1.1)
      && (this.stroke === 'over' || (m.startHeight > -0.2 ? high > 0.2 || (top.long[1] > 0.3 && forward > 0) : top.long[1] > 0.1 && forward > 0.1 * size(path)));
    // Straight up from below is played with the open hand: a forehand unless it clearly goes the other way.
    const side = over ? 'over' : around * this.hand > (Math.abs(around) < 0.2 ? -0.12 : 0) ? 'fore' : 'back';
    // Spin: a rising path brushes up the ball, and rolling the top edge forward adds a little.
    // The roll that comes free with circling at a raised angle is taken off first.
    const flat = Math.max(0.35, Math.hypot(top.long[0], top.long[2]));
    const circling = (top.long[2] * path[0] - top.long[0] * path[2]) / (flat * flat);
    const roll = -(top.loose - circling * top.long[1]) * Math.sign(around);
    const brush = lift * Math.abs(around) * 1.4;
    const spin = over ? 0 : clamp(brush + 0.3 * clamp(roll / Math.max(300, peak), -1, 1), -1, 1);
    return { t: 'racket', power, side, lift, spin };
  }

  // ---------- bowling ----------
  holdStart() { this.hold = { path: [] }; }
  /** Where a held phone aims, for the games that need it. */
  get aim() { return null; }
  /** Is the phone held up as a guard? */
  get guard() { return false; }

  #track(now) {
    const { hold } = this;
    // Ready is the pose at the start of the hold. Held level enough, it points at the pins.
    if (!hold.path.length && Math.abs(now.long[1]) < 0.85) hold.heading = [now.long[0], 0, now.long[2]];
    hold.path.push(now);
    if (hold.path.length > 1200) hold.path.shift();
  }

  // The thumb lifted: the fastest moment just before it is the release.
  holdEnd() {
    const { limits } = this, path = this.hold?.path, heading = this.hold?.heading;
    this.hold = null;
    if (!path || path.length < 4) return null;
    const end = path.at(-1).t;
    const recent = path.filter((p) => p.t > end - limits.windowMs);
    // With the start known, the backswing cannot be taken for the release.
    const ahead = (p) => !heading || p.swing[2] * heading[0] - p.swing[0] * heading[2] > 0;
    let k = -1;
    recent.forEach((p, i) => { if (ahead(p) && (k < 0 || p.v > recent[k].v)) k = i; });
    const top = recent[k];
    if (!top || top.v < limits.min) return null;

    // Which way the arm is travelling over the ground, from the axis it turns about.
    const travel = (list) => {
      const w = list.reduce((sum, p) => plus(sum, p.swing, p.dt / 1000), [0, 0, 0]);
      return [w[2], 0, -w[0]];
    };
    const go = travel(path.filter((p) => Math.abs(p.t - top.t) <= limits.aimMs));
    let front = heading;
    if (!front) { // picked up hanging down: forward is the opposite of the backswing
      const back = travel(path.filter((p) => p.t < top.t && dot(travel([p]), go) < 0));
      if (size(back) < TUNING.windArc) return null;
      front = [-back[0], 0, -back[2]];
    }
    if (dot(go, front) <= 0) return null; // let go in the backswing
    const right = front[0] * go[2] - front[2] * go[0];
    const angle = Math.atan2(right, dot(go, front)) / DEG;
    const twist = recent.reduce((sum, p) => sum + p.twist * p.dt, 0) / recent.reduce((sum, p) => sum + p.dt, 0);
    const curl = Math.sign(twist) * Math.max(0, Math.abs(twist) - limits.loose);
    const power = k > 0 && k < recent.length - 1 ? crest(recent[k - 1], top, recent[k + 1]) : top.v;
    return {
      t: 'bowl',
      power: clamp(power / this.fullRate, 0, 1.1),
      spin: clamp(curl / limits.spin, -1, 1), // clockwise from above curves right
      angle: clamp(angle / limits.angle, -1, 1),
    };
  }
}
