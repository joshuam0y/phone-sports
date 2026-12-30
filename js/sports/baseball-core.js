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

export const MODES = [{ id: 'derby', name: 'Home Run Derby' }, { id: 'game', name: 'Quick Game' }];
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
  fast: { name: 'Fastball', time: 1.0, dx: -0.05, dy: 0.05, arc: 0.1 },
  curve: { name: 'Curveball', time: 1.32, dx: 0.4, dy: -0.55, arc: 0.45 },
  slider: { name: 'Slider', time: 1.14, dx: 0.6, dy: -0.1, arc: 0.16 },
  slow: { name: 'Change-up', time: 1.55, dx: -0.12, dy: -0.25, arc: 0.42 },
};
export const ZONE = { half: 0.32, low: 0.5, high: 1.2 };
export const inZone = (p) => Math.abs(p.x) <= ZONE.half && p.y >= ZONE.low && p.y <= ZONE.high;
const outside = (p) => Math.hypot(Math.max(0, Math.abs(p.x) - ZONE.half), Math.max(0, ZONE.low - p.y, p.y - ZONE.high));

/** Ball position `t` seconds after release. Past the plate it slows down into the glove, which hides network delay. */
export const CATCH = 0.4;
export function pitchAt(p, t) {
  const u = t / p.time;
  if (u <= 1) {
    const k = u * u * u, f = PITCHES[p.type];
    return [lerp(p.from[0], p.x - p.dx, u) + p.dx * k, lerp(p.from[1], p.y - f.dy, u) + f.dy * k + f.arc * 4 * u * (1 - u), lerp(p.from[2], 0, u)];
  }
  const v = clamp((t - p.time) / CATCH, 0, 1), e = 1 - (1 - v) ** 2;
  return [p.x * (1 + 0.1 * e), lerp(p.y, 0.8, e * 0.5), e * 1.25];
}

// ---- contact ---------------------------------------------------------------
export const WINDOW = 0.19;                         // seconds either side that still touch the ball
/** err = seconds from perfect (negative = early); side 1 = right-handed. Returns null for a miss. */
export function contact({ err, power, lift, pitch, side = 1, random, boost = 0, window = WINDOW }) {
  const off = outside(pitch), w = window * clamp(1 - off * 1.7, 0.25, 1), a = Math.abs(err);
  if (a > w) return null;
  const q = (1 - (a / WINDOW) ** 1.7) * clamp(1 - off * 1.2, 0.3, 1);
  return {
    dir: err * 345 * side + gauss(random) * 5,
    loft: clamp(9 + boost + 19 * lift + (pitch.y - 0.85) * 16 + gauss(random) * (6 + 12 * (1 - q)), -20, 72),
    speed: (24.5 + 20 * clamp(power, 0.3, 1.1)) * (0.6 + 0.4 * q) * (0.98 + 0.04 * random()) * (boost ? 1.045 : 1),
    q,
  };
}

