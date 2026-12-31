// The side-scroller: one to eight people run through one level together, from left to right. Pure, no DOM. The moves are in runner-core.js,
// the levels in dash-levels.js. Coins and time count for everybody, and each person has their own coins as well. Who falls down or is left
// behind comes back in a bubble next to whoever is in front. Everything happens in fixed steps, so the frame rate changes nothing.
import { createMatch, clamp, num, round } from './match.js';
import { STEP, STATE, DID, createRunner, moveRunner } from './runner-core.js';
import { LEVELS, levelOf, worldOf } from './dash-levels.js';
import { clockText } from '../clock.js';
import { add, got, tallies } from '../tally.js';

export const MODES = LEVELS.map(({ id, name }) => ({ id, name }));
export const TIMES = { INTRO: 1.6, COUNT: 3, BUBBLE: 1.1, FLOAT: 3, LAST: 25, CAP: 300 }; // seconds; LAST: after the first one is home
/** The picture: so far the first one may be ahead of its middle, and so far behind it somebody is picked up. */
export const VIEW = { lead: 5, back: 12.5 };
/** What a row of the frame says about a runner; the first fourteen are those of the obstacle race, so race-near.js can run it on. */
export const R = { x: 1, y: 2, z: 3, vx: 4, vy: 5, vz: 6, air: 7, stun: 8, safe: 9, out: 10, place: 11, done: 12, cp: 13, coins: 14 };
const SHY = 0.85, TALL = 0.95, PACK = 16, WORDS = 10; // a creature: how close it is touched, how high it is; coins in one number, how many numbers
export const laneOf = (i) => ((i * 3) % 8 - 3.5) * 0.3;
const TAU = Math.PI * 2;
/** Where a creature is on its walk. */
export const walkAt = (w, t) => w.z + w.amp * Math.round(Math.sin(TAU * (t / w.period + w.phase)) * 1e6) / 1e6;
export const BOUNCE = 64; // r.did: jumped on a creature

/** One step of one body: the moves of every running game, and the creatures. The stick to the right is the way ahead. */
export function stepBody(r, input, world, level, t) {
  const x = r.x, wall = r.ground >= 0 && input.x > 0.4 && r.vz < 0.6;
  r.push = wall ? (r.push ?? 0) + STEP : 0; if (level.easy && r.push > 0.4) { r.push = 0; r.buffer = 0.05; r.rise = 2; } // against a step it does not know how to climb: up it goes
  moveRunner(r, { x: 0, y: input.x, hold: input.hold, n: input.n }, world, t); r.x = x; r.vx = 0;
  for (const w of level.walkers) {
    const dz = r.z - walkAt(w, t); if (Math.abs(dz) > SHY || r.y > w.y + TALL || r.y + 1.4 < w.y) continue;
    if (r.vy < 0 && r.y > w.y + 0.3) { r.vy = r.held ? 11.5 : 9; r.rise = 2; r.ground = -1; r.coyote = r.buffer = 0; r.y = w.y + TALL; r.safe = Math.max(r.safe, 0.3); r.did |= BOUNCE; }
    else if (r.safe <= 0 && r.vy <= 0.01) { r.vz = Math.sign(dz || -1) * 5; r.vy = 5; r.stun = 0.3; r.safe = 1.3; r.ground = -1; r.coyote = 0; r.rise = 2; r.did |= DID.hit; }
  }
}

