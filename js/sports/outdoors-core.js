// Lake & Woods: fishing, hunting, or both, everybody at once (pure, no DOM).
// Fishing: cast with a flick, wait for the float to go under, jerk up, tilt against the fish and circle the hand to reel.
// Hunting: point the phone at the screen, flick up to shoot. Cartoon animals puff into feathers or leaves; ones with a ribbon are friends and cost points.
import { clamp, createMatch, num, round } from './match.js';
import { add, most, got, of, tallies } from '../tally.js';
import { inches, pounds } from '../units.js';

export const MODES = [{ id: 'fish', name: 'Fishing' }, { id: 'hunt', name: 'Hunting' }, { id: 'both', name: 'Both' }];
export const TIME = { fish: 90, hunt: 75, both: 120 };
const PART = 60; // in Both, seconds of fishing before the hunt
const STATES = ['cast', 'fly', 'wait', 'nibble', 'bite', 'reel', 'show'];

// ---------- fishing ----------
// [name, kg, how hard it pulls, how common]
export const FISH = [
  ['Bluegill', 0.4, 0.5, 30], ['Perch', 0.8, 0.6, 26], ['Trout', 1.6, 0.75, 20], ['Bass', 2.8, 0.9, 12], ['Pike', 4.5, 1, 6],
  ['Old boot', 0.3, 0.4, 4], ['Giant catfish', 9.5, 1.15, 2],
  ['Neon tetra', 0.4, 0.5, 30], ['Squid', 0.9, 0.6, 26], ['Mullet', 1.7, 0.75, 20], ['Pink snapper', 3, 0.9, 12], ['Electric eel', 5, 1, 6], ['Tarpon', 10.5, 1.15, 3], // the neon pier
  ['Sardine', 0.4, 0.5, 30], ['Flying fish', 0.8, 0.6, 26], ['Little tuna', 1.8, 0.75, 20], ['Mahi-mahi', 3.2, 0.9, 12], ['Sailfish', 5.5, 1, 6], ['Blue marlin', 12, 1.15, 3], // the open sea
];
// In the same order as FISH. leaps: how often it jumps out of the water in a fight; pull, rest: seconds; speed: share of the way in per second of reeling.
export const FIGHT = [
  { fun: 'Bubbles Bluegill', kind: 'small', cm: 18, pull: 1.3, rest: 1.3, speed: 0.43, strain: 0.55 },
  { fun: 'Stripy Percy', kind: 'small', cm: 24, pull: 1.3, rest: 1.3, speed: 0.40, strain: 0.58 },
  { fun: 'Disco Trout', kind: 'medium', cm: 48, pull: 1.6, rest: 1.2, speed: 0.29, strain: 0.66 },
  { fun: 'Big-Mouth Bruce', kind: 'medium', cm: 60, pull: 1.7, rest: 1.2, speed: 0.27, strain: 0.70 },
  { fun: 'Sir Nibbles', kind: 'medium', rare: true, leaps: [0.5], cm: 78, pull: 1.7, rest: 1.2, speed: 0.25, strain: 0.74 },
  { fun: 'Stinky Old Boot', kind: 'junk', cm: 30, pull: 0, rest: 2, speed: 0.65, strain: 0 },
  { fun: 'Grandpa Whiskers', kind: 'giant', rare: true, leaps: [0.35, 0.7], cm: 165, pull: 1.8, rest: 1.2, speed: 0.13, strain: 0.80 },
  { fun: 'Neon Nelly', kind: 'small', cm: 16, pull: 1.3, rest: 1.3, speed: 0.43, strain: 0.55 },
  { fun: 'DJ Squid', kind: 'small', cm: 32, pull: 1.3, rest: 1.3, speed: 0.40, strain: 0.58 },
  { fun: 'Midnight Mullet', kind: 'medium', cm: 46, pull: 1.6, rest: 1.2, speed: 0.29, strain: 0.66 },
  { fun: 'Penny Pink', kind: 'medium', cm: 58, pull: 1.7, rest: 1.2, speed: 0.27, strain: 0.70 },
  { fun: 'Electric Eddie', kind: 'medium', rare: true, leaps: [0.5], cm: 120, pull: 1.7, rest: 1.2, speed: 0.24, strain: 0.74 },
  { fun: 'Moonlight Sal', kind: 'giant', rare: true, leaps: [0.35, 0.7], cm: 175, pull: 1.8, rest: 1.2, speed: 0.13, strain: 0.80 },
  { fun: 'Sunny Sardine', kind: 'small', cm: 15, pull: 1.3, rest: 1.3, speed: 0.43, strain: 0.55 },
  { fun: 'Flippy Fly', kind: 'small', cm: 26, pull: 1.3, rest: 1.3, speed: 0.40, strain: 0.58 },
  { fun: 'Tina Tuna', kind: 'medium', cm: 50, pull: 1.6, rest: 1.2, speed: 0.29, strain: 0.66 },
  { fun: 'Mango Mahi', kind: 'medium', cm: 85, pull: 1.7, rest: 1.2, speed: 0.27, strain: 0.70 },
  { fun: 'Zippy Sail', kind: 'medium', rare: true, leaps: [0.5], cm: 150, pull: 1.7, rest: 1.2, speed: 0.24, strain: 0.74 },
  { fun: 'Big Blue Marlene', kind: 'giant', rare: true, leaps: [0.35, 0.7], cm: 280, pull: 1.8, rest: 1.2, speed: 0.13, strain: 0.80 },
];
export const BOOT = 5, GIANT = 6;
/** The waters: which fish live there, from common to rare. The boot is everywhere. The menu shows the same names (catalog.js). */
export const WATERS = [
  { id: 'lagoon', name: 'Sunny lagoon', fish: [0, 1, 2, 3, 4, BOOT, GIANT] },
  { id: 'pier', name: 'Neon pier', fish: [7, 8, 9, 10, 11, BOOT, 12] },
  { id: 'sea', name: 'The open sea', fish: [13, 14, 15, 16, 17, BOOT, 18] },
];
export const KINDS = FISH.length - 1; // the boot is no fish
/** Who caught which kinds since this page was opened: player id -> a set of numbers. */
const BOOK = new Map();
const LEAP = { time: 2.8, gain: 0.12, loss: 0.1 }; // a rare fish jumps: pull up in time and it comes closer
const FISHING = { fly: 0.9, bite: 2.4, show: 2.6, slack: 7 };

