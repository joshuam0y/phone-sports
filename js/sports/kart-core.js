// Kart racing: driving, computers, items and laps. Pure, no DOM. Eight karts always race; computers fill the empty seats.
// The road is asked for everything (kart-tracks.js): a kart knows its place on the lap as s (metres) and off (metres right of the middle).
import { trackOf, wrapAngle, MODES } from './kart-tracks.js';
import { add, got, tallies } from '../tally.js';
import { AVATAR_OPTIONS, randomAvatar } from '../avatar.js';
import { pickDrivers, newMind, moods } from './kart-drivers.js';
export { MODES };

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), r2 = (v) => Math.round(v * 100) / 100 || 0;
export const RACERS = 12, GRACE = 3; // twelve karts: the people first, computers fill the rest
/** What a kart can hold; the number is what the scene gets (0 = nothing). */
export const ITEMS = [null,
  { id: 'soda', name: 'Soda rocket' }, { id: 'jelly', name: 'Jelly puddle' }, { id: 'ball', name: 'Beach ball' },
  { id: 'bubble', name: 'Bubble shield' }, { id: 'storm', name: 'Storm cloud' }, { id: 'snack', name: 'Giant snack' },
  { id: 'rod', name: 'Fishing line' }, { id: 'ride', name: 'Flamingo ride' }, { id: 'ducks', name: 'Duck guards' }, { id: 'gum', name: 'Bubble gum' }];
export const [SODA, JELLY, BALL, BUBBLE, STORM, SNACK, ROD, RIDE, DUCKS, GUM] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
export const THING = { jelly: 1, ball: 2, storm: 3, gum: 4 };
// The newer items, in seconds. rod: the line pulls you to the kart in front (at most `reach` metres away), which goes a little slower.
// ride: a flamingo carries you along by itself and nothing can hit you. ducks: how many swim round you, each takes one hit. gum: stuck in a floating bubble.
export const FUN = { rod: 2.4, reach: 90, pull: 1.34, tug: 0.92, ride: 3.4, fly: 1.42, ducks: 3, swim: 12, gum: 1.5, sticky: 0.45 };
export const TIMES = { INTRO: 1.4, COUNT: 3, LAST: 20, CAP: 170, BATTLE: 120 };
// Battle: everybody drives round the arena with three hearts. A hit takes one and gives whoever threw it a point. Without hearts you are a tiny kart:
// nothing can hurt you and you may still throw things. The last one with hearts wins, or whoever has most when the time is up.
export const HEARTS = 3, FIGHTERS = 8;
const FIGHT = [0, 0.4, 3, 5, 2, 0, 1.3, 0, 0, 2, 2.6]; // how likely each item is there
// Speeds in m/s. turn: radians a second with the wheel right over. guide: how much of a bend the kart takes by itself.
// Drifting: hold it longer for more. By hand it pays well; Automatic drift gives a little out of every bend, more than not drifting at all.
export const DRIFT = { some: 0.75, lots: 1.5, boost: 0.7, big: 1.45, auto: 0.17, autoSmall: 0.06, least: 0.2 };
const TINY = 0.55; // how big a kart without hearts is
const OWN = ['v', 'vy', 'prog', 'charge', 'spin', 'safe', 'boost', 'big', 'storm', 'rod', 'hook', 'tug', 'ride', 'gum', 'slowed', 'fly', 'idle', 'leaning', 'help', 'pinned', 'pinTo', 'pinTime']; // what else there is to know about a kart to drive it on
const SIDE = 0.85; // metres from the middle of a kart to its side
export const DRIVE = { top: 25, turn: 1.12, guide: 0.42, gravity: 21, boost: 1.38, rough: 0.62, storm: 0.7, scrape: 0.8, spin: 1.15 };
// How hard computers race, picked in the garage by the host. least and spread: their own speed. wait: how much they slow down for the best
// person when they are ahead. chase: how much they speed up when behind; hunt: on top of that, once that person is more than `from` metres away.
export const CPU = {
  easy: { least: 0.8, spread: 0.105, wait: 0.08, chase: 0.03, hunt: 0.03, from: 60 },
  normal: { least: 0.82, spread: 0.12, wait: 0.09, chase: 0.04, hunt: 0.09, from: 60 },
  hard: { least: 0.885, spread: 0.125, wait: 0.03, chase: 0.09, hunt: 0.34, from: 10 },
};
const NAMES = ['Biscuit', 'Zigzag', 'Moss', 'Pepper', 'Dot', 'Waffles', 'Captain Crumb', 'Noodle', 'Sprocket', 'Olive', 'Pickle', 'Turnip', 'Mochi', 'Dumpling'];
// What stands in the road is solid: half its length along the road and half its width, in metres.
const BLOCKS = { ball: [1.5, 1.5], barrier: [0.4, 1.6], rock: [1.4, 1.4], candy: [0.5, 1.55], robot: [1, 1.1], ghost: [0.9, 1.2], cup: [1.3, 1.3], swing: [0.5, 1.3] };
// How likely each item is, for those in front and for those at the back. In between it is mixed.
const FRONT = [0, 0.5, 3, 3, 2.2, 0, 0, 0, 0, 2.2, 2.5], BACK = [0, 4, 0.5, 1.5, 1, 1.6, 2.2, 2, 2.6, 0, 0];
export const nth = (n) => `${n}${['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? 'th'}`;
export const clockText = (s) => `${Math.floor(s / 60)}:${(Math.floor(s * 10) / 10 % 60).toFixed(1).padStart(4, '0')}`;

// ---------- the garage: looks only, and whether the kart drifts by itself ----------
export const GARAGE = 60; // seconds at most: time to try everything on
export const BODIES = ['Round', 'Pointy', 'Buggy', 'Classic', 'Wagon', 'Pickup'];
export const COLOURS = [['Red', '#e8432e'], ['Orange', '#ff8a3c'], ['Yellow', '#ffd23f'], ['Green', '#2f9a4e'], ['Teal', '#19b5b1'], ['Blue', '#3b6fe0'], ['Purple', '#8a44cf'], ['Pink', '#f27ab0'], ['White', '#f4f1e6'], ['Black', '#2b2f3a']];
/** All paints: the ones people can pick, then a few only computers use, so twelve karts can all differ. */
export const PAINTS = [...COLOURS.map(([, c]) => c), '#c9ee5a', '#8d95a3', '#7a4a2a', '#8fdcff', '#8f9430', '#1d2f6f', '#7d1f3a', '#ffc9a3'];
const apart = (a, b) => { const n = (c, i) => parseInt(String(c).slice(1 + i * 2, 3 + i * 2), 16) || 0; return Math.hypot(...[0, 1, 2].map((i) => n(a, i) - n(b, i))); };
export const WHEEL_KINDS = ['Normal', 'Big', 'Small', 'Wide'];
export const EXTRAS = ['None', 'Flag', 'Roof lights', 'Spare wheel', 'Stripes'];
const LOOKS = { body: BODIES.length, colour: COLOURS.length, wheels: WHEEL_KINDS.length, extra: EXTRAS.length };
/** A look as plain small numbers. colour -1: the colour the player already has. */
export function cleanLook(v = {}) {
  const n = (x, max, d) => (Number.isInteger(x) && x >= 0 && x < max ? x : d);
  return { body: n(v?.body, LOOKS.body, -1), colour: n(v?.colour, LOOKS.colour, -1), wheels: n(v?.wheels, LOOKS.wheels, 0), extra: n(v?.extra, LOOKS.extra, 0) };
}
/** The garage buttons a phone may press: 'look:body:2', 'driftmode:manual', 'done'. Returns the change, or null. */
export function readGarageButton(id) {
  if (id === 'done') return { done: true };
  if (id === 'driftmode:auto' || id === 'driftmode:manual') return { driftAuto: id === 'driftmode:auto' };
  if (id === 'look:colour:none') return { colour: -1 }; // back to the player's own colour
  if (/^level:(easy|normal|hard)$/.test(id)) return { level: id.slice(6) };
  const m = /^look:(body|colour|wheels|extra):(\d)$/.exec(String(id ?? ''));
  if (!m || +m[2] >= LOOKS[m[1]]) return null;
  return { [m[1]]: +m[2] };
}
export const garageButtons = () => [...Object.entries(LOOKS).flatMap(([part, n]) => Array.from({ length: n }, (_, i) => ({ id: `look:${part}:${i}` }))), { id: 'look:colour:none' }, ...Object.keys(CPU).map((l) => ({ id: `level:${l}` })), { id: 'driftmode:auto' }, { id: 'driftmode:manual' }, { id: 'done' }];
/** Over when everybody still connected has tapped Done, or when the time is up. */
export function garageOver(players, time) {
  if (time >= GARAGE) return true;
  const here = players.filter((p) => p.connected !== false);
  return here.length > 0 && here.every((p) => p.ready);
}
/** Up and down tilt of the phone, -1 (back) .. 1 (forward), into what the kart does. */
export function tiltEffect(p) {
  p = clamp(Number(p) || 0, -1, 1);
  return { speed: p > 0 ? 1 + 0.07 * p : 1 + 0.3 * p, turn: p < 0 ? 1 - 0.3 * p : 1 };
}