export function createDash({ mode, players, random = Math.random }) {
  const level = levelOf(mode), g = createMatch({ mode: level.id, players, random }, () => ({ inp: { x: 0, hold: false, n: 0 }, coins: 0 })), world = worldOf(level);
  g.level = level; g.world = world; g.left = -1; g.ticks = 0; g.taken = new Set(); g.focus = 0; g.show = (n) => `${n} coins`; let acc = 0, said = 0, home = 0;
  const born = (i, z) => Object.assign(createRunner(laneOf(i), 0, z), { i, help: 1, cp: -1, out: 0, falls: 0, place: 1, done: 0, push: 0, px: laneOf(i), py: 0, pz: z });
  g.runners = g.players.map((_, i) => born(i, 1.5 - i * 0.9));
  const feel = (r, kind, say = '') => g.event('feel', say ? `${kind}|${say}` : kind, g.players[r.i].id), here = (r) => g.here(g.players[r.i]);
  /** The one in front who stands or runs, not in a bubble. */
  g.front = (but = null) => g.runners.reduce((a, r) => (r !== but && !r.out && !r.done && here(r) && (!a || r.z > a.z) ? r : a), null);
  function lift(r, why) { // into the bubble
    r.out = STEP; r.vx = r.vz = r.vy = 0; r.stun = 0; r.ground = -1; g.event(why, '', r.i);
  }
  function float(r) {
    const lead = g.front(r), c = level.checks[r.cp], to = lead ? [Math.max(lead.y, lead.last) + 2.6, lead.z - 1.2] /* not down with them when they fall */ : c ? [c.y + 1.5, c.z] : [1.5, 0], k = 1 - Math.exp(-STEP * 5); r.out += STEP;
    r.y += (to[0] - r.y) * k; r.z += (to[1] - r.z) * k;
    const near = Math.abs(to[1] - r.z) < 1.5, floor = world.under(0, r.z, r.y + 0.2, g.clock, -0.4), safe = floor && !floor.p.tile && !floor.p.move && r.y - floor.y < 6;
    const wants = g.players[r.i].inp.n !== r.seen || r.out > TIMES.FLOAT || !lead; if (r.out < TIMES.BUBBLE) r.seen = g.players[r.i].inp.n;
    if (r.out < TIMES.BUBBLE || !near || !wants || !safe) return;
    r.out = 0; r.seen = g.players[r.i].inp.n; r.safe = 1.6; r.last = floor.y; r.vy = 0; r.rise = r.coyote = r.buffer = 0; g.event('pop', '', r.i);
  }
  const NONE = { x: 0, hold: false, n: 0 };
  /** One runner, one step. alone: on a friend's computer, only what it can know. */
  function stepOne(r, t, alone = false) {
    r.px = r.x; r.py = r.y; r.pz = r.z; const p = g.players[r.i];
    if (r.out > 0) { if (!alone) float(r); return; }
    if (r.done) NONE.n = r.seen; stepBody(r, r.done ? NONE : p.inp, world, level, t); r.z = Math.max(r.z, -7); const did = r.did;
    if (did & DID.fall) { if (alone) { r.out = STEP; return; } r.falls++; add(p, 'falls'); feel(r, 'bad', 'Splash!'); if (r.falls >= 2) r.help = 2; if (r.falls >= 4 && !g.front(r)) { r.cp = Math.min(r.cp + 1, level.checks.length - 1); r.falls = 0; } lift(r, 'splash'); return; }
    if (alone) return;
    if (did & DID.jump) { g.event('jump', '', r.i); add(p, 'jumps'); }
    if (did & DID.bounce) { g.event('bounce', '', r.i); feel(r, 'good'); }
    if (did & BOUNCE) { g.event('boing', '', r.i); feel(r, 'good', 'Boing!'); add(p, 'bounces'); }
    if (did & DID.hit) { g.event('hit', '', r.i); feel(r, 'bad', 'Jump on it!'); }
    level.coins.forEach((c, n) => { if (!g.taken.has(n) && Math.abs(c.z - r.z) < 0.75 && c.y > r.y - 0.3 && c.y < r.y + 1.9) { g.taken.add(n); p.coins++; g.event('coin', '', r.i); } });
    const next = level.checks[r.cp + 1]; if (next && r.ground >= 0 && r.z >= next.z) { const first = g.runners.every((q) => q.cp <= r.cp); r.cp++; r.falls = 0; r.help = 1; if (first) g.event('check', '', r.i); }
    if (!r.done && r.z >= level.flag) { r.done = round(g.clock); home++; if (g.left < 0) g.left = TIMES.LAST; g.event('home', '', r.i); feel(r, 'good', 'You made it!'); }
  }
  /** The middle of the shared picture, and who is too far behind it. */
  function together(dt) {
    const up = g.runners.filter((r) => here(r) && !r.out && !r.done); if (!up.length) { const lone = g.runners.find((r) => here(r) && !r.done); if (lone) g.focus += (lone.z - g.focus) * (1 - Math.exp(-dt * 4)); return; }
    const front = Math.max(...up.map((r) => r.z)), mean = up.reduce((a, r) => a + r.z, 0) / up.length;
    g.focus += (Math.max(front - VIEW.lead, mean) + 1.5 - g.focus) * (1 - Math.exp(-dt * 4));
    for (const r of up) if (r.z < front - VIEW.lead - VIEW.back) lift(r, 'behind');
  }
  function step() {
    g.tick(STEP); g.ticks++;
    if (g.phase === 'intro') {
      const n = Math.ceil(TIMES.INTRO + TIMES.COUNT - g.time); if (n <= 3 && n > 0 && n !== said) { said = n; g.event('count'); }
      if (g.time >= TIMES.INTRO + TIMES.COUNT) { g.go('race'); g.clock = 0; g.ticks = 0; g.event('go'); for (const r of g.runners) r.seen = g.players[r.i].inp.n; }
      return;
    }
    if (g.phase !== 'race') return;
    const t = g.clock = g.ticks * STEP; for (const r of g.runners) if (here(r)) stepOne(r, t);
    [...g.runners].sort((a, b) => g.players[b.i].coins - g.players[a.i].coins || a.i - b.i).forEach((r, n) => { r.place = n + 1; });
    together(STEP); if (g.left >= 0) g.left = Math.max(0, g.left - STEP);
    if (g.runners.some((r) => !r.done && here(r))) g.rest = undefined; else g.rest = (g.rest ?? 2.6) - STEP;
    if (g.left === 0 || g.rest <= 0 || t >= TIMES.CAP) { g.go('over'); g.event('over'); }
  }
  g.update = (dt) => { acc += clamp(num(dt, 0), 0, 0.1); while (acc >= STEP - 1e-6) { acc -= STEP; step(); } };
  /** From a phone: the stick, is JUMP down, and how often it was pressed. */
  g.input = (id, msg) => {
    const p = g.players.find((q) => q.id === id); if (!p || msg?.t !== 'run') return;
    p.inp.x = clamp(num(msg.x, 0), -1, 1); p.inp.hold = Boolean(msg.j); if (Number.isInteger(msg.k) && (msg.k > p.inp.n || msg.k < p.inp.n - 3)) p.inp.n = msg.k; // it may arrive late or twice; a phone that starts again counts from nothing
  };
  /** Somebody new comes in at once, in a bubble. */
  g.join = (p) => { if (g.phase === 'over' || g.players.length >= 8) return null; g.add(p); const i = g.players.length - 1, r = born(i, g.phase === 'intro' ? 1.5 - i * 0.9 : g.focus); r.place = i + 1; r.cp = Math.max(-1, ...g.runners.map((q) => q.cp)); g.runners.push(r); if (g.phase === 'race') { r.y = (g.front()?.y ?? 0) + 3; lift(r, 'behind'); } return true; };
  g.rowOf = (r, u = 1) => [r.i, round(r.px + (r.x - r.px) * u), round(r.py + (r.y - r.py) * u), round(r.pz + (r.z - r.pz) * u), 0, round(r.vy), round(r.vz), r.ground < 0 ? 1 : 0, r.stun > 0 ? 1 : 0, r.safe > 0 ? 1 : 0, r.out > 0 ? 1 : 0, r.place, r.done ? 1 : 0, r.cp, g.players[r.i].coins];
  g.ownOf = (r) => [r.i, g.clock, r.out, r.cp, ...STATE.map((k) => r[k])];
  g.frame = () => {
    const u = g.phase === 'race' ? clamp(acc / STEP, 0, 1) : 1, bits = Array(WORDS).fill(0); for (const n of g.taken) bits[Math.floor(n / PACK)] += 2 ** (n % PACK);
    return {
      ...g.common(), t: g.phase === 'intro' ? round(g.time - TIMES.INTRO - TIMES.COUNT) : round(g.clock - STEP + u * STEP), count: g.phase === 'intro' ? clamp(Math.ceil(TIMES.INTRO + TIMES.COUNT - g.time), 0, 4) : 0,
      left: g.left >= 0 && g.phase === 'race' ? round(g.left) : -1, focus: round(g.focus), coins: bits, r: g.runners.map((r) => g.rowOf(r, u)),
      own: g.phase === 'race' ? g.runners.filter((r) => g.players[r.i].elsewhere && !r.out && !r.done && here(r)).map(g.ownOf) : [], tiles: [...world.tiles].filter(([, at]) => g.clock - at < 4).map(([id, at]) => [id, round(at)]),
    };
  };
  // For a friend's computer, which runs its own people on (race-near.js).
  g.restore = (row) => { const r = g.runners[row[0]]; r.out = row[2]; r.cp = row[3]; STATE.forEach((k, n) => { r[k] = row[4 + n]; }); r.px = r.x; r.py = r.y; r.pz = r.z; return r; };
  g.forward = (r, t) => stepOne(r, t, true);
  g.result = () => {
    if (g.phase !== 'over') return null;
    const sum = `${g.taken.size} of ${level.coins.length} coins`, far = Math.round(clamp(Math.max(0, ...g.runners.map((r) => r.z)) / level.flag, 0, 1) * 100), last = Math.max(0, ...g.runners.map((r) => r.done)), top = Math.max(...g.players.map((p) => p.coins));
    return { headline: true, title: home ? `You made it! ${clockText(last)}, ${sum}` : `You made it ${far}% of the way! ${sum}`, rows: [...g.players].sort((a, b) => b.coins - a.coins).map((p) => ({ name: p.name, text: p.coins === 1 ? '1 coin' : `${p.coins} coins`, winner: p.coins === top && top > 0 })) };
  };
  g.soloScore = () => g.players[0].coins;
  g.stats = () => tallies(g.players, [['Coins', (p) => String(p.coins)], ['Jumps', 'jumps'], ['Bounces', (p) => String(got(p, 'bounces'))], ['Falls', (p) => String(got(p, 'falls'))], ['Time', (p) => { const r = g.runners[g.players.indexOf(p)]; return r?.done ? clockText(r.done) : ''; }]]);
  return g;
}
export const isTaken = (bits, n) => Math.floor((bits[Math.floor(n / PACK)] ?? 0) / 2 ** (n % PACK)) % 2 === 1;
export const ROOM = PACK * WORDS;
