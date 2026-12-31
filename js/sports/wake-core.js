// Wakeboard: a motorboat pulls everybody across the open sea for a minute and a quarter, and tricks are points. Pure, no DOM.
// Tilting the phone carves left and right behind the boat. Its wake is a wave on each side: ride at it with speed and flick the phone, and up you go.
// The faster you come and the closer to the top of the wave you flick, the higher you fly and the bigger the trick. Then hold the phone level to land it.
// z = metres across the sea, x = metres to the right, y = height, o = metres beside the middle of the wake. The rope is as long as it is, so nobody gets away from the boat.
import { skillsFor, runnerOf } from './rivals.js';
import { createMatch, clamp, num, round, GRACE } from './match.js';
import { STEP } from './runner-core.js';
import { R as RACE } from './snow-core.js';
import { add, got, most, tallies } from '../tally.js';

export const MODES = [{ id: 'wake', name: 'Open Ocean' }];
export const TIMES = { INTRO: 2.2, COUNT: 3, REST: 2.4, CAP: 100 };
export const FIELD = 4; // riders on the list of points: computers fill it up
export const SEA = { length: 1240, from: 13.5, to: 19.5, rope: 13, edge: 9.5, wave: 3.2, high: 0.62, wide: 0.85, gravity: 12, side: 9.5, early: 0.36, late: 0.26, level: 0.34, tip: 0.72, fall: 1.6 };
/** From how fast somebody leaves the wave (metres a second, up): what they do in the air and what it is worth. turns: round and round; flips: over and over. */
export const TRICKS = [
  { name: 'Little hop', up: 0, points: 5 }, { name: 'Grab', up: 5, points: 20 }, { name: 'Half turn', up: 6.2, points: 35, turns: 0.5 }, { name: 'Full turn', up: 7.3, points: 55, turns: 1 },
  { name: 'Flip', up: 8.4, points: 80, flips: 1 }, { name: 'Flip and turn', up: 9.6, points: 110, flips: 1, turns: 1 }, { name: 'Double flip', up: 10.6, points: 150, flips: 2 },
];
export const trickOf = (up) => TRICKS.findLastIndex((t) => up >= t.up);
const NAMES = ['Coral', 'Mango', 'Breeze'], COLORS = ['#ff9378', '#8a63d8', '#ffd08a', '#22b8c4', '#ff7fb2', '#36c9a2'];
const SKILLS = { easy: 0.45, normal: 0.7, hard: 0.95 };
/** A row of the frame. The first fifteen are those of the races, so race-near.js works here too. */
export const R = { ...RACE, lean: 15, turn: 16, trick: 17, score: 18, streak: 19, up: 20 };

const dice = (n) => () => { n = (n * 1103515245 + 12345) % 2147483648; return n / 2147483648; };
/** The way across the sea: where the boat goes, the floating ramps and the buoys. */
export function seaOf(seed = 7) {
  const r = dice(seed), mid = (z) => 9 * Math.sin(z / 118) * clamp(z / 80, 0, 1), ramps = [], buoys = []; let side = 1;
  for (let z = 150, n = 0; z < SEA.length - 90; n++) {
    side = r() < 0.7 ? -side : side;
    if (n % 3 === 1) { ramps.push({ i: ramps.length, z, x: mid(z) + side * 6.6, w: 3.6, len: 6, h: 1.5 }); z += 92; }
    else { buoys.push({ i: buoys.length, z, x: mid(z) + side * (r() < 0.5 ? 6 : 1.2) }); z += 70; }
  }
  const rampAt = (x, z, wide = 0) => ramps.find((j) => z >= j.z && z <= j.z + j.len && Math.abs(x - j.x) <= j.w / 2 + wide) ?? null;
  /** The water behind the boat, where the rider is: flat, with a wave on each side. */
  const water = (o) => SEA.high * Math.exp(-(((Math.abs(o) - SEA.wave) / SEA.wide) ** 2));
  const ground = (x, z) => { const j = rampAt(x, z), w = water(x - mid(z)); return j ? Math.max(w, j.h * ((z - j.z) / j.len) ** 1.4) : w; };
  return { id: 'wake', name: MODES[0].name, flag: SEA.length, mid, turn: (z) => mid(z + 0.5) - mid(z - 0.5), ramps, buoys, rampAt, water, ground, pace: (z) => SEA.from + (SEA.to - SEA.from) * clamp(z / SEA.length, 0, 1) };
}

