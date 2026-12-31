// Sand volleyball: rules, flight, computers. Pure: no DOM, no three.js. Metres and seconds; the net lies along x at z = 0.
// Team 0 plays at z > 0. Players run by themselves; people bump, set, spike, block and serve, one thing at a time.
import { skillsFor, beachPlayer } from './rivals.js';
import { clamp, lerp } from '../scene-util.js';
import { add, got, percent, tallies } from '../tally.js';
import { HELP, missed, hit as counts, helpOf, fire } from './knack.js';

export const COURT = { W: 8, L: 14, net: 2.25, r: 0.16 };
export const MODES = [
  { id: 'easy', name: 'Same team: easy' }, { id: 'normal', name: 'Same team: normal' }, { id: 'hard', name: 'Same team: hard' }, { id: 'versus', name: 'Against each other' },
];
/** So many a side at most; whoever is over stands beside the court for one point at a time. */
export const MOST = 3;
const ROW = 2; // so many serves in a row, then somebody else of the side has a go
export const RULES = { target: 7, cap: 11, pause: 2.1 };
const G = 8.2, RUN = 5.6, BOTS = [['Sandy', '#e39a00'], ['Shelly', '#19b5b1'], ['Finn', '#8a44cf'], ['Coral', '#f27ab0'], ['Reef', '#2f9a4e'], ['Dune', '#8d95a3'], ['Marlin', '#3b6fe0']];
// run: share of a person's speed. err: misses an easy ball; dig: misses a real spike; power, jump, block: how often or how much.
// clever: how often a spike goes where nobody stands; serve: how hard; leaps: how often they jump for it.
const LEVEL = {
  easy: { run: 0.68, err: 0.16, dig: 0.72, power: 0.3, jump: 0.3, block: 0, window: 0.44, clever: 0, serve: 0.3, leaps: 0 },
  normal: { run: 1, err: 0.03, dig: 0.3, power: 0.7, jump: 0.75, block: 0.12, window: 0.36, clever: 0.35, serve: 0.6, leaps: 0.1 },
  hard: { run: 1.18, err: 0.004, dig: 0.13, power: 1, jump: 1, block: 0.4, window: 0.29, clever: 0.9, serve: 0.95, leaps: 0.6 },
};
const FRIENDS = { easy: { err: 0.22, power: 0.22 }, hard: { dig: 0.12, block: 0.46, clever: 1, run: 1.18 } }; // two people or more play better together than one with a computer
const MATE = { run: 1, err: 0.02, dig: 0.4, power: 0.6, jump: 0.7, block: 0.1, clever: 0.5, serve: 0.6, leaps: 0.2 }; // a computer on a person's side
/** How hard a swing was, in three steps that the screen, the phone and the ball all agree on. */
export const stepOf = (power) => (power < 0.5 ? 'soft' : power < 0.8 ? 'normal' : 'hard');
const SPIKES = { soft: 'Soft spike!', normal: 'Spike!', hard: 'Power spike!' }, LINE = 0.6, SERVES = { soft: 'Soft serve!', normal: 'Good serve!', hard: 'Power serve!' };
/** Heights where the ball is played. */
const HIGH = { bump: 1.0, set: 2.1, spike: 2.95 };
/** A person whose ball is just out of reach dives for it: this much later in time still counts, this much faster on the way, and the ball is taken this low. */
const DIVE = { more: 0.2, versus: 0.12, fast: 2, high: 0.4 };
/** The jump: seconds in the air, metres up, and how long before the hit it has to start to count. */
export const LEAP = { air: 0.8, up: 0.75, first: 0.2, counts: 1.0 };
/** A gentle lift is a jump this long before the ball, in seconds. */
const SOFT = { from: 0.8, block: 0.6, to: 0.1 };
/** A flick up can feel like a swing too: this close together they are one, in seconds. */
const FLICK = 0.17;
export const leapHeight = (p, t) => { const u = (t - p.leapAt) / LEAP.air; return u > 0 && u < 1 ? LEAP.up * 4 * u * (1 - u) : 0; };
export const sideOf = (team) => (team === 0 ? 1 : -1);
const WORDS = { bump: 'Scoop up!', dive: 'Dive! Scoop up!', set: 'Push up!', spike: 'Flick up, then swing!', block: 'Flick up to block!' };

/** Where somebody is turned to when they spike or block: -1 left to 1 right, 0 when about straight ahead. */
const AHEAD = 0.35;
export const aimOf = (turn) => { const t = Number(turn) || 0, a = Math.abs(t); return a < AHEAD ? 0 : Math.sign(t) * clamp(0.45 + (a - AHEAD) * 0.9, 0, 1); };

