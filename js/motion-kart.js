// The phone as a steering wheel: held sideways, screen toward you, tilted left and right. Pure: no DOM, no clock of its own.
import { IOS_GRAVITY_SIGN, TUNING } from './motion.js';

const RAD = 180 / Math.PI, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), num = Number.isFinite;

/**
 * push({t, rx, ry, rz, gx, gy, gz}) as every detector; it never reports a swing. Read instead:
 *   steer: -1..1, right positive.  side: 1 = the top of the phone points left, -1 = right.  sideways: is it held like a wheel at all?
 * Gravity gives the angle, the gyro makes it quick and keeps bumps of the hand out of it.
 */
export const CROOKED = 14; // degrees
export class SteerDetector {
  constructor(limits = TUNING.steer) { this.kind = 'steer'; this.limits = limits; this.tilt = new TiltDetector(); this.reset(); }
  reset() { this.level = 0; this.angle = null; this.side = 1; this.sideways = true; this.last = null; this.upright = 0; this.down = null; this.tilt.reset(); }
  /** 'lineup' (the countdown): however the phone is held now becomes level. */
  expect(word) { if (word === this.word) return; this.word = word; this.lining = word === 'lineup'; this.tilt.settle(this.lining); }
  push({ t, rx, ry, rz, gx, gy, gz } = {}) {
    if (![t, gx, gy, gz].every(num)) return null;
    const n = Math.hypot(gx, gy, gz); if (n < 2) return null; // falling, or no reading
    // How fast the top turns toward you, from the gyro: around the level line in the screen. Lying flat there is no such line, then it is the last one seen.
    const flat = Math.hypot(gx, gy); if (flat > n * 0.35) { const k = this.down ? 0.2 : 1; this.down ??= [0, 0]; this.down[0] += (gx / flat - this.down[0]) * k; this.down[1] += (gy / flat - this.down[1]) * k; }
    const turn = !num(rx) || !num(ry) ? null : this.down ? (rx * this.down[1] - ry * this.down[0]) / Math.max(0.3, Math.hypot(...this.down)) : ry * this.side;
    this.tilt.push({ t, gx, gy, gz, turn });
    // Which way is up, in the plane of the screen: x to its right, y to its top.
    const ux = gx * IOS_GRAVITY_SIGN / n, uy = gy * IOS_GRAVITY_SIGN / n, dt = this.last === null ? 0 : clamp((t - this.last) / 1000, 0, 0.1);
    this.last = t;
    const tall = Math.abs(uy) > 0.3 && Math.abs(uy) > Math.abs(ux) * 2; // upright like a phone call, not like a wheel
    this.upright = tall ? this.upright + dt : 0;
    this.sideways = this.upright < 0.8;
    this.across = Math.abs(ux) > 0.35 && Math.abs(ux) > Math.abs(uy); // lying on its long side, right now
    if (Math.abs(ux) > 0.35 && Math.sign(ux) !== this.side && Math.abs(ux) > Math.abs(uy)) { this.side = Math.sign(ux); this.angle = null; this.level = 0; }
    // Lying nearly flat there is little of "up" left in the screen; then a tilt counts for less instead of jumping about.
    const now = Math.atan2(uy * this.side, Math.max(0.4, ux * this.side)) * RAD;
    if (this.angle === null) this.angle = now;
    if (num(rz)) this.angle -= clamp(rz, -400, 400) * dt; // turning clockwise is negative on the z axis
    this.angle += (now - this.angle) * (1 - Math.exp(-dt / 0.12));
    this.angle = clamp(this.angle, -100, 100);
    // Nobody holds it perfectly straight. A little crooked in the countdown is straight ahead for this race; more than CROOKED is somebody turning the wheel.
    if (this.lining) this.level += ((Math.abs(this.angle) > CROOKED * 1.6 ? 0 : clamp(this.angle, -CROOKED, CROOKED)) - this.level) * (1 - Math.exp(-dt / 0.35));
    return null;
  }
  /** Upright for so long that it is no hard turn of the wheel any more. */
  get standing() { return this.upright > 1.5; }
  /** Forward positive, -1..1, 0 in the dead zone. Upright it does nothing. */
  get lean() { return this.sideways ? this.tilt.lean : 0; }
  /** True once after a quick pull up. */
  pulled() { const p = this.tilt.pull(); return p && this.sideways; }
  /** True once after a fast flick of the top toward you: a flip. */
  flicked() { const f = this.tilt.flick(); return f && this.sideways; }
  /** The same, or a flick away from you: where a flick has only one meaning, both are fine. */
  flickedAnyhow() { const f = this.tilt.flick(), g = this.tilt.flickAnyhow(); return (this.tilt.gyro ? g : f) && this.sideways; }
  get steer() {
    const { full, dead } = this.limits, a = (this.angle ?? 0) - this.level, u = clamp((Math.abs(a) - dead) / (full - dead), 0, 1);
    return this.sideways ? Math.sign(a) * u ** 1.2 || 0 : 0;
  }
}

/**
 * Tilting the phone up and down while it is held sideways as a wheel. Pure.
 * Neutral is however the person holds it: set in the first moments, and slowly again while held near it.
 *   pitch: degrees from neutral, back (toward you) positive.
 *   lean: -1 (leaning back) .. 1 (leaning forward), 0 inside a wide dead zone.
 *   pull(): true once after a quick pull up (the top pulled toward you), which means hop or trick.
 */
