// The party games: the phone as a pointer (a pin, a hunter's sight) and as a fishing rod. Pure: no DOM, no clock of its own.
import { MotionDetector, maths } from './motion.js';
import { OrientationPointer, validOrientation } from './pointer.js';

const { apply, clamp, cross, dot, plus, size } = maths, RAD = 180 / Math.PI;

/**
 * Points all the time, without a button. `point` is {x, y}, -1..1, right and up of where it was centred.
 * Turning the phone, tipping it sideways and tipping it up or down all count, held flat like a remote or upright.
 * Up and down and the sideways tip come from gravity, so only turning can drift; pushing on past the edge is forgotten.
 * expect('centre1'): any new word that starts with centre puts the middle where the phone points now.
 */
export class PointDetector extends MotionDetector {
  reset() { super.reset(); this.x = this.y = this.sx = this.sy = 0; this.pitch = this.roll = null; this.path = []; this.travelY = 0; this.riseY = 0; }
  expect(word) {
    if (typeof word !== 'string' || !word.startsWith('centre') || word === this.word) return;
    this.word = word; this.x = this.y = this.sx = this.sy = 0; this.path = [];
  }
  handle(now) {
    const { reachX, reachY, tip } = this.limits, u = this.up, step = now.dt / 1000;
    this.riseY = 0;
    const roll = -Math.asin(clamp(u[0], -1, 1)) * RAD, pitch = Math.hypot(u[1], u[2]) > 0.35 ? Math.atan2(u[1], u[2]) * RAD : this.pitch;
    if (step && this.pitch !== null && pitch !== null) {
      const yaw = plus(now.pure, now.long, now.twist)[1]; // round the upright axis, left is positive
      let up = pitch - this.pitch; if (up > 180) up -= 360; if (up < -180) up += 360;
      this.x = clamp(this.x - (Math.abs(yaw) < 0.4 ? 0 : yaw * step) + (roll - this.roll) * tip, -reachX, reachX);
      this.y = clamp(this.y + up, -reachY, reachY); this.travelY += up; this.riseY = up / step;
    }
    this.roll = roll; this.pitch = pitch;
    // A calm hand is smoothed more than a quick one, so that a tremble does not show.
    const k = 1 - Math.exp(-step * (7 + now.v * 0.35));
    this.sx += (this.x - this.sx) * k; this.sy += (this.y - this.sy) * k;
    this.path.push({ t: now.t, x: this.sx / reachX, y: this.sy / reachY }); while (this.path[0].t < now.t - 200) this.path.shift();
    return null;
  }
  get point() { return { x: this.sx / this.limits.reachX, y: this.sy / this.limits.reachY }; }
}

