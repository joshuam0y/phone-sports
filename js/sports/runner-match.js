// What the games with the stick and JUMP share besides the moves: eight runners (people, and computers for the rest), presses from the
// phones, fixed steps, the rows of a frame and what a friend's computer needs to run its own people on (race-near.js). Pure.
import { createMatch, clamp, num, round } from './match.js';
import { STEP, STATE, DID, createRunner, moveRunner } from './runner-core.js';
import { R, nth } from './race-core.js';
export { R, nth, STEP, DID, clamp, num, round };

export const FIELD = 8;
const NAMES = ['Coral', 'Mango', 'Splash', 'Peaches', 'Neon', 'Sandy', 'Breeze', 'Kiwi'], COLORS = ['#22b8c4', '#ff9378', '#8a63d8', '#ffd08a', '#3f97dc', '#ff7fb2', '#36c9a2', '#c4b3ff'];
/** Pseudo chance from a number that both computers know. */
export const chance = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/**
 * A match with g.racers (who runs), g.runners (where they are) and g.world. The game gives:
 * step(t): one fixed step of it, at the moment t of g.clock; forward(r, t): one step of one runner alone, on a friend's computer.
 * more(r): numbers after the usual ones in a row; own(r): is this runner one a friend's computer may run on by itself.
 */
export function createRunnerMatch({ mode, players, random = Math.random }, { step, forward, more = () => [], own = () => true }) {
  const g = createMatch({ mode, players, random }, () => ({ inp: { x: 0, y: 0, hold: false, n: 0 } })), spare = COLORS.filter((c) => !g.players.some((p) => p.color === c)); let acc = 0;
  g.ticks = 0; g.world = null;
  g.racers = Array.from({ length: FIELD }, (_, i) => { const p = g.players[i], n = i - g.players.length; return p ? { i, who: i, get name() { return p.name; }, color: p.color } : { i, who: -1, name: NAMES[n], color: spare[n % spare.length] }; });
  g.runners = g.racers.map((a, i) => Object.assign(createRunner(), { i, who: a.who, out: 0, place: i + 1, done: 0, cp: -1, px: 0, py: 0, pz: 0 }));
  g.of = (r) => g.players[r.who] ?? null;
  /** A word and a shake for the phone of this runner. */
  g.feel = (r, kind, say = '') => { if (r.who >= 0) g.event('feel', say ? `${kind}|${say}` : kind, g.players[r.who].id); };
  g.put = (r, x, y, z) => Object.assign(r, { x, y, z, px: x, py: y, pz: z, vx: 0, vy: 0, vz: 0, ground: -1, last: y, coyote: 0, buffer: 0, rise: 0, stun: 0, side: 0 });
  g.start = () => { g.ticks = 0; g.clock = 0; acc = 0; for (const p of g.players) g.runners[g.players.indexOf(p)].seen = p.inp.n; };
  /** What this runner wants: from the phone, or from the computer when there is none (any more). */
  g.wish = (r, think) => {
    const p = g.of(r); if (p && g.here(p)) { if (r.auto) { r.auto = false; p.inp.n = r.seen; } return p.inp; }
    if (p && !r.auto) { r.auto = true; r.brain.n = r.seen; } return think(r);
  };
  g.move = (r, input, t) => { r.px = r.x; r.py = r.y; r.pz = r.z; moveRunner(r, input, g.world, t); return r.did; };
  g.stay = (r) => { r.px = r.x; r.py = r.y; r.pz = r.z; };
  g.update = (dt) => { acc += clamp(num(dt, 0), 0, 0.1); while (acc >= STEP - 1e-6) { acc -= STEP; g.tick(STEP); if (g.phase === 'race') g.clock = ++g.ticks * STEP; step(g.clock); } };
  g.input = (id, msg) => {
    const p = g.players.find((q) => q.id === id); if (!p || msg?.t !== 'run') return;
    p.inp.x = clamp(num(msg.x, 0), -1, 1); p.inp.y = clamp(num(msg.y, 0), -1, 1); p.inp.hold = Boolean(msg.j);
    if (Number.isInteger(msg.k) && (msg.k > p.inp.n || msg.k < p.inp.n - 3)) p.inp.n = msg.k;
  };
  /** Shoulders: friendly. push: how much of the way apart in a step. */
  g.crowd = (free, push = 0.18, flat = false) => {
    for (let i = 0; i < FIELD; i++) for (let j = i + 1; j < FIELD; j++) {
      const a = g.runners[i], b = g.runners[j]; if (!free(a) || !free(b) || Math.abs(a.y - b.y) > 1) continue;
      const dx = b.x - a.x, dz = flat ? 0 : b.z - a.z, d = Math.sqrt(dx * dx + dz * dz); if (d >= 0.62 || d < 1e-6) continue;
      const k = (0.62 - d) * push / d; a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k;
    }
  };
  g.rowOf = (r, u = 1) => [r.i, round(r.px + (r.x - r.px) * u), round(r.py + (r.y - r.py) * u), round(r.pz + (r.z - r.pz) * u), round(r.vx), round(r.vy), round(r.vz), r.ground < 0 ? 1 : 0, r.stun > 0 ? 1 : 0, r.safe > 0 ? 1 : 0, r.out > 0 ? 1 : 0, r.place, r.done ? 1 : 0, r.cp, r.who, ...more(r)];
  g.basics = () => {
    const live = g.phase === 'race', u = live ? clamp(acc / STEP, 0, 1) : 1;
    return { ...g.common(), t: live ? round(g.clock - STEP + u * STEP) : round(g.time), r: g.runners.map((r) => g.rowOf(r, u)), view: g.players.map((_, i) => i),
      own: live ? g.runners.filter((r) => r.who >= 0 && !r.auto && !r.done && g.of(r).elsewhere && own(r)).map((r) => [r.i, g.clock, r.out, r.cp, ...STATE.map((k) => r[k])]) : [],
      tiles: g.world ? [...g.world.tiles].filter(([, at]) => g.clock - at < 4).map(([id, at]) => [id, round(at)]) : [] };
  };
  g.restore = (row) => { const r = g.runners[row[0]]; r.out = row[2]; r.cp = row[3]; STATE.forEach((k, n) => { r[k] = row[4 + n]; }); g.stay(r); return r; };
  g.forward = (r, t) => { if (g.world) forward(r, t); };
  return g;
}
export const OWN = 4 + STATE.length;