const STATE = ['o', 'y', 'z', 'vo', 'vy', 'lean', 'air', 'float', 'stun', 'safe', 'flicked', 'since', 'crossed', 'power', 'way', 'up', 'trick', 'turn', 'streak', 'done', 'told'];
const DID = { pop: 1, clean: 2, perfect: 4, fall: 8, early: 16, roll: 32, side: 64, buoy: 128 };

/** One rider, one step. input: {x: tilt, f: how often they flicked the phone}. */
function ride(r, input, sea) {
  const dt = STEP; r.did = 0; const home = r.done > 0;
  for (const k of ['stun', 'safe']) r[k] = Math.max(0, r[k] - dt); r.since += dt; r.crossed += dt;
  const flick = input.f > r.flicked; r.flicked = Math.max(r.flicked, input.f); if (flick && r.air < 0.5 && r.since > 1.5) { r.since = 0; r.told = 0; } // a flick away from the wave costs a moment: flicking all the time gets nobody up
  const want = home || r.stun > 0 ? 0 : clamp(input.x, -1, 1), z0 = r.z, o0 = r.o; r.lean += (want - r.lean) * (1 - Math.exp(-dt * 11)); r.z += sea.pace(r.z) * dt * (home ? Math.exp(-(r.z - sea.flag) / 14) : 1);
  if (r.air < 0.5) {
    // The board carves against the rope: quick to the side, and back by itself from far out.
    const pull = r.stun > 0 || home ? -r.o * 1.4 : r.lean * SEA.side - Math.sign(r.o) * Math.max(0, Math.abs(r.o) - (SEA.edge - 2)) * 3.4; r.vo += (pull - r.vo) * (1 - Math.exp(-dt * 3.2));
  }
  r.o += r.vo * dt; if (Math.abs(r.o) > SEA.edge) { r.o = Math.sign(r.o) * SEA.edge; if (r.vo * r.o > 0) r.vo = 0; }
  let x = sea.mid(r.z) + r.o; const launch = (up, power) => { r.up = up; r.vy = up; r.air = 1; r.float = 0; r.turn = 0; r.trick = trickOf(up); r.power = power; r.y += up * dt; r.since = 9; r.crossed = 9; r.did |= DID.pop; };
  // A floating ramp is solid: up its front, or against its side.
  const j = sea.rampAt(x, r.z, 0.4), x0 = sea.mid(z0) + o0;
  if (j && !(Math.abs(x0 - j.x) <= j.w / 2 && (z0 < j.z || r.y > sea.ground(x0, z0) - 0.35)) && r.y < sea.ground(clamp(x, j.x - j.w / 2, j.x + j.w / 2), r.z) - 0.25) {
    const s = Math.sign(x0 - j.x) || 1; if (r.vo * s < -1) r.did |= DID.side; x = j.x + s * (j.w / 2 + 0.42); r.o = x - sea.mid(r.z); r.vo = Math.max(0, r.vo * s) * s;
    if (Math.abs(r.o) > SEA.edge) r.o = Math.sign(r.o) * SEA.edge;
  }
  const floor = sea.ground(x, r.z);
  if (r.air < 0.5) {
    const over = sea.rampAt(x0, z0) && !sea.rampAt(x, r.z) && r.y > 0.9; // off the end of a ramp
    if (Math.abs(o0) < SEA.wave !== Math.abs(r.o) < SEA.wave) { r.crossed = 0; r.power = clamp(Math.abs(r.vo) / SEA.side, 0, 1); }
    if (over && r.stun <= 0 && !home) launch(r.since < 0.55 ? 10.8 : 7.6, 1);
    else if (r.stun <= 0 && !home && r.crossed <= SEA.late && r.since < SEA.early + SEA.late && r.power > 0.22) { // the flick, and the wave under the board
      const off = Math.abs(r.since - r.crossed) / SEA.early, near = 1 - clamp(off, 0, 1) * 0.45; r.y = Math.max(r.y, floor); launch(3.6 + 6.6 * Math.min(1, r.power * 1.08) * near, r.power);
    } else { r.vy = (floor - r.y) / dt; r.y = floor; if (r.crossed === 0 && r.power > 0.3) r.did |= DID.roll; }
    if (r.air < 0.5 && r.since > SEA.early + 0.04 && r.since < 1 && !r.told && r.crossed > SEA.late) { r.told = 1; const near = Math.abs(Math.abs(r.o) - SEA.wave) < 1.6; if (!near && !sea.rampAt(x, r.z)) r.did |= DID.early; }
  } else {
    r.float += dt; r.vy -= SEA.gravity * dt; r.y += r.vy * dt; const whole = 2 * r.up / SEA.gravity; r.turn = clamp(r.float / (whole * 0.82), 0, 1);
    if (r.y <= floor && r.vy < 0) {
      const tip = Math.abs(clamp(input.x, -1, 1)); r.air = 0; r.y = floor; r.turn = 0;
      if (tip > SEA.tip && r.trick > 0) { r.stun = SEA.fall; r.safe = SEA.fall + 1; r.streak = 0; r.vo *= 0.2; r.did |= DID.fall; } else { r.streak++; r.did |= DID.clean | (tip <= SEA.level && r.trick > 0 ? DID.perfect : 0); }
    }
  }
  if (home) return;
  if (r.safe <= 0 && r.y < 1.1) for (const b of sea.buoys) if (Math.abs(b.z - r.z) < 0.9 && Math.abs(b.x - x) < 1.1) { r.stun = SEA.fall; r.safe = SEA.fall + 1; r.streak = 0; r.air = 0; r.vo *= 0.2; r.turn = 0; r.did |= DID.buoy; break; }
}