const BOT_LOOKS = Array.from({ length: RACERS }, (_, i) => ({ body: i % 4, colour: -1, wheels: (i * 3) % 4, extra: (i * 2) % 5 }));
/** Time trial: the best lap of this visit on every track, kept as long as the page is open: { name, time, path: [[x, y, z, dir], every STEP seconds] }. */
const GHOSTS = new Map(), STEP = 0.1;
// Teams: six karts each, every place is worth points and the two sums count.
export const TEAMS = [null, { name: 'Flamingos', color: '#ff6fa8' }, { name: 'Dolphins', color: '#19b5b1' }], POINTS = [15, 12, 10, 8, 7, 6, 5, 4, 3, 2, 1, 0];
/** way: race, battle, trial, teams. ghosts: where the best laps are kept. crew: g.crew() of the race before, for a grand prix: the same karts again, and no garage. */
export function createKarts({ mode, players, random = Math.random, way = 'race', ghosts = GHOSTS, crew = null }) {
  const battle = way === 'battle', trial = way === 'trial', teams = way === 'teams', N = battle ? FIGHTERS : trial ? clamp(players.length, 1, RACERS) : RACERS; // nobody but people in a time trial
  const track = trackOf(battle ? 'arena' : mode), L = track.length, goal = battle ? Infinity : track.laps * L;
  const g = { level: 'normal', way, noBest: battle || teams, ...(trial && { bestKey: `trial/${track.id}` }), mode: track.id, track, phase: 'garage', time: 0, clock: 0, events: [], eventId: 0, lowIsBest: true, things: [], thingId: 0, left: -1,
    players: players.slice(0, N).map((p) => ({ ...p, connected: p.connected !== false, left: p.handed === 'left', away: 0, steer: 0, pitch: 0, ready: false, look: cleanLook({}), driftAuto: true })) };
  const names = NAMES.map((n) => [random(), n]).sort((a, b) => a[0] - b[0]).map((n) => n[1]).filter((n) => !g.players.some((p) => p.name === n));
  const shuffled = PAINTS.map((_, i) => [random(), i]).sort((a, b) => a[0] - b[0]).map((n) => n[1]);
  g.racers = Array.from({ length: N }, (_, i) => (i < g.players.length ? { who: i, name: g.players[i].name, color: g.players[i].color, avatar: g.players[i].avatar }
    : { who: -1, name: names[i - g.players.length], color: PAINTS[0], paint: -1, avatar: { ...randomAvatar(random, { full: true }), hat: 'helmet', costume: AVATAR_OPTIONS.costume[0] } }));
  const drivers = pickDrivers(N - g.players.length, random); g.racers.forEach((r, i) => { if (r.who < 0) r.driver = drivers[i - g.players.length]; });
  if (crew) { // the next race of a grand prix
    g.phase = 'grid'; g.level = crew.level; g.racers = crew.racers.map((r, i) => (r.who >= 0 ? g.racers[i] : { ...r }));
    g.players.forEach((p, i) => { if (crew.players[i]) { p.look = { ...crew.players[i].look }; p.driftAuto = crew.players[i].driftAuto; p.ready = true; } });
  }
  g.crew = () => ({ level: g.level, racers: g.racers, players: g.players.map((p) => ({ look: p.look, driftAuto: p.driftAuto })) });
  const paintOf = (p) => PAINTS[p.look.colour] ?? p.color;
  /** People choose first. A computer whose paint somebody picked, or that has none yet, takes one nobody has. */
  function paintComputers() {
    const people = g.players.map(paintOf), bots = g.racers.filter((r) => r.who < 0), free = (i) => people.every((c) => apart(c, PAINTS[i]) > 60) && !bots.some((b) => b.paint === i);
    for (const b of bots) if (b.paint < 0 || people.some((c) => apart(c, PAINTS[b.paint]) <= 60)) { b.paint = -1; b.paint = shuffled.find(free) ?? shuffled.find((i) => !bots.some((q) => q.paint === i)); b.color = PAINTS[b.paint]; }
  }
  paintComputers();
  /** The paints other people picked: one kart each. */
  g.taken = (id) => g.players.filter((p) => p.id !== id && p.look.colour >= 0).map((p) => p.look.colour);
  g.boxes = track.boxes.flatMap((b) => b.offs.map((off) => ({ s: b.s, off, wait: trial ? Infinity : 0 }))); // no items in a time trial
  // Everybody draws a place on the grid; a computer in front is no use to anyone, so people get the middle rows.
  const spots = Array.from({ length: N }, (_, i) => i), first = Math.max(0, Math.min(3, N - g.players.length - 1));
  const mine = spots.slice(first, first + g.players.length).map((n) => [random(), n]).sort((a, b) => a[0] - b[0]).map((n) => n[1]), rest = spots.filter((n) => !mine.includes(n));
  const pals = new Set(battle ? [] : g.racers.map((r, i) => [r.driver?.skill ?? 9, i]).filter(([, i]) => g.racers[i].who < 0).sort((a, b) => a[0] - b[0]).slice(0, 3).map((n) => n[1])); // the three slowest
  g.karts = g.racers.map((r, i) => {
    const at = track.grid[r.who >= 0 ? mine[i] : rest[i - g.players.length]], p = track.spot(at.s, at.off);
    return { i, who: r.who, x: p.x, y: p.y, z: p.z, dir: p.dir, s: at.s, off: at.off, prog: at.s - L, v: 0, vy: 0, air: false, steer: 0, lean: 0, drift: 0, charge: 0, hop: false, trick: false, flip: false, twist: false, flipIn: 4 + random() * 6, boost: 0, spin: 0, safe: 0,
      big: 0, shield: 0, storm: 0, rod: 0, hook: 0, tug: 0, ride: 0, ducks: 0, swim: 0, gum: 0, item: 0, lap: 1, place: 1, done: 0, bumped: 0, scrape: 0, quiet: 0, early: 0,
      // computers: mind is who is driving, lane is where they like to drive now, wait is until they use what they hold
      mind: newMind(r.driver, random), lane: 0, laneFor: 0, wait: 2, pal: pals.has(i), team: 0, hearts: battle ? HEARTS : 0, pts: 0, out: 0, slid: false, idle: 0 };
  });
  // People take turns choosing sides, then the computers fill both up, so everybody has as many good helpers.
  if (teams) { const size = [0, 0, 0]; for (const k of g.karts) { k.team = k.who >= 0 ? 1 + k.who % 2 : size[1] === size[2] ? 1 + Math.floor(random() * 2) : size[1] < size[2] ? 1 : 2; size[k.team]++; } }
  const mates = (a, b) => teams && a.team === b.team;
  /** What both teams have if everybody comes home as they drive now. */
  g.sums = () => g.karts.reduce((n, k) => { if (k.team) n[k.team - 1] += POINTS[k.place - 1] ?? 0; return n; }, [0, 0]);
  // text is shown in big letters across the whole screen: only for what concerns everybody
  const COUNT = { boost: 'boosts', flip: 'flips', twist: 'flips', use: 'items', hit: 'spins', };
  g.event = (kind, text = '', who = null) => { const k = Object.hasOwn(COUNT, kind) ? g.karts[who] : null; if (k && k.who >= 0 && !k.done && g.phase === 'race') add(g.players[k.who], COUNT[kind]); g.events.push([++g.eventId, kind, text, who]); if (g.events.length > 40) g.events.shift(); };
  const feel = (k, kind, say = '') => { if (k.who >= 0) g.event('feel', say ? `${kind}:${say}` : kind, g.players[k.who].id); };
  g.go = (phase) => { g.phase = phase; g.time = 0; };
  g.slotOf = (id) => g.players.findIndex((p) => p.id === id);
  g.setConnected = (id, on) => { const p = g.players.find((q) => q.id === id); if (p) { if (p.connected && !on) p.away = 0; p.connected = Boolean(on); if (!on) p.steer = 0; } };
  const human = (k) => k.who >= 0 && (g.players[k.who].connected || g.players[k.who].away < GRACE);
  const sideTo = (a, b) => { const d = b - a; return d - L * Math.round(d / L); }; // along the lap, the short way
  const order = () => [...g.karts].sort((a, b) => battle ? b.hearts - a.hearts || b.out - a.out || b.pts - a.pts || a.i - b.i : (a.done && b.done ? a.done - b.done : a.done ? -1 : b.done ? 1 : b.prog - a.prog));
  function rank() { order().forEach((k, i) => { k.place = i + 1; }); }
  rank();

  // ---------- what the phones say ----------
  g.input = (id, msg) => {
    const slot = g.slotOf(id), k = g.karts[slot]; if (!k) return;
    if (msg?.t === 'steer') { g.players[slot].steer = clamp(Number(msg.x) || 0, -1, 1); if (Number.isFinite(msg.p)) g.players[slot].pitch = clamp(msg.p, -1, 1); g.players[slot].upright = msg.u === 1; return; }
    if (msg?.t === 'hop') { hop(k); return; } // a quick pull up of the phone
    if (msg?.t !== 'button') return;
    if (g.phase === 'race' && ['drift', 'flip', 'item'].includes(msg.id)) g.players[slot].presses = (g.players[slot].presses ?? 0) + 1;
    if (g.phase === 'garage') {
      const change = readGarageButton(msg.id), p = g.players[slot]; if (!change) return;
      if (change.done) { p.ready = true; return; }
      if (change.level) { g.level = change.level; return; }
      if ('driftAuto' in change) { p.driftAuto = change.driftAuto; return; }
      if (change.colour >= 0 && g.taken(id).includes(change.colour)) return; // somebody was first
      Object.assign(p.look, change); if ('colour' in change) paintComputers(); return;
    }
    if (k.done) return;
    if (msg.id === 'drift') hop(k);
    if (msg.id === 'flip') flip(k);
    if (msg.id === 'item' && g.phase === 'race') use(k);
  };
  /** A fast flick of the phone toward you: a flip, but only during a jump. Flicked just before the takeoff it still counts. Landing gives a boost. */
  function flip(k) {
    if (g.phase !== 'race' || k.done || k.spin > 0 || k.flip) return;
    if (!k.air || k.hop) { k.flipSoon = g.time + 0.35; return; }
    k.flip = k.trick = true; k.flipSoon = 0; g.event('flip', '', k.i); both(k);
  }
  /** A flip and a turn in the same jump: twice the fun and a longer boost. */
  function both(k) { if (k.flip && k.twist) { g.event('double', '', k.i); feel(k, 'good', 'Double trick!'); } }
  function hop(k) {
    if (g.phase === 'grid') { k.early = g.time; return; }
    if (g.phase !== 'race' || k.spin > 0) return;
    if (k.ride > 0) return; // the flamingo drives
    if (k.air) { if (!k.twist && !k.hop) { k.twist = k.trick = true; g.event('twist', '', k.i); both(k); } return; } // in a jump the kart turns once round
    if (k.drift) { release(k); return; }
    if (k.who >= 0 && !g.players[k.who].driftAuto && Math.abs(g.players[k.who].steer) > 0.22 && k.v > 12) { k.drift = Math.sign(g.players[k.who].steer); k.charge = 0; k.slid = true; g.event('hop', '', k.i); return; }
    k.vy = 4.2; k.y += 0.05; k.air = k.hop = true; g.event('hop', '', k.i);
  }
  g.charged = (k) => k.drift !== 0 && k.charge > DRIFT.some;
  function release(k) {
    let n = k.charge > DRIFT.lots ? DRIFT.big : g.charged(k) ? DRIFT.boost : 0;
    if (k.who < 0 || g.players[k.who].driftAuto) n = n ? DRIFT.auto : k.charge > 0.4 ? DRIFT.autoSmall : 0; // Automatic drift: a small boost coming out
    k.drift = 0; k.charge = 0;
    if (n) speedUp(k, n, n < 0.2);
  }
  function speedUp(k, seconds, quiet) { k.boost = Math.max(k.boost, seconds); if (!quiet) { g.event('boost', '', k.i); feel(k, 'good', 'Boost!'); } }

  // ---------- items ----------
  function draw(k) {
    const u = clamp((k.place - 1) / (N - 1), 0, 1), odds = battle ? [...FIGHT] : FRONT.map((f, i) => f + (BACK[i] - f) * u);
    if (k.place === 1 || g.things.some((t) => t.kind === THING.storm)) odds[STORM] = 0;
    if (k.place === 1) odds[ROD] = 0; // nobody to catch
    if (u < 0.5) odds[RIDE] = 0; // only for those far behind
    let n = random() * odds.reduce((a, b) => a + b, 0), i = 1;
    while (i < ITEMS.length - 1 && (n -= odds[i]) > 0) i++;
    k.item = i; k.wait = (battle ? 3 + random() * 7 : 1 + random() * 3.5) * k.mind.hold;
  }
  const clearOfGap = (s) => { const j = track.gapAt(s); return j ? track.mod(j.s + j.gap + 3) : s; }; // nothing can lie where there is no road
  function use(k) {
    const item = k.item; if (!item || k.spin > 0 || k.ride > 0) return;
    k.item = 0; g.event('use', '', k.i); if (item === SODA || item === SNACK) g.event(ITEMS[item].id, '', k.i); // these two have a sound of their own
    const add = (o) => { g.things.push({ id: ++g.thingId % 900000, owner: k.i, age: 0, ...o }); if (g.things.length > 24) g.things.splice(g.things.findIndex((t) => t.kind !== THING.storm), 1); };
    if (item === SODA) speedUp(k, 1.9, true);
    if (item === JELLY) add({ kind: THING.jelly, s: clearOfGap(track.mod(k.s - 3.4)), off: k.off, r: 1.5 });
    if (item === BALL) add({ kind: THING.ball, s: track.mod(k.s + 3), off: k.off, r: 1.1, v: Math.max(k.v, 18) + 15, side: Math.sin(wrapAngle(k.dir - track.at(k.s).dir)) * 6 });
    if (item === BUBBLE) { k.shield = 7; g.event('shield', '', k.i); }
    if (item === SNACK) { k.big = 6.5; k.storm = 0; }
    if (item === GUM) add({ kind: THING.gum, s: clearOfGap(track.mod(k.s - 3.6)), off: k.off, r: 1.4 });
    if (item === DUCKS) { k.ducks = FUN.ducks; k.swim = FUN.swim; g.event('ducks', '', k.i); }
    if (item === RIDE) { k.ride = FUN.ride; k.storm = k.gum = k.drift = k.charge = k.rod = 0; g.event('ride', '', k.i); }
    if (item === ROD) {
      const next = order()[k.place - 2];
      if (next && next !== k && !next.done && next.prog - k.prog < FUN.reach) { k.rod = FUN.rod; k.hook = next.i; g.event('rod', '', k.i); } else speedUp(k, 1.2); // nobody near enough: a boost instead
    }
    if (item === STORM) { const top = order().find((q) => !q.done && q !== k && !mates(q, k)); if (top) add({ kind: THING.storm, target: top.i, s: top.s, off: top.off, r: 1.8, life: 5 }); }
  }
  /** Something is about to hit this kart. True when its bubble, its ducks or its size take care of it. */
  function guarded(k) {
    if (k.shield > 0) { k.shield = 0; k.safe = 1; g.event('pop', '', k.i); return true; }
    if (k.ducks > 0) { k.ducks--; k.safe = 0.6; g.event('quack', '', k.i); return true; }
    return k.big > 0;
  }
  /** Into the gum: no spin, the kart only floats along slowly in a big pink bubble. */
  function stick(k, by) {
    if (k.safe > 0 || k.spin > 0 || k.done || k.ride > 0 || k.gum > 0 || k.out) return false;
    if (guarded(k)) return true;
    k.gum = FUN.gum; k.safe = FUN.gum + 1; k.drift = k.charge = k.boost = k.rod = 0; k.v *= 0.7; g.event('gum', '', k.i); if (battle) wound(k, by); else feel(k, 'bad', 'Bubble gum!');
    return true;
  }
  /** by: the kart whose item it was. */
  function strike(k, by = null) {
    if (k.safe > 0 || k.spin > 0 || k.done || k.ride > 0 || k.out) return false;
    if (guarded(k)) return true;
    k.spin = DRIVE.spin; k.drift = k.charge = k.boost = 0; k.safe = DRIVE.spin + 1.6; k.v *= 0.55; g.event('hit', '', k.i); if (battle) wound(k, by); else feel(k, 'bad', 'Spun out!');
    return true;
  }
  function wound(k, by) {
    k.hearts--; k.safe = 4;
    if (by && by !== k) { by.pts++; feel(by, 'good', 'Hit! +1 point'); }
    if (k.hearts > 0) { feel(k, 'bad', k.hearts === 1 ? 'Ouch! 1 heart left' : `Ouch! ${k.hearts} hearts left`); return; }
    k.out = g.clock; k.big = k.shield = k.ducks = 0; g.event('out', '', k.i); feel(k, 'bad', 'You’re a tiny kart now!');
  }
  function moveThings(dt) {
    for (const t of g.things) {
      t.age += dt;
      if (t.kind === THING.storm) {
        const k = g.karts[t.target]; t.s = k.s; t.off = k.off; t.x = k.x; t.z = k.z; t.y = k.y + 4;
        if (t.age > 0.8) { if (k.shield > 0) { k.shield = 0; t.gone = true; g.event('pop', '', k.i); } else if (k.big <= 0 && k.ride <= 0) k.storm = 0.2; }
        if (t.age > t.life || k.done) t.gone = true;
        continue;
      }
      if (t.kind === THING.ball) {
        // It rolls after the road and leans toward the next kart, but never sharply: it can be dodged.
        const next = g.karts.filter((k) => k.i !== t.owner && !k.done).map((k) => [sideTo(t.s, k.s), k]).filter(([d]) => d > 0 && d < 35).sort((a, b) => a[0] - b[0])[0]?.[1], w = track.at(t.s).w;
        if (next) t.side += clamp((next.off - t.off) * 3 - t.side, -7, 7) * dt * 2.2;
        t.s = track.mod(t.s + t.v * dt); t.off += t.side * dt;
        if (Math.abs(t.off) > w) { t.off = clamp(t.off, -w, w); t.side *= -0.8; }
        if (t.age > 6) t.gone = true;
      } else if (t.age > 45) t.gone = true;
      const p = track.spot(t.s, t.off), over = track.gapAt(t.s); t.x = p.x; t.z = p.z; t.y = p.y + (over ? Math.sin(track.mod(t.s - over.s) / over.gap * Math.PI) * 5 + over.h * (1 - track.mod(t.s - over.s) / over.gap) : 0) + (t.kind === THING.ball ? t.r + Math.abs(Math.sin(t.age * 6)) * 1.1 : 0);
      for (const k of g.karts) if (!t.gone && (k.i !== t.owner || !battle && t.age > 1.5) && (k.i === t.owner || !mates(k, g.karts[t.owner] ?? k)) && Math.hypot(k.x - t.x, k.z - t.z) < t.r + 0.8 && k.y - t.y < 1 && t.y - k.y < 4) if (t.kind === THING.gum ? stick(k, g.karts[t.owner]) : strike(k, g.karts[t.owner])) { t.gone = true; const by = g.karts[t.owner]; if (k.spin > 0 && by !== k && by?.who >= 0) add(g.players[by.who], 'hits'); }
    }
    g.things = g.things.filter((t) => !t.gone);
  }

  // ---------- computers ----------
  function think(k, dt) {
    const m = k.mind, here = track.at(k.s), clear = !k.air && !track.gapAt(k.s + 25) && ![...track.ramps, ...track.blocks, ...track.falls].some((h) => { const d = sideTo(k.s, h.s); return d > -30 && d < 40; });
    const wobble = moods(m, dt, { bend: here.bend, lap: k.lap, clock: g.clock, safe: clear && k.spin <= 0 && k.v > 14 && !k.done && g.phase === 'race' }, random);
    k.laneFor -= dt;
    if (k.laneFor <= 0) { k.laneFor = m.stay[0] + random() * (m.stay[1] - m.stay[0]); k.lane = (random() - 0.5) * (battle ? 20 : 9 * m.lane); m.pads = random() < 0.35 + 0.4 * m.skill; m.wary = random() < 0.4 + 0.5 * m.skill; }
    let want = k.lane;
    { const b = track.at(k.s + 14).bend; if (!battle && Math.abs(b) > 0.008) want += Math.sign(b) * m.line * 3.4 * Math.min(1, Math.abs(b) / 0.02); } // the inside of the bend, or wide
    if (g.phase === 'race' && !k.done) { // the others: line up with a ball in hand, shove, or make room
      let near = null, far = 99; for (const q of g.karts) { if (q === k || q.done || q.out || mates(k, q)) continue; const d = sideTo(k.s, q.s); if (k.item === BALL ? d > 4 && d < 32 && d < far : Math.abs(d) < 5 && Math.abs(q.off - k.off) < 5 && Math.abs(d) < far) { near = q; far = Math.abs(d); } }
      m.calm = Math.max(0, m.calm - dt);
      if (near && k.item === BALL) want = near.off;
      else if (near && m.shove < 0) want += Math.sign(k.off - near.off || 1) * 1.8;
      else if (near && m.shove > 0 && m.calm <= 0) { want = near.off; m.cross += dt; if (m.cross > 0.5 + m.shove) { m.cross = 0; m.calm = 3 + random() * 6; } } // a push, and then it is good again for a while
    }
    if (!k.item) for (const b of g.boxes) { const d = sideTo(k.s, b.s); if (b.wait <= 0 && d > 3 && d < 45 && Math.abs(b.off - k.off) < Math.abs(want - k.off) + 2.5) { want = b.off; if (Math.abs(b.off - k.lane) < 2) break; } }
    for (const p of track.pads) { const d = sideTo(k.s, p.s); if (Math.abs(p.off) < track.w && d > 0 && d < 40 && m.pads) want = p.off; }
    for (const t of g.things) if (t.kind === THING.jelly || t.kind === THING.gum) { const d = sideTo(k.s, t.s); if (d > 0 && d < 22 && Math.abs(t.off - want) < 2.4 && m.wary) want = t.off + (k.off > t.off ? 3 : -3); }
    for (const p of track.ramps) { // over a ramp or well past it, never into its side
      const d = sideTo(k.s, p.s), out = Math.abs(d <= 0 ? k.off : want) > (d <= 0 ? p.w : p.w - 0.3);
      if (d < 45 && d > -p.len) want = out ? Math.sign(d <= 0 ? k.off : want) * Math.max(Math.abs(want), p.w + 1.7) : clamp(want, 0.9 - p.w, p.w - 0.9);
    }
    for (const h of track.blocks) { // round whatever slides or swings across the road, on the side with more room by the time they get there
      const d = sideTo(k.s, h.s); if (d < -2 || d > 45) continue;
      const when = g.clock + Math.max(0, d) / Math.max(10, k.v), w = track.at(h.s).w, at = hazardOff(track, h, when), room = (BLOCKS[h.kind] ?? BLOCKS.ball)[1] + 1.5;
      if (Math.abs(want - at) < room) want = at + (at > 0 ? -room : room) * (Math.abs(at) < 1 && k.off * at > 0 && Math.abs(k.off) + room < w ? -1 : 1);
    }
    for (const h of track.falls) { // a rock that comes down when they get there
      const d = sideTo(k.s, h.s); if (d < 0 || d > 45) continue;
      const f = fallAt(track, h, g.clock + d / Math.max(10, k.v)); if (Math.abs(f.left) < 0.6 && Math.abs(want - f.off) < 3.6) want = f.off + (f.off > 0 ? -3.6 : 3.6);
    }
    const ahead = m.look + k.v * 0.35, c = track.at(k.s + ahead); want = clamp(want, -c.w + 1.6, c.w - 1.6);
    if (track.split) { // a few of them drive behind the wall each lap; whoever is there already stays in that lane
      const u = track.mod(k.s - track.cut.s0 + 30), wall = track.splitAt(k.s), there = wall && (k.off - wall.at) * track.split.side > 0;
      if (there || (!wall && u < 60 && m.split)) want = track.split.side * (u < 22 ? c.w - 1 : c.w + track.cut.extra * 0.55);
    }
    if (track.secret) { // now and then one of them knows the hidden lane
      const q = track.secret, u = track.mod(k.s - q.s0 + 30), wall = track.hedgeAt(k.s), there = wall && (k.off - wall.at) * q.side > 0;
      if (there || (!wall && u < 30 + q.mouth && m.secret)) want = q.side * (u < 24 ? c.w - 1 : c.w + 5);
    }
    const x = c.x + Math.cos(c.dir) * want, z = c.z + Math.sin(c.dir) * want, err = wrapAngle(Math.atan2(x - k.x, k.z - z) - k.dir);
    if (k.item && !k.done && (k.wait -= dt) <= 0) {
      const near = g.karts.some((q) => q !== k && sideTo(k.s, q.s) > 3 && sideTo(k.s, q.s) < 30), chased = g.karts.some((q) => q !== k && sideTo(q.s, k.s) > 3 && sideTo(q.s, k.s) < 20), calm = Math.abs(track.at(k.s + 15).bend) < 0.02;
      if (k.item === BALL ? near : k.item === JELLY || k.item === GUM ? chased : k.item === RIDE ? calm : k.item === SODA ? calm : true) use(k); else k.wait = 0.4;
    }
    k.flipIn -= dt;
    if (k.flipIn <= 0 && k.air && !k.hop && k.vy > 1) { k.flipIn = (7 + random() * 8) / m.flips; if (g.phase === 'race' && !k.done && k.v > 14) flip(k); }
    return clamp(err * m.grip + wobble, -1, 1);
  }

  // ---------- driving ----------
  /** The kart touches something solid on its `side` (1 = right) and slides along it, slower the straighter it hit. */
  function wall(k, n, side, dt) {
    const e = track.at(n.s), into = Math.sin(wrapAngle(k.dir - e.dir)) * side;
    // Only pushed sideways, off the wall: put back on the measured line instead, a kart far out in a bend would jerk along it.
    const ax = Math.cos(e.dir), az = Math.sin(e.dir), slip = clamp((k.x - e.x) * -az + (k.z - e.z) * ax, -1.5, 1.5);
    k.x = e.x + ax * n.off - az * slip; k.z = e.z + az * n.off + ax * slip;
    k.scrape = 0.3; if (!k.quiet) { k.quiet = 0.45; g.event('scrape', '', k.i); }
    if (into > 0.05) { k.v *= 1 - clamp(into, 0, 1) * 0.35 * Math.min(1, dt * 12); k.dir -= wrapAngle(k.dir - e.dir) * Math.min(1, dt * 9); if (into > 0.25 && !k.bumped) { k.bumped = 0.7; g.event('bump', '', k.i); } }
  }
  /** Off the lip of a big jump. The push is worked out so that everybody, slow or fast, comes down behind the gap. */
  function launch(k, j) {
    k.fly = k.v = Math.max(k.v, (j.gap + 4) / j.time); k.air = true; k.hop = k.trick = k.flip = k.twist = false; k.drift = k.charge = 0;
    const lands = track.ground(track.mod(j.s + k.v * j.time), k.off); k.y = Math.max(k.y, track.ground(j.s, k.off)); // the road behind may lie lower
    k.vy = (lands - k.y) / j.time + DRIVE.gravity * j.time / 2; g.event('launch', '', k.i); if (k.flipSoon > g.time) flip(k);
  }
  /** Rocks: whoever is under one when it lands is bumped into the air and slowed. It breaks at once, so nothing stands in the way. */
  function rocks(dt) {
    for (const h of track.falls) {
      const f = fallAt(track, h, g.clock); if (f.left > 0 || f.left <= -dt) continue;
      for (const k of g.karts) if (!k.done && k.safe <= 0 && k.big <= 0 && k.ride <= 0 && Math.hypot(sideTo(h.s, k.s), k.off - f.off) < 2.5 && k.y - track.ground(k.s, k.off) < 2.5) {
        if (k.shield > 0) { k.shield = 0; k.safe = 1; g.event('pop', '', k.i); continue; }
        k.slowed = 0.6; k.v *= 0.6; k.safe = 1.6; k.drift = k.charge = 0; k.vy = 6; k.y += 0.35; k.air = true; k.hop = false; g.event('bump', '', k.i); feel(k, 'bad', 'Ouch!');
      }
    }
  }
  /** The wheel of a kart that a flamingo carries: along the middle of the road, or of the lane it is in. */
  function carried(k) { const w = track.wallAt(k.s), c = track.spot(k.s + 14, w && (k.off - w.at) * w.side > 0 ? w.at + w.side * 4.4 : 0); return clamp(wrapAngle(Math.atan2(c.x - k.x, k.z - c.z) - k.dir) * 2.3, -1, 1); }
  /** The fishing line: pulls until the other kart is reached. */
  function reel(k) {
    if (k.rod <= 0) return; const q = g.karts[k.hook];
    if (q.done || q.prog - k.prog < 5) { k.rod = 0; if (!q.done) speedUp(k, 0.5, true); } else q.tug = 0.1;
  }
  function drive(k, dt, pack, best, slow) {
    const me = human(k) && !k.done, c = track.at(k.s);
    const person = me ? g.players[k.who] : null;
    const tilt = me && g.phase === 'race' ? tiltEffect(person.pitch) : { speed: 1, turn: 1 };
    const wish = k.ride > 0 ? carried(k) : !me ? think(k, dt) : person.steer;
    k.steer += (wish - k.steer) * (1 - Math.exp(-dt * 12));
    for (const t of ['boost', 'spin', 'safe', 'big', 'shield', 'storm', 'bumped', 'scrape', 'quiet', 'rod', 'tug', 'ride', 'swim', 'gum']) k[t] = Math.max(0, k[t] - dt);
    if (k.swim <= 0) k.ducks = 0;
    reel(k);
    // People who fall behind the pack (fourth place) go faster, a little at first and up to 18% from 150 m. The first three get nothing.
    const gap = Math.max(0, pack - k.prog);
    let help = gap < 40 ? gap * 0.0015 : Math.min(0.18, 0.06 + (gap - 40) * 0.0011);
    if (k.idle > 4) help = Math.min(help, 0.03);
    // Most computers race the best person, a few percent faster or slower, and hard when that person gets away. The last three keep the slowest person company.
    if (k.guessed) help = k.help; else if (battle || trial) help = 0; else if (!me && best !== null) { const pal = k.pal && slow !== null, d = (pal ? slow - 14 + 22 * Math.sin(g.clock / 6 + k.i * 2.1) : best) - k.prog; help = pal ? (d < 0 ? Math.max(-1, d / 22) * 0.18 : Math.min(1, d / 120) * 0.055) : Math.max(-1, d / 140) * (d < 0 ? CPU[g.level].wait : 0) + clamp(d / 60, 0, 1) * CPU[g.level].chase + clamp((d - CPU[g.level].from) / 60, 0, 1) * CPU[g.level].hunt; }
    const rough = Math.abs(k.off) > c.w && !k.air && k.boost <= 0 && k.big <= 0 && k.ride <= 0 && track.cutAt(k.s, k.off) < 0.5;
    let top = DRIVE.top * (me ? 1 : k.done ? 0.8 : (CPU[g.level].least + CPU[g.level].spread * k.mind.skill + k.mind.today + k.mind.form) * (k.mind.slip > 0 ? 0.88 : 1)) * (1 + help) * (1 - 0.07 * Math.abs(k.steer));
    if (rough) top *= DRIVE.rough;
    if (me && k.idle > 5) top *= 0.92; // rolling along by itself is never the quick way
    if (k.scrape > 0) top *= DRIVE.scrape;
    if (k.slowed > 0) top *= 0.7;
    if (k.storm > 0) top *= DRIVE.storm;
    if (k.big > 0) top *= 1.07;
    if (k.ride > 0) top *= FUN.fly; else if (k.boost > 0) top *= DRIVE.boost;
    if (k.rod > 0 && k.ride <= 0 && k.boost <= 0) top *= FUN.pull;
    if (k.tug > 0) top *= FUN.tug;
    if (k.gum > 0) top *= FUN.sticky;
    if (track.coast) top *= 1 + clamp((track.at(k.s - 2).y - track.at(k.s + 2).y) / 4 * track.coast, 0, 0.22); // rolling down
    top *= tilt.speed; // lean forward: a bit faster; lean back: brake
    if (k.spin > 0) top = 5;
    if (me && person.upright && !k.air && k.ride <= 0) top = 0; // the phone is no wheel like this: the kart rolls out and waits
    k.v += (top - k.v) * (1 - Math.exp(-dt * (k.v > top ? (k.spin > 0 ? 3 : 1.4) : k.boost > 0 ? 4 : 1.15)));

    if (k.drift) {
      k.charge += dt * (0.7 + 0.6 * Math.abs(k.steer));
      k.loose = k.steer * k.drift < (k.autoDrift ? 0.08 : 0.1) ? (k.loose ?? 0) + dt : 0; // a wobble of the hand does not end it
      if (k.loose > (k.autoDrift ? 0 : 0.12) || k.charge > 3.2) release(k);
    }
    // Automatic drift: turn into a bend for a moment and the kart starts to slide; straighten it and the slide ends. It never steers.
    k.leaning = (me ? person.driftAuto : k.who < 0 && k.mind.slides) && g.phase === 'race' && !k.drift && !k.air && k.spin <= 0 && k.ride <= 0 && k.v > 12 && k.steer * Math.sign(c.bend) > 0.24 && Math.abs(c.bend) > 0.008 ? (k.leaning ?? 0) + dt : 0;
    if (k.leaning > 0.2) { k.drift = Math.sign(k.steer); k.charge = k.leaning = 0; k.slid = k.autoDrift = true; }
    if (!k.drift) k.autoDrift = false;
    const steer = k.autoDrift ? k.steer * 1.15 : k.drift ? k.drift * (DRIFT.least + (1.4 - DRIFT.least) * Math.max(0, k.steer * k.drift)) : k.steer;
    const grip = k.air ? 0.45 : 1, pace = clamp(k.v / 9, 0, 1);
    k.idle = Math.abs(k.steer) < 0.06 ? k.idle + dt : 0; // nobody at the wheel gets less of it
    // Near the edge people get a hand: more of the bend, and gently back to the middle. Steering outward on purpose fades it a little.
    const wall0 = track.wallAt(k.s), hall = Boolean(wall0) && (k.off - wall0.at) * wall0.side > 0, enter = track.mouthAt(k.s) * k.steer > 0.2; // behind the wall the lane is a road of its own
    const side = Math.sign(k.off), edge = me && !hall && !enter ? clamp((Math.abs(k.off) - c.w + 4.5) / 4.5, 0, 1) : 0, hand = edge * edge * (3 - 2 * edge) * (1 - 0.25 * clamp(k.steer * side - 0.3, 0, 0.7) / 0.7) * (k.idle > 4 ? 0.2 : 1);
    const guide = k.air || hall ? 0.9 : DRIVE.guide + (0.95 - DRIVE.guide) * hand; // in the air the wheel does little, so the kart follows the road
    if (k.spin <= 0) { k.dir += (steer * DRIVE.turn * grip * pace * tilt.turn + c.bend * k.v * guide) * dt; const lean = wrapAngle(k.dir - c.dir) * side + 0.2; if (hand && lean > 0) k.dir -= side * lean * hand * 4.5 * dt; }
    else k.dir += c.bend * k.v * dt;
    // The kart never ends up facing the wrong way, and the verge turns it gently back to the road.
    const rel = wrapAngle(k.dir - c.dir), out = Math.abs(k.off) - c.w + 0.5;
    if (Math.abs(rel) > 0.95) k.dir -= (rel - Math.sign(rel) * 0.95) * (1 - Math.exp(-dt * 10));
    if (out > 0 && rel * k.off > 0 && track.cutAt(k.s, k.off) < 0.5) k.dir -= rel * (1 - Math.exp(-dt * (1.2 + 2.5 * clamp(out / track.verge, 0, 1))));

    k.x += Math.sin(k.dir) * k.v * dt; k.z -= Math.cos(k.dir) * k.v * dt;
    const n = track.near(k.x, k.z, k.s), limit = track.at(n.s).w + track.verge - 1 + track.cutRoom(n.s, n.off);
    if (Math.abs(n.off) > limit) { // the soft fence: slide along it
      n.off = Math.sign(n.off) * limit;
      if (k.fly) { const e = track.at(n.s); k.x = e.x + Math.cos(e.dir) * n.off; k.z = e.z + Math.sin(e.dir) * n.off; k.dir = e.dir; } // over a gap there is no fence to scrape along
      else wall(k, n, Math.sign(n.off), dt);
    }
    // The wall or hedge beside a shortcut: solid on both sides.
    const wall1 = track.wallAt(n.s);
    if (wall1 && Math.abs(n.off - wall1.at) < wall1.room) { const to = Math.sign(k.off - wall1.at) || -wall1.side; n.off = wall1.at + to * wall1.room; wall(k, n, -to, dt); }
    // A ramp is solid: up its front and over, or along its side as along a wall. High enough in the air, a kart may still land on it.
    for (const p of track.ramps) {
      const u = sideTo(p.s, n.s), was = Math.abs(k.off), side = Math.sign(k.off), reach = p.w + SIDE;
      if (u < 0 || u > p.len || was < p.w || n.off * side >= reach) continue;
      if (k.y > track.ground(n.s, side * p.w) - 0.45) continue; // over it, or at the front where it is still flat
      n.off = side * Math.min(reach, Math.max(was, n.off * side) + 7 * dt); // half in front of a corner: eased out past it
      wall(k, n, -side, dt);
    }
    // Whatever slides across the road is solid too: the kart stops against it and is eased round the nearer side, never through.
    if (g.phase !== 'grid') for (const h of track.blocks) {
      const [long, wide] = BLOCKS[h.kind] ?? BLOCKS.ball, ds = sideTo(h.s, n.s), at = hazardOff(track, h, g.clock), d = n.off - at, room = [long + 1, wide + SIDE];
      if (k.ride > 0 || Math.abs(ds) >= room[0] || Math.abs(d) >= room[1] || k.y - track.ground(h.s, at) > 2 || swingUp(h, g.clock) > SWING.clear) continue;
      const w = track.at(h.s).w; let to = Math.sign(d) || 1;
      if (Math.abs(at + to * room[1]) > w) to = -Math.sign(at); // no room on that side of the road
      if (k.pinned > 0 && k.pinTo && Math.abs(at + k.pinTo * room[1]) < w + 1) to = k.pinTo; // it was eased this way already: no going back and forth
      if (to !== k.pinTo || k.pinned <= 0) k.pinTime = 0; k.pinTo = to; k.pinned = 0.5; k.pinTime += dt;
      const was = sideTo(h.s, k.s), flat = Math.abs(d) < room[1] - 0.3 && (Math.abs(was) >= room[0] - 0.35 || Math.abs(ds) > Math.abs(d) * room[0] / room[1]); // only a corner in the way: past it
      if (flat) { n.s = track.mod(h.s + (Math.sign(was) || -1) * room[0]); n.off += to * (6.5 + Math.min(9, 14 * Math.max(0, k.pinTime - 0.35))) * dt; k.v = Math.min(k.v, 7); } else n.off = at + (Math.sign(d) || 1) * room[1];
      const e = track.spot(n.s, n.off); k.x = e.x; k.z = e.z;
      if (g.phase === 'race' && !k.done && k.safe <= 0) { k.slowed = 0.6; k.v *= 0.7; k.safe = 1.4; g.event('bump', '', k.i); feel(k, 'bad', 'Ouch!'); }
    }
    const step = sideTo(k.s, n.s), from = k.s; k.prog += step; k.s = n.s; k.off = n.off;
    for (const j of track.jumps) if (sideTo(from, j.s) >= 0 && sideTo(j.s, k.s) > 0) { launch(k, j); break; }

    // Up and down: the ground carries the kart until it drops away faster than the kart can fall.
    const floor = track.ground(k.s, k.off), was = k.y;
    k.vy -= DRIVE.gravity * track.pull(k.s) * dt; k.y += k.vy * dt;
    if (k.fly) k.v = Math.max(k.v, k.fly); // nothing slows a kart over a gap, not even a spin
    if (k.y <= floor || (!k.air && k.y - floor < 0.3)) {
      if (k.air) {
        if (k.hop && Math.abs(k.steer) > 0.22 && k.v > 12) { k.drift = Math.sign(k.steer); k.charge = 0; k.slid = true; }
        if (!k.hop) g.event('land', '', k.i);
        if (k.trick) speedUp(k, k.flip && k.twist ? 1.5 : 0.9);
      }
      k.air = k.hop = k.trick = k.flip = k.twist = false; k.fly = 0; k.y = floor; k.vy = clamp((floor - was) / dt, -6, 9);
    } else if (!k.air) { k.air = true; k.drift = k.charge = 0; if (k.flipSoon > g.time) flip(k); }

    for (const p of track.pads) { const u = sideTo(p.s, k.s); if (!k.air && u > 0 && u < p.len && Math.abs(k.off - p.off) < p.w + 0.6) { if (k.boost < 0.5) g.event('boost', '', k.i); k.boost = Math.max(k.boost, 0.85); } }
    k.slowed = Math.max(0, (k.slowed ?? 0) - dt); k.pinned = Math.max(0, (k.pinned ?? 0) - dt);
    for (const b of g.boxes) if (b.wait <= 0 && Math.abs(sideTo(k.s, b.s)) < 1.5 && Math.abs(b.off - k.off) < 1.6 && !k.done && k.y - floor < 2.2) { b.wait = battle ? 6 : 3.5; g.event('box', '', k.i); if (!k.item) { draw(k); feel(k, 'good', `${ITEMS[k.item].name}!`); } }
    k.lean += ((k.drift ? k.drift * 0.3 : k.steer * 0.16) - k.lean) * (1 - Math.exp(-dt * 9));

    const lap = battle ? 1 : clamp(Math.floor(k.prog / L) + 1, 1, track.laps);
    if ((lap > k.lap || k.prog >= goal) && !k.done && k.who >= 0) { const p = g.players[k.who], took = g.clock - (k.lapAt ?? 0); k.lapAt = g.clock; (p.tally ??= {}).lap = Math.min(p.tally.lap ?? Infinity, took); if (trial && !k.guessed) lapDone(k, took); }
    k.help = help;
    if (trial && !k.guessed) record(k);
    if (lap > k.lap && !k.done) { k.lap = lap; g.event(lap === track.laps ? 'last lap' : 'lap', '', k.i); }
    if (k.prog >= goal && !k.done) {
      k.done = Math.max(0.1, g.clock - (k.prog - goal) / Math.max(5, k.v)); k.item = k.ducks = k.ride = k.rod = k.gum = 0; k.drift = 0; rank();
      if (g.left < 0) g.left = trial ? 40 : TIMES.LAST;
      g.event('finish', '', k.i); if (!trial) feel(k, 'good', `${nth(k.place)} place!`);
    }
  }
  const wide = (k) => (k.big ? 1.6 : k.out ? TINY : 1);
  // ---------- time trial: a lap is timed from the start line, and the best one drives along as a ghost ----------
  function lapDone(k, took) {
    const best = ghosts.get(track.id), fresh = !best || took < best.time;
    if (fresh) ghosts.set(track.id, { name: String(g.players[k.who].name).slice(0, 14), time: took, path: k.path });
    feel(k, 'good', `${fresh ? 'Best lap! ' : 'Lap '}${clockText(took)}`); if (fresh) g.event('best', '', k.i);
    k.path = null;
  }
  function record(k) {
    if (k.done || k.prog < 0) return;
    if (!k.path) { k.lapAt ||= g.clock; k.path = []; k.ghost = ghosts.get(track.id) ?? null; }
    if (g.clock - k.lapAt >= k.path.length * STEP) k.path.push([r2(k.x), r2(k.y), r2(k.z), r2(k.dir)]);
  }
  /** Where the ghost of this kart is now: x, y, z, dir and whether there is one. */
  function ghostOf(k) {
    const path = k.ghost?.path; if (!path?.length || k.done || !k.path) return [0, 0, 0, 0, 0];
    const at = (g.clock - k.lapAt) / STEP, i = Math.floor(at), a = path[i], b = path[i + 1]; if (!a || !b) return [0, 0, 0, 0, 0]; // it is home already
    return [...a.map((v, q) => r2(v + (b[q] - v) * (at - i))), 1];
  }
  function bumps() {
    for (let a = 0; a < N; a++) for (let b = a + 1; b < N; b++) {
      const p = g.karts[a], q = g.karts[b], dx = q.x - p.x, dz = q.z - p.z, reach = 0.95 * (wide(p) + wide(q)), d = Math.hypot(dx, dz);
      if (d >= reach || Math.abs(p.y - q.y) > 2 || p.ride > 0 || q.ride > 0) continue;
      if (mates(p, q)) { /* friends never spin each other */ } else if (p.big && !q.big) strike(q, p); else if (q.big && !p.big) strike(p, q);
      const heavy = p.big && !q.big ? 0.1 : q.big && !p.big ? 0.9 : 0.5, push = (reach - d) * 0.6, nx = d > 0.01 ? dx / d : 1, nz = d > 0.01 ? dz / d : 0;
      p.x -= nx * push * heavy; p.z -= nz * push * heavy; q.x += nx * push * (1 - heavy); q.z += nz * push * (1 - heavy);
      if (!p.bumped && !q.bumped) { p.bumped = q.bumped = 0.6; g.event('bump', '', p.who >= 0 ? a : b); }
    }
  }

  function step(dt) {
    g.time += dt;
    for (const p of g.players) p.away = p.connected ? 0 : p.away + dt;
    if (g.phase === 'garage') {
      if (garageOver(g.players, g.time)) { g.go('grid'); g.said = undefined; }
      return;
    }
    if (g.phase === 'grid') {
      const n = Math.ceil(TIMES.INTRO + TIMES.COUNT - g.time);
      if (n > 0 && n <= 3 && n !== g.said) { g.said = n; g.event('count', '', n); }
      if (g.time >= TIMES.INTRO + TIMES.COUNT) {
        const end = g.time; g.go('race'); g.event('go');
        for (const k of g.karts) if (k.early && end - k.early < 0.55) speedUp(k, 1); // hopped right before the start
        for (const k of g.karts) if (k.who < 0 && !battle) { if (random() < k.mind.start * (0.4 + 0.6 * k.mind.skill)) speedUp(k, 0.5 + random() * 0.5, true); else if (random() < 0.25) k.slowed = 0.4 + random() * 0.7; } // so do some computers, and some sleep
      }
      return;
    }
    if (g.phase === 'over') { for (const k of g.karts) drive(k, dt, k.prog, null, null); bumps(); return; }
    g.clock += dt;
    const racing = g.karts.filter((k) => !k.done), people = racing.filter(human), pack = order()[Math.min(3, N - 1)].prog;
    const best = people.length ? Math.max(...people.map((k) => k.prog)) : null, awake = people.filter((k) => k.idle <= 4), slow = awake.length ? Math.min(...awake.map((k) => k.prog)) : null;
    for (const b of g.boxes) b.wait = Math.max(0, b.wait - dt);
    for (const k of g.karts) drive(k, dt, pack, best, slow);
    rocks(dt); bumps(); moveThings(dt); rank();
    if (battle) {
      g.left = Math.max(0, TIMES.BATTLE - g.clock); const alive = g.karts.filter((k) => k.hearts > 0);
      if (alive.length > 1 && !alive.some((k) => k.who >= 0)) g.quiet = (g.quiet ?? 4) - dt; // only computers are left: a last look at it
      if (alive.length < 2 || g.left <= 0 || g.quiet <= 0) finish();
      return;
    }
    if (g.left > 0) g.left = Math.max(0, g.left - dt);
    const someone = g.karts.some((k) => k.who >= 0 && human(k)), waiting = g.karts.some((k) => k.who >= 0 && !k.done && (human(k) || !someone));
    if (!waiting && g.quiet === undefined) g.quiet = 1.6; // everybody at a phone is home
    if (g.quiet !== undefined) g.quiet -= dt;
    if (g.left === 0 || g.quiet <= 0 || g.clock > TIMES.CAP) finish();
  }
  function finish() {
    // Whoever is still on the road gets the time they were heading for.
    if (battle) for (const k of g.karts) k.final = g.clock;
    let last = Math.max(g.clock, ...g.karts.map((k) => k.done));
    for (const k of order()) { k.final = k.done || (last = Math.max(last + 0.1, g.clock + Math.max(0, goal - k.prog) / (DRIVE.top * 0.9))); }
    rank(); g.standing = order().map((k) => k.i);
    g.go('over'); const top = g.racers[g.standing[0]]; g.event('over', `${top.name} wins!`, g.standing[0]);
    for (const k of g.karts) k.done ||= k.final;
  }
  g.update = (dt) => { dt = clamp(Number(dt) || 0, 0, 0.1); const n = Math.ceil(dt / (1 / 60) - 0.01); for (let i = 0; i < n; i++) step(dt / n); };

  g.rowOf = (k) => [r2(k.x), r2(k.y), r2(k.z), Math.round(k.dir * 1000) / 1000, r2(k.lean), r2(k.steer), r2(k.v / DRIVE.top), k.air ? 1 : 0, k.drift, r2(Math.min(1, k.boost)), k.spin > 0 ? r2((1 - k.spin / DRIVE.spin) * Math.PI * 4) : 0,
      k.big > 0 ? 1.6 : k.out ? TINY : 1, k.shield > 0 ? 1 : 0, k.item, k.lap, k.place, k.done ? 1 : 0,
      k.ducks, k.gum > 0 ? 1 : 0, k.ride > 0 ? 1 : 0, k.rod > 0 ? k.hook + 1 : 0, k.hearts, k.pts, k.team];
  // ---------- the kart of somebody at a friend's computer, which drives on there (kart-near.js) ----------
  const ownOf = (k) => { const p = g.players[k.who]; return [k.i, (k.hop ? 1 : 0) + (k.trick ? 2 : 0) + (k.flip ? 4 : 0) + (k.autoDrift ? 8 : 0) + (p.driftAuto ? 16 : 0) + (k.twist ? 32 : 0), p.presses ?? 0, r2(p.steer), r2(p.pitch), ...OWN.map((n) => r2(k[n] ?? 0))]; };
  /** On the friend's computer: this kart as the host had it. */
  g.restore = (i, row, own) => {
    const k = g.karts[i], p = g.players[k.who], bits = own[1];
    [k.x, k.y, k.z, k.dir, k.lean, k.steer] = row; k.air = row[7] > 0; k.drift = row[8]; k.item = row[13]; k.lap = row[14]; k.place = row[15]; k.done = 0;
    k.hop = Boolean(bits & 1); k.trick = Boolean(bits & 2); k.flip = Boolean(bits & 4); k.autoDrift = Boolean(bits & 8); k.twist = Boolean(bits & 32); p.driftAuto = Boolean(bits & 16); p.steer = own[3]; p.pitch = own[4]; p.connected = true;
    OWN.forEach((n, q) => { k[n] = own[5 + q]; }); k.path = null; k.lapAt = Infinity;
    const at = track.near(k.x, k.z, k.at ?? null); k.s = k.at = at.s; k.off = at.off;
  };
  /** Drives it on. Only this one kart: nothing is picked up, nobody is hit. */
  g.forward = (k, dt, clock) => {
    g.phase = 'race'; g.clock = g.time = clock; k.guessed = true;
    for (const b of g.boxes) b.wait = Infinity;
    for (const q of g.karts) if (q !== k) { q.prog = Infinity; q.done = 0; }
    g.things.length = 0; drive(k, dt, k.prog, null, null); k.done = 0;
  };

  g.frame = () => ({
    ghosts: trial && g.phase === 'race' ? g.karts.map(ghostOf) : [], ghost: trial ? ghostName() : '',
    run: (() => { const by = [...g.karts].sort((a, b) => a.place - b.place), top = by[0], second = by[1]; return [r2(((top.prog % L) + L) % L / L), second ? r2(Math.max(0, top.prog - second.prog) / Math.max(8, top.v)) : 9, track.laps]; })(),
    looks: g.karts.map((k) => { const l = k.who >= 0 ? g.players[k.who].look : { ...BOT_LOOKS[k.i], colour: g.racers[k.i].paint }; return [l.body < 0 ? k.i % 4 : l.body, l.colour, l.wheels, l.extra, k.who >= 0 && g.players[k.who].ready ? 1 : 0]; }),
    ph: g.phase, t: r2(g.phase === 'race' ? g.clock : g.time), left25: g.phase === 'garage' ? Math.max(0, Math.ceil(GARAGE - g.time)) : 0, count: g.phase === 'grid' ? clamp(Math.ceil(TIMES.INTRO + TIMES.COUNT - g.time), 1, 3) : 0, left: g.phase === 'race' && g.left >= 0 ? r2(g.left) : -1,
    view: g.phase === 'garage' ? [0] : g.players.map((_, i) => i), on: g.players.map((p) => (p.connected ? 1 : 0)),
    k: g.karts.map(g.rowOf), own: g.karts.flatMap((k) => (k.who >= 0 && g.players[k.who].elsewhere && g.phase === 'race' ? [ownOf(k)] : [])), sums: g.sums(),
    boxes: g.boxes.map((b) => (b.wait > 0 ? 0 : 1)).join(''), things: g.things.map((t) => [t.id, t.kind, r2(t.x ?? 0), r2(t.y ?? 0), r2(t.z ?? 0), t.r]), ev: g.events.map((e) => [...e]),
  });
  /** Whose ghost it is, for the big screen. */
  function ghostName() { const b = ghosts.get(track.id); return b ? `${b.name} ${clockText(b.time)}` : ''; }
  g.soloScore = () => trial ? g.players[0].tally?.lap ?? null : Math.floor((g.karts[0].final ?? 0) * 10) / 10;
  g.show = clockText;
  g.stats = () => tallies(g.players, [['Hearts left', (p) => (battle ? g.karts[g.slotOf(p.id)].hearts : '')], ['Points', (p) => (battle ? g.karts[g.slotOf(p.id)].pts : '')], ['Best lap', (p) => (got(p, 'lap') ? clockText(got(p, 'lap')) : '')], ['Boosts', 'boosts'], ['Flips', 'flips'], ['Items used', 'items'], ['Racers hit', 'hits'], ['Spin-outs', 'spins']]);
  function fightResult() {
    const top = g.racers[g.standing[0]], mine = g.standing.findIndex((i) => g.racers[i].who >= 0), many = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
    return { headline: true, title: top.who >= 0 ? `${top.name} wins!` : g.players.length > 1 ? `${top.name} wins! Best of you: ${g.racers[g.standing[mine]].name}, ${nth(mine + 1)}` : `You came ${nth(mine + 1)}!`,
      places: g.standing.filter((i) => g.racers[i].who >= 0).map((i) => [g.players[g.racers[i].who].id]),
      rows: g.standing.map((i, n) => ({ name: g.racers[i].name, text: `${many(g.karts[i].hearts, 'heart')} · ${many(g.karts[i].pts, 'point')}`, winner: n === 0, cpu: g.racers[i].who < 0, color: g.racers[i].color })) };
  }
  function teamResult() {
    const sum = g.sums(), win = sum[0] === sum[1] ? g.karts[g.standing[0]].team : sum[0] > sum[1] ? 1 : 2, side = (t) => g.karts.filter((k) => k.who >= 0 && k.team === t).map((k) => g.players[k.who].id);
    return { headline: true, title: `${TEAMS[win].name} win!`, places: [side(win), side(3 - win)].filter((l) => l.length),
      rows: [...[win, 3 - win].map((t) => ({ name: TEAMS[t].name, text: `${sum[t - 1]} points`, winner: t === win, color: TEAMS[t].color })),
        ...g.standing.filter((i) => g.racers[i].who >= 0).map((i) => { const k = g.karts[i]; return { name: g.racers[i].name, text: `${nth(k.place)} · ${POINTS[k.place - 1]} points`, winner: k.team === win, cpu: false, color: TEAMS[k.team].color }; })] };
  }
  function trialResult() {
    const lap = (p) => p.tally?.lap ?? Infinity, list = [...g.players].sort((a, b) => lap(a) - lap(b)), said = (p) => (lap(p) < Infinity ? clockText(lap(p)) : 'no lap');
    return { lowWins: true, headline: true, title: list.length > 1 ? `${list[0].name} had the best lap!` : `Your best lap: ${said(list[0])}`, places: list.map((p) => [p.id]),
      rows: list.map((p, n) => ({ name: p.name, text: said(p), winner: n === 0, cpu: false, color: p.color })) };
  }
  g.result = () => {
    if (g.phase !== 'over' || g.time < 0.8) return null;
    if (battle) return fightResult();
    if (trial) return trialResult();
    if (teams) return teamResult();
    const top = g.racers[g.standing[0]], mine = g.standing.findIndex((i) => g.racers[i].who >= 0);
    // headline: this title is said as it is, also when a computer wins. Second of eight is nothing to be sad about.
    return { lowWins: true, headline: true, title: top.who >= 0 ? `${top.name} wins!` : g.players.length > 1 ? `${top.name} wins! Best of you: ${g.racers[g.standing[mine]].name}, ${nth(mine + 1)}` : `You came ${nth(mine + 1)}!`,
      rows: g.standing.map((i, n) => ({ name: g.racers[i].name, text: `${nth(n + 1)} · ${clockText(g.karts[i].final)}`, winner: n === 0, cpu: g.racers[i].who < 0, color: g.racers[i].color })) };
  };
  return g;
}

