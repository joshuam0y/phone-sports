// "Try it" before a game: one move at a time, felt by the very detector the game uses, so what works here works there.
// Pure: no DOM, no clock of its own. try-sheet.js shows it on the phone, ready-card.js on the big screen. test/try-moves.test.js checks it.
import { createDetector } from './motion-more.js';
import { SwingDetector } from './swing.js';
import { LESSONS } from './lessons.js';
import { sportById } from './catalog.js';

const is = (t) => (e) => e?.t === t && !e.setup;
const threw = (style) => (e) => e?.t === 'throw' && e.style === style;
const kind = (t, k) => (e) => e?.t === t && e.kind === k;
const HIT = ['racket', 2, 3, 4, 5, 6], SCOOP = ['volley', 0, 1, 2, 3], SMASH = ['volley', 10, 11, 12, 13, 14], LEAP = ['volley', 8, 9, 10, 11];

/**
 * detect, stroke: what the game listens with. say: the big words. to: "Ethan: try the ...". soft, wrong: what to change, six words at most.
 * event: the one that counts, `times` of it. leap: a flick up counts. now(detector): true while it is held right, for `ms`.
 * pad: 'hold', 'tap' or 'slide', for the thumb; words: what stands on it. pulse(detector): true once when it happened.
 * clip: a lesson and its frames, for the moving player. A frame may also be an object: what no lesson shows.
 */
