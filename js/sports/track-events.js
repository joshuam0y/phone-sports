// Track & Field: the ten events, their world records, the points of the combined events, and how fast effort makes you.
// Pure, no DOM. A world record is a hard ceiling: see `topSpeed`, `leapFar`, `leapHigh` and `throwFar`.
import { clamp, lerp } from './match.js';

export const MODES = [
  { id: 'meet', name: 'Track meet' }, { id: 'hept', name: 'Heptathlon' }, { id: '100', name: '100 m' }, { id: '200', name: '200 m' }, { id: '400', name: '400 m' },
  { id: 'relay', name: '4 x 100 relay' }, { id: 'hurdles', name: '110 m hurdles' }, { id: 'javelin', name: 'Javelin' }, { id: 'discus', name: 'Discus' },
  { id: 'shot', name: 'Shot put' }, { id: 'long', name: 'Long jump' }, { id: 'high', name: 'High jump' },
];

// record: men's world records. points: [a, b, c] of the men's combined events tables: track a (b - seconds)^c, field a (measure - b)^c,
// jumps in centimetres. how: one plain line for the big screen.
export const EVENTS = {
  100: { name: '100 m', metres: 100, record: 9.58, points: [25.4347, 18, 1.81], how: 'Pump your arm to run. Go at the bang!' },
  200: { name: '200 m', metres: 200, record: 19.19, points: [5.8425, 38, 1.81], how: 'Once round the bend, then home. Keep pumping!' },
  400: { name: '400 m', metres: 400, record: 43.03, points: [1.53775, 82, 1.81], how: 'One full lap. Find a steady rhythm and save some energy.' },
  relay: { name: '4 x 100 relay', metres: 400, record: 36.84, how: 'Pump your arm to run your leg. The baton is passed by itself.' },
  hurdles: { name: '110 m hurdles', metres: 110, record: 12.8, points: [5.74352, 28.5, 1.92], how: 'Pump to run. Flick up when you see JUMP!' },
  javelin: { name: 'Javelin', field: true, throws: true, detect: 'spear', record: 98.48, points: [10.14, 7, 1.08], how: 'Pump to run up. Throw just before the white line!' },
  discus: { name: 'Discus', field: true, throws: true, detect: 'whirl', record: 75.56, points: [12.91, 4, 1.1], how: 'Swing your arm to spin faster. Throw when the arrow is green!' },
  shot: { name: 'Shot put', field: true, throws: true, detect: 'push', record: 23.56, points: [51.39, 1.5, 1.05], how: 'One... two... PUSH! Push hard on the third beat.' },
  long: { name: 'Long jump', field: true, record: 8.95, points: [0.14354, 220, 1.4], cm: true, how: 'Pump to run. Flick up when you see JUMP!' },
  high: { name: 'High jump', field: true, record: 2.45, points: [0.8465, 75, 1.42], cm: true, how: 'Pump to run. Flick up when you see JUMP!' },
};
export const HEPT = ['hurdles', 'high', 'shot', '200', 'long', 'javelin', '400'];
/** The events of a mode, in order. */
export const planOf = (mode, random = Math.random) => (mode === 'meet' ? ['100', 'long', random() < 0.5 ? 'shot' : 'javelin'] : mode === 'hept' ? [...HEPT] : [mode]);

/** Points as in the real decathlon; null for the relay. value: seconds or metres, null = no mark. */
export function pointsFor(event, value) {
  const e = EVENTS[event]; if (!e.points || value === null) return 0;
  const [a, b, c] = e.points, over = e.field ? value * (e.cm ? 100 : 1) - b : b - value;
  return over > 0 ? Math.floor(a * over ** c) : 0;
}
export const better = (event, a, b) => b === null || b === undefined || (a !== null && (EVENTS[event].field ? a > b : a < b));
export function show(event, value) {
  if (value === null || value === undefined || value < 0) return 'no mark';
  if (EVENTS[event].field) return `${value.toFixed(2)} m`;
  return value < 60 ? `${value.toFixed(2)} s` : `${Math.floor(value / 60)}:${(value % 60).toFixed(2).padStart(5, '0')}`;
}

// ---------- running ----------
const GAIN = 1.2, EASE = 1.6, QUICKEST = 0.1; // seconds to get up to speed and to slow down; the quickest legal start
const EFFORT = [[0, 0.4], [0.3, 0.6], [0.55, 0.75], [0.95, 0.935], [1.15, 1]]; // how hard the arm goes -> share of the top speed
export function share(effort) {
  for (let i = 1; i < EFFORT.length; i++) { const [a, x] = EFFORT[i - 1], [b, y] = EFFORT[i]; if (effort <= b) return lerp(x, y, clamp((effort - a) / (b - a), 0, 1)); }
  return 1;
}
/** Speed after dt. The same for people and computers. */
export const gather = (v, target, dt, gain = GAIN) => v + (target - v) * (1 - Math.exp(-dt / (target > v ? gain : EASE)));
/** The top speed with which a perfect run, started as early as allowed, comes home just behind the record. */
function limit({ metres, record }) {
  const time = (top) => (metres + GAIN * top) / top; // long after the start: metres = top * (t - GAIN)
  let lo = 5, hi = 15;
  for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (time(m) + QUICKEST > record + 0.02) lo = m; else hi = m; }
  return lo;
}
export const topSpeed = Object.fromEntries(Object.entries(EVENTS).filter(([, e]) => e.metres).map(([id, e]) => [id, limit(e)]));
/** Energy in the 400 m: a steady 0.9 just lasts, all out is empty after half a lap. */
export const drain = (effort) => 0.029 * effort ** 3.4;
export const tired = (energy) => { const u = clamp(energy / 0.25, 0, 1); return 0.6 + 0.4 * u * u * (3 - 2 * u); };

