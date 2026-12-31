// Tower climb: from platform to platform while the water comes up. Highest wins. One round or three. Pure, no DOM. Seen from the front:
// only x and y count, everybody keeps their own lane in depth. Every round has a tower of its own, made from a seed both computers know.
import { skillsFor, runnerOf } from './rivals.js';
import { createRunnerMatch, chance, DID, STEP, FIELD, clamp, round, nth } from './runner-match.js';
import { createWorld } from './runner-core.js';
import { createClimber, CLIMBERS } from './runner-brain.js';
import { add, most, got, tallies } from '../tally.js';

export const MODES = [{ id: 'tower', name: 'Tower climb' }];
export const TIMES = { INTRO: 2.2, COUNT: 3, ROUND: 60, SHOW: 5 }, UP = 1.95, FLOORS = 40, ROOF = UP * FLOORS, SIDE = 6.4;
const FLOAT = 2.2, FIRST = -3.2;
/** The rescue bubbles of a person in a round, and how fast the water is. */
export const LEVELS = { easy: { bubbles: 2, rush: 0.8 }, normal: { bubbles: 1, rush: 1 }, hard: { bubbles: 0, rush: 1.15 } };
/** Slow at first, then quicker and quicker. */
export const waterAt = (t, rush = 1) => { const s = Math.max(0, t - 4) * rush; return FIRST + 0.42 * s + 0.0108 * s * s; };

export function buildTower(seed) {
  const r = chance(seed), pieces = [{ x: 0, y: 0, z: 0, w: 14, d: 5, h: 0.8, look: 'ground', pass: true }]; let x = (r() - 0.5) * 4;
  const put = (i, at, w, more = {}) => pieces.push({ x: at, y: i * UP, z: 0, w, d: 2.5, h: 0.32, pass: true, look: 'deck', ...more });
  for (let i = 1; i < FLOORS; i++) {
    if (i % 8 === 0) { put(i, 0, 10, { look: 'ledge' }); x = clamp(x, -3, 3); continue; }
    const below = pieces.filter((p) => p.y === (i - 1) * UP), step = 1.3 + r() * 1.8, way = x > 3.2 ? -1 : x < -3.2 ? 1 : r() < 0.5 ? -1 : 1; x = clamp(x + step * way, -4.6, 4.6);
    const w = 3.5 - i * 0.03, what = r(), kind = i > 4 && what < 0.24 ? { move: { axis: 'x', amp: 1 + r() * 0.7, period: 4 + r() * 1.6, phase: r() } } : i > 2 && what < 0.38 ? { pad: 15.2, look: 'pad' } : {};
    put(i, kind.move ? clamp(x, -3.6, 3.6) : x, w, kind);
    // the other one: always where somebody stands who could not get to the first
    const lost = below.find((p) => Math.abs(p.x - pieces.at(-1).x) - (p.w + w) / 2 > 1.3); if (lost || r() < 0.75) { const other = lost ? lost.x + (r() - 0.5) * 1.2 : x > 0 ? x - 4.6 - r() * 1.4 : x + 4.6 + r() * 1.4; put(i, clamp(other, -5, 5), w - 0.3, !lost && i > 5 && r() < 0.45 ? { tile: true, look: 'tile' } : {}); }
  }
  pieces.push({ x: 0, y: ROOF, z: 0, w: 14, d: 5, h: 0.6, look: 'roof', pass: true }); return createWorld({ pieces, sea: -1e5 });
}