/** Hunting: tip the phone up, or lift the hand, with a quick small flick. Fires where the sight was just before the flick. */
export class HuntDetector extends PointDetector {
  reset() {
    super.reset();
    this.history = []; this.flick = null; this.shotAt = -Infinity; this.loaded = true; this.frozen = null;
    this.pointer = new OrientationPointer(); this.oriented = false;
  }
  push(sample) {
    if (validOrientation(sample?.orientation)) { this.orientation = sample.orientation; this.oriented = true; }
    return super.push(sample);
  }
  expect(word) {
    const was = this.word;
    super.expect(word);
    if (this.word !== was) {
      this.history = []; this.flick = null; this.frozen = null;
      if (this.lined) this.pointer.adopt(this.lined, this.orientation); else this.pointer.centre(this.orientation);
    }
  }
  handle(now) {
    super.handle(now);
    if (this.oriented && this.orientation) {
      const paused = Boolean(this.frozen || this.flick || now.t - this.shotAt < 1000 || now.v > 70);
      const before = this.pointer.recentred;
      this.pointer.update(this.orientation, now.dt / 1000, paused);
      this.x = this.sx = this.pointer.x * this.limits.reachX;
      this.y = this.sy = this.pointer.y * this.limits.reachY;
      if (this.pointer.recentred !== before) this.history = [];
      this.path.push({ t: now.t, x: this.pointer.x, y: this.pointer.y });
    }
    const { t } = now, step = now.dt / 1000;
    if (!step) { this.history = []; this.flick = null; this.frozen = null; }
        const rise = this.riseY, lift = now.pull[1];
    const scale = clamp(Math.sqrt(this.fullRate || 1), 0.8, 1.2);
    const point = { x: this.sx / this.limits.reachX, y: this.sy / this.limits.reachY };

    if (rise < 45 && lift < 2) {
      // Ready for another shot once this flick has ended and the hand has settled.
      if (t - this.shotAt >= 300) this.loaded = true;
    }
    if (this.frozen && this.oriented) {
      // The orientation pointer already knows where the phone points; only hide the quick flick itself.
      const f = this.frozen, age = t - f.t, moved = this.travelY - f.travelY;
      if (age > 650 || (age > 120 && moved <= 2.5)) this.frozen = null;
    } else if (this.frozen) {
      const f = this.frozen, age = t - f.t, moved = this.travelY - f.travelY;
      // Keep the whole recoil, even when the tip went past the top edge, so coming back does not lower the sight.
      this.y = clamp(f.rawY + moved, -this.limits.reachY, this.limits.reachY);
      if (age > 650 || (age > 120 && moved <= 2.5)) { this.sy = this.y; this.frozen = null; }
    }

    let event = null;
    if (step && !this.tap && this.loaded && t - this.shotAt >= 300) {
      const upward = rise > 40;
      const lifting = lift > 2.2 && lift > 0.65 * size(now.pull) && rise > -30;
      // A quick little dip just before the flick is remembered, so the aim comes from before it.
      if (!this.flick && (upward || lifting)) this.flick = { t, arc: 0, lifts: 0, aim: this.before(t) };
      if (this.flick) {
        const f = this.flick;
        if (!upward && !lifting) this.flick = null;
        else {
          f.arc += Math.max(0, rise) * step;
          f.lifts = lift > 3.8 * scale && lifting ? f.lifts + 1 : 0;
          const tipped = rise > 90 * scale && f.arc >= 2.5 && rise > 0.45 * Math.max(1, size(now.pure));
          if (tipped || f.lifts >= 2) {
            event = { t: 'hunt', x: f.aim.x, y: f.aim.y };
            this.shotAt = t; this.loaded = false; this.flick = null;
            this.frozen = { t, x: f.aim.x, y: f.aim.y, rawY: f.aim.rawY, travelY: f.aim.travelY };
          } else if (t - f.t > 280) {
            // Steady aiming upwards: begin again from here, so a later flick uses a recent aim.
            this.flick = { t, arc: 0, lifts: 0, aim: this.before(t) };
          }
        }
      }
    } else this.flick = null;

    this.history.push({ t, ...point, rawY: this.y, travelY: this.travelY, rise, lift });
    while (this.history.length && this.history[0].t < t - 700) this.history.shift();
    return event;
  }
  /** For a thumb on the glass: where the sight was a moment ago, before the tap shook the phone. */
  get steady() { const h = this.history, last = h.at(-1); return last ? h.findLast((q) => q.t <= last.t - 50) ?? h[0] : this.point; }
  /** The aim from just before the movement began, including a short wind-down. */
  before(t) {
    const h = this.history;
    if (!h.length) return { x: this.sx / this.limits.reachX, y: this.sy / this.limits.reachY, rawY: this.y, travelY: this.travelY };
    let i = h.length - 1;
    while (i > 0 && t - h[i - 1].t <= 220 && (Math.abs(h[i].rise) > 40 || h[i].lift > 2.2)) i--;
    const start = h[i].t;
    return h.findLast((q) => q.t <= start - 60) ?? h[0];
  }
  /** While the hand flicks and comes back, the sight stays where it aimed. */
  get point() { return this.frozen ? { x: this.frozen.x, y: this.frozen.y } : super.point; }
}

/**
 * A fishing rod. expect() says what the game waits for:
 *   'cast': back and a flick forward -> {t:'cast', power}   'wait': a sharp pull up -> {t:'jerk', power}
 * `reel` is 0..1 at any time: how briskly the hand goes round. Any lively circle counts, small or big; still is 0.
 */
