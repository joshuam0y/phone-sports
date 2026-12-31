// Racket sports: rules, ball flight and computer players. Pure, no DOM.
// World: x right, y up, z towards team 0's end; the net is z = 0. "Local" values are seen by a team that
// faces the net: lx = s*x (positive = that team's right), lz = s*z (distance from the net), s = +1 / -1.
// Air drag is linear, so a flight has a closed form: the whole future of a shot is known when it is hit.
// That makes lag compensation, watching screens and "where will it be?" questions simple.
import { skillsFor, racketPlayer } from './rivals.js';
import { add, most, got, percent, tallies } from '../tally.js';
import { HELP, missed, hit as counts, helpOf, fire } from './knack.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
export const STEP = 1 / 120;
const SLOW = 0.4;       // ball speed factor just after the ideal moment, while a late swing can still arrive
const SERVE_WAIT = 15;  // a server who does nothing gets a gentle automatic serve
export const TOSS = { every: 2.5, ideal: 0.72, length: 1.15, window: 0.34 };

// L, W: court length and singles width; W2: doubles width; net: height; top: height of the playing surface.
// slow/fast: seconds in the air for a soft/hard shot. ideal: comfortable contact height. off: feet to ball.
export const SPORT = {
  tennis: { name: 'Tennis', L: 19, W: 7.4, W2: 9.8, net: 0.95, top: 0, service: 5.6, g: 9.8, k: 0.12, r: 0.06, bounce: 0.76, grip: 0.8,
    slow: 1.5, fast: 1.02, smash: 0.72, ideal: 0.95, low: 0.25, high: 2.5, off: 0.85, speed: 5.8, clear: 0.28, base: 9.7, back: 4, scoring: 'tennis', games: 2, serves: 2, spread: 1.5 },
  pickleball: { name: 'Pickleball', L: 13.41, W: 6.1, W2: 6.1, net: 0.9, top: 0, kitchen: 2.13, g: 9.8, k: 0.4, r: 0.04, bounce: 0.68, grip: 0.8,
    slow: 1.3, fast: 0.84, smash: 0.62, ideal: 0.85, low: 0.2, high: 2.35, off: 0.68, speed: 4.4, clear: 0.2, base: 6.6, back: 3, scoring: 'rally', target: 7, serves: 1, spread: 1.1 },
  badminton: { name: 'Badminton', L: 13.4, W: 5.18, W2: 6.1, net: 1.55, top: 0, short: 1.98, longDoubles: 0.76, g: 9.8, k: 1.5, r: 0.04, bounce: 0, grip: 0,
    slow: 1.85, fast: 1.3, smash: 0.66, ideal: 2.15, low: 0.35, high: 2.75, off: 0.6, speed: 4.7, clear: 0.2, base: 3.9, back: 1.2, scoring: 'rally', target: 7, cap: 11, serves: 1, spread: 1.1 },
  tabletennis: { name: 'Table tennis', L: 3.4, W: 1.9, W2: 1.9, net: 0.18, top: 0.8, g: 7.4, k: 0.25, r: 0.025, bounce: 0.86, grip: 0.88,
    slow: 0.82, fast: 0.56, smash: 0.42, ideal: 1.08, low: 0.62, high: 1.9, off: 0.55, speed: 3.1, clear: 0.07, base: 2.45, back: 2.2, scoring: 'table', target: 7, serves: 1, spread: 0.34 },
};
export const RALLY_MODES = [
  { id: 'easy', name: 'Computer: easy' }, { id: 'normal', name: 'Computer: normal' }, { id: 'hard', name: 'Computer: hard' },
  { id: 'versus', name: '1 on 1' }, { id: 'doubles', name: 'Doubles' },
];
// window: seconds either side of the ideal moment. err: chance of a mistake on an easy ball. pace: 0 soft .. 1 hard.
export const LEVEL = {
  easy: { window: 0.3, run: 1.15, warm: 0.7, tire: 0.24, err: 0.21, stress: 0.3, speed: 0.78, pace: 0.3, aim: 0.35, fault: 0.12 },
  normal: { window: 0.185, run: 0.9, warm: 1.1, tire: 0.12, err: 0.075, stress: 0.2, speed: 0.93, pace: 0.64, aim: 0.7, fault: 0.1 },
  hard: { window: 0.18, run: 0.92, warm: 1.15, tire: 0.12, err: 0.022, stress: 0.12, speed: 1.08, pace: 0.85, aim: 0.85, fault: 0.06 },
};
// What it costs a person's player to set up for a backhand instead of running round it.
const DODGE = { tennis: 0.06, badminton: 0.08, pickleball: 0, tabletennis: 0 };
const BOTS = [['Pip', '#8d95a3'], ['Bolt', '#e39a00'], ['Mango', '#19b5b1'], ['Ziggy', '#8a44cf']];

// ---- flight ---------------------------------------------------------------
const drag = (k, t) => (1 - Math.exp(-k * t)) / k;
/** Position on one segment, `t` seconds after its start. */
function segPos(s, t) {
  const f = drag(s.k, t), h = (t - f) / s.k;
  return { x: s.x + s.vx * f + s.ax * h, y: s.y + s.vy * f - s.g * h, z: s.z + s.vz * f };
}
function segVel(s, t) {
  const e = Math.exp(-s.k * t), f = (1 - e) / s.k;
  return { vx: s.vx * e + s.ax * f, vy: s.vy * e - s.g * f, vz: s.vz * e };
}
/** Segment from `p` that reaches `to` after `T` seconds. */
function aimSeg(p, to, T, { g, k, ax = 0 }) {
  const f = drag(k, T), h = (T - f) / k;
  return { u: 0, x: p.x, y: p.y, z: p.z, vx: (to.x - p.x - ax * h) / f, vy: (to.y - p.y + g * h) / f, vz: (to.z - p.z) / f, g, k, ax };
}
/** Height above the playing surface at which a segment crosses the net, or null. */
function netHeight(c, s) {
  const q = 1 + s.z * s.k / s.vz;
  if (s.z * s.vz >= 0 || q <= 0) return null;
  return segPos(s, -Math.log(q) / s.k).y - c.top;
}

/** Follow a segment through net and bounces. Returns {segs, events}; `u` is seconds since the hit. */
export function tracePath(c, first, { spin = 0, width = c.W, plan = [] } = {}) {
  const segs = [{ ...first, u: 0 }], events = [], dt = 1 / 120;
  let s = segs[0], u = 0, n = 0, prev = segPos(s, 0), netDone = false;
  const push = (seg) => { seg.u = u; segs.push(seg); s = seg; };
  while (u < 6 && events.length < 7) {
    const a = u, p = segPos(s, u + dt - s.u);
    u += dt;
    if (!netDone && prev.z * p.z <= 0 && prev.z !== p.z && Math.abs(p.x) < width / 2 + 0.6) {
      const h = p.y - c.top - c.net;
      if (h < c.r * 0.9 && p.y > c.top - 0.05) {
        netDone = true;
        const v = segVel(s, u - s.u), cord = h > -c.r * 0.6;
        events.push({ u, type: cord ? 'cord' : 'net', x: p.x, y: p.y, z: 0 });
        if (cord) push({ ...s, x: p.x, y: Math.max(p.y, c.top + c.net + c.r * 0.5), z: Math.sign(v.vz) * 0.01, vx: v.vx * 0.6, vy: Math.abs(v.vy) * 0.25 + 1.1, vz: v.vz * 0.45, ax: 0 });
        else { push({ ...s, x: p.x, y: p.y, z: Math.sign(prev.z || -v.vz) * 0.05, vx: v.vx * 0.1, vy: Math.min(0.4, v.vy * 0.1), vz: -v.vz * 0.05, g: c.g, ax: 0 }); }
        prev = segPos(s, 0); continue;
      }
    }
    // The table only catches a ball that comes from above it.
    const over = (q) => c.top && Math.abs(q.x) <= c.W / 2 + c.r && Math.abs(q.z) <= c.L / 2 + c.r;
    const floor = over(p) && prev.y >= c.top + c.r - 1e-4 ? c.top + c.r : c.r;
    if (p.y < floor && p.y < prev.y) {
      let lo = a, hi = u;
      for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (segPos(s, m - s.u).y < floor) hi = m; else lo = m; }
      u = hi; n++;
      const q = segPos(s, u - s.u), v = segVel(s, u - s.u);
      events.push({ u, type: 'bounce', n, x: q.x, y: floor, z: q.z, table: floor > c.top && c.top > 0 });
      const next = plan[n - 1];
      if (next) push(aimSeg({ x: q.x, y: floor, z: q.z }, next.to, next.T, next));
      else {
        const e = c.bounce * (floor > c.r || !c.top ? 1 : 0.6) * (n > 1 ? 0.85 : 1 + 0.1 * spin), f = c.grip * (n > 1 ? 0.8 : 1 + 0.14 * spin);
        if (e < 0.05 || Math.abs(v.vy) < 0.5) { push({ x: q.x, y: floor, z: q.z, vx: 0, vy: 0, vz: 0, ax: 0, g: 0, k: 1 }); break; }
        push({ x: q.x, y: floor, z: q.z, vx: v.vx * f, vy: -v.vy * e, vz: v.vz * f, ax: 0, g: c.g, k: c.k });
      }
      prev = segPos(s, 0); continue;
    }
    prev = p;
  }
  return { segs, events };
}
function pathAt(segs, u) {
  let i = segs.length - 1;
  while (i > 0 && segs[i].u > u) i--;
  return segPos(segs[i], Math.max(0, u - segs[i].u));
}
/** Flight time of a shot at match time `t`, with the slower stretch around a human's hitting moment. */
export function shotU(shot, t) {
  const u = t - shot.t0, k = shot.slowK ?? SLOW;
  if (!(shot.slowFor > 0) || u <= shot.slowAt) return u;
  return u < shot.slowAt + shot.slowFor ? shot.slowAt + (u - shot.slowAt) * k : u - shot.slowFor * (1 - k);
}
export const shotPos = (shot, t) => pathAt(shot.segs, Math.max(0, shotU(shot, t)));