export const MOVES = {
  golf: { detect: 'golf', club: 'driver', say: 'Hold still, then swing', to: 'the swing', soft: 'Swing down faster', wrong: 'Hold still first, then swing', clip: ['golf', 2, 3, 4, 5, 6] },
  putt: { detect: 'golf', club: 'putter', say: 'Hold still, then a small swing', to: 'the putt', soft: 'A bit faster', wrong: 'Hold still first, then swing', clip: ['golf', 2, 3, 4, 5, 6] },
  hit: { detect: 'racket', event: is('racket'), say: 'Swing across: forehand', to: 'the forehand', soft: 'Swing faster', wrong: 'Swing across', clip: HIT },
  backhand: { detect: 'racket', side: 'back', event: (e) => is('racket')(e) && e.side === 'back', say: 'Other side: backhand', to: 'the backhand', soft: 'Swing faster', wrong: 'Start across your body', clip: ['racket', 7, 8, 9, 10, 11] },
  smash: { detect: 'racket', stroke: 'over', event: is('racket'), say: 'High ball? Swing down: smash', to: 'the smash', soft: 'Swing down faster', wrong: 'Start high, swing down', clip: SMASH },
  serveOver: { detect: 'racket', stroke: 'over', event: is('racket'), say: 'Swing down: serve and smash', to: 'the serve', soft: 'Swing down faster', wrong: 'Start high, swing down', clip: SMASH },
  serveUnder: { detect: 'racket', stroke: 'under', event: is('racket'), say: 'Swing up from low: serve', to: 'the serve', soft: 'Swing up faster', wrong: 'Start low, swing up', clip: SCOOP },
  serveVolley: { detect: 'racket', stroke: 'serve', event: is('racket'), say: 'Swing down: serve', to: 'the serve', soft: 'Swing down faster', wrong: 'Start high, swing down', clip: SMASH },
  bump: { detect: 'racket', stroke: 'under', leap: true, event: is('racket'), say: 'Scoop up from low: bump', to: 'the bump', soft: 'Scoop up faster', wrong: 'Start low, scoop up', clip: SCOOP },
  set: { detect: 'racket', stroke: 'under', leap: true, event: is('racket'), say: 'Push up over your head: set', to: 'the set', soft: 'Push up faster', wrong: 'Straight up, over your head', clip: ['volley', 4, 5, 6, 7] },
  jump: { detect: 'racket', leap: true, say: 'Flick up: jump', to: 'the jump', soft: 'Flick up faster', wrong: 'Only up, no swing', clip: LEAP },
  jumpBlock: { detect: 'racket', leap: true, say: 'Flick up: jump or block', to: 'the jump', soft: 'Flick up faster', wrong: 'Only up, no swing', clip: LEAP },
  spike: { detect: 'racket', stroke: 'over', event: is('racket'), say: 'In the air, swing down: spike', to: 'the spike', soft: 'Swing down faster', wrong: 'Start high, swing down', clip: SMASH },
  bat: { detect: 'bat', event: is('bat'), say: 'Swing the bat', to: 'the bat', soft: 'Swing faster, right across', wrong: 'Swing right across', clip: ['bat', 2, 3, 4, 5, 6] },
  pitch: { detect: 'throw', event: is('throw'), say: 'Throw over the top: fastball', to: 'the fastball', soft: 'Throw with a faster flick', wrong: 'Arm back, then flick forward', clip: ['throw', 3, 4, 5, 6, 7, 8] },
  pitchSide: { detect: 'throw', event: threw('side'), say: 'Throw from the side: slider', to: 'the slider', soft: 'Throw a bit faster', wrong: 'Arm out wide, then across', clip: ['bat', 2, 3, 4, 5, 6] },
  pitchUnder: { detect: 'throw', event: threw('under'), say: 'Throw from below: riser', to: 'the riser', soft: 'Swing up faster', wrong: 'Arm down and back, then up', clip: SCOOP },
  pitchTwist: { detect: 'throw', event: (e) => threw('out')(e) || threw('in')(e), say: 'Twist as you throw: curveball', to: 'the curveball', soft: 'Throw with a faster flick', wrong: 'Over the top, and twist more', clip: ['throw', 3, 4, 5, { after: 0.3, scr: [0.85, 0.3, -0.4] }, { after: 0.25, scr: [0.9, 0.2, 0.35] }, { after: 0.6, scr: [0.9, 0.2, 0.35] }] },
  bowl: { detect: 'bowl', pad: 'hold', event: is('bowl'), say: 'Hold, swing, let go', to: 'the roll', soft: 'Swing, then let go', wrong: 'Hold the button first', clip: ['bowl', 1, 2, 3, 4, 5, 6] },
  jumpShot: { detect: 'shoot', leap: true, say: 'Flick up: jump', to: 'the jump', soft: 'Flick up faster', wrong: 'Only up, not forward', clip: ['shoot', 1, 2, 3] },
  shoot: { detect: 'shoot', event: is('shoot'), say: 'Flick forward: shoot', to: 'the shot', soft: 'Flick forward faster', wrong: 'Flick forward at the top', clip: ['shoot', 3, 4, 5, 6] },
  pump: { detect: 'hoops', event: kind('hoops', 'pump'), times: 3, say: 'Pump down: run', to: 'the dribble', soft: 'Pump faster', wrong: 'Up and down, like a dribble', clip: ['hoops', 0, 1, 2, 3, 4, 5, 6] },
  hoopsShoot: { detect: 'hoops', event: (e) => e?.t === 'shoot' || kind('hoops', 'shoot')(e), say: 'Flick up, then forward: shoot', to: 'the shot', soft: 'Flick faster', wrong: 'Up first, then forward', clip: ['hoops', 10, 11, 12, 13, 14] },
  steal: { detect: 'hoops', event: kind('hoops', 'swipe'), say: 'Swipe sideways: steal or get past', to: 'the steal', soft: 'Swipe faster', wrong: 'Sideways, not down', clip: ['hoops', 7, 8, 9] },
  rise: { detect: 'hoops', leap: true, say: 'Flick up: block or dunk', to: 'the jump', soft: 'Flick up faster', wrong: 'Only up, not forward', clip: ['shoot', 1, 2, 3] },
  pass: { detect: 'hoops', event: (e) => e?.t === 'shoot' || kind('hoops', 'shoot')(e), say: 'Flick forward: pass', to: 'the pass', soft: 'Flick forward faster', wrong: 'Only forward, not up', clip: ['shoot', 3, 4, 5, 6] },
  dart: { detect: 'dart', pad: 'hold', event: is('dart'), say: 'Hold, flick, let go', to: 'the throw', soft: 'Flick, then lift your thumb', wrong: 'Hold the button first', clip: ['dart', 4, 5, 6, 7] },
  bow: { detect: 'bow', pad: 'hold', event: is('bow'), say: 'Hold, aim, let go', to: 'the shot', soft: 'Hold a little longer', wrong: 'Hold the button first', still: true, clip: ['bow', 1, 2, 5, 6, 7] },
  punch: { detect: 'box', event: is('box'), say: 'Punch', to: 'the punch', soft: 'Punch faster', wrong: 'Straight out from your chest', clip: ['box', 2, 3, 4] },
  hook: { detect: 'box', event: (e) => is('box')(e) && e.punch === 'hook', say: 'Swing across: hook', to: 'the hook', soft: 'Swing it faster', wrong: 'Swing it across your body', clip: ['box', 5, 6, 7] },
  uppercut: { detect: 'box', event: (e) => is('box')(e) && e.punch === 'upper', say: 'Swing up: uppercut', to: 'the uppercut', soft: 'Swing up faster', wrong: 'Straight up, phone upright', clip: ['box', 8, 9, 10] },
  shake: { detect: 'box', stroke: 'shake', event: is('box'), times: 2, say: 'Knocked down? Shake it', to: 'getting up', soft: 'Shake it harder', clip: ['track', 2, 3, 4, 5, 6, 7] },
  hold: { detect: 'box', now: (d) => d.guard, ms: 500, say: 'Hold it still: block', to: 'the block', soft: 'Stand the phone up, keep still', clip: ['box', 1, 2] },
  guard: { detect: 'box', now: (d) => d.guard, ms: 500, say: 'Hold it still: guard', to: 'the guard', soft: 'Stand the phone up, keep still', clip: ['box', 1, 2] },
  chop: { detect: 'box', event: (e) => is('box')(e) && e.punch === 'hook', say: 'Swing across: chop', to: 'the chop', soft: 'Swing it faster', wrong: 'Swing it across your body', clip: ['box', 5, 6, 7] },
  kick: { detect: 'box', event: (e) => is('box')(e) && e.punch === 'upper', say: 'Swing up: kick', to: 'the kick', soft: 'Swing up faster', wrong: 'Straight up, phone upright', clip: ['box', 8, 9, 10] },
  slash: { detect: 'sword', event: is('sword'), say: 'Swing: slash', to: 'the slash', soft: 'Swing faster', wrong: 'One quick swing', clip: ['sword', 1, 2, 3, 4] },
  block: { detect: 'sword', now: (d) => d.blade.on, ms: 300, say: 'Hold it across, still: block', to: 'the block', soft: 'Lay it sideways, keep still', clip: ['sword', 7, 8, 9] },
  wide: { detect: 'steer', now: (d) => d.across, ms: 600, say: 'Turn your phone sideways', to: 'the phone sideways', soft: 'Hold both ends, like a wheel', clip: ['steer', 0, 1] },
  roomy: { detect: 'steer', page: true, say: 'Turn your phone sideways', to: 'the phone sideways', soft: 'More room for your thumbs', clip: ['steer', 0, 1] },
  left: { detect: 'steer', now: (d) => d.steer < -0.35, ms: 250, say: 'Tilt left', to: 'the left turn', soft: 'Tilt more to the left', clip: ['steer', 1, 4, 5] },
  right: { detect: 'steer', now: (d) => d.steer > 0.35, ms: 250, say: 'Tilt right', to: 'the right turn', soft: 'Tilt more to the right', clip: ['steer', 1, 2, 3] },
  drift: { detect: 'steer', pad: 'tap', words: ['Drift', 'tap it in a turn'], say: 'Tap Drift: slide in a turn', to: 'the drift', soft: 'Tap the button', clip: ['steer', 1, 4, 5] },
  item: { detect: 'steer', pad: 'tap', words: ['Item', 'use what you found'], say: 'Tap Item: use it', to: 'the item', soft: 'Tap the button', clip: ['steer', 1, 4, 5] },
  flip: { detect: 'steer', pulse: (d) => d.flicked(), say: 'In the air, flick it to you: flip', to: 'the flip', soft: 'Flick the top toward you', clip: ['steer', 0, { after: 0.7 }, { after: 0.2, scr: [0, 0.85, -0.55] }, { after: 0.5, scr: [0, 0.85, -0.55] }] },
  snowHop: { detect: 'steer', pad: 'tap', words: ['JUMP', 'tap anywhere'], say: 'Tap: jump', to: 'the jump', soft: 'Tap the button', clip: ['steer', 1, 4, 5] },
  trick: { detect: 'steer', pulse: (d) => d.flicked(), say: 'On a ramp, flick it: trick', to: 'the trick', soft: 'Flick the top toward you', clip: ['steer', 0, { after: 0.7 }, { after: 0.2, scr: [0, 0.85, -0.55] }, { after: 0.5, scr: [0, 0.85, -0.55] }] },
  waveJump: { detect: 'steer', pulse: (d) => d.flicked(), say: 'On the wave, flick it: jump', to: 'the jump', soft: 'Flick the top toward you', clip: ['steer', 0, { after: 0.7 }, { after: 0.2, scr: [0, 0.85, -0.55] }, { after: 0.5, scr: [0, 0.85, -0.55] }] },
  level: { detect: 'steer', now: (d) => d.across && Math.abs(d.steer) < 0.15, ms: 900, say: 'Hold it level: land', to: 'the landing', soft: 'Not tilted, both ends level', clip: ['steer', 0, 1] },
  pin: { detect: 'hunt', pad: 'tap', say: 'Point at the big screen, then tap', to: 'the pin', soft: 'Tap anywhere on your phone', clip: ['point', 2, 3, 4, 5] },
  hunt: { detect: 'hunt', pad: 'tap', say: 'Point at the big screen, then tap', to: 'the shot', soft: 'Tap anywhere on your phone', clip: ['hunt', 2, 3, 4, 5, 6, 7] },
  stick: { detect: 'run', pad: 'slide', words: ['', 'Push where you want to go'], say: 'Slide your thumb: run', to: 'the stick', soft: 'Slide your thumb farther', clip: ['run', 0, 1, 2] },
  runJump: { detect: 'run', pad: 'tap', say: 'Tap: jump', to: 'the jump', soft: 'Tap the button', clip: ['hunt', 4, 5, 6, 7, 8] },
  slide: { detect: 'slide', pad: 'slide', say: 'Slide your thumb', to: 'the slide', soft: 'Slide your thumb farther', clip: ['slide', 1, 2, 3, 4] },
  bend: { detect: 'disc', now: (d) => Math.abs(d.tilt) > 0.4, ms: 400, say: 'Tip it to a side: bend the throw', to: 'the bend', soft: 'Tip it more to a side', clip: ['disc', 1, 2, 3, 4] },
  disc: { detect: 'disc', event: is('disc'), say: 'Flick sideways: throw', to: 'the throw', soft: 'Flick faster', wrong: 'Hold it flat, flick sideways', clip: ['disc', 4, 5, 6, 7] },
  cast: { detect: 'rod', stroke: 'cast', event: is('cast'), say: 'Flick forward: cast', to: 'the cast', soft: 'Flick forward faster', wrong: 'Back, then flick forward', clip: ['rod', 1, 2, 3, 4] },
  yank: { detect: 'rod', stroke: 'wait', event: is('jerk'), say: 'Pull up: catch', to: 'the catch', soft: 'Pull up faster', wrong: 'Straight up, quickly', clip: ['shoot', 1, 2, 3] },
  lean: { detect: 'rod', stroke: 'reel', now: (d) => Math.abs(d.tilt) > 0.6, ms: 500, say: 'Fish pulls? Tilt the other way', to: 'the tilt', soft: 'Tilt it more to a side', clip: ['rod', 0, { after: 0.6, top: [-0.6, 0.8, 0] }, { after: 0.7, top: [-0.6, 0.8, 0] }, { after: 0.8, top: [0.6, 0.8, 0] }, { after: 0.7, top: [0.6, 0.8, 0] }] },
  reel: { detect: 'rod', stroke: 'reel', now: (d) => d.reel > 0.3, ms: 900, say: 'Make circles: reel in', to: 'the reel', soft: 'Bigger, faster circles', clip: ['rod', 5, 6, 7, 8] },
  run: { detect: 'track', event: kind('track', 'pump'), times: 4, say: 'Pump your arm: run', to: 'the run', soft: 'Pump faster', wrong: 'Back and forth, like running', clip: ['track', 2, 3, 4, 5, 6, 7] },
  whirl: { detect: 'track', event: kind('track', 'pump'), times: 4, say: 'Swing your arm: spin faster', to: 'the spin', soft: 'Swing faster', wrong: 'Back and forth, again and again', clip: ['track', 2, 3, 4, 5, 6, 7] },
  hop: { detect: 'track', event: kind('track', 'flick'), say: 'Flick up: jump', to: 'the jump', soft: 'Flick up faster', wrong: 'One quick flick up', clip: ['track', 8, 9, 10] },
  hurl: { detect: 'track', event: kind('track', 'flick'), say: 'Flick up: throw', to: 'the throw', soft: 'Flick faster', wrong: 'One quick flick', clip: ['track', 8, 9, 10] },
};