/** The whole path of a batted ball, one point per 1/60 s. */
export function flight({ speed, loft, dir }, start = [0, 0.9, -0.3]) {
  const h = 1 / 240, a = dir * RAD, l = loft * RAD;
  let [x, y, z] = start, vx = Math.sin(a) * Math.cos(l) * speed, vy = Math.sin(l) * speed, vz = -Math.cos(a) * Math.cos(l) * speed;
  const path = [[x, y, z]], foul = Math.abs(dir) > 45;
  let homer = false, carry = 0, landed = 0, wall = false, over = null, top = y;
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
        if (vn > 0) { vx -= 1.35 * vn * nx; vz -= 1.35 * vn * nz; wall = true; }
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
  return { path, foul, homer, carry, landed: landed || 9, wall, over: over ? over / 240 : 0, top, dir };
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
const SPOTS = [[0, MOUND], [0, 1.9], [17.5, -23], [8, -36], [-8, -36], [-17.5, -23], [-33, -68], [0, -80], [33, -68]];
export const FIELDERS = SPOTS;
const legs = (from, to, start, speed = 7.3) => Array.from({ length: to - from }, (_, i) => start + 0.3 + (i + 1) * D / speed);

function planPlay(f, bases, outs, random) {
  const { path, foul, homer } = f, play = { f, runners: [], throws: [], who: -1, get: 99, out: [], runs: 0, bases: bases.slice(), text: '', kind: '', end: 0 };
  const runner = (id, from, to, start = 0, outAt = 0) => play.runners.push({ id, from, to, start, outAt });
  if (foul) { play.kind = 'foul'; play.text = 'Foul ball'; play.end = Math.min(2.3, path.length / 60); return play; }
  if (homer) {
    const o = advanceRunners(bases, 'hit', 4, 'B'); play.runs = o.runs; play.bases = o.bases; play.kind = 'homer';
    play.text = o.runs === 4 ? 'GRAND SLAM!' : 'HOME RUN!';
    bases.forEach((b, i) => { if (b !== null) runner(b, i + 1, 4); }); runner('B', 0, 4);
    play.end = f.landed + 2; return play;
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
      if (react + Math.max(0, Math.hypot(x - SPOTS[k][0], z - SPOTS[k][1]) - 0.9) / speed <= t) { play.who = k; play.get = t; play.at = [x, z]; play.air = t < f.landed; break; }
    }
  }
  if (play.who < 0) { play.who = 7; play.get = path.length / 60; const e = path[path.length - 1]; play.at = [e[0], e[2]]; play.air = false; }
  const [px, pz] = play.at, T = play.get, far = Math.hypot(px, pz), from = [px, 1.6, pz];
  const toss = (base, at) => { const b = BASES[base], t = at + 0.12 + Math.hypot(b[0] - px, b[1] - pz) / 33; return { t0: at, t1: t, from, to: [b[0], 1.2, b[1]], base }; };
  if (play.air) {
    play.out.push(['B', T]); runner('B', 0, 1, 0, T);
    play.kind = 'out'; play.text = play.who < 6 && f.top < 5 ? 'Line drive, caught!' : 'Caught!';
    if (bases[2] !== null && outs < 2 && far > 62) {
      play.runs = 1; play.bases[2] = null; runner(bases[2], 3, 4, T); play.throws.push(toss(4, T + 0.6)); play.text = 'Caught, but the runner scores';
    }
    play.end = Math.max(T + 1.1, play.runs ? T + 4.1 : 0);
    return play;
  }
  const run = legs(0, 3, 0), first = toss(1, T + 0.5);
  if (far < 48 && first.t1 < run[0] + 0.12) {        // ground ball to the infield: out at first
    play.kind = 'out'; play.text = 'Out at first';
    const two = toss(2, T + 0.45), b2 = BASES[2], b1 = BASES[1], relay = { t0: two.t1 + 0.5, t1: two.t1 + 0.6 + D / 33, from: [b2[0], 1.4, b2[1]], to: [b1[0], 1.2, b1[1]], base: 1 };
    const double = bases[0] !== null && outs < 2 && two.t1 < 3.5 && relay.t1 < run[0] + 0.35;
    const after = outs + (double ? 2 : 1);
    let forced = true; const next = [null, null, null];
    bases.forEach((b, i) => {
      if (b === null) { forced = false; return; }
      if (i === 0 && double) { play.out.push([b, two.t1]); runner(b, 1, 2, 0, two.t1); return; }
      if (forced || i === 2 && outs < 2 && far > 30) { runner(b, i + 1, i + 2); if (i === 2) { if (after < 3) play.runs++; } else next[i + 1] = b; }
      else next[i] = b;
    });
    play.bases = next;
    if (double) { play.throws.push(two, relay); play.text = 'DOUBLE PLAY!'; } else play.throws.push(first);
    const last = play.throws[play.throws.length - 1].t1;
    play.out.push(['B', last]); runner('B', 0, 1, 0, last);
    play.end = last + 0.9;
    return play;
  }
  let n = 1;
  if (far > 48) for (let b = 2; b <= 3; b++) if (run[b - 1] < toss(b, T + 0.75).t1 - (b === 3 ? 0.1 : -0.1)) n = b;
  play.kind = 'hit'; play.text = far < 48 ? 'Infield single' : ['', 'Single!', 'Double!', 'TRIPLE!'][n];
  const next = [null, null, null]; let when = run[n - 1];
  [2, 1, 0].forEach((i) => {
    const b = bases[i]; if (b === null) return;
    let to = i + 1 + n;
    if (n < 3 && far > 60 && to < 4 && (i === 1 || random() < 0.35) && (to === 3 ? !next[2] : true)) to++;
    runner(b, i + 1, Math.min(4, to)); when = Math.max(when, legs(i + 1, Math.min(4, to), 0).pop());
    if (to >= 4) play.runs++; else next[to - 1] = b;
  });
  next[n - 1] = 'B'; runner('B', 0, n); play.bases = next;
  play.throws.push(toss(far < 48 ? 1 : Math.min(3, n + 1), T + 0.75));
  play.end = Math.min(8.5, Math.max(when, play.throws[0].t1) + 0.7);
  return play;
}

