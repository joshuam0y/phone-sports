// "Try it" before a game: one move at a time, felt by the very detector the game uses, so what works here works there.
// Pure: no DOM, no clock of its own. try-sheet.js shows it on the phone, ready-card.js on the big screen. test/try-moves.test.js checks it.
import { createDetector } from './motion-more.js';
import { SwingDetector } from './swing.js';
import { LESSONS } from './lessons.js';
import { sportById } from './catalog.js';

const is = (t) => (e) => e?.t === t && !e.setup;
const kind = (t, k) => (e) => e?.t === t && e.kind === k;
const HIT = ['racket', 2, 3, 4, 5, 6], SCOOP = ['volley', 0, 1, 2, 3], SMASH = ['volley', 10, 11, 12, 13, 14], LEAP = ['volley', 8, 9, 10, 11];

/**
 * detect, stroke: what the game listens with. say: the big words. to: "Ethan: try the ...". soft, wrong: what to change, six words at most.
 * event: the one that counts, `times` of it. leap: a flick up counts. now(detector): true while it is held right, for `ms`.
 * pad: 'hold', 'tap' or 'slide', for the thumb. clip: a lesson and its frames, for the moving player.
 */
export const MOVES = {
  golf: { detect: 'golf', club: 'driver', say: 'Hold still, then swing', to: 'the swing', soft: 'Swing down faster', wrong: 'Hold still first, then swing', clip: ['golf', 2, 3, 4, 5, 6] },
  putt: { detect: 'golf', club: 'putter', say: 'Hold still, then a small swing', to: 'the putt', soft: 'A bit faster', wrong: 'Hold still first, then swing', clip: ['golf', 2, 3, 4, 5, 6] },
  hit: { detect: 'racket', event: is('racket'), say: 'Swing: hit', to: 'the hit', soft: 'Swing faster', wrong: 'Swing across', clip: HIT },
  serveOver: { detect: 'racket', stroke: 'over', event: is('racket'), say: 'Swing down: serve', to: 'the serve', soft: 'Swing down faster', wrong: 'Start high, swing down', clip: SMASH },
  serveUnder: { detect: 'racket', stroke: 'under', event: is('racket'), say: 'Swing up from low: serve', to: 'the serve', soft: 'Swing up faster', wrong: 'Start low, swing up', clip: SCOOP },
  serveVolley: { detect: 'racket', stroke: 'serve', event: is('racket'), say: 'Swing down: serve', to: 'the serve', soft: 'Swing down faster', wrong: 'Start high, swing down', clip: SMASH },
  jump: { detect: 'racket', leap: true, say: 'Flick up: jump', to: 'the jump', soft: 'Flick up faster', wrong: 'Only up, no swing', clip: LEAP },
  spike: { detect: 'racket', stroke: 'over', event: is('racket'), say: 'Swing: hit', to: 'the hit', soft: 'Swing down faster', wrong: 'Start high, swing down', clip: SMASH },
  bat: { detect: 'bat', event: is('bat'), say: 'Swing the bat', to: 'the bat', soft: 'Swing faster, right across', wrong: 'Swing right across', clip: ['bat', 2, 3, 4, 5, 6] },
  pitch: { detect: 'throw', event: is('throw'), say: 'Throw forward: pitch', to: 'the pitch', soft: 'Throw with a faster flick', wrong: 'Arm back, then flick forward', clip: ['throw', 3, 4, 5, 6, 7, 8] },
  bowl: { detect: 'bowl', pad: 'hold', event: is('bowl'), say: 'Hold, swing, let go', to: 'the roll', soft: 'Swing, then let go', wrong: 'Hold the button first', clip: ['bowl', 1, 2, 3, 4, 5, 6] },
  jumpShot: { detect: 'shoot', leap: true, say: 'Flick up: jump', to: 'the jump', soft: 'Flick up faster', wrong: 'Only up, not forward', clip: ['shoot', 1, 2, 3] },
  shoot: { detect: 'shoot', event: is('shoot'), say: 'Flick forward: shoot', to: 'the shot', soft: 'Flick forward faster', wrong: 'Flick forward at the top', clip: ['shoot', 3, 4, 5, 6] },
  pump: { detect: 'hoops', event: kind('hoops', 'pump'), times: 3, say: 'Pump down: run', to: 'the dribble', soft: 'Pump faster', wrong: 'Up and down, like a dribble', clip: ['hoops', 0, 1, 2, 3, 4, 5, 6] },
  hoopsShoot: { detect: 'hoops', event: (e) => e?.t === 'shoot' || kind('hoops', 'shoot')(e), say: 'Flick up, then forward: shoot', to: 'the shot', soft: 'Flick faster', wrong: 'Up first, then forward', clip: ['hoops', 10, 11, 12, 13, 14] },
  steal: { detect: 'hoops', event: kind('hoops', 'swipe'), say: 'Swipe sideways: steal', to: 'the steal', soft: 'Swipe faster', wrong: 'Sideways, not down', clip: ['hoops', 7, 8, 9] },
  dart: { detect: 'dart', pad: 'hold', event: is('dart'), say: 'Hold, flick, let go', to: 'the throw', soft: 'Flick, then lift your thumb', wrong: 'Hold the button first', clip: ['dart', 4, 5, 6, 7] },
  bow: { detect: 'bow', pad: 'hold', event: is('bow'), say: 'Hold, aim, let go', to: 'the shot', soft: 'Hold a little longer', wrong: 'Hold the button first', still: true, clip: ['bow', 1, 2, 5, 6, 7] },
  punch: { detect: 'box', event: is('box'), say: 'Punch', to: 'the punch', soft: 'Punch faster', wrong: 'Straight out from your chest', clip: ['box', 2, 3, 4] },
  guard: { detect: 'box', now: (d) => d.guard, ms: 500, say: 'Hold it still: guard', to: 'the guard', soft: 'Stand the phone up, keep still', clip: ['box', 1, 2] },
  slash: { detect: 'sword', event: is('sword'), say: 'Swing: slash', to: 'the slash', soft: 'Swing faster', wrong: 'One quick swing', clip: ['sword', 1, 2, 3, 4] },
  block: { detect: 'sword', now: (d) => d.blade.on, ms: 300, say: 'Hold it across, still: block', to: 'the block', soft: 'Lay it sideways, keep still', clip: ['sword', 7, 8, 9] },
  left: { detect: 'steer', now: (d) => d.steer < -0.35, ms: 250, say: 'Tilt left', to: 'the left turn', soft: 'Tilt more to the left', clip: ['steer', 1, 4, 5] },
  right: { detect: 'steer', now: (d) => d.steer > 0.35, ms: 250, say: 'Tilt right', to: 'the right turn', soft: 'Tilt more to the right', clip: ['steer', 1, 2, 3] },
  pin: { detect: 'hunt', pad: 'tap', say: 'Point at the big screen, then tap', to: 'the pin', soft: 'Tap anywhere on your phone', clip: ['point', 2, 3, 4, 5] },
  hunt: { detect: 'hunt', pad: 'tap', say: 'Point at the big screen, then tap', to: 'the shot', soft: 'Tap anywhere on your phone', clip: ['hunt', 2, 3, 4, 5, 6, 7] },
  slide: { detect: 'slide', pad: 'slide', say: 'Slide your thumb', to: 'the slide', soft: 'Slide your thumb farther', clip: ['slide', 1, 2, 3, 4] },
  disc: { detect: 'disc', event: is('disc'), say: 'Flick sideways: throw', to: 'the throw', soft: 'Flick faster', wrong: 'Hold it flat, flick sideways', clip: ['disc', 4, 5, 6, 7] },
  cast: { detect: 'rod', stroke: 'cast', event: is('cast'), say: 'Flick forward: cast', to: 'the cast', soft: 'Flick forward faster', wrong: 'Back, then flick forward', clip: ['rod', 1, 2, 3, 4] },
  yank: { detect: 'rod', stroke: 'wait', event: is('jerk'), say: 'Pull up: catch', to: 'the catch', soft: 'Pull up faster', wrong: 'Straight up, quickly', clip: ['shoot', 1, 2, 3] },
  reel: { detect: 'rod', stroke: 'reel', now: (d) => d.reel > 0.3, ms: 900, say: 'Make circles: reel in', to: 'the reel', soft: 'Bigger, faster circles', clip: ['rod', 5, 6, 7, 8] },
  run: { detect: 'track', event: kind('track', 'pump'), times: 4, say: 'Pump your arm: run', to: 'the run', soft: 'Pump faster', wrong: 'Back and forth, like running', clip: ['track', 2, 3, 4, 5, 6, 7] },
  hop: { detect: 'track', event: kind('track', 'flick'), say: 'Flick up: jump', to: 'the jump', soft: 'Flick up faster', wrong: 'One quick flick up', clip: ['track', 8, 9, 10] },
  hurl: { detect: 'track', event: kind('track', 'flick'), say: 'Flick up: throw', to: 'the throw', soft: 'Flick faster', wrong: 'One quick flick', clip: ['track', 8, 9, 10] },
};