const gauss = (m) => (m.random() + m.random() + m.random() - 1.5) / 0.75;
/** What a person did, for the table at the end. Nothing is counted while the computer stands in for them. */
function note(m, type, e) {
  const real = (p) => (p?.human && !p.bot ? p : null), p = real(m.players[e.seat]);
  if (type === 'whiff') add(p, e.kind === 'bump' ? 'bumpsMissed' : 'missed');
  if (type === 'hit') {
    m.noted = e.seat; m.lastHit = e.kind; m.notedKind = e.label === 'Into the net' ? 'net' : e.kind;
    add(p, { serve: 'serves', bump: 'bumps', set: 'sets', spike: 'spikes', block: 'blocks', over: 'overs' }[e.kind]);
    if (e.dive) add(p, 'digs');
  }
  if (type === 'point') {
    const by = m.players[e.reason === 'Ace!' ? m.server : m.noted];
    if (by?.team === e.team) { if (e.reason === 'Ace!') add(real(by), 'aces'); else if (m.notedKind === 'spike') add(real(by), 'kills'); else if (m.notedKind === 'block') add(real(by), 'stuffs'); }
    else if (by && m.lastHit === 'serve') add(real(by), 'servesLost'); // into the net or out
  }
}
export const statsOf = (m) => tallies(m.players.filter((p) => p.human), [
  ['Perfect hits', 'perfect'], ['Points won', (p) => got(p, 'aces') + got(p, 'kills') + got(p, 'stuffs')], ['Aces', 'aces'],
  ['Serves in', (p) => percent(got(p, 'serves') - got(p, 'servesLost'), got(p, 'serves'))],
  ['Balls saved', (p) => percent(got(p, 'bumps'), got(p, 'bumps') + got(p, 'bumpsMissed'))], ['Dives', 'digs'], ['Sets', 'sets'],
  ['Spikes scored', (p) => percent(got(p, 'kills'), got(p, 'spikes'))], ['Blocks', 'blocks'], ['Best streak', (p) => (got(p, 'perfectRow') > 1 ? got(p, 'perfectRow') : '')]]);
const emit = (m, type, data = {}) => { note(m, type, data); m.events.push({ id: ++m.eventId, t: m.time, type, ...data }); if (m.events.length > 40) m.events.shift(); };
const side = (m, t) => m.players.filter((p) => p.team === t), team = (m, t) => m.players.filter((p) => p.team === t && !p.off); // everybody of a side; those of them on the sand
const levelOf = (m, p) => p.v;
const active = (p) => p.human && !p.bot;

export function createMatch({ mode = 'normal', players, random = Math.random }) {
  const people = players.slice(0, 8), versus = people.length > 1 && (mode === 'versus' || people.length > 4);
  const each = Math.ceil(versus ? people.length / 2 : people.length), size = clamp(each, 2, MOST), sides = [[], []]; // two or three a side, as many as came; the rest take turns
  people.forEach((p, i) => sides[versus ? i % 2 : 0].push(p));
  let bot = 0; const all = [];
  for (let t = 0; t < 2; t++) for (let slot = 0; slot < Math.max(size, sides[t].length); slot++) {
    const p = sides[t][slot], b = p ? null : BOTS[bot++ % BOTS.length], seat = all.length;
    all.push({ seat, team: t, slot, id: p ? p.id : `bot${bot}`, name: p?.name ?? b[0], color: p ? p.color ?? '#ff5a36' : b[1], avatar: p?.avatar ?? null, human: !!p, bot: !p || p.connected === false, left: p?.handed === 'left', x: 0, z: 0, vx: 0, vz: 0, leapAt: -9, act: null, actAt: -9, off: slot >= size, stay: slot >= size ? 0 : slot, did: { bump: 0, set: 0, spike: 0, block: 0, serve: 0 } });
  }
  const m = { mode, versus, together: !versus, level: { ...(LEVEL[mode] ?? LEVEL.normal), ...(!versus && people.length > 1 && FRIENDS[mode]) }, size, players: all, random, time: 0, phase: 'serve', phaseAt: 0, score: [0, 0], server: 0, turns: [0, 0], winner: null, pointTo: null, message: '', ball: null, ballId: 0, contact: null, touches: 0, lastSeat: -1, blocker: -1, hits: 0, events: [], eventId: 0, swaps: 9, row: 0 };
  const skills = skillsFor(all.length, random); for (const p of all) p.v = beachPlayer({ ...m.level, ...(m.together && p.team === 0 ? MATE : null) }, skills[p.seat], random);
  for (const p of all) [p.x, p.z] = home(m, p);
  toServe(m, 0); const s = all[m.server]; [s.x, s.z] = target(m, s);
  return m;
}

export function setConnected(m, id, on) { const p = m.players.find((q) => q.human && q.id === id); if (p) p.bot = !on; }

/** A long rally heats up: the spikes get faster and the legs tired, so that every point ends. 0 to 1. */
const heat = (m) => clamp((m.hits - 14) / 20, 0, 1);
const legs = (m, p) => RUN * (p.bot ? levelOf(m, p).run : 1) * (1 - 0.6 * heat(m));

