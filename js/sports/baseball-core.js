// Baseball rules, ball flight and match flow (pure, no DOM).
// Metres: home plate at 0,0, x right as seen from behind the plate, y up, the outfield toward -z.
import { add, most, got, of, tallies } from '../tally.js';
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const gauss = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const lerp = (a, b, t) => a + (b - a) * t;
const RAD = Math.PI / 180;

export const MODES = [{ id: 'derby', name: 'Home Run Derby' }, { id: 'inning', name: 'One inning' }, { id: 'game', name: 'Quick game' }, { id: 'long', name: 'Five innings' }];
export const FEET = 3.2808;
const D = 27.4, S = D * Math.SQRT1_2;
export const BASES = [[0, 0], [S, -S], [0, -2 * S], [-S, -S], [0, 0]];
export const WALL = 3;
/** Distance of the fence in a direction (degrees, 0 = centre field). */
export const fenceAt = (deg) => 92 + 14 * Math.cos(2 * clamp(deg, -45, 45) * RAD);
export const MOUND = -17.6;

// ---- pitches -------------------------------------------------------------
// time = seconds from the hand to the plate; dx, dy = late break
export const PITCHES = {
  fast: { name: 'Fastball', how: 'straight and quick', time: 1.0, dx: -0.05, dy: 0.05, arc: 0.1 },
  curve: { name: 'Curveball', how: 'drops down', time: 1.32, dx: 0.3, dy: -1.0, arc: 0.4 },
  slider: { name: 'Slider', how: 'slides sideways', time: 1.14, dx: 0.95, dy: -0.12, arc: 0.16 },
  slow: { name: 'Slow ball', how: 'fools the batter', time: 1.55, dx: -0.12, dy: -0.3, arc: 0.42 },
  screw: { name: 'Screwball', how: 'bends the other way', time: 1.26, dx: -0.8, dy: -0.5, arc: 0.3 },
  rise: { name: 'Riser', how: 'climbs at the end', time: 1.08, dx: -0.1, dy: 0.62, arc: 0.04 },
  knuckle: { name: 'Knuckleball', how: 'wobbles all the way', time: 1.6, dx: 0, dy: -0.2, arc: 0.34, wobble: 0.17 },
};
/** The arm makes the pitch: how it threw, and what comes out. soft: the same throw done gently. See PitchDetector in js/motion-party.js. */
export const THROWS = {
  over: { how: 'Over the top', hard: 'fast', soft: 'slow' }, side: { how: 'From the side', hard: 'slider' }, under: { how: 'Underhand', hard: 'rise', soft: 'knuckle' },
  out: { how: 'Twist, palm up', hard: 'curve' }, in: { how: 'Twist, palm down', hard: 'screw' },
};
export const GENTLE = { over: 0.62, under: 0.55 }; // below this share of a full throw
export const pitchFor = (style, power) => { const w = Object.hasOwn(THROWS, style ?? '') ? THROWS[style] : null; return w && (w.soft && power < GENTLE[style] ? w.soft : w.hard); };
/** What the speed board says for a pitch that takes this many seconds. */
export const mphOf = (time) => Math.round(42 + 49 / time);
export const ZONE = { half: 0.32, low: 0.5, high: 1.2 };
export const inZone = (p) => Math.abs(p.x) <= ZONE.half && p.y >= ZONE.low && p.y <= ZONE.high;
const outside = (p) => Math.hypot(Math.max(0, Math.abs(p.x) - ZONE.half), Math.max(0, ZONE.low - p.y, p.y - ZONE.high));

/** Ball position `t` seconds after release. Past the plate it slows down into the glove, which hides network delay. */
export const CATCH = 0.4;
export function pitchAt(p, t) {
  const u = t / p.time;
  if (u <= 1) {
    const k = u * u * u, f = PITCHES[p.type];
    const w = (f.wobble ?? 0) * 4 * u * (1 - u); // gone again at the plate
    return [lerp(p.from[0], p.x - p.dx, u) + p.dx * k + w * Math.sin(u * 15), lerp(p.from[1], p.y - f.dy, u) + f.dy * k + f.arc * 4 * u * (1 - u) + w * 0.6 * Math.sin(u * 22), lerp(p.from[2], 0, u)];
  }
  const v = clamp((t - p.time) / CATCH, 0, 1), e = 1 - (1 - v) ** 2;
  return [p.x * (1 + 0.1 * e), lerp(p.y, 0.8, e * 0.5), e * 1.25];
}

// ---- contact ---------------------------------------------------------------
export const WINDOW = 0.19;                         // seconds either side that still touch the ball
export const PERFECT = 0.035;                       // seconds either side of the middle
/** err = seconds from perfect (negative = early); side 1 = right-handed. Returns null for a miss. */
export function contact({ err, power, lift, pitch, side = 1, random, boost = 0, window = WINDOW }) {
  const off = outside(pitch), w = window * clamp(1 - off * 1.7, 0.25, 1), a = Math.abs(err);
  if (a > w) return null;
  const q = (1 - (a / WINDOW) ** 1.7) * clamp(1 - off * 1.2, 0.3, 1);
  return {
    dir: err * 345 * side + gauss(random) * 5,
    loft: clamp(9 + boost + 19 * lift + (pitch.y - 0.85) * 16 + gauss(random) * (6 + 12 * (1 - q)), -20, 72),
    speed: (22.5 + 22.7 * clamp(power, 0.3, 1.1)) * (0.6 + 0.4 * q) * (0.98 + 0.04 * random()) * (boost ? 1.045 : 1) * (a < PERFECT ? 1.02 : 1),
    q,
  };
}

