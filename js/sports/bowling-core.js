// Bowling rules and match flow (pure, no DOM). Physics is in bowling-physics.js.
import { createLane, throwBall, stepLane, standing, keepPins, rackPins, PIN_SPOTS, LANE, LANE_STEP, rng } from './bowling-physics.js';
import { add, most, tallies } from '../tally.js';
export { rng };

export const MODES = [{ id: 'full', name: '10 frames' }, { id: 'quick', name: 'Quick 5' }, { id: 'short', name: 'Short game' }];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const sum = (a) => a.reduce((x, y) => x + y, 0);

/**
 * Score card from the pins knocked down per ball. `total` of a frame is null until its bonus balls are known.
 * Also tells what comes next: done, index of the current frame, and whether the next ball meets a full rack.
 */
export function scoreCard(rolls, count = 10) {
  const frames = [];
  let i = 0, total = 0, open = true, done = false, fresh = true, index = 0;
  for (let f = 0; f < count; f++) {
    const last = f === count - 1, at = i, r = rolls.slice(i);
    const strike = r[0] === 10, spare = !strike && r.length > 1 && r[0] + r[1] === 10;
    const size = last ? (strike || spare ? 3 : 2) : strike ? 1 : 2;
    const own = r.slice(0, size); i += own.length;
    const marks = []; let left = 10;
    let full = true;                                  // is this ball thrown at a new rack?
    own.forEach((p) => { marks.push(p === left ? (full ? 'X' : '/') : p ? String(p) : '-'); left -= p; full = left <= 0; if (full) left = 10; });
    const complete = own.length === size, need = strike || spare ? 3 : 2;
    let score = null;
    if (open && complete && rolls.length >= at + need) { total += sum(rolls.slice(at, at + need)); score = total; }
    else open = false;
    frames.push({ rolls: own, marks, total: score });
    if (own.length && !complete) { index = f; fresh = full; }
    if (complete) { index = Math.min(f + 1, count - 1); fresh = true; done = last; }
  }
  return { frames, total, soFar: total + sum(frames.filter((f) => f.total === null).flatMap((f) => f.rolls)), done, index, fresh }; // soFar: with the pins of frames that still wait for their extra balls
}

export const BONUS = 5; // the short game: extra for a strike
/** The short game: one ball a turn at ten new pins, every pin a point. The same shape as scoreCard. */
export function shortCard(rolls, count) {
  let total = 0;
  const frames = Array.from({ length: count }, (_, f) => {
    const p = rolls[f];
    if (p === undefined) return { rolls: [], marks: [], total: null };
    total += p + (p === 10 ? BONUS : 0);
    return { rolls: [p], marks: [p === 10 ? 'X' : p ? String(p) : '-'], total };
  });
  return { frames, total, soFar: total, done: rolls.length >= count, index: Math.min(rolls.length, count - 1), fresh: true };
}
export const cardFor = (mode) => (mode === 'short' ? shortCard : scoreCard);

// Which pins stand next to each other.
const NEAR = { 1: [2, 3], 2: [1, 3, 4, 5], 3: [1, 2, 5, 6], 4: [2, 5, 7, 8], 5: [2, 3, 4, 6, 8, 9], 6: [3, 5, 9, 10], 7: [4, 8], 8: [4, 5, 7, 9], 9: [5, 6, 8, 10], 10: [6, 9] };
/** Head pin down and the rest in at least two separate groups. */
export function isSplit(up) {
  if (up.length < 2 || up.includes(1)) return false;
  const seen = new Set([up[0]]), todo = [up[0]];
  while (todo.length) for (const n of NEAR[todo.pop()]) if (up.includes(n) && !seen.has(n)) { seen.add(n); todo.push(n); }
  return seen.size < up.length;
}

/** Where to start and what to aim at for these pins: a friendly default that buttons can change. */
export function suggestAim(pins) {
  if (pins.length === 10) return { x: 0.1, target: 0.055 };
  let best = { n: -1 };
  for (let t = -0.48; t <= 0.481; t += 0.02) {
    const near = pins.map((p) => Math.abs(p.x - t)).filter((d) => d < 0.15);
    const n = near.length - sum(near);
    if (n > best.n) best = { n, t };
  }
  return { x: clamp(-best.t * 0.3, -0.3, 0.3), target: Math.round(best.t * 100) / 100 };
}

const gauss = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
/** What a beginner's phone sends. */
export const humanShot = (r) => ({ power: clamp(0.7 + 0.15 * gauss(r), 0.2, 1.1), spin: clamp(0.3 * gauss(r), -1, 1), angle: clamp(0.38 * gauss(r), -1, 1) });
/** Computer player: a little steadier than a beginner. */
export const botShot = (g, r) => ({ power: clamp(0.72 + 0.1 * gauss(r), 0.3, 1.1), spin: clamp(0.2 * gauss(r), -1, 1), angle: clamp(0.3 * gauss(r), -1, 1) });

