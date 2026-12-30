// Archery: one target, or three (pure, no DOM). Metres; the target's middle is 0, 0 on its face, y up.
import { clamp, createMatch, gauss, num, round } from './match.js';
import { add, most, got, of, tallies } from '../tally.js';
import { yards } from '../units.js';

export const MODES = [{ id: 'six', name: 'One target' }, { id: 'three', name: 'Three targets' }];
export const FACE = 0.8;                                  // radius of the scoring face
export const LOOK = 1.25;                                 // edge of the phone's aim, in metres on the target
export const FAR = [20, 32, 46];
const EACH = { six: [6, 6, 6, 6, 5, 5, 4, 4], three: [6, 4, 3, 3, 2, 2, 1, 1] };  // arrows for everybody at each distance, by number of players
const IDLE = 32, SLEEPY = 7, LAND = 2.1, INTRO = 1.6;
export const TIMES = { INTRO, LAND };
export const flyTime = (d) => 0.35 + d / 60;
/** How far the wind pushes an arrow, in metres. */
export const drift = (wind, d) => wind * d * 0.0034;

/** 10 in the middle to 1 at the edge, 0 for a miss. */
export function ringAt(x, y) {
  const r = Math.hypot(x, y) / FACE;
  return r > 1 ? 0 : Math.max(1, 10 - Math.floor(r * 10));
}
/** The sight wanders with an unsteady hand, and more after holding for long. */
export function wander(t, steady, held) {
  const a = 0.03 + 0.1 * (1 - clamp(steady, 0, 1)) + 0.02 * clamp(held - 5, 0, 6);
  return [a * (Math.sin(t * 1.5) + 0.4 * Math.sin(t * 3.7 + 1)), a * (Math.cos(t * 1.15 + 1) + 0.4 * Math.sin(t * 2.9))];
}

