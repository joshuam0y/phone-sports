// Pin the Tail: everybody at once, three rounds, a different silly animal each round (pure, no DOM).
// While the lights go out the picture slides along the wall, so the hand has to find the spot again.
// The picture is a square: x to the right, y up, both -1..1 from the middle to the edge, the same as the phone's pointing.
import { clamp, createMatch, num, round } from './match.js';
import { add, most, got, tallies } from '../tally.js';

export const MODES = [{ id: 'classic', name: 'Three rounds' }];
// Where the tail belongs on each animal, and how it looks (drawn by donkey-scene.js).
export const ANIMALS = [
  { id: 'donkey', name: 'the donkey', spot: [-0.5, -0.02] },
  { id: 'pig', name: 'the pig', spot: [-0.52, 0.06] },
  { id: 'dragon', name: 'the dragon', spot: [-0.62, 0.2] },
  { id: 'elephant', name: 'the elephant', spot: [0.56, 0.1] },
  { id: 'cat', name: 'the cat', spot: [0.36, -0.36] },
  { id: 'unicorn', name: 'the unicorn', spot: [0.52, 0.06] },
];
/** Three different animals for one game, with tails on both sides of the picture. */
export function pickAnimals(random = Math.random) {
  const list = ANIMALS.map((a, i) => i), take = (from) => list.splice(list.indexOf(from[Math.floor(random() * from.length)]), 1)[0];
  const three = [take(list.filter((i) => ANIMALS[i].spot[0] < 0)), take(list.filter((i) => ANIMALS[i].spot[0] > 0)), take(list)];
  three.splice(Math.floor(random() * 3), 0, three.pop());
  return three;
}
/** How far the picture slides in the dark: always so that the spot stays easy to reach. */
export const slideFor = (spot, random) => [round((spot[0] < 0 ? 1 : -1) * (0.26 + random() * 0.16)), round((random() * 2 - 1) * 0.14)];
export const PEEK = [8, 8.5]; // in the dark: one quick look at the animal, for anybody who is lost
export const ROUNDS = 3;
export const TIMES = { intro: 2.2, look: 5, spin: 2.4, blind: 15, revealEach: 1.1, revealEnd: 2.2 };
const EARLY = 0.5; // a tap this soon after the lights went out was meant for something else

/** Points for a pin this far from the spot: 100 right on it, 0 far away. */
export const pointsFor = (d) => Math.round(100 * clamp(1 - d / 0.9, 0, 1) ** 1.15);
export const wordFor = (d) => (d < 0.07 ? 'Bullseye!' : d < 0.17 ? 'So close!' : d < 0.32 ? 'Close' : d < 0.55 ? 'Not bad' : 'Way off');

