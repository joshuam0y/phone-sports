// Darts, the bow and boxing: the games that need where the phone points or how fast the fist travels.
// Built on MotionDetector, which knows which way is up. Pure: no DOM, no clock of its own.
import { MotionDetector, TUNING, maths } from './motion.js';
import { OrientationPointer, angleDiff, validOrientation } from './pointer.js';
import { SwordDetector } from './motion-sword.js';
import { SteerDetector } from './motion-kart.js';
import { PointDetector, HuntDetector, RodDetector, PitchDetector } from './motion-party.js';
import { DiscDetector } from './motion-disc.js';
import { TrackDetector } from './motion-track.js';
import { HoopsDetector } from './motion-hoops.js';

const { clamp, dot, cross, plus, size, apply } = maths;

/**
 * Hold the button and the phone becomes a pointer. The middle of the aim is where the phone was lined up (`lined`), so looking down at
 * the button first does not move it. Without that, or without a compass, it is wherever the phone pointed when the hold began.
 *   dart: a flick, then the thumb lifts -> {t:'dart', power, x, y}
 *   bow:  hold while it draws, tilt to aim, the thumb lifts -> {t:'bow', x, y, draw, steady}
 * x and y are -1..1, right and up. `aim` is the same while holding.
 */
const ASIDE = 35; // degrees: somebody who points this far beside the screen has turned round since lining up