const runnerAt = (r, t) => {
  if (r.outAt && t > r.outAt + 0.5) return null;
  const p = clamp(r.from + Math.max(0, t - r.start - 0.3) * 7.3 / D, r.from, r.to), i = Math.min(3, Math.floor(p)), a = BASES[i], b = BASES[i + 1], u = p - i;
  if (p >= 4) return null;
  const out = Math.sin(Math.PI * u) * 1.5; // round the corners a little
  const cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2 + S, l = Math.hypot(cx, cz) || 1;
  return [lerp(a[0], b[0], u) + cx / l * out, lerp(a[1], b[1], u) + cz / l * out, Math.atan2(b[0] - a[0], b[1] - a[1]), p > r.from && p < r.to ? 1 : 0];
};

// ---- people ---------------------------------------------------------------------
/** What a beginner's phone sends for one swing (timing is separate). */
export const humanSwing = (r) => ({ power: clamp(0.74 + 0.16 * gauss(r), 0.2, 1.1), lift: clamp(0.25 + 0.3 * gauss(r), -1, 1) });
const botSwing = (r) => ({ power: clamp(0.7 + 0.14 * gauss(r), 0.3, 1.05), lift: clamp(0.22 + 0.32 * gauss(r), -1, 1) });
const BOT_SIGMA = 0.078;

export const TIMES = { intro: 0.9, windup: 0.85, result: 1.7, change: 2.6, clock: 25, grace: 2.5 };
const LAST_INNING = 5, MERCY = 7;
/** [pitches for everybody in the derby, how many before the next one is up]: fewer when many wait. */
export const pitchesFor = (n) => (n > 6 ? [4, 1] : n > 5 ? [5, 1] : n > 2 ? [6, 2] : [10, 5]);