// ---- match ----------------------------------------------------------------
const sideOf = (team) => (team === 0 ? 1 : -1);
const isLeft = (p) => p?.handed === 'left' || p?.leftHanded === true || p?.avatar?.handed === 'left';

/** The short matches of a cup: no win by two, and after `limit` seconds whoever is ahead wins. */
export const cupRules = (sportId, n) => ({ golden: true, limit: n > 6 ? 50 : n > 4 ? 60 : 100, ...(sportId === 'tennis' ? { games: 1 } : { target: n > 4 ? 5 : 7 }) });

/** rules: values that replace those of SPORT, see cupRules. */
export function createMatch({ sportId, mode = 'normal', players = [], random = Math.random, rules = null }) {
  const c = rules ? { ...SPORT[sportId], ...rules } : SPORT[sportId], humans = players.slice(0, 4);
  // One player against the computer is singles; more players make it a doubles game.
  const doubles = mode === 'doubles' || humans.length > 2 || (mode !== 'versus' && humans.length > 1);
  const together = mode in LEVEL && humans.length > 1;
  const seats = doubles ? [null, null, null, null] : [null, null]; // seat = team + 2 * place
  const order = !doubles ? [0, 1] : together ? [0, 2, 1, 3] : [0, 1, 2, 3];
  humans.forEach((p, i) => { seats[order[i]] = p; });
  let bot = 0;
  const m = {
    sportId, mode, doubles, c, rules, random, width: doubles ? c.W2 : c.W, level: LEVEL[mode] || LEVEL.normal,
    window: LEVEL[mode]?.window || 0.22, run: LEVEL[mode]?.run || 0.92, warm: LEVEL[mode]?.warm || 1.15,
    players: seats.map((p, seat) => {
      const b = p ? null : BOTS[bot++];
      return { seat, team: seat % 2, place: seat >> 1, id: p ? p.id : `bot${bot}`, name: p ? p.name : b[0], color: p ? p.color || '#ff5a36' : b[1], avatar: p?.avatar || null,
        tally: p?.tally ?? {}, human: !!p, bot: !p || p.connected === false, left: isLeft(p), lag: 0.12, x: 0, z: 0, vx: 0, vz: 0, tx: 0, tz: 0, lock: 0, swing: null };
    }),
    time: 0, phase: 'serve', phaseAt: 0, until: 0,
    score: [0, 0], games: [0, 0], total: [0, 0], startedAt: 0, server: 0, receiver: 1, serveSide: 1, serveNo: 1, gameServer: 0, nextServer: 0, previousServer: -1,
    right: [0, 0],           // which place stands in the right-hand service court (rally scoring doubles)
    tableOrder: null, shot: null, shots: 0, contact: null, pending: null, winner: null, message: '', events: [], eventId: 0,
    stats: { rallies: [], reasons: {} },
  };
  const skills = skillsFor(4, random); m.players.forEach((p, i) => { p.v = racketPlayer(m.level, skills[i], random); }); // also for somebody whose phone goes away
  setServe(m);
  for (const p of m.players) { p.x = p.tx; p.z = p.tz; }
  return m;
}

/** Two other people on the same court: the next match of a cup. The clock and the events go on, for watching screens. */
export function restart(m, players) {
  const { time, eventId, events, shotId } = m, next = createMatch({ sportId: m.sportId, mode: m.mode, players, random: m.random, rules: m.rules });
  for (const key of ['idle', 'lastHit', 'redo', 'acc', 'pointTo']) delete m[key];
  Object.assign(m, next, { time, eventId, events, shotId, startedAt: time });
  setServe(m);
}
/** The bracket is on the screen: the clock runs, the match does not. */
export function hold(m, dt) { for (const key of ['time', 'phaseAt', 'startedAt', 'botServeAt', 'rallyStart']) m[key] += dt; }

/** What a person did, for the table at the end. Nothing is counted while the computer stands in for them. */
function note(m, type, e) {
  const p = m.players[e.seat], real = (q) => (q?.human && !q.bot ? q : null);
  if (type === 'whiff') add(real(p), 'missed');
  if (type === 'hit') { add(real(p), e.serve ? 'serves' : 'returns'); if (e.kind === 'smash' || e.label === 'Jump smash!') add(real(p), 'smashes'); if (e.label === 'Jump smash!') add(real(p), 'jumps'); }
  if (type !== 'point' && type !== 'fault') return;
  const by = real(m.players[m.shot?.by]), won = m.shot?.team === e.team, bad = /fault/i.test(e.reason);
  if (type === 'fault' || (bad && !won)) add(by, 'faults');
  else if (!won) add(by, 'errors');
  else if (e.reason === 'Ace') add(by, 'aces');
  else if (e.reason === 'Winner') add(by, 'winners');
  if (type === 'point' && e.shots) for (const q of m.players) most(real(q), 'long', e.shots);
}
/** people: everybody in the match, also those who are not on the court right now. */
export const statsOf = (people) => tallies(people, [['Perfect hits', 'perfect'], ['Aces', 'aces'], ['Serves in', (p) => percent(got(p, 'serves') - got(p, 'faults'), got(p, 'serves'))], ['Balls hit back', 'returns'], ['Winners', 'winners'], ['Smashes', 'smashes'], ['Jump smashes', 'jumps'], ['Swings missed', 'missed'], ['Out or net', 'errors'], ['Longest rally', 'long']]);
const emit = (m, type, data = {}) => { note(m, type, data); m.events.push({ id: ++m.eventId, t: m.time, type, ...data }); if (m.events.length > 40) m.events.shift(); };
const seatOf = (team, place) => team + 2 * place;
const gauss = (m) => Math.sqrt(-2 * Math.log(1 - m.random())) * Math.cos(2 * Math.PI * m.random());
const other = (t) => 1 - t;

