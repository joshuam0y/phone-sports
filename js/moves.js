// What people do in the park: dances, jokes, sports cheers, and moves for two. Our own steps. Pure: no DOM, no Three.js.
// The big screen, watching computers and the pictures on the phone all use these poses, so they always show the same.
// pose(t): t = seconds since it began. Returns {y, x: up and sideways, turn: about the feet, up, head: [x, y, z] turns, legs: [[forward, sideways], ...], hands: [[x, y, z], ...], bend}.
// Arms and legs are listed as [left on screen (-x), right]; hands are in body space: shoulders at (0.35, 1.27, 0), an arm is 0.7 long, +z is the front.
const { sin, cos, abs, max, min, round, PI } = Math;
const smooth = (a, b, v) => { const t = max(0, min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const SIDES = [-1, 1];

const POSES = {
  // ---- dances
  dance(t) {
    const b = t * 7.4, s = sin(b), hop = abs(sin(b)), wide = smooth(-0.35, 0.35, sin(b / 4));
    const hand = (side) => mix([side * 0.3 + s * 0.28, 1.12 + 0.12 * hop, 0.38], [side * 0.52, 1.35 + side * s * 0.45, 0.2], wide);
    return { y: hop * 0.12, up: [0.06, s * 0.32, s * 0.16], head: [0, -s * 0.2, -s * 0.12], legs: [[max(0, s) * -0.75, -0.12], [max(0, -s) * -0.75, 0.12]], hands: [hand(-1), hand(1)] };
  },
  /** A palm tree in the wind: both arms up, swaying together. */
  sway(t) {
    const s = sin(t * 3.4), q = sin(t * 3.4 - 0.7);
    return { x: s * 0.07, y: -0.02 + 0.03 * cos(t * 6.8), up: [0, 0, -s * 0.2], head: [-0.08, 0, -q * 0.24], legs: [[0, s * 0.1 - 0.06], [0, s * 0.1 + 0.06]], hands: SIDES.map((k) => [k * 0.3 + q * 0.32, 1.86 - abs(q) * 0.1 + k * q * -0.1, 0.12]), bend: [1, 0, 0.2] };
  },
  /** Two steps, then once round with open arms. */
  twirl(t) {
    const u = t % 2.4, go = smooth(1.1, 2.1, u), open = smooth(0.9, 1.2, u) * (1 - smooth(2, 2.3, u)), s = sin(u * 5.7) * (1 - open);
    return { x: s * 0.12, y: abs(s) * 0.05 + open * 0.06, turn: go * PI * 2, up: [0, s * 0.2, 0], head: [-0.06, 0, s * 0.1], legs: [[max(0, s) * -0.35, -0.08], [open * -0.7 + max(0, -s) * -0.35, 0.08]], hands: SIDES.map((k) => mix([k * 0.34 + s * 0.12, 1.06, 0.34], [k * 0.7, 1.46 + k * 0.2, 0.05], open)) };
  },
  /** Left, right, clap clap. */
  stomp(t) {
    const u = (t * 2.1) % 4, foot = u < 2 ? sin((u % 1) * PI) : 0, left = u < 1, clap = u < 2 ? 0 : abs(cos((u - 2) * PI)), apart = u < 2 ? 0.5 : 0.06 + (1 - clap) * 0.36;
    return { y: foot * 0.05, up: [0.1, 0, (left ? -1 : 1) * foot * 0.12], head: [u < 2 ? 0.12 : -0.08, 0, 0], legs: [[left ? foot * -0.95 : 0, -0.14], [left ? 0 : foot * -0.95, 0.14]], hands: SIDES.map((k) => [k * apart, u < 2 ? 0.98 : 1.42, u < 2 ? 0.2 : 0.46]) };
  },
  /** Paddling a little boat: two strokes on each side. */
  paddle(t) {
    const u = t * 4.4, half = (u / (PI * 4)) % 2, w = smooth(0, 0.16, half) * (1 - smooth(1, 1.16, half)), side = 1 - w * 2, a = u % (PI * 2), x = 0.36, y = 1.08 + cos(a) * 0.24, z = 0.3 + sin(a) * 0.24;
    return { y: -0.03 + 0.03 * sin(a), up: [0.12 + sin(a) * 0.12, -side * 0.4, side * 0.06], head: [-0.1, side * 0.3, 0], legs: [[-0.2 + sin(u / 2) * 0.12, -0.16], [0.12 - sin(u / 2) * 0.12, 0.16]], hands: [mix([x - 0.34, y + 0.24, z], [-x, y - 0.12, z], w), mix([x, y - 0.12, z], [0.34 - x, y + 0.24, z], w)] };
  },
  /** One long wave from hand to hand. */
  ripple(t) {
    const w = (k) => sin(t * 5 - k * 1.25);
    return { x: w(0) * 0.04, y: abs(w(0)) * 0.03, up: [0, 0, w(0.3) * 0.13], head: [0, w(1) * 0.35, w(0.6) * 0.12], legs: [[0, -0.1], [0, 0.1]], hands: [[-0.7, 1.28 + w(-2) * 0.3, 0.08], [0.7, 1.28 + w(2) * 0.3, 0.08]], bend: [0, w(1) > 0 ? 1 : -1, 0.2] };
  },
  // ---- funny
  laugh(t) {
    const s = sin(t * 19), way = sin(t * 2.6);
    return { y: abs(s) * 0.035, up: [-0.16 + 0.34 * max(0, way) + s * 0.03, 0, s * 0.02], head: [-0.32 + 0.2 * max(0, way) + s * 0.05, 0, 0.08 * way], legs: [[0, -0.08], [0, 0.08]], hands: [[-0.15, 1.02 + s * 0.02, 0.32], [0.15, 0.98 - s * 0.02, 0.34]] };
  },
  /** On one leg, with slow wings. Nearly falls over now and then. */
  flamingo(t) {
    const f = sin(t * 3), slip = smooth(2.2, 2.5, t % 3.4) * (1 - smooth(2.9, 3.3, t % 3.4)), s = sin(t * 22) * slip;
    return { y: 0.02, up: [0.06, 0, s * 0.3], head: [0.1 + sin(t * 3 + 1) * 0.16, 0.25 * sin(t * 1.4), 0], legs: [[0, 0.09], [-1.25, 0.12]], hands: SIDES.map((k) => [k * 0.64, 1.3 + (f * (1 - slip) + s * k) * 0.34, -0.08]), bend: [0.2, 1, -0.2] };
  },
  jelly(t) {
    const s = sin(t * 11), c = sin(t * 11 + 1.6);
    return { x: s * 0.06, y: -0.06 + abs(c) * 0.05, up: [c * 0.09, 0, -s * 0.24], head: [0, 0, s * 0.3], legs: [[c * 0.2, s * 0.36 - 0.1], [-c * 0.2, s * 0.36 + 0.1]], hands: SIDES.map((k) => [k * 0.46 + c * 0.1, 0.92 + k * s * 0.12, 0.26]) };
  },
  /** A wind-up toy: stiff little steps that tick, and it runs down. */
  toy(t) {
    const run = max(0.25, 1 - (t % 5) / 5), k = round(sin(t * 6 * run) * 2) / 2, tick = round(sin(t * 3) * 3) / 3;
    return { x: k * 0.03, y: abs(k) * 0.03, up: [0.02, tick * 0.2, k * 0.07], head: [0, tick * 0.55, 0], legs: [[k * -0.4, -0.03], [k * 0.4, 0.03]], hands: SIDES.map((s) => [s * 0.36, 1.1 + s * k * 0.28, 0.42 - abs(k) * 0.05]), bend: [1, -0.6, -0.2] };
  },
  /** Low and sideways, snapping. */
  crab(t) {
    const go = sin(t * 2.2), step = sin(t * 13), snap = max(0, sin(t * 9)) * 0.09;
    return { x: go * 0.34, y: -0.16 + abs(step) * 0.03, up: [0.16, 0, step * 0.06], head: [-0.12, go * 0.3, 0], legs: [[-0.1, -0.52 + step * 0.1], [-0.1, 0.52 + step * 0.1]], hands: [[-0.56 + snap, 1.66, 0.16], [0.56 - snap, 1.66, 0.16]], bend: [1, -0.5, 0] };
  },
  sit(t) {
    const b = sin(t * 1.7) * 0.02;
    return { y: -0.6, up: [-0.12 + b, 0, 0], head: [0.05, sin(t * 0.6) * 0.35, 0], legs: [[-1.5, -0.16], [-1.5, 0.16]], hands: [[-0.5, 0.74, -0.22], [0.5, 0.74, -0.22]], bend: [0.4, 0, -1] };
  },
  // ---- sport
  flex(t) {
    const p = sin(t * 5) * 0.5 + 0.5, one = sin(t * 1.25) > 0;
    return { y: 0, up: [-0.05, one ? 0.35 : -0.35, 0], head: [0.05, one ? 0.35 : -0.35, 0], legs: [[0, -0.14], [0, 0.14]], hands: [[-0.5, 1.56 + p * 0.07, 0.1], [0.5, 1.56 + p * 0.07, 0.1]], bend: [1, -0.75, 0.1] };
  },
  /** Lifts a cup that only they can see, and shows it to everybody. */
  trophy(t) {
    const up = smooth(0.1, 0.8, t), hop = abs(sin(t * 5)) * smooth(0.8, 1.1, t);
    return { y: hop * 0.1, turn: smooth(1.4, 4.4, t) * PI * 2, up: [0.3 * (1 - up) - 0.06, 0, 0], head: [0.3 - up * 0.6, 0, 0], legs: [[0, -0.1], [0, 0.1]], hands: SIDES.map((k) => mix([k * 0.16, 0.86, 0.42], [k * 0.17, 1.9, 0.16], up)), bend: [1, 0, 0.3] };
  },
  airplane(t) {
    const tilt = sin(t * 2.4), run = sin(t * 14);
    return { x: tilt * 0.16, y: abs(run) * 0.05, up: [0.2, 0, -tilt * 0.3], head: [-0.15, tilt * 0.3, 0], legs: [[run * 0.6, 0], [-run * 0.6, 0]], hands: SIDES.map((k) => [k * 0.71, 1.28 - k * tilt * 0.26, -0.06]) };
  },
  /** Wind up, then pull the fist down. */
  strike(t) {
    const u = t % 1.7, up = smooth(0, 0.6, u) * (1 - smooth(1.05, 1.35, u)), pull = smooth(0.75, 0.9, u) * (1 - smooth(1.35, 1.65, u)), shake = pull * sin(u * 40) * 0.02;
    return { y: -0.05 * pull, up: [0.16 * pull, -0.3 * pull + up * 0.12, 0], head: [-0.12 + pull * 0.24, 0, 0], legs: [[-0.75 * pull * (1 - smooth(1, 1.2, u)), -0.12], [0, 0.14]], hands: [mix(mix([-0.42, 1.05, 0.2], [-0.4, 1.88, 0.16], up), [-0.44, 0.98 + shake, 0.3], pull), [0.44, 1.0, 0.22]] };
  },
  bow(t) {
    const d = smooth(0.4, 1, t) * (1 - smooth(1.9, 2.5, t));
    return { y: 0, up: [d * 1.05, 0, 0], head: [d * 0.35, 0, 0], legs: [[-0.12 * d, -0.04], [0.16 * d, 0.05]], hands: [mix([-0.4, 0.8, 0.1], [0.02, 0.9, 0.42], d), mix([0.5, 1.3, 0.2], [0.66, 1.06, -0.16], d)] };
  },
  // ---- for two: waiting for somebody
  highfive(t) {
    const b = abs(sin(t * 4));
    return { y: b * 0.05, up: [0, 0.12, 0.05], head: [-0.06, sin(t * 1.3) * 0.4, 0], legs: [[0, -0.08], [0, 0.08]], hands: [[-0.46, 1.86 + b * 0.05, 0.16], [0.42, 0.84, 0.08]], bend: [1, 0, -0.2] };
  },
  duo(t) {
    const s = sin(t * 3.6);
    return { x: s * 0.06, y: abs(s) * 0.04, up: [0.06, 0, -s * 0.08], head: [0, sin(t * 1.2) * 0.35, s * 0.12], legs: [[0, s * 0.08 - 0.06], [0, s * 0.08 + 0.06]], hands: SIDES.map((k) => [k * 0.4, 1.12 + k * s * 0.06, 0.5]) };
  },
  hug(t) {
    const s = sin(t * 3);
    return { y: abs(s) * 0.03, up: [-0.05, 0, s * 0.05], head: [-0.08, sin(t * 1.2) * 0.35, s * 0.12], legs: [[0, -0.09], [0, 0.09]], hands: SIDES.map((k) => [k * 0.62, 1.36 + s * 0.05, 0.26]) };
  },
};

/** Both at once, face to face. me: 1 or -1, so that what goes left for one goes right for the other. */
const PAIRS = {
  /** One high, one low, and a little jump. */
  highfive(t, me) {
    const hit = (at) => smooth(at - 0.22, at, t) * (1 - smooth(at + 0.12, at + 0.4, t)), high = hit(CLAPS[0]), both = hit(CLAPS[1]), back = smooth(0, 0.35, t) * (1 - smooth(0.4, 0.68, t));
    return { y: both * 0.16 + (t > 1.9 ? abs(sin(t * 9)) * 0.08 : 0), up: [0.1 * (high + both) - 0.1 * back, 0.2 * high, 0], head: [-0.12, 0, me * 0.05], legs: [[-0.1 * back, -0.1], [0.12 * high, 0.1]],
      hands: [mix(mix(mix([-0.4, 1.0, 0.18], [-0.52, 1.74, -0.12], back), [-0.03, 1.72, 0.56], high), [-0.24, 1.78, 0.55], both), mix([0.42, 0.95, 0.15], [0.24, 1.78, 0.55], both)], bend: [1, -0.2, -0.2] };
  },
  /** Swing hands, one goes round, then the other, and both arms up. */
  duo(t, me) {
    const s = sin(t * 5.2) * me, up = smooth(6.3, 6.6, t), mine = me > 0 ? 2.5 : 4.2, turn = smooth(mine + 0.15, mine + 1.35, t), arch = smooth(2.4, 2.7, t) * (1 - smooth(5.7, 5.9, t)), busy = turn > 0 && turn < 1 ? 1 : 0;
    return { x: s * 0.12 * (1 - up), y: abs(s) * 0.06, turn: turn * PI * 2, up: [0, 0, -s * 0.12], head: [-0.06 - up * 0.1, 0, s * 0.12], legs: [[max(0, s) * -0.3, -0.08], [max(0, -s) * -0.3, 0.08]],
      hands: SIDES.map((k) => { const hold = [k * 0.3 + s * 0.16, 1.1 + s * k * 0.1, 0.54], over = k * me > 0 ? [0.06 * k, 1.9, busy ? 0.08 : 0.42] : [k * 0.5, 1.1, 0.16]; return mix(mix(hold, over, arch), [k * 0.36, 1.84, 0.14], up); }) };
  },
  hug(t, me) {
    const c = smooth(0, 0.5, t) * (1 - smooth(3, 3.4, t)), s = sin(t * 3.2) * me * c, pat = max(0, sin(t * 12)) * 0.05 * smooth(1.6, 1.8, t);
    return { y: 0, up: [0.1 * c, 0, s * 0.1], head: [0, 0.2 * c, 0.3 * c], legs: [[0, -0.06], [0, 0.06]], hands: [mix([-0.6, 1.34, 0.28], [-0.2, 1.4 , 0.6 - pat], c), mix([0.6, 1.34, 0.28], [0.22, 1.02, 0.6], c)] };
  },
};
/** When the hands of a high five meet, in seconds. */
export const CLAPS = [0.72, 1.42];
for (const [id, pose] of Object.entries(PAIRS)) { POSES[`${id}-a`] = (t) => pose(t, 1); POSES[`${id}-b`] = (t) => pose(t, -1); }
export { POSES };

/** pair: needs somebody else. gap: how far apart the two stand. */
const move = (id, name, seconds, more) => ({ id, name, seconds, ...more });
/** What the phone shows, one group at a time. */
export const MOVE_GROUPS = [
  { id: 'dance', name: 'Dance', moves: [move('dance', 'Party', 6), move('cheer', 'Confetti', 2.4), move('sway', 'Palm tree', 6), move('twirl', 'Twirl', 7.2), move('stomp', 'Stomp clap', 5.7), move('paddle', 'Paddle', 5.7)] },
  { id: 'funny', name: 'Funny', moves: [move('laugh', 'Laugh', 2.8), move('flamingo', 'Flamingo', 6.6), move('jelly', 'Jelly legs', 4.5), move('toy', 'Wind-up toy', 5), move('crab', 'Crab', 5.7), move('sit', 'Sit', Infinity)] },
  { id: 'sport', name: 'Sport', moves: [move('ripple', 'Big wave', 6), move('flex', 'Strong', 3.2), move('trophy', 'Trophy', 4.8), move('airplane', 'Airplane', 5.2), move('strike', 'Yes!', 3.4), move('bow', 'Bow', 2.7)] },
  { id: 'two', name: 'Together', moves: [move('highfive', 'High five', 14, { pair: 2.8, gap: 1.12, ask: 'a high five' }), move('duo', 'Dance for two', 14, { pair: 7.4, gap: 1.1, ask: 'to dance' }), move('hug', 'Hug', 14, { pair: 3.5, gap: 0.76, ask: 'a hug' }), move('wave', 'Wave', 2.6)] },
];
/** Everything somebody can choose. */
export const EMOTES = MOVE_GROUPS.flatMap((g) => g.moves);
/** What a screen may be told about somebody: also their half of a move for two. */
export const KNOWN = new Set([...EMOTES.map((m) => m.id), ...Object.keys(PAIRS).flatMap((id) => [`${id}-a`, `${id}-b`])]);
/** Half of a move for two that is really going on: they face each other. */
export const isPair = (id) => typeof id === 'string' && /-[ab]$/.test(id);
