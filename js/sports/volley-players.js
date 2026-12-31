// The poses of the beach volleyball players.
import * as THREE from '../../vendor/three.module.js';
import { createCharacter } from '../scene-character.js';
import { armOf, armPose, bodyTurn, seenFrom } from '../arm-live.js';
import { clamp, damp, lerp, smooth } from '../scene-util.js';
import { leapHeight } from './volley-core.js';

const SH = new THREE.Vector3(), B = new THREE.Vector3();
const between = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));

/** Hands as [x, y, z] in front of a character that looks along +z; h = -1 for a right-handed one (its right is -x). main hits, off helps. */
const POSES = {
  ready: (h) => ({ main: [h * 0.3, 0.95, 0.42], off: [-h * 0.3, 0.95, 0.42], lean: 0.18, low: 0.12 }),
  bump0: (h) => ({ main: [h * 0.06, 0.62, 0.55], off: [-h * 0.06, 0.62, 0.55], lean: 0.42, low: 0.4 }),
  bump: (h) => ({ main: [h * 0.05, 1.12, 0.66], off: [-h * 0.05, 1.12, 0.66], lean: 0.1, low: 0.05 }),
  set0: (h) => ({ main: [h * 0.17, 1.62, 0.34], off: [-h * 0.17, 1.62, 0.34], lean: 0.02, low: 0.25, look: -0.45 }),
  set: (h) => ({ main: [h * 0.15, 1.95, 0.3], off: [-h * 0.15, 1.95, 0.3], lean: -0.04, low: 0, look: -0.45 }),
  spike0: (h) => ({ main: [h * 0.42, 1.68, -0.28], off: [-h * 0.3, 1.8, 0.4], lean: -0.14, low: 0.05, turn: h * 0.55, look: -0.4 }),
  spike: (h) => ({ main: [h * 0.12, 1.92, 0.35], off: [-h * 0.3, 1.1, 0.25], lean: 0.12, low: 0, turn: -h * 0.2, look: -0.2 }),
  after: (h) => ({ main: [-h * 0.12, 0.8, 0.5], off: [-h * 0.42, 0.95, 0.1], lean: 0.35, low: 0.1, turn: -h * 0.45 }),
  block: (h) => ({ main: [h * 0.24, 1.96, 0.26], off: [-h * 0.24, 1.96, 0.26], lean: 0, low: 0, look: -0.2 }),
  toss: (h) => ({ main: [h * 0.45, 1.45, -0.25], off: [-h * 0.72, 1.36, 0.2], lean: 0.02, low: 0, turn: h * 0.35 }),
  dive: (h) => ({ main: [h * 0.12, 0.95, 0.75], off: [-h * 0.12, 0.95, 0.75], lean: 1.0, low: 0.75 }),
  joy: (h, t) => ({ main: [h * 0.45, 1.85 + Math.sin(t * 13) * 0.08, 0.08], off: [-h * 0.45, 1.85 - Math.sin(t * 13) * 0.08, 0.08], lean: 0, low: 0 }),
  sad: (h) => ({ main: [h * 0.36, 0.6, 0.12], off: [-h * 0.36, 0.6, 0.12], lean: 0.32, low: 0.05, look: 0.35 }),
};
const FIELDS = ['lean', 'low', 'turn', 'look'];
function blend(a, b, k) {
  const o = { main: between(a.main, b.main, k), off: between(a.off, b.off, k) };
  for (const f of FIELDS) o[f] = lerp(a[f] ?? 0, b[f] ?? 0, k);
  return o;
}

