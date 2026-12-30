// Turns raw phone motion into golf swings. Pure: no DOM, no clock of its own.
//
// The gyro is integrated from the moment the player holds still at address, so everything
// is measured relative to how *they* held the phone. The swing angle is measured in the plane
// of their own backswing, and impact is the club axis coming back through where it started.

const DEG = Math.PI / 180;

export const TUNING = {
  stillMs: 200,        // hold this long to arm
  stillRate: 90,       // deg/s; hands tremble
  stillDrift: 9,       // deg of net movement allowed while "still"
  stillBump: 4.5,       // m/s^2 of acceleration change allowed; footsteps exceed it
  downFraction: 0.12,  // share of gravity along the long axis: about 7 deg below level: people hold it far from straight down
  gapMs: 220,          // longer without gyro data and the orientation cannot be trusted
  planeDeg: 80,        // backswing plane is refined up to here, then fixed
  crossRatio: 0.4,     // impact speed / peak speed; lowering a phone slows down before address
  maxOffPlane: 0.85,   // sine of the sideways miss at impact
  parkedMs: 850,       // still for this long on top of stillMs, away from address: re-address
  throughMs: 110,      // a swing still speeding up at the ball is measured until its peak, this long at most
  calmMs: 350,         // a pause at the ball at least this long gives a face angle to trust fully
  hurriedFace: 0.4,    // share of the face angle that counts after a hurried start
  swingMs: 5000,       // address to impact
  // start: leaves address; back: smallest backswing; rate: slowest downswing; drop: past the top
  // hurried: the same as back without a proper pause first, when a waggle may still be going on
  full: { start: 15, back: 30, hurried: 55, rate: 190, drop: 3, sure: 340 },
  wedge: { start: 12, back: 24, hurried: 42, rate: 150, drop: 3, sure: 280 },
  putter: { start: 4, back: 7, rate: 33, drop: 1.2, sure: Infinity,
    stillMs: 500, stillRate: 40, stillDrift: 4 },
  // Real swings rarely come back exactly through address. One at least `sure` fast that flows straight
  // on from the backswing counts anyway, once it has covered most of the way and is slowing down.
  // Raising the phone to read it and lowering it again has a pause (quietMs) in between.
  flowShare: 0.55, flowSlow: 0.5, quietRate: 60, quietMs: 380,
};

const num = Number.isFinite;

function multiply(a, b) {
  return [
    a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
    a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
    a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
    a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0],
  ];
}

// Rotation vector (deg) as a quaternion.
function fromVector(x, y, z) {
  const angle = Math.hypot(x, y, z) * DEG;
  if (angle < 1e-9) return [1, 0, 0, 0];
  const k = Math.sin(angle / 2) / angle * DEG;
  return [Math.cos(angle / 2), x * k, y * k, z * k];
}

function normalise(q) {
  const n = Math.hypot(...q);
  return q.map((c) => c / n);
}

function apply([w, x, y, z], a, b, c) {
  const tx = 2 * (y * c - z * b), ty = 2 * (z * a - x * c), tz = 2 * (x * b - y * a);
  return [a + w * tx + y * tz - z * ty, b + w * ty + z * tx - x * tz, c + w * tz + x * ty - y * tx];
}

// Rotation about the phone's long axis, -180..180 deg.
function twistOf(q) {
  const deg = 2 * Math.atan2(q[2], q[0]) / DEG;
  return deg - 360 * Math.round(deg / 360);
}

// Highest point of the parabola through three (t, v) samples, if the middle one is the highest.
function crest([a, b, c]) {
  if (!c || b.v < a.v || b.v < c.v) return 0;
  const l = (b.v - a.v) / (b.t - a.t), r = (c.v - b.v) / (c.t - b.t);
  const curve = (r - l) / (c.t - a.t);
  if (curve >= 0) return b.v;
  const slope = l + curve * (b.t - a.t);
  return Math.min(b.v * 1.1, b.v - slope * slope / (4 * curve));
}

// A full putt is a much gentler movement than a full swing.
const PUTTER_RATE = 0.6;

export class SwingDetector {
  // gravitySign: -1 if gy is negative with the phone upright (iPhone), +1 if positive, 0 unknown.
  // When known, the phone cannot arm while someone is holding it up to read it.
  constructor({ fullRate = 800, gravitySign = 0 } = {}) {
    this.fullRate = fullRate;
    this.gravitySign = gravitySign;
    this.limits = TUNING.full;
    this.club = null;
    this.reset();
  }

  setClub(id) {
    if (id === this.club) return;
    this.club = id;
    this.limits = TUNING[id === 'putter' ? 'putter' : id === 'wedge' || id === 'sand' ? 'wedge' : 'full'];
    if (this.state !== 'waiting') this.reset();
  }

  // Forget everything and wait for a new address.
  reset() {
    this.state = 'waiting';
    this.rate = 0; // current speed across the long axis, deg/s
    this.last = null;
    this.window = [];
    this.travel = [0, 0, 0];
    this.gravity = null;
    this.calm = false;
    this.armedAt = 0;
    this.#address(0);
  }

