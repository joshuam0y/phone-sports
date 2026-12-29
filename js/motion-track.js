// Track & Field on the phone: the arm pumped as when running, and one flick up (a jump, or a throw).
// Nothing to press. A pump is one swing of the arm; its pace is counted by the game from the time between pumps.
// Throws are told by the game's own throw detector. A jump is a swing up that starts with the phone leaning back a little
// and ends with its top up: pumps start from the arm swung back or forward, so they are not taken for jumps.
import { TUNING as BASE, MotionDetector } from './motion.js';

export const TRACK = { pump: 40, jump: 180, jumpFrom: [-0.66, -0.40], jumpRise: 0.45, refractory: 120 };
export const TUNING = { ...BASE, track: { fullRate: 900, ...TRACK } };

const size = (v) => Math.hypot(...v);

export class TrackDetector {
  constructor({ handed = 'right', strength = 1 } = {}) {
    this.kind = 'track';
    this.strength = strength;
    this.thrower = new MotionDetector({ kind: 'throw', handed, strength });
    this.reset();
  }
  expect() {}
  reset() { this.active = false; this.peak = 0; this.lastAt = -1e9; this.thrower.reset(); }

  push(s) {
    if (!s || !Number.isFinite(s.t)) return null;
    const thrown = this.thrower.push(s);
    const t = s.t;
    let swing = null;
    if ([s.rx, s.ry, s.rz].every(Number.isFinite)) {
      const rate = size([s.rx, s.ry, s.rz]) / this.strength;
      const g = [s.gx, s.gy, s.gz], ok = g.every(Number.isFinite) && size(g) > 3;
      const top = ok ? g[1] / size(g) : null; // how far the top of the phone is tipped up, from gravity
      if (!this.active) {
        if (rate > TRACK.pump * 0.6) { this.active = true; this.peak = rate; this.top0 = top; this.t0 = t; }
      } else {
        this.peak = Math.max(this.peak, rate);
        if (top !== null) this.top1 = top;
        if (!(rate > this.peak * 0.45 && t - this.t0 < 700)) {
          this.active = false;
          swing = { peak: this.peak, from: this.top0, to: this.top1 };
        }
      }
    }
    if (thrown) { this.lastAt = t; return { t: 'track', kind: 'flick', power: Math.min(1.1, Math.max(0.3, thrown.power ?? 0.6)) }; }
    if (!swing || t - this.lastAt < TRACK.refractory) return null;
    const { peak, from, to } = swing;
    if (from === null || from === undefined || to === undefined) return null;
    if (peak >= TRACK.jump && from > TRACK.jumpFrom[0] && from < TRACK.jumpFrom[1] && to - from > TRACK.jumpRise) {
      this.lastAt = t;
      return { t: 'track', kind: 'flick', power: Math.min(1.1, peak / 600) };
    }
    if (peak >= TRACK.pump) {
      this.lastAt = t;
      return { t: 'track', kind: 'pump', power: Math.min(1.1, peak / 500) };
    }
    return null;
  }
}
