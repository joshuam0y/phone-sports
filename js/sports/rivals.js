// The computers in every game are people of their own: some better, some worse, each with a way of playing, drawn anew for every match.
// The level (easy, normal, hard) stays what everybody is like on average. Karts have their own list (kart-drivers.js). Pure.
import { clamp, lerp } from './match.js';

/** A skill from 0 to 1 for each of n computers: spread over the whole range, in any order. */
export function skillsFor(n, random) {
  return Array.from({ length: n }, (_, i) => [random(), n === 1 ? 0.2 + 0.6 * random() : (i + 0.1 + 0.8 * random()) / n]).sort((a, b) => a[0] - b[0]).map((v) => v[1]);
}
export const pickOf = (list, random) => list[Math.floor(random() * list.length) % list.length];

// Across a net. Numbers are factors, or are added where a sign makes more sense: pace, aim. short, high: how often a drop or a lob; side: what they like better.
const PLAYERS = {
  even: { err: 1, stress: 1, speed: 1, pace: 0, aim: 0, short: 1, high: 1 },
  hitter: { err: 1.25, stress: 1.15, speed: 0.98, pace: 0.17, aim: 0.03, short: 0.4, high: 0.5 },
  wall: { err: 0.7, stress: 0.85, speed: 1.02, pace: -0.16, aim: -0.12, short: 0.6, high: 1.7 },
  artist: { err: 1.05, stress: 1.05, speed: 0.98, pace: -0.08, aim: 0.12, short: 2.2, high: 1.3 },
  runner: { err: 1.05, stress: 0.85, speed: 1.05, pace: -0.03, aim: -0.04, short: 0.8, high: 1 },
};
/** One computer for tennis and the like, from the numbers of the level. Nobody misses so much that no rally starts. */
export function racketPlayer(level, skill, random) {
  const kind = pickOf(Object.keys(PLAYERS), random), s = PLAYERS[kind], k = 1.35 - 0.7 * skill;
  return { ...level, kind, err: Math.min(level.err * s.err * k, level.err * 0.75 + 0.075), stress: level.stress * s.stress, speed: level.speed * s.speed * (0.98 + 0.04 * skill), pace: clamp(level.pace + s.pace, 0.1, 1), aim: clamp(level.aim + s.aim, 0.2, 0.95),
    short: s.short * (0.7 + 0.6 * random()), high: s.high * (0.7 + 0.6 * random()), side: (random() - 0.5) * 0.5 };
}
const BEACH = { even: [1, 1, 1, 1], hitter: [1.15, 0.92, 1.2, 0.7], digger: [0.75, 1.1, 0.82, 0.9], joker: [1.2, 1, 0.85, 2.4], tower: [1, 0.94, 1.05, 0.8] };
/** One computer for volleyball. soft: how often a spike is only tipped over the block. */
export function beachPlayer(level, skill, random) {
  const kind = pickOf(Object.keys(BEACH), random), [err, run, power, soft] = BEACH[kind], k = 1.3 - 0.6 * skill;
  return { ...level, kind, run: level.run * run * (0.96 + 0.08 * skill), err: Math.min(level.err * err * k, level.err * 0.75 + 0.06), dig: clamp(level.dig * err * (1.15 - 0.3 * skill), 0, 0.9), power: clamp(level.power * power, 0.2, 1), serve: clamp(level.serve * (0.8 + 0.4 * random()), 0.2, 1),
    block: level.block * (kind === 'tower' ? 1.7 : 1), jump: clamp(level.jump * (kind === 'tower' ? 1.2 : 1), 0, 1), leaps: clamp(level.leaps * (kind === 'hitter' ? 2 : 1), 0, 0.8), soft: 0.09 * soft };
}
/** One paddle on the air hockey table. out: metres farther in front of the goal; bank: how often it plays off the wall; rest: how often it lets a moment pass. */
export function padPlayer(level, skill, random) {
  const kind = pickOf(['even', 'attacker', 'keeper', 'trickster'], random), a = kind === 'attacker', c = kind === 'keeper', t = kind === 'trickster';
  return { ...level, kind, speed: level.speed * (0.9 + 0.2 * skill) * (c ? 1.06 : 1), think: level.think * (1.25 - 0.5 * skill), err: level.err * (1.3 - 0.6 * skill) * (a ? 1.15 : c ? 0.85 : 1), dash: level.dash * (a ? 1.15 : c ? 0.85 : 1) * (0.94 + 0.12 * skill),
    out: a ? 0.12 : t ? 0.05 : 0, bank: level.dash ? (t ? 0.45 : a ? 0.08 : 0.16) : 0, rest: a ? 0.03 : 0.09, soft: t ? 0.3 : 0.12 };
}
/** One runner among many: pace is a factor, late how often a jump is late, slow how long a thought takes, fun how often they jump for joy, wave the ups and downs of their pace. */
export function runnerOf(skill, random) {
  return { skill, pace: lerp(0.94, 1.045, skill) + (random() - 0.5) * 0.02, late: 2 - 1.7 * skill, slow: 1.35 - 0.7 * skill, fun: random() ** 3 * 0.09, wave: 0.012 + random() * 0.03, beat: random() * 6.3, often: 0.35 + random() * 0.7,
    fear: 4 + random() * 4.5, still: random() * 0.8, grudge: -1, greed: 0.5 + random() * 1.4, brave: random(), wide: 0.8 + random() * 0.9 };
}
/** Their pace right now. */
export const paceNow = (k, t) => k.pace * (1 + k.wave * Math.sin(t * k.often + k.beat));