/** The whole path of a batted ball, one point per 1/60 s. */
export function flight({ speed, loft, dir }, start = [0, 0.9, -0.3]) {
  const h = 1 / 240, a = dir * RAD, l = loft * RAD;
  let [x, y, z] = start, vx = Math.sin(a) * Math.cos(l) * speed, vy = Math.sin(l) * speed, vz = -Math.cos(a) * Math.cos(l) * speed;
  const path = [[x, y, z]], foul = Math.abs(dir) > 45;
  let homer = false, carry = 0, landed = 0, wall = false, smack = false, over = null, top = y;
  for (let i = 1; i < 240 * 9; i++) {
    const v = Math.hypot(vx, vy, vz), air = y > 0.08, drag = air ? 0.0042 * v : 0.55 + 1.2 / (v + 0.3);
    vy -= (9.81 - (air && !landed ? clamp(loft / 25, 0, 1) * 0.0016 * v * v : 0)) * h;
    vx -= vx * drag * h; vy -= vy * drag * h; vz -= vz * drag * h;
    x += vx * h; y += vy * h; z += vz * h; top = Math.max(top, y);
    const d = Math.hypot(x, z), ang = Math.atan2(x, -z) / RAD, R = fenceAt(ang);
    if (!over && d > R && z < 0 && Math.abs(ang) < 70) {
      if (y > WALL) { over = i; homer = !foul && !landed; }
      else { // off the padding
        const nx = x / d, nz = z / d, vn = vx * nx + vz * nz;
        if (vn > 0) { smack ||= !landed; vx -= 1.35 * vn * nx; vz -= 1.35 * vn * nz; wall = true; }
        x = nx * (R - 0.05); z = nz * (R - 0.05);
      }
    }
    if (y < 0.06) {
      if (!landed) { landed = i / 240; carry = d; }
      y = 0.06; vy = vy < -1.1 ? -vy * 0.42 : 0; vx *= vy ? 0.82 : 1; vz *= vy ? 0.82 : 1;
      if (over) break;
      if (Math.hypot(vx, vz) < 0.4 && !vy) { path.push([x, y, z]); break; }
    }
    if (i % 4 === 0) path.push([x, y, z]);
  }
  return { path, foul, homer, carry, landed: landed || 9, wall, smack, over: over ? over / 240 : 0, top, dir };
}

// ---- rules -------------------------------------------------------------------
/** kind: strike | ball | foul. Returns the new count and how the turn ends, if it does. */
export function applyCall({ balls, strikes }, kind) {
  if (kind === 'ball') return balls === 3 ? { count: { balls: 0, strikes: 0 }, end: 'walk' } : { count: { balls: balls + 1, strikes }, end: null };
  if (kind === 'foul') return { count: { balls, strikes: Math.min(2, strikes + 1) }, end: null };
  return strikes === 2 ? { count: { balls: 0, strikes: 0 }, end: 'strikeout' } : { count: { balls, strikes: strikes + 1 }, end: null };
}
/** bases = [first, second, third], each null or a runner. */
export function advanceRunners(bases, kind, n, batter) {
  const next = [null, null, null]; let runs = 0;
  if (kind === 'walk') {
    let carry = batter; const out = bases.slice();
    for (let i = 0; i < 3 && carry !== null; i++) { const t = out[i]; out[i] = carry; carry = t; }
    return { bases: out, runs: carry === null ? 0 : 1 };
  }
  const put = (who, to) => { if (to >= 4) runs++; else next[to - 1] = who; };
  bases.forEach((b, i) => { if (b !== null) put(b, i + 1 + n); });
  put(batter, n);
  return { bases: next, runs };
}

// ---- fielding: the whole play is worked out at contact, then played back --------
//               pitcher     catcher   first       second      short        third       left         centre    right
const SPOTS = [[0, MOUND], [0, 1.9], [14, -27], [8, -36], [-8, -36], [-17.5, -23], [-33, -68], [0, -80], [33, -68]];
export const FIELDERS = SPOTS;
const RUN = 7.3, THROW = 25, LEAD = 4;               // m/s, m/s, metres off the base when the pitch arrives
/** When a runner reaches a base. A runner who was on a base has a lead; the batter and somebody who tags up have not. */
const reach = (from, to, start = 0, lead = from && !start ? LEAD : 0) => start + (from ? 0.2 : 0.3) + ((to - from) * D - lead) / RUN;
const HOME = [0, 0.5];
/** How a ball was hit, for the announcer and the tests. */
export const hitKind = (f, loft) => (loft < 7 ? 'ground' : loft < 18 ? 'line' : loft < 46 ? 'fly' : 'pop');
const CALLS = { ground: 'Ground ball', line: 'Line drive', fly: 'Fly ball', pop: 'Pop-up' };
const sayHit = (f, kind) => (f.foul ? '' : kind === 'pop' && f.homer ? 'Way up' : kind !== 'ground' && f.carry > 80 ? 'Deep' : CALLS[kind]) + (f.foul ? '' : f.dir < -15 ? ' to left…' : f.dir > 15 ? ' to right…' : kind !== 'ground' && f.carry > 80 ? ' to center…' : ' up the middle…');

