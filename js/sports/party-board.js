// The board between the party games in Treasure Walk: 24 spaces round a pool. Everybody rolls at the same time, walks, and gets what the
// space does; then comes a party game. A chest stands on one space: the first there takes it, and it turns up somewhere else. Pure, no DOM.
// It is one of the "games" of party-core.js, only that nobody runs here: the board puts the people where they belong.
import { STEP } from './runner-match.js';
import { add } from '../tally.js';

export const SPACES = 24, WALK = 0.32, SLIDE = 0.2, CHEST = 10, LONGEST = 7;
const COLS = 8, ROWS = 4, SIDE = 2.15; // steps along the front, along a side; metres between two spaces
/** What a space does: [kind, coins or spaces]. */
export const KIND = { coin: 0, gift: 1, crab: 2, spring: 3, wave: 4, magnet: 5 };
const LINE = 'coin coin gift coin crab spring coin magnet coin crab coin gift coin wave coin spring coin crab gift coin magnet coin wave gift'.split(' ');
export const SPOTS = LINE.map((kind, i) => {
  const n = i < COLS ? [i - COLS / 2, ROWS / 2] : i < COLS + ROWS ? [COLS / 2, ROWS / 2 - (i - COLS)] : i < 2 * COLS + ROWS ? [COLS / 2 - (i - COLS - ROWS), -ROWS / 2] : [-COLS / 2, -ROWS / 2 + (i - 2 * COLS - ROWS)];
  return { i, kind, x: Math.round(n[0] * SIDE * 100) / 100, z: Math.round(-n[1] * SIDE * 1.25 * 100) / 100 };
});
const on = (i) => SPOTS[((i % SPACES) + SPACES) % SPACES], plural = (n) => `${n} ${Math.abs(n) === 1 ? 'coin' : 'coins'}`;
/** Eight on one space do not stand in each other. */
export const spot = (r, at = r.space) => { const s = on(at), a = r.i / 8 * Math.PI * 2; return [s.x + Math.round(Math.cos(a) * 52) / 100, s.z + Math.round(Math.sin(a) * 52) / 100]; };

