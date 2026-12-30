// The frisbee: a flick sideways, round the upright axis, throws it. How far the phone is tipped to a side just before is how the disc bends.
// Works lying flat (as a disc), or held any other way, with either hand, forehand or backhand. Pure: no DOM, no clock of its own.
import { MotionDetector, maths } from './motion.js';

const { clamp, plus, size } = maths, RAD = 180 / Math.PI;

export class DiscDetector extends MotionDetector {
  reset() { super.reset(); this.tilt = 0; this.path = []; this.kept = null; this.turn_ = null; this.wound = null; this.said = -1e9; this.calm = 0; }
  handle(now) {
    const k = this.limits, { t } = now, step = now.dt / 1000;
    const all = plus(now.pure, now.long, now.twist), yaw = all[1], v = size(all);
    const roll = -Math.asin(clamp(this.up[0], -1, 1)) * RAD, tilt = Math.sign(roll) * clamp((Math.abs(roll) - k.dead) / (k.full - k.dead), 0, 1);
    if (!step) { this.tilt = tilt; this.path = []; this.kept = this.turn_ = this.wound = null; return null; }
    this.tilt += (tilt - this.tilt) * (1 - Math.exp(-step / 0.07));
    // The tilt is the one from before the arm went back, so that neither the wind-up nor the flick can spoil it.
    if (Math.abs(yaw) > k.moving) { this.calm = 0; this.kept ??= this.path.find((p) => p[0] >= t - 160)?.[1] ?? this.tilt; } else if ((this.calm += now.dt) > k.calmMs) this.kept = null;
    this.path.push([t, this.tilt]); while (this.path[0][0] < t - 300) this.path.shift();

    if (this.turn_ && (Math.abs(yaw) < k.moving || yaw * this.turn_.way < 0)) { const m = this.turn_; if (!m.told && m.arc > 8) this.wound = { way: m.way, at: t, peak: m.peak }; this.turn_ = null; }
    if (Math.abs(yaw) < k.moving) return null;
    const m = this.turn_ ??= { way: Math.sign(yaw), arc: 0, peak: 0, level: 0, told: false }; m.arc += Math.abs(yaw) * step;
    if (Math.abs(yaw) > m.peak) { m.peak = Math.abs(yaw); m.level = m.peak / Math.max(1, v); return null; }
    if (m.told || Math.abs(yaw) > m.peak * 0.95 || t - this.said < k.refractory || m.arc < k.arc || m.level < k.level) return null;
    const drawn = this.wound && this.wound.way !== m.way && t - this.wound.at < 900 && m.peak > this.wound.peak * 0.9;
    if (m.peak < (drawn ? k.min : k.solo)) return null;
    m.told = true; this.said = t; this.wound = null;
    return { t: 'disc', power: clamp(m.peak / this.fullRate, 0, 1.1), x: this.kept ?? this.tilt };
  }
  get point() { return { x: this.kept ?? this.tilt, y: 0 }; }
}