// ---------- where people stand ----------
function home(m, p) {
  const s = sideOf(p.team); if (p.off) return [s * (COURT.W / 2 + 1.3), s * 3.4];
  const spots = m.size === 2 ? [[-1.9, 4.3], [1.9, 4.3]] : [[-2.2, 4.8], [2.2, 4.8], [0, 2.4]];
  const [x, z] = spots[p.slot]; return [s * x, s * z];
}
function target(m, p) {
  const s = sideOf(p.team), k = m.contact;
  if (m.phase === 'serve' && m.server === p.seat) return [s * 1.2, s * (COURT.L / 2 + 0.5)];
  if (k?.seat === p.seat) return k.kind === 'spike' ? [k.x - s * (p.left ? -1 : 1) * 0.3, k.z + s * 0.35] : [k.x, k.z + s * 0.32];
  if (m.phase === 'rally' && m.blocker === p.seat) return [clamp(m.blockX, -3.4, 3.4), s * 0.6];
  if (m.phase === 'rally' && m.blocker >= 0 && m.players[m.blocker].team === p.team && m.size === 2) return [clamp(-m.blockX * 0.45, -2, 2), s * 4.6]; // alone at the back: cover the middle
  return home(m, p);
}
function move(m, dt) {
  for (const p of m.players) {
    const [x, z] = target(m, p), dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), top = legs(m, p) * (m.phase !== 'rally' ? 0.6 : m.contact?.dive && m.contact.seat === p.seat ? DIVE.fast : 1);
    const v = Math.min(top, d * 9), k = 1 - Math.exp(-dt * 14), wx = d > 0.01 ? dx / d * v : 0, wz = d > 0.01 ? dz / d * v : 0;
    p.vx += (wx - p.vx) * k; p.vz += (wz - p.vz) * k; p.x += p.vx * dt; p.z += p.vz * dt;
  }
}
/** Seconds this player needs to get to a ball there. */
const needs = (m, p, x, z) => Math.max(0, Math.hypot(p.x - x, p.z - (z + sideOf(p.team) * 0.32)) - 0.75) / legs(m, p) + 0.12;

// ---------- the ball ----------
const HANG = 0.3, FAR = 0.12; // how fast it falls on meanwhile; seconds from which somebody is far away
/** Seconds along its flight; it hangs for a moment when a person's hit is due, so that a late one still counts. */
const along = (b, t) => (b.slowAt !== null && t > b.slowAt ? b.slowAt - b.t0 + (t - b.slowAt) * (b.slowK ?? HANG) : t - b.t0);
const at = (b, u) => ({ x: b.x + b.vx * u, y: b.y + b.vy * u - G * u * u / 2, z: b.z + b.vz * u });
export function ballPos(m) {
  if (m.ball) { const p = at(m.ball, Math.min(along(m.ball, m.time), m.ball.end)); return { ...p, y: Math.max(COURT.r, p.y) }; }
  return serveHold(m);
}
/** Is the ball up for the serve? With the jump, with the arm back for an overhand one (`arm`: where the phone points), and just before a computer serves. */
export const tossing = (m, arm = null) => { const p = m.players[m.server]; return m.phase === 'serve' && (leapHeight(p, m.time) > 0.02 || (active(p) ? Boolean(arm && arm.f < 0 && arm.y > -0.3) : m.time - m.phaseAt > 1.15)); };
/** Where the server has the ball: held out beside the body on the free hand, where the camera behind can see it; `up` 0 to 1 tosses it over the head. */
export function serveHold(m, up = 0) {
  const p = m.players[m.server], s = sideOf(p.team), h = s * (p.left ? -1 : 1), air = leapHeight(p, m.time);
  return { x: p.x - h * lerp(0.8, 0.22, up), y: lerp(1.5, 2.55, up) + air, z: p.z - s * lerp(0.22, 0.3, up) };
}
/** Somebody who keeps missing gets the ball a little slower: how much longer it is on its way to there. */
function ease(m, side, to) {
  const near = team(m, side).filter((p) => p.seat !== m.lastSeat || m.touches === 0).sort((a, b) => Math.hypot(a.x - to.x, a.z - to.z) - Math.hypot(b.x - to.x, b.z - to.z))[0];
  return 1 + HELP.slow * helpOf(near);
}
/** Sends the ball from here to there in T seconds; it falls on after that. */
function fly(m, from, to, T, { over = false } = {}) {
  let b;
  for (let i = 0; i < 40; i++) {
    b = { x: from.x, y: from.y, z: from.z, vx: (to.x - from.x) / T, vz: (to.z - from.z) / T, vy: (to.y - from.y) / T + G * T / 2 };
    if (!over) break;
    const u = -from.z / b.vz; if (at(b, u).y > COURT.net + COURT.r + 0.08) { b.cross = u; break; }
    T += 0.04;
  }
  b.end = (b.vy + Math.sqrt(b.vy * b.vy + 2 * G * (b.y - COURT.r))) / G; // when it is on the sand
  m.ball = { id: ++m.ballId, t0: m.time, slowAt: null, cross: null, ...b }; m.contact = null; m.hits++;
  return m.ball;
}
/** On the way down, when is it this high? */
const downAt = (b, y) => (b.vy + Math.sqrt(Math.max(0, b.vy * b.vy + 2 * G * (b.y - y)))) / G;