export function createWake({ mode, players, level = 'normal', random = Math.random }) {
  const sea = seaOf(), g = createMatch({ mode: 'wake', players, random }, () => ({ inp: { x: 0, f: 0 } })), n = Math.max(FIELD, g.players.length); void mode;
  g.course = sea; g.world = { tiles: new Map() }; g.left = -1; g.ticks = 0; g.show = (s) => `${s} points`; let acc = 0, said = 0, late = false;
  const spare = COLORS.filter((c) => !g.players.some((p) => p.color === c));
  g.racers = Array.from({ length: n }, (_, i) => { const p = g.players[i], k = i - g.players.length; return p ? { i, who: i, get name() { return p.name; }, color: p.color } : { i, who: -1, name: NAMES[k], color: spare[k % spare.length] }; });
  const skills = skillsFor(n - g.players.length, random), usual = SKILLS[level] ?? SKILLS.normal;
  g.runners = g.racers.map((a, i) => ({ i, who: a.who, o: 0, y: 0, z: 0, vo: 0, vy: 0, lean: 0, air: 0, float: 0, stun: 0, safe: 0, flicked: 0, since: 9, crossed: 9, power: 0, way: 1, up: 0, trick: 0, turn: 0, streak: 0, done: 0, told: 0, did: 0,
    score: 0, place: i + 1, px: 0, py: 0, pz: 0, own: runnerOf(a.who < 0 ? skills[i - g.players.length] : 0.5, random), bot: { x: 0, f: 0 }, plan: null }));
  const feel = (r, kind, say = '') => { if (r.who >= 0) g.event('feel', say ? `${kind}|${say}` : kind, g.players[r.who].id); };
  /** A computer: from side to side over the waves, and level again before it lands. Better ones come faster and flick closer to the top. */
  function think(r) {
    const b = r.bot, x = sea.mid(r.z) + r.o, good = clamp(usual * (0.55 + 0.75 * r.own.skill), 0.1, 1);
    const p = r.plan ??= { side: random() < 0.5 ? 1 : -1, hard: 0.5 + 0.5 * good * random(), off: 0, wait: random(), slip: false, done: false };
    if (r.air > 0.5) { b.x = p.slip && r.float > 0.3 ? 0.9 * p.side : 0; p.flown = true; return b; }
    if (p.flown || (p.wait <= 0 && r.o * p.side > SEA.edge - 2.2)) { r.plan = null; b.x = 0; return b; }
    if (p.wait > 0) { p.wait -= STEP; b.x = clamp(-p.side * (0.9 - 0.1 * r.o * -p.side) * (Math.abs(r.o + p.side * 7) > 0.8 ? 0.7 : 0), -1, 1); return b; } // out first, for a run at the wave
    b.x = p.side * p.hard; const next = [-SEA.wave, SEA.wave].map((w) => (w - r.o) * p.side).filter((d) => d > 0).sort((a, c) => a - c)[0] ?? 99, due = next / Math.max(1, Math.abs(r.vo));
    if (p.aim === undefined) { p.aim = (random() - 0.35) * 0.34 * (1 - good); p.slip = random() > 0.7 + 0.28 * good; p.go = random() < 0.55 + 0.4 * good; }
    if (p.go && !p.done && Math.abs(r.vo) > 3 && due < 0.05 + p.aim + 0.04) { p.done = true; b.f++; }
    for (const q of sea.buoys) { const d = q.z - r.z; if (d > 0 && d < 16 && Math.abs(q.x - x) < 1.7) b.x = q.x > x ? -0.9 : 0.9; }
    return b;
  }
  const IDLE = { x: 0, f: 0 };
  function control(r) {
    const p = g.players[r.who]; if (r.done) { IDLE.f = r.flicked; return IDLE; }
    if (p && g.here(p)) { if (r.auto) { r.auto = false; p.inp.f = r.flicked; } return p.inp; }
    if (!r.auto) { r.auto = true; r.bot.f = r.flicked; } return think(r);
  }
  const place = (r) => { r.x = sea.mid(r.z) + r.o; };
  function stepOne(r, alone = false) {
    r.px = r.x; r.py = r.y; r.pz = r.z; const p = g.players[r.who]; ride(r, alone ? p.inp : control(r), sea); place(r); if (alone) return;
    const did = r.did, t = TRICKS[r.trick];
    if (did & DID.pop) g.event('pop', String(r.trick), r.i);
    if (did & DID.roll) g.event('roll', '', r.i);
    if (did & DID.clean) { // every clean landing in a row is worth a little more
      const more = r.trick > 0 ? 10 * Math.min(5, r.streak - 1) : 0, fine = did & DID.perfect ? 15 : 0, won = t.points + more + fine; r.score += won;
      if (r.trick > 0) { add(p, 'tricks'); most(p, 'best', t.points); most(p, 'row', r.streak); } if (fine) add(p, 'perfect');
      g.event('land', `${r.trick}:${won}:${fine ? 1 : 0}:${r.streak}`, r.i); feel(r, 'good', r.trick > 0 ? `${t.name}! +${won}` : `+${won}`);
    }
    if (did & (DID.fall | DID.buoy)) { add(p, 'splashes'); g.event('splash', '', r.i); feel(r, 'bad', did & DID.fall ? 'Splash! Hold it level to land' : 'Splash! Go round the buoys'); }
    if (did & DID.early) feel(r, 'bad', 'Flick when you ride over the wave');
    if (did & DID.side) g.event('side', '', r.i);
    if (!r.done && r.z >= sea.flag && r.air < 0.5) { r.done = round(g.clock); g.event('home', '', r.i); }
  }
  const ranks = () => { [...g.runners].sort((a, b) => b.score - a.score || a.i - b.i).forEach((r, k, all) => { r.place = k && all[k - 1].score === r.score ? all[k - 1].place : k + 1; }); };
  function step() {
    g.tick(STEP); g.ticks++;
    if (g.phase === 'intro') {
      const k = Math.ceil(TIMES.INTRO + TIMES.COUNT - g.time); if (k <= 3 && k > 0 && k !== said) { said = k; g.event('count', '', null); }
      if (g.time >= TIMES.INTRO + TIMES.COUNT) { g.go('race'); g.clock = 0; g.ticks = 0; g.event('go', '', null); g.players.forEach((p, i) => { g.runners[i].flicked = p.inp.f; }); }
      return;
    }
    if (g.phase !== 'race') return;
    const t = g.clock = g.ticks * STEP; for (const r of g.runners) stepOne(r); ranks();
    const front = g.runners[0].z, pace = sea.pace(front), togo = (sea.flag - front) / pace; g.left = togo < 10 ? Math.max(0, togo) : -1; if (togo < 10 && !late) { late = true; g.event('late', 'Ten seconds left!', null); }
    g.rest = g.runners.every((r) => r.done) ? (g.rest ?? TIMES.REST) - STEP : undefined; if (g.rest <= 0 || t >= TIMES.CAP) { g.go('over'); g.event('over', '', null); }
  }
  g.runners.forEach(place);
  g.update = (dt) => { acc += clamp(num(dt, 0), 0, 0.1); while (acc >= STEP - 1e-6) { acc -= STEP; step(); } };
  /** From a phone: how far it is tilted, and how often it was flicked. */
  g.input = (id, msg) => {
    const i = g.players.findIndex((q) => q.id === id), p = g.players[i]; if (!p || msg?.t !== 'steer') return; p.inp.x = clamp(num(msg.x, 0), -1, 1); const v = msg.f, r = g.runners[i];
    if (Number.isInteger(v) && (v > p.inp.f || v < p.inp.f - 3)) { p.inp.f = v; if (v < r.flicked) r.flicked = v; } // a phone that starts again counts from nothing
  };
  g.rowOf = (r, u = 1) => [r.i, round(r.px + (r.x - r.px) * u), round(r.py + (r.y - r.py) * u), round(r.pz + (r.z - r.pz) * u), round(r.vo + sea.turn(r.z) * sea.pace(r.z)), round(r.vy), round(sea.pace(r.z)), r.air > 0.5 ? 1 : 0, r.stun > 0 ? 1 : 0, r.safe > 0 ? 1 : 0, 0, r.place, r.done ? 1 : 0, 0, r.who, round(r.lean), round(r.turn), r.trick, r.score, r.streak, round(r.up)];
  g.ownOf = (r) => [r.i, g.clock, 0, 0, ...STATE.map((k) => r[k])];
  g.ownSize = 4 + STATE.length;
  g.frame = () => {
    const u = g.phase === 'race' ? clamp(acc / STEP, 0, 1) : 1;
    return {
      ...g.common(), t: g.phase === 'intro' ? round(g.time - TIMES.INTRO - TIMES.COUNT) : round(g.clock - STEP + u * STEP), count: g.phase === 'intro' ? clamp(Math.ceil(TIMES.INTRO + TIMES.COUNT - g.time), 0, 4) : 0, left: g.phase === 'race' && g.left >= 0 ? round(g.left) : -1,
      r: g.runners.map((r) => g.rowOf(r, u)), own: g.phase === 'race' ? g.runners.filter((r) => r.who >= 0 && !r.auto && g.players[r.who].elsewhere).map(g.ownOf) : [], tiles: [], view: g.players.map((_, i) => i),
    };
  };
  // For a friend's computer, which rides its own people on (race-near.js).
  g.restore = (row) => { const r = g.runners[row[0]]; STATE.forEach((k, m) => { r[k] = row[4 + m]; }); r.out = 0; place(r); r.px = r.x; r.py = r.y; r.pz = r.z; return r; };
  g.forward = (r) => stepOne(r, true);
  /** What a rider's phone says right now: 'air', 'wave' (flick now), 'far'. */
  g.moment = (r) => { if (r.air > 0.5) return 'air'; const s = Math.sign(r.vo) || 1, next = [-SEA.wave, SEA.wave].map((w) => (w - r.o) * s).filter((d) => d > -0.4).sort((a, b) => a - b)[0]; const j = sea.rampAt(r.x, r.z + 5); return r.stun <= 0 && (j || (Math.abs(r.vo) > 2.2 && next !== undefined && next / Math.abs(r.vo) < 0.42)) ? 'wave' : 'far'; };
  g.standing = () => [...g.runners].sort((a, b) => b.score - a.score || a.i - b.i);
  g.result = () => {
    if (g.phase !== 'over') return null; const rows = g.standing(), top = rows[0].score, wins = rows.filter((r) => r.score === top).length;
    return { headline: true, title: g.players.length === 1 ? `${g.runners[0].score} points!` : wins > 1 ? 'It’s a tie!' : `${g.racers[rows[0].i].name} wins!`, rows: rows.map((r) => ({ name: g.racers[r.i].name, text: `${r.score} points`, winner: r.score === top, cpu: r.who < 0, color: g.racers[r.i].color })) };
  };
  g.soloScore = () => g.runners[0].score;
  g.stats = () => tallies(g.players, [['Points', (p) => String(g.runners[g.players.indexOf(p)].score)], ['Tricks', (p) => String(got(p, 'tricks'))], ['Best trick', (p) => TRICKS.find((t) => t.points === p.tally?.best)?.name ?? ''], ['Clean in a row', 'row'], ['Perfect landings', (p) => String(got(p, 'perfect'))], ['Splashes', (p) => String(got(p, 'splashes'))]]);
  return g;
}
export { GRACE };
