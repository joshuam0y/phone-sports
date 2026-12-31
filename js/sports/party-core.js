// The party games: small games of about half a minute for eight on one roof, one after the other or one by one. Pure, no DOM.
// This file has the roof, the order of things and the points; every game is a file of its own (party-tiles.js and so on) with:
// { id, name, how (one line), time (seconds), build() -> pieces, start(g), step(g, t), wish(g, r, t) -> what a computer wants, score(r) (more is better), words(r), say(g, r) (for the phone) }.
import { skillsFor, runnerOf, paceNow } from './rivals.js';
import { createRunnerMatch, clamp, round, nth, STEP, FIELD, DID, chance } from './runner-match.js';
import { createWorld } from './runner-core.js';
import { add, got, tallies } from '../tally.js';
import { TILES } from './party-tiles.js';
import { TAG } from './party-tag.js';
import { POTATO } from './party-potato.js';
import { COINS } from './party-coins.js';
import { BOARD } from './party-board.js';

export const GAMES = [TILES, COINS, TAG, POTATO];
/** Every game and the board of Treasure Walk; a frame says which one by its number. */
const ALL = [...GAMES, BOARD];
export const PRIZES = [10, 7, 5, 4, 3, 2, 1, 0]; // coins for a place in a party game between two walks; twice as many the last time
export const MODES = [{ id: 'all', name: 'All in a row' }, ...GAMES.map(({ id, name }) => ({ id, name }))];
export const TIMES = { CARD: 3.4, COUNT: 3, SHOW: 5.5, END: 1.6 }, WIDE = 8, DEEP = 6; // half of the roof, metres
/** Of the computers; think: seconds between two thoughts. */
export const LEVELS = { easy: { pace: 0.7, think: 0.5, bubbles: 2 }, normal: { pace: 0.82, think: 0.32, bubbles: 1 }, hard: { pace: 0.95, think: 0.16, bubbles: 0 } };

