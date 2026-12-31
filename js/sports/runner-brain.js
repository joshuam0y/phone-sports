// A computer runner for every game that moves with runner-core.js. It knows no course: it tries out in its head what comes of
// running on, jumping now or in a moment, or waiting, and takes what brings it furthest without a fall. Pure, no DOM.
import { moveRunner, shift, DID, STATE, createRunner } from './runner-core.js';
import { clamp } from './match.js';

/** every: seconds between two thoughts. oops: how often a jump comes too late. */
export const SKILLS = { easy: { pace: 0.76, every: 0.2, oops: 0.1 }, normal: { pace: 0.87, every: 0.15, oops: 0.045 }, hard: { pace: 0.97, every: 0.1, oops: 0.012 } };
const DT = 1 / 30, LOOK = 1.2, LATER = [0, 0.12, 0.26, 0.42, 0.6, 0.8], ghost = createRunner(), INPUT = { x: 0, y: 0, hold: false, n: 0 }, S = {};

export function createBrain({ skill = 'normal', random = Math.random, lane = 0, own = null } = {}) {
  const base = SKILLS[skill] ?? SKILLS.normal, k = own ? { ...base, every: base.every * own.slow, oops: base.oops * own.late } : base; let turn = 3 + random() * 6;
  const b = { think: random() * k.every, plan: null, at: 0, n: 0, late: 0, out: { x: 0, y: 0, hold: false, n: 0 } };
  /** The middles worth running to: of the pieces ahead, as near to our own lane as they allow. */
  function aims(r, world, t) {
    const list = [], on = world.pieces[r.ground]; let low = -Infinity, high = Infinity;
    if (on) { shift(on, t, S); const half = Math.max(0, on.w / 2 - 0.45); low = on.x + S.x - half; high = on.x + S.x + half; } // never off the side of what we stand on
    for (const far of [5.5, 2.5, 8]) for (const p of world.near(r.z + far).pieces) {
      if (Math.abs(p.z - r.z - far) > p.d / 2 + (p.move?.axis === 'z' ? p.move.amp : 0) + 1.2) continue;
      shift(p, t + far / 7, S); const free = Math.max(0, p.w / 2 - 0.7), mid = p.x + S.x, x = clamp(clamp(lane * free * 0.8 + mid, mid - free, mid + free), low, high);
      if (!list.some((v) => Math.abs(v - x) < 0.7)) list.push(x);
    }
    if (!list.length) list.push(r.x); if (list.length > 4) list.length = 4;
    return list;
  }
  const steer = (r, aim, out) => { out.x = clamp((aim - r.x) * 0.55, -0.75, 0.75); };
  /** How good is it? run: seconds until it stops, jump: seconds until it jumps (or null). */
  function dream(r, world, t, aim, run, jump) {
    for (const key of STATE) ghost[key] = r[key]; ghost.did = 0; INPUT.n = ghost.seen; let time = 0, hold = 0;
    for (let i = 0; i < 62; i++) {
      time += DT; steer(ghost, aim, INPUT); INPUT.y = time <= run ? 1 : 0; if (run < 9 && time > run) INPUT.x = 0;
      if (jump !== null && time > jump && !hold) { INPUT.n++; hold = 1; } INPUT.hold = hold === 1;
      moveRunner(ghost, INPUT, world, t + time, DT);
      if (ghost.did & (DID.fall | DID.hit) || ghost.y < ghost.last - 4.5) return -100 + time;
      if (time >= LOOK && ghost.ground >= 0) break;
    }
    return ghost.ground >= 0 || ghost.y > ghost.last ? ghost.z - r.z : -50;
  }
  function choose(r, world, t) {
    const list = aims(r, world, t), try1 = (aim, run, jump, less) => { const v = dream(r, world, t, aim, run, jump) - less; if (v > best.v) best = { v, aim, run, jump }; return v; };
    let best = { v: -Infinity }; world.dry = true;
    // Most of the time the way is free: one look is enough.
    if (try1(list[0], 99, null, 0) < LOOK * 4.5) {
      for (const aim of list.slice(1)) try1(aim, 99, null, 0.1);
      if (best.v < LOOK * 4.5) for (const aim of list) { for (const j of LATER) try1(aim, 99, j, 0.35 - j * 0.2); if (best.v > LOOK * 4.5) break; }
      if (best.v < 0.5) for (const run of [0.5, 0.25, 0.1, 0]) if (try1(list[0], run, null, 0.3) > -1) break;
      if (best.v < -1) for (const j of [0, 0.15]) try1(r.x, 0, j, 0.3); // something comes round right here: over it
    }
    world.dry = false; return best;
  }
  /** What the stick and JUMP do now. t: the moment of the world. busy: somebody else thinks in this step already. */
  b.drive = (r, world, t, dt, busy = false) => {
    b.think -= dt; b.at += dt; const out = b.out; if (own && (turn -= dt) <= 0) { turn = 3 + random() * 7; lane = random() * 2 - 1; } // somewhere else on the way
    if (!b.plan || (b.think <= 0 && !busy)) {
      const was = b.plan; b.plan = choose(r, world, t); if (own && b.plan.run > 9 && b.plan.jump === null && r.ground >= 0 && random() < own.fun) { world.dry = true; if (dream(r, world, t, b.plan.aim, 99, 0) > LOOK * 4) b.plan.jump = 0; world.dry = false; } // for joy
      b.think = k.every; b.at = 0; b.thought = true;
      if (b.plan.jump !== null && b.plan.jump !== undefined && r.ground >= 0 && was?.jump == null && !r.falls && random() < k.oops) b.late = 0.3; // not quite awake
    } else b.thought = false;
    b.late = Math.max(0, b.late - dt);
    const p = b.plan; steer(r, p.aim ?? r.x, out); out.y = b.at <= p.run || p.run > 9 ? 1 : 0; if (!out.y) out.x = 0;
    if (p.jump !== null && p.jump !== undefined && b.at >= p.jump && !p.done && b.late <= 0) { p.done = true; out.n = ++b.n; b.hold = 0.45; }
    b.hold = Math.max(0, (b.hold ?? 0) - dt); out.hold = b.hold > 0 && r.ground < 0 || Boolean(p.done && b.at < 0.05); out.n = b.n;
    return out;
  };
  return b;
}