/** Who serves, who receives and from which side, worked out from the score. */
function setServe(m) {
  const { c, score } = m, total = score[0] + score[1];
  if (c.scoring === 'tennis') {
    m.server = m.gameServer; m.serveSide = total % 2 ? -1 : 1;
    // Each partner keeps one receiving side: first partner right, second partner left.
    m.receiver = seatOf(other(m.server % 2), m.doubles && m.serveSide < 0 ? 1 : 0);
  } else if (c.scoring === 'rally') {
    const team = m.server % 2;
    m.serveSide = score[team] % 2 ? -1 : 1;
    if (m.doubles) {
      const place = (t) => (m.serveSide > 0 ? m.right[t] : 1 - m.right[t]);
      m.server = seatOf(team, place(team)); m.receiver = seatOf(other(team), place(other(team)));
    } else m.receiver = other(team);
  } else {
    const deuce = score[0] >= c.target - 1 && score[1] >= c.target - 1;
    const turn = deuce ? c.target - 1 + (total - 2 * (c.target - 1)) : Math.floor(total / 2);
    const n = m.players.length, ring = m.doubles ? [0, 1, 2, 3] : [0, 1];
    m.server = ring[turn % n]; m.receiver = ring[(turn + 1) % n]; m.serveSide = 1; m.tableOrder = ring;
  }
  startServe(m);
}
function startServe(m) {
  m.phase = 'serve'; m.phaseAt = m.time; m.shot = null; m.contact = null; m.pending = null; m.shots = 0; m.rallyStart = m.time;
  m.botServeAt = m.time + 1.5 + m.random() * 0.5;
  for (const p of m.players) { const h = home(m, p); p.tx = h.x; p.tz = h.z; p.swing = null; }
}

/** Where a player waits. */
function home(m, p) {
  const { c, sportId: id } = m, s = sideOf(p.team), serving = m.phase === 'serve' || m.shots < 1, isS = p.seat === m.server, isR = p.seat === m.receiver;
  const at = (lx, lz) => ({ x: s * lx, z: s * lz });
  const sd = m.serveSide, lane = m.doubles ? laneOf(m, p) : 0;
  if (id === 'tennis') {
    if (serving) {
      if (isS) return at(sd * 1, c.L / 2 + 0.35);
      if (isR) return at(sd * c.W * 0.32, c.L / 2 + 0.3);
      return at(-sd * 2.3, p.team === m.server % 2 ? 3.4 : 5.4);
    }
    if (!m.doubles) return at(clampAbs(s * p.x * 0.12, 0.5), c.base);
    const back = p.seat === m.server || p.seat === m.receiver;
    return at(lane * 2.3, back ? c.base : 3.6);
  }
  if (id === 'pickleball') {
    if (serving) {
      if (isS) return at(sd * 1.5, c.L / 2 + 0.25);
      if (isR) return at(sd * 1.5, c.L / 2 + 0.1);
      return at(-sd * 1.5, p.team === m.server % 2 ? c.L / 2 - 0.1 : c.kitchen + 0.5);
    }
    // The serving side must let the return bounce, so it stays back until the third shot has been played.
    const up = m.shots >= 3 || p.team !== m.server % 2;
    return at(lane * 1.5, up ? (m.doubles ? c.kitchen + 0.65 : c.kitchen + 1.7) : c.L / 2 - 0.2);
  }
  if (id === 'badminton') {
    if (serving) {
      if (isS) return at(sd * 0.6, c.short + 0.6);
      if (isR) return at(sd * (m.doubles ? 1.2 : 1), m.doubles ? 3.3 : 3.9);
      return at(-sd * 1.2, 4.2);
    }
    return at(lane * 1.45, c.base);
  }
  if (serving && isS) return at(m.doubles ? 0.5 : 0.35, c.L / 2 + 0.55);
  if (!m.doubles) return at(serving ? 0 : clampAbs(s * p.x * 0.25, 0.25), c.base);
  // Partners take turns, so the one who has just played clears the way.
  const next = m.shot ? nextInOrder(m) : m.receiver;
  if (p.seat === next || (serving && isR)) return at(0.25, c.base);
  const lately = m.shot && p.seat === m.shot.by;
  return at((p.place ? -1 : 1) * 1.05, c.base + (lately ? 0.25 : 0.5));
}
const clampAbs = (v, a) => clamp(v, -a, a);
function laneOf(m, p) {
  if (m.c.scoring === 'rally') return m.right[p.team] === p.place ? 1 : -1;
  if (p.team === m.server % 2) return p.seat === m.server ? m.serveSide : -m.serveSide;
  return p.place ? -1 : 1;
}
const nextInOrder = (m) => m.tableOrder[(m.tableOrder.indexOf(m.shot.by) + 1) % m.tableOrder.length];

/** Is a served ball good where it lands? x, z in world coordinates. */
export function serveIn(m, x, z) {
  const { c } = m, s = sideOf(other(m.server % 2)), lx = s * x * m.serveSide, lz = s * z, r = c.r;
  if (lz <= 0) return false;
  if (m.sportId === 'tennis') return lx > -r && lx < c.W / 2 + r && lz < c.service + r;
  if (m.sportId === 'pickleball') return lx > -r && lx < m.width / 2 + r && lz > c.kitchen + r && lz < c.L / 2 + r; // the kitchen line is a fault
  if (m.sportId === 'badminton') return lx > -r && lx < m.width / 2 + r && lz > c.short - r && lz < c.L / 2 - (m.doubles ? c.longDoubles : 0) + r;
  return lz < c.L / 2 + r && Math.abs(x) < c.W / 2 + r && (!m.doubles || lx > -r);
}
export const courtIn = (m, x, z) => Math.abs(x) < m.width / 2 + m.c.r && Math.abs(z) < m.c.L / 2 + m.c.r;

/** May the next shot be played before the ball bounces? */
export function mayVolley(m) {
  if (m.sportId === 'badminton') return true;
  if (m.sportId === 'tabletennis') return false;
  return m.shots >= (m.sportId === 'pickleball' ? 3 : 2); // serve must bounce; in pickleball the return as well
}

// ---- receiving ------------------------------------------------------------
/** Best moment and place for `p` to meet the current shot, or null when it is out of reach. */
function findContact(m, p) {
  const { c, shot } = m, s = sideOf(p.team), hand = p.left ? -1 : 1, volley = mayVolley(m);
  const bounces = shot.events.filter((e) => e.type === 'bounce' && s * e.z > 0);
  const first = bounces[0]?.u ?? 99, end = c.bounce ? bounces[1]?.u ?? first + 1.2 : first;
  const speed = c.speed * (p.bot ? p.v.speed : m.run), stretch = p.bot ? 1.08 : 1.2;
  let best = null;
  for (let u = 0.2; u < Math.min(end - 0.07, 5); u += 1 / 60) {
    const b = pathAt(shot.segs, u), lz = s * b.z, y = b.y;
    if (lz < 0.12 || y < c.low || y > c.high) continue;
    const isVolley = u < first;
    if (isVolley ? !volley : !c.bounce) continue;
    const high = y > 1.75 && c.top === 0;
    let fz = lz + (high ? 0.1 : 0.22);
    if (c.top) { fz = Math.max(fz, c.L / 2 + 0.38); if (fz - lz > 0.85) continue; }
    else fz = Math.max(fz, 0.65);
    if (isVolley && c.kitchen) { fz = Math.max(fz, c.kitchen + 0.22); if (fz - lz > 0.75) continue; }
    if (fz > c.L / 2 + c.back) continue;
    for (const side of [1, -1]) { // +1 ball on the player's right
      const fx = s * b.x - side * (high ? 0.22 : c.off), dist = Math.hypot(fx - s * p.x, fz - s * p.z);
      const stress = Math.max(0, dist - 0.15) / (speed * Math.max(0.05, u - 0.14));
      if (stress > stretch) continue;
      let cost = Math.abs(y - c.ideal) * (y > c.ideal ? 0.7 : 1.1) * (c.top ? 2 : 1) + stress * stress * 0.9 + (side === hand ? 0 : p.bot || m.mode === 'easy' ? 0.22 : DODGE[m.sportId]);
      if (u < 0.85) cost += (0.85 - u) * (p.bot ? 1 : 3);     // leave people time to react
      if (end - u < 0.3) cost += (0.3 - (end - u)) * 4;
      if (isVolley && c.bounce) cost += s * p.z < c.L * 0.33 ? 0.1 : 1.1;
      if (!best || cost < best.cost) best = { seat: p.seat, u, x: b.x, y, z: b.z, side, fore: side === hand, high, volley: isVolley, fx: s * fx, fz: s * fz, stress, cost, end };
    }
  }
  return best;
}