function pickFish(power, random, list) {
  const far = clamp(power, 0, 1.1);
  const weights = list.map((n, i) => FISH[n][3] * (i >= 3 ? 0.35 + far * 1.3 : 1.25 - far * 0.5));
  let r = random() * weights.reduce((a, b) => a + b, 0), i = 0;
  while (i < weights.length - 1 && r > weights[i]) r -= weights[i++];
  return list[i];
}

// ---------- hunting ----------
export const PREY = [
  { name: 'Duck', points: 10, r: 0.13 }, { name: 'Rabbit', points: 15, r: 0.11 }, { name: 'Deer', points: 25, r: 0.17 }, { name: 'Golden goose', points: 50, r: 0.12 },
];
export const RIBBON = -15;
const SHOT_GAP = 0.28, NEAR = 0.035;
const wrap = (x) => ((((x + 1.25) % 2.5) + 2.5) % 2.5) - 1.25;

/** Where an animal is at time t: [x, y]. x -1..1 across, y -1..1 up. a: [id, kind, ribbon, dir, born, x0, vx, y0, hitAt]. */
export function preyAt(a, t) {
  const age = t - a[4];
  if (a[1] === 1) return [wrap(a[5] + a[6] * age), -0.62 + Math.abs(Math.sin(age * 5 + a[0])) * 0.09]; // rabbit: hops along the ground
  if (a[1] === 2) return [wrap(a[5] + a[6] * age), -0.34 + Math.sin(age * 2 + a[0]) * 0.02]; // deer: strolls
  return [wrap(a[5] + a[6] * age), a[7] + Math.sin(age * 2.2 + a[0]) * 0.08]; // ducks and the goose fly, bobbing
}

