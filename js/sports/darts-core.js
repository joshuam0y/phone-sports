// Darts: party targets, high score and 301 (101 for a crowd) (pure, no DOM). The board's scoring edge is at radius 1, y up.
import { clamp, createMatch, gauss, num, round } from './match.js';
import { add, of, tallies } from '../tally.js';

export const MODES = [{ id: 'party', name: 'Party targets' }, { id: 'high', name: 'High score' }, { id: '301', name: '301' }];
export const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
// A little kinder than a real board: the rings that matter are wider.
export const RING = { bull: 0.06, outer: 0.135, treble: [0.545, 0.645], double: [0.905, 1] };
export const LOOK = 1.2;                                 // how far the edge of the phone's aim reaches
export const POWER = { best: 0.62, slack: 0.36 };
const ROUNDS = { 301: [12, 9, 7, 5, 5, 5, 4, 4], high: [5, 5, 4, 3, 3, 3, 3, 3], party: [6, 4, 3, 2, 2, 2, 2, 2] }; // most rounds, by number of players
const IDLE = 30, SLEEPY = 7, FLY = 0.32, STICK = 1.05, COLLECT = 1.7;
export const TIMES = { FLY, STICK, COLLECT };

// ---------- party targets ----------
// A target is [id, look, x, y, radius, points]. Looks: 0 to 3 balloons worth 10, 20, 30 and 50, 4 a duck, 5 the big round target.
export const PARTY = [{ name: 'Pop the balloons' }, { name: 'The target slides' }, { name: 'Duck parade' }, { name: 'Balloons away! They rise' }];
export const HAT = 30, WORTH = [10, 20, 30, 50], NEAR = 0.05; // three hits in one turn; a dart this close to the edge still counts
const wrap = (v, m) => ((v % m) + m) % m;
/** The targets of a stage at a moment. mix: a number that shuffles them, the same for everybody in a round. fast: later laps are quicker. */
export function targetsAt(stage, t, mix = 0, fast = 1) {
  const a = t * fast, any = (i) => wrap(Math.sin((i + 1) * 12.9898 + mix * 78.233) * 43758.5453, 1);
  if (stage === 1) return [[0, 5, round(Math.sin(a * 0.9 + mix) * 0.62), round(Math.sin(a * 0.5) * 0.12), 0.46, 50]];
  if (stage === 2) return Array.from({ length: 9 }, (_, i) => { const row = Math.floor(i / 3), way = row % 2 ? -1 : 1; return [i, 4, round(way * (wrap(i % 3 * 0.95 + a * (0.3 + row * 0.09) + any(row), 2.85) - 1.425)), [-0.62, 0.02, 0.66][row], 0.17, [10, 20, 30][row]]; });
  if (stage === 3) return Array.from({ length: 8 }, (_, i) => { const look = i === 7 ? 3 : i % 3; return [i, look, round(-0.98 + i * 0.28 + Math.sin(a * 1.1 + i) * 0.05), round(wrap(any(i) * 2.9 + a * (0.26 + look * 0.05), 2.9) - 1.45), [0.2, 0.18, 0.16, 0.14][look], WORTH[look]]; });
  // Seven balloons round the golden one, bobbing gently.
  return Array.from({ length: 8 }, (_, i) => { const look = i === 7 ? 3 : i % 3, q = (i / 7 + mix) * Math.PI * 2, far = i === 7 ? 0 : 0.76; return [i, look, round(Math.sin(q) * far + Math.sin(a * 0.9 + i * 2) * 0.06), round(Math.cos(q) * far + Math.sin(a * 1.3 + i) * 0.05), [0.23, 0.2, 0.18, 0.15][look], WORTH[look]]; });
}
/** The target under a dart, or null. The big one pays by ring. */
export function strike(list, x, y) {
  let hit = null, best = NEAR;
  for (const q of list) { const off = Math.hypot(x - q[2], y - q[3]) - q[4]; if (off < best) { best = off; hit = q; } }
  if (!hit) return null;
  const r = Math.hypot(x - hit[2], y - hit[3]) / hit[4];
  return { id: hit[0], look: hit[1], points: hit[1] === 5 ? (r < 0.27 ? 50 : r < 0.62 ? 30 : 10) : hit[5] };
}