const BY_SPORT = {
  golf: (m) => (m === 'mini' ? ['putt'] : ['golf']),
  tennis: () => ['serveOver', 'hit'], pickleball: () => ['serveUnder', 'hit'], badminton: () => ['serveUnder', 'hit', 'jump'], tabletennis: () => ['hit'],
  volleyball: () => ['serveVolley', 'jump', 'spike'],
  baseball: (m) => (m === 'derby' ? ['bat'] : ['bat', 'pitch']),
  bowling: () => ['bowl'], darts: () => ['dart'], archery: () => ['bow'],
  basketball: (m) => (m === 'one' || m === 'two' ? ['pump', 'hoopsShoot', 'steal'] : ['jumpShot', 'shoot']),
  boxing: () => ['punch', 'guard'], sword: (m) => (m === 'slice' ? ['slash'] : ['slash', 'block']),
  karts: () => ['left', 'right'], donkey: () => ['pin'], hunting: () => ['hunt'], airhockey: () => ['slide'], frisbee: () => ['disc'],
  fishing: () => ['cast', 'yank', 'reel'],
  track: (m) => (['100', '200', '400', 'relay'].includes(m) ? ['run'] : m === 'shot' ? ['hurl'] : ['javelin', 'discus'].includes(m) ? ['run', 'hurl'] : ['run', 'hop']),
};
/** The moves of a game, in the order they are needed. */
export const movesFor = (sport, mode) => (Object.hasOwn(BY_SPORT, sport ?? '') ? BY_SPORT[sport](mode) : []);
export const moveOf = (id) => (Object.hasOwn(MOVES, id ?? '') ? MOVES[id] : null);

