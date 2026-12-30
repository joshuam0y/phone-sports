// Pin the Tail: everybody at once, three rounds, a different silly animal each round (pure, no DOM).
// The picture is a square: x to the right, y up, both -1..1 from the middle to the edge, the same as the phone's pointing.
import { clamp, createMatch, num, round } from './match.js';
import { add, most, got, tallies } from '../tally.js';

export const MODES = [{ id: 'classic', name: 'Three rounds' }];
// Where the tail belongs on each animal, and how it looks (drawn by donkey-scene.js).
export const ANIMALS = [
  { id: 'donkey', name: 'the donkey', spot: [-0.5, -0.02] },
  { id: 'pig', name: 'the pig', spot: [-0.52, 0.06] },
  { id: 'dragon', name: 'the dragon', spot: [-0.62, 0.2] },
];
export const ROUNDS = 3;
export const TIMES = { intro: 2.2, look: 3, spin: 2.4, blind: 15, revealEach: 1.1, revealEnd: 2.2 };
const STILL = { grace: 1.6, window: 0.9, move: 0.05 }; // seconds before a pin can stick, how long it must rest, how far it may wobble
const HINT_EVERY = 1.3;
const MOVED = 0.06; // how far the pin must travel before holding still can stick it

/** Points for a pin this far from the spot: 100 right on it, 0 far away. */
export const pointsFor = (d) => Math.round(100 * clamp(1 - d / 0.9, 0, 1) ** 1.15);
export const wordFor = (d) => (d < 0.07 ? 'Bullseye!' : d < 0.17 ? 'So close!' : d < 0.32 ? 'Close' : d < 0.55 ? 'Not bad' : 'Way off');