export class VolleyPlayer {
  constructor(p, avatar) {
    this.team = p.team; this.char = createCharacter(avatar, p.color); this.group = this.char.group; this.char.ring.visible = true; this.char.club.visible = false;
    this.phase = p.seat * 1.7; this.run = 0; this.cur = null; this.yaw = p.team === 0 ? Math.PI : 0;
  }
  /** contact: what this player is about to do, or null. blocking: waiting at the net. mood: 1 cheer, -1 sad. */
  update(p, { time, dt, contact = null, serving = false, toss = 0, blocking = false, mood = 0 }) {
    const c = this.char, s = p.team === 0 ? 1 : -1, h = p.left ? 1 : -1, speed = Math.hypot(p.vx, p.vz), since = time - p.actAt, up = leapHeight(p, time);
    this.run += (clamp(speed / 4, 0, 1) - this.run) * damp(12, dt); this.phase += dt * (4 + speed * 2.6);
    const st = Math.sin(this.phase), run = this.run;
    let goal = POSES.ready(h), sharp = 14;
    // Until just before the ball is there, the hitting hand is where the player's phone is.
    const live = p.human && !p.bot ? armOf(p.id) : null;
    this.by = (this.by ?? 0) + ((live && !mood ? bodyTurn(live, -h) : 0) - (this.by ?? 0)) * damp(26, dt);
    if (live) { goal.main = armPose(seenFrom(live, this.by * 0.65), -h).pos; goal.turn = -this.by * 0.35; goal.low += Math.max(0, -live.y - 0.2) * 0.3; sharp = 45; }
    if (blocking) goal = blend(goal, POSES.block(h), up > 0.05 ? 1 : live ? 0 : 0.55);
    if (serving) { goal = live ? { ...goal, off: POSES.toss(h).off } : POSES.toss(h); goal.off = between(goal.off, [-h * 0.3, 1.9, 0.3], toss); } // the free hand holds the ball, then follows it up
    if (contact) { const k = smooth(0.5, 0.15, contact.t - time); goal = blend(goal, contact.dive ? POSES.dive(h) : POSES[`${contact.kind}0`](h), live && contact.kind === 'spike' ? k * 0.5 : k); }
    if (since < 0.55 && p.act) {
      const hit = { bump: 'bump', set: 'set', spike: 'spike', serve: 'spike', block: 'block', dive: 'dive' }[p.act], out = smooth(0.32, 0.55, since), swung = p.act === 'spike' || p.act === 'serve';
      goal = blend(swung ? blend(POSES.spike(h), POSES.after(h), smooth(0.05, 0.22, since)) : POSES[hit](h), goal, out); sharp = p.act === 'dive' ? 16 : 48;
    } else if (p.near) { // somebody here has swung, and the host's answer is on its way
      const { kind, near } = p.near, to = kind === 'serve' ? 'spike' : kind; goal = blend(to === 'dive' ? goal : POSES[`${to}0`](h), POSES[to](h), near); sharp = 48;
    } else if (mood > 0) goal = POSES.joy(h, time); else if (mood < 0) goal = POSES.sad(h);
    this.cur = this.cur ? blend(this.cur, goal, damp(sharp, dt)) : blend(goal, goal, 0);
    const k = this.cur, joy = mood > 0 ? Math.abs(Math.sin(time * 6.2 + this.team)) * 0.3 : 0;
    const yaw = (s > 0 ? Math.PI : 0) - clamp(p.vx * s * 0.12, -0.6, 0.6) * run - this.by * 0.65; this.yaw += (yaw - this.yaw) * damp(live ? 28 : 10, dt);
    this.group.position.set(p.x, 0, p.z); this.group.rotation.y = this.yaw;
    c.body.position.y = up + joy + Math.abs(st) * 0.05 * run;
    const hip = 0.74 - k.low * 0.32;
    c.upper.position.set(0, hip, 0); c.upper.rotation.set(k.lean + 0.1 * run, k.turn, 0); c.head.rotation.set(-k.lean * 0.6 + k.look, -k.turn * 0.8, 0);
    c.m.legs.forEach((l, i) => { const m = i ? 1 : -1; l.position.y = hip; l.rotation.set(st * m * 0.75 * run + k.low * (i ? -0.7 : 0.7) + up * (i ? 1.5 : 0.7), 0, m * (0.06 + 0.1 * (1 - run) + k.low * 0.25)); });
    const main = c.arms[h < 0 ? 0 : 1], off = c.arms[h < 0 ? 1 : 0];
    for (const [a, to] of [[main, k.main], [off, k.off]]) {
      SH.set(a.s * 0.35, 0.53, 0).applyEuler(c.upper.rotation).add(c.upper.position);
      a.pos.copy(B.set(...to)).sub(SH).clampLength(0.2, 0.74).add(SH); c.limb(a, a.s * 0.7, -0.7, -0.3);
    }
  }
  dispose() { this.char.dispose(); }
}