function planReceive(m) {
  const { shot } = m, team = other(shot.team), c = m.c;
  m.contact = null;
  const firstBounce = shot.events.find((e) => e.type === 'bounce' && !e.own);
  const dead = shot.events[0]?.type === 'net' || !firstBounce || !shot.good;
  const pool = m.players.filter((p) => p.team === team && (m.shots === 1 ? p.seat === m.receiver : m.tableOrder && m.doubles ? p.seat === nextInOrder(m) : true));
  if (!dead) {
    let best = null;
    for (const p of pool) {
      const k = findContact(m, p);
      if (k && !p.bot) k.cost -= 0.25; // a computer partner leaves shared balls to people
      if (k && (!best || k.cost < best.cost)) best = k;
    }
    m.contact = best;
  }
  for (const p of m.players) { const h = home(m, p); p.tx = h.x; p.tz = h.z; }
  if (m.contact) {
    const p = m.players[m.contact.seat], k = m.contact;
    k.t = shot.t0 + k.u; k.help = helpOf(p); p.tx = k.fx; p.tz = k.fz;
    readyReceiver(m, p);
  } else if (!dead) { // run after a winner anyway
    const p = pool.reduce((a, b) => (Math.abs(b.x - firstBounce.x) < Math.abs(a.x - firstBounce.x) ? b : a)), s = sideOf(team);
    p.tx = firstBounce.x; p.tz = s * clamp(s * firstBounce.z + (c.bounce ? 1.2 : 0.3), c.top ? c.L / 2 + 0.4 : 0.8, c.L / 2 + 2);
  }
}
/** Set up the hitting moment for a person (slow the ball a touch) or for the computer (decide its swing). */
function readyReceiver(m, p) {
  const k = m.contact, shot = m.shot;
  if (p.bot) {
    // If the moment has already passed (the phone dropped out late), swing at once.
    k.botAt = Math.max(m.time, k.t + clamp(gauss(m) * 0.03, -0.05, 0.05));
    if (shotU(shot, m.time) <= k.u) { shot.slowAt = 0; shot.slowFor = 0; }
  } else {
    k.botAt = null; k.deadline = k.t + windowOf(m) + p.lag + 0.05;
    if (shotU(shot, m.time) <= k.u + 0.02) { shot.slowAt = k.u + 0.02; shot.slowFor = windowOf(m) + p.lag + 0.04; shot.slowK = clamp((k.end - k.u - 0.03) / shot.slowFor, 0.05, SLOW); } // never lands before the last good swing
  }
}

/** Long rallies heat up: 0 for the first shots, 1 after about eleven. Faster balls, a tighter window, more mistakes. */
export const heat = (m) => clamp((m.shots - 2) / 9, 0, 1.3) * m.warm;
export const windowOf = (m) => m.window * (1 - 0.5 * heat(m)) * (1 + HELP.window * (m.contact?.help ?? 0));

// ---- hitting --------------------------------------------------------------
function launch(m, p, from, { lx, lz, T, spin = 0, curve = 0, dump = false, assist = true, plan, label, q = 1, kind = 'drive', leap = false, row = 0 }) {
  const { c } = m, s = sideOf(p.team), air = { g: c.g * (1 + 0.3 * spin), k: c.k, ax: 0 };
  // lx, lz: target in the opponents' half, lx as seen by the hitter.
  const to = { x: s * lx, y: c.top + c.r, z: -s * lz };
  air.ax = curve * s;
  if (m.sportId === 'badminton') T *= 1 + HELP.slow * helpOf(m.players.filter((q) => q.team !== p.team).sort((a, b) => Math.hypot(a.x - to.x, a.z - to.z) - Math.hypot(b.x - to.x, b.z - to.z))[0]); // slower for somebody who keeps missing
  let first;
  if (dump) first = aimSeg(from, { x: from.x * 0.6 + to.x * 0.4, y: c.top + c.net * (0.35 + 0.4 * m.random()), z: 0 }, Math.max(0.25, T * 0.45), air);
  else {
    for (let i = 0; i < 50; i++) {
      first = aimSeg(from, to, T, air);
      const h = netHeight(c, first);
      if (!assist || h === null || h > c.net + (leap ? c.clear * 0.5 : c.clear)) break;
      T += 0.04;
    }
  }
  const path = tracePath(c, first, { spin, width: m.width, plan });
  const serve = m.phase === 'serve';
  m.shot = { id: (m.shotId = (m.shotId || 0) + 1), t0: m.time, by: p.seat, team: p.team, serve, spin, kind, slowAt: 0, slowFor: 0, next: 0, ...path };
  if (leap) m.shot.leap = true;
  judge(m);
  m.shots++; m.pending = null; m.lastHit = { seat: p.seat, q };
  if (serve) { m.phase = 'rally'; m.phaseAt = m.time; }
  emit(m, 'hit', { seat: p.seat, q: +q.toFixed(2), kind, label, serve, human: !p.bot, ...(row > 1 && { row }), x: from.x, y: from.y, z: from.z });
  planReceive(m);
}
/** Decide in advance whether the ball will land in. */
function judge(m) {
  const { shot } = m, s = sideOf(shot.team);
  const b = shot.events.filter((e) => e.type === 'bounce');
  let i = 0;
  if (shot.serve && m.sportId === 'tabletennis') {
    if (b[0]) { b[0].own = true; b[0].ok = !!b[0].table && s * b[0].z > 0 && (!m.doubles || s * b[0].x > -m.c.r); }
    i = 1;
  }
  const e = b[i];
  shot.good = !!e && (i === 0 || b[0].ok) && s * e.z < 0 && (!m.c.top || !!e.table) && (shot.serve ? serveIn(m, e.x, e.z) : courtIn(m, e.x, e.z));
  if (e) e.in = shot.good;
  shot.landing = i;
}

function serveBall(m, p, { power = 0.6, side = 'fore', spin = 0, q = 0.75, aim = null, fail = null } = {}) {
  const { c, sportId: id } = m, s = sideOf(p.team), sd = m.serveSide, pw = clamp(power, 0, 1.1);
  const from = serveHold(m, p);
  if (id === 'tennis') from.y = Math.max(from.y, 1.5);
  // Diagonal: the target box is on the hitter's other side.
  const half = (id === 'tennis' ? c.W : m.width) / 2, a = aim ?? (side === 'back' ? 0.35 : -0.35) * (p.left ? -1 : 1);
  const across = 0.5 - sd * a * 0.9; // 0 at the centre line, 1 at the sideline
  let near = 0, far = c.L / 2, T = lerp(c.slow, c.fast, pw), depth = 0.7;
  if (id === 'tennis') { far = c.service; depth = 0.72; T = lerp(1.25, 0.62, pw * (0.45 + 0.55 * q)); }
  if (id === 'pickleball') { near = c.kitchen; depth = lerp(0.35, 0.82, pw); T = lerp(1.4, 1.0, pw); }
  if (id === 'badminton') { near = c.short; far -= m.doubles ? c.longDoubles : 0; const k = clamp((pw - 0.25) / 0.6, 0, 1); depth = lerp(0.2, 0.84, k); T = lerp(0.95, 1.95, k); } // a soft push is short, a full swing goes deep
  let lx = -sd * half * clamp(across, 0.14, 0.86), lz = lerp(near, far, depth), plan;
  const noise = (1 - q) * 0.5;
  lx += gauss(m) * noise * half * 0.22; lz += gauss(m) * noise * (far - near) * 0.24;
  if (pw > 1.03 && q < 0.8) lz += (far - near) * 0.45 * m.random();  // over-hit
  if (fail === 'long') lz = far + 0.25 + m.random() * 0.5;
  if (id === 'tabletennis') {
    // First bounce on the server's own side, second across the net.
    if (m.doubles) lx = -clamp(across, 0.2, 0.8) * half; else lx = clamp(a * 1.1 + gauss(m) * noise * 0.3, -0.8, 0.8) * half;
    lz = lerp(0.45, 0.8, pw) * c.L / 2; if (fail === 'long') lz = c.L / 2 + 0.25;
    const own = { lx: m.doubles ? clamp(s * from.x, 0.15, half - 0.1) : s * from.x * 0.7, lz: 0.62 * c.L / 2 };
    const T2 = lerp(0.72, 0.56, pw), ax = 0;
    plan = [{ to: { x: s * lx, y: c.top + c.r, z: -s * lz }, T: T2, g: c.g, k: c.k, ax }];
    // Raise the second hop until it clears the net.
    for (let i = 0; i < 20; i++) {
      const h = netHeight(c, aimSeg({ x: s * own.lx, y: c.top + c.r, z: s * own.lz }, plan[0].to, plan[0].T, plan[0]));
      if (fail === 'net' || h === null || h > c.net + c.clear * 0.7) break;
      plan[0].T += 0.03;
    }
    if (fail === 'net') plan[0].to = { x: 0, y: c.top + c.net * 0.5, z: 0 }, plan[0].T = 0.2;
    return launch(m, p, from, { lx: own.lx, lz: -own.lz, T: 0.26, spin: 0, plan, assist: false, q, kind: 'serve' });
  }
  launch(m, p, from, { lx, lz, T, spin: clamp(spin, -1, 1) * 0.4, dump: fail === 'net' || pw < 0.1, q, kind: 'serve', label: q > 0.93 && id === 'tennis' ? 'Perfect!' : undefined });
}

