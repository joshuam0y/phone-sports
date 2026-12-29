// The phone is a sword, held by its bottom edge. Pure: no DOM, no clock of its own.
//   a swing -> {t:'sword', dir, power}, told while it is still speeding up. dir: where the tip travels, 0 = right, PI/2 = up
//   blade   -> {x, y, f, on}: where it points now (right, up, ahead), and whether it is held still across the body: a block
import { MotionDetector, maths } from './motion.js';

const { clamp, dot, cross, plus, size } = maths;
const flat = (v) => { const n = Math.hypot(v[0], v[2]); return n > 0.3 ? [v[0] / n, 0, v[2] / n] : null; };

export class SwordDetector extends MotionDetector {
  reset() {
    super.reset();
    this.front = null; // where the screen is, level; learned while the sword points at it
    this.swing = null; this.slash = null; this.wound = null; this.speeds = []; this.stillAt = null; this.on = false; this.long = [0, 1, 0]; this.aiming = false;
  }

  /** 'point': the game asks everybody to point the sword at the screen, so this is where ahead is. */
  expect(stroke) { this.aiming = stroke === 'point'; }

  get blade() {
    const f = this.front ?? [0, 0, -1], l = this.long, right = cross(f, [0, 1, 0]);
    return { x: dot(l, right), y: l[1], f: dot(l, f), on: this.on };
  }

  handle(now) {
    const { limits: k } = this, { t, long } = now, step = now.dt / 1000;
    // Held high, a side cut turns the sword around its own length. Count that turn without needing a strong pull.
    const upright = clamp((Math.abs(long[1]) - 0.45) / 0.4, 0, 1), extra = Math.max(0, upright - this.carried);
    if (extra > 0) {
      const swing = plus(now.swing, long, now.twist * extra);
      now = { ...now, swing, v: size(swing) };
    }
    const { v } = now;
    this.long = long;
    const calm = v < k.still && Math.abs(now.twist) < 160;
    if (calm) this.stillAt ??= t; else if (v > k.still * 1.6) this.stillAt = null;
    const rest = this.stillAt !== null ? t - this.stillAt : 0, ahead = flat(long);
    // A gyro drifts slowly and people turn: a sword at rest that points roughly ahead moves the middle a little.
    if (ahead && Math.abs(long[1]) < 0.94 && rest > 150) {
      if (!this.front || (this.aiming && rest > 250)) this.front = this.front && dot(ahead, this.front) > 0.5 ? flat(plus(this.front, ahead, step * 5)) : ahead;
      else if (dot(ahead, this.front) > 0.8 && Math.abs(long[1]) < 0.85) this.front = flat(plus(this.front, ahead, step * 0.25));
    }
    const b = this.blade, wide = Math.hypot(b.x, b.y);
    this.on = rest >= k.guardMs && wide > (this.on ? k.across - 0.1 : k.across);

    this.speeds.push([t, v]); while (this.speeds[0][0] < t - 60) this.speeds.shift();
    if (!step) { this.swing = null; this.speeds = []; return null; }
    if (v < 90) { this.#end(t); return null; }
    if (this.swing && dot(now.swing, this.swing.lead) < 0) this.#end(t);
    const m = this.swing ??= { arc: 0, turned: [0, 0, 0], lead: now.swing, way: [0, 0], peak: 0, fired: false };
    m.lead = plus(m.lead.map((c) => c * 0.7), now.swing, 0.3);
    m.turned = plus(m.turned, now.swing, step); m.arc += v * step; m.peak = Math.max(m.peak, v);
    if (m.fired) { this.slash.peak = Math.max(this.slash.peak, v); this.slash.t = t; return null; }

    // Which way the tip goes on the plane ahead. Turning round the upright axis is sideways and nodding is up or down
    // wherever the blade points, so a slash that starts beside or behind the head is not taken for something else.
    const front = this.front ?? ahead ?? [0, 0, -1], right = cross(front, [0, 1, 0]), w = now.swing;
    const nod = dot(w, right), tip = dot(w, front); // tip: turning clockwise, as the player sees it
    const x = -w[1] * Math.max(Math.hypot(b.x, b.f), this.carried, upright) + tip * b.y, y = nod * Math.hypot(b.y, b.f) - tip * b.x;
    const fade = Math.exp(-step / 0.035);
    m.way = [m.way[0] * fade + x * step, m.way[1] * fade + y * step];

    const [t0, v0] = this.speeds[0], gain = t > t0 ? (v - v0) / (t - t0) * 1000 : 0, near = this.slash;
    if (m.arc < k.arc || Math.hypot(...m.way) < 2 || (near && t - near.fired < k.refractory)) return null;
    let least = k.min, { sure, early } = k;
    if (near && t - near.t < k.backMs && !near.home && dot(m.turned, near.axis) < 0) { // the way back, unless it is just as fast
      least = Math.max(least, near.peak * k.back); sure = Math.max(sure, least); early = Infinity;
    } else if (!(this.wound && t - this.wound.t < 500 && dot(m.turned, this.wound.axis) < 0)) {
      least = k.solo; sure = k.soloSure; early = Infinity;
      if (Math.abs(m.way[0]) > 1.3 * Math.abs(m.way[1]) && m.arc >= 25) { least = 450; sure = 680; } // an easy side cut from rest
    } // from rest it is most likely the wind-up
    const peaked = v < m.peak * 0.93 && m.peak >= least;
    if (!(v >= sure || (v >= early && gain >= k.gain) || peaked)) return null;
    m.fired = true; this.wound = null; this.on = false; this.stillAt = null;
    this.slash = { fired: t, t, peak: m.peak, axis: m.turned, home: false };
    const speed = peaked ? m.peak : v + clamp(gain, 0, 9000) * 0.045; // still speeding up: guess how fast it will get
    // A cut from above starts over the shoulder of its own hand, so its first part leans outward; how far, says the arm model.
    const n = Math.hypot(...m.way), lean = m.way[1] < 0 ? (m.way[1] / n) ** 4 * k.lean * this.hand : 0;
    const dir = Math.atan2(m.way[1], m.way[0]) - lean;
    return { t: 'sword', dir: Math.atan2(Math.sin(dir), Math.cos(dir)), power: clamp(speed / this.fullRate, 0, 1.1) };
  }

  #end(t) {
    const m = this.swing, last = this.slash; this.swing = null;
    if (!m) return;
    if (m.fired) { last.axis = m.turned; last.t = t; return; }
    if (m.arc < 12) return;
    if (last && !last.home && dot(m.turned, last.axis) < 0 && t - last.t < 1400) { last.home = m.arc > size(last.axis) * 0.4; return; }
    this.wound = { axis: m.turned, peak: m.peak, t };
  }
}