export function createTower({ mode, players, level = 'normal', rounds = '3', random = Math.random }) {
  const skill = LEVELS[level] ? level : 'normal', { bubbles, rush } = LEVELS[skill], ROUNDS = String(rounds) === '1' ? 1 : 3;
  const g = createRunnerMatch({ mode: 'tower', players, random }, { step, forward: (r, t) => climb(r, g.of(r).inp, t), more: (r) => [r.gone ? 1 : 0, r.bubbles ?? 0, r.points ?? 0], own: (r) => !r.gone && !r.out }), INP = { x: 0, y: 0, hold: false, n: 0 };
  g.rounds = ROUNDS; g.round = 1; g.seed = 0; g.water = FIRST; g.show = (s) => `${s} m`; g.bestKey = `tower/${ROUNDS}`; let home = [], told = 0, rest = null;
  { const skills = skillsFor(FIELD - g.players.length, g.random); for (const r of g.runners) { r.points = 0; r.own = runnerOf(r.who < 0 ? skills[r.i - g.players.length] : 0.5, g.random); } } // the same eight in every round
  /** A friend's computer: the same tower. */
  g.sync = (seed) => { if (seed !== g.seed) { g.seed = seed; g.world = buildTower(seed); } };
  function open() {
    g.sync(1 + Math.floor(g.random() * 9e5)); home = []; told = 0; rest = null; g.water = FIRST;
    for (const r of g.runners) { g.put(r, (r.i - 3.5) * 1.45, 0, (r.i % 4 - 1) * 0.35); Object.assign(r, { lane: r.z, gone: 0, out: 0, done: 0, top: 0, safe: 0, auto: false, help: r.who >= 0 && skill !== 'hard' ? 1 : 0, pace: r.who < 0 ? CLIMBERS[skill].pace * r.own.pace : 1, bubbles: r.who < 0 ? 0 : bubbles, brain: createClimber({ skill, random: g.random, own: r.own }) }); r.brain.n = r.seen; }
  }
  function climb(r, input, t) {
    INP.x = input.x; INP.hold = input.hold; INP.n = input.n; r.z = r.lane; r.vz = 0; g.move(r, INP, t); r.z = r.pz = r.lane; r.vz = 0; r.did &= ~DID.fall;
    if (Math.abs(r.x) > SIDE) { r.x = Math.sign(r.x) * SIDE; if (r.vx * r.x > 0) r.vx = 0; }
  }
  /** Up in a bubble to the next good place above the water. */
  function float(r) {
    g.stay(r); const p = g.world.pieces[r.goal], u = Math.min(1, STEP / r.out); r.x += (p.x - r.x) * u; r.y += (p.y + 0.5 - r.y) * u; r.out -= STEP; r.vx = r.vy = 0;
    if (r.out <= 0) { r.out = 0; g.put(r, r.x, r.y, r.lane); r.safe = 1.5; }
  }
  const alive = (r) => !r.gone && !r.done;
  function sink(r, t) {
    if (r.y > g.water - 0.9 || r.out) return;
    if (r.bubbles > 0) { r.bubbles--; r.out = FLOAT; const p = g.world.pieces.find((q) => !q.tile && !q.move && !q.pad && q.y > g.water + 5.5) ?? g.world.pieces.at(-1); r.goal = p.id; r.ground = -1; g.event('bubble', '', r.i); g.feel(r, 'good', 'A bubble saves you!'); return; }
    r.gone = t; g.event('splash', '', r.i); g.feel(r, 'bad', 'Splash!'); r.vx = r.vy = 0;
  }
  const score = (r) => (r.done ? 1e6 - r.done : r.gone ? r.gone : 1e3 + r.y);
  function places() { [...g.runners].sort((a, b) => score(b) - score(a) || a.i - b.i).forEach((r, k) => { r.place = k + 1; }); }
  function step(t) {
    if (g.phase === 'intro' || g.phase === 'next') {
      const full = g.phase === 'intro' ? TIMES.INTRO + TIMES.COUNT : TIMES.COUNT + 0.6, n = Math.ceil(full - g.time); if (n <= 3 && n > 0 && n !== told) { told = n; g.event('count', '', null); }
      if (g.time >= full) { g.go('race'); g.start(); g.event('go', '', null); } return;
    }
    if (g.phase === 'show') { if (g.time >= TIMES.SHOW) { g.round++; open(); g.go('next'); } return; }
    if (g.phase !== 'race') return;
    g.water = waterAt(t, rush);
    for (const r of g.runners) {
      if (r.gone) { g.stay(r); continue; } if (r.out > 0) { float(r); continue; }
      INP.x = 0; INP.hold = false; INP.n = r.seen; const own = r.done ? { ...INP } : g.wish(r, (q) => q.brain.drive(q, g.world, t, STEP)); climb(r, own, t);
      if (r.did & DID.jump) { g.event('jump', '', r.i); add(g.of(r), 'jumps'); } if (r.did & DID.bounce) { g.event('bounce', '', r.i); g.feel(r, 'good'); }
      if (r.ground >= 0) { const high = Math.round(r.y); if (high > r.top) { r.top = high; most(g.of(r), 'high', high); if (r.who >= 0 && r.y >= ROOF / 2 && r.y - UP < ROOF / 2) g.event('half', '', r.i); } if (!r.done && r.y > ROOF - 0.1) { r.done = round(t); home.push(r); g.event('home', '', r.i); g.feel(r, 'good', 'You are at the top!'); add(g.of(r), 'tops'); } }
      if (!r.done) sink(r, t);
    }
    g.crowd((r) => alive(r) && !r.out && !(r.safe > 0), 0.12, true); places();
    const people = g.runners.some((r) => r.who >= 0 && alive(r) && (g.here(g.of(r)) || !g.players.some((p) => g.here(p)))); rest = people ? null : (rest ?? 2) - STEP;
    if (t >= TIMES.ROUND || rest !== null && rest <= 0 || !g.runners.some(alive)) shut();
  }
  function shut() {
    places(); for (const r of g.runners) { r.points += FIELD - r.place; if (r.place === 1) add(g.of(r), 'wins'); }
    if (g.round >= ROUNDS) { const table = [...g.runners].sort((a, b) => b.points - a.points || a.place - b.place); table.forEach((r, k) => { r.total = k + 1; }); g.go('over'); g.event('over', '', null); } else { g.go('show'); g.event('round', '', null); }
  }
  open();
  g.frame = () => ({ ...g.basics(), seed: g.seed, water: round(g.water), round: g.round, count: g.phase === 'intro' ? clamp(Math.ceil(TIMES.INTRO + TIMES.COUNT - g.time), 0, 4) : g.phase === 'next' ? clamp(Math.ceil(TIMES.COUNT + 0.6 - g.time), 0, 4) : 0, left: g.phase === 'race' ? round(Math.max(0, TIMES.ROUND - g.clock)) : -1 });
  const words = (r) => (ROUNDS === 1 ? (r.done ? 'Top!' : `${r.top} m`) : `${r.points} ${r.points === 1 ? 'point' : 'points'}`);
  g.result = () => {
    if (g.phase !== 'over') return null; const list = [...g.runners].sort((a, b) => a.total - b.total), first = list[0];
    return { headline: true, title: g.players.length === 1 ? `You came ${nth(g.runners[0].total)}!` : `${g.racers[first.i].name} wins!`, rows: list.map((r) => ({ name: g.racers[r.i].name, text: words(r) + (ROUNDS > 1 && r === first && list[1]?.points === r.points ? ', higher in the last round' : ''), winner: r === first, cpu: r.who < 0, color: g.racers[r.i].color })) };
  };
  g.soloScore = () => got(g.players[0], 'high');
  g.stats = () => tallies(g.players, [['Highest', (p) => (got(p, 'high') ? `${got(p, 'high')} m` : '')], ['Rounds won', 'wins'], ['At the top', 'tops'], ['Jumps', 'jumps']]);
  return g;
}