export class RodDetector extends MotionDetector {
  reset() { super.reset(); this.sway = this.pulls = this.vy = this.tilt = 0; this.go = null; this.wound = null; this.said = -1e9; }
  expect(word) { this.wait = word ?? null; }
  get reel() { const { still, full } = this.limits; return clamp((Math.max(this.pulls / 5, this.sway / 150) - still) / (full - still), 0, 1); }
  handle(now) {
    const { limits: k } = this, { t, v } = now, step = now.dt / 1000;
    if (!step) { this.go = this.wound = null; this.vy = 0; return null; }
    const pull = size(now.pull), ease = (was, is) => was + (is - was) * (1 - Math.exp(-step / (is > was ? 0.14 : 0.11)));
    this.sway = ease(this.sway, v + Math.abs(now.twist) * 0.4); this.pulls = ease(this.pulls, Math.max(0, pull - 0.4));
    this.vy = this.vy * Math.exp(-step / 0.25) + now.pull[1] * step; // speed of the hand, upward
    if (this.wait === 'cast') return this.#cast(now, step);
    if (this.wait === 'wait' || this.wait === 'reel') {
      // Average out the circles of reeling; a steady lean to the right is positive, to the left negative.
      const side = -Math.asin(clamp(this.up[0], -1, 1)) * RAD;
      const lean = Math.sign(side) * clamp((Math.abs(side) - 5) / 15, 0, 1);
      this.tilt += (lean - this.tilt) * (1 - Math.exp(-step / 0.28));
      if (this.wait === 'wait') return this.#jerk(now, step);
    }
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

/**
 * Pitching: the same throw as ever (the limits are those of MotionDetector), and the phone is a pointer in between.
 * {t:'throw', power, spin, x, y}: x and y are where it pointed before the arm went back, -1..1, right and up.
 */
export class PitchDetector extends MotionDetector {
  reset() {
    super.reset(); this.limits = { ...this.limits, min: 170, solo: 440, windRatio: 0.7, windLight: 0.6 }; // a gentle throw is a slow pitch, never nothing
    this.finger ??= new HuntDetector({ kind: 'hunt', handed: this.hand < 0 ? 'left' : 'right' }); this.finger.reset();
    this.shown = { x: 0, y: 0 }; this.recent = []; this.away = false; this.calmFrom = null; this.thrown = false; this.round = 0; this.arm = []; this.pend = null;
  }
  set lined(v) { this.finger.lined = v; }
  get pointer() { return this.finger.pointer; }
  expect(word) { if (typeof word === 'string' && word.startsWith('centre') && word !== this.middle) { this.middle = word; this.finger.expect(word); this.shown = { x: 0, y: 0 }; this.recent = []; } }
  push(sample) { this.finger.push(sample); return super.push(sample); }
  handle(now) {
    const event = this.#thrown(now, super.handle(now)), { t, v } = now, p = this.finger.point, edge = Math.abs(p.x) > 0.97 || Math.abs(p.y) > 0.97;
    if (v > 95 || edge && v > 25) { // the arm goes back, or is back: the aim stays where it last rested
      if (!this.away) this.shown = this.#rest(t);
      this.away = true; this.calmFrom = null;
    } else if (this.away) {
      if (v < 60 && !edge) this.calmFrom ??= t; else this.calmFrom = null;
      if (this.calmFrom !== null && t - this.calmFrom > 220) {
        this.away = false; this.recent = [];
        // Without a compass a throw leaves the sideways aim a little off: the first rest after it is the middle again.
        if (this.thrown && !this.finger.oriented) this.finger.expect(`centre-pitch${++this.round}`);
        this.thrown = false;
      }
    }
    if (!this.away) {
      this.shown = { ...this.finger.point };
      this.recent.push({ t, v, ...this.shown }); while (this.recent[0].t < t - 1500) this.recent.shift();
    }
    if (!event) return null;
    this.thrown = true;
    return { ...event, x: clamp(this.shown.x, -1, 1), y: clamp(this.shown.y, -1, 1) };
  }
  // ---------- how the arm threw: that is what makes the pitch, see THROWS in js/sports/baseball-pitches.js ----------
  /** Where the far end of the phone goes at its fastest: up, and round, each a share of the whole. */
  #way(s) { const p = cross(s.pure, s.long); return { up: p[1] / Math.max(1, size(p)), round: s.swing[1] * this.hand / Math.max(1, s.v) }; }
  /** The arm that drops and goes back before an underhand throw has not thrown yet. */
  unlikely(rate, m, top) {
    const { up, round } = this.#way(top), low = this.arm.some((s) => s.long[1] < -0.2);
    if (top.long[1] < 0.3 && up < -0.8) return true;
    if (round < -0.45 && rate < 900) return true; // out to the side: the arm goes back for a sidearm throw
    return up > 0.6 && !low && rate < 700; // lifted, not thrown from below
  }
  /** over, side, under; or over with the wrist turned: out (the thumb goes back) or in. */
  #style({ top }) {
    const { up, round } = this.#way(top), roll = this.arm.filter((s) => s.t > top.t - 200).reduce((a, s) => a + s.loose * s.dt / 1000, 0) * this.hand; // deg round the phone's own length
    if (up > 0.6 && this.arm.some((s) => s.long[1] < -0.2)) return 'under';
    if (round > 0.35) return 'side';
    return roll < 5 ? 'out' : roll > 96 ? 'in' : 'over';
  }
  #thrown(now, event) { // a moment later the wrist has finished its turn as well
    (this.arm ??= []).push(now); while (this.arm[0].t < now.t - 700) this.arm.shift();
    if (event) { this.pend = { event, top: this.arm.filter((s) => s.t > now.t - 200).reduce((a, b) => (b.v > a.v ? b : a)), at: now.t }; return null; }
    if (!this.pend || now.t - this.pend.at < 100) return null;
    const { pend } = this; this.pend = null; return { ...pend.event, style: this.#style(pend) };
  }
  // The last time the hand was still for a moment; without one, a little before now.
  #rest(t) {
    const list = this.recent;
    let end = -1;
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i].v > 35) { end = -1; continue; }
      if (end < 0) end = i;
      if (list[end].t - list[i].t >= 120) return { x: list[i].x, y: list[i].y };
    }
    const p = list.findLast((q) => q.t <= t - 100) ?? list[0] ?? this.shown;
    return { x: p.x, y: p.y };
  }
  get point() { return this.shown; }
}
