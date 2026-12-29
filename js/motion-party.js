// The party games: the phone as a pointer (a pin, a hunter's sight) and as a fishing rod. Pure: no DOM, no clock of its own.
import { MotionDetector, maths } from './motion.js';

const { clamp, cross, dot, plus, size } = maths, RAD = 180 / Math.PI;

/**
 * Points all the time, without a button. `point` is {x, y}, -1..1, right and up of where it was centred.
 * Turning the phone, tipping it sideways and tipping it up or down all count, held flat like a remote or upright.
 * Up and down and the sideways tip come from gravity, so only turning can drift; pushing on past the edge is forgotten.
 * expect('centre1'): any new word that starts with centre puts the middle where the phone points now.
 */
export class PointDetector extends MotionDetector {
  reset() { super.reset(); this.x = this.y = this.sx = this.sy = 0; this.pitch = this.roll = null; this.path = []; }
  expect(word) {
    if (typeof word !== 'string' || !word.startsWith('centre') || word === this.word) return;
    this.word = word; this.x = this.y = this.sx = this.sy = 0; this.path = [];
  }
  handle(now) {
    const { reachX, reachY, tip } = this.limits, u = this.up, step = now.dt / 1000;
    const roll = -Math.asin(clamp(u[0], -1, 1)) * RAD, pitch = Math.hypot(u[1], u[2]) > 0.35 ? Math.atan2(u[1], u[2]) * RAD : this.pitch;
    if (step && this.pitch !== null && pitch !== null) {
      const yaw = plus(now.pure, now.long, now.twist)[1]; // round the upright axis, left is positive
      let up = pitch - this.pitch; if (up > 180) up -= 360; if (up < -180) up += 360;
      this.x = clamp(this.x - (Math.abs(yaw) < 0.4 ? 0 : yaw * step) + (roll - this.roll) * tip, -reachX, reachX);
      this.y = clamp(this.y + up, -reachY, reachY);
    }
    this.roll = roll; this.pitch = pitch;
    // A calm hand is smoothed more than a quick one, so that a tremble does not show.
    const k = 1 - Math.exp(-step * (7 + now.v * 0.35));
    this.sx += (this.x - this.sx) * k; this.sy += (this.y - this.sy) * k;
    this.path.push({ t: now.t, x: this.sx / reachX, y: this.sy / reachY }); while (this.path[0].t < now.t - 200) this.path.shift();
    return null;
  }
  get point() { return { x: this.sx / this.limits.reachX, y: this.sy / this.limits.reachY }; }
  /** A tap on the screen shoots at where it pointed just before: the tap itself moves the phone. */
  shoot() {
    const end = this.path.at(-1)?.t, p = this.path.findLast((q) => q.t <= end - this.limits.backMs) ?? this.path[0] ?? { x: 0, y: 0 };
    return { t: 'hunt', x: p.x, y: p.y };
  }
}

/**
 * A fishing rod. expect() says what the game waits for:
 *   'cast': back and a flick forward -> {t:'cast', power}   'wait': a sharp pull up -> {t:'jerk', power}
 * `reel` is 0..1 at any time: how briskly the hand goes round. Any lively circle counts, small or big; still is 0.
 */
export class RodDetector extends MotionDetector {
  reset() { super.reset(); this.sway = this.pulls = this.vy = 0; this.go = null; this.wound = null; this.said = -1e9; }
  expect(word) { this.wait = word ?? null; }
  get reel() { const { still, full } = this.limits; return clamp((Math.max(this.pulls / 5, this.sway / 150) - still) / (full - still), 0, 1); }
  handle(now) {
    const { limits: k } = this, { t, v } = now, step = now.dt / 1000;
    if (!step) { this.go = this.wound = null; this.vy = 0; return null; }
    const pull = size(now.pull), ease = (was, is) => was + (is - was) * (1 - Math.exp(-step / (is > was ? 0.14 : 0.11)));
    this.sway = ease(this.sway, v + Math.abs(now.twist) * 0.4); this.pulls = ease(this.pulls, Math.max(0, pull - 0.4));
    this.vy = this.vy * Math.exp(-step / 0.25) + now.pull[1] * step; // speed of the hand, upward
    if (this.wait === 'cast') return this.#cast(now, step);
    if (this.wait === 'wait') return this.#jerk(now, step);
    this.go = this.wound = null; return null;
  }
  /** One turn of the rod in one direction. */
  #turn(now, step) {
    if (this.go && (now.v < 45 || dot(now.swing, this.go.lead) < 0)) {
      if (this.go.arc > 10 && !this.go.told) this.wound = { axis: this.go.turned, t: now.t };
      this.go = null;
    }
    if (now.v < 45) return null;
    const m = this.go ??= { turned: [0, 0, 0], lead: now.swing, arc: 0, peak: 0, top: now, told: false };
    m.lead = plus(m.lead.map((c) => c * 0.75), now.swing, 0.25); m.turned = plus(m.turned, now.swing, step); m.arc += now.v * step;
    if (now.v > m.peak) { m.peak = now.v; m.top = now; }
    return m;
  }
  #rise({ pure, long }) { const path = cross(pure, long); return path[1] / Math.max(1, size(path)); } // is the tip going up?
  #cast(now, step) {
    const k = this.limits, m = this.#turn(now, step);
    if (!m || m.told || m.arc < k.arc || now.v > m.peak * 0.94 || now.t - this.said < k.refractory) return null;
    const drawn = this.wound && now.t - this.wound.t < 1300 && dot(this.wound.axis, m.turned) < 0;
    if (m.peak < (drawn ? k.min : k.solo) || this.#rise(m.top) > (drawn ? 0.75 : 0.35)) return null;
    m.told = true; this.said = now.t; this.wound = null;
    return { t: 'cast', power: clamp(m.peak / this.fullRate, 0, 1.1) };
  }
  #jerk(now, step) {
    const k = this.limits, m = this.#turn(now, step), rate = m?.peak ?? 0;
    if (now.t - this.said < 600) return null;
    const lifted = this.vy > k.lift, tipped = m && m.arc > 7 && rate > (this.#rise(now) > 0.35 ? k.jerk : k.any);
    if (!lifted && !tipped) return null;
    this.said = now.t; this.vy = 0;
    return { t: 'jerk', power: clamp(Math.max(rate / 600, this.vy / 2), 0.2, 1.1) };
  }
}