/** Where the ball is while the server holds or tosses it. */
export function serveHold(m, p = m.players[m.server]) {
  const s = sideOf(p.team), hand = p.left ? -1 : 1, id = m.sportId;
  const hold = { tennis: [-0.3, 1.05, 0.45], pickleball: [0.45, 0.72, 0.5], badminton: [0.35, 1.02, 0.55], tabletennis: [0.3, 1.1, 0.4] }[id];
  const o = { x: p.x + s * hand * hold[0], y: hold[1], z: p.z - s * hold[2] };
  const u = tossTime(m);
  if (u !== null) { const k = u / TOSS.length, up = 4 * k * (1 - k); o.y += 1.75 * up; o.x += s * hand * 0.45 * Math.min(1, k * 2); }
  return o;
}
/** Seconds into the current tennis toss, or null. */
export function tossTime(m, t = m.time) {
  if (m.sportId !== 'tennis' || m.phase !== 'serve') return null;
  const u = t - m.phaseAt - 0.8;
  if (u < 0) return null;
  const v = u % TOSS.every;
  return v < TOSS.length ? v : null;
}

/** A person's swing meets the ball. `err` is seconds from the ideal moment, negative = early. */
function humanHit(m, p, msg, err) {
  const { c, contact: k } = m, W = windowOf(m), s = sideOf(p.team), e = clamp(err / W, -1, 1);
  const from = shotPos(m.shot, m.time), half = m.width / 2;
  const over = msg.side === 'over', match = over ? k.high || k.y > 1.5 : k.high || (msg.side === 'fore') === k.fore;
  // The wrong side still gets it back, but as a soft high ball that asks to be smashed. Easy is gentler.
  const weak = !match && !over && m.mode !== 'easy', clean = match && !k.fore && !k.high && Math.abs(e) < 0.5;
  const q = clamp(1 - 0.62 * e * e - (match ? (clean ? -0.05 : 0) : 0.13) - Math.max(0, k.stress - 0.75) * 0.5, 0.05, 1);
  const pw = clamp(+msg.power || 0, 0.15, 1.1) * (match ? 1 : 0.9), lift = clamp(+msg.lift || 0, -1, 1), spin = clamp(+msg.spin || 0, -1, 1);
  // Early pulls the ball across the body; late sends it the other way.
  // An overhead goes by the hand that hits it, whichever side of the head the ball came down on.
  const aim = (k.high ? (p.left ? -1 : 1) : k.side) * Math.sign(e) * Math.abs(e) ** 0.8;
  let lx = clamp(s * from.x * 0.3, -half * 0.4, half * 0.4) + aim * half * 0.8;
  lx = clamp(lx, -half * 0.92, half * 0.92);
  let depth = lerp(0.52, 0.84, Math.min(1, pw)) + 0.05 * lift, T = lerp(c.slow, c.fast, Math.min(1, pw) * (0.6 + 0.4 * q)), kind = 'drive';
  // An overhead that still climbs when it is fastest is a clear, not a smash.
  if (over && lift < 0.5 && k.y > (c.top ? 1.15 : 1.6) && pw > 0.35) { kind = 'smash'; T = lerp(c.fast, c.smash, Math.min(1, pw) * q); depth = 0.72; }
  const jumped = m.time - (p.leapAt ?? -9), leaping = kind === 'smash' && m.sportId === 'badminton' && jumped > LEAP.first && jumped < LEAP.counts;
  if (leaping) { T *= 0.74; depth = 0.7; from.y += LEAP.reach; } // from higher up: faster and steeper
  else if (kind === 'smash') { /* as it is */ }
  else if (lift > 0.45) { kind = 'lob'; T *= 1.12 + 0.2 * lift; depth = Math.max(depth, 0.74); }
  else if (pw < 0.4 && lift < 0.2) { kind = 'drop'; depth = c.kitchen ? 0.24 : 0.36; T = lerp(c.fast, c.slow, 0.35); }
  if (weak) { kind = 'lob'; T = c.slow * 1.15; depth = 0.62; } else if (clean && kind === 'drive') T *= 0.94;
  T *= 1 - 0.18 * heat(m);
  // Badminton: good timing in a row makes the next shots stronger, and a shot unlike the last one is harder to read.
  const flying = m.sportId === 'badminton', perfect = Math.abs(e) < 0.24 && !weak, row = flying ? counts(p, perfect ? 'perfect' : match && Math.abs(e) < 0.65 ? 'good' : 'poor') : 0, fresh = flying && p.shotWas && p.shotWas !== kind;
  p.shotWas = kind; if (kind === 'smash' || kind === 'drive') T *= 1 - 0.14 * fire(p);
  if (kind !== 'smash') T *= spin > 0 ? 1 - 0.07 * spin : 1 - 0.14 * spin;
  let lz = depth * c.L / 2;
  const tired = Math.max(0, m.shots - 20) * 0.05; // even flawless players make a mistake in the end
  // Early and late are how a player aims. Inside the good part of the window the ball goes where the timing sent it, not somewhere near.
  const aimed = match && Math.abs(e) < 0.65 ? 0.35 : 1, noise = ((1 - q) * aimed + 0.12 * heat(m) + tired) * c.spread;
  lx += gauss(m) * noise * 0.5; lz += gauss(m) * noise * 0.7;
  if (pw > 1.02) lz += c.L * 0.03 * (1 - q);
  const dump = q < 0.38 && m.random() < (0.38 - q) * 1.1;
  const named = flying && !weak && Math.abs(e) <= 0.62 && !dump ? { drop: perfect ? 'Perfect drop!' : 'Drop shot!', lob: perfect ? 'Perfect lob!' : 'High lob!' }[kind] : null;
  const label = named ? named : weak ? (k.fore ? 'Forehand side!' : 'Backhand side!') : clean && kind === 'drive' && Math.abs(e) < 0.24 ? 'Great backhand!' : Math.abs(e) < 0.24 ? (kind === 'smash' ? 'Smash!' : 'Perfect!') : e < -0.62 ? 'Early' : e > 0.62 ? 'Late' : kind === 'smash' ? 'Smash!' : 'Good';
  launch(m, p, from, { lx, lz, T, spin, curve: clamp(aim, -1, 1) * -Math.max(0, -spin) * 1.2, dump, q, kind, leap: leaping, row: perfect && !dump ? row : 0, label: leaping && !dump ? 'Jump smash!' : label });
  m.shot.tricky = 0.12 * fire(p) + (fresh ? 0.06 : 0);
  emit(m, 'feel', { id2: p.id, kind: q > 0.85 ? 'good' : 'hit', ...(flying && !dump && { say: leaping ? 'Jump smash!' : label, row: perfect ? row : 0 }) });
}