const START = 0.42, INTRO = 1.5, THROW = 0.5, IDLE = 75, GRACE = 3;
export const RESULT = 2.6, PARTY = 1.1; // a strike is celebrated that much longer
/** What happens around the bowler after a strike; never the same one twice in a row. */
export const FUN = ['parade', 'flamingo', 'hop', 'spin'];
export const TIMES = { INTRO, THROW, RESULT };

export function createBowling({ mode = 'full', players, random = Math.random, pinfall = null, guards = false, started = players.length }) {
  const g = {
    frames: mode === 'short' ? (started > 6 ? 3 : 4) : mode === 'quick' ? 5 : 10, mode, phase: 'intro', time: 0, turn: 0, events: [], eventId: 0,
    players: players.map((p) => ({ ...p, connected: p.connected !== false, left: p.handed === 'left', rolls: [], away: 9 })),
    pins: rackPins(), aim: suggestAim(rackPins()), lane: null, shot: null, last: null, fresh: true, rest: 0, guards: Boolean(guards), parties: -1,
  };
  const hurry = players.length > 4 ? 0.7 : 1; // shorter pauses when many wait
  const event = (k, text) => { g.events.push({ id: ++g.eventId, k, text }); if (g.events.length > 6) g.events.shift(); };
  const go = (phase) => { g.phase = phase; g.time = 0; };
  const card = (p) => cardFor(mode)(p.rolls, g.frames);
  Object.defineProperty(g.aim, 'angle', { get: () => Math.atan2(g.aim.target - g.aim.x, LANE.length), enumerable: false, configurable: true });
  const setAim = (a) => { g.aim.x = a.x; g.aim.target = a.target; };
  Object.defineProperty(g, 'current', { get: () => g.players[g.turn] });

  function roll(msg) {
    const power = clamp(num(msg.power, 0.6), 0.15, 1.1), turn = clamp(num(msg.angle, 0), -1, 1), spin = clamp(num(msg.spin, 0), -1, 1);
    // Small wobbles are forgiven, big ones are not.
    const bend = (v) => Math.sign(v) * Math.abs(v) ** 1.35;
    g.shot = { x: g.aim.x, angle: g.aim.angle + bend(turn) * 0.027, speed: 5 + 4 * power, hook: bend(spin) };
    go('throw');
  }

  function score() {
    const p = g.current, before = card(p), had = g.pins.length;
    let left;
    if (pinfall) left = g.pins.slice(0, had - pinfall(had)); else left = keepPins(g.lane);
    const down = had - left.length;
    p.rolls.push(down);
    const after = card(p), marks = after.frames.flatMap((f) => f.marks);
    let row = 0; while (marks[marks.length - 1 - row] === 'X') row++;
    const strike = down === 10 && before.fresh, spare = !strike && !left.length;
    let kind = down ? 'pins' : 'gutter', text = down ? `${down} pin${down > 1 ? 's' : ''}` : g.lane?.gutter ? 'Gutter ball' : 'Missed';
    if (strike) { kind = 'strike'; text = row === 2 ? 'Double!' : row === 3 ? 'Turkey!' : row > 3 ? `${row} in a row!` : 'STRIKE!'; if (mode === 'short') text += ` +${BONUS}`; }
    else if (spare) { kind = 'spare'; text = 'SPARE!'; }
    else if (mode !== 'short' && before.fresh && isSplit(left.map((q) => q.n))) { kind = 'split'; text = `Split! ${left.map((q) => q.n).join(' - ')}`; }
    if (strike || spare || !down || kind === 'split') add(p, strike ? 'strikes' : spare ? 'spares' : !down ? 'gutters' : 'splits');
    add(p, 'pins', down); if (strike) most(p, 'row', row); if (before.fresh) { add(p, 'firsts'); add(p, 'firstPins', down); }
    if (strike) g.parties = g.parties < 0 ? Math.floor(random() * FUN.length) : g.parties + 1;
    g.last = { kind, text, down, up: left.map((q) => q.n), fun: strike ? FUN[g.parties % FUN.length] : '' };
    event(kind, text);
    // A new rack after a strike or spare and for the next player, otherwise the same pins again.
    g.same = !after.done && after.index === before.index;
    g.fresh = !g.same || after.fresh;
    g.next = g.fresh ? rackPins() : left;
    go('result');
  }

  function advance() {
    if (!g.same) {
      let n = g.turn;
      do n = (n + 1) % g.players.length; while (card(g.players[n]).done && n !== g.turn);
      g.turn = n;
      if (card(g.players[n]).done) { event('over', ''); g.pins = rackPins(); g.lane = null; return go('over'); }
    }
    g.pins = g.next; g.lane = null; g.shot = null; g.last = null;
    setAim(suggestAim(g.pins));
    go('intro');
  }

  /** Somebody new: they bowl from this frame on. What they missed counts 0. */
  g.join = (p) => {
    if (g.phase === 'over') return null;
    if (g.phase !== 'intro') return false;
    const missed = card(g.current).index;
    g.players.push({ ...p, connected: true, left: p.handed === 'left', rolls: Array(missed * (mode === 'short' ? 1 : 2)).fill(0), away: 0 });
    g.joined = true;
    return true;
  };
  g.input = (id, msg) => {
    const p = g.current;
    if (!p || p.id !== id || g.phase !== 'ready' || !msg) return false;
    if (msg.t === 'bowl') { roll(msg); return true; }
    if (msg.t !== 'button') return false;
    const step = { left: ['x', -0.05], right: ['x', 0.05], aimLeft: ['target', -0.035], aimRight: ['target', 0.035] }[msg.id];
    if (!step) return false;
    const lim = step[0] === 'x' ? START : 0.56;
    g.aim[step[0]] = clamp(Math.round((g.aim[step[0]] + step[1]) * 1000) / 1000, -lim, lim);
    g.time = Math.min(g.time, IDLE / 2);
    return true;
  };

  g.update = (dt, { fast = false } = {}) => {
    dt = clamp(num(dt, 0), 0, 0.1);
    g.time += dt;
    for (const p of g.players) p.away = p.connected ? 0 : p.away + dt;
    const p = g.current;
    if (g.phase === 'intro') { if (g.time >= INTRO * hurry) go('ready'); }
    else if (g.phase === 'ready') {
      if (p.away > GRACE && g.time > 0.8 || g.time > IDLE) roll(botShot(g, random));
    } else if (g.phase === 'throw') {
      if (g.time >= THROW) {
        g.lane = createLane(Math.floor(random() * 4294967296), g.pins, g.guards);
        throwBall(g.lane, g.shot); g.rest = 0; event('release'); go('roll');
      }
    } else if (g.phase === 'roll') {
      if (pinfall) return score();
      g.rest += fast ? 99 : dt;
      while (g.rest >= LANE_STEP && !g.lane.done) { stepLane(g.lane); g.rest -= LANE_STEP; }
      for (const e of g.lane.events.splice(0, 40).filter((e, i, a) => a.indexOf(e) === i)) event(e);
      if (g.lane.done) score();
    } else if (g.phase === 'result') { if (g.time >= (RESULT + (g.last?.fun ? PARTY : 0)) * hurry) advance(); }
  };

  g.setHanded = (id, handed) => { const p = g.players.find((q) => q.id === id); if (p) p.left = handed === 'left'; };
  g.setConnected = (id, on) => { const p = g.players.find((q) => q.id === id); if (p) { if (p.connected && !on) p.away = 0; p.connected = !!on; } };

  /** Everything a screen needs to draw, as compact plain data. */
  g.frame = () => {
    const r = (v) => Math.round(v * 1000) / 1000 || 0, l = g.lane;
    return {
      ph: g.phase, t: r(g.time), turn: g.turn, aim: [r(g.aim.x), r(g.aim.target)],
      ball: l ? [...l.ball.p.map(r), r(l.ball.roll), l.ball.gone ? 1 : 0] : null, hook: g.shot ? r(g.shot.hook) : 0, hit: l?.hitAt ? 1 : 0,
      pins: l ? l.pins.filter((p) => !p.gone).map((p) => [p.n, ...p.p.map(r), ...p.q.map(r)]) : g.pins.map((p) => [p.n, r(p.x), 0.148, r(p.z), 0, 0, 0, 1]),
      up: g.last ? g.last.up : [], last: g.last ? [g.last.kind, g.last.text, g.last.fun] : null, guards: g.guards ? 1 : 0, fresh: g.fresh ? 1 : 0, rolls: g.players.map((p) => p.rolls.slice()),
      on: g.players.map((p) => (p.connected ? 1 : 0)), ev: g.events.map((e) => [e.id, e.k, e.text || '']),
    };
  };

  g.stats = () => tallies(g.players, [['Strikes', 'strikes'], ['Spares', 'spares'], ['Strikes in a row', 'row'], ['Pins down', 'pins'], ['First ball average', (p) => (p.tally?.firsts ? (p.tally.firstPins / p.tally.firsts).toFixed(1) : '')], ['Splits', 'splits'], ['Balls that missed', 'gutters']]);
  g.result = () => {
    if (g.phase !== 'over') return null;
    const totals = g.players.map((p) => card(p).total), best = Math.max(...totals), wins = totals.filter((t) => t === best).length;
    return {
      title: g.players.length === 1 ? `${best} points` : wins > 1 ? 'It’s a tie!' : `${g.players[totals.indexOf(best)].name} wins!`,
      rows: g.players.map((p, i) => ({ name: p.name, text: `${totals[i]} points`, winner: totals[i] === best })).sort((a, b) => parseInt(b.text) - parseInt(a.text)),
    };
  };
  g.card = card;
  return g;
}
export { PIN_SPOTS, LANE };
