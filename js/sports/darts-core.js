// Darts: 301 (101 for a crowd) and high score (pure, no DOM). The board's scoring edge is at radius 1, y up.
import { clamp, createMatch, gauss, num, round } from './match.js';

export const MODES = [{ id: 'high', name: 'High score' }, { id: '301', name: '301' }];
export const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
// A little kinder than a real board: the rings that matter are wider.
export const RING = { bull: 0.06, outer: 0.135, treble: [0.545, 0.645], double: [0.905, 1] };
export const LOOK = 1.2;                                 // how far the edge of the phone's aim reaches
export const POWER = { best: 0.62, slack: 0.3 };
const ROUNDS = { 301: [12, 9, 7, 5, 5, 5, 4, 4], high: [5, 5, 4, 3, 3, 3, 3, 3] }; // most rounds, by number of players
const IDLE = 30, SLEEPY = 7, FLY = 0.32, STICK = 1.05, COLLECT = 1.7;
export const TIMES = { FLY, STICK, COLLECT };

/** What a dart at x, y is worth. */
export function scoreAt(x, y) {
  const r = Math.hypot(x, y);
  if (r <= RING.bull) return { points: 50, n: 25, times: 2, text: 'Bullseye!' };
  if (r <= RING.outer) return { points: 25, n: 25, times: 1, text: '25' };
  if (r > RING.double[1]) return { points: 0, n: 0, times: 0, text: 'Off the board' };
  const turn = Math.atan2(x, y) / (Math.PI / 10), n = ORDER[((Math.round(turn) % 20) + 20) % 20];
  const times = r >= RING.double[0] ? 2 : r >= RING.treble[0] && r <= RING.treble[1] ? 3 : 1;
  return { points: n * times, n, times, text: `${times === 3 ? 'Treble ' : times === 2 ? 'Double ' : ''}${n}` };
}
/** The hand is never quite still, and tires when it waits. */
export function sway(t, held) {
  const a = 0.035 + 0.012 * clamp(held - 4, 0, 8);
  return [a * (Math.sin(t * 1.7) + 0.5 * Math.sin(t * 3.1 + 1)), a * (Math.cos(t * 1.3 + 2) + 0.5 * Math.sin(t * 2.7))];
}