function botHit(m, p) {
  const { c, contact: k } = m, v = p.v, s = sideOf(p.team), from = shotPos(m.shot, m.time), half = m.width / 2;
  const hard = clamp(k.stress, 0, 1.1), pace = clamp(v.pace + gauss(m) * 0.18, 0, 1);
  const fast = m.shot.leap ? 0.22 : m.shot.kind === 'smash' ? 0.12 : 0;
  const miss = m.random() < v.err + v.stress * hard * hard + fast * (1 - v.pace) + (m.shot.tricky ?? 0) + v.tire * heat(m);
  const how = m.random();
  if (miss && how < 0.25) { m.contact = null; p.swing = { t: m.time, at: m.time + 0.05, side: k.side, high: k.high }; emit(m, 'whiff', { seat: p.seat }); return; }
  // Aim for the open side, more precisely at higher levels.
  const foes = m.players.filter((q) => q.team !== p.team), mean = foes.reduce((a, q) => a + s * q.x, 0) / foes.length;
  const open = Math.abs(mean) < 0.25 ? (m.random() < 0.5 ? -1 : 1) : -Math.sign(mean);
  let lx = (m.random() < v.aim ? open : m.random() < 0.5 + v.side ? -open : open) * half * lerp(0.25, 0.78, v.aim * (0.5 + 0.5 * m.random()));
  let depth = lerp(0.58, 0.82, v.pace) + gauss(m) * 0.05, T = lerp(c.slow, c.fast, pace) * (1 + 0.12 * hard) * (1 - 0.18 * heat(m)), kind = 'drive', spin = clamp(gauss(m) * 0.35 + 0.15, -0.7, 0.8);
  const r = m.random();
  if (k.high && r < 0.35 + 0.5 * v.pace) { kind = 'smash'; T = lerp(c.fast, c.smash, 0.35 + 0.6 * v.pace); depth = 0.68; }
  else if (r > 1 - 0.14 * v.short) { kind = 'drop'; depth = c.kitchen ? 0.22 : 0.36; T = lerp(c.fast, c.slow, 0.4); spin = -0.3; }
  else if (hard > 0.8 || r > 1 - 0.14 * v.short - 0.1 * v.high) { kind = 'lob'; T = c.slow * 1.12; depth = 0.8; }
  else if (c.kitchen && s * p.z < 3.4 && r < 0.4) { kind = 'drop'; depth = 0.24; T = lerp(c.fast, c.slow, 0.5); }
  let lz = depth * c.L / 2, dump = false;
  if (miss) {
    if (how < 0.6) dump = true;
    else if (how < 0.8) lz = c.L / 2 * 1.06 + c.spread * (0.15 + 0.3 * m.random());
    else lx = Math.sign(lx) * (half + c.spread * (0.15 + 0.25 * m.random()));
  }
  launch(m, p, from, { lx, lz, T, spin, dump, q: miss ? 0.3 : 0.8, kind });
}

// Badminton: a quick lift of the hand is a jump. For a moment after it an overhead becomes a jump smash.
// A smash's own upward swing also lifts the hand, so a jump must come `first` seconds before the hit.
export const LEAP = { first: 0.22, air: 0.75, up: 0.62, counts: 1.1, reach: 0.35 };
/** How high somebody is off the floor right now, in metres. */
export const leapHeight = (p, t) => { const u = (t - (p.leapAt ?? -9)) / LEAP.air; return u > 0 && u < 1 ? LEAP.up * 4 * u * (1 - u) : 0; };
/** A jump by itself changes nothing, so jumping for fun, or by accident, never costs a point. */
export function leap(m, id, lagSec = 0) {
  const p = m.players.find((q) => q.human && q.id === id);
  if (!p || p.bot || m.sportId !== 'badminton' || m.phase !== 'rally' || m.time - (p.leapAt ?? -9) < LEAP.air) return false;
  m.idle = 0; p.leapAt = m.time - Math.min(0.1, clamp(+lagSec || 0, 0, 0.35)); return true;
}

/** What a swing at `ts` is, without doing anything: 'serve', 'air' (not their ball), 'setup' (the arm on its way), 'miss', 'hit', or null. Also for a friend's screen. */
export function reading(m, p, msg, ts) {
  if (m.phase === 'serve') return p.seat !== m.server || m.time - m.phaseAt < 0.45 ? null : 'serve';
  if (m.phase !== 'rally') return null;
  const k = m.contact; if (!k || k.seat !== p.seat) return 'air';
  if (m.pending) return null;
  const err = ts - k.t;
  // The other side than the ball asks for, before it is here: most likely the arm on its way over.
  if (msg.side !== 'over' && !k.high && (msg.side === 'fore') !== k.fore && (msg.setup || err < 0)) return 'setup';
  // The flick up of a jump can feel like a stroke of its own. It comes before the ball is here, so it is no miss.
  if (err < -windowOf(m) && m.time - (p.leapAt ?? -9) < 0.45) return 'setup';
  return Math.abs(err) > windowOf(m) ? 'miss' : 'hit';
}

/** A swing message from a phone. Returns what became of it. */
export function swing(m, id, msg, lagSec = 0) {
  const p = m.players.find((q) => q.human && q.id === id);
  if (!p || p.bot) return null;
  m.idle = 0;
  const lag = clamp(+lagSec || 0, 0, 0.5), ts = m.time - lag;
  p.lag = clamp(lerp(p.lag, lag, 0.3), 0.04, 0.5);
  const show = (at, side, high) => { p.swing = { t: m.time, at, side, high }; };
  const hand = p.left ? -1 : 1, swungSide = msg.side === 'back' ? -hand : hand;
  const what = m.phase === 'rally' && m.time < p.lock ? null : reading(m, p, msg, ts); if (!what) return null;
  if (what === 'serve') {
    let q = 0.75, aim = null;
    if (m.sportId === 'tennis') {
      const u = (ts - m.phaseAt - 0.8), e = u < 0 ? 9 : (u % TOSS.every) - TOSS.ideal;
      q = Math.abs(e) < TOSS.window ? 1 - 0.5 * (e / TOSS.window) ** 2 : 0.45;
      if (q > 0.5) aim = clamp(e / TOSS.window, -1, 1) * 0.45 * hand;
    }
    if (m.sportId === 'badminton' && Number.isFinite(msg.aim)) aim = clamp(msg.aim * 0.6, -0.45, 0.45); // where the player is turned to
    show(m.time, hand, m.sportId === 'tennis'); p.swing.under = m.sportId === 'pickleball' || m.sportId === 'badminton';
    serveBall(m, p, { power: +msg.power || 0, side: msg.side, spin: +msg.spin || 0, q, aim });
    emit(m, 'feel', { id2: p.id, kind: q > 0.9 ? 'good' : 'hit' });
    return 'serve';
  }
  const k = m.contact;
  if (what === 'air') { show(m.time + 0.06, swungSide, msg.side === 'over'); p.lock = m.time + 0.25; return 'air'; }
  const err = ts - k.t;
  if (what === 'setup') { // one to the other side is kept, and only played when no better swing follows
    if (msg.side !== 'over' && !k.high && (msg.side === 'fore') !== k.fore && err >= -windowOf(m)) m.maybe = { k, seat: p.seat, msg: { power: msg.power, side: msg.side, lift: msg.lift, spin: msg.spin }, err };
    return 'setup';
  }
  if (what === 'miss') {
    show(m.time + 0.06, k.side, k.high); p.lock = m.time + 0.3;
    emit(m, 'whiff', { seat: p.seat, label: err < 0 ? 'Too early' : 'Too late', x: k.x, y: k.y, z: k.z });
    emit(m, 'feel', { id2: p.id, kind: 'miss' });
    return err < 0 ? 'early' : 'late';
  }
  // A slightly early swing waits for the ball; a late one meets it where it is now.
  const at = Math.max(m.time, k.t - 0.07);
  m.pending = { seat: p.seat, msg: { power: msg.power, side: msg.side, lift: msg.lift, spin: msg.spin }, err, at };
  show(at, k.side, k.high || msg.side === 'over');
  if (at <= m.time) { const d = m.pending; m.pending = null; humanHit(m, p, d.msg, d.err); }
  return 'hit';
}

export function setConnected(m, id, on) {
  const p = m.players.find((q) => q.human && q.id === id);
  if (!p || p.bot === !on) return;
  p.bot = !on;
  if (m.phase === 'serve' && p.seat === m.server) { if (on) m.phaseAt = m.time; m.botServeAt = m.time + 1.6; }
  if (m.phase === 'rally' && m.contact?.seat === p.seat && !m.pending) readyReceiver(m, p);
}