export class AimDetector extends MotionDetector {
  reset() { super.reset(); this.pointer = new OrientationPointer(); this.pointer.grips = false; this.orientation = null; }
  push(sample) { if (validOrientation(sample?.orientation)) this.orientation = sample.orientation; return super.push(sample); }
  /** Degrees right and up of the lined up middle, or null. */
  #pointed(step) {
    const { pointer: p, lined, orientation: o } = this;
    if (!lined || !o) return null;
    if (!p.home) p.adopt(lined, o);
    p.update(o, step);
    return { x: -angleDiff(p.current.yaw, p.base.yaw), y: angleDiff(p.current.pitch, p.base.pitch) };
  }
  holdStart() { this.hold = { path: [], x: 0, y: 0, from: null, moving: null, peak: null, fore: null, going: 0, shove: null, draw: 0, shake: 20 }; }

  #begin(now) {
    const h = this.hold, face = apply(this.q, [0, 0, 1]);
    // Pointing at the screen, or upright with its display toward the player.
    let front = Math.abs(now.long[1]) < 0.8 ? now.long : face.map((c) => -c);
    if (Math.hypot(front[0], front[2]) < 0.2) front = face.map((c) => -c);
    h.right = cross(front, [0, 1, 0]);
    h.right = h.right.map((c) => c / Math.max(1e-6, size(h.right)));
    h.front = front.map((c) => c / Math.max(1e-6, size(front)));
    h.from = now.t;
  }

  handle(now) {
    const h = this.hold, { limits } = this, spot = this.#pointed(now.dt / 1000);
    if (!h) return null;
    const at = (v) => clamp(v, -limits.reach, limits.reach);
    if (h.from === null) {
      this.#begin(now); h.lined = Boolean(spot) && Math.abs(spot.x) < ASIDE;
      if (h.lined) { h.x = at(spot.x); h.y = at(spot.y); }
      h.path.push({ t: now.t, x: h.x, y: h.y, v: 0 }); return null;
    }
    const step = now.dt / 1000, turn = plus(now.pure, now.long, now.twist);
    // Pushing on past the edge does not have to be undone on the way back.
    if (this.kind === 'bow') this.#draw(now, h, step);
    // The aim starts from the middle once the string is back, so settling the arm (or pulling, as with a real bow) does no harm.
    const waiting = this.kind === 'bow' && h.draw < 1;
    if (!h.moving && h.lined && spot) { h.x = at(spot.x); h.y = at(spot.y); } else if (!h.moving) {
      h.x = at(h.x - turn[1] * step); h.y = at(h.y + dot(turn, h.right) * step);
      if (waiting) { const k = Math.exp(-step / 0.12); h.x *= k; h.y *= k; } // from then on every tilt counts
    }
    h.path.push({ t: now.t, x: h.x, y: h.y, v: now.v });
    while (h.path.length > 2 && h.path[0].t < now.t - 1500) h.path.shift();
    if (this.kind !== 'dart') return null;
    // A push of the whole hand toward the screen throws as well, without any flick of the wrist. m/s, forgotten within a moment.
    h.going = (h.going + dot(now.pull, h.front) * step) * Math.exp(-step / 0.25);
    if (Math.abs(turn[1]) > 80) h.going = 0; // turning round is no push
    if (h.going > limits.push && h.going > (h.shove?.v ?? 0)) { h.shove = { v: h.going, t: now.t }; h.moving ??= this.#settled(now.t - 80); h.peak ??= { v: now.v, t: now.t, up: 0 }; }
    return this.#flick(now, h, dot(turn, h.right));
  }

  #flick(now, h, up) {
    const { limits } = this, { t, v } = now;
    if (!h.moving && v > limits.moving) h.moving = this.#settled(t);
    if (!h.moving) return null;
    if (v > (h.peak?.v ?? 0)) h.peak = { v, t, up };
    if (-up > (h.fore?.v ?? 0)) h.fore = { v: -up, t }; // the throw itself: pulling back faster than that does not matter
    if (v > limits.settled) h.calm = null; else h.calm ??= t;
    // Somebody who flicks but keeps the thumb down has thrown as well.
    const flicked = h.fore?.v >= limits.min * 1.3 || h.shove, last = Math.max(h.fore?.t ?? 0, h.shove?.t ?? 0);
    if (flicked && t - last > limits.autoMs) return this.holdEnd();
    if (!flicked && h.calm !== null && t - h.calm > 140) { // only shifted the hand: aim on from where it was
      h.x = h.moving.x; h.y = h.moving.y; h.moving = h.peak = h.fore = null; h.calm = null;
    }
    return null;
  }

  /** The bow draws by itself while the button is held. */
  #draw(now, h, step) {
    h.shake += (now.v - h.shake) * (1 - Math.exp(-step / 0.25));
    h.draw = clamp((now.t - h.from) / this.limits.drawMs, 0, 1);
  }

  // A dart is drawn back before it flies, and that tips the phone up. It is not aiming: the height counts from when
  // the hand was last at rest.
  #settled(t) {
    const now = this.#before(t, 50, 60), { path } = this.hold;
    let run = null;
    for (let i = path.length - 1; i >= 0; i--) {
      if (path[i].v > 28) { run = null; continue; }
      run ??= i;
      if (path[run].t - path[i].t >= 170 || i === 0) return { x: now.x, y: Math.min(now.y, path[run].y) };
    }
    return now;
  }

  // The aim a little while ago: a thumb that lifts, or a throw that starts, moves the phone.
  #before(t, back, span) {
    const { path } = this.hold, list = path.filter((p) => p.t <= t - back && p.t >= t - back - span);
    if (!list.length) list.push(path[0]);
    return { x: list.reduce((a, p) => a + p.x, 0) / list.length, y: list.reduce((a, p) => a + p.y, 0) / list.length };
  }

  get aim() {
    const h = this.hold;
    if (!h) return null;
    const { reach } = this.limits, { x, y } = h.moving ?? h;
    return { x: x / reach, y: y / reach, draw: h.draw, steady: this.#steady(h) };
  }
  #steady(h) { return this.kind === 'bow' ? 1 - clamp((h.shake - 5) / 40, 0, 1) : 1; }

  holdEnd() {
    const h = this.hold, { limits } = this;
    if (!h || h.from === null) { this.hold = null; return null; }
    const t = this.last.t, { reach } = limits;
    let out = null;
    if (this.kind === 'bow') {
      const p = this.#before(t, limits.backMs, 70);
      if (h.draw >= limits.least) out = { t: 'bow', x: p.x / reach, y: p.y / reach, draw: h.draw, steady: this.#steady(h) };
    } else if (h.moving && (h.peak.v >= limits.min || h.shove) && t - Math.max(h.peak.t, h.fore?.t ?? 0, h.shove?.t ?? 0) < limits.windowMs) {
      out = { t: 'dart', power: clamp(Math.max(h.peak.v / this.fullRate, h.shove ? 0.45 : 0), 0, 1.1), x: h.moving.x / reach, y: h.moving.y / reach };
    }
    this.hold = null;
    return out;
  }
}

/**
 * The phone upright in the fist, in front of the chest. Kept still it is a guard; from there a thrust forward is a jab,
 * a swing round a hook and a drive upward an uppercut -> {t:'box', punch, power}.
 */
export class BoxDetector extends MotionDetector {
  reset() {
    super.reset();
    this.v = [0, 0, 0]; this.yaw = 0; this.push_ = 0; this.best = null; this.rising = 0;
    this.lastPunch = null; this.ready = false; this.stillAt = null; this.up_ = false;
  }

  get guard() { return this.up_; }

  /** 'shake': knocked down in boxing. Any shake or swing counts now, however the phone is held. */
  expect(stroke, side) { super.expect(stroke, side); this.shaking = stroke === 'shake'; }

  handle(now) {
    const { limits } = this, { t, pull } = now, step = now.dt / 1000;
    if (this.shaking) {
      const wild = Math.max(size(pull) / 14, now.v / 700); this.up_ = false;
      if (!step || wild < 0.35 || t - (this.shookAt ?? -Infinity) < 190) return null;
      this.shookAt = t; return { t: 'box', punch: 'jab', power: clamp(wild, 0, 1) };
    }
    if (!step) { this.v = [0, 0, 0]; this.best = null; this.up_ = false; this.stillAt = null; return null; }
    const force = size(pull), turn = plus(now.pure, now.long, now.twist);
    // Speed of the fist, forgotten within a third of a second so that errors cannot pile up.
    this.v = plus(this.v.map((c) => c * Math.exp(-step / 0.3)), pull, step);
    const over = Math.abs(turn[1]) > 60 && turn[1] * this.yaw < 0; // turning back the other way starts a new count
    this.yaw = this.yaw * Math.exp(-step / (over ? 0.03 : 0.35)) + turn[1] * step;
    this.push_ = Math.max(force, this.push_ * Math.exp(-step / 0.2));

    const calm = now.v < 70 && force < 3.5;
    if (calm) this.stillAt ??= t; else if (now.v > 130 || force > 6) this.stillAt = null;
    this.up_ = now.long[1] > (this.up_ ? 0.4 : 0.55) && this.stillAt !== null && t - this.stillAt >= limits.guardMs;
    if (calm && this.stillAt !== null && t - this.stillAt > 120) { this.v = [0, 0, 0]; this.best = null; }

    const speed = size(this.v);
    if (speed < 0.4) this.ready = now.long[1] > 0.45; // a punch starts from the guard, not from a hanging arm
    if (speed >= (this.best?.speed ?? 0)) { this.best = { speed, v: this.v }; return null; }
    const b = this.best;
    if (speed > b.speed * 0.95) return null;
    this.best = speed < b.speed * 0.4 ? null : { ...b, speed: b.used ? speed : b.speed };
    if (b.used) return null;
    if (this.best) this.best.used = true;
    const last = this.lastPunch;
    if (b.speed < limits.min || this.push_ < limits.push || !this.ready) return null;
    if (last && t - last.t < limits.refractory) return null;
    if (last && t - last.t < limits.returnMs && dot(b.v, last.v) < -0.2 * b.speed * last.speed) return null; // pulling the fist back
    const up = b.v[1] / b.speed;
    if (up < -0.6) return null; // dropping the hand
    // Winding up a hook carries the upright phone outward. A fist that turns over in a jab tips it as well.
    if (this.yaw * this.hand < -limits.back && now.long[1] > 0.72) return null;
    this.lastPunch = { t, v: b.v, speed: b.speed };
    this.up_ = false; this.stillAt = null;
    const punch = up > limits.up ? 'upper' : this.yaw * this.hand > limits.turn ? 'hook' : 'jab';
    return { t: 'box', punch, power: clamp(b.speed / this.fullRate, 0, 1.1) };
  }
}

/** The right detector for a kind of input. */
export function createDetector(options) {
  if (options.kind === 'steer') return new SteerDetector();
  if (options.kind === 'slide') return { kind: 'slide', push: () => null, expect() {} }; // a thumb on the screen; the hand does not matter
  if (options.kind === 'run') return { kind: 'run', push: () => null, expect() {} };
  if (options.kind === 'dart' || options.kind === 'bow') return new AimDetector(options);
  if (options.kind === 'box') return new BoxDetector(options);
  if (options.kind === 'point') return new PointDetector(options);
  if (options.kind === 'hunt') return new HuntDetector(options);
  if (options.kind === 'throw') return new PitchDetector(options);
  if (options.kind === 'disc') return new DiscDetector(options);
  if (options.kind === 'rod') return new RodDetector(options);
  if (options.kind === 'sword') return new SwordDetector(options);
  if (options.kind === 'hoops') return new HoopsDetector(options);
  if (options.kind === 'track') return new TrackDetector(options);
  return new MotionDetector(options);
}
TUNING.run ??= {}; // a stick and a button, nothing to measure
TUNING.track ??= { fullRate: 900 };
export { TUNING, TrackDetector };