export function createDarts(options) {
  const g = createMatch({ ...options, mode: options.mode === 'high' ? 'high' : '301' }, () => ({ score: 0, thrown: 0, best: 0, idle: false, turns: 0 }));
  const down = g.mode === '301', { players, random } = g, hurry = players.length > 4 ? 0.7 : 1; // shorter pauses when many wait
  g.from = !down ? 0 : players.length > 4 ? 101 : 301; g.each = players.length > 5 ? 2 : 3; // a crowd starts lower, so somebody can finish, and throws fewer darts a turn
  for (const p of players) p.score = g.from;
  g.rounds = ROUNDS[g.mode][players.length - 1]; g.round = 1; g.lowIsBest = down;
  g.stuck = []; g.dart = null; g.aim = null; g.start = players[0].score; g.taken = 0; g.note = '';
  const intro = () => { g.stuck = []; g.taken = 0; g.start = g.current.score; g.aim = null; g.note = ''; g.event('turn', players.length > 1 || g.round === 1 ? `${g.current.name} to throw` : ''); g.go('intro'); };

  function fly(x, y) {
    g.dart = { x: clamp(x, -1.7, 1.7), y: clamp(y, -1.7, 1.7) };
    g.aim = null; g.current.thrown++; g.event('throw', '', g.current.id); g.go('fly');
  }
  function toss(msg, when) {
    const p = clamp(num(msg.power, POWER.best), 0, 1.1), off = p - POWER.best, s = sway(when, g.aim ? when - g.aim.from : 0);
    // Too soft drops low, too hard sails high; anything near a normal flick goes where it was aimed.
    const drift = Math.sign(off) * Math.max(0, Math.abs(off) - POWER.slack) * 0.7;
    fly(clamp(num(msg.x, 0), -1, 1) * LOOK + s[0] + gauss(random) * 0.022, clamp(num(msg.y, 0), -1, 1) * LOOK + s[1] + drift + gauss(random) * 0.022);
  }

  function land() {
    const { x, y } = g.dart, s = scoreAt(x, y), p = g.current;
    g.stuck.push([g.stuck.length, round(x), round(y)]); g.dart = null;
    let kind = s.points >= 40 ? 'big' : s.points ? 'stick' : 'off', text = s.text;
    if (down) {
      const rest = p.score - s.points;
      if (rest < 0) { p.score = g.start; g.taken = 0; g.done = true; kind = 'bust'; text = 'Bust! Too many'; }
      else { p.score = rest; g.taken += s.points; if (rest === 0) { g.won = true; g.done = true; kind = 'out'; text = `${p.name} is out!`; } }
    } else { p.score += s.points; g.taken += s.points; }
    if (g.stuck.length >= g.each) g.done = true;
    g.note = text;
    g.event(kind, text, p.id); g.event('feel', kind === 'big' || kind === 'out' ? 'good' : s.points && kind !== 'bust' ? 'hit' : 'bad', p.id);
    g.go('stick');
  }

  function after() {
    if (!g.done) return g.go('ready');
    g.done = false;
    const p = g.current; p.turns++; p.best = Math.max(p.best, g.taken);
    if (g.taken >= 100 && !g.won) g.event('ton', `${g.taken}! What a turn`, p.id);
    g.go('collect');
  }
  function next() {
    if (g.won) { g.event('over'); return g.go('over'); }
    let k = g.turn, laps = 0;
    do { if (++k >= players.length) { k = 0; laps++; } } while (laps < 2 && !g.here(players[k]) && players.some(g.here));
    g.turn = k; g.round += laps ? 1 : 0;
    if (g.round > g.rounds) { g.round = g.rounds; g.event('over'); return g.go('over'); }
    intro();
  }

  g.input = (id, msg, lag = 0) => {
    const p = g.current;
    if (!p || p.id !== id || !msg || (g.phase !== 'ready' && !(g.phase === 'stick' && msg.t === 'aim'))) return false;
    p.idle = false;
    if (msg.t === 'aim') {
      if (!msg.on) { g.aim = null; return true; }
      g.aim = { from: g.aim?.from ?? g.clock, x: clamp(num(msg.x, 0), -1, 1), y: clamp(num(msg.y, 0), -1, 1) };
      g.time = Math.min(g.time, IDLE / 2);
      return true;
    }
    if (msg.t !== 'dart') return false;
    toss(msg, g.clock - clamp(num(lag, 0), 0, 0.3));
    return true;
  };
  g.update = (dt) => {
    g.tick(dt);
    if (g.phase === 'intro') { if (g.time > 1.5 * hurry) g.go('ready'); }
    else if (g.phase === 'ready') {
      if (!g.here(g.current) && players.some(g.here)) { g.done = false; g.go('collect'); }
      else if (g.time > (g.current.idle ? SLEEPY : IDLE)) { g.current.idle = true; fly(gauss(random) * 0.45, gauss(random) * 0.45); }
    } else if (g.phase === 'fly') { if (g.time >= FLY) land(); }
    else if (g.phase === 'stick') { if (g.time >= STICK * hurry) after(); }
    else if (g.phase === 'collect') { if (g.time >= COLLECT * hurry) next(); }
  };
  // 301 alone: fewest darts, and what is left counts heavily for somebody who did not finish.
  g.soloScore = () => (down ? players[0].thrown + players[0].score * 1000 : players[0].score);
  g.show = (s) => (down ? (s >= 1000 ? `${Math.floor(s / 1000)} left` : `${s} darts`) : `${s}`);
  g.result = () => (g.phase !== 'over' ? null : down
    ? g.table((p) => p.score, (p) => (p.score ? `${p.score} left` : `out in ${p.thrown} darts`), () => (players[0].score ? `${players[0].score} left` : `Out in ${players[0].thrown} darts`))
    : g.table((p) => p.score, (p) => `${p.score}, best turn ${p.best}`, (s) => `${s} points`));
  g.frame = () => {
    const s = g.aim ? sway(g.clock, g.clock - g.aim.from) : null;
    return { ...g.common(), round: g.round, score: players.map((p) => p.score), taken: g.taken, note: g.note, stuck: g.stuck.map((d) => [...d]),
      aim: g.aim && s ? [round(g.aim.x * LOOK + s[0]), round(g.aim.y * LOOK + s[1])] : null, dart: g.dart ? [round(g.dart.x), round(g.dart.y)] : null };
  };
  intro();
  return g;
}
