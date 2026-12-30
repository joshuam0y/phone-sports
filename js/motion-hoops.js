// Basketball 1 on 1 and 2 on 2: everything one hand does with the ball, without a button. Pure: no DOM, no clock of its own.
//   the hand pumped down a little, like a dribble  -> {t:'hoops', kind:'pump', power}
//   the hand swept to one side                     -> {t:'hoops', kind:'swipe', dir, power}   dir 1: to the right
//   a quick lift                                   -> leapt(): a jump shot, a block or a rebound
//   a flick forward                                -> {t:'shoot', power, aim}, the same as in the three point contest
// Dribbling turns the wrist as well, so while the hand pumps only a flick after a jump, or a really big one, is a shot.
import { MotionDetector, TUNING, maths } from './motion.js';

const { apply, dot, size } = maths, H = TUNING.hoops;

export class HoopsDetector extends MotionDetector {
  constructor(options) { super({ ...options, kind: 'shoot' }); this.kind = 'hoops'; this.reset(); }

  reset() {
    super.reset();
    this.fall = this.across = this.deep = this.yaw = 0; this.down = null; this.pumpAt = this.swipeAt = this.shotAt = this.jumpAt = this.fellAt = -Infinity; this.fell = 0; this.ready = true; this.leap = false;
  }

  unlikely(rate) {
    const t = this.last.t;
    if (t - this.jumpAt < 230) return true; // still the way up
    if (t - this.jumpAt < H.armedMs) return false;
    if (t - this.swipeAt < 300) return true;
    return rate < (t - this.pumpAt < 850 || t - this.fellAt < 400 ? H.busy : H.plain);
  }

  handle(now) {
    const { t, dt, pull, long } = now, step = dt / 1000;
    this.kind = 'shoot'; const shot = super.handle(now); this.kind = 'hoops';
    if (!step) { this.fall = this.across = 0; return null; }
    // Speeds of the hand, forgotten within a moment so that errors do not add up: down, and to the player's right.
    const keep = Math.exp(-step / (now.v < 30 && size(pull) < 1.6 ? 0.05 : 0.28)); // a hand at rest has no speed
    this.fall = (this.fall - pull[1] * step) * keep;
    const side = apply(this.q, [1, 0, 0]), flat = Math.hypot(side[0], side[2]) || 1;
    if (this.right === undefined || now.v < 60) this.right = [side[0] / flat, 0, side[2] / flat]; // the screen looks at the player, so its edge points right
    this.across = (this.across + dot(pull, this.right) * step) * keep;
    this.yaw = (this.yaw - (now.swing[1] + long[1] * now.loose * Math.abs(long[1])) * step) * keep; // degrees round to the right
    // A jump that is only the way back up from a pump is none.
    if (this.fall > 0.2 && (this.fall > this.fell * 0.6 || t - this.fellAt > 450)) { this.fell = t - this.fellAt > 450 ? this.fall : Math.max(this.fell, this.fall); this.fellAt = t; }
    if (this.leap === true) {
      if (-this.fall < Math.max(1, t - this.fellAt < 450 ? this.fell * H.above : 0)) { // slowing a falling hand pulls up as well
        this.leap = false; this.leapAt = -Infinity; this.leapReady = true; } else { this.jumpAt = t; this.down = null; }
    }
    if (shot) { this.shotAt = t; this.down = null; this.pumpAt = -Infinity; return shot; }

    const turn = Math.abs(now.swing[1] + long[1] * now.loose), wide = Math.abs(this.across) > H.swipe && Math.abs(this.across) > 1.25 * Math.abs(this.fall) && Math.abs(this.across) > 1.1 * (this.rising ?? 0) && (t - this.fellAt > 600 || Math.abs(this.across) > this.fell * 1.1);
    const round = turn > H.turn && Math.abs(this.yaw) > 22 && turn > 0.85 * size(now.swing);
    if ((wide || round) && t - this.swipeAt > H.swipeMs && t - this.jumpAt > 1100 && t - this.shotAt > 800) {
      this.swipeAt = t; this.down = null;
      return { t: 'hoops', kind: 'swipe', dir: Math.sign(wide ? this.across : this.yaw) || 1, power: Math.min(1.1, Math.max(Math.abs(this.across) / 2.5, turn / 900)) };
    }
    // A pump counts when the hand has gone down and stops.
    if (this.fall > H.pump && this.ready) { this.down = Math.max(this.down ?? 0, this.fall); }
    if (this.fall < H.rest) this.ready = true;
    if (this.down && this.fall < this.down * 0.55) {
      const power = Math.min(1.1, this.down / 1.6); this.down = null; this.ready = false;
      if (t - this.pumpAt < H.pumpMs || t - this.swipeAt < 250 || t - this.jumpAt < 700) return null;
      this.pumpAt = t; return { t: 'hoops', kind: 'pump', power };
    }
    return null;
  }
}