/** How slowly it falls then: never on the sand before the last good swing. */
/** From u seconds on it hangs, long enough for a late swing. Somebody far away is heard later still, so a low ball waits longer for them. */
function hang(m, b, u, p, w = 1) { const far = (p.late ?? 0) > FAR ? p.late + 0.07 : 0; b.slowAt = b.t0 + u; b.slowK = clamp((b.end - u - 0.015) / (Math.max(waitOf(m, p, w), far) + 0.02), 0.02, HANG); }
/** How long after the right moment a person's swing is still waited for. */
const waitOf = (m, p, w) => m.level.window * w * (1 + HELP.window * helpOf(p)) * 0.7 + Math.max(0.12, (p.late ?? 0) + 0.03);
/** Who plays the next ball, and when. Nobody close enough: it falls. */
const SHARE = { bump: 0.12, set: 0.6, spike: 0.6, block: 1.2 }; // seconds, or metres for a block, that one time more counts
function plan(m, side, kind, hard = 0) {
  const b = m.ball, u = downAt(b, HIGH[kind]), c = at(b, u);
  const order = team(m, side).filter((p) => p.seat !== m.lastSeat || m.touches === 0).map((p) => ({ p, need: needs(m, p, c.x, c.z) - (active(p) ? (kind === 'spike' ? 0.6 : 0.3) : 0) + turn(m, p, kind) })).sort((a, z) => a.need - z.need);
  const pick = order.find(({ p }) => needs(m, p, c.x, c.z) <= u) ?? null;
  if (!pick && kind === 'bump') {
    const d = downAt(b, DIVE.high), low = at(b, d), who = team(m, side).filter(active).map((q) => ({ q, need: needs(m, q, low.x, low.z) })).sort((a, z) => a.need - z.need)[0];
    if (who && who.need <= d + (m.versus ? DIVE.versus : DIVE.more) * (1 - heat(m))) { hang(m, b, d, who.q, 0.75); m.contact = { seat: who.q.seat, t: b.t0 + d, x: low.x, y: low.y, z: low.z, kind, reach: true, dive: true, help: helpOf(who.q), hit: null, miss: false }; return; }
  }
  const p = (pick ?? order[0])?.p;
  if (!p) return;
  const l = levelOf(m, p), k = { seat: p.seat, t: b.t0 + u, x: c.x, y: c.y, z: c.z, kind, reach: Boolean(pick), help: helpOf(p), hit: null, miss: false };
  if (p.bot) { k.miss = m.random() < (kind === 'bump' ? lerp(l.err, l.dig, hard) : l.err * 0.6); if (kind === 'spike' && m.random() < l.jump) k.leap = k.t - 0.4; }
  else if (k.reach) hang(m, b, u, p);
  p.did[kind]++; m.contact = k;
}
/** Everybody sets, spikes and blocks about as often: who did it more than the others of their side lets them go first, where there is time to. */
function turn(m, p, kind) {
  if (!active(p)) return 0;
  return Math.min(1.8, (p.did[kind] - Math.min(...team(m, p.team).filter(active).map((q) => q.did[kind]))) * SHARE[kind]);
}

// ---------- the touches ----------
function overTo(m, side, deep, lx) { const s = sideOf(side); return { x: s * clamp(lx, -COURT.W / 2 + 0.35, COURT.W / 2 - 0.35), y: COURT.r, z: -s * deep * COURT.L / 2 }; }
/** x in the other half, as the hitter sees it, farthest from everybody there. */
function openLane(m, side, deep) {
  let best = 0, far = -1; const s = sideOf(side);
  for (const lx of [-3.2, -1.6, 0, 1.6, 3.2]) { const d = Math.min(...team(m, 1 - side).filter((p) => p.seat !== m.blocker).map((p) => Math.hypot(p.x - s * lx, p.z + s * deep * COURT.L / 2))) + m.random() * 0.8; if (d > far) { far = d; best = lx; } }
  return best;
}
function act(m, p, kind) { p.act = kind; p.actAt = m.time; }