/** One move cut out of a lesson, for the moving player (coach.js): it goes round and round. */
export function clipOf(id) {
  const [from, ...pick] = MOVES[id].clip, lesson = LESSONS[from];
  let at = 0;
  const frames = pick.map((n, i) => {
    if (i) at += pick[i - 1] === n - 1 ? lesson.frames[n].at - lesson.frames[n - 1].at : 0.7;
    return { ...lesson.frames[n], at, step: 1 };
  });
  frames.push({ ...frames[0], at: at + 0.6 }); // and back to where it began
  return { ...lesson, frames };
}

export const HELP_AFTER = 8000, MOVE_ON = 20000, MISSES = 2, QUICK = 4500, PRAISE = 1100;
const FAST = 140, CALM = 45, QUIET = 380, SETTLE = 700; // deg/s and ms: a try is a quick movement that ends without anything having happened
const LEAST = 0.2; // share of a full swing
const SLIDE = 1.2; // widths of the pad

/**
 * One player's turn at the moves. short: they know the game, so one move and off.
 * phase: 'try', 'yes' (that was it), 'done'. help: show the moving player and the way on.
 */
export function createTry({ sport, mode, handed = 'right', strength = 1, short = false, now }) {
  const all = movesFor(sport, mode), list = short ? all.slice(0, 1) : all;
  let i = 0, phase = list.length ? 'try' : 'done', hint = '', help = false, misses = 0, count = 0, since = now, saidAt = 0, holding = false, held = null, slid = 0, burst = null, detector = null, tried = false;
  const passed = [];

  function listen() {
    const m = MOVES[list[i]];
    if (!m) { detector = null; return; }
    if (m.detect === 'golf') { detector = new SwingDetector({ gravitySign: -1, fullRate: strength * 800 }); detector.setClub(m.club); return; }
    detector = createDetector({ kind: m.detect, sport: sportById(sport).id, handed, strength });
    if (m.detect === 'hunt') detector.tap = true;
    detector.expect(m.stroke ?? null, null);
  }
  function begin(t) { since = t; hint = ''; help = false; misses = 0; count = 0; held = null; slid = 0; burst = null; tried = false; phase = i < list.length ? 'try' : 'done'; }
  function onward(t) { i++; holding = false; listen(); begin(t); }
  function yes(t) { passed.push(list[i]); phase = 'yes'; saidAt = t; hint = ''; help = false; holding = false; i++; listen(); i--; } // the next one listens already while the arm comes back
  function miss(words, t) {
    if (phase !== 'try' || t - saidAt < 500) return;
    saidAt = t; misses++; hint = words; tried = true;
    if (misses >= MISSES && !short) help = true;
  }
  /** What came of an event. */
  function judge(e, t) {
    const m = MOVES[list[i]];
    if (m.detect === 'racket' && !e.setup && e.power < LEAST) { if (e.power > LEAST * 0.6) { burst = null; miss(m.soft, t); } return; } // a sway of the hand: in the game it would only drop the ball
    if (m.event?.(e)) { burst = null; if (++count >= (m.times ?? 1)) yes(t); return; }
    if (e.setup) return;
    burst = null; miss(m.wrong ?? m.soft, t);
  }
  function golf(e, t) {
    if (e?.type === 'swing') yes(t);
    else if (e?.type === 'reset' && e.reason !== 'gap') miss(e.reason === 'slow' ? MOVES[list[i]].soft : e.reason === 'offplane' ? 'Same way back down' : MOVES[list[i]].wrong, t);
  }
  /** A quick movement that ended and was nothing: too soft. */
  function watch(s, t) {
    const m = MOVES[list[i]], rate = Math.hypot(s.rx, s.ry, s.rz);
    if (m.now || m.detect === 'golf' || m.still || ['tap', 'slide'].includes(m.pad) || !Number.isFinite(rate) || t - since < SETTLE) return;
    if (rate > FAST) (burst ??= { count }).quiet = null;
    else if (burst && rate < CALM) {
      burst.quiet ??= t;
      if (t - burst.quiet > QUIET) { const b = burst; burst = null; if (b.count === count && !(m.pad === 'hold' && holding)) miss(m.pad === 'hold' ? m.wrong : m.soft, t); }
    }
  }

  listen();
  return {
    get state() { return { id: list[i] ?? null, move: MOVES[list[i]] ?? null, i, total: list.length, phase, hint, help, holding, slid: Math.min(1, slid / SLIDE), short, passed, detector }; },
    get detector() { return detector; },
    push(s, t) {
      if (phase === 'done' || !detector) return;
      const m = MOVES[list[i]], e = detector.push(s), up = detector.leapt?.() ?? false;
      if (phase === 'yes') return;
      if (m.detect === 'golf') { golf(e, t); return; }
      if (m.leap && up) { yes(t); return; }
      if (e) { if (m.pad === 'hold') holding = false; judge(e, t); if (phase !== 'try') return; }
      if (m.now) {
        if (m.now(detector)) { held ??= t; if (t - held >= m.ms) { yes(t); return; } } else held = null;
        if (m.detect === 'steer') hint = detector.sideways ? (hint === SIDEWAYS ? '' : hint) : SIDEWAYS;
      }
      watch(s, t);
    },
    /** The thumb goes down, on the button or anywhere, and up again. */
    press(t) {
      if (phase !== 'try') return;
      const m = MOVES[list[i]];
      if (m.pad === 'tap') yes(t);
      else if (m.pad === 'hold') { holding = true; detector.holdStart(); }
    },
    release(t, dropped = false) {
      if (!holding) return;
      holding = false;
      const e = detector.holdEnd();
      if (phase !== 'try' || dropped) return;
      if (e) judge(e, t); else miss(MOVES[list[i]].soft, t);
    },
    /** by: how far the thumb went, in widths of the pad. */
    slide(by, t) { if (phase !== 'try' || MOVES[list[i]].pad !== 'slide') return; slid += Math.abs(by); if (slid >= SLIDE) yes(t); },
    tick(t) {
      if (phase === 'done') return;
      if (phase === 'yes') { if (t - saidAt >= PRAISE) onward(t); return; }
      const m = MOVES[list[i]], gone = t - since;
      if (short) { if (gone >= QUICK && !holding) onward(t); return; }
      if (gone >= HELP_AFTER && !help) { help = true; hint ||= m.soft; }
      if (gone >= MOVE_ON && !holding) onward(t);
    },
    /** The next move, whether this one worked or not. */
    next(t) { if (phase !== 'done') onward(t); },
    skip() { phase = 'done'; detector = null; holding = false; },
  };
}
export const SIDEWAYS = 'Turn the phone sideways';