/** animals: which ones, in order. slide: the picture moves while the lights go out. */
export function createDonkey({ animals = [0, 1, 2], slide = false, ...options }) {
  const g = createMatch({ ...options, mode: 'classic' }, () => ({ score: 0, pins: [], x: 0, y: 0, stuck: false }));
  const { players, random } = g;
  g.round = 1; g.order = []; g.shown = 0; g.shift = [0, 0]; g.peeked = false;
  const kind = () => animals[(g.round - 1) % animals.length];
  const spot = () => ANIMALS[kind()].spot;
  g.animal = () => ANIMALS[kind()];
  const dist = (p) => Math.hypot(p.x - g.shift[0] - spot()[0], p.y - g.shift[1] - spot()[1]);

  function begin() {
    g.shift = [0, 0]; g.order = []; g.shown = 0; g.peeked = false;
    for (const p of players) {
      p.stuck = false; // the pin itself stays where the phone points
    }
    g.event('look', ''); g.go('look');
  }
  function stick(p, auto = false) {
    if (p.stuck) return;
    p.stuck = true; const d = dist(p), pts = pointsFor(d);
    p.pins.push([g.round, round(p.x - g.shift[0]), round(p.y - g.shift[1]), pts]); // where it is on the picture
    p.roundPts = pts; p.roundDist = d;
    add(p, 'sum', pts); most(p, 'best', pts); if (d < 0.07) add(p, 'bull'); else if (d < 0.17) add(p, 'close');
    g.event('stick', auto ? '' : `${p.name} stuck it!`, p.id);
    if (players.every((q) => q.stuck)) lights();
  }
  /** Lights on: the worst pin is shown first, the best one last. */
  function lights() { g.order = players.map((p, i) => i).sort((a, b) => (players[a].roundPts ?? 0) - (players[b].roundPts ?? 0)); g.shown = 0; g.event('lights', 'Lights on!'); g.go('reveal'); }
  function finishReveal() {
    for (const p of players) p.score += p.roundPts ?? 0;
    if (g.round >= ROUNDS) { g.event('over', 'All done!'); g.go('over'); return; }
    g.round++; begin();
  }

  /** Somebody new: from the next look at an animal on. */
  g.join = (p) => { if (g.phase === 'over' || (g.round >= ROUNDS && !['intro', 'look'].includes(g.phase))) return null; if (g.phase !== 'intro' && g.phase !== 'look') return false; g.add(p); return true; };
  // The pin is always where the phone points: over the animal first, so everybody sees what their hand does, then in the dark.
  g.input = (id, msg) => {
    const p = players.find((q) => q.id === id);
    if (!p || !msg || (msg.t !== 'aim' && msg.t !== 'hunt') || !['intro', 'look', 'spin', 'blind'].includes(g.phase) || p.stuck || msg.on === false) return;
    p.x = clamp(num(msg.x, p.x), -1, 1); p.y = clamp(num(msg.y, p.y), -1, 1);
    if (msg.t === 'hunt' && g.phase === 'blind' && g.time > EARLY) stick(p); // a tap on the phone
  };

  function blindStep() {
    if (!g.peeked && g.time >= PEEK[0]) { g.peeked = true; g.event('peek', 'Quick peek!'); }
    for (const p of players) if (!p.stuck && !g.here(p)) stick(p, true);
    if (g.phase === 'blind' && g.time >= TIMES.blind) for (const p of players) stick(p, true);
  }

  g.update = (dt) => {
    dt = g.tick(dt);
    if (g.phase === 'intro') { if (g.time >= TIMES.intro) { g.event('look', ''); g.go('look'); } return; }
    if (g.phase === 'look' && g.time >= TIMES.look) { if (slide) g.shift = slideFor(spot(), random); g.event('blind', 'Lights off!'); g.go('spin'); }
    else if (g.phase === 'spin' && g.time >= TIMES.spin) { g.event('go', ''); g.go('blind'); }
    else if (g.phase === 'blind') blindStep();
    else if (g.phase === 'reveal') {
      const each = players.length > 4 ? TIMES.revealEach * 0.75 : TIMES.revealEach;
      const want = Math.min(players.length, Math.floor(g.time / each));
      while (g.shown < want) { const p = players[g.order[g.shown++]]; g.event(p.roundDist < 0.17 ? 'close' : 'show', `${p.name}: ${wordFor(p.roundDist)} +${p.roundPts}`, p.id); }
      if (g.shown >= players.length && g.time >= players.length * each + TIMES.revealEnd) finishReveal();
    }
  };

  g.soloScore = () => players[0].score;
  g.stats = () => tallies(players, [['Bullseyes', 'bull'], ['So close', 'close'], ['Best pin', 'best'], ['Average pin', (p) => (p.pins.length ? Math.round(got(p, 'sum') / p.pins.length) : '')]]);
  g.result = () => (g.phase !== 'over' ? null : g.table((p) => p.score, (p) => `${p.score} points`, (s) => `${s} points`));
  g.frame = () => ({
    ...g.common(), left: g.phase === 'blind' ? Math.max(0, TIMES.blind - g.time) : 0, round: g.round, animal: kind(), shift: [...g.shift], order: [...g.order], peek: g.phase === 'blind' && g.time >= PEEK[0] && g.time < PEEK[1] ? 1 : 0, score: players.map((p) => p.score), shown: g.shown,
    pins: players.map((p) => [round(p.x), round(p.y), p.stuck ? 1 : 0]),
    stuck: players.flatMap((p, i) => p.pins.map((q) => [i, ...q])),
    pts: players.map((p) => p.roundPts ?? 0),
  });
  begin(); g.go('intro'); g.event('look', '');
  return g;
}