export function createParty({ mode, players, level = 'normal', rounds = '3', random = Math.random }) {
  const walks = mode === 'board' ? (String(rounds) === '5' ? 5 : 3) : 0, list = walks ? [] : GAMES.some((q) => q.id === mode) ? GAMES.filter((q) => q.id === mode) : GAMES;
  if (walks) { let bag = []; for (let i = 0; i < walks; i++) { if (!bag.length) bag = [...GAMES]; list.push(BOARD, bag.splice(Math.floor(random() * bag.length), 1)[0]); } } // every party game once before one comes again
  const skill = LEVELS[level] ? LEVELS[level] : LEVELS.normal;
  const g = createRunnerMatch({ mode: walks ? 'board' : list.length > 1 ? 'all' : list[0].id, players, random }, { step, forward: (r, t) => walk(r, g.of(r).inp, t), more: (r) => [r.gone ? 1 : 0, round(g.game.score(r)), r.points, r.it ? 1 : 0], own: (r) => !r.gone && !r.out && !g.game.board });
  g.walks = walks; g.list = list; g.skill = skill; g.leg = 0; g.game = list[0]; g.things = []; g.heat = 0; g.show = (s) => `${s} points`; let told = 0, end = null;
  const skills = skillsFor(FIELD - g.players.length, random);
  /** How fast a runner is now: computers each have their own pace. */
  g.paceOf = (r) => (r.who < 0 ? skill.pace * paceNow(r.own, g.clock ?? 0) : 1);
  for (const r of g.runners) { r.points = 0; r.own = runnerOf(r.who < 0 ? skills[r.i - g.players.length] : 0.5, random); r.brain = { n: 0, plan: null }; }
  /** A friend's computer: the same roof. */
  g.sync = (leg, which = ALL.indexOf(list[leg])) => { const game = ALL[which]; if (!game || !list[leg] || g.world && g.leg === leg && g.game === game) return; g.leg = leg; g.game = game; const { pieces, still } = g.game.build(); g.world = createWorld({ pieces, sea: -1e5 }); g.game.world?.(g.world); g.still = still; };
  function open(leg) {
    g.world = null; g.sync(leg); g.things = []; g.heat = 0; told = 0; end = null;
    for (const r of g.runners) { const a = (r.i + 0.5) / FIELD * Math.PI * 2; g.put(r, Math.round(Math.cos(a) * 480) / 100, 0, Math.round(Math.sin(a) * 340) / 100); Object.assign(r, { gone: 0, out: 0, done: 0, it: 0, count: 0, free: 0, safe: 0, help: 0, auto: false, pace: g.paceOf(r), bubbles: r.who < 0 ? 0 : skill.bubbles }); r.brain = { n: r.seen, plan: null, think: g.random() * 0.3, x: 0, y: 0, hold: 0 }; }
    g.game.start(g);
  }
  /** Seconds for the card with the name of the game, and for three, two, one. The board needs no countdown. */
  const lead = () => (g.game.board ? [g.leg ? 1.5 : 3, 0] : [TIMES.CARD, TIMES.COUNT]);
  const OUT = { x: 0, y: 0, hold: false, n: 0 };
  /** Where a computer goes, as a stick: to = { x, z, hop } from the game. */
  function think(r, t) {
    const b = r.brain; b.think -= STEP; b.hold = Math.max(0, b.hold - STEP);
    if (b.think <= 0 || !b.plan) { b.think = skill.think * r.own.slow * (0.6 + g.random() * 0.8); b.plan = g.game.wish(g, r, t) ?? { x: r.x, z: r.z }; }
    const dx = b.plan.x - r.x, dz = b.plan.z - r.z, d = Math.sqrt(dx * dx + dz * dz), k = d < 0.15 ? 0 : Math.min(1, d * 1.6) / Math.max(d, 1e-6); OUT.x = dx * k; OUT.y = dz * k;
    if (r.ground >= 0 && k && b.hold <= 0) { // over a hole, or up on a box
      const ux = dx / d, uz = dz / d, far = 0.55 + 0.05 * Math.sqrt(r.vx * r.vx + r.vz * r.vz), next = g.world.under(r.x + ux * far, r.z + uz * far, r.y + 2, t, 0); if ((!next && d > 1) || (next && next.y > r.y + 0.45) || b.plan.hop) { b.n++; b.hold = 0.45; b.plan.hop = false; }
    }
    OUT.hold = b.hold > 0; OUT.n = b.n; return OUT;
  }
  function walk(r, input, t) {
    g.move(r, input, t); r.did &= ~DID.fall; const w = WIDE - 0.4, d = DEEP - 0.4;
    if (Math.abs(r.x) > w && !g.game.open) { r.x = Math.sign(r.x) * w; r.vx = 0; } if (Math.abs(r.z) > d && !g.game.open) { r.z = Math.sign(r.z) * d; r.vz = 0; }
  }
  g.alive = () => g.runners.filter((r) => !r.gone);
  g.lose = (r, t, say) => { r.gone = t; r.it = 0; r.vx = r.vz = r.vy = 0; g.feel(r, 'bad', say); };
  /** A bubble that brings somebody back to x, y, z. */
  g.save = (r, x, y, z) => { r.bubbles--; r.out = 1.6; r.to = [x, y, z]; r.ground = -1; g.event('bubble', '', r.i); g.feel(r, 'good', 'A bubble saves you!'); };
  function float(r) { g.stay(r); const u = Math.min(1, STEP / r.out); r.x += (r.to[0] - r.x) * u; r.y += (r.to[1] + 0.6 - r.y) * u; r.z += (r.to[2] - r.z) * u; r.out -= STEP; if (r.out <= 0) { r.out = 0; g.put(r, r.x, r.y, r.z); r.safe = 1.2; } }
  /** Two who touch: can a give something to b? */
  g.near = (a, b, reach = 0.95) => { const dx = a.x - b.x, dz = a.z - b.z; return dx * dx + dz * dz < reach * reach && Math.abs(a.y - b.y) < 1.2; };
  /** Away from some places: the best of eight ways, not into a corner. */
  g.away = (r, from) => {
    let best = null, top = -Infinity; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, x = clamp(r.x + Math.cos(a) * 3, -WIDE + 0.8, WIDE - 0.8), z = clamp(r.z + Math.sin(a) * 3, -DEEP + 0.8, DEEP - 0.8); let v = 0 - (x / WIDE) ** 2 - (z / DEEP) ** 2 + g.random() * 0.5; for (const q of from) v += 1.6 * Math.min(5, Math.sqrt((q.x - x) ** 2 + (q.z - z) ** 2)) / from.length; if (v > top) { top = v; best = { x, z }; } }
    return best;
  };
  const score = (r) => Math.round(g.game.score(r) * 10) / 10;
  /** The same score is the same place. */
  function places() { const all = g.runners.map(score); for (const r of g.runners) { const s = score(r); r.place = 1 + all.filter((v) => v > s).length; } }
  function step(t) {
    if (g.phase === 'intro' || g.phase === 'next') {
      const [card, count] = lead(), full = card + count, n = Math.ceil(full - g.time); if (count && n <= 3 && n > 0 && n !== told) { told = n; g.event('count', '', null); }
      if (g.time >= full) { g.go('race'); g.start(); g.event('go', '', null); } return;
    }
    if (g.phase === 'show') { if (g.time >= TIMES.SHOW) { open(g.leg + 1); g.go('next'); } return; }
    if (g.phase !== 'race') return;
    if (!g.game.board) for (const r of g.runners) {
      if (r.gone) { g.stay(r); continue; } if (r.out > 0) { float(r); continue; }
      walk(r, g.wish(r, (q) => think(q, t)), t); r.free = Math.max(0, r.free - STEP);
      if (r.did & DID.jump) { g.event('jump', '', r.i); add(g.of(r), 'jumps'); } if (r.did & DID.land && r.who >= 0) g.event('land', '', r.i);
    }
    else for (const r of g.runners) g.stay(r);
    if (!g.game.board) g.crowd((r) => !r.gone && !r.out); if (end === null) g.game.step(g, t); places();
    if (end === null && (t >= g.game.time || g.game.over?.(g))) end = g.game.board ? 0 : TIMES.END; else if (end !== null && (end -= STEP) <= 0) shut();
  }
  function shut() {
    if (g.game.board) { open(g.leg + 1); g.go('next'); return; }
    const twice = walks && g.leg + 1 === list.length ? 2 : 1; for (const r of g.runners) { const n = walks ? PRIZES[r.place - 1] * twice : FIELD - r.place; r.points += n; if (walks && r.who >= 0) add(g.of(r), 'coins', n); if (r.place === 1) add(g.of(r), 'wins'); }
    if (g.leg + 1 < list.length) { g.go('show'); g.event('round', '', null); return; }
    const all = g.runners.map((r) => r.points); for (const r of g.runners) r.total = 1 + all.filter((v) => v > r.points).length; g.go('over'); g.event('over', '', null);
  }
  g.words = (r) => BOARD.words(r);
  open(0);
  g.frame = () => ({ ...g.basics(), tiles: [...g.world.tiles].map(([id, at]) => [id, round(at)]), leg: g.leg, which: ALL.indexOf(g.game), heat: round(g.heat), things: g.game.things?.(g) ?? g.things.map((q) => [q.id, q.x, q.y, q.z, q.kind]), count: (g.phase === 'intro' || g.phase === 'next') && !g.game.board ? clamp(Math.ceil(TIMES.CARD + TIMES.COUNT - g.time), 0, 4) : 0, left: g.phase === 'race' ? round(Math.max(0, g.game.time - g.clock)) : -1 });
  g.noBest = g.mode !== 'all' && g.mode !== 'coins' && !walks;
  g.soloScore = () => (g.mode === 'coins' ? g.runners[0].count : g.runners[0].points); if (g.mode === 'coins' || walks) g.show = (s) => `${s} coins`;
  g.result = () => {
    if (g.phase !== 'over') return null; const rows = [...g.runners].sort((a, b) => a.total - b.total || a.i - b.i), first = rows.filter((r) => r.total === 1), me = g.runners[0];
    return { headline: true, title: g.players.length === 1 ? `You came ${nth(me.total)}!` : first.length > 1 ? 'A tie!' : `${g.racers[first[0].i].name} wins!`, rows: rows.map((r) => ({ name: g.racers[r.i].name, text: walks ? BOARD.words(r) : list.length > 1 ? `${r.points} ${r.points === 1 ? 'point' : 'points'}` : g.game.words(r), winner: r.total === 1, cpu: r.who < 0, color: g.racers[r.i].color })) };
  };
  g.stats = () => tallies(g.players, [['Games won', 'wins'], ...(walks ? [['Chests', 'chests']] : []), ['Coins', 'coins'], ['Tags', 'tags'], ['Balls passed', 'passed'], ['Jumps', 'jumps']]);
  return g;
}
export { chance, got };