function touch(m, p, kind, { q, power = 0.7, leaping = false, e = 0, label = '', aim = 0, step = null, row = 0 }) {
  const s = sideOf(p.team), from = ballPos(m), other = 1 - p.team;
  act(m, p, m.contact?.dive ? 'dive' : kind); if (m.touches === 0) m.blocker = -1;
  m.touches++; m.lastSeat = p.seat;
  if (kind === 'bump') {
    fly(m, from, { x: clamp(from.x * 0.35 + gauss(m) * (1.15 - q) * 1.5, -3.4, 3.4), y: HIGH.set, z: s * clamp(1.7 + gauss(m) * (1.1 - q) * 1.3, 0.7, 4.5) }, 1.5);
    plan(m, p.team, 'set');
  } else if (kind === 'set') {
    const x = clamp((from.x > 0 ? -1 : 1) * 1.9 + gauss(m) * (1.2 - q) * 0.9, -3.2, 3.2);
    fly(m, from, { x, y: HIGH.spike, z: s * clamp(0.95 + Math.abs(gauss(m)) * (1 - q) * 1.2, 0.8, 2.6) }, 1.65);
    plan(m, p.team, 'spike'); guard(m, other, x);
  } else if (leaping) {
    // Soft drops short, normal goes deep, hard is so fast that hardly anybody digs it. Bad timing costs a part of the power.
    const force = Math.min(1.25, clamp(power, 0, 1) * lerp(0.6, 1, q) + (step === 'soft' ? 0 : 0.25 * fire(p))), deep = step === 'soft' ? lerp(0.3, 0.44, m.random()) : lerp(0.52, 0.84, m.random());
    const lx = aim ? aim * 3.3 : Math.abs(e) < 0.3 ? openLane(m, p.team, deep) : Math.sign(e) * lerp(0.8, 3.3, Math.abs(e)) * (p.left ? -1 : 1); // early is across the body, for either hand
    if (q < 0.4 && m.random() < 0.3) return netted(m, p, from);
    const to = overTo(m, p.team, deep, lx + gauss(m) * (1 - q)), b = fly(m, from, to, lerp(1, 0.5, force) * (1 - 0.35 * heat(m)) * ease(m, other, to), { over: true });
    b.hot = +Math.min(1, force).toFixed(2); b.mine = active(p);
    crossOver(m, other, clamp(0.25 + force * 0.8 + surprise(m, p, step), 0, 1)); b.aim = aim * s; tryBlock(m, b, from);
  } else {
    fly(m, from, overTo(m, p.team, lerp(0.55, 0.85, m.random()), gauss(m) * 2.2 + e), 1.5, { over: true }); crossOver(m, other, 0.05);
  }
  emit(m, 'hit', { seat: p.seat, dive: p.act === 'dive', kind: kind === 'spike' && !leaping ? 'over' : kind, q: +q.toFixed(2), label, ...(step && { step }), ...(row > 1 && { row }), x: from.x, y: from.y, z: from.z });
}
/** The same spike again is expected; another one is harder to dig. */
function surprise(m, p, step) { const was = p.spiked; p.spiked = step; return active(p) && was && was !== step ? 0.15 : 0; }
function crossOver(m, side, hard) { m.touches = 0; m.lastSeat = -1; plan(m, side, 'bump', hard); }
function netted(m, p, from) {
  const s = sideOf(p.team); fly(m, from, { x: from.x, y: 1.6, z: s * 0.2 }, 0.22); m.ball.vz *= 0.25; m.ball.net = true;
  emit(m, 'net', { x: from.x, y: 1.8, z: 0 }); emit(m, 'hit', { seat: p.seat, kind: 'spike', q: 0.2, label: 'Into the net', x: from.x, y: from.y, z: from.z });
}
/** Somebody goes to the net against a coming spike: a person, if there is one to choose. */
function guard(m, side, x) {
  const list = team(m, side).filter((p) => p.seat !== m.server || m.hits > 3).sort((a, b) => active(b) - active(a) || Math.abs(a.x - x) + Math.abs(a.z) + turn(m, a, 'block') - Math.abs(b.x - x) - Math.abs(b.z) - turn(m, b, 'block'));
  // Two on a side take turns, so that nobody has to do both all the time.
  const p = m.size === 2 && list.length > 1 ? list[m.hits % 4 < 2 ? 0 : 1] : list[0];
  if (p) p.did.block++;
  m.blocker = p?.seat ?? -1; m.blockX = x;
}
function tryBlock(m, b, from) {
  const p = m.players[m.blocker]; if (!p || b.cross === null) return;
  b.blockAt = b.t0 + b.cross; b.blockBot = p.bot && m.random() < levelOf(m, p).block * (b.aim ? 0.6 : 1); if (b.blockBot) p.leapAt = b.blockAt - 0.32;
}
function resolveBlock(m) {
  const b = m.ball, p = m.players[m.blocker]; b.blockAt = null; if (!p) return;
  const c = at(b, b.cross), up = p.bot ? b.blockBot : leapHeight({ leapAt: jumpOf(p) }, m.time) > 0.3;
  if (!up || Math.abs(p.x - c.x) > 1.15) return;
  // Turned the way the spike goes, a person nearly always gets it; the other way, never.
  const mine = p.bot ? b.aim : (p.leapAim ?? 0) * sideOf(p.team), same = !mine === !b.aim && mine * b.aim >= 0;
  if (mine * b.aim < 0 || m.random() > (same ? 0.9 : 0.4)) return;
  const s = sideOf(p.team); act(m, p, 'block'); m.blocker = -1;
  fly(m, c, { x: clamp(c.x + gauss(m) * 1.2, -3.6, 3.6), y: COURT.r, z: -s * lerp(1.4, 3.6, m.random()) }, 0.95);
  emit(m, 'hit', { seat: p.seat, kind: 'block', q: 1, label: 'Block!', x: c.x, y: c.y, z: c.z }); crossOver(m, 1 - p.team, 0.45);
}

