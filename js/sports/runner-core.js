// How a person runs and jumps, for every game that is played with the stick and JUMP. Pure, no DOM, a fixed step: the same
// presses give the same run on every machine and at every frame rate. x is right, y is up, z is the way ahead, in metres.
// A world is a list of pieces to stand on (createWorld) and a list of things that hit. runner-brain.js plays by the same rules.
import { clamp } from './match.js';

export const STEP = 1 / 60;
/** The feel. Up is gentle and down is quick, so a jump hangs a little and lands when you expect it. */
export const MOVE = {
  top: 7.2, start: 48, stop: 60, turn: 78,      // m/s; m/s2 on the ground: from standing, letting go, the other way
  air: 27, float: 5,                            // m/s2 in the air: steering, letting go
  jump: 10, up: 25, cut: 66, down: 36, fall: 24, // m/s up; gravity while JUMP is held, let go early, falling; fastest fall
  coyote: 0.11, buffer: 0.15,                   // seconds: a jump just after the edge, a press just before the landing
  radius: 0.34, tall: 1.5, foot: 0.16, step: 0.42, ledge: 0.75, // the body; how far a foot may stand over an edge; a step it walks up; a ledge it still climbs
};
/** With help: more time at an edge and wider feet. */
const HELP = { coyote: 0.22, foot: 0.3, magnet: 3.2, reach: 1.3 };
export const TILE = { shake: 0.55, back: 3.6 }; // seconds after the first foot: it falls, it is there again
const DEAD = 0.14, DROP = 7, TAU = Math.PI * 2;
// The last digit of a sine is not the same in every browser.
const sin = (v) => Math.round(Math.sin(v) * 1e8) / 1e8, cos = (v) => Math.round(Math.cos(v) * 1e8) / 1e8;
export const DID = { jump: 1, land: 2, bounce: 4, hit: 8, fall: 16, tile: 32 }; // what happened in a step, r.did

/**
 * pieces: [{ x, y, z, w, d, h, move, belt, pad, tile }]: the middle of the top, how wide, deep and thick.
 *   move: { axis: 'x'|'y'|'z', amp, period, phase }, belt: m/s ahead (or back), pad: m/s up, tile: falls a moment after somebody stood on it, pass: you come up through it from below.
 * hits: [{ kind: 'bar', x, y, z, len, speed, phase, arms }] turns round, or [{ kind: 'hammer', x, y, z, len, size, swing, period, phase }] hangs from x, y, z.
 */
export function createWorld({ pieces, hits = [], sea = -8 }) {
  const CELL = 8, cells = new Map(), put = (list, item, from, to) => { for (let c = Math.floor(from / CELL); c <= Math.floor(to / CELL); c++) { if (!cells.has(c)) cells.set(c, { pieces: [], hits: [] }); cells.get(c)[list].push(item); } };
  pieces.forEach((p, i) => { p.id = i; p.h ??= 0.6; const far = p.d / 2 + 1 + (p.move?.axis === 'z' ? p.move.amp : 0); put('pieces', p, p.z - far, p.z + far); });
  hits.forEach((h, i) => { h.id = i; const far = (h.kind === 'bar' ? h.len : h.size) + 1; put('hits', h, h.z - far, h.z + far); });
  const NONE = { pieces: [], hits: [] };
  const w = {
    pieces, hits, sea,
    tiles: new Map(), // id -> when somebody stood on it
    dry: false,       // a computer runner only thinks: nothing falls
    near: (z) => cells.get(Math.floor(z / CELL)) ?? NONE,
    gone(p, t) { if (!p.tile) return false; const at = w.tiles.get(p.id); return at !== undefined && t - at > TILE.shake && t - at < TILE.back; },
    /** The floor under a place, or null. */
    under(x, z, y, t, foot = MOVE.foot) {
      let best = null, top = -Infinity;
      for (const p of w.near(z).pieces) { if (w.gone(p, t)) continue; shift(p, t, A); if (Math.abs(x - p.x - A.x) > p.w / 2 + foot || Math.abs(z - p.z - A.z) > p.d / 2 + foot) continue; const h = p.y + A.y; if (h <= y + 0.01 && h > top) { top = h; best = p; } }
      return best && { p: best, y: top };
    },
  };
  return w;
}
const A = { x: 0, y: 0, z: 0 }, B = { x: 0, y: 0, z: 0 };
/** Where a moving piece is, away from its own place. */
export function shift(p, t, out = { x: 0, y: 0, z: 0 }) { out.x = out.y = out.z = 0; if (p.move) out[p.move.axis] = p.move.amp * sin(TAU * (t / p.move.period + p.move.phase)); return out; }
export const barAngle = (h, t) => h.phase + h.speed * t;
export function hammerAt(h, t, out = {}) { const a = h.swing * sin(TAU * (t / h.period + h.phase)); out.a = a; out.x = h.x + h.len * sin(a); out.y = h.y - h.len * cos(a); out.z = h.z; return out; }