/** Flick toward you: deg/s of pitch toward you, degrees it must travel, seconds before it can happen again. */
export const FLICK = { rate: 110, rise: 9, cool: 0.9, anyRate: 130, anyRise: 11 }; // any...: in both directions, by the gyro alone

export class TiltDetector {
  constructor({ dead = 12, full = 30, pull = 16, window = 0.26 } = {}) { this.limits = { dead, full, pull, window }; this.reset(); }
  reset() { this.neutral = null; this.pitch = 0; this.calm = 0; this.hist = []; this.pulled = false; this.cool = 0; this.last = null; this.flicked = false; this.flickCool = 0; this.prevBack = null; this.rate = 0; this.flickFrom = null; this.turned = 0; this.fast = 0; this.anyhow = false; this.anyCool = 0; }
  /** on: keep taking the way it is held as neutral, until told otherwise. */
  settle(on) { if (on) this.reset(); this.settling = on; }
  push({ t, gx, gy, gz, turn = null } = {}) {
    if (![t, gx, gy, gz].every(num)) return;
    const n = Math.hypot(gx, gy, gz); if (n < 2) return;
    const dt = this.last === null ? 0 : clamp((t - this.last) / 1000, 0, 0.1); this.last = t;
    // Leaning back tips the screen up: on an iPhone gz grows toward zero and above as the top comes toward you? See the tests for the sign.
    const back = Math.atan2(-gz, Math.hypot(gx, gy)) * RAD;
    if (this.neutral === null) { this.neutral = back; this.since = 0; }
    this.since = (this.since ?? 0) + dt;
    if (this.since < 0.6) this.neutral += (back - this.neutral) * (1 - Math.exp(-dt / 0.15)); // settling into the grip
    else if (this.settling) this.neutral += (back - this.neutral) * (1 - Math.exp(-dt / 0.6));
    const pitch = back - this.neutral;
    this.pitch += (pitch - this.pitch) * (1 - Math.exp(-dt / 0.06));
    // Held near neutral and still: let neutral follow very slowly, so a new way of sitting becomes the new middle.
    this.calm = Math.abs(this.pitch) < this.limits.dead * 0.5 ? this.calm + dt : 0;
    if (this.calm > 1.5) this.neutral += (back - this.neutral) * (1 - Math.exp(-dt / 4));
    // A quick pull up: the back angle jumps within a short window.
    const now = t / 1000; this.hist.push([now, back]); while (this.hist.length && now - this.hist[0][0] > this.limits.window) this.hist.shift();
    this.cool = Math.max(0, this.cool - dt);
    // A fast flick toward you: the pitch turns toward you faster than FLICK.rate for a moment. Steering turns the phone the other way, so it never does this.
    const rate = this.prevBack === null || dt <= 0 ? 0 : (back - this.prevBack) / dt; this.prevBack = back;
    this.rate += (rate - this.rate) * (1 - Math.exp(-dt / 0.03));
    this.flickCool = Math.max(0, this.flickCool - dt);
    if (this.rate < FLICK.rate * 0.4) this.flickFrom = null; else if (this.flickFrom === null) this.flickFrom = back;
    if (this.flickCool <= 0 && this.since > 0.6 && this.rate >= FLICK.rate && back - this.flickFrom >= FLICK.rise) { this.flicked = true; this.flickCool = FLICK.cool; this.flickFrom = null; }
    // The same from the gyro. A hand that moves along shakes what gravity says, so that a real flick can be missed there; the gyro does not mind.
    this.anyCool = Math.max(0, this.anyCool - dt);
    if (num(turn)) {
      if (Math.abs(turn) > 2) this.gyro = true; // some phones have none, or one that always says 0
      this.fast += (turn - this.fast) * (1 - Math.exp(-dt / 0.02));
      if (Math.abs(this.fast) < FLICK.rate * 0.4 || this.fast * this.turned < 0) this.turned = 0; else this.turned += turn * dt;
      if (this.since > 0.6 && this.flickCool <= 0 && this.fast >= FLICK.rate && this.turned >= FLICK.rise) { this.flicked = true; this.flickCool = FLICK.cool; }
      if (this.since > 0.6 && this.anyCool <= 0 && Math.abs(this.fast) >= FLICK.anyRate && Math.abs(this.turned) >= FLICK.anyRise) { this.anyhow = true; this.anyCool = FLICK.cool; }
    }
    const low = Math.min(...this.hist.map((h) => h[1]));
    if (this.cool <= 0 && this.since > 0.6 && back - low >= this.limits.pull && back - this.neutral > this.limits.dead * 0.5) { this.pulled = true; this.cool = 0.7; this.hist = [[now, back]]; }
  }
  get lean() {
    const { dead, full } = this.limits, a = this.pitch, u = clamp((Math.abs(a) - dead) / (full - dead), 0, 1);
    return a > 0 ? -u : u; // forward positive
  }
  pull() { const p = this.pulled; this.pulled = false; return p; }
  flickAnyhow() { const f = this.anyhow; this.anyhow = false; return f; }
  /** True once after a fast flick toward you. */
  flick() { const f = this.flicked; this.flicked = false; return f; }
}