// ---- scoring --------------------------------------------------------------
export const CALLS = ['0', '15', '30', '40'];
/** Tennis score text of one team in the current game. */
export function tennisPoints(score, team) {
  const a = score[team], b = score[other(team)];
  if (a >= 3 && b >= 3) return a > b ? 'Ad' : '40';
  return CALLS[Math.min(a, 3)];
}
export const teamName = (m, t) => m.players.filter((p) => p.team === t).map((p) => p.name).join(' & ');

/** The only team with people in it, or null when friends play each other. */
export function peopleTeam(m) {
  const teams = new Set(m.players.filter((p) => p.human).map((p) => p.team));
  return teams.size === 1 ? [...teams][0] : null;
}
/** What the big screen calls after a point. A computer's good shot must never read as the player's win. */
export function pointCall(m, team, reason) {
  if (reason !== 'Winner' && reason !== 'Ace') return `${reason}!`;
  const mine = peopleTeam(m), name = teamName(m, team);
  if (mine === null) return `${reason} for ${name}!`;
  if (mine === team) return reason === 'Ace' ? 'Ace!' : 'Great shot!';
  return reason === 'Ace' ? `Ace for ${name}` : `${name} got that one`;
}
/** How the match ended. you: this screen belongs to the people playing (not to somebody watching). */
export function endWords(m, you = true) {
  const mine = peopleTeam(m), won = teamName(m, m.winner), verb = m.doubles ? 'win' : 'wins';
  if (mine === null || !you) return `${won} ${verb}!`;
  return mine === m.winner ? `You beat ${teamName(m, other(mine))}!` : `You lost to ${won}`;
}

/** Give the rally to a team and update the score. Exposed for tests. */
export function awardPoint(m, team, reason = '') {
  const { c } = m;
  m.stats.rallies.push(m.shots); m.stats.reasons[reason] = (m.stats.reasons[reason] || 0) + 1;
  const served = m.server % 2;
  m.previousServer = m.server;
  const k = m.contact, late = k && m.shot?.team === team ? m.players[k.seat] : null; // they could have had this one
  if (m.sportId === 'badminton' && late?.human && !late.bot) missed(late, m.mode === 'hard');
  m.score[team]++; m.total[team]++; m.serveNo = 1;
  let text = '';
  const [a, b] = [m.score[team], m.score[other(team)]];
  if (c.scoring === 'tennis') {
    if (a >= 4 && (a - b >= 2 || c.golden)) {
      m.games[team]++; m.score = [0, 0];
      m.gameServer = (m.gameServer + 1) % m.players.length;
      text = `Game ${teamName(m, team)}`;
      if (m.games[team] >= c.games) m.winner = team;
    } else if (a >= 3 && b >= 3) text = a === b ? (c.golden ? 'Next point wins!' : 'Deuce') : `Advantage ${teamName(m, team)}`;
    else { const [x, y] = [tennisPoints(m.score, served), tennisPoints(m.score, other(served))]; text = x === y ? `${x} all` : `${x} – ${y}`; }
  } else {
    if (c.scoring === 'rally') {
      if (team === served) m.right[team] = 1 - m.right[team];     // server and partner change courts
      else m.server = team;                                       // side out; setServe picks the partner
    }
    if ((a >= c.target && (a - b >= 2 || c.golden)) || (c.cap && a >= c.cap) || (m.idle > 5 && a >= c.target && a > b)) m.winner = team;
    text = `${m.score[0]} – ${m.score[1]}`;
  }
  if (c.limit && m.winner === null && m.time - m.startedAt > c.limit && m.total[0] !== m.total[1]) { m.winner = m.total[0] > m.total[1] ? 0 : 1; text = 'Time is up'; }
  m.phase = 'point'; m.phaseAt = m.time; m.until = m.time + (m.winner === null ? 2 : 2.6);
  m.contact = null; m.pending = null; m.pointTo = team;
  const preview = { ...m, players: m.players.map((p) => ({ ...p })), random: () => 0 };
  setServe(preview);
  m.nextServer = preview.server;
  m.message = m.winner !== null ? `${teamName(m, m.winner)} ${m.players.some((p) => p.team === m.winner && p.seat > 1) ? 'win' : 'wins'}!` : text;
  emit(m, 'point', { team, reason, text: m.message, shots: m.shots, over: m.winner !== null });
}
function fault(m, reason) {
  if (m.serveNo < m.c.serves) {
    m.serveNo++; m.phase = 'point'; m.phaseAt = m.time; m.until = m.time + 1.2; m.contact = null; m.pointTo = null; m.redo = true;
    m.nextServer = m.server;
    m.message = 'Fault. Second serve'; emit(m, 'fault', { reason, text: 'Second serve' });
  } else awardPoint(m, other(m.server % 2), m.c.serves > 1 ? 'Double fault' : 'Service fault');
}
function let_(m) {
  m.phase = 'point'; m.phaseAt = m.time; m.until = m.time + 1.2; m.contact = null; m.pointTo = null; m.redo = true;
  m.nextServer = m.server;
  m.message = 'Let. Serve again'; emit(m, 'let', { text: 'Let' });
}

function ballEvent(m, e) {
  const { shot, c } = m;
  emit(m, e.type, { x: e.x, y: e.y, z: e.z, in: e.in, n: e.n });
  if (m.phase !== 'rally') return;
  const win = (reason) => awardPoint(m, shot.team, reason), lose = (reason) => (shot.serve ? fault(m, reason) : awardPoint(m, other(shot.team), reason));
  if (e.type === 'cord') { shot.cord = true; return; }
  if (e.type === 'net') return lose('Net');
  if (e.own) { if (!e.ok) lose('Service fault'); return; }
  const n = e.n - shot.landing;
  if (n === 1) {
    if (!shot.good) return lose(sideOf(shot.team) * e.z > 0 ? 'Net' : 'Out');
    // A serve that clips the net and lands in is replayed in tennis and table tennis; it is live in the other two.
    if (shot.serve && shot.cord && (c.scoring !== 'rally')) return let_(m);
    if (!c.bounce) win(shot.serve ? 'Ace' : 'Winner');
  } else win(shot.serve ? 'Ace' : 'Winner');
}

// ---- time -----------------------------------------------------------------
function movePlayers(m, dt) {
  for (const p of m.players) {
    const dx = p.tx - p.x, dz = p.tz - p.z, d = Math.hypot(dx, dz), k = m.contact?.seat === p.seat ? m.contact : null;
    let max = m.c.speed * (p.bot ? p.v.speed : m.run) * (m.phase === 'rally' ? 1 : 0.8);
    if (k) max = Math.max(max, d / Math.max(0.06, k.t - 0.1 - m.time)); // always there in time once a ball is judged reachable
    else if (m.phase === 'rally') max *= 0.7;
    const want = d < 0.02 ? 0 : Math.min(max, d * 9), a = 1 - Math.exp(-14 * dt);
    p.vx += ((d ? dx / d * want : 0) - p.vx) * a; p.vz += ((d ? dz / d * want : 0) - p.vz) * a;
    p.x += p.vx * dt; p.z += p.vz * dt;
  }
  // Partners do not walk through each other.
  if (m.doubles && m.phase === 'rally') for (const [a, b] of [[0, 2], [1, 3]]) {
    const p = m.players[a], q = m.players[b], d = Math.abs(p.x - q.x), dz = Math.abs(p.z - q.z);
    if (d < 0.7 && dz < 0.6) {
      const busy = m.contact?.seat, dir = p.x === q.x ? 1 : Math.sign(p.x - q.x), push = (0.7 - d) * Math.min(1, dt * 8);
      if (busy !== p.seat) p.x += dir * push; if (busy !== q.seat) q.x -= dir * push;
    }
  }
}