// ---------- the first turn of a game ----------
/** What to do now, in one short line, from what the game listens for. Empty when the game's own page says it already. */
export function nowLine(sport, mode, play) {
  if (!play?.yourTurn || play.pad || play.rink || play.hoops || play.replay) return '';
  const { detect, stroke } = play;
  if (detect === 'racket') {
    if (sport === 'volleyball') return stroke === 'serve' ? 'Swing down to serve' : stroke === 'under' ? 'Swing up from low' : play.leap ? 'Flick up to jump, then swing' : 'Swing down';
    return stroke === 'over' ? 'Swing down' : stroke === 'under' ? 'Swing up from low' : 'Swing when the ring closes';
  }
  if (detect === 'steer') return stroke === 'lineup' ? '' : 'Tilt left and right to steer';
  if (detect === 'box') return stroke === 'shake' ? '' : 'Punch! Keep still to guard';
  if (detect === 'sword') return stroke === 'point' ? '' : 'Swing to slash. Hold it across to block';
  return { bat: 'Swing right across', throw: 'Arm back, then flick forward', bowl: 'Hold, swing, let go', dart: 'Hold, flick, let go', bow: 'Hold, aim, let go', track: movesFor('track', mode).includes('run') ? 'Pump your arm' : 'Flick up' }[detect] ?? '';
}

const RALLY = 4, LONG = 15000; // that many swings, or that long after the first one, is a first turn as well
/** Is it still this player's first turn of the game? */
export class FirstTurn {
  constructor() { this.begin(null); }
  begin(game) { this.game = game; this.swings = 0; this.first = null; this.over = false; this.mine = false; }
  swung(t) { this.swings++; this.first ??= t; if (this.swings >= RALLY) this.over = true; }
  /** Told with every state: the number of the game, whether it is this player's turn, and what kind of game it is. */
  see(game, yourTurn, t, { rally = false, drives = false } = {}) {
    if (game !== this.game) this.begin(game);
    if (this.mine && !yourTurn && this.swings && !rally) this.over = true;
    this.mine = Boolean(yourTurn);
    if (drives && yourTurn) this.first ??= t; // no swings to count
    if (this.first !== null && t - this.first > LONG) this.over = true;
    return !this.over;
  }
}
