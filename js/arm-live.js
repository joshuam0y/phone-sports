// Where everybody's phone points right now, so that each character's hand can follow it. Pure: no DOM, no three.js.
import { MotionDetector } from './motion.js';

const num = Number.isFinite, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const flat = (v) => { const n = Math.hypot(v[0], v[2]); return n > 0.2 ? [v[0] / n, 0, v[2] / n] : null; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

const AHEAD = 40; // ms: about what the way to the screen and the picture take

/** On the phone: push(sample) as every detector; `arm` is where its top points: x right, y up, f ahead (toward the screen), as one length. */
export class ArmTracker extends MotionDetector {
  constructor() { super({ kind: 'racket' }); }
  reset() { super.reset(); this.glide = [0, 0, 0]; this.front = null; this.long = null; this.calmFor = 0; this.turn = 0; }
  handle({ dt, v, twist, long, pure }) {
    // How the top of the phone moves, for looking a little ahead: a picture always comes a moment late.
    if (this.long && dt > 0) { const k = Math.min(1, dt / 25); this.glide = this.glide.map((c, i) => c + ((long[i] - this.long[i]) / dt - c) * k); }
    this.long = [...long];
    this.calmFor = v < 40 && Math.abs(twist) < 60 ? this.calmFor + dt : 0;
    // How far the player has turned to the right, body and arm together, in radians. Standing still in the new way becomes straight ahead again.
    this.turn = clamp((this.turn - (pure[1] + long[1] * twist) * Math.PI / 180 * dt / 1000) * Math.exp(-dt / (this.calmFor > 150 ? 2500 : 9000)), -2, 2);
    // Ahead is where the phone points while it is held still: people face the screen. Turned right away, it learns the new way within seconds.
    const ahead = Math.abs(long[1]) < 0.96 ? flat(long) : null;
    if (ahead && this.calmFor > 150) {
      const near = this.front ? dot(ahead, this.front) : 1;
      if (!this.front) this.front = ahead;
      else if (near > 0.7 || this.calmFor > 1500) {
        const k = Math.min(1, dt / 1000 * (near > 0.7 ? 0.4 : 1.5));
        this.front = flat(this.front.map((c, i) => c + ((near < -0.9 ? ahead[i] + (i ? 0.1 : -0.1) : ahead[i]) - c) * k)) ?? ahead;
      }
    }
    return null;
  }
  /** Lined up at the big screen: this is ahead, and the body faces it. */
  align() { const f = this.long && flat(this.long); if (f) this.front = f; this.turn = 0; }
  get arm() {
    if (!this.long) return null;
    const f = this.front ?? [0, 0, -1], to = this.long.map((c, i) => c + clamp(this.glide[i] * AHEAD, -0.35, 0.35)), n = Math.hypot(...to) || 1, l = to.map((c) => c / n);
    return { x: l[2] * f[0] - l[0] * f[2], y: l[1], f: dot(l, f), turn: this.turn };
  }
}

/** On the screen: a message from a phone made safe, or null. */
export function cleanArm(msg) {
  const v = [msg?.x, msg?.y, msg?.f]; if (!v.every(num)) return null;
  const c = v.map((n) => clamp(n, -1, 1)), n = Math.hypot(...c); if (n < 0.3) return null;
  return { x: c[0] / n, y: c[1] / n, f: c[2] / n, ...(num(msg.turn) && { turn: clamp(msg.turn, -2, 2) }) };
}

const FRESH = 1500, arms = new Map(); // ms without news before the hand goes back to what it did by itself
export const setArm = (id, arm, now = performance.now()) => { arms.set(id, { ...arm, at: now }); };
export const armOf = (id, now = performance.now()) => { const a = arms.get(id); if (a && now - a.at > FRESH) { arms.delete(id); return null; } return a ?? null; };

/** How far the body of a character turns with the phone, to its right, in radians. Taken back to hit, it turns to the side of the racket. */
export const bodyTurn = (arm, hand = 1) => clamp((arm.turn ?? arm.x * 0.8 + hand * Math.max(0, -arm.f) * 0.7) * 0.75, -1.1, 1.1);
/** The same arm, seen by a character that has turned that far to its right. */
export const seenFrom = (arm, by) => { const c = Math.cos(by), s = Math.sin(by); return { ...arm, x: arm.x * c - arm.f * s, f: arm.f * c + arm.x * s }; };

/**
 * The hand of a character that looks along +z (its right is -x), for a phone that points along `arm`: {pos, axis}.
 * The elbow stays beside the body and the forearm goes where the phone goes; raised or taken back, the whole arm comes along.
 * hand: 1 = right-handed.
 */
export function armPose(arm, hand = 1) {
  const up = Math.max(0, arm.y), back = Math.max(0, -arm.f), low = Math.max(0, -arm.y);
  return {
    pos: [-hand * 0.4 - arm.x * 0.42, 0.98 + arm.y * 0.36 + up * up * 0.3 + back * 0.28 - low * 0.05, 0.14 + arm.f * 0.38],
    axis: [-arm.x, arm.y, arm.f],
  };
}