const RUN = () => ['stick', 'runJump'];
/** Everything a player can do in a game is here, so that nobody meets a move for the first time in the middle of one. */
const BY_SPORT = {
  golf: (m) => (m === 'mini' ? ['putt'] : m === 'drive' ? ['golf'] : ['golf', 'putt']),
  tennis: () => ['serveOver', 'hit', 'backhand'], pickleball: () => ['serveUnder', 'hit', 'backhand', 'smash'], badminton: () => ['serveUnder', 'hit', 'backhand', 'smash', 'jump'], tabletennis: () => ['hit', 'backhand'],
  volleyball: () => ['serveVolley', 'bump', 'set', 'jumpBlock', 'spike'],
  baseball: (m) => (m === 'derby' ? ['bat'] : ['bat', 'pitch', 'pitchSide', 'pitchUnder', 'pitchTwist']),
  bowling: () => ['bowl'], darts: () => ['dart'], archery: () => ['bow'],
  basketball: (m) => (m === 'one' ? ['pump', 'hoopsShoot', 'steal', 'rise'] : ['two', 'mates'].includes(m) ? ['pump', 'hoopsShoot', 'steal', 'rise', 'pass'] : ['jumpShot', 'shoot']),
  boxing: () => ['punch', 'hook', 'uppercut', 'guard', 'shake'], karate: () => ['punch', 'chop', 'kick', 'hold'], sword: (m) => (m === 'slice' ? ['slash'] : ['slash', 'block']),
  karts: () => ['wide', 'left', 'right', 'drift', 'item', 'flip'], snow: (m, gear) => ['wide', 'left', 'right', 'snowHop', ...(gear === 'ski' ? [] : ['trick'])], wake: () => ['wide', 'left', 'right', 'waveJump', 'level'], donkey: () => ['pin'], hunting: () => ['hunt'], airhockey: () => ['slide'],
  race: RUN, tower: RUN, dash: RUN, party: RUN, board: RUN, frisbee: () => ['disc', 'bend'],
  fishing: () => ['cast', 'yank', 'lean', 'reel'],
  track: (m) => (['100', '200', '400', 'relay'].includes(m) ? ['run'] : m === 'shot' ? ['hurl'] : m === 'discus' ? ['whirl', 'hurl'] : m === 'javelin' ? ['run', 'hurl'] : ['meet', 'hept'].includes(m) ? ['run', 'hop', 'hurl'] : ['run', 'hop']),
};
/** The moves of a game, in the order they are needed. */
export const movesFor = (sport, mode, gear) => (Object.hasOwn(BY_SPORT, sport ?? '') ? BY_SPORT[sport](mode, gear) : []); // gear: on skis there are no tricks
export const moveOf = (id) => (Object.hasOwn(MOVES, id ?? '') ? MOVES[id] : null);

