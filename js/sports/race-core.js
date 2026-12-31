// The obstacle race: up to eight people and computers on one course, first to the flag. Pure, no DOM. The moves are in runner-core.js,
// the course in race-courses.js, the computers in runner-brain.js. Everything happens in fixed steps, so the frame rate changes nothing.
import { skillsFor, runnerOf, paceNow } from './rivals.js';
import { createMatch, clamp, num, round, GRACE } from './match.js';
import { STEP, STATE, DID, createRunner, moveRunner } from './runner-core.js';
import { courseOf, worldOf } from './race-courses.js';
import { createBrain, SKILLS } from './runner-brain.js';
import { clockText } from '../clock.js';
import { add, got, tallies } from '../tally.js';

export const MODES = [{ id: 'pier', name: 'Sunset Pier' }, { id: 'night', name: 'Midnight Marina' }];
export const TIMES = { INTRO: 2.2, COUNT: 3, OUT: 1, LAST: 30, CAP: 180 }; // seconds; LAST: after the first person is home
export const FIELD = 8, WIDE = 0.62; // runners; metres between two of them when they touch
export const nth = (n) => `${n}${['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? 'th'}`;
const NAMES = ['Coral', 'Mango', 'Splash', 'Peaches', 'Neon', 'Sandy', 'Breeze', 'Kiwi'], COLORS = ['#22b8c4', '#ff9378', '#8a63d8', '#ffd08a', '#3f97dc', '#ff7fb2', '#36c9a2', '#c4b3ff'];
/** What a row of the frame says about a runner. */
export const R = { x: 1, y: 2, z: 3, vx: 4, vy: 5, vz: 6, air: 7, stun: 8, safe: 9, out: 10, place: 11, done: 12, cp: 13, who: 14 };

