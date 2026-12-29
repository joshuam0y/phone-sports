// The phone as a steering wheel: held sideways, screen toward you, tilted left and right. Pure: no DOM, no clock of its own.
import { IOS_GRAVITY_SIGN, TUNING } from './motion.js';

const RAD = 180 / Math.PI, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), num = Number.isFinite;

/**
 * push({t, rx, ry, rz, gx, gy, gz}) as every detector; it never reports a swing. Read instead:
 *   steer: -1..1, right positive.  side: 1 = the top of the phone points left, -1 = right.  sideways: is it held like a wheel at all?
 * Gravity gives the angle, the gyro makes it quick and keeps bumps of the hand out of it.
 */
export class SteerDetector {
  constructor(limits = TUNING.steer) { this.kind = 'steer'; this.limits = limits; this.reset(); }
  reset() { this.angle = null; this.side = 1; this.sideways = true; this.last = null; this.upright = 0; }
  expect() {}
  push({ t, rz, gx, gy, gz } = {}) {
    if (![t, gx, gy, gz].every(num)) return null;
    const n = Math.hypot(gx, gy, gz); if (n < 2) return null; // falling, or no reading
    // Which way is up, in the plane of the screen: x to its right, y to its top.
    const ux = gx * IOS_GRAVITY_SIGN / n, uy = gy * IOS_GRAVITY_SIGN / n, dt = this.last === null ? 0 : clamp((t - this.last) / 1000, 0, 0.1);
    this.last = t;
    const tall = Math.abs(uy) > 0.6 && Math.abs(uy) > Math.abs(ux) * 2; // upright like a phone call, not like a wheel
    this.upright = tall ? this.upright + dt : 0;
    this.sideways = this.upright < 0.8;
    if (Math.abs(ux) > 0.35 && Math.sign(ux) !== this.side && Math.abs(ux) > Math.abs(uy)) { this.side = Math.sign(ux); this.angle = null; }
    // Lying nearly flat there is little of "up" left in the screen; then a tilt counts for less instead of jumping about.
    const now = Math.atan2(uy * this.side, Math.max(0.4, ux * this.side)) * RAD;
    if (this.angle === null) this.angle = now;
    if (num(rz)) this.angle -= clamp(rz, -400, 400) * dt; // turning clockwise is negative on the z axis
    this.angle += (now - this.angle) * (1 - Math.exp(-dt / 0.12));
    this.angle = clamp(this.angle, -100, 100);
    return null;
  }
  get steer() {
    const { full, dead } = this.limits, a = this.angle ?? 0, u = clamp((Math.abs(a) - dead) / (full - dead), 0, 1);
    return this.sideways ? Math.sign(a) * u ** 1.2 || 0 : 0;
  }
}