// ---------- jumping and throwing ----------
export const RUNWAY = { long: 10.6, high: 8, javelin: 7.5 }; // fastest approach, m/s
const near = (off, free, wide) => clamp(1 - Math.max(0, Math.abs(off) - free) / wide, 0, 1);
/**
 * The moment to flick: seconds before the hurdle, the board or the bar. A ring closes on it for CLOSE seconds, then everything says JUMP! at once:
 * the ring, the mark on the ground, the big screen and the phone. There is time after it, for people who only start moving when they see it.
 */
export const MOMENT = { hurdles: 0.5, long: 0.35, high: 0.5 }, CLOSE = 0.8, GO_TIME = 1.1;
export const cueOf = (event, due) => (due < MOMENT[event] + CLOSE ? clamp((due - MOMENT[event]) / CLOSE, 0, 1) : -1);
/** fast: share of the fastest approach; gap: metres before the board; power: of the flick. */
export const leapFar = (fast, gap, power) => clamp(8.94 * clamp(fast, 0, 1) ** 1.5 * (0.84 + 0.16 * clamp(power, 0, 1)) - 0.1 * Math.min(Math.max(gap, 0), 3.5) - 0.5 * Math.max(0, gap - 3.5), 0.6, 8.94);
export const HIGH_SPOT = 1.3; // where to take off, metres before the bar
export const leapHigh = (fast, gap, power) => 2.44 * (0.25 + 0.5 * clamp(fast, 0, 1) ** 2 + 0.25 * (0.6 * near(gap - HIGH_SPOT, gap > HIGH_SPOT ? 2.7 : 1, 2.6) + 0.4 * clamp(power, 0, 1)));
/** Shot put: one, two, push, over and over. at: seconds since the turn began. off: seconds after the push (before it: less than 0). */
export const BEAT = { gap: 0.7, first: 0.9, round: 3 };
export function beatOf(at) {
  const t = Math.max(0, at) % BEAT.round, off = t - BEAT.first - BEAT.gap * 2;
  return { n: t < BEAT.first ? 0 : Math.min(3, 1 + Math.floor((t - BEAT.first) / BEAT.gap)), off };
}
/** Discus: how far from straight ahead somebody facing dir is, in degrees. Turning left, so less than 0 is not there yet. */
export const SPIN = { most: 1.1, green: 50 };
export const facing = (dir) => { const d = (dir * 180 / Math.PI) % 360; return d > 180 ? d - 360 : d; };
/** off: degrees away from the best angle. */
export function throwFar(event, power, off) {
  const p = clamp(power, 0, 1), aim = clamp(1 - (Math.max(0, Math.abs(off) - 4) / 48) ** 2 * 1.6, 0.35, 1);
  return EVENTS[event].record * 0.995 * (0.22 + 0.78 * p) * aim;
}
/** Flight of a thrown thing: how long it is in the air and how high it is along the way. */
export function flight(far, angle, high = 1.9, g = 9.81) {
  const a = clamp(angle, 12, 62) * Math.PI / 180, vv = far * far * g / (2 * Math.cos(a) ** 2 * (far * Math.tan(a) + high)), vx = Math.sqrt(vv) * Math.cos(a), vy = Math.sqrt(vv) * Math.sin(a);
  return { time: far / vx, at: (t) => ({ d: vx * t, y: Math.max(0, high + vy * t - g * t * t / 2), pitch: Math.atan2(vy - g * t, vx) }) };
}

/**
 * One big word for right now, and one small line that says how. The same on the big screen and on the phone. gap: metres to the board,
 * bar or line. The word comes a little before the best moment, because people need a moment themselves.
 * The third part is true right now, the fourth makes it huge.
 */
export function callFor(event, { ph, act = 0, at = 0, cue = -1, gap = 99, dir = 0, spin = 0, clock = 9 }) {
  const RUN = ['RUN!', 'Pump your arm'];
  const JUMP = ['JUMP!', 'Flick the phone up', true], READY = ['RUN!', 'Flick up when you see JUMP!'];
  if (ph === 'again') return ['Warning: false start!', 'We start again'];
  if (ph === 'marks') return ['On your marks', 'Hold still'];
  if (ph === 'set') return ['Set', 'Go at the bang'];
  if (ph === 'race' && clock < GO_TIME) return ['GO!', 'Pump your arm', true, true];
  if (ph === 'race') return event !== 'hurdles' ? RUN : cue === 0 ? JUMP : READY;
  if (ph !== 'field' || act > 1) return null;
  if (event === 'shot') { const { n, off } = beatOf(at); return n === 3 && off < 0.5 ? ['PUSH!', 'Push the phone up and away', true] : n === 2 ? ['TWO', 'Push on three'] : n === 1 ? ['ONE', 'Push on three'] : ['GET READY', 'Push on three']; }
  if (event === 'discus') { const d = facing(dir); return act === 1 && spin > SPIN.most * 0.55 ? (d > -75 && d < SPIN.green ? ['THROW!', 'Swing the phone hard', true] : ['WAIT', 'Throw when the arrow is green']) : ['SPIN!', 'Swing your arm, again and again']; }
  if (act === 0) return RUN;
  if (event !== 'javelin') return cue === 0 ? JUMP : READY;
  return gap > 4 ? RUN : ['THROW!', 'Throw over your shoulder', true];
}