export function createDonkey(options) {
  const g = createMatch({ ...options, mode: 'classic' }, () => ({ score: 0, pins: [], x: 0, y: 0, stuck: false, still: 0, trail: [], was: null, hint: '', hintAt: 0, beat: 0, tune: '', bot: 0 }));
  const { players, random } = g;
  g.round = 1; g.order = []; g.shown = 0;
  const spot = () => ANIMALS[(g.round - 1) % ANIMALS.length].spot;
  g.animal = () => ANIMALS[(g.round - 1) % ANIMALS.length];
  const dist = (p) => Math.hypot(p.x - spot()[0], p.y - spot()[1]);

  function begin() {
    for (const p of players) {
      // Each pin starts somewhere else, away from the spot, so everybody has to search.
      p.x = 0; p.y = 0;
      p.stuck = false; p.still = 0; p.trail = []; p.was = dist(p); p.hint = ''; p.hintAt = 0; p.bot = 0; p.moved = false;
    }
    g.event('look', `Round ${g.round}: look at ${g.animal().name}!`); g.go('look');
  }
  function stick(p, auto = false) {
    if (p.stuck) return;
    p.stuck = true; const d = dist(p), pts = pointsFor(d);
    p.pins.push([g.round, round(p.x), round(p.y), pts]); p.roundPts = pts; p.roundDist = d;
    add(p, 'sum', pts); most(p, 'best', pts); if (d < 0.07) add(p, 'bull'); else if (d < 0.17) add(p, 'close');
    g.event('stick', auto ? '' : `${p.name} stuck it!`, p.id);
    if (players.every((q) => q.stuck)) lights();
  }
  function lights() { g.order = players.map((p, i) => i); g.shown = 0; g.event('lights', 'Lights on!'); g.go('reveal'); }
  function finishReveal() {
    for (const p of players) p.score += p.roundPts ?? 0;
    if (g.round >= ROUNDS) { g.event('over', 'All done!'); g.go('over'); return; }
    g.round++; begin();
  }

  /** Somebody new: from the next look at an animal on. */
  g.join = (p) => { if (g.phase === 'over' || (g.round >= ROUNDS && !['intro', 'look'].includes(g.phase))) return null; if (g.phase !== 'intro' && g.phase !== 'look') return false; const q = g.add(p); q.was = dist(q); return true; };
  g.input = (id, msg) => {
    const p = players.find((q) => q.id === id);
    if (!p || !msg || msg.t !== 'aim' || g.phase !== 'blind' || p.stuck) return;
    const x = clamp(num(msg.x, p.x), -1, 1), y = clamp(num(msg.y, p.y), -1, 1);
    if (msg.on === false) return;
    p.x = x; p.y = y;
    if (Math.hypot(x, y) > MOVED) p.moved = true; // holding still only sticks the pin once they have started looking
  };

  function blindStep(dt) {
    for (const [i, p] of players.entries()) {
      if (p.stuck) continue;
      if (!g.here(p)) { stick(p, true); continue; }
      // Stillness: how far the pin wandered over the last little while.
      p.trail.push([g.time, p.x, p.y]); while (p.trail.length > 2 && p.trail[1][0] < g.time - STILL.window) p.trail.shift();
      const old = p.trail[0], rested = g.time - old[0] >= STILL.window * 0.8 && Math.hypot(p.x - old[1], p.y - old[2]) < STILL.move && p.trail.every((q) => Math.hypot(q[1] - old[1], q[2] - old[2]) < STILL.move);
      if (g.time > STILL.grace && rested && p.moved) { stick(p); continue; }
      if (g.time - p.hintAt >= HINT_EVERY) {
        const d = dist(p), change = p.was - d; p.hintAt = g.time; p.was = d;
        const word = d < 0.1 ? 'Right there! Hold still' : change > 0.025 ? 'Warmer' : change < -0.025 ? 'Colder' : 'Keep looking';
        if (word !== p.hint || d < 0.1) { p.hint = word; p.beat++; p.tune = d < 0.1 ? 'hot' : change > 0.025 ? 'up' : change < -0.025 ? 'down' : ''; }
        else p.hint = word;
      }
    }
    if (g.time >= TIMES.blind) { for (const p of players) stick(p, true); }
  }

  g.update = (dt) => {
    dt = g.tick(dt);
    if (g.phase === 'intro') { if (g.time >= TIMES.intro) { g.event('look', `Round ${g.round}: look at ${g.animal().name}!`); g.go('look'); } return; }
    if (g.phase === 'look' && g.time >= TIMES.look) { g.event('blind', 'Blindfolds on! Spin!'); g.go('spin'); }
    else if (g.phase === 'spin' && g.time >= TIMES.spin) { for (const p of players) { p.hintAt = 0; p.was = dist(p); } g.event('go', 'Tilt your phone to move your pin'); g.go('blind'); }
    else if (g.phase === 'blind') blindStep(dt);
    else if (g.phase === 'reveal') {
      const each = players.length > 4 ? TIMES.revealEach * 0.75 : TIMES.revealEach;
      const want = Math.min(players.length, Math.floor(g.time / each));
      while (g.shown < want) { const p = players[g.shown++]; g.event(p.roundDist < 0.17 ? 'close' : 'show', `${p.name}: ${wordFor(p.roundDist)} +${p.roundPts}`, p.id); }
      if (g.shown >= players.length && g.time >= players.length * each + TIMES.revealEnd) finishReveal();
    }
  };

  g.soloScore = () => players[0].score;
  g.stats = () => tallies(players, [['Bullseyes', 'bull'], ['So close', 'close'], ['Best pin', 'best'], ['Average pin', (p) => (p.pins.length ? Math.round(got(p, 'sum') / p.pins.length) : '')]]);
  g.result = () => (g.phase !== 'over' ? null : g.table((p) => p.score, (p) => `${p.score} points`, (s) => `${s} points`));
  g.frame = () => ({
    ...g.common(), round: g.round, animal: (g.round - 1) % ANIMALS.length, score: players.map((p) => p.score), shown: g.shown,
    pins: players.map((p) => [round(p.x), round(p.y), p.stuck ? 1 : 0]),
    stuck: players.flatMap((p, i) => p.pins.map((q) => [i, ...q])),
    pts: players.map((p) => p.roundPts ?? 0),
  });
  g.hintOf = (p) => p.hint;
  begin(); g.go('intro'); g.event('look', `Round 1: look at ${g.animal().name}!`);
  return g;
}