export const BOARD = {
  id: 'board', name: 'Treasure Walk', how: 'Tap ROLL, then walk. Get to the chest first!', time: 40, board: true,
  build: () => ({ still: [], pieces: [{ x: 0, y: 0, z: 0, w: 21, d: 15, h: 0.8, look: 'board' }] }),
  /** Everybody starts on a space of their own, all the same distance apart; later where they stood. */
  start(g) {
    if (g.chest === undefined) { for (const r of g.runners) r.space = r.i * 3; g.chest = 0; BOARD.hide(g); }
    for (const r of g.runners) { const [x, z] = spot(r); g.put(r, x, 0, z); Object.assign(r, { ground: 0, die: 0, left: 0, hop: 0, back: 0, got: 0, slid: false, roll: r.who < 0 ? 0.5 + g.random() * 1.8 : LONGEST }); }
    g.part = 0; g.rest = 0;
  },
  /** Not under anybody's feet, and nobody can be there with one step. */
  hide(g) { const free = SPOTS.filter((s) => s.i !== g.chest && g.runners.every((r) => (s.i - r.space + SPACES) % SPACES > 1)), list = free.length ? free : SPOTS; g.chest = list[Math.floor(g.random() * list.length)].i; },
  give(g, r, n, why, good = n > 0) {
    n = Math.max(-r.points, n); r.points += n; r.got += n; if (n > 0) add(g.of(r), 'coins', n); g.event(n > 0 ? (n >= 5 ? 'jewel' : 'coin') : 'hit', '', r.i); g.feel(r, good ? 'good' : 'bad', why ?? `${n > 0 ? '+' : ''}${plural(n)}`);
  },
  /** One step on to the next space (or back). true: there. */
  walk(g, r) {
    r.hop += STEP / (r.slid ? SLIDE : WALK); const u = Math.min(1, r.hop), way = r.back ? -1 : 1, a = spot(r), b = spot(r, r.space + way);
    r.vx = (b[0] - a[0]) * 3; r.vz = (b[1] - a[1]) * 3; r.x = a[0] + (b[0] - a[0]) * u; r.z = a[1] + (b[1] - a[1]) * u; r.y = Math.round(Math.sin(u * Math.PI) * 550) / 1000; r.ground = -1; r.vy = u < 0.5 ? 1 : -1;
    if (u < 1) return; r.hop = 0; r.left--; r.space = on(r.space + way).i; r.y = 0; r.ground = 0; r.vx = r.vz = r.vy = 0; g.event('land', '', r.i);
    if (r.space === g.chest) { BOARD.give(g, r, CHEST, `The chest! +${CHEST} coins`); add(g.of(r), 'chests'); g.event('chest', '', r.i); BOARD.hide(g); }
  },
  /** What the space does with who stops there. */
  land(g, r) {
    const { kind } = on(r.space); r.done1 = true;
    if (kind === 'coin') BOARD.give(g, r, 3);
    else if (kind === 'gift') { const n = 4 + Math.floor(g.random() * 5); BOARD.give(g, r, n, `A gift! +${n} coins`); }
    else if (kind === 'crab') { const n = Math.min(3, r.points); BOARD.give(g, r, -3, n ? `A crab takes ${plural(n)}` : 'A crab! Nothing to take', false); }
    else if (kind === 'magnet') {
      const top = g.runners.filter((q) => q !== r).sort((a, b) => b.points - a.points || a.i - b.i)[0], n = Math.min(3, top.points);
      if (n) { top.points -= n; top.got -= n; g.feel(top, 'bad', `${g.racers[r.i].name.slice(0, 12)} takes ${plural(n)}`); } BOARD.give(g, r, n || 1, n ? `${plural(n)} from ${g.racers[top.i].name.slice(0, 12)}` : '+1 coin');
    } else if (!r.slid) { r.slid = true; r.done1 = false; r.left = 3; r.back = kind === 'wave' ? 1 : 0; g.event('bounce', '', r.i); g.feel(r, r.back ? 'bad' : 'good', r.back ? 'A wave! 3 back' : 'A spring! 3 more'); }
    else BOARD.give(g, r, 3);
  },
  step(g, t) {
    if (g.part === 0) { // all roll at once: a tap on ROLL stops your die, and it stops by itself for who is asleep
      for (const r of g.runners) {
        if (r.die) continue; const p = g.of(r), away = p && !g.here(p); if (away) r.roll = Math.min(r.roll, t + 0.4);
        const tap = p && !away && t > 0.25 && p.inp.n > r.seen; if (p) r.seen = Math.max(r.seen, t > 0.25 ? p.inp.n : r.seen); if (!tap && t < r.roll) continue;
        r.die = 1 + Math.floor(g.random() * 6); r.left = r.die; r.done1 = false; g.event('die', '', r.i); g.feel(r, 'good', `You rolled ${r.die}!`);
      }
      if (g.runners.every((r) => r.die) && (g.rest += STEP) > 0.8) { g.part = 1; g.rest = 0; } return;
    }
    if (g.part === 1) {
      for (const r of g.runners) { if (r.left > 0) BOARD.walk(g, r); else if (!r.done1 && (r.wait = (r.wait ?? 0) + STEP) > 0.3) { r.wait = 0; BOARD.land(g, r); } }
      if (g.runners.every((r) => r.done1)) g.part = 2; return;
    }
    g.rest += STEP;
  },
  over: (g) => g.part === 2 && g.rest > 0.9,
  wish: () => null,
  score: (r) => r.points, words: (r) => plural(r.points),
  say: (g, r) => (g.part === 0 ? (r.die ? `You rolled ${r.die}` : 'Tap ROLL!') : r.got ? `${r.got > 0 ? '+' : ''}${plural(r.got)}` : `You rolled ${r.die}`),
  /** For the picture: a die for everybody [who, what it shows (0: it still rolls), steps left, space, what they got], and the chest. */
  things: (g) => [...g.runners.map((r) => [r.i, r.die, r.left, r.space, r.got]), [99, on(g.chest).x, on(g.chest).z, g.part, g.chest]],
};