  #address(t) {
    this.q = [1, 0, 0, 0];
    this.angle = 0;
    this.max = 0;
    this.normal = null;
    this.speed = 0; // deg/s in the swing plane; negative on the way down
    this.peak = 0;
    this.recent = [];
    this.toldTop = false;
    this.leftAt = t;
    this.topAt = t;
    this.parkedAt = null;
    this.quiet = 0; // ms spent nearly motionless since leaving address
    this.atPeak = null;
    this.through = null; // the ball has been met, but the swing is still speeding up
  }

  // Address is the pose early in the still window, not the latest one:
  // a gentle putt starts so slowly that its first moments still count as "still".
  #settle(t) {
    this.#address(t);
    const early = this.window.slice(0, Math.ceil(this.window.length / 2));
    this.q = fromVector(...this.travel.map((v, i) => v - early.reduce((sum, x) => sum + x.at[i], 0) / early.length));
  }

  #cancel(reason) {
    this.state = 'waiting';
    this.#address(0);
    return { type: 'reset', reason };
  }

  push(s) {
    if (!s || !num(s.t)) return null;
    if (num(s.gx) && num(s.gy) && num(s.gz)) {
      this.gravity = { size: Math.hypot(s.gx, s.gy, s.gz), along: s.gy };
    }
    if (!num(s.rx) || !num(s.ry) || !num(s.rz)) return null; // bridged by the next good sample

    const last = this.last;
    const dt = last ? s.t - last.t : 0;
    if (last && dt <= 0 && dt > -1000) return null; // duplicate or out of order
    this.last = { t: s.t, r: [s.rx, s.ry, s.rz] };
    this.rate = Math.hypot(s.rx, s.rz);
    if (!last || dt < 0 || dt > TUNING.gapMs) {
      this.window = [];
      return this.state === 'waiting' ? null : this.#cancel('gap');
    }

    const step = last.r.map((v, i) => (v + this.last.r[i]) / 2 * dt / 1000);
    const before = this.q;
    this.q = normalise(multiply(this.q, fromVector(...step)));
    const still = this.#still(s.t, step);
    const down = still && this.#pointingDown();

    if (this.state === 'waiting') {
      if (!down) return null;
      this.state = 'armed';
      this.armedAt = s.t;
      this.calm = false;
      this.#settle(s.t);
      return { type: 'armed' };
    }
    if (this.state === 'armed') return this.#armed(s.t, still, down);
    return this.#swinging(s.t, dt, before, still, down);
  }

  #still(t, step) {
    const w = this.window;
    const { stillMs, stillRate, stillDrift } = { ...TUNING, ...this.limits };
    this.travel = this.travel.map((v, i) => v + step[i]);
    w.push({ t, at: this.travel, rate: Math.hypot(...this.last.r), g: this.gravity });
    while (w.length > 2 && w[1].t <= t - stillMs) w.shift();
    if (w.length < 8 || t - w[0].t < stillMs) return false;
    let low = Infinity, high = -Infinity;
    for (const x of w) {
      if (x.rate > stillRate || !x.g) return false;
      low = Math.min(low, x.g.size);
      high = Math.max(high, x.g.size);
    }
    if (low < 7 || high > 12.5 || high - low > TUNING.stillBump) return false;
    return [0, 1, 2].every((i) => {
      const v = w.map((x) => x.at[i]);
      return Math.max(...v) - Math.min(...v) < stillDrift;
    });
  }

  #pointingDown() {
    let along = 0, size = 0;
    for (const { g } of this.window) { along += g.along; size += g.size; }
    const share = along / size;
    return (this.gravitySign ? -this.gravitySign * share : Math.abs(share)) > TUNING.downFraction;
  }

  #armed(t, still, down) {
    if (still) {
      if (!down) return this.#cancel('raised');
      this.#settle(t); // keep the reference fresh, so drift never builds up
      this.calm = t - this.armedAt + TUNING.stillMs >= TUNING.calmMs;
      return null;
    }
    const [x, y, z] = apply(this.q, 0, 1, 0);
    const away = Math.atan2(Math.hypot(x, z), y) / DEG;
    this.angle = away;
    if (away < this.limits.start * 0.3) this.leftAt = t;
    if (away >= this.limits.start) {
      this.toldTop = false;
      this.parkedAt = null;
      this.#findPlane(x, z, away, t);
    }
    return null;
  }

  // The plane's normal is perpendicular to the club at address, so only x and z matter.
  #findPlane(x, z, away, t) {
    const k = Math.hypot(x, z);
    this.normal = [z / k, -x / k];
    this.speed = this.#planeSpeed();
    this.#newTop(away, t);
  }

  #newTop(angle, t) {
    this.state = 'backswing';
    this.angle = this.max = angle;
    this.topAt = t;
    this.peak = 0;
    this.recent = [{ t, v: this.rate }];
  }

  #planeSpeed() {
    const w = apply(this.q, ...this.last.r);
    return w[0] * this.normal[0] + w[2] * this.normal[1];
  }

  #swinging(t, dt, before, still, down) {
    const { limits } = this;
    if (this.through) {
      this.recent.push({ t, v: this.rate });
      if (this.recent.length > 3) this.recent.shift();
      return this.#onward(t);
    }
    if (this.rate < TUNING.quietRate) this.quiet += dt;
    const [x, y, z] = apply(this.q, 0, 1, 0);
    const away = Math.atan2(Math.hypot(x, z), y) / DEG;

    if (still) {
      this.parkedAt ??= t;
      if (down && away < limits.start) { // a waggle that settled back at the ball
        this.state = 'armed';
        this.armedAt = t;
        this.calm = false;
        this.#settle(t);
        return null;
      }
      if (down && t - this.parkedAt > TUNING.parkedMs) return this.#cancel('moved');
    } else this.parkedAt = null;
    if (t - this.leftAt > TUNING.swingMs) return this.#cancel('timeout');

    // Only while still going up: on the way down the plane is settled.
    if (this.state === 'backswing' && this.max < TUNING.planeDeg && away > this.max && this.angle > 0) {
      this.#findPlane(x, z, away, t);
      return null;
    }

    const [nx, nz] = this.normal;
    const previous = this.angle, previousSpeed = this.speed;
    this.speed = this.#planeSpeed();
    // The gyro says roughly where the angle should be, which settles the extra turns past 180.
    const guess = previous + (previousSpeed + this.speed) / 2 * dt / 1000;
    const across = z * nx - x * nz;
    const flat = Math.atan2(across, y) / DEG;
    this.angle = Math.hypot(across, y) < 0.35 ? guess : flat + 360 * Math.round((guess - flat) / 360);

    if (this.angle >= this.max) {
      this.#newTop(this.angle, t);
      return null;
    }

    this.recent.push({ t, v: this.rate });
    if (this.recent.length > 3) this.recent.shift();
    if (this.speed < 0) {
      if (this.rate > this.peak) this.atPeak = this.q;
      this.peak = Math.max(this.peak, this.rate, crest(this.recent));
    }

    if (this.angle <= 0) {
      if (this.max < (this.calm ? limits.back : limits.hurried ?? limits.back)) { // only a waggle; the address still stands
        this.state = 'armed';
        this.max = 0;
        this.angle = away;
        return null;
      }
      return this.#impact(t, dt, previous / (previous - this.angle), before, previousSpeed, x * nx + z * nz);
    }

    if (this.state === 'backswing' && this.max >= limits.back && this.angle < this.max - limits.drop) {
      this.state = 'downswing';
      if (!this.toldTop) {
        this.toldTop = true;
        return { type: 'top', angle: this.max };
      }
    }
    if (this.state === 'downswing' && this.#flows() && this.max - this.angle > Math.max(30, this.max * TUNING.flowShare)
      && this.rate < this.peak * TUNING.flowSlow) return this.#hit(this.atPeak, t);
    return null;
  }

  #flows() {
    return this.peak >= this.limits.sure && this.quiet < TUNING.quietMs;
  }

  #impact(t, dt, part, before, previousSpeed, sideways) {
    const { peak } = this;
    const speed = -(previousSpeed + (this.speed - previousSpeed) * part);
    if (peak < this.limits.rate || speed < peak * TUNING.crossRatio) return this.#flows() ? this.#hit(this.atPeak, t) : this.#cancel('slow');
    if (Math.abs(sideways) > TUNING.maxOffPlane) return this.#flows() ? this.#hit(this.atPeak, t) : this.#cancel('offplane');

    // The ball is met between two samples: turn part of the way from one to the other.
    const same = before.reduce((sum, c, i) => sum + c * this.q[i], 0) < 0 ? -1 : 1;
    const contact = before.map((c, i) => c * (1 - part) + this.q[i] * same * part);
    this.through = { contact, at: t - dt * (1 - part), until: t + TUNING.throughMs };
    return this.#onward(t);
  }

  // Report the swing once its speed has peaked.
  #onward(t) {
    const { through } = this;
    this.peak = Math.max(this.peak, this.rate, crest(this.recent));
    if (this.rate > this.peak * 0.985 && t < through.until) return null;
    return this.#hit(through.contact, through.at);
  }

  #hit(contact, at) {
    const { peak, max, topAt, leftAt } = this, trust = this.calm || this.club === 'putter' ? 1 : TUNING.hurriedFace;
    this.state = 'waiting';
    this.window = [];
    this.#address(0);
    return {
      type: 'swing',
      rate: peak,
      power: Math.max(0, Math.min(1.1, peak / (this.fullRate * (this.club === 'putter' ? PUTTER_RATE : 1)))),
      faceDeg: Math.max(-60, Math.min(60, twistOf(contact) * trust)),
      tempo: (topAt - leftAt) / Math.max(1, at - topAt),
      backswing: max,
    };
  }
}