export function createBaseball({ mode = 'derby', players, random = Math.random }) {
  const derby = mode !== 'game';
  const g = {
    mode: derby ? 'derby' : 'game', derby, phase: 'intro', time: 0, clock: 0, pitchNo: 0, events: [], eventId: 0,
    players: players.map((p) => ({ ...p, connected: p.connected !== false, away: 9, side: p.handed === 'left' ? -1 : 1, left: p.handed === 'left', late: 0, pitches: 0, homers: 0, best: 0, total: 0, choice: 'fast', spot: [0, 0] })),
    turn: 0, inning: 1, half: 0, outs: 0, balls: 0, strikes: 0, bases: [null, null, null], teams: [], lineup: [0, 0], order: [0, 0],
    pitch: null, swing: null, play: null, note: null, bot: null,
  };
  [g.each, g.row] = pitchesFor(g.players.length);
  const half = Math.ceil(g.players.length / 2);
  g.teams = (derby ? [] : [g.players.slice(0, half), g.players.slice(half)]).map((list, i) => {
    const members = list.map((p) => g.players.indexOf(p));
    const used = g.players.map((p) => p.color);
    return { members, runs: 0, hits: 0, name: list.map((p) => p.name).join(' & ') || 'Computer', short: list.length > 2 ? `${list[0].name}’s team` : list.map((p) => p.name).join(' & ') || 'Computer', color: list[0]?.color || ['#19a5a0', '#2878e0', '#f27ab0'].find((c) => !used.includes(c)), side: i };
  });
  const here = (p) => p && (p.connected || p.away < TIMES.grace);
  const event = (k, text = '') => { g.events.push([++g.eventId, k, text]); if (g.events.length > 6) g.events.shift(); };
  const go = (phase) => { g.phase = phase; g.time = 0; };
  const pick = (team, n) => { const m = team.members.filter((i) => here(g.players[i])); return m.length ? m[n % m.length] : -1; };

  // Seats: the person whose turn it is, or null when the computer plays.
  g.seat = { bat: -1, pitch: -1 };
  const seats = () => {
    if (derby) { g.seat = { bat: g.turn, pitch: -1 }; return; }
    const t = g.teams[g.half], o = g.teams[1 - g.half];
    g.seat = { bat: pick(t, g.lineup[g.half]), pitch: pick(o, g.inning - 1) };
  };
  Object.defineProperty(g, 'batter', { get: () => { const p = g.players[g.seat.bat]; return here(p) ? p : null; } });
  Object.defineProperty(g, 'pitcher', { get: () => { const p = g.players[g.seat.pitch]; return here(p) ? p : null; } });

  function throwPitch(msg) { // msg = null: the computer pitches
    g.tip = '';
    let type, x, y;
    if (derby) { type = random() < 0.75 ? 'fast' : 'slow'; x = (random() - 0.5) * 0.36; y = 0.75 + random() * 0.25; }
    else if (msg) {
      const p = g.players[g.seat.pitch], power = clamp(num(msg.power, 0.7), 0.1, 1.1), spin = clamp(num(msg.spin, 0), -1, 1);
      const wild = 0.07 + Math.max(0, power - 0.9) * 0.6 + Math.max(0, 0.4 - power) * 0.3;
      type = p.choice; x = p.spot[0] * 0.23 + spin * 0.12 + gauss(random) * wild; y = 0.85 + p.spot[1] * 0.24 + gauss(random) * wild;
      g.pace = clamp(1.16 - power * 0.2, 0.93, 1.12);
    } else {
      type = ['fast', 'fast', 'curve', 'slider', 'slow'][Math.floor(random() * 5)];
      const good = random() < (g.balls === 3 ? 0.8 : 0.66), a = random() * 6.283, s = good ? Math.sqrt(random()) : 1.35 + random() * 0.7;
      x = Math.cos(a) * s * 0.3; y = 0.85 + Math.sin(a) * s * 0.3;
    }
    if (!msg) g.pace = derby ? 1.08 : 1;
    x = clamp(x, -0.95, 0.95); y = clamp(y, 0.12, 1.75);
    const f = PITCHES[type], time = f.time * g.pace;
    g.pitch = { type, x, y, dx: f.dx, time, from: derby ? [0, 1.25, MOUND + 1.1] : [msg && g.players[g.seat.pitch]?.left ? 0.45 : -0.45, 1.85, MOUND + 1.2], at: time };
    g.swing = null; g.pitchNo++; go('windup');
  }

  function planBot() {
    const p = g.pitch, zone = inZone(p);
    if (random() > (zone ? 0.78 : 0.24 + (g.strikes === 2 ? 0.12 : 0))) return { at: 99 };
    return { at: p.at + gauss(random) * BOT_SIGMA * (p.type === 'fast' ? 1 : 1.1), ...botSwing(random) };
  }

  function swing(msg, when, p) {
    let err = when - g.pitch.at;
    if (err < -0.6) return false;                      // still getting ready
    if (p) { err -= p.late; if (Math.abs(err) < WINDOW) p.late = clamp(p.late + err * 0.2, 0, 0.04); } // learns a slow screen
    const side = p ? p.side : g.botSide;
    const hit = contact({ err, power: num(msg.power, 0.6), lift: clamp(num(msg.lift, 0), -1, 1), pitch: g.pitch, side, random, boost: derby ? 8 : 0, window: derby ? WINDOW : 0.15 });
    // The bat needs a moment to reach the ball; an early swing meets it in front of the plate.
    g.swing = { at: g.clock, meet: Math.max(g.clock + 0.07, g.pitch.at - 0.05), err: Math.round(err * 1000) / 1000, hit, power: num(msg.power, 0.6) };
    const ms = Math.round(Math.abs(err) * 1000), timing = ms < 35 ? 'Perfect timing' : err < 0 ? `Early by ${ms / 1000 < 0.1 ? 'a touch' : 'a lot'}` : `Late by ${ms / 1000 < 0.1 ? 'a touch' : 'a lot'}`;
    g.tip = !p ? '' : `${Math.round(clamp(num(msg.power, 0.6), 0, 1.1) * 100)}% power. ${timing}${!hit ? (ms < 35 ? ', but that pitch was too far away' : err < 0 ? ': wait for the ring to close' : ': start your swing sooner') : ''}`;
    if (p) event(hit ? 'feel-hit' : 'feel-miss', p.id);
    if (!hit) event('whoosh');
    add(p, 'swings'); if (!hit) add(p, 'misses');
    return true;
  }

  function finish(text, kind, change = false) { g.note = { text, kind, change }; event(kind, text); go('result'); }
  const newBatter = () => { g.balls = g.strikes = 0; g.lineup[g.half]++; g.order[g.half]++; };
  const over = () => g.half === 1 && g.inning >= 3 && g.teams[1].runs > g.teams[0].runs;

  function call(kind) {
    if (derby) {
      const p = g.players[g.turn]; p.pitches++;
      return finish(kind === 'foul' ? 'Foul ball' : kind === 'taken' ? 'No swing' : 'Missed!', kind === 'foul' ? 'foul' : 'strike');
    }
    const o = applyCall(g, kind === 'taken' ? (inZone(g.pitch) ? 'strike' : 'ball') : kind === 'miss' ? 'strike' : 'foul');
    const label = kind === 'foul' ? 'Foul ball' : kind === 'miss' ? 'Swing and a miss' : inZone(g.pitch) ? 'Strike' : 'Ball';
    g.balls = o.count.balls; g.strikes = o.count.strikes;
    if (o.end === 'walk') { const a = advanceRunners(g.bases, 'walk', 0, g.order[g.half]); g.bases = a.bases; score(a.runs); add(batter(), 'walks'); add(batter(), 'rbi', a.runs); newBatter(); return finish('Walk', 'walk', over()); }
    if (o.end === 'strikeout') { add(batter(), 'outs'); add(g.players[g.seat.pitch], 'ks'); g.outs++; newBatter(); return finish('STRIKEOUT!', 'strikeout', g.outs >= 3); }
    finish(label, kind === 'foul' ? 'foul' : label === 'Ball' ? 'ball' : 'strike');
  }
  const score = (n) => { const t = g.teams[g.half]; t.runs += n; g.halfRuns = (g.halfRuns || 0) + n; };

  const batter = () => g.players[derby ? g.turn : g.seat.bat];
  function meet() {
    const h = g.swing.hit, f = flight(h, pitchAt(g.pitch, g.swing.meet).map((v, i) => (i === 2 ? clamp(v, -0.9, -0.1) : v)));
    g.strength = h.q;
    if (derby) {
      g.play = { f, runners: [], throws: [], who: -1, get: 99, out: [], kind: f.foul ? 'foul' : f.homer ? 'homer' : 'hit', end: f.homer ? f.landed + 0.5 : Math.min(f.landed + 0.7, 5), runs: 0 };
    } else {
      const outs = g.outs; g.play = planPlay(f, g.bases, outs, random);
      g.play.runners.forEach((r) => { if (r.id === 'B') r.id = g.order[g.half]; });
      g.play.bases = g.play.bases.map((b) => (b === 'B' ? g.order[g.half] : b));
    }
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
    finish(play.text + (play.kind === 'homer' && play.runs > 1 || play.runs && play.kind !== 'homer' ? ` ${runs}` : ''), play.kind, g.outs >= 3 || over());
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
      if (over() || g.inning >= 3 && (g.half === 1 && a.runs !== b.runs || g.half === 0 && b.runs > a.runs) || g.half === 1 && g.inning >= LAST_INNING) { event('over'); return go('over'); }
      if (g.half === 1) g.inning++;
      g.half = 1 - g.half; g.outs = g.balls = g.strikes = g.halfRuns = 0; g.bases = [null, null, null];
      if (g.inning > 3) g.bases[1] = g.order[g.half] + 8; // extra innings start with a runner on second
      seats(); newLook();
      g.note = { text: `${g.half ? 'Bottom' : 'Top'} of inning ${g.inning}: ${g.teams[g.half].short} bat${g.teams[g.half].members.length > 2 ? 's' : ''}`, kind: 'change' };
      event('change', g.note.text); return go('change');
    }
    seats(); newLook(); go('ready');
  }
  const newLook = () => { g.botSide = g.order[g.half] % 3 === 1 ? -1 : 1; };
  newLook(); seats();

  g.input = (id, msg, lag = 0) => {
    const p = g.players.find((q) => q.id === id);
    if (!p || !msg) return false;
    if (msg.t === 'bat') return p === g.batter && g.phase === 'pitch' && !g.swing ? swing(msg, g.clock - clamp(num(lag, 0), 0, 0.5), p) : false;
    if (msg.t === 'throw') { if (p !== g.pitcher || g.phase !== 'ready') return false; p.idle = false; throwPitch(msg); return true; }
    if (msg.t !== 'button') return false;
    if (msg.id === 'side') { if (p !== g.batter || g.phase === 'pitch' || g.phase === 'play') return false; p.side = -p.side; return true; }
    if (p !== g.pitcher) return false;
    p.idle = false;
    if (PITCHES[msg.id]) { p.choice = msg.id; return true; }
    const m = { left: [-1, 0], right: [1, 0], high: [0, 1], low: [0, -1] }[msg.id];
    if (!m) return false;
    p.spot = [clamp(p.spot[0] + m[0], -2, 2), clamp(p.spot[1] + m[1], -2, 2)];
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
    } else if (g.phase === 'play') { if (g.time >= g.play.end) endPlay(); }
    else if (g.phase === 'result') { if (g.time >= (g.note.kind === 'homer' ? 2.4 : g.note.kind === 'ball' || g.note.kind === 'strike' || g.note.kind === 'foul' ? 1.1 : TIMES.result)) nextPitch(); }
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
  function fieldersNow() {
    const { play } = g;
    return SPOTS.map((s, k) => {
      if (!play || play.kind === 'foul' || play.kind === 'homer' && k < 6 || g.phase !== 'play' && g.phase !== 'result') return [s[0], s[1], 0];
      const t = g.phase === 'play' ? g.time : play.end;
      let to = s, end = 2.2;
      if (k === play.who) { to = play.at; end = play.get; }
      else if (play.kind !== 'homer' && k === 2) to = [BASES[1][0] + 0.6, BASES[1][1] - 0.8];
      else if (play.kind !== 'homer' && k === 5) to = [BASES[3][0] - 0.6, BASES[3][1] - 0.8];
      else if (play.kind !== 'homer' && k === (play.at?.[0] > 0 ? 4 : 3)) to = [0, BASES[2][1] - 0.6];
      else if (k > 5) { const e = play.at || play.f.path[Math.min(play.f.path.length - 1, Math.round(play.f.over * 60) || 9999)].filter((_, i) => i !== 1), d = Math.hypot(e[0], e[1]) || 1, q = Math.min(d, fenceAt(play.f.dir) - 2); to = [lerp(s[0], e[0] / d * q, 0.55), lerp(s[1], e[1] / d * q, 0.55)]; end = 3; }
      const start = 0.3, u = clamp((t - start) / Math.max(0.1, end - start), 0, 1);
      return [r2(lerp(s[0], to[0], u)), r2(lerp(s[1], to[1], u)), u > 0 && u < 1 ? 1 : k === play.who && t >= play.get && t < play.get + 1.2 ? 2 : 0];
    });
  }
  function runnersNow() {
    const out = [];
    if (g.derby) return out;
    if (g.play && (g.phase === 'play' || g.phase === 'result')) {
      const t = g.phase === 'play' ? g.time : g.play.end + g.time, moving = new Set(g.play.runners.map((r) => r.id));
      for (const r of g.play.runners) { const p = runnerAt(r, t); if (p) out.push([r.id, ...p.map(r2)]); }
      g.bases.forEach((b, i) => { if (b !== null && !moving.has(b)) out.push([b, r2(BASES[i + 1][0]), r2(BASES[i + 1][1]), 0, 0]); });
      if (g.phase === 'play') return out;
      return out.filter((r, i) => out.findIndex((q) => q[0] === r[0]) === i);
    }
    g.bases.forEach((b, i) => { if (b !== null) out.push([b, r2(BASES[i + 1][0]), r2(BASES[i + 1][1]), 0, 0]); });
    return out;
  }
  g.frame = () => {
    const ball = ballNow(), p = g.pitch, s = g.swing;
    return {
      ph: g.phase, t: r2(g.time), ball: ball && ball.map((v) => Math.round(v * 1000) / 1000 || 0), half: g.half, inn: g.inning, outs: g.outs, b: g.balls, s: g.strikes,
      bat: g.seat.bat, pit: g.seat.pitch, order: g.derby ? g.turn : g.order[g.half], side: g.batter ? g.batter.side : g.derby ? 1 : g.botSide,
      on: g.players.map((q) => (q.connected ? 1 : 0)), bases: g.bases.map((b) => (b === null ? 0 : 1)),
      pitch: p && g.phase !== 'windup' && g.phase !== 'ready' ? [p.type, r2(p.x), r2(p.y), r2(p.at)] : null, clock: Math.round(g.clock * 1000) / 1000,
      swing: s && g.phase !== 'ready' ? [Math.round((g.phase === 'pitch' ? g.clock - s.at : g.phase === 'play' ? s.meet - s.at + g.time : 9) * 1000) / 1000, r2(s.meet - s.at), s.hit ? 1 : 0, s.err] : null,
      play: g.play && (g.phase === 'play' || g.phase === 'result') ? [g.play.kind, r2(g.play.f.carry), g.play.f.homer ? 1 : 0, r2(g.play.f.landed), r2(g.play.f.dir)] : null,
      field: g.derby ? null : fieldersNow(), run: runnersNow(), note: g.note && (g.phase === 'result' || g.phase === 'change') ? [g.note.kind, g.note.text] : null,
      runs: g.teams.map((t) => t.runs), hits: g.teams.map((t) => t.hits), derby: g.derby ? g.players.map((q) => [q.pitches, q.homers, q.best, q.total]) : null, ev: g.events.slice(),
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
        title: s.length === 1 ? `${s[0].homers} home run${s[0].homers === 1 ? '' : 's'}` : top > 1 ? 'A tie!' : `${s[0].name} wins!`,
        rows: s.map((p) => ({ name: p.name, text: `${p.homers} HR${p.best ? `, best ${p.best} ft` : ''}`, winner: !rank(p, s[0]) })),
      };
    }
    const [a, b] = g.teams, best = Math.max(a.runs, b.runs);
    return { title: a.runs === b.runs ? 'A tie!' : `${(a.runs > b.runs ? a : b).short} win${(a.runs > b.runs ? a : b).members.length === 2 ? '' : 's'}!`,
      rows: g.teams.map((t) => ({ name: t.name, text: `${t.runs} run${t.runs === 1 ? '' : 's'}, ${t.hits} hit${t.hits === 1 ? '' : 's'}`, winner: t.runs === best })) };
  };
  return g;
}