function toServe(m, side) {
  const list = team(m, side); m.server = (m.players.some((p) => p.off && p.team === side) ? [...list].sort((a, b) => a.did.serve - b.did.serve)[0] : list[m.turns[side] % list.length]).seat; m.turns[side]++; m.players[m.server].setup = null;
  m.phase = 'serve'; m.phaseAt = m.time; m.ball = m.contact = null; m.blocker = -1; m.touches = 0; m.lastSeat = -1; m.hits = 0; m.pointTo = null;
}
/** After a point: three on a side move on one place, so that each stands at the net in turn, and whoever waited longest comes in. */
function rotate(m) {
  for (const t of [0, 1]) {
    const on = team(m, t), waits = side(m, t).filter((p) => p.off && active(p)).sort((a, b) => a.stay - b.stay)[0];
    if (waits) {
      const out = on.filter((p) => p.seat !== m.server).sort((a, b) => active(a) - active(b) || a.stay - b.stay)[0];
      if (out) { waits.off = false; out.off = true; [waits.slot, out.slot] = [out.slot, waits.slot]; waits.stay = out.stay = ++m.swaps; const least = Math.min; for (const k of Object.keys(waits.did)) if (k !== 'serve') waits.did[k] = Math.max(waits.did[k], least(...on.filter((q) => q !== out).map((q) => q.did[k])) - 1); emit(m, 'swap', { seat: waits.seat }); }
    }
    if (m.size > 2) for (const p of team(m, t)) p.slot = (p.slot + 1) % m.size;
  }
}
function serve(m, p, power, spin = 0) {
  const up = leapHeight(p, m.time), air = up > 0.12, s = sideOf(p.team), from = { x: p.x - s * (p.left ? -1 : 1) * 0.1, y: air ? 1.95 + up : 1.7, z: p.z - s * 0.45 }; p.setup = null; p.did.serve++; act(m, p, 'serve'); m.phase = 'rally'; m.phaseAt = m.time;
  const to = overTo(m, p.team, lerp(0.42, 0.86, clamp(power, 0, 1)), clamp(gauss(m) * (spin ? 0.8 : 1.8) + spin * 2.6, -3.3, 3.3));
  fly(m, from, to, lerp(1.95, 1.4, clamp(power, 0, 1)) * (air ? 0.82 : 1) * ease(m, 1 - p.team, to), { over: true });
  crossOver(m, 1 - p.team, (air ? 0.2 : 0.08) + 0.25 * clamp(power, 0, 1));
  emit(m, 'hit', { seat: p.seat, kind: 'serve', q: clamp(power, 0, 1), label: air ? 'Jump serve!' : SERVES[stepOf(power)], step: stepOf(power), x: from.x, y: from.y, z: from.z });
  if (active(p)) emit(m, 'feel', { id2: p.id, kind: power >= 0.8 ? 'good' : 'hit', say: air ? 'Jump serve!' : SERVES[stepOf(power)] });
}
function award(m, side, reason) {
  m.score[side]++; m.phase = 'point'; m.phaseAt = m.time; m.pointTo = side; m.contact = null; m.message = reason;
  const [a, b] = m.score, top = Math.max(a, b);
  if (top >= RULES.target && (Math.abs(a - b) >= 2 || top >= RULES.cap)) m.winner = a > b ? 0 : 1;
  emit(m, 'point', { team: side, reason, hits: m.hits, over: m.winner !== null });
}

// ---------- people ----------
const personOf = (m, id) => m.players.find((p) => p.human && !p.bot && p.id === id);
const heard = (m, lagSec) => m.time - clamp(+lagSec || 0, 0, 0.5);
export const windowOf = (m) => m.level.window * (m.contact?.dive ? 0.75 : 1) * (1 + HELP.window * (m.contact?.help ?? 0)); // a dive leaves less time

/** What a swing at `ts` is, without doing anything: 'serve', 'setup' (the arm on its way), 'early', 'hit', or null. Also for a friend's screen. */
export function reading(m, p, msg, ts) {
  if (m.phase === 'serve' && m.server === p.seat) {
    if (m.time - m.phaseAt < 0.5) return null;
    // Taking the arm back over the shoulder is not the serve yet, nor is the flick up of a jump serve.
    // A swing the other way after it (`go`), or a scoop from the hanging arm, is meant: no waiting.
    if (msg.go === 'low' || msg.go === 'down') return 'serve';
    return msg.go === 'up' || (Number(msg.lift) < -0.15 && msg.go !== 'on') || m.time - p.leapAt < FLICK ? 'setup' : 'serve';
  }
  const k = m.contact; if (m.phase !== 'rally' || k?.seat !== p.seat || !k.reach) return null;
  if (ts - k.t < -windowOf(m)) return 'early';
  return k.kind === 'spike' && ts < k.t && m.time - p.leapAt < FLICK ? 'setup' : 'hit'; // still the flick up of the jump
}
/** When a jump counts from: when they did it, not when it was heard. The jump itself is seen a little later, or it would begin in the air. */
const jumpOf = (p) => (p.leapt?.at === p.leapAt ? p.leapt.when : p.leapAt);