/** What a dart at x, y is worth. */
export function scoreAt(x, y) {
  const r = Math.hypot(x, y);
  if (r <= RING.bull) return { points: 50, n: 25, times: 2, text: 'Bullseye!' };
  if (r <= RING.outer) return { points: 25, n: 25, times: 1, text: '25' };
  if (r > RING.double[1]) return { points: 0, n: 0, times: 0, text: 'Off the board' };
  const turn = Math.atan2(x, y) / (Math.PI / 10), n = ORDER[((Math.round(turn) % 20) + 20) % 20];
  const times = r >= RING.double[0] ? 2 : r >= RING.treble[0] && r <= RING.treble[1] ? 3 : 1;
  return { points: n * times, n, times, text: `${times === 3 ? 'Triple ' : times === 2 ? 'Double ' : ''}${n}` };
}
/** The hand is never quite still, and tires when it waits. */
export function sway(t, held) {
  const a = 0.02 + 0.008 * clamp(held - 5, 0, 8);
  return [a * (Math.sin(t * 1.7) + 0.5 * Math.sin(t * 3.1 + 1)), a * (Math.cos(t * 1.3 + 2) + 0.5 * Math.sin(t * 2.7))];
}

export function createDarts(options) {
  const g = createMatch({ ...options, mode: MODES.some((m) => m.id === options.mode) ? options.mode : 'party' }, () => ({ score: 0, hits: 0, thrown: 0, best: 0, idle: false, turns: 0 }));
  const down = g.mode === '301', party = g.mode === 'party', { players, random } = g, n = options.started ?? players.length, hurry = players.length > 4 ? 0.7 : 1; // shorter pauses when many wait
  g.from = !down ? 0 : n > 4 ? 101 : 301; g.each = n > 5 ? 2 : 3; // a crowd starts lower, so somebody can finish, and throws fewer darts a turn
  for (const p of players) p.score = g.from;
  g.rounds = ROUNDS[g.mode][n - 1] ?? 1; g.round = 1; g.lowIsBest = down;
  g.stuck = []; g.dart = null; g.aim = null; g.start = players[0].score; g.taken = 0; g.note = '';
  // Balloons first, then the other stages in any order, and round again but quicker.
  g.plan = [0, ...[1, 2, 3].map((v) => [random(), v]).sort((a, b) => a[0] - b[0]).map((v) => v[1])]; g.gone = []; g.mix = random(); g.lucky = 0;
  g.stage = () => (party ? g.plan[(g.round - 1) % 4] : 0);
  g.goals = (t = g.clock) => (party ? targetsAt(g.stage(), t, g.mix, g.round > 4 ? 1.35 : 1).filter((q) => !g.gone.includes(q[0])) : []);
  const fresh = () => { g.mix = random(); if (g.mode === 'high') g.lucky = ORDER[Math.floor(random() * 20) % 20]; };
  const news = () => (party ? PARTY[g.stage()].name : g.lucky ? `Lucky ${g.lucky} counts double` : '');
  const intro = () => { g.gone = []; g.stuck = []; g.taken = 0; g.start = g.current.score; g.aim = null; g.note = ''; { const lead = players.length > 1 || g.round === 1 ? `${g.current.name} to throw` : '', more = g.round !== g.told ? news() : ''; g.told = g.round; g.event('turn', [lead, more].filter(Boolean).join('. ')); } g.go('intro'); };

  function fly(x, y, when = g.clock) {
    g.dart = { x: clamp(x, -1.7, 1.7), y: clamp(y, -1.7, 1.7) };
    if (party) { // what was under the ring at the flick is what gets hit, wherever it has gone meanwhile
      const s = g.dart.hit = strike(g.goals(when), g.dart.x, g.dart.y);
      if (s) { const at = (t) => g.goals(t).find((q) => q[0] === s.id), a = at(when), b = at(g.clock + FLY); if (Math.abs(b[2] - a[2]) + Math.abs(b[3] - a[3]) < 1) { g.dart.x += b[2] - a[2]; g.dart.y += b[3] - a[3]; } }
    }
    g.aim = null; g.current.thrown++; g.event('throw', '', g.current.id); g.go('fly');
  }
  let fault = ''; // what the strength of the flick did, for a tip
  function toss(msg, when) {
    const p = clamp(num(msg.power, POWER.best), 0, 1.1), off = p - POWER.best, s = sway(when, g.aim ? when - g.aim.from : 0);
    // Too soft drops low, too hard sails high; anything near a normal flick goes where it was aimed.
    const drift = Math.sign(off) * Math.max(0, Math.abs(off) - POWER.slack) * 0.4;
    fault = drift > 0.08 ? 'Too hard: it flew high' : drift < -0.08 ? 'A bit harder next time' : '';
    fly(clamp(num(msg.x, 0), -1, 1) * LOOK + s[0] + gauss(random) * 0.016, clamp(num(msg.y, 0), -1, 1) * LOOK + s[1] + drift + gauss(random) * 0.016, when);
  }

  function land() {
    const { x, y } = g.dart, p = g.current, s = party ? pop(g.dart.hit) : scoreAt(x, y);
    if (g.lucky && s.n === g.lucky && s.times) { s.points *= 2; s.text = `Lucky ${s.text}! ${s.points}`; }
    const big = s.ride ? g.goals()[0] : null, need = p.score; // a dart in the big target rides along with it
    g.stuck.push([g.stuck.length, round(x - (big ? big[2] : 0)), round(y - (big ? big[3] : 0)), big ? 1 : 0]); g.dart = null;
    let hat = false, kind = s.points >= 40 ? 'big' : s.points ? 'stick' : 'off', text = s.text;
    if (down) {
      const rest = p.score - s.points;
      if (rest < 0) { p.score = g.start; g.taken = 0; g.done = true; kind = 'bust'; text = 'Bust! Too many'; }
      else { p.score = rest; g.taken += s.points; if (rest === 0) { g.won = true; g.done = true; kind = 'out'; text = `${p.name} is out!`; } }
    } else { p.score += s.points; g.taken += s.points; }
    if (g.stuck.length >= g.each) g.done = true;
    if (s.points) p.hits++;
    if (s.text.startsWith('Bullseye')) add(p, 'bull'); if (kind === 'bust') add(p, 'bust'); if (s.times === 3) add(p, 'treble'); if (/^(Quack|Golden)/.test(s.text)) add(p, 'special');
    const tip = s.points && kind !== 'bust' ? '' : fault || (kind === 'bust' ? `Too many: you needed ${need}` : party ? 'So close! Wait until the ring is on it' : 'Keep the ring on the board'); fault = '';
    if (party && g.done && g.gone.length + (g.stage() === 1 ? g.stuck.filter((d) => d[3]).length : 0) === g.each) { p.score += HAT; g.taken += HAT; add(p, 'hat'); hat = true; }
    g.note = hat ? `${g.each === 3 ? 'Three hits' : 'Both hit'}! +${HAT}` : text;
    g.event(kind, text, p.id); g.event('feel', kind === 'big' || kind === 'out' ? 'good' : s.points && kind !== 'bust' ? `hit|${text}` : `bad|${tip}`, p.id);
    if (hat) g.event('ton', g.note, p.id);
    g.go('stick');
  }

  /** Party: the target that was hit. The big one stays, the others are gone for this turn. */
  function pop(hit) {
    if (!hit) return { points: 0, text: 'Missed' };
    if (hit.look !== 5) { g.gone.push(hit.id); g.popped = [hit.look, hit.points]; }
    return { points: hit.points, ride: hit.look === 5, text: hit.look === 5 ? (hit.points === 50 ? 'Bullseye! +50' : `+${hit.points}`) : hit.look === 4 ? `Quack! +${hit.points}` : hit.look === 3 ? 'Golden balloon! +50' : `Pop! +${hit.points}` };
  }

  function after() {
    if (!g.done) return g.go('ready');
    g.done = false;
    const p = g.current; p.turns++; p.best = Math.max(p.best, g.taken);
    if (g.taken >= 100 && !g.won && !party) g.event('ton', `${g.taken}! What a turn`, p.id);
    g.go('collect');
  }
  function next() {
    if (g.won) { g.event('over'); return g.go('over'); }
    let k = g.turn, laps = 0;
    do { if (++k >= players.length) { k = 0; laps++; } } while (laps < 2 && !g.here(players[k]) && players.some(g.here));
    g.turn = k; g.round += laps ? 1 : 0; if (laps) fresh();
    if (g.round > g.rounds) { g.round = g.rounds; g.event('over'); return g.go('over'); }
    intro();
  }

  /** Somebody new: they throw in this round, after the others. */
  g.join = (p) => { if (g.phase === 'over') return null; if (g.phase !== 'intro') return false; g.add(p).score = g.from; return true; };
  g.input = (id, msg, lag = 0) => {
    const p = g.current;
    if (!p || p.id !== id || !msg || (g.phase !== 'ready' && !(g.phase === 'stick' && msg.t === 'aim'))) return false;
    p.idle = false;
    if (msg.t === 'aim') {
      if (!msg.on) { g.aim = null; return true; }
      const x = clamp(num(msg.x, 0), -1, 1), y = clamp(num(msg.y, 0), -1, 1);
      g.aim = { from: g.aim?.from ?? g.clock, x, y, sx: g.aim?.sx ?? x, sy: g.aim?.sy ?? y }; // sx, sy: what is drawn, gliding between messages
      g.time = Math.min(g.time, IDLE / 2);
      return true;
    }
    if (msg.t !== 'dart') return false;
    toss(msg, g.clock - clamp(num(lag, 0), 0, 0.5));
    return true;
  };
  g.update = (dt) => {
    dt = g.tick(dt);
    if (g.aim) { const k = 1 - Math.exp(-dt * 26); g.aim.sx += (g.aim.x - g.aim.sx) * k; g.aim.sy += (g.aim.y - g.aim.sy) * k; }
    if (g.phase === 'intro') { if (g.time > (party ? 1.3 : 1.5) * hurry) g.go('ready'); }
    else if (g.phase === 'ready') {
      if (!g.here(g.current) && players.some(g.here)) { g.done = false; g.go('collect'); }
      else if (g.time > (g.current.idle ? SLEEPY : party ? IDLE * 0.6 : IDLE)) { g.current.idle = true; fly(gauss(random) * 0.45, gauss(random) * 0.45); }
    } else if (g.phase === 'fly') { if (g.time >= FLY) land(); }
    else if (g.phase === 'stick') { if (g.time >= (party ? 0.8 : STICK) * hurry) after(); }
    else if (g.phase === 'collect') { if (g.time >= (party ? 1.35 : COLLECT) * hurry) next(); }
  };
  // 301 alone: fewest darts, and what is left counts heavily for somebody who did not finish.
  g.soloScore = () => (down ? players[0].thrown + players[0].score * 1000 : players[0].score);
  g.show = (s) => (down ? (s >= 1000 ? `${Math.floor(s / 1000)} left` : `${s} darts`) : `${s}`);
  g.stats = () => tallies(players, [['Hits', (p) => of(p.hits, p.thrown)], ['Best turn', (p) => p.best], ['Bullseyes', 'bull'], ['Triples', 'treble'], ['Ducks and gold', 'special'], ['All hit in a turn', 'hat'], ['Busts', 'bust']]);
  g.result = () => (g.phase !== 'over' ? null : down
    ? g.table((p) => p.score, (p) => (p.score ? `${p.score} left` : `out in ${p.thrown} darts`), () => (players[0].score ? `${players[0].score} left` : `Out in ${players[0].thrown} darts`))
    : g.table((p) => p.score, (p) => (party ? `${p.score} points, ${p.hits} of ${p.thrown} hit` : `${p.score} points, best turn ${p.best}`), (s) => `${s} points`));
  g.frame = () => {
    const s = g.aim ? sway(g.clock, g.clock - g.aim.from) : null;
    return { ...g.common(), round: g.round, score: players.map((p) => p.score), taken: g.taken, stage: g.stage(), lucky: g.lucky, goal: g.goals(), note: g.note, stuck: g.stuck.map((d) => [...d]),
      aim: g.aim && s ? [round(g.aim.sx * LOOK + s[0]), round(g.aim.sy * LOOK + s[1])] : null, dart: g.dart ? [round(g.dart.x), round(g.dart.y)] : null };
  };
  fresh(); intro();
  return g;
}