export const createRunner = (x = 0, y = 0, z = 0) => ({ x, y, z, vx: 0, vy: 0, vz: 0, ground: -1, coyote: 0, buffer: 0, held: 0, rise: 0, stun: 0, safe: 0, last: y, side: 0, did: 0, help: 0, pace: 1, seen: 0 });
/** What of a runner has to be known to go on from there, as plain numbers. */
export const STATE = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'ground', 'coyote', 'buffer', 'held', 'rise', 'stun', 'safe', 'last', 'side', 'help', 'pace', 'seen'];

const H = {};
/** Does this thing touch the runner? Then where it throws them: {x, z}. */
function touch(h, r, t) {
  if (h.kind === 'bar') {
    if (r.y > h.y + 0.22 || r.y + MOVE.tall < h.y - 0.2) return null;
    const a = barAngle(h, t), c = cos(a), s = sin(a), dx = r.x - h.x, dz = r.z - h.z, along = dx * c + dz * s, off = -dx * s + dz * c;
    if (Math.abs(off) > 0.42 || Math.abs(along) > h.len || along < (h.arms === 1 ? 0 : -h.len)) return null;
    const way = Math.sign(h.speed) * Math.sign(along || 1); return { x: -s * way, z: c * way };
  }
  hammerAt(h, t, H); const dy = clamp(H.y, r.y + 0.3, r.y + 1.2) - H.y, dx = r.x - H.x, dz = r.z - H.z, reach = h.size + 0.3;
  if (dx * dx + dy * dy + dz * dz > reach * reach) return null;
  const now = H.x; hammerAt(h, t - STEP, H); return { x: Math.sign(now - H.x) || 1, z: -0.25 };
}

/**
 * One step, to the moment t. input: { x, y, hold, n }: the stick (right, ahead), is JUMP down, how often it was pressed so far.
 * Changes r; r.did says what happened. A fall is only told: the game decides what comes after it.
 */