/** A swing of the phone. Too early never costs anything: the player may simply swing again. */
export function swing(m, id, msg = {}, lagSec = 0) {
  const p = personOf(m, id); if (!p) return null;
  const power = clamp(Number(msg.power) || 0, 0.2, 1.1);
  if (m.phase === 'serve' && (msg.go === 'low' || msg.go === 'down') && m.time - p.leapAt < FLICK) p.leapAt = -9; // that scoop feels like a jump too, but is none
  const what = reading(m, p, msg, heard(m, lagSec)); if (!what || what === 'early') return what;
  if (m.phase === 'serve') {
    if (what === 'setup') { p.setup = { at: m.time, power }; return what; } // if nothing follows, it was meant as a serve after all
    serve(m, p, power, clamp((Number(msg.aim) || 0) * 1.4, -1, 1)); return 'serve';
  }
  if (what === 'setup') return what;
  const k = m.contact, err = heard(m, lagSec) - k.t, W = windowOf(m), jumped = k.t - jumpOf(p);
  // Getting ready can feel like the hit. Whatever comes closer to the ball counts instead, as long as the ball is not here yet.
  if (k.hit && (Math.abs(err) >= Math.abs(k.hit.e) * W || (k.kind === 'spike' && power < k.hit.power * 0.8))) return null;
  const e = clamp(err / W, -1, 1), leaping = k.kind === 'spike' && jumped > LEAP.first - Math.max(0, err) && jumped < LEAP.counts;
  const q = clamp(1 - 0.6 * e * e, 0.2, 1), good = Math.abs(e) < 0.3;
  const step = leaping ? stepOf(power) : null, label = k.kind === 'spike' ? (leaping ? (good && step === 'normal' ? 'Perfect spike!' : step === 'normal' && Math.abs(p.leapAim ?? 0) >= LINE ? 'Line spike!' : SPIKES[step]) : 'Over!') : k.dive ? 'What a save!' : good ? 'Perfect!' : e < 0 ? 'A bit early' : 'A bit late';
  k.hit = { at: m.time, q, power, e, leaping, label, step, aim: leaping ? p.leapAim ?? 0 : 0 }; // turned to at the jump: the swing itself twists the arm
  if (m.time >= k.t) play(m);
  return 'hit';
}
/** A flick up: a jump, also before a serve. For a bump or a set, which go up anyway, it is the hit itself. */
export function leap(m, id, lagSec = 0, turn = 0, soft = false) {
  const p = personOf(m, id), k = m.contact; if (!p) return null;
  if (soft) { // a gentle lift: only when it is time to jump, so that getting ready is no jump
    const b = m.ball, due = m.phase !== 'rally' || !b ? null : k?.seat === p.seat && k.kind === 'spike' && !k.hit ? k.t : m.blocker !== p.seat ? null : b.blockAt || (k?.kind === 'spike' ? k.t + 0.2 : null);
    if (due === null || due - m.time > (k?.seat === p.seat ? SOFT.from : SOFT.block) || due - m.time < SOFT.to) return null;
  }
  if (m.phase === 'serve' && m.server === p.seat && m.time - m.phaseAt >= 0.5) {
    if (m.time - p.leapAt < LEAP.air) return null;
    p.leapAt = heard(m, Math.min(lagSec, 0.1)); return 'leap';
  }
  if (m.phase !== 'rally') return null;
  if (k?.seat === p.seat && k.kind !== 'spike') return swing(m, id, { power: 0.6 }, lagSec);
  if (m.time - p.leapAt < LEAP.air) return null;
  if (k?.seat === p.seat && k.hit && m.time - k.hit.at < FLICK && m.time < k.t) k.hit = null; // that swing was this flick up: the real one follows
  p.leapAt = heard(m, Math.min(lagSec, 0.1)); p.leapt = { at: p.leapAt, when: heard(m, lagSec) }; p.leapAim = aimOf(turn); return 'leap';
}
function play(m) {
  const k = m.contact, p = m.players[k.seat], h = k.hit;
  if (h.saved) missed(p, m.mode === 'hard'); else h.row = counts(p, Math.abs(h.e) < 0.3 ? 'perfect' : Math.abs(h.e) < 0.65 ? 'good' : 'poor');
  const row = Math.abs(h.e) < 0.3 ? h.row ?? 0 : 0; // said only when it grows
  touch(m, p, k.kind, { ...h, row }); if (p.human) emit(m, 'feel', { id2: p.id, kind: h.q > 0.8 ? 'good' : 'hit', say: h.label, row });
}