export function planPlay(f, bases, outs, random) {
  const { path, foul, homer } = f, play = { f, runners: [], throws: [], cover: {}, who: -1, get: 99, way: 9, out: [], runs: 0, bases: bases.slice(), text: '', kind: '', end: 0, close: null, dive: false };
  const runner = (id, from, to, start = 0, outAt = 0, slide = false) => play.runners.push({ id, from, to, start, lead: from && !start ? LEAD : 0, outAt, slide });
  if (foul) { play.kind = 'foul'; play.text = 'Foul ball'; play.end = Math.min(2.3, path.length / 60); return play; }
  if (homer) {
    const o = advanceRunners(bases, 'hit', 4, 'B'); play.runs = o.runs; play.bases = o.bases; play.kind = 'homer';
    play.text = o.runs === 4 ? 'GRAND SLAM!' : 'HOME RUN!';
    bases.forEach((b, i) => { if (b !== null) runner(b, i + 1, 4); }); play.end = f.landed + 2;
    runner('B', 0, 4, play.end + 1.5); // watches it go, flips the bat, then trots
    return play;
  }
  // Who gets there first? Hard ground balls sometimes get past the infield.
  const sharp = f.landed < 1.2 || f.top < 3;
  for (let k = 0; k < 9; k++) {
    if (k === 1) continue;
    const field = k > 5, react = field ? 0.4 : 0.3, speed = field ? 6.6 : 5.4, past = !field && sharp && random() < 0.28;
    for (let i = 8; i < path.length; i++) {
      const t = i / 60, [x, y, z] = path[i];
      if (t >= play.get) break;
      if (y > 2.5 || past || (!field && Math.hypot(x, z) > 52)) continue;
      const way = Math.hypot(x - SPOTS[k][0], z - SPOTS[k][1]);
      if (react + Math.max(0, way - 0.9) / speed <= t) { play.who = k; play.get = t; play.at = [x, z]; play.air = t < f.landed; play.way = way; break; }
    }
  }
  if (play.who < 0) { play.who = 7; play.get = path.length / 60; const e = path[path.length - 1]; play.at = [e[0], e[2]]; play.air = false; }
  if (play.way > (play.who > 5 ? 9 : 4) && path[Math.round(play.get * 60)]?.[1] < 1.3) play.dive = random() < 0.5; // at full stretch
  const [px, pz] = play.at, T = play.get, gather = 0.75 + clamp((play.way - 8) / 12, 0, 1) * 0.9, far = Math.hypot(px, pz), from = [px, 1.6, pz], who = play.who, late = play.dive ? 0.35 : 0;
  // Everybody has a base to cover while the ball is somebody else's.
  const two = who === 3 ? 4 : who === 4 ? 3 : px > 0 ? 4 : 3;
  play.cover = { 1: who === 2 ? 0 : 2, 2: two, 3: who === 5 ? (two === 4 ? 0 : 4) : 5, 4: 1 };
  const spot = (base) => (base === 4 ? HOME : BASES[base]);
  const toss = (base, at) => { const b = spot(base), t0 = at + late; return { t0, t1: t0 + 0.1 + Math.hypot(b[0] - px, b[1] - pz) / THROW, from, to: [b[0], 1.2, b[1]], base, by: who }; };
  const contest = (id, base, t, m) => { play.close = { t, base, safe: m > 0, id }; };
  if (play.air) {
    play.out.push(['B', T]); runner('B', 0, 1, 0, T);
    play.kind = 'out'; play.text = play.dive ? 'DIVING CATCH!' : who < 6 && f.top < 5 ? 'Line drive, caught!' : 'Caught!'; play.end = T + 1.1;
    if (bases[2] !== null && outs < 2 && far > 45) { // tag up: wait for the catch, then race the throw home when that wins
      const home = toss(4, T + 0.65), run = T + 0.2 + D / 7.9, m = home.t1 - run;
      if (m > 0.05) {
        play.bases[2] = null; play.throws.push(home); runner(bases[2], 3, 4, T, 0, m < 0.6); play.runners.at(-1).speed = 7.9;
        if (m < 0.45) contest(bases[2], 4, run, m);
        play.runs = 1; play.text = play.dive ? 'What a catch, but the runner scores' : 'Caught, but the runner scores';
        if (bases[1] !== null) { play.bases[1] = null; play.bases[2] = bases[1]; runner(bases[1], 2, 3, T); }
        play.end = Math.max(home.t1, run) + 0.8;
      }
    }
    return play;
  }
  const run = [1, 2, 3].map((b) => reach(0, b));
  if (far < 48) {
    const fumble = random() * 0.75, first = toss(1, T + 0.8 + fumble), force = bases[0] !== null, b2 = BASES[2], b1 = BASES[1], second = toss(2, T + 0.5 + fumble * 0.4), run2 = reach(1, 2);
    const relay = { t0: second.t1 + 0.35, t1: second.t1 + 0.4 + D / THROW, from: [b2[0], 1.4, b2[1]], to: [b1[0], 1.2, b1[1]], base: 1, by: two };
    const double = force && outs < 2 && who !== two && second.t1 < run2 && relay.t1 < run[0] + 0.12, single = first.t1 < run[0], choice = !double && !single && force && second.t1 < run2;
    if (double || single || choice) {
      const after = outs + (double ? 2 : 1), next = [null, null, null]; let forced = true;
      play.kind = 'out'; play.text = play.dive ? 'What a stop! Out at first' : 'Out at first';
      bases.forEach((b, i) => {
        if (b === null) { forced = false; return; }
        if (i === 0 && (double || choice)) { play.out.push([b, second.t1]); runner(b, 1, 2, 0, second.t1, true); return; }
        if (forced || i === 2 && outs < 2 && far > 30) { runner(b, i + 1, i + 2); if (i === 2) { if (after < 3) play.runs++; } else next[i + 1] = b; }
        else next[i] = b;
      });
      if (double) { play.throws.push(second, relay); play.text = 'DOUBLE PLAY!'; } else play.throws.push(choice ? second : first);
      const last = play.throws.at(-1).t1;
      if (choice) { next[0] = 'B'; runner('B', 0, 1); play.text = 'Out at second'; if (run2 - last < 0.4) contest(bases[0], 2, last, -1); play.end = run[0] + 0.5; }
      else { play.out.push(['B', last]); runner('B', 0, 1, 0, last); if (run[0] - last < 0.4) { contest('B', 1, last, -1); if (!double && !play.dive) play.text = 'Out by a step!'; } play.end = last + 0.9; }
      play.bases = next;
      return play;
    }
    play.throws.push(first);
    if (first.t1 - run[0] < 0.45) contest('B', 1, run[0], 1);
  }
  let n = 1; // everybody runs as far as beats the throw, and no further
  if (far > 48) for (let b = 2; b <= 3; b++) {
    const h = toss(b, T + gather), m = h.t1 - run[b - 1];
    if (m <= 0.05) break;
    n = b; if (m < 0.45) contest('B', b, run[b - 1], m);
  }
  play.kind = 'hit'; play.text = far < 48 ? (play.close ? 'Safe by a step!' : 'Infield single') : (n > 1 ? (f.smack ? 'Off the wall! ' : f.wall ? 'To the wall! ' : 'Into the gap! ') : '') + ['', 'Single!', 'Double!', 'TRIPLE!'][n];
  const next = [null, null, null]; let when = run[n - 1];
  [2, 1, 0].forEach((i) => {
    const b = bases[i]; if (b === null) return;
    let to = Math.min(4, i + 1 + n);
    if (far > 48 && to < 4 && (to === 3 || !next[2])) { // one more base when there is time for it
      const h = toss(to + 1, T + gather), at = reach(i + 1, to + 1), m = h.t1 - at;
      if (m > 0.05) { to++; if (to === 4 && m < 0.5) contest(b, 4, at, m); }
    }
    runner(b, i + 1, to, 0, 0, play.close?.id === b); when = Math.max(when, reach(i + 1, to));
    if (to >= 4) play.runs++; else next[to - 1] = b;
  });
  next[n - 1] = 'B'; runner('B', 0, n, 0, 0, play.close?.id === 'B' && n > 1); play.bases = next;
  if (far > 48) play.throws.push(toss(play.close ? play.close.base : Math.min(3, n + 1), T + gather));
  play.end = Math.min(8.5, Math.max(when, play.throws[0].t1) + 0.7);
  return play;
}

const runnerAt = (r, t) => {
  if (r.outAt && t > r.outAt + 0.6) return null;
  const wait = r.start + (r.from ? 0.2 : 0.3), p = clamp(r.from + ((r.lead || 0) + Math.max(0, t - wait) * (r.speed || RUN)) / D, r.from, r.to), i = Math.min(3, Math.floor(p)), a = BASES[i], b = BASES[i + 1], u = p - i;
  if (p >= 4 && t > wait + 0.1) return r.slide && t < wait + ((r.to - r.from) * D - (r.lead || 0)) / (r.speed || RUN) + 0.7 ? [0, 0, Math.atan2(b[0] - a[0], b[1] - a[1]), 2] : null;
  const out = Math.sin(Math.PI * u) * (r.to - r.from > 1 || !r.from ? 1.5 : 0.4); // round the corners a little
  const cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2 + S, l = Math.hypot(cx, cz) || 1, left = (r.to - p) * D;
  const moving = t > wait && p < r.to || t <= wait && r.lead;
  return [lerp(a[0], b[0], u) + cx / l * out, lerp(a[1], b[1], u) + cz / l * out, Math.atan2(b[0] - a[0], b[1] - a[1]), r.slide && left < 3.4 && left > 0 && t > wait ? 2 : moving ? 1 : 0];
};
/** A runner who waits: a few steps off the base. */
const leadAt = (base, metres) => { const a = BASES[base], b = BASES[base + 1], u = metres / D; return [lerp(a[0], b[0], u), lerp(a[1], b[1], u), Math.atan2(b[0] - a[0], b[1] - a[1])]; };