/** For towers: a computer that jumps from one floor to the next above it, seen from the front (x and y only). wait: seconds it stands after a landing. */
export const CLIMBERS = { easy: { pace: 0.8, wait: 1.1, oops: 0.14 }, normal: { pace: 0.9, wait: 0.95, oops: 0.07 }, hard: { pace: 1, wait: 0.32, oops: 0.02 } };
export function createClimber({ skill = 'normal', random = Math.random, own = null } = {}) {
  const base = CLIMBERS[skill] ?? CLIMBERS.normal, k = own ? { ...base, wait: base.wait * own.slow, oops: base.oops * own.late } : base, b = { n: 0, rest: 0, think: 0, aim: null, hold: 0, slip: 0, out: { x: 0, y: 0, hold: false, n: 0 } };
  const at = (p, t) => shift(p, t, S) && p.x + S.x;
  /** Does it come down on p (or higher), steering there from now on? */
  function lands(r, world, t, p, jump) {
    for (const key of STATE) ghost[key] = r[key]; ghost.did = 0; INPUT.n = ghost.seen + (jump ? 1 : 0); INPUT.hold = true; INPUT.y = 0; let time = 0;
    for (let i = 0; i < 48; i++) {
      time += DT; INPUT.x = clamp((at(p, t + time) - ghost.x) * 1.3, -1, 1); moveRunner(ghost, INPUT, world, t + time, DT);
      if (ghost.did & DID.land || (i > 2 && ghost.ground >= 0)) return ghost.ground === p.id || ghost.y > p.y - 0.1; if (ghost.did & DID.bounce) return ghost.y > p.y - 0.2; if (ghost.vy < 0 && ghost.y < p.y - 1.2) return false;
    }
    return false;
  }
  b.drive = (r, world, t, dt) => {
    const out = b.out, on = world.pieces[r.ground]; b.think -= dt; b.hold = Math.max(0, b.hold - dt); if (on && b.air) { b.rest = on.tile ? 0 : k.wait * (0.6 + random() * 0.8); b.aim = null; } b.air = !on; if (on) b.rest -= dt;
    if (b.think <= 0 && (!on || b.rest <= 0)) {
      b.think = 0.12; const rise = on ? 2 : r.vy > 0 ? r.vy * r.vy / 50 : 0, list = world.pieces.filter((p) => { const up = p.y - r.y; return up > (on ? 0.6 : -5) && up < rise + 0.3 && !world.gone(p, t); });
      list.sort((p, q) => q.y - p.y || Math.abs(p.x - r.x) - Math.abs(q.x - r.x)); world.dry = true; const hit = list.find((p) => lands(r, world, t, p, Boolean(on))); world.dry = false;
      b.aim = hit ?? list.sort((p, q) => Math.abs(p.x - r.x) - Math.abs(q.x - r.x))[0] ?? null;
      if (on && hit) { b.slip = random() < k.oops ? (random() < 0.5 ? -1 : 1) : 0; b.n++; b.hold = 0.5; }
    }
    if (!b.aim) out.x = 0; else { let x = at(b.aim, t); if (on && b.hold <= 0) { const mid = at(on, t), half = Math.max(0, on.w / 2 - 0.35); x = clamp(x, mid - half, mid + half); } out.x = b.slip && !on ? b.slip : clamp((x - r.x) * 1.3, -1, 1); }
    out.hold = b.hold > 0; out.n = b.n; return out;
  };
  return b;
}