export function createArchery(options) {
  const g = createMatch({ ...options, mode: options.mode === 'three' ? 'three' : 'six' }, () => ({ score: 0, shot: 0, tens: 0, best: 0, idle: false }));
  const { players, random } = g, n = options.started ?? players.length, each = EACH[g.mode][n - 1], stages = g.mode === 'three' ? 3 : 1, hurry = n > 4 ? 0.7 : 1; // shorter pauses when many wait
  g.total = each * stages; g.stage = 0; g.stuck = []; g.arrow = null; g.aim = null; g.wind = 0; g.last = null; g.note = '';
  g.far = () => (g.mode === 'three' ? FAR[g.stage] : 28);
  const breeze = () => { const most = 2 + 1.6 * g.stage + (g.mode === 'six' ? g.current.shot * 0.35 : 0); g.wind = Math.round((random() * 2 - 1) * most * 10) / 10; };
  const intro = (text = '') => { breeze(); g.aim = null; g.event('turn', text || (players.length > 1 ? `${g.current.name} to shoot` : '')); g.go('intro'); };

  function loose(x, y) {
    const d = g.far();
    g.arrow = { x: clamp(x + drift(g.wind, d), -2.4, 2.4), y: clamp(y, -1.5, 2), T: flyTime(d) };
    g.aim = null; g.current.shot++; g.event('loose', '', g.current.id); g.go('fly');
  }
  function release(msg, when) {
    const draw = clamp(num(msg.draw, 1), 0, 1), s = wander(when, num(msg.steady, 0.5), g.aim ? when - g.aim.from : 0);
    // A string that is not fully back lets the arrow drop.
    loose(clamp(num(msg.x, 0), -1, 1) * LOOK + s[0] + gauss(random) * 0.02, clamp(num(msg.y, 0), -1, 1) * LOOK + s[1] - (1 - draw) ** 1.3 * 1.5 + gauss(random) * 0.02);
  }
  function land() {
    const { x, y } = g.arrow, points = ringAt(x, y), p = g.current;
    g.last = [round(x), round(y), points];
    if (points) g.stuck.push([g.eventId, round(x), round(y), g.turn]);
    if (g.stuck.length > 16) g.stuck.shift();
    p.score += points; if (points === 10) p.tens++;
    add(p, 'arrows'); add(p, 'sum', points); if (points) add(p, 'on'); if (points === 9) add(p, 'nines'); most(p, 'best', points);
    g.note = points === 10 ? 'Bullseye! 10' : points ? `${points} points` : 'Missed the target';
    g.event(points >= 9 ? 'big' : points ? 'stick' : 'miss', g.note, p.id); g.event('feel', points >= 9 ? 'good' : points ? 'hit' : 'bad', p.id);
    g.arrow = null; g.go('land');
  }
  function next() {
    const quota = each * (g.stage + 1), open = (p) => p.shot < quota && (g.here(p) || !players.some(g.here));
    let k = g.turn, found = false;
    for (let i = 0; i < players.length; i++) { k = (k + 1) % players.length; if (open(players[k])) { found = true; break; } }
    if (found) { g.turn = k; return intro(); }
    if (g.stage + 1 >= stages) { g.event('over'); return g.go('over'); }
    g.stage++; g.stuck = [];
    for (const p of players) p.shot = Math.max(p.shot, quota); // somebody who was away does not shoot double
    g.turn = Math.max(0, players.findIndex(g.here));
    intro(`Next target: ${yards(g.far())} yards`);
  }

  /** Somebody new: they shoot from this arrow on. What they missed counts 0. */
  g.join = (p) => { if (g.phase === 'over') return null; if (g.phase !== 'intro') return false; g.add(p).shot = g.current.shot; return true; };
  g.input = (id, msg, lag = 0) => {
    const p = g.current;
    if (!p || p.id !== id || !msg || g.phase !== 'ready') return false;
    p.idle = false;
    if (msg.t === 'aim') {
      if (!msg.on) { if (g.aim) g.event('slack'); g.aim = null; return true; }
      const draw = clamp(num(msg.draw, 0), 0, 1);
      if (!g.aim) g.event('draw');
      g.aim = { from: g.aim?.from ?? g.clock, x: clamp(num(msg.x, 0), -1, 1), y: clamp(num(msg.y, 0), -1, 1), draw, steady: clamp(num(msg.steady, 0.5), 0, 1) };
      g.time = Math.min(g.time, IDLE / 2);
      return true;
    }
    if (msg.t !== 'bow') return false;
    release(msg, g.clock - clamp(num(lag, 0), 0, 0.5));
    return true;
  };
  g.update = (dt) => {
    g.tick(dt);
    if (g.phase === 'intro') { if (g.time >= INTRO * hurry) g.go('ready'); }
    else if (g.phase === 'ready') {
      if (!g.here(g.current) && players.some(g.here)) next();
      else if (g.time > (g.current.idle ? SLEEPY : IDLE)) { g.current.idle = true; loose(gauss(random) * 0.5, gauss(random) * 0.5); }
    } else if (g.phase === 'fly') { if (g.time >= g.arrow.T) land(); }
    else if (g.phase === 'land') { if (g.time >= LAND * hurry) next(); }
  };
  g.soloScore = () => players[0].score;
  g.show = (s) => `${s}`;
  g.stats = () => tallies(players, [['On target', (p) => of(got(p, 'on'), got(p, 'arrows'))], ['Bullseyes', (p) => p.tens], ['Almost bullseyes', 'nines'], ['Best arrow', 'best'], ['Average arrow', (p) => (got(p, 'arrows') ? (got(p, 'sum') / got(p, 'arrows')).toFixed(1) : '')]]);
  g.result = () => (g.phase === 'over' ? g.table((p) => p.score, (p) => `${p.score} points${p.tens ? `, ${p.tens} bullseye${p.tens > 1 ? 's' : ''}` : ''}`, (s) => `${s} of ${g.total * 10} points`) : null);
  g.frame = () => {
    const s = g.aim ? wander(g.clock, g.aim.steady, g.clock - g.aim.from) : null;
    return { ...g.common(), stage: g.stage, far: g.far(), wind: g.wind, score: players.map((p) => p.score), shot: players.map((p) => p.shot), note: g.note, last: g.last, stuck: g.stuck.map((a) => [...a]),
      aim: s ? [round(g.aim.x * LOOK + s[0]), round(g.aim.y * LOOK + s[1]), round(g.aim.draw), round(g.aim.steady)] : null, arrow: g.arrow ? [round(g.arrow.x), round(g.arrow.y), round(clamp(g.time / g.arrow.T, 0, 1))] : null };
  };
  intro();
  return g;
}