/** Where a moving hazard is across the road, in metres right of the middle. */
export function hazardOff(track, h, time) {
  const w = track.at(h.s).w; if (h.kind === 'swing') return Math.sin(swingAngle(h, time)) * SWING.rope;
  const side = h.phase ? -1 : 1; return side * ((w - 1.2) * 0.5 + Math.sin(time * 0.9 + h.phase) * (w - 1.2) * 0.5);
}
/** The pendulum: how high it hangs, how long it is, how far it swings (radians) and how big the weight is, in metres. clear: a kart fits under this height. */
export const SWING = { high: 9.6, rope: 8, wide: 1.02, size: 1.3, clear: 1.5 };
export const swingAngle = (h, time) => SWING.wide * Math.sin(time * Math.PI * 2 / h.period + h.phase);
/** How high the lower end of a pendulum is above the road: at the sides a kart fits under it. 0 for everything else. */
export const swingUp = (h, time) => (h.kind === 'swing' ? SWING.high - SWING.rope * Math.cos(swingAngle(h, time)) - SWING.size : 0);
/** Falling rocks: a ring shows the place WARN seconds before. left = seconds until it lands (less than 0: that long ago), off = where, n = the how manieth. */
export const WARN = 2;
export function fallAt(track, h, time) {
  const t = time + h.phase, n = Math.floor(t / h.period), w = track.at(h.s).w - 2.4;
  return { n, left: WARN - (t - n * h.period), off: ((n * 2 + h.i * 3) % 5 - 2) / 2 * w };
}