export function createRace({ mode, players, level = 'normal', random = Math.random }) {
  const course = courseOf(mode), g = createMatch({ mode: course.id, players, random }, () => ({ inp: { x: 0, y: 0, hold: false, n: 0 } })), world = worldOf(course);
  const hand = course.help === true ? 1 : 0; // of the edges, for people
  g.lowIsBest = true; g.course = course; g.world = world; g.left = -1; g.show = (s) => clockText(s); g.ticks = 0; let acc = 0, steps = 0, order = [];
  const skill = SKILLS[level] ? level : 'normal';
  const spare = COLORS.filter((c) => !g.players.some((p) => p.color === c));
  g.racers = Array.from({ length: FIELD }, (_, i) => { const p = g.players[i], n = i - g.players.length; return p ? { i, who: i, get name() { return p.name; }, color: p.color } : { i, who: -1, name: NAMES[n], color: spare[n % spare.length] }; });
  const skills = skillsFor(FIELD - g.players.length, random);
  g.runners = g.racers.map((a, i) => {
    const r = createRunner((i % 4 - 1.5) * 2.2, 0, i < 4 ? 0 : -2.6); // people stand in front
    const own = runnerOf(a.who < 0 ? skills[i - g.players.length] : 0.5, random);
    return Object.assign(r, { own, i, who: a.who, help: a.who >= 0 ? hand : 0, pace: a.who >= 0 ? 1 : SKILLS[skill].pace * own.pace, cp: -1, out: 0, falls: 0, place: i + 1, done: 0, brain: createBrain({ skill, random, lane: random() * 2 - 1, own }), px: r.x, py: r.y, pz: r.z });
  });
  const feel = (r, kind, say = '') => { if (r.who >= 0) g.event('feel', say ? `${kind}|${say}` : kind, g.players[r.who].id); };
  const spot = (r) => { const c = course.checks[r.cp]; return c ? [c.x + (r.i % 4 - 1.5) * 0.9, c.y + 0.6, c.z] : [(r.i % 4 - 1.5) * 2.2, 0.6, 0]; };
  function back(r) { // at the last flag again
    const [x, y, z] = spot(r); Object.assign(r, { x, y, z, vx: 0, vy: 0, vz: 0, ground: -1, stun: 0, safe: 1.4, last: y - 0.6, coyote: 0, buffer: 0, rise: 0, out: 0 }); r.brain.plan = null;
  }
  const IDLE = { x: 0, y: 0, hold: false, n: 0 };
  function control(r, t) {
    const p = g.players[r.who];
    if (r.done) { IDLE.n = r.seen; return IDLE; }
    if (p && g.here(p)) return p.inp;
    if (p && !r.auto) { r.auto = true; r.brain.n = r.seen; } // their phone is gone for good: a computer runs on for them
    if (r.who < 0) r.pace = SKILLS[skill].pace * paceNow(r.own, t);
    const out = r.brain.drive(r, world, t, STEP, g.thinking); if (r.brain.thought) g.thinking = true; return out;
  }
  const own = (r) => r.who >= 0 && g.here(g.players[r.who]) && r.auto ? (r.auto = false, g.players[r.who].inp.n = r.seen) : 0;
  /** One runner, one step. alone: on a friend's computer, only what it can know. */
  function stepOne(r, t, alone = false) {
    r.px = r.x; r.py = r.y; r.pz = r.z;
    if (r.out > 0) { r.out -= STEP; if (r.out <= 0) back(r); r.px = r.x; r.py = r.y; r.pz = r.z; return; }
    own(r); moveRunner(r, alone ? g.players[r.who].inp : control(r, t), world, t); const did = r.did;
    if (did & DID.fall) { r.out = TIMES.OUT; r.vx = r.vz = 0; if (!alone) { r.falls++; if (r.who >= 0) { add(g.players[r.who], 'falls'); if (course.help) r.help = r.falls >= 2 ? 2 : hand; } g.event('splash', '', r.i); feel(r, 'bad', 'Splash!'); if (r.falls >= 4) { r.cp = Math.min(r.cp + 1, course.checks.length - 1); r.falls = 0; } } }
    if (alone) return;
    if (did & DID.jump) { g.event('jump', '', r.i); add(g.players[r.who], 'jumps'); }
    if (did & DID.bounce) { g.event('bounce', '', r.i); feel(r, 'good'); }
    if (did & DID.hit) { g.event('hit', '', r.i); feel(r, 'bad', 'Bonk!'); add(g.players[r.who], 'hits'); }
    if (did & DID.land && r.who >= 0) g.event('land', '', r.i);
    const next = course.checks[r.cp + 1];
    if (next && r.ground >= 0 && r.z >= next.z) { r.cp++; r.falls = 0; if (course.help && r.who >= 0) r.help = hand; if (r.who >= 0) { g.event('check', '', r.i); feel(r, 'good', 'Checkpoint!'); } }
    if (!r.done && r.z >= course.flag) {
      r.done = round(g.clock); order.push(r); r.place = order.length; g.event('home', '', r.i); feel(r, 'good', `${nth(r.place)} place!`);
      if (r.who >= 0) { if (g.left < 0) g.left = TIMES.LAST; if (r.place === 1) add(g.players[r.who], 'first'); }
    }
  }
  function crowd() { // friendly shoulders
    for (let i = 0; i < FIELD; i++) for (let j = i + 1; j < FIELD; j++) {
      const a = g.runners[i], b = g.runners[j]; if (a.out > 0 || b.out > 0 || a.done || b.done || a.safe > 0 || b.safe > 0 || Math.abs(a.y - b.y) > 1) continue;
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.sqrt(dx * dx + dz * dz); if (d >= WIDE || d < 1e-6) continue;
      const push = (WIDE - d) * 0.18 / d; a.x -= dx * push; a.z -= dz * push * 0.4; b.x += dx * push; b.z += dz * push * 0.4;
    }
  }
  function places() {
    const list = g.runners.filter((r) => !r.done).sort((a, b) => b.z - a.z || a.i - b.i); list.forEach((r, k) => { r.place = order.length + k + 1; });
  }
  function step() {
    g.tick(STEP); g.ticks++;
    if (g.phase === 'intro') { // look at it, then three, two, one
      const n = Math.ceil(TIMES.INTRO + TIMES.COUNT - g.time); if (n <= 3 && n > 0 && n !== steps) { steps = n; g.event('count', '', null); }
      if (g.time >= TIMES.INTRO + TIMES.COUNT) { g.go('race'); g.clock = 0; g.ticks = 0; g.event('go', '', null); for (const p of g.players) g.runners[g.players.indexOf(p)].seen = p.inp.n; }
      return;
    }
    if (g.phase !== 'race') return;
    const t = g.clock = g.ticks * STEP; g.thinking = false;
    for (const r of g.runners) stepOne(r, t);
    crowd(); places();
    if (g.left >= 0) g.left = Math.max(0, g.left - STEP);
    const out = g.runners.filter((r) => r.who >= 0 && !r.done && g.here(g.players[r.who]));
    if (!out.length) g.rest = (g.rest ?? 2.4) - STEP; else if (g.rest !== undefined) g.rest = undefined;
    if (g.left === 0 || g.rest <= 0 || t >= TIMES.CAP) { g.go('over'); g.event('over', '', null); }
  }
  g.update = (dt) => { acc += clamp(num(dt, 0), 0, 0.1); while (acc >= STEP - 1e-6) { acc -= STEP; step(); } };
  /** From a phone: the stick, is JUMP down, and how often it was pressed. */
  g.input = (id, msg) => {
    const p = g.players.find((q) => q.id === id); if (!p || msg?.t !== 'run') return;
    p.inp.x = clamp(num(msg.x, 0), -1, 1); p.inp.y = clamp(num(msg.y, 0), -1, 1); p.inp.hold = Boolean(msg.j);
    if (Number.isInteger(msg.k) && (msg.k > p.inp.n || msg.k < p.inp.n - 3)) p.inp.n = msg.k; // it may arrive late or twice; a phone that starts again counts from nothing
  };
  g.rowOf = (r, u = 1) => [r.i, round(r.px + (r.x - r.px) * u), round(r.py + (r.y - r.py) * u), round(r.pz + (r.z - r.pz) * u), round(r.vx), round(r.vy), round(r.vz), r.ground < 0 ? 1 : 0, r.stun > 0 ? 1 : 0, r.safe > 0 ? 1 : 0, r.out > 0 ? 1 : 0, r.place, r.done ? 1 : 0, r.cp, r.who];
  g.ownOf = (r) => [r.i, g.clock, r.out, r.cp, ...STATE.map((k) => r[k])];
  g.frame = () => {
    const u = g.phase === 'race' ? clamp(acc / STEP, 0, 1) : 1;
    return {
      ...g.common(), t: g.phase === 'intro' ? round(g.time - TIMES.INTRO - TIMES.COUNT) : round(g.clock - STEP + u * STEP), count: g.phase === 'intro' ? clamp(Math.ceil(TIMES.INTRO + TIMES.COUNT - g.time), 0, 4) : 0, left: g.left >= 0 && g.phase === 'race' ? round(g.left) : -1,
      r: g.runners.map((r) => g.rowOf(r, u)), own: g.phase === 'race' ? g.runners.filter((r) => r.who >= 0 && !r.auto && g.players[r.who].elsewhere).map(g.ownOf) : [],
      tiles: [...world.tiles].filter(([, at]) => g.clock - at < 4).map(([id, at]) => [id, round(at)]), view: g.players.map((_, i) => i),
    };
  };
  // For a friend's computer, which runs its own people on (race-near.js).
  g.restore = (row) => { const r = g.runners[row[0]]; r.out = row[2]; r.cp = row[3]; STATE.forEach((k, n) => { r[k] = row[4 + n]; }); r.px = r.x; r.py = r.y; r.pz = r.z; return r; };
  g.forward = (r, t) => stepOne(r, t, true);
  g.standing = () => [...g.runners].sort((a, b) => a.place - b.place);
  const far = (r) => `${Math.round(clamp(r.z / course.flag, 0, 1) * 100)}%`;
  g.result = () => {
    if (g.phase !== 'over') return null;
    const rows = g.standing(), first = rows[0];
    return { lowWins: true, headline: true, title: g.players.length === 1 ? (g.runners[0].done ? `You came ${nth(g.runners[0].place)}!` : `You made it ${far(g.runners[0])} of the way!`) : `${g.racers[first.i].name} wins!`,
      rows: rows.map((r) => ({ name: g.racers[r.i].name, text: r.done ? clockText(r.done) : far(r), winner: r === first, cpu: r.who < 0, color: g.racers[r.i].color })) };
  };
  g.soloScore = () => g.runners[0].done || null;
  g.stats = () => tallies(g.players, [['Time', (p) => { const r = g.runners[g.players.indexOf(p)]; return r.done ? clockText(r.done) : ''; }], ['Jumps', 'jumps'], ['Falls', (p) => String(got(p, 'falls'))], ['Bonks', (p) => String(got(p, 'hits'))]]);
  return g;
}