export function step(m, dt) {
  for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 60) tick(m, Math.min(left, 1 / 60));
}
/** Is a person's winning spike about to land? The camera leans in then; time itself never slows down. */
export function winning(m) { const b = m.ball; return m.phase === 'rally' && Boolean(b?.win) && m.time - b.t0 > b.end - 0.27; }
/** Now and then a point is worth a replay: a person's winning spike that ends the match, or on every third point. The same on every screen. */
export const worthReplay = (m, e) => e.type === 'point' && Boolean(m.ball?.win) && (Boolean(e.over) || (m.score[0] + m.score[1]) % 3 === 0);
/** Over the net, past the block, and nobody there who gets it? Then it is won. */
function won(m, b) {
  const k = m.contact, p = k && m.players[k.seat];
  b.mine = false; b.win = !k || !k.reach || Boolean(p.bot && k.miss);
}
function tick(m, dt) {
  m.time += dt; const since = m.time - m.phaseAt, k = m.contact;
  if (m.phase === 'over') return;
  move(m, dt);
  if (m.phase === 'serve') {
    const p = m.players[m.server];
    if (p.bot) {
      const l = levelOf(m, p); p.jumps ??= m.random() < l.leaps;
      if (p.jumps && since > 1.2 && m.time - p.leapAt > 2) p.leapAt = m.time;
      if (since > 1.55) { p.jumps = null; serve(m, p, clamp(l.serve * lerp(0.75, 1.15, m.random()), 0.2, 1)); }
    } else if (p.setup && m.time - p.setup.at > 0.8) serve(m, p, p.setup.power);
    else if (since > 14) serve(m, p, 0.6); // nobody waits for ever
    return;
  }
  if (m.phase === 'point') {
    if (since > RULES.pause) { if (m.winner !== null) { m.phase = 'over'; m.phaseAt = m.time; } else if (m.players[m.server].team === m.pointTo && ++m.row < ROW) { const s = m.server; toServe(m, m.pointTo); m.server = s; m.turns[m.pointTo]--; } else { m.row = 0; toServe(m, m.pointTo); } if (m.phase === 'serve') rotate(m); }
    return;
  }
  if (k) {
    const p = m.players[k.seat];
    if (p.bot) {
      if (k.leap && m.time >= k.leap && p.leapAt < k.leap) p.leapAt = k.leap;
      if (m.time >= k.t) {
        m.ball.slowAt = null; // this ball, not the one it becomes: that one waits for the person it goes to
        if (k.reach && !k.miss) { const l = levelOf(m, p), q = clamp(0.62 + 0.3 * m.random(), 0, 1), e = m.random() < l.clever ? 0 : (m.random() - 0.5) * 1.2; touch(m, p, k.kind, { q, power: k.kind === 'spike' && m.random() < l.soft ? 0.25 : l.power * (0.8 + 0.3 * m.random()), leaping: Boolean(k.leap), e }); }
        else { act(m, p, k.kind === 'bump' ? 'dive' : k.kind); m.contact = null; }
        return; // the ball that is on its way now hangs for its own person
      }
    } else if (k.hit && m.time >= k.t) { play(m); return; }
    else if (k.reach && m.time > k.t + waitOf(m, p, k.dive ? 0.75 : 1)) {
      if (m.mode === 'easy' && k.kind !== 'spike') { k.hit = { q: 0.35, power: 0.4, e: 0, leaping: false, label: 'Saved!', saved: true }; play(m); return; } // easy: the body gets in the way
      missed(p, m.mode === 'hard');
      const b = m.ball; b.t0 = m.time - along(b, m.time); b.slowAt = null; m.contact = null;
      emit(m, 'whiff', { seat: k.seat, kind: k.kind, label: 'Missed it!', x: k.x, y: k.y, z: k.z });
    } else if (!k.reach && m.time > k.t) { act(m, p, 'dive'); m.contact = null; }
  }
  const b = m.ball;
  if (b.blockAt && m.time >= b.blockAt) { resolveBlock(m); return; }
  if (b.mine && b.cross !== null && !b.blockAt && along(b, m.time) >= b.cross) won(m, b);
  if (along(b, m.time) >= b.end) {
    const c = at(b, b.end), side = c.z > 0 ? 0 : 1; b.slowAt = null;
    emit(m, 'sand', { x: c.x, y: COURT.r, z: c.z });
    award(m, 1 - side, b.net ? 'Into the net' : m.hits <= 1 ? 'Ace!' : b.win ? 'Winning spike!' : 'On the sand!');
  }
}

// ---------- words ----------
export const wordsFor = (m, p) => {
  const k = m.contact;
  if (p.off && m.phase !== 'point' && m.phase !== 'over') return 'You’re in on the next point';
  if (m.phase === 'serve') return m.server === p.seat ? 'Your serve: swing!' : 'Get ready';
  if (m.phase !== 'rally') return m.phase === 'point' ? (m.pointTo === p.team ? 'Your point!' : 'Their point') : 'Good game!';
  if (k?.seat === p.seat && k.reach) return WORDS[k.dive ? 'dive' : k.kind];
  return m.blocker === p.seat ? WORDS.block : 'Get ready';
};
export const teamName = (m, t) => { const people = side(m, t).filter((p) => p.human); return people.length ? people.map((p) => p.name).join(' & ') : t === 0 ? 'Team Sun' : 'Team Sea'; };

// ---------- watching screens ----------
const r3 = (v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v);
const KEEP = ['phase', 'phaseAt', 'server', 'winner', 'pointTo', 'message', 'hits', 'blocker', 'touches', 'tossed'], FLIGHT = ['id', 't0', 'x', 'y', 'z', 'vx', 'vy', 'vz', 'end', 'slowAt', 'slowK', 'hot', 'win'], CONTACT = ['seat', 't', 'x', 'y', 'z', 'kind', 'reach', 'dive', 'help'];
const some = (o, keys) => o && Object.fromEntries(keys.map((f) => [f, r3(o[f])]));
export const pack = (m) => ({ t: r3(m.time), ...some(m, KEEP), score: [...m.score], ball: some(m.ball, FLIGHT), k: some(m.contact, CONTACT) && { ...some(m.contact, CONTACT), hit: Boolean(m.contact.hit) },
  p: m.players.map((p) => [r3(p.x), r3(p.z), r3(p.vx), r3(p.vz), +p.bot, r3(p.leapAt), p.act, r3(p.actAt), +p.off]), ev: m.events.filter((e) => e.t > m.time - 0.6 && e.type !== 'feel') });
export function unpack(m, s) {
  for (const key of KEEP) m[key] = s[key];
  m.score = [...s.score]; m.ball = s.ball; m.contact = s.k;
  s.p.forEach((a, i) => { const p = m.players[i]; if (p) { [p.nx, p.nz, p.vx, p.vz] = a; p.bot = Boolean(a[4]); [, , , , , p.leapAt, p.act, p.actAt] = a; p.off = Boolean(a[8]); } });
  for (const e of s.ev) if (e.id > m.eventId) { m.eventId = e.id; m.events.push(e); }
  if (m.events.length > 40) m.events.splice(0, m.events.length - 40);
}