/** One move cut out of a lesson, for the moving player (coach.js): it goes round and round. */
export function clipOf(id) {
  const [from, ...pick] = MOVES[id].clip, lesson = LESSONS[from];
  let at = 0;
  let last = null;
  const frames = pick.map((n, i) => {
    if (typeof n === 'object') { const { after, ...how } = n; at += after; return { ...last, ...how, at, step: 1 }; }
    last = lesson.frames[n];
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
 * upright: the page is taller than wide: a game with a stick asks first for the phone sideways, and takes no for an answer.
 * phase: 'try', 'yes' (that was it), 'done'. help: show the moving player and the way on.
 */
export function createTry({ sport, mode, gear, handed = 'right', strength = 1, short = false, upright = false, now }) {
  const all = movesFor(sport, mode, gear), list = short ? all.slice(0, 1) : upright && all[0] === 'stick' ? ['roomy', ...all] : all;
  let i = 0, phase = list.length ? 'try' : 'done', hint = '', help = false, misses = 0, count = 0, since = now, saidAt = 0, holding = false, held = null, slid = 0, burst = null, detector = null, tried = false;
  const passed = [];

  function listen() {
    const m = MOVES[list[i]];
    if (!m) { detector = null; return; }
    if (m.detect === 'golf') { detector = new SwingDetector({ gravitySign: -1, fullRate: strength * 800 }); detector.setClub(m.club); return; }
    detector = createDetector({ kind: m.detect, sport: sportById(sport).id, handed, strength });
    if (m.detect === 'hunt') detector.tap = true;
    detector.expect(m.stroke ?? null, m.side ?? null);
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
    if (m.now || m.page || m.detect === 'golf' || m.still || ['tap', 'slide'].includes(m.pad) || !Number.isFinite(rate) || t - since < SETTLE) return;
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
      const m = MOVES[list[i]], e = detector.push(s), up = detector.leapt?.() ?? false, did = m.pulse?.(detector) ?? false;
      if (phase === 'yes') return;
      if (m.detect === 'golf') { golf(e, t); return; }
      if (did || (m.leap && up)) { yes(t); return; }
      if (e) { if (m.pad === 'hold') holding = false; judge(e, t); if (phase !== 'try') return; }
      if (m.page) { if (!detector.across) held = null; else if (t - (held ??= t) > LOCKED) hint = STUCK; return; } // the phone is sideways, the page is not
      if (m.now) {
        if (m.now(detector)) { held ??= t; if (t - held >= m.ms) { yes(t); return; } } else held = null;
        if (m.detect === 'steer' && m !== MOVES.wide) hint = detector.sideways ? (hint === SIDEWAYS ? '' : hint) : SIDEWAYS;
      }
      watch(s, t);
    },
    /** The thumb goes down, on the button or anywhere, and up again. */
    press(t) {
      if (phase !== 'try') return;
      const m = MOVES[list[i]];
      if (m.pad === 'tap') { if (++count >= (m.times ?? 1)) yes(t); }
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
      if (m.page) { hint ||= m.soft; if (gone >= PASS) onward(t); return; }
      if (gone >= HELP_AFTER && !help) { help = true; hint ||= m.soft; }
      if (gone >= MOVE_ON && !holding) onward(t);
    },
    /** The page of the phone turned with it. */
    turned(t) { if (phase === 'try' && MOVES[list[i]].page) yes(t); },
    /** The next move, whether this one worked or not. */
    next(t) { if (phase !== 'done') onward(t); },
    skip() { phase = 'done'; detector = null; holding = false; },
  };
}
export const SIDEWAYS = 'Turn the phone sideways', STUCK = 'Page not turning? Unlock rotation, or keep it upright', PASS = 12000;
const LOCKED = 1500;