function tick(m, dt) {
  m.time += dt;
  if (m.phase === 'over') { movePlayers(m, dt); return; }
  if (m.phase === 'serve') {
    const p = m.players[m.server];
    movePlayers(m, dt);
    const settled = Math.hypot(p.tx - p.x, p.tz - p.z) < 0.25, wait = m.time - m.phaseAt;
    if (p.bot) {
      const ready = m.sportId === 'tennis' ? Math.abs((tossTime(m) ?? 9) - TOSS.ideal) < dt : m.time >= m.botServeAt;
      if (ready && (settled || wait > 6) && wait > 0.7) {
        const v = p.v, bad = m.random() < v.fault * (m.serveNo > 1 ? 0.3 : 1) * (m.c.serves > 1 ? 1.4 : 0.5);
        p.swing = { t: m.time, at: m.time, side: p.left ? -1 : 1, high: m.sportId === 'tennis', under: m.sportId === 'pickleball' || m.sportId === 'badminton' };
        serveBall(m, p, { power: clamp(v.pace + 0.1 + gauss(m) * 0.15, 0.2, 1), side: m.random() < 0.5 ? 'fore' : 'back', q: 0.85, fail: bad ? (m.random() < 0.5 ? 'net' : 'long') : null });
      }
    } else if (wait > SERVE_WAIT) {
      m.idle = (m.idle || 0) + 1; // everybody has walked away: win-by-two could go on for ever
      p.swing = { t: m.time, at: m.time, side: p.left ? -1 : 1, high: false };
      serveBall(m, p, { power: 0.4, q: 0.8 });
    }
    return;
  }
  movePlayers(m, dt);
  if (m.shot) {
    const d = m.pending, spare = m.maybe;
    if (spare && (spare.k !== m.contact || d)) m.maybe = null;
    else if (spare && m.phase === 'rally' && m.time >= spare.k.t + windowOf(m) * 0.6) {
      const p = m.players[spare.seat]; m.maybe = null;
      p.swing = { t: m.time, at: m.time, side: spare.k.side, high: false };
      humanHit(m, p, spare.msg, spare.err);
    }
    if (d && m.time >= d.at && m.phase === 'rally') { m.pending = null; humanHit(m, m.players[d.seat], d.msg, d.err); }
    else if (m.contact?.botAt != null && m.time >= m.contact.botAt && m.phase === 'rally') {
      const p = m.players[m.contact.seat], k = m.contact;
      p.swing = { t: m.time, at: m.time, side: k.side, high: k.high };
      botHit(m, p);
    }
    const shot = m.shot, u = shotU(shot, m.time);
    while (shot === m.shot && shot.next < shot.events.length && shot.events[shot.next].u <= u) ballEvent(m, shot.events[shot.next++]);
    // Nothing is left to happen to the ball: never leave a rally open.
    if (m.phase === 'rally' && shot === m.shot && shot.next >= shot.events.length && u > 6) awardPoint(m, shot.good ? shot.team : other(shot.team), 'Winner');
  }
  if (m.phase === 'point' && m.time >= m.until) {
    if (m.winner !== null) { m.phase = 'over'; m.phaseAt = m.time; for (const p of m.players) { p.tx = p.x; p.tz = p.z; } return; }
    if (m.redo) { m.redo = false; startServe(m); } else setServe(m);
  }
}
/** Advance the match in fixed steps. */
export function step(m, dt) {
  m.acc = (m.acc || 0) + clamp(dt, 0, 0.25);
  while (m.acc >= STEP - 1e-9) { tick(m, STEP); m.acc -= STEP; }
}

/** Ball position now (also while the server holds it). */
export function ballPos(m, t = m.time) {
  if (m.shot) return shotPos(m.shot, t);
  return serveHold(m);
}
export function serverText(m) { return m.players[m.server].name; }

/** Who serves next and why, for the big screen or one player's phone. */
export function serveWords(m, seat = null) {
  const between = m.phase === 'point', index = between && Number.isInteger(m.nextServer) ? m.nextServer : m.server;
  const p = m.players[index], you = seat !== null && seat === index;
  let title = you ? (between ? 'You serve next' : 'Your serve') : p.name + (between ? ' serves next' : ' to serve');
  let why;
  if (m.redo || (m.sportId === 'tennis' && m.serveNo > 1)) {
    why = m.sportId === 'tennis' && m.serveNo > 1 ? 'Second serve. Same player serves the whole game.' : 'Play it again. Same player serves.';
  } else if (m.sportId === 'tennis') {
    if (you) title = 'Your serve: this whole game';
    why = m.score[0] + m.score[1] === 0 && m.games[0] + m.games[1] > 0
      ? 'New game. The serve changes after every game.'
      : 'Same player serves the whole game. Serve changes after every game.';
  } else if (m.sportId === 'badminton') {
    why = 'Whoever wins the rally serves next.';
  } else if (m.sportId === 'pickleball') {
    const before = m.players[m.previousServer];
    why = !before ? 'Win the rally to keep serving.'
      : before.team !== p.team ? 'The serving side lost the rally. The other side now serves.'
      : 'The serving side won. Win the rally to keep serving.';
  } else {
    const deuce = m.c.target - 1;
    why = m.score[0] >= deuce && m.score[1] >= deuce
      ? 'Close game: from ' + deuce + '-' + deuce + ', the serve changes every point.'
      : 'Serve changes every 2 points. Every point from ' + deuce + '-' + deuce + '.';
  }
  return { title, why };
}

// ---- watching screens -------------------------------------------------------
const r3 = (v) => Math.round(v * 1000) / 1000;
const SEG = ['u', 'x', 'y', 'z', 'vx', 'vy', 'vz', 'g', 'k', 'ax'];
const KEEP = ['nextServer', 'previousServer', 'redo', 'phase', 'phaseAt', 'score', 'games', 'server', 'receiver', 'serveSide', 'serveNo', 'winner', 'message', 'shots', 'pointTo'];
/** Everything a watching screen needs, as compact plain JSON. */
export function pack(m) {
  const { shot: h, contact: k } = m, s = { t: r3(m.time) };
  for (const key of KEEP) s[key] = typeof m[key] === 'number' ? r3(m[key]) : m[key] ?? null;
  s.right = [...m.right]; s.score = [...m.score]; s.games = [...m.games];
  s.shot = h && { id: h.id, t0: r3(h.t0), by: h.by, team: h.team, serve: h.serve, kind: h.kind, good: h.good, landing: h.landing, sa: r3(h.slowAt), sf: r3(h.slowFor), sk: r3(h.slowK ?? SLOW),
    segs: h.segs.map((g) => SEG.map((f) => r3(g[f]))), ev: h.events.slice(0, 4).map((e) => [r3(e.u), e.type, r3(e.x), r3(e.y), r3(e.z)]) };
  s.k = k && [k.seat, r3(k.t), r3(k.x), r3(k.y), r3(k.z), k.side, +k.fore, +k.high, r3(k.help ?? 0)];
  s.p = m.players.map((p) => [r3(p.x), r3(p.z), r3(p.vx), r3(p.vz), +p.bot, p.swing ? r3(p.swing.t) : -9, p.swing ? r3(p.swing.at) : -9, p.swing?.side || 1, +!!p.swing?.high + 2 * !!p.swing?.under, r3(p.leapAt ?? -9)]);
  s.ev = m.events.filter((e) => e.t > m.time - 0.6 && e.type !== 'feel');
  return s;
}
export function unpack(m, s) {
  for (const key of [...KEEP, 'right']) m[key] = s[key];
  const h = s.shot;
  m.shot = h && { ...h, slowAt: h.sa, slowFor: h.sf, slowK: h.sk, segs: h.segs.map((g) => Object.fromEntries(SEG.map((f, i) => [f, g[i]]))), events: h.ev.map(([u, type, x, y, z]) => ({ u, type, x, y, z })) };
  m.contact = s.k && { seat: s.k[0], t: s.k[1], x: s.k[2], y: s.k[3], z: s.k[4], side: s.k[5], fore: !!s.k[6], high: !!s.k[7], help: s.k[8] ?? 0 };
  s.p.forEach((a, i) => { const p = m.players[i]; if (p) { [p.nx, p.nz, p.vx, p.vz] = a; p.bot = !!a[4]; p.swing = a[6] > -9 ? { t: a[5], at: a[6], side: a[7], high: a[8] === 1, under: a[8] === 2 } : null; p.leapAt = a[9] ?? -9; } });
  for (const e of s.ev) if (e.id > m.eventId) { m.eventId = e.id; m.events.push(e); }
  if (m.events.length > 40) m.events.splice(0, m.events.length - 40);
}