// ---- people ---------------------------------------------------------------------
/** What a beginner's phone sends for one swing (timing is separate). */
export const humanSwing = (r) => ({ power: clamp(0.74 + 0.16 * gauss(r), 0.2, 1.1), lift: clamp(0.25 + 0.3 * gauss(r), -1, 1) });
const botSwing = (r) => ({ power: clamp(0.7 + 0.14 * gauss(r), 0.3, 1.05), lift: clamp(0.22 + 0.32 * gauss(r), -1, 1) });
const BOT_SIGMA = 0.082;

export const TIMES = { intro: 0.75, windup: 0.85, result: 1.45, change: 2.3, clock: 25, grace: 2.5 };
/** Innings of a game; two more at most when it is a tie. */
export const INNINGS = { inning: 1, game: 3, long: 5 };
const MERCY = 7;
/** [pitches for everybody in the derby, how many before the next one is up]: fewer when many wait. */
export const pitchesFor = (n) => (n > 6 ? [4, 1] : n > 5 ? [5, 1] : n > 2 ? [6, 2] : [10, 5]);

export function createBaseball({ mode = 'derby', players, random = Math.random, started = players.length }) {
  const derby = !Object.hasOwn(INNINGS, mode), innings = INNINGS[mode] ?? 3;
  const g = {
    mode: derby ? 'derby' : mode, derby, innings, line: [[], []], phase: 'intro', time: 0, clock: 0, pitchNo: 0, events: [], eventId: 0,
    players: players.map((p) => ({ ...p, connected: p.connected !== false, away: 9, side: p.handed === 'left' ? -1 : 1, left: p.handed === 'left', late: 0, pitches: 0, homers: 0, best: 0, total: 0, choice: 'fast', spot: [0, 0], aim: null })),
    turn: 0, inning: 1, half: 0, outs: 0, balls: 0, strikes: 0, bases: [null, null, null], teams: [], lineup: [0, 0], order: [0, 0],
    pitch: null, swing: null, play: null, note: null, bot: null, hold: 0, mind: [], seatOf: [{}, {}], last: null,
  };
  [g.each, g.row] = pitchesFor(started);
  const half = Math.ceil(g.players.length / 2);
  g.teams = (derby ? [] : [g.players.slice(0, half), g.players.slice(half)]).map((list, i) => {
    const members = list.map((p) => g.players.indexOf(p));
    const used = g.players.map((p) => p.color);
    return { members, runs: 0, hits: 0, name: list.map((p) => p.name).join(' & ') || 'Computer', short: list.length > 2 ? `${list[0].name}’s team` : list.map((p) => p.name).join(' & ') || 'Computer', color: list[0]?.color || ['#19b5b1', '#2878e0', '#f27ab0'].find((c) => !used.includes(c)), side: i };
  });
  const here = (p) => p && (p.connected || p.away < TIMES.grace);
  const event = (k, text = '') => { g.events.push([++g.eventId, k, text]); if (g.events.length > 7) g.events.shift(); };
  const go = (phase) => { g.phase = phase; g.time = 0; };
  const pick = (team, n) => { const m = team.members.filter((i) => here(g.players[i])); return m.length ? m[n % m.length] : -1; };

  // Seats: the person whose turn it is, or null when the computer plays.
  g.seat = { bat: -1, pitch: -1 };
  const seats = () => {
    if (derby) { g.seat = { bat: g.turn, pitch: -1 }; return; }
    const t = g.teams[g.half], o = g.teams[1 - g.half];
    g.seat = { bat: pick(t, g.lineup[g.half]), pitch: pick(o, g.inning - 1) }; g.seatOf[g.half][g.order[g.half]] = g.seat.bat;
  };
  Object.defineProperty(g, 'batter', { get: () => { const p = g.players[g.seat.bat]; return here(p) ? p : null; } });
  Object.defineProperty(g, 'pitcher', { get: () => { const p = g.players[g.seat.pitch]; return here(p) ? p : null; } });

  function throwPitch(msg) { // msg = null: the computer pitches
    g.tip = '';
    let type, x, y, turn = 0;
    const p = g.players[g.seat.pitch], arm = msg && p?.left ? -1 : 1;
    if (derby) { type = random() < 0.75 ? 'fast' : 'slow'; x = (random() - 0.5) * 0.36; y = 0.75 + random() * 0.25; }
    else if (msg) {
      // Where the phone pointed, how hard the throw was: harder is quicker, and wilder.
      const power = clamp(num(msg.power, 0.7), 0.1, 1.1), wild = 0.045 + Math.max(0, power - 0.8) * 0.55 + Math.max(0, 0.35 - power) * 0.3;
      if (Number.isFinite(msg.x) && Number.isFinite(msg.y)) p.aim = [clamp(msg.x, -1, 1), clamp(msg.y, -1, 1)];
      const [ax, ay] = target(p);
      turn = clamp(num(msg.spin, 0), -1, 1) * 0.12; type = pitchFor(msg.style, power) ?? p.choice; p.threw = type; p.way = Object.hasOwn(THROWS, msg.style ?? '') ? msg.style : ''; x = ax + gauss(random) * wild; y = ay + gauss(random) * wild;
      g.pace = clamp(1.27 - power * 0.35, 0.87, 1.16);
    } else {
      // The computer mixes speeds, comes inside the zone when it is behind and tempts when it is ahead.
      const behind = g.balls > g.strikes, r = random();
      type = g.balls === 3 ? (r < 0.75 ? 'fast' : 'slider') : g.strikes === 2 ? ['fast', 'curve', 'slider', 'slow', 'screw', 'rise', 'knuckle'][Math.floor(r * 7)] : ['fast', 'fast', 'fast', 'curve', 'slider', 'slow', 'screw', 'rise', 'knuckle'][Math.floor(r * 9)];
      const good = random() < (g.balls === 3 ? 0.82 : g.strikes === 2 ? 0.56 : behind ? 0.74 : 0.66), a = random() * 6.283, s = good ? Math.sqrt(random()) : 1.3 + random() * 0.65;
      x = Math.cos(a) * s * 0.3; y = 0.85 + Math.sin(a) * s * 0.3; g.pace = 0.95 + random() * 0.1;
    }
    if (derby) g.pace = 1.08;
    x = clamp(x, -0.95, 0.95); y = clamp(y, 0.12, 1.75);
    const f = PITCHES[type], time = f.time * g.pace;
    g.pitch = { type, x, y, dx: f.dx * arm + turn, time, from: derby ? [0, 1.25, MOUND + 1.1] : [-0.45 * arm, 1.85, MOUND + 1.2], at: time, mph: mphOf(time) };
    g.swing = null; g.pitchNo++; go('windup');
  }
  /** Where a pitcher aims at the plate, in metres. */
  const target = (p) => (p.aim ? [p.aim[0] * 0.62, 0.85 + p.aim[1] * 0.68] : [p.spot[0] * 0.23, 0.85 + p.spot[1] * 0.24]);

  // The computer looks at the pitch and the count, as a real batter does: it guards the plate with two strikes, waits
  // for its pitch when it is ahead, chases what starts out as a strike, and is fooled by a change of speed.
  function planBot() {
    const p = g.pitch, f = PITCHES[p.type], zone = inZone(p), off = outside(p), before = g.mind.at(-1); g.mind.push(p); if (g.mind.length > 4) g.mind.shift();
    const early = { x: p.x - p.dx * 0.6, y: p.y - f.dy * 0.6 }, two = g.strikes === 2, ahead = g.balls === 3 && !two;
    const go = zone ? (two ? 0.93 : ahead ? (g.strikes ? 0.6 : 0.2) : g.balls + g.strikes ? 0.82 : 0.7)
      : 0.34 * Math.exp(-off * 3) + (inZone(early) ? 0.12 : 0) + (two ? 0.14 : 0) - (ahead ? 0.14 : 0);
    if (random() > go) return { at: 99 };
    const same = before?.type === p.type && Math.hypot(before.x - p.x, before.y - p.y) < 0.2 && Math.abs(before.time - p.time) < 0.08;
    const change = before ? clamp((before.time - p.time) * 0.09, -0.05, 0.04) : 0; // slower than the last one: early
    return { at: p.at + change + gauss(random) * BOT_SIGMA * (same ? 0.75 : 1) * (p.time < 0.93 ? 1.15 : 1), ...botSwing(random) };
  }

  function swing(msg, when, p) {
    let err = when - g.pitch.at;
    if (err < -0.6) return false;                      // still getting ready
    if (p) { err -= p.late; if (Math.abs(err) < WINDOW) p.late = clamp(p.late + err * 0.2, 0, 0.04); } // learns a slow screen
    const side = p ? p.side : g.botSide;
    const hit = contact({ err, power: num(msg.power, 0.6), lift: clamp(num(msg.lift, 0), -1, 1), pitch: g.pitch, side, random, boost: derby ? 8 : 0, window: derby ? WINDOW : p ? 0.15 : 0.135 });
    // The bat needs a moment to reach the ball; an early swing meets it in front of the plate.
    g.swing = { at: g.clock, meet: Math.max(g.clock + 0.07, g.pitch.at - 0.05), err: Math.round(err * 1000) / 1000, hit, power: num(msg.power, 0.6), mph: hit ? Math.round(hit.speed * 2.237) : 0 };
    const ms = Math.round(Math.abs(err) * 1000), timing = Math.abs(err) < PERFECT ? 'Perfect timing' : err < 0 ? `Early by ${ms / 1000 < 0.1 ? 'a touch' : 'a lot'}` : `Late by ${ms / 1000 < 0.1 ? 'a touch' : 'a lot'}`;
    g.tip = !p ? '' : `${Math.round(clamp(num(msg.power, 0.6), 0, 1.1) * 100)}% power. ${timing}${!hit ? (ms < 35 ? ', but that pitch was too far away' : err < 0 ? ': wait for the ring to close' : ': start your swing sooner') : ''}`;
    if (p) event(hit ? 'feel-hit' : 'feel-miss', p.id);
    if (!hit) event('whoosh');
    add(p, 'swings'); if (!hit) add(p, 'misses');
    return true;
  }

  function finish(text, kind) { g.note = { text, kind }; event(kind, text); go('result'); }
  const newBatter = () => { g.balls = g.strikes = 0; g.lineup[g.half]++; g.order[g.half]++; };
  const over = () => g.half === 1 && g.inning >= innings && g.teams[1].runs > g.teams[0].runs;

  function call(kind) {
    if (derby) {
      const p = g.players[g.turn]; p.pitches++;
      return finish(kind === 'foul' ? 'Foul ball' : kind === 'taken' ? 'No swing' : 'Missed!', kind === 'foul' ? 'foul' : 'strike');
    }
    const o = applyCall(g, kind === 'taken' ? (inZone(g.pitch) ? 'strike' : 'ball') : kind === 'miss' ? 'strike' : 'foul');
    const label = kind === 'foul' ? 'Foul ball' : kind === 'miss' ? 'Swing and a miss' : inZone(g.pitch) ? 'Strike' : 'Ball';
    g.balls = o.count.balls; g.strikes = o.count.strikes;
    if (o.end === 'walk') { const a = advanceRunners(g.bases, 'walk', 0, g.order[g.half]); g.bases = a.bases; score(a.runs); add(batter(), 'walks'); add(batter(), 'rbi', a.runs); newBatter(); g.walkOff = over(); return finish(g.walkOff ? `WALK-OFF WALK! ${winner()}` : 'Walk', 'walk'); }
    if (o.end === 'strikeout') { add(batter(), 'outs'); add(g.players[g.seat.pitch], 'ks'); g.outs++; newBatter(); return finish(kind === 'taken' ? 'STRIKE THREE!' : 'STRIKEOUT!', 'strikeout'); }
    finish(label, kind === 'foul' ? 'foul' : label === 'Ball' ? 'ball' : 'strike');
  }
  const winner = () => { const t = g.teams[1]; return `${t.short} ${t.members.length === 2 ? 'win' : 'wins'} it!`; };
  const score = (n) => { const t = g.teams[g.half]; t.runs += n; g.line[g.half][g.inning - 1] = (g.line[g.half][g.inning - 1] || 0) + n; g.halfRuns = (g.halfRuns || 0) + n; };

  /** Somebody new, in the derby only: they bat from this turn on. What they missed counts as no home run. */
  g.join = (p) => {
    if (!derby || g.phase === 'over') return null;
    if (!['intro', 'change'].includes(g.phase) && !(g.phase === 'ready' && g.time < 0.3)) return false;
    g.players.push({ ...p, connected: true, away: 0, side: p.handed === 'left' ? -1 : 1, left: p.handed === 'left', late: 0, pitches: Math.floor(g.players[g.turn].pitches / g.row) * g.row, homers: 0, best: 0, total: 0, choice: 'fast', spot: [0, 0], aim: null });
    g.joined = true;
    return true;
  };
  const batter = () => g.players[derby ? g.turn : g.seat.bat];
  function meet() {
    const h = g.swing.hit, f = flight(h, pitchAt(g.pitch, g.swing.meet).map((v, i) => (i === 2 ? clamp(v, -0.9, -0.1) : v)));
    g.strength = h.q;
    if (derby) {
      g.play = { f, runners: [], throws: [], who: -1, get: 99, out: [], kind: f.foul ? 'foul' : f.homer ? 'homer' : 'hit', end: f.homer ? f.landed + 0.5 : Math.min(f.landed + 0.7, 5), runs: 0 };
      if (!f.foul) event('say', sayHit(f, hitKind(f, h.loft)));
    } else {
      const outs = g.outs; g.play = planPlay(f, g.bases, outs, random);
      g.play.runners.forEach((r) => { if (r.id === 'B') r.id = g.order[g.half]; });
      g.play.bases = g.play.bases.map((b) => (b === 'B' ? g.order[g.half] : b));
      if (!f.foul) event('say', sayHit(f, hitKind(f, h.loft)));
    }
    g.hold = Math.abs(g.swing.err) < PERFECT ? 0.13 : h.q > 0.6 ? 0.08 : 0.03; // the moment of contact is felt
    event(h.q > 0.6 ? 'crack' : 'tap'); go('play');
  }

  function endPlay() {
    const { play } = g, { f } = play;
    if (play.kind === 'foul') return call('foul');
    if (derby) {
      const p = g.players[g.turn], ft = Math.round(f.carry * FEET); p.pitches++;
      if (f.homer) { p.homers++; p.total += ft; p.best = Math.max(p.best, ft); }
      most(p, 'far', ft); add(p, 'sum', ft); add(p, 'balls');
      return finish(f.homer ? `HOME RUN! ${ft} ft` : `${ft} ft`, f.homer ? 'homer' : 'land');
    }
    g.outs += play.out.length;
    const t = g.teams[g.half]; score(play.runs);
    if (play.kind === 'hit' || play.kind === 'homer') { t.hits++; add(batter(), 'hits'); most(batter(), 'far', Math.round(f.carry * FEET)); }
    add(batter(), 'rbi', play.runs);
    if (play.kind === 'homer' && g.seat.bat >= 0) g.players[g.seat.bat].homers++;
    g.bases = play.bases; newBatter();
    const runs = play.runs ? ` ${play.runs} run${play.runs > 1 ? 's' : ''}` : '';
    g.walkOff = over();
    finish(g.walkOff ? `WALK-OFF${play.kind === 'homer' ? ' HOME RUN' : ''}! ${winner()}` : play.text + (play.kind === 'homer' && play.runs > 1 || play.runs && play.kind !== 'homer' && !/scores$/.test(play.text) ? ` ${runs.trim()}` : ''), play.kind);
  }

  function nextPitch() {
    g.pitch = g.swing = g.play = null;
    if (derby) {
      const p = g.players[g.turn], all = g.players, open = (q) => q.pitches < g.each;
      // A few pitches each, then the next one, so nobody waits long. People who left are skipped.
      const switchNow = p.pitches % g.row === 0 || !here(p);
      if (switchNow) {
        const any = all.some(here), able = all.map((q, i) => i).filter((i) => open(all[i]) && (!any || here(all[i])));
        if (!able.length) { event('over'); return go('over'); }
        const least = Math.min(...able.map((i) => Math.floor(all[i].pitches / g.row))), next = able.filter((i) => Math.floor(all[i].pitches / g.row) === least);
        const n = next.find((i) => i > g.turn) ?? next[0];
        if (n !== g.turn) { g.turn = n; g.note = { text: `${all[n].name} is up`, kind: 'change' }; event('change', g.note.text); seats(); return go('change'); }
      }
      seats(); return go('ready');
    }
    if (g.outs >= 3 || (g.halfRuns || 0) >= MERCY || over()) {
      const [a, b] = g.teams;
      if (over() || g.inning >= innings && (g.half === 1 && a.runs !== b.runs || g.half === 0 && b.runs > a.runs) || g.half === 1 && g.inning >= innings + 2) { event('over'); return go('over'); }
      if (g.half === 1) g.inning++;
      g.half = 1 - g.half; g.outs = g.balls = g.strikes = g.halfRuns = 0; g.bases = [null, null, null];
      if (g.inning > innings) g.bases[1] = g.order[g.half] - 1; // extra innings start with a runner on second
      g.line[g.half][g.inning - 1] ??= 0;
      seats(); newLook(); g.mind = []; g.last = null;
      g.note = { text: `${g.half ? 'Bottom' : 'Top'} of inning ${g.inning}: ${g.teams[g.half].short} bat${g.teams[g.half].members.length > 2 ? 's' : ''}`, kind: 'change' };
      event('change', g.note.text); return go('change');
    }
    seats(); newLook(); go('ready'); tension();
  }
  /** One short line when it gets exciting, never the same one twice in a row. */
  function tension() {
    const on = g.bases.filter((b) => b !== null).length, [a, b] = g.teams, final = g.half === 1 && g.inning >= innings, short = final ? a.runs - b.runs : -9;
    const text = g.balls === 3 && g.strikes === 2 ? 'Full count!' : g.balls + g.strikes ? null : on === 3 ? 'Bases loaded!' : short >= 0 && short < on ? 'The winning run is on base!' : short >= 0 && short === on ? 'A home run wins it!' : null;
    const key = text && `${text}${g.order[g.half]}`;
    if (key && key !== g.last) { g.last = key; event('moment', text); }
  }
  const newLook = () => { g.botSide = g.order[g.half] % 3 === 1 ? -1 : 1; };
  newLook(); seats();

  g.input = (id, msg, lag = 0) => {
    const p = g.players.find((q) => q.id === id);
    if (!p || !msg) return false;
    if (msg.t === 'bat') return p === g.batter && g.phase === 'pitch' && !g.swing ? swing(msg, g.clock - clamp(num(lag, 0), 0, 0.5), p) : false;
    if (msg.t === 'throw') { if (p !== g.pitcher || g.phase !== 'ready') return false; p.idle = false; throwPitch(msg); return true; }
    if (msg.t === 'aim') { if (p !== g.pitcher || !Number.isFinite(msg.x) || !Number.isFinite(msg.y)) return false; p.aim = [clamp(msg.x, -1, 1), clamp(msg.y, -1, 1)]; return true; }
    if (msg.t !== 'button') return false;
    if (msg.id === 'side') { if (p !== g.batter || g.phase === 'pitch' || g.phase === 'play') return false; p.side = -p.side; return true; }
    if (p !== g.pitcher) return false;
    p.idle = false;
    if (/^z[0-8]$/.test(msg.id)) { const n = Number(msg.id[1]); p.aim = null; p.spot = [n % 3 - 1, 1 - Math.floor(n / 3)]; return true; } // a square on the phone, as the screen shows the plate
    if (Object.hasOwn(PITCHES, msg.id ?? '')) { p.choice = msg.id; return true; }
    const m = { left: [-1, 0], right: [1, 0], high: [0, 1], low: [0, -1] }[msg.id];
    if (!m) return false;
    p.aim = null; p.spot = [clamp(p.spot[0] + m[0], -2, 2), clamp(p.spot[1] + m[1], -2, 2)];
    return true;
  };

  g.update = (dt) => {
    dt = clamp(num(dt, 0), 0, 0.1);
    g.time += dt;
    for (const p of g.players) p.away = p.connected ? 0 : p.away + dt;
    if (g.phase === 'intro' || g.phase === 'change') { if (g.time >= (g.phase === 'intro' ? 1.6 : derby && g.players.length > 4 ? 1.5 : TIMES.change)) { seats(); go('ready'); } }
    else if (g.phase === 'ready') {
      if (derby && !here(g.players[g.turn]) && g.players.some(here)) return nextPitch();
      if (!g.pitcher) { if (g.time >= TIMES.intro) throwPitch(null); }
      else if (g.time > (g.pitcher.idle ? 4 : TIMES.clock)) { g.pitcher.idle = true; throwPitch(null); } // someone who is away does not hold up the rest
    } else if (g.phase === 'windup') {
      if (g.time >= TIMES.windup) { g.clock = 0; g.bot = g.batter ? null : planBot(); event('pitch'); go('pitch'); }
    } else if (g.phase === 'pitch') {
      g.clock += dt;
      if (!g.swing) {
        if (!g.batter && !g.bot) g.bot = planBot();
        if (g.bot && !g.batter && g.clock >= g.bot.at && g.bot.at < 90) swing(g.bot, g.bot.at, null);
      }
      if (g.swing?.hit) { if (g.clock >= g.swing.meet) meet(); }
      else if (g.clock >= g.pitch.at + CATCH + Math.max(0, (g.batter?.far ?? 0) + WINDOW - CATCH)) call(g.swing ? 'miss' : 'taken');
    } else if (g.phase === 'play') {
      if (g.hold > 0) { g.hold -= dt; g.time = 0; return; }
      const c = g.play.close;
      if (c) { // a close play: the last steps in slow motion, then the call
        if (g.time > c.t - 0.45 && g.time - dt < c.t) g.time -= dt * 0.55;
        if (!c.said && g.time >= c.t) { c.said = true; event('call', c.safe ? 'SAFE!' : 'OUT!'); }
      }
      if (g.time >= g.play.end) endPlay();
    }
    else if (g.phase === 'result') { if (g.time >= (g.walkOff ? 4 : g.note.kind === 'homer' ? 2.4 : g.note.kind === 'ball' || g.note.kind === 'strike' || g.note.kind === 'foul' ? 1 : TIMES.result)) nextPitch(); }
  };

  g.setHanded = (id, handed) => { const p = g.players.find((q) => q.id === id); if (p) p.left = handed === 'left'; if (p && g.phase !== 'pitch' && g.phase !== 'play') p.side = handed === 'left' ? -1 : 1; };
  g.setConnected = (id, on) => { const p = g.players.find((q) => q.id === id); if (p) { if (p.connected && !on) p.away = 0; p.connected = !!on; } };

  // ---- what a screen needs ----------------------------------------------------
  const r2 = (v) => Math.round(v * 100) / 100 || 0;
  function ballNow() {
    const { play, time } = g;
    if (g.phase === 'pitch') {
      const p = pitchAt(g.pitch, g.clock), s = g.swing;
      if (s?.hit && g.clock > g.pitch.at - 0.05) { // draw a late ball back to the bat, so contact always looks right
        const k = clamp((g.clock - s.at) / Math.max(0.01, s.meet - s.at), 0, 1); p[2] = lerp(p[2], Math.min(p[2], -0.3), k);
      }
      return p;
    }
    if (g.phase === 'play' || g.phase === 'result' && play) {
      const t = g.phase === 'play' ? time : play.end + time;
      for (let i = play.throws.length - 1; i >= 0; i--) { const h = play.throws[i]; if (t >= h.t0) { const u = clamp((t - h.t0) / (h.t1 - h.t0), 0, 1); return [lerp(h.from[0], h.to[0], u), lerp(h.from[1], h.to[1], u) + Math.sin(Math.PI * u) * 1.2, lerp(h.from[2], h.to[2], u)]; } }
      if (t >= play.get) return [play.at[0], 1.5, play.at[1]];
      const i = Math.min(play.f.path.length - 1, t * 60), a = play.f.path[Math.floor(i)], b = play.f.path[Math.min(play.f.path.length - 1, Math.floor(i) + 1)], u = i % 1;
      return a.map((v, k) => lerp(v, b[k], u));
    }
    return null;
  }
  // [x, z, what]: 0 waits, 1 runs, 2 glove out, 3 throws, 4 dives, 5 stretches for the throw
  function fieldersNow() {
    const { play } = g, idle = !play || play.kind === 'foul' || g.phase !== 'play' && g.phase !== 'result', t = g.phase === 'play' ? g.time : play ? play.end + g.time : 0;
    return SPOTS.map((s, k) => {
      if (idle || play.kind === 'homer' && k < 6) return [s[0], s[1], 0];
      const mine = k === play.who, base = play.kind === 'homer' ? 0 : Number(Object.keys(play.cover).find((b) => play.cover[b] === k)) || 0;
      let to = s, start = 0.3, end = 0;
      if (mine) { to = play.at; end = Math.min(play.get, start + 0.1 + Math.hypot(to[0] - s[0], to[1] - s[1]) / (k > 5 ? 6.6 : 5.4)); if (play.dive) end = play.get; }
      else if (base) { const b = base === 4 ? HOME : BASES[base]; to = [b[0] - Math.sign(b[0]) * 0.45, b[1] + (base === 4 ? 0.3 : base === 2 ? 0.5 : 0.35)]; }
      else if (k > 5) { const e = play.at || play.f.path[Math.min(play.f.path.length - 1, Math.round(play.f.over * 60) || 9999)].filter((_, i) => i !== 1), d = Math.hypot(e[0], e[1]) || 1, q = Math.min(d, fenceAt(play.f.dir) - 2); to = [lerp(s[0], e[0] / d * q, 0.55), lerp(s[1], e[1] / d * q, 0.55)]; end = 3; }
      end ||= start + Math.max(0.1, Math.hypot(to[0] - s[0], to[1] - s[1]) / 6.4);
      const u = clamp((t - start) / Math.max(0.1, end - start), 0, 1);
      let what = u > 0 && u < 1 && to !== s ? 1 : 0;
      if (mine && play.dive && t > play.get - 0.3 && t < play.get + 0.4) what = 4;
      else if (mine && u >= 1 && t < play.get + 0.35) what = 2;
      for (const h of play.throws) {
        if (h.by === k && t > h.t0 - 0.22 && t < h.t0 + 0.35) what = 3;
        else if (base === h.base && u >= 1 && t > h.t0 && t < h.t1 + 0.35) what = base === 1 ? 5 : 2;
      }
      return [r2(lerp(s[0], to[0], u)), r2(lerp(s[1], to[1], u)), what];
    });
  }
  /** Whose runner that is: a seat, or -1 for the computer. */
  const seatOf = (id) => { const i = g.seatOf[g.half][id]; return i >= 0 ? i : -1; };
  // [id, x, z, turn, what, seat]: 0 waits off the base, 1 runs, 2 slides
  function runnersNow() {
    const out = [];
    if (g.derby) return out;
    const { play } = g, inPlay = play && (g.phase === 'play' || g.phase === 'result'), t = g.phase === 'play' ? g.time : inPlay ? play.end + g.time : 0;
    if (inPlay) for (const r of play.runners) { const p = runnerAt(r, t); if (p) out.push([r.id, ...p.map(r2), seatOf(r.id)]); }
    // Two steps off the base, more as the pitch comes in, and back again when nothing happens.
    const off = g.phase === 'ready' ? 1.6 : g.phase === 'windup' ? lerp(1.6, 3, clamp(g.time / TIMES.windup, 0, 1)) : g.phase === 'pitch' ? lerp(3, LEAD, clamp(g.clock / g.pitch.at, 0, 1)) : inPlay ? lerp(LEAD, 0.2, clamp(t, 0, 1)) : lerp(LEAD, 1.6, clamp(g.time, 0, 1));
    const seen = new Set(inPlay ? play.runners.map((r) => r.id) : []);
    if (g.phase !== 'change') g.bases.forEach((b, i) => { if (b !== null && !seen.has(b)) out.push([b, ...leadAt(i + 1, off).map(r2), 0, seatOf(b)]); });
    return out;
  }
  g.frame = () => {
    const ball = ballNow(), p = g.pitch, s = g.swing;
    return {
      ph: g.phase, t: r2(g.time), ball: ball && ball.map((v) => Math.round(v * 1000) / 1000 || 0), half: g.half, inn: g.inning, outs: g.outs, b: g.balls, s: g.strikes,
      bat: g.seat.bat, pit: g.seat.pitch, order: g.derby ? g.turn : g.order[g.half], side: g.batter ? g.batter.side : g.derby ? 1 : g.botSide,
      on: g.players.map((q) => (q.connected ? 1 : 0)), bases: g.bases.map((b) => (b === null ? 0 : seatOf(b) + 2)), // 1 the computer, 2 and up: seat + 2
      aim: g.phase === 'ready' && g.pitcher && !g.batter ? target(g.pitcher).map(r2) : null, off: g.walkOff ? 1 : 0,
      pitch: p && g.phase !== 'windup' && g.phase !== 'ready' ? [p.type, r2(p.x), r2(p.y), r2(p.at), p.mph] : null, clock: Math.round(g.clock * 1000) / 1000,
      swing: s && g.phase !== 'ready' ? [Math.round((g.phase === 'pitch' ? g.clock - s.at : g.phase === 'play' ? s.meet - s.at + g.time : 9) * 1000) / 1000, r2(s.meet - s.at), s.hit ? 1 : 0, s.err, s.mph] : null,
      play: g.play && (g.phase === 'play' || g.phase === 'result') ? [g.play.kind, r2(g.play.f.carry), g.play.f.homer ? 1 : 0, r2(g.play.f.landed), r2(g.play.f.dir), g.play.close?.base ?? 0, r2(g.play.close?.t ?? 0)] : null,
      field: g.derby ? null : fieldersNow(), run: runnersNow(), note: g.note && (g.phase === 'result' || g.phase === 'change') ? [g.note.kind, g.note.text] : null,
      runs: g.teams.map((t) => t.runs), line: g.line.map((l) => l.slice()), hits: g.teams.map((t) => t.hits), derby: g.derby ? g.players.map((q) => [q.pitches, q.homers, q.best, q.total]) : null, ev: g.events.slice(),
    };
  };

  g.stats = () => {
    const far = ['Longest hit', (p) => (got(p, 'far') ? `${got(p, 'far')} ft` : '')], homers = ['Home runs', (p) => p.homers], missed = ['Swings missed', (p) => of(got(p, 'misses'), got(p, 'swings'))];
    return derby ? tallies(g.players, [homers, ['Balls hit', 'balls'], far, ['Average hit', (p) => (got(p, 'balls') ? `${Math.round(got(p, 'sum') / got(p, 'balls'))} ft` : '')], missed])
      : tallies(g.players, [['Hits', 'hits'], homers, ['Runs batted in', 'rbi'], far, ['Walks', 'walks'], missed, ['Struck out', 'outs'], ['Strikeouts pitched', 'ks']]);
  };
  g.result = () => {
    if (g.phase !== 'over') return null;
    if (derby) {
      const rank = (a, b) => b.homers - a.homers || b.total - a.total, s = g.players.slice().sort(rank), top = s.filter((p) => !rank(p, s[0])).length;
      return {
        title: s.length === 1 ? `${s[0].homers} home run${s[0].homers === 1 ? '' : 's'}` : top > 1 ? 'It’s a tie!' : `${s[0].name} wins!`,
        rows: s.map((p) => ({ name: p.name, text: `${p.homers} home run${p.homers === 1 ? '' : 's'}${p.best ? `, longest ${p.best} ft` : ''}`, winner: !rank(p, s[0]) })),
      };
    }
    const [a, b] = g.teams, best = Math.max(a.runs, b.runs);
    return { title: a.runs === b.runs ? 'It’s a tie!' : `${(a.runs > b.runs ? a : b).short} win${(a.runs > b.runs ? a : b).members.length === 2 ? '' : 's'}!`,
      rows: g.teams.map((t) => ({ name: t.name, text: `${t.runs} run${t.runs === 1 ? '' : 's'}, ${t.hits} hit${t.hits === 1 ? '' : 's'}`, winner: t.runs === best })) };
  };
  return g;
}