const LAST_IN = 15; // seconds: with less than this left nobody new comes in
export function createOutdoors(options) {
  const mode = MODES.some((m) => m.id === options.mode) ? options.mode : 'fish';
  const g = createMatch({ ...options, mode }, () => ({
    kg: 0, caught: 0, huntPts: 0, hits: 0, oops: 0,
    fs: 'cast', ft: 0, power: 0, fish: -1, biteAt: 0, nibbleAt: 0, reel: 0, reelAt: -9, prog: 0, tension: 0, red: 0, slackFor: 0, said: '', beat: 0, tune: '', lastKg: 0,
    pull: 0, pullFor: 0, lastPull: 0, tilt: 0, lastCm: 0, fishDrift: 0, leap: 0, leaps: 0, fresh: 0,
    sx: 0, sy: 0, shotAt: -9, shots: 0,
  }));
  const { players, random } = g, water = Math.max(0, WATERS.findIndex((w) => w.id === options.water)), book = options.book ?? BOOK, kinds = (p) => book.get(p.id)?.size ?? 0;
  g.water = water; g.kinds = kinds;
  g.limit = TIME[mode]; g.start = 0; g.prey = []; g.preyId = 0; g.nextPrey = 0; g.puffs = [];
  g.part = () => (g.phase === 'intro' ? (mode === 'hunt' ? 'hunt' : 'fish') : mode === 'both' ? (g.clock - g.start < PART ? 'fish' : 'hunt') : mode);
  const say = (p, word, tune) => { p.said = word; p.beat++; p.tune = tune ?? ''; };
  function toCast(p, word, tune) { p.pull = 0; p.pullFor = 0; p.fishDrift = 0; p.fs = 'cast'; p.ft = 0; p.reel = 0; p.prog = 0; p.tension = 0; p.red = 0; p.slackFor = 0; p.leap = 0; if (word) say(p, word, tune); }

  function fishInput(p, msg) {
    if (msg.t === 'cast' && p.fs === 'cast') {
      p.power = clamp(num(msg.power, 0.6), 0.15, 1.1); p.fs = 'fly'; p.ft = 0; g.event('cast', '', p.id);
    } else if (msg.t === 'jerk') {
      if (p.fs === 'bite') {
        p.fish = pickFish(p.power, random, WATERS[water].fish); p.fs = 'reel'; p.ft = 0; p.prog = 0; p.tension = 0.15; p.red = 0; p.slackFor = 0;
        p.pull = 0; p.pullFor = 0.6; p.fishDrift = 0; p.lastPull = 0; p.leap = p.leaps = 0;
        say(p, 'Hooked! Reel!', 'go'); add(p, 'hooks'); g.event('hook', `${p.name} hooked a fish!`, p.id);
      } else if (p.fs === 'reel' && p.leap > 0) {
        p.leap = 0; p.prog = Math.min(0.97, p.prog + LEAP.gain); p.pullFor = 1; p.tension = Math.min(p.tension, 0.3); p.red = 0;
        say(p, 'Great pull! Reel!', 'go'); g.event('leap-ok', '', p.id);
      } else if (p.fs === 'wait' || p.fs === 'nibble') { toCast(p, 'Too early! Cast again', 'no'); g.event('early', '', p.id); }
    } else if (msg.t === 'reel') { p.reel = clamp(num(msg.v, 0), 0, 1); p.reelAt = g.clock; p.tilt = clamp(num(msg.tilt, 0), -1, 1); }
  }

  function fishStep(p, dt) {
    p.ft += dt;
    if (!g.here(p) && p.fs !== 'cast') { toCast(p); return; }
    if (p.fs === 'fly' && p.ft >= FISHING.fly) {
      p.fs = 'wait'; p.ft = 0; p.biteAt = 1.8 + random() * 3.2; p.nibbleAt = 0.7 + random() * 0.8; say(p, 'Wait for it...', '');
    } else if (p.fs === 'wait' || p.fs === 'nibble') {
      if (p.fs === 'wait' && p.ft >= p.nibbleAt && p.ft < p.biteAt) { p.fs = 'nibble'; say(p, 'A nibble... wait', 'nibble'); }
      else if (p.fs === 'nibble' && p.ft >= p.nibbleAt + 0.45) { p.fs = 'wait'; p.nibbleAt = p.ft + 0.6 + random() * 0.9; }
      if (p.ft >= p.biteAt) { p.fs = 'bite'; p.ft = 0; say(p, 'PULL UP!', 'bite'); g.event('bite', '', p.id); }
    } else if (p.fs === 'bite' && p.ft >= FISHING.bite) { toCast(p, 'It got away! Cast again', 'no'); g.event('away', '', p.id); }
    else if (p.fs === 'reel') {
      const f = FISH[p.fish], fight = FIGHT[p.fish], reel = g.clock - p.reelAt < 0.7 ? p.reel : 0;
      if (p.leap > 0) { // high out of the water: nothing else happens until they pull up, or too late
        p.leap -= dt; p.slackFor = 0; p.tension = Math.max(0, p.tension - dt * 0.4); if (p.tension <= 0.4) p.red = 0;
        if (p.leap <= 0) { p.leap = 0; p.prog = Math.max(0.05, p.prog - LEAP.loss); p.pullFor = 0.8; say(p, 'Still on! Reel!', 'go'); }
        return;
      }
      if (fight.leaps && p.leaps < fight.leaps.length && p.prog >= fight.leaps[p.leaps] && !p.red) { p.leaps++; p.leap = LEAP.time; p.pull = 0; p.fishDrift = 0; say(p, 'It jumps! PULL UP!', 'bite'); g.event('leap', '', p.id); return; }
      p.pullFor -= dt;
      if (p.pullFor <= 0 && fight.pull > 0) {
        if (p.pull) { p.pull = 0; p.pullFor = fight.rest; }
        else {
          const side = p.lastPull ? (random() < 0.75 ? -p.lastPull : p.lastPull) : (random() < 0.5 ? -1 : 1);
          p.pull = side; p.lastPull = side; p.pullFor = fight.pull;
          say(p, `Fish pulls ${side < 0 ? 'left' : 'right'}!`, 'tug');
        }
      }
      const tilt = g.clock - p.reelAt < 1.2 ? p.tilt : 0;
      const holding = p.pull !== 0 && tilt * -p.pull >= 0.35;
      // The fish swims sideways; leaning the other way brings it back under control.
      const drift = p.pull * (holding ? 0.3 : 1);
      p.fishDrift += (drift - p.fishDrift) * (1 - Math.exp(-dt * 4));
      // Reeling pulls the fish in. A fish that pulls hard tightens the line, much less when the rod leans against it.
      const speed = !p.pull ? 1 : holding ? 0.95 : 0.65;
      p.prog += reel * dt * fight.speed * speed;
      const strain = p.pull ? (holding ? (fight.kind === 'giant' ? 0.20 : 0.10) : fight.strain) : 0.02;
      p.tension = clamp(p.tension + dt * (reel * strain - (1 - reel) * 0.65), 0, 1);
      if (!p.red && p.tension >= 0.72) { p.red = 1; say(p, 'RED! Stop reeling', 'red'); }
      else if (p.red && p.tension <= 0.40) p.red = 0;
      if (p.tension >= 1) { toCast(p, 'Snap! The line broke', 'no'); g.event('snap', p.name + ' broke the line', p.id); return; }
      p.slackFor = reel < 0.05 ? p.slackFor + dt : 0;
      if (p.slackFor > FISHING.slack) { toCast(p, 'It swam off! Cast again', 'no'); return; }
      if (p.prog >= 1) {
        const vary = random();
        const kg = p.fish === BOOT ? 0 : Math.round(f[1] * (0.8 + vary * 0.4) * 10) / 10;
        p.fs = 'show'; p.ft = 0; p.kg += kg; p.caught++; p.lastKg = kg; add(p, p.fish === BOOT ? 'boots' : 'fish'); most(p, 'big', kg);
        p.lastCm = Math.round(fight.cm * (0.9 + vary * 0.2));
        p.pull = 0; p.fishDrift = 0; p.fresh = 0;
        if (p.fish !== BOOT) { if (!book.has(p.id)) book.set(p.id, new Set()); const mine = book.get(p.id); if (!mine.has(p.fish)) { mine.add(p.fish); p.fresh = 1; } }
        if (p.fish === BOOT) {
          say(p, 'Stinky Old Boot!', 'junk');
          g.event('junk', p.name + ' caught a Stinky Old Boot! ' + inches(p.lastCm) + ' of pure smell', p.id);
        } else {
          say(p, fight.fun + '! ' + inches(p.lastCm), 'win');
          g.event(fight.rare ? 'giant' : 'catch', p.name + ' caught ' + fight.fun + '! ' + inches(p.lastCm) + ', ' + pounds(kg), p.id);
        }
      }
    } else if (p.fs === 'show' && p.ft >= FISHING.show) toCast(p, 'Cast again!', 'go');
  }

  function spawn() {
    const r = random(), kind = r < 0.42 ? 0 : r < 0.74 ? 1 : r < 0.95 ? 2 : 3;
    const dir = random() < 0.5 ? 1 : -1, speed = (kind === 3 ? 0.42 : kind === 0 ? 0.3 : kind === 1 ? 0.26 : 0.14) * (0.8 + random() * 0.5);
    const ribbon = kind !== 3 && random() < 0.22 ? 1 : 0;
    g.prey.push([g.preyId++, kind, ribbon, dir, g.clock, -dir * 1.2, dir * speed, 0.15 + random() * (kind === 3 ? 0.65 : 0.6), 0]);
    g.nextPrey = g.clock + (players.length > 3 ? 0.7 : 1.05) + random() * 0.6;
  }
  const live = () => g.prey.filter((a) => !a[8] && Math.abs(preyAt(a, g.clock)[0]) < 1.2);

  function shoot(p, msg, lag) {
    if (g.part() !== 'hunt' || g.clock - p.shotAt < SHOT_GAP) return;
    p.shotAt = g.clock; p.shots++;
    const when = g.clock - lag, x = clamp(num(msg.x, p.sx), -1, 1), y = clamp(num(msg.y, p.sy), -1, 1);
    let best = null, bestOff = NEAR;
    for (const a of live()) { const [ax, ay] = preyAt(a, when), off = Math.hypot(ax - x, ay - y) - PREY[a[1]].r; if (off < bestOff) { bestOff = off; best = a; } }
    if (!best) { g.event('miss', '', p.id); return; }
    best[8] = g.clock;
    const who = players.indexOf(p), [bx, by] = preyAt(best, g.clock);
    if (best[2]) { p.huntPts += RIBBON; p.oops++; g.puffs.push([who, round(bx), round(by), -1, g.clock]); g.event('oops', `${p.name} hit a friend with a ribbon! ${RIBBON}`, p.id); }
    else { p.huntPts += PREY[best[1]].points; p.hits++; if (best[1] === 3) add(p, 'goose'); if (best[1] === 2) add(p, 'deer'); g.puffs.push([who, round(bx), round(by), best[1], g.clock]); g.event(best[1] === 3 ? 'goose' : 'hit', best[1] === 3 ? `${p.name} got the golden goose! +50` : '', p.id); }
  }

  /** Somebody new: they cast at once, unless it is nearly over. */
  g.join = (p) => { if (g.phase === 'over' || g.left() < LAST_IN) return null; g.add(p); return true; };
  g.input = (id, msg, lag = 0) => {
    const p = players.find((q) => q.id === id);
    if (!p || !msg || g.phase !== 'play') return;
    if (msg.t === 'aim') { if (msg.on !== false) { p.sx = clamp(num(msg.x, p.sx), -1, 1); p.sy = clamp(num(msg.y, p.sy), -1, 1); } return; }
    if (msg.t === 'hunt') { shoot(p, msg, clamp(num(lag, 0), 0, 0.5)); return; }
    if (g.part() !== 'hunt') fishInput(p, msg);
  };

  g.update = (dt) => {
    dt = g.tick(dt);
    if (g.phase === 'intro') { if (g.time >= 2.6) { g.start = g.clock; g.event('go', mode === 'hunt' ? 'Flick up to shoot!' : 'Cast your line!'); g.go('play'); } return; }
    if (g.phase !== 'play') return;
    const t = g.clock - g.start;
    if (mode === 'both' && !g.switched && t >= PART) { g.switched = true; for (const p of players) toCast(p); g.event('switch', 'Now hunting! Aim and flick up'); }
    if (g.part() === 'hunt') {
      if (g.clock >= g.nextPrey && live().length < 7) spawn();
      g.prey = g.prey.filter((a) => (a[8] ? g.clock - a[8] < 0.6 : Math.abs(preyAt(a, g.clock)[0]) < 1.24));
      g.puffs = g.puffs.filter((q) => g.clock - q[4] < 1.4);
    } else for (const p of players) fishStep(p, dt);
    if (t >= g.limit) { g.event('over', "Time's up!"); g.go('over'); }
  };

  const total = (p) => Math.round((p.kg + p.huntPts) * 10) / 10;
  const kgText = (p) => pounds(p.kg);
  g.soloScore = () => total(players[0]);
  g.show = (s) => (mode === 'fish' ? pounds(s) : String(s));
  g.stats = () => tallies(players, [['Fish', 'fish'], ['Biggest fish', (p) => (got(p, 'big') ? pounds(got(p, 'big')) : '')], ['Got away', (p) => got(p, 'hooks') - p.caught - (p.fs === 'reel' ? 1 : 0)], ['Old boots', 'boots'], ['Kinds so far', (p) => (mode === 'hunt' ? '' : `${kinds(p)} of ${KINDS}`)],
    ['Shots hit', (p) => of(p.hits, p.shots)], ['Deer', 'deer'], ['Golden geese', 'goose'], ['Friends hit', (p) => p.oops]]);
  g.result = () => {
    if (g.phase !== 'over') return null;
    if (mode === 'fish') return g.table(total, (p) => `${kgText(p)}, ${p.caught} caught, ${kinds(p)} of ${KINDS} kinds`, (s) => pounds(s));
    if (mode === 'hunt') return g.table(total, (p) => `${p.huntPts} points, ${p.hits} hit`, (s) => `${s} points`);
    return g.table(total, (p) => `${kgText(p)} + ${p.huntPts} points`, (s) => `${s} points`);
  };
  g.left = () => (g.phase === 'intro' ? g.limit : Math.max(0, g.limit - (g.clock - g.start)));
  g.frame = () => ({
    ...g.common(), clock: round(g.clock), part: g.part(), left: round(g.left()),
    kg: players.map((p) => round(p.kg)), huntPts: players.map((p) => p.huntPts),
    fish: players.map((p) => [STATES.indexOf(p.fs), round(p.ft), p.fish, round(p.prog), round(p.tension), round(p.power), round(p.lastKg)]),
    sights: players.map((p) => [round(p.sx), round(p.sy)]),
    fight: players.map((p) => [p.pull, round(p.fishDrift), p.pull && p.tilt * -p.pull >= 0.35 ? 1 : 0, p.lastCm, round(p.leap), g.clock - p.reelAt < 1.2 ? round(p.tilt) : 0]), water, book: players.map((p) => kinds(p)), fresh: players.map((p) => p.fresh),
    prey: g.prey.map((a) => a.map((v, i) => (i >= 4 ? round(v) : v))),
    puffs: g.puffs.map((q) => [q[0], q[1], q[2], q[3], round(q[4])]),
  });
  return g;
}