export function moveRunner(r, input, world, t, dt = STEP) {
  r.did = 0; r.stun = Math.max(0, r.stun - dt); r.safe = Math.max(0, r.safe - dt); r.coyote = Math.max(0, r.coyote - dt); r.buffer = Math.max(0, r.buffer - dt);
  let x = clamp(input.x || 0, -1, 1), z = clamp(input.y || 0, -1, 1); const size = Math.sqrt(x * x + z * z);
  if (size < DEAD || r.stun > 0) x = z = 0; else if (size > 1) { x /= size; z /= size; }
  if (input.n !== r.seen) { r.seen = input.n; r.buffer = MOVE.buffer; }
  const wide = r.help ? HELP.foot : MOVE.foot; let on = r.ground >= 0 ? world.pieces[r.ground] : null, cx = 0, cz = 0;
  // the floor takes you along
  if (on) {
    if (on.move) { shift(on, t, A); shift(on, t - dt, B); cx = (A.x - B.x) / dt; cz = (A.z - B.z) / dt; r.y = on.y + A.y; }
    if (on.belt) cz += on.belt;
  }
  // running
  const top = MOVE.top * r.pace, wx = x * top, wz = z * top, dvx = wx - r.vx, dvz = wz - r.vz, dv = Math.sqrt(dvx * dvx + dvz * dvz), go = x || z;
  const rate = r.stun > 0 ? 3 : on ? (!go ? MOVE.stop : r.vx * wx + r.vz * wz < 0 ? MOVE.turn : MOVE.start) : go ? MOVE.air : MOVE.float, part = dv > 0 ? Math.min(1, rate * dt / dv) : 0;
  r.vx += dvx * part; r.vz += dvz * part;
  // the second helper: it jumps for you where the floor ends
  if (r.help > 1 && on && z > 0.3 && r.buffer <= 0 && !world.under(r.x, r.z + 0.4 + r.vz * 0.07, r.y + MOVE.step, t, 0) && ahead(world, r, t)) r.buffer = 0.05, r.rise = 2;
  // jumping
  r.held = input.hold ? 1 : 0;
  if (r.buffer > 0 && (on || r.coyote > 0) && r.stun <= 0) {
    r.vy = MOVE.jump; r.vx += cx; r.vz += cz; if (on?.move?.axis === 'y') r.vy += Math.max(0, (A.y - B.y) / dt);
    on = null; r.ground = -1; r.coyote = r.buffer = 0; r.rise = r.rise === 2 ? 2 : 1; r.did |= DID.jump; cx = cz = 0;
  }
  const was = r.y;
  if (!on) {
    if (r.vy <= 0) r.rise = 0;
    r.vy = Math.max(-MOVE.fall, r.vy - (r.vy > 0 ? (r.rise === 1 && !r.held ? MOVE.cut : MOVE.up) : MOVE.down) * dt); r.y += r.vy * dt;
    if (r.help) magnet(world, r, t, dt, z);
  }
  let nx = r.x + (r.vx + cx) * dt; const nz = r.z + (r.vz + cz) * dt;
  // help at the sides: you stop at the edge, unless you really want to go there
  r.side = Math.abs(x) > 0.85 && Math.abs(z) < 0.5 ? r.side + dt : 0;
  if (r.help && on && r.side < 0.35 && !world.under(nx, nz, r.y + MOVE.step, t, -0.12) && world.under(r.x, nz, r.y + MOVE.step, t, -0.12)) { nx = r.x + cx * dt; r.vx = 0; }
  r.x = nx; r.z = nz;
  // walls, and ledges that were nearly high enough
  const near = world.near(r.z); let best = null, high = -Infinity;
  for (const p of near.pieces) {
    if (world.gone(p, t)) continue; shift(p, t, A);
    const dx = r.x - p.x - A.x, dz = r.z - p.z - A.z, hy = p.y + A.y, ox = p.w / 2 - Math.abs(dx), oz = p.d / 2 - Math.abs(dz);
    if (ox < -MOVE.radius || oz < -MOVE.radius) continue;
    if (r.y < hy - MOVE.step && r.y + MOVE.tall > hy - p.h) {
      if (p.pass) continue; // you jump up through it
      if (r.y > hy - MOVE.ledge && r.vy < 5 && z * -dz + x * -dx > 0) { r.y = hy; r.vy = 0; best = p; high = hy; continue; }
      if (r.vy > 0 && r.y + MOVE.tall - (hy - p.h) < 0.35 && ox > 0 && oz > 0) { r.y = hy - p.h - MOVE.tall; r.vy = 0; continue; }
      if (ox < oz) { r.x += (ox + MOVE.radius) * (dx < 0 ? -1 : 1); if (r.vx * dx < 0) r.vx = 0; } else { r.z += (oz + MOVE.radius) * (dz < 0 ? -1 : 1); if (r.vz * dz < 0) r.vz = 0; }
      continue;
    }
    // floors: from above, or a small step up
    if (ox < -wide || oz < -wide || r.vy > 0 || hy < high) continue;
    if (r.y <= hy + (on ? 0.3 : 0) && r.y >= hy - MOVE.step) { best = p; high = hy; }
  }
  if (best && r.vy <= 0) {
    if (!on && (was > high + 0.02 || r.vy < -1)) r.did |= DID.land;
    r.y = high; r.last = high; r.rise = 0; r.ground = best.id; r.coyote = r.help ? HELP.coyote : MOVE.coyote; r.vy = 0;
    if (on === null) { shift(best, t, A); shift(best, t - dt, B); if (best.move) { r.vx -= (A.x - B.x) / dt; r.vz -= (A.z - B.z) / dt; } }
    if (best.pad) { r.vy = best.pad; r.ground = -1; r.coyote = 0; r.rise = 2; r.did |= DID.bounce; }
    if (best.tile && !world.dry && !(t - (world.tiles.get(best.id) ?? -Infinity) < TILE.back)) { world.tiles.set(best.id, t); r.did |= DID.tile; }
  } else if (on) { r.ground = -1; r.vx += cx; r.vz += cz; } // over the edge
  if (r.safe <= 0) for (const h of near.hits) {
    const way = touch(h, r, t); if (!way) continue;
    const soft = r.help ? 0.5 : 1; r.vx = way.x * 8.5 * soft; r.vz = way.z * 8.5 * soft; r.vy = 5.5 * (r.help ? 0.7 : 1); r.stun = 0.5 * soft; r.safe = 0.9; r.ground = -1; r.coyote = 0; r.rise = 2; r.did |= DID.hit; break;
  }
  if (r.y < world.sea || r.y < r.last - DROP) r.did |= DID.fall;
}
/** Is there something to land on ahead? */
function ahead(world, r, t) { for (let far = 1.2; far < 5; far += 0.6) if (world.under(r.x, r.z + far, r.y + 1.6, t + far / MOVE.top)) return true; return false; }
/** A little pull toward the piece you are about to miss at the side. */
function magnet(world, r, t, dt, z) {
  if (r.vy > 2) return;
  for (const far of [0.4, 1.6]) {
    if (world.under(r.x, r.z + far * Math.sign(z || 1), r.y + 0.3, t, 0)) return;
    for (const p of world.near(r.z + far).pieces) { shift(p, t, A); const dx = p.x + A.x - r.x, off = Math.abs(dx) - p.w / 2, dz = Math.abs(p.z + A.z - r.z) - p.d / 2; if (off > 0 && off < HELP.reach && dz < 1.6 && p.y + A.y < r.y + 0.5 && p.y + A.y > r.y - 4) { r.x += Math.sign(dx) * Math.min(off + 0.2, HELP.magnet * dt); return; } }
  }
}
