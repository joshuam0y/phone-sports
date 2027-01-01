// Ski & Snowboard: up to eight people and computers down one slope, first to the end. Pure, no DOM. Tilting the phone leans, a tap hops.
// Two sports on one mountain. A snowboard goes over ramps, and a flick of the phone off a ramp is a trick. Skis race through a slalom: every gate in a row makes them faster.
// Nobody can fall off or get stuck: soft snow beside the slope only slows you down. A ramp is solid: up its front, or along its side as along a wall.
// z = metres down the slope, x = metres to the right, y = height. Everything happens in fixed steps, so the frame rate changes nothing.
import { skillsFor, runnerOf, paceNow } from './rivals.js';
import { createMatch, clamp, num, round, GRACE } from './match.js';
import { STEP } from './runner-core.js';
import { clockText } from '../clock.js';
import { add, got, most, tallies } from '../tally.js';

export const MODES = [{ id: 'pine', name: 'Powder Peak' }, { id: 'neon', name: 'Neon Night' }];
export const GEAR = ['board', 'ski'];
export const TIMES = { INTRO: 2.2, COUNT: 3, LAST: 25, CAP: 150 }; // seconds; LAST: after the first person is down
export const FIELD = 8, SOFT = 4; // racers; metres of soft snow on each side of the slope
export const nth = (n) => `${n}${['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? 'th'}`;
export const RIDE = { top: 20, turn: 0.72, gravity: 17, hop: 5.6, spin: 0.72, quick: 0.36, boost: 1.27, rest: 0.4, body: 0.42, flow: 5 }; // spin: seconds for a whole turn, quick: the same for somebody who flicks late; rest: seconds after a landing before the next hop; body: half as wide as somebody is; flow: gates in a row that still make skis faster
const KIT = { board: { turn: 1, hop: 1, pace: 1, tricks: true, flow: 0 }, ski: { turn: 1.3, hop: 0.95, pace: 1, tricks: false, flow: 0.022 } };
const NAMES = ['Coral', 'Mango', 'Splash', 'Peaches', 'Neon', 'Sandy', 'Breeze', 'Kiwi'], COLORS = ['#22b8c4', '#ff9378', '#8a63d8', '#ffd08a', '#3f97dc', '#ff7fb2', '#36c9a2', '#c4b3ff'];
const SKILLS = { easy: { pace: 0.93, sees: 0.8 }, normal: { pace: 0.985, sees: 0.93 }, hard: { pace: 1.03, sees: 1 } };
/** What a row of the frame says about a racer. The first fifteen are the same as in race-core.js, so race-near.js works for both. */
export const R = { x: 1, y: 2, z: 3, vx: 4, vy: 5, vz: 6, air: 7, stun: 8, safe: 9, out: 10, place: 11, done: 12, cp: 13, who: 14, lean: 15, spin: 16, boost: 17, gates: 18 };

const SLOPES = {
  pine: { length: 1120, waves: [[17, 88, 0], [7, 41, 1.3]], seed: 11, w: 12.5 },
  neon: { length: 1180, waves: [[21, 74, 2], [8, 37, 0.4]], seed: 29, w: 11.5 },
};
const dice = (n) => () => { n = (n * 1103515245 + 12345) % 2147483648; return n / 2147483648; };

/** One slope: the middle of it, how high the snow is, and what stands on it. */
export function slopeOf(id, gear = 'board') {
  const s = SLOPES[id] ?? SLOPES.pine, r = dice(s.seed), flag = s.length, soft = (z) => clamp(z / 60, 0, 1) * clamp((flag + 20 - z) / 90, 0, 1); // straight at the start and at the end
  const mid = (z) => s.waves.reduce((n, [a, l, p]) => n + a * (Math.sin(z / l + p) - Math.sin(p)), 0) * 1;
  const blend = (z) => mid(z) * (z < 60 ? clamp(z / 60, 0, 1) ** 2 : 1);
  const turn = (z) => (blend(z + 0.5) - blend(z - 0.5)); // sideways per metre
  const width = (z) => s.w + 2.2 * Math.sin(z / 53) + 5 * (1 - soft(z));
  /** The snow without the jumps on it. */
  const fall = (z) => { const q = clamp(z, -40, flag + 6); return -(0.25 * q + 3 * (1 - Math.cos(q / 47)) - 0.5 * Math.sin(q / 13) * soft(q)); };
  const snow = (x, z) => { const over = Math.max(0, Math.abs(x - blend(z)) - width(z)); return fall(z) + Math.min(9, over * over * 0.05); };
  const steep = (z) => (fall(z - 1) - fall(z + 1)) / 2;
  const jumps = [], gates = [], blocks = []; let side = 1, last = '';
  if (gear === 'ski') for (let z = 58, n = 0; z < flag - 50; n++) { // the slalom: left, right, left, right, now and then a log to hop over
    const w = width(z), m = blend(z); side = -side; gates.push({ i: n, z, x: m + side * (2.4 + r() * (w - 8.4)), w: 5, slalom: true }); z += 23 + r() * 5;
    if (n % 5 === 4) { blocks.push({ kind: 'log', z, x: blend(z), half: width(z) * 0.62, r: 0.45, h: 0.75 }); z += 25; }
  }
  else for (let z = 62, n = 0; z < flag - 70; n++) { // one thing after the other, never two of the hard ones in a row
    const roll = r(), kind = n < 2 ? 'gate' : n % 6 === 4 ? 'log' : last === 'gate' || last === 'jump' ? (roll < 0.36 ? 'jump' : roll < 0.62 ? 'men' : roll < 0.76 ? 'log' : 'gate') : roll < 0.42 ? 'gate' : 'jump', w = width(z), m = blend(z); side = r() < 0.75 ? -side : side;
    if (kind === 'gate') { gates.push({ i: gates.length, z, x: m + side * (2 + r() * (w - 7)), w: 5.6 }); z += 25; }
    if (kind === 'jump') { const big = r() < 0.4; jumps.push({ i: jumps.length, z, x: m + side * r() * (w - 6.5), w: big ? 9 : 6, len: big ? 9 : 7, h: big ? 2.4 : 1.7, lean: turn(z + 4) }); z += big ? 46 : 38; }
    if (kind === 'men') { const gap = side * (2 + r() * 3); for (const k of [-1, 1]) blocks.push({ kind: 'man', z: z + (k > 0 ? 7 : 0), x: m + gap + k * (3.6 + r() * 2.4), r: 0.85, h: 2 }); z += 32; }
    if (kind === 'log') { blocks.push({ kind: 'log', z, x: m + side * (w * 0.36), half: w * 0.52, r: 0.45, h: 0.75 }); z += 30; }
    last = kind;
  }
  blocks.sort((a, b) => a.z - b.z);
  /** The middle of a ramp at this height of the slope: it follows the bend, so whoever starts up its middle also leaves it in the middle. */
  const rampX = (j, z) => j.x + j.lean * (z - j.z);
  /** How high the snow is here, jumps and all. */
  const ground = (x, z) => { for (const j of jumps) { const u = z - j.z; if (u >= 0 && u <= j.len && Math.abs(x - rampX(j, z)) <= j.w / 2) return snow(x, z) + j.h * (u / j.len) ** 1.5; } return snow(x, z); };
  /** The ramp somebody of this width touches here. */
  const rampAt = (x, z, wide = 0) => jumps.find((j) => z >= j.z && z <= j.z + j.len && Math.abs(x - rampX(j, z)) <= j.w / 2 + wide) ?? null;
  return { id: SLOPES[id] ? id : 'pine', gear, rampAt, rampX, name: MODES.find((m) => m.id === id)?.name ?? MODES[0].name, flag, mid: blend, turn, width, fall, snow, steep, ground, jumps, gates, blocks };
}

const STATE = ['x', 'y', 'z', 'v', 'vy', 'dir', 'lean', 'air', 'float', 'stun', 'safe', 'boost', 'spin', 'tricks', 'seen', 'help', 'done', 'last', 'idle', 'flicked', 'rest', 'queued', 'high', 'flow', 'wait'];
const DID = { hop: 1, land: 2, hit: 4, gate: 8, trick: 16, clean: 32, soft: 64, miss: 128, side: 256, low: 512 };

/** Seconds until somebody in the air comes down. */
function airLeft(r, course) { let t = 0; while (t < 2) { t += 0.04; if (r.y + r.vy * t - RIDE.gravity * t * t / 2 <= course.ground(r.x + Math.sin(r.dir) * r.v * t, r.z + Math.cos(r.dir) * r.v * t)) break; } return t; }
/** One racer, one step. input: {x: lean, n: how often they tapped, f: how often they flicked the phone}. */
function ride(r, input, course, kit) {
  const dt = STEP, ground = r.air < 0.5; r.did = 0; r.seen = Number.isInteger(r.seen) ? r.seen : input.n; r.flicked = Number.isInteger(r.flicked) ? r.flicked : input.f;
  for (const k of ['stun', 'safe', 'boost', 'rest', 'queued', 'wait']) r[k] = Math.max(0, r[k] - dt);
  const home = r.done > 0, want = home || r.stun > 0 ? 0 : clamp(input.x, -1, 1);
  r.idle = Math.abs(want) < 0.08 ? r.idle + dt : 0;
  r.lean += (want - r.lean) * (1 - Math.exp(-dt * 11));
  const mid = course.mid(r.z), w = course.width(r.z), off = r.x - mid, along = Math.atan(course.turn(r.z)), over = Math.max(0, Math.abs(off) - w);
  // The slope itself leads round its bends. Near the edge it leads a bit more, and in the soft snow it brings you back.
  const lead = along - Math.sign(off) * clamp((Math.abs(off) - w + 2.5) / 5, 0, 1) * 0.5 * (over > 0 || Math.sign(off) * want < 0.3 ? 1 : 0.4);
  const aim = lead + r.lean * RIDE.turn * kit.turn; r.dir += (aim - r.dir) * (1 - Math.exp(-dt * (ground ? 6 : 2.2)));
  let top = (RIDE.top + (course.steep(r.z) - 0.25) * 22) * kit.pace * (1 + kit.flow * r.flow) * (1 + r.help) * (1 - 0.3 * Math.min(1, Math.abs(r.dir - along)) ** 1.5);
  if (r.boost > 0) top *= RIDE.boost; if (over > 0.4 && ground) { top *= 0.68; r.did |= DID.soft; } if (r.stun > 0) top = 4; if (home) top = 0; else if (r.idle > 3) top *= 0.9; // just sliding along is never the quick way
  r.v += (top - r.v) * (1 - Math.exp(-dt * (r.v > top ? (home ? 1.5 : r.stun > 0 ? 3 : 1.3) : r.boost > 0 ? 3 : 0.9)));
  const z0 = r.z, x0 = r.x; r.x += Math.sin(r.dir) * r.v * dt; r.z += Math.cos(r.dir) * r.v * dt;
  const far = course.width(r.z) + SOFT - 0.5, m = course.mid(r.z); if (Math.abs(r.x - m) > far) r.x = m + Math.sign(r.x - m) * far;
  // A ramp is a thing of its own: up its front, or land on it from above. Anybody lower than its top beside it runs into its side, slides along it and loses speed.
  const j = course.rampAt(r.x, r.z, RIDE.body), jx = j ? course.rampX(j, r.z) : 0, was = j ? x0 - course.rampX(j, z0) : 0;
  if (j && !(Math.abs(was) <= j.w / 2 && (z0 < j.z || r.y > course.ground(x0, z0) - 0.4))) {
    const inside = clamp(r.x, jx - j.w / 2, jx + j.w / 2);
    if (r.y < course.ground(inside, r.z) - 0.3) { const s = Math.sign(was) || 1; r.x = jx + s * (j.w / 2 + RIDE.body + 0.02); if ((r.dir - along) * s < -0.08) { r.did |= DID.side; r.v *= 0.72; r.boost = 0; } r.dir = along; r.lean *= 0.3; }
  }
  // up and down
  const pressed = input.n > r.seen; r.seen = Math.max(r.seen, input.n); let flick = kit.tricks && input.f > r.flicked; r.flicked = Math.max(r.flicked, input.f);
  const ramp = ground && Boolean(course.rampAt(r.x, r.z)); if (flick && (ground ? !ramp : !r.high)) { r.wait = 1; flick = false; } if (r.wait > 0) flick = false; // flicking all the time is no trick: it has to be the ramp
  if (flick) r.queued = 0.6; // a little early, still on the ramp or only just off it: it starts when they fly
  const floor = course.ground(r.x, r.z); r.float = ground ? 0 : r.float + dt;
  if (ground) {
    const rise = clamp((floor - r.y) / dt, -30, 9), drop = r.y + (r.vy - RIDE.gravity * dt) * dt; // where it would fly to by itself
    if (pressed && r.rest <= 0 && r.stun <= 0 && !home) { r.high = ramp ? 1 : 0; r.vy = Math.max(rise, -course.steep(r.z) * r.v) + RIDE.hop * kit.hop * (rise > 3 ? 0.5 : 1); r.y += r.vy * dt; r.air = 1; r.float = 0; r.did |= DID.hop; }
    else if (drop > floor + 0.03) { r.y = drop; r.vy -= RIDE.gravity * dt; r.air = 1; r.float = 0; r.high = course.rampAt(x0, z0) ? 1 : 0; }
    else { r.y = floor; r.vy = rise; }
  } else {
    r.vy -= RIDE.gravity * dt; r.y += r.vy * dt;
    if (r.spin > 0) { r.spin = Math.max(0, r.spin - dt * clamp(r.spin / Math.max(0.02, airLeft(r, course) - 0.06), 1 / RIDE.spin, 1 / RIDE.quick)); if (r.spin === 0) r.tricks = 1; }
    else if (r.queued > 0 && r.tricks === 0 && r.float > 0.04 && r.stun <= 0 && !home && airLeft(r, course) > RIDE.quick + 0.06) { r.spin = 1; r.queued = 0; r.did |= DID.trick; } // one for each jump
    if (r.y <= floor) {
      r.air = 0; r.y = floor; r.vy = -course.steep(r.z) * r.v; if (r.float > 0.25) r.did |= DID.land;
      r.rest = RIDE.rest; r.queued = 0; if (r.spin > 0 && r.spin < 0.15) { r.tricks = 1; r.spin = 0; } // nearly round is round
      if (r.spin > 0) { r.did |= DID.low; r.stun = 0.55; r.v *= 0.6; r.boost = 0; r.last = 0; } // still turning: there was not enough air for it
      else if (r.tricks > 0) { r.last = r.float > 1.25 ? 2 : 1; r.boost = Math.max(r.boost, 0.9 + 0.5 * r.last); r.did |= DID.clean; }
      r.tricks = r.spin = 0;
    }
  }
  if (home) return;
  for (const q of course.gates) if (z0 < q.z && r.z >= q.z) { if (Math.abs(r.x - q.x) <= q.w / 2 + 0.3) { r.boost = Math.max(r.boost, kit.flow ? 0.6 : 1); r.flow = Math.min(RIDE.flow, r.flow + 1); r.did |= DID.gate; } else { r.flow = 0; r.did |= DID.miss; } }
  for (const b of course.blocks) {
    if (b.z < r.z - 3) continue; if (b.z > r.z + 3) break; if (r.safe > 0) continue;
    const dx = r.x - b.x, high = r.y - course.snow(b.x, b.z); if (high > b.h) continue;
    const near = b.kind === 'log' ? Math.abs(dx) < b.half + 0.2 && Math.abs(r.z - b.z) < 0.7 : dx * dx + (r.z - b.z) ** 2 < (b.r + 0.4) ** 2;
    if (!near) continue; r.did |= DID.hit; r.stun = 0.75; r.safe = 2.2; r.v *= 0.35; r.boost = 0; r.flow = 0; r.spin = r.tricks = 0; if (b.kind === 'man') r.x += (Math.sign(dx) || 1) * 0.5; break;
  }
}

export function createSnow({ mode, players, level = 'normal', gear = 'board', random = Math.random }) {
  gear = GEAR.includes(gear) ? gear : 'board'; const course = slopeOf(mode, gear), g = createMatch({ mode: course.id, players, random }, () => ({ inp: { x: 0, n: 0, f: 0 } })), skill = SKILLS[level] ?? SKILLS.normal;
  g.gear = gear; const kit = KIT[g.gear];
  g.lowIsBest = true; g.course = course; g.world = { tiles: new Map() }; g.left = -1; g.show = (s) => clockText(s); g.ticks = 0; let acc = 0, said = 0; const order = [];
  const spare = COLORS.filter((c) => !g.players.some((p) => p.color === c));
  g.racers = Array.from({ length: FIELD }, (_, i) => { const p = g.players[i], n = i - g.players.length; return p ? { i, who: i, get name() { return p.name; }, color: p.color } : { i, who: -1, name: NAMES[n], color: spare[n % spare.length] }; });
  const skills = skillsFor(FIELD - g.players.length, random);
  g.runners = g.racers.map((a, i) => {
    const x = (i % 4 - 1.5) * 3.1, z = i < 4 ? 0 : -3.4, y = course.ground(x, z);
    return { i, who: a.who, x, y, z, v: 0, vy: 0, dir: 0, lean: 0, air: 0, float: 0, stun: 0, safe: 0, boost: 0, spin: 0, tricks: 0, seen: 0, help: 0, done: 0, last: 0, idle: 0, flicked: 0, rest: 0, queued: 0, high: 0, flow: 0, wait: 0, did: 0, place: i + 1, gates: 0, row: 0, px: x, py: y, pz: z,
      own: runnerOf(a.who < 0 ? skills[i - g.players.length] : 0.5, random), bot: { x: 0, n: 0, f: 0 }, plan: null, shy: random() };
  });
  const feel = (r, kind, say = '') => { if (r.who >= 0) g.event('feel', say ? `${kind}|${say}` : kind, g.players[r.who].id); };

  /** What a computer does: to the next gate or jump, round the snowmen, over the logs. */
  function think(r) {
    const out = r.bot, next = course.gates.find((q) => q.z > r.z + 2), ramp = course.jumps.find((q) => q.z + q.len > r.z + 1), sees = r.plan?.of === (next?.i ?? -1) ? r.plan : (r.plan = { of: next?.i ?? -1, good: random() < skill.sees * (0.6 + 0.4 * r.own.skill), lane: (random() - 0.5) * 1.3 * r.own.wide, wild: random() });
    const ahead = r.z + 9; let to = course.mid(ahead) + sees.lane * course.width(ahead) * 0.6;
    if (next && next.z - r.z < 45 && sees.good) to = next.x; else if (ramp && ramp.z - r.z < 38 && ramp.z > r.z - 4 && sees.wild < 0.4 + 0.55 * r.own.brave) to = course.rampX(ramp, Math.max(ramp.z, r.z));
    for (const b of course.blocks) { const d = b.z - r.z; if (d < 0.4 || d > 24) continue;
      if (b.kind === 'log') { if (d < r.v * 0.2 + 0.7 && r.air < 0.5 && Math.abs(r.x - b.x) < b.half + 1 && r.hop !== b.z) { r.hop = b.z; if (random() < skill.sees * (0.86 + 0.14 * r.own.skill)) out.n++; } }
      else if (Math.abs(to - b.x) < 2.2) to = b.x + (Math.sign(to - b.x) || 1) * 2.4; }
    if (kit.tricks && r.air > 0.5 && r.high && r.float > 0.05 && r.float < 0.12 && r.vy > 3 && r.spin === 0 && random() < 0.4 * skill.sees * r.own.brave) out.f++;
    if (r.air < 0.5) for (const j of course.jumps) { const d = j.z - r.z, gap = j.w / 2 + 1; if (d > -j.len && d < 12 && to !== j.x) { const at = course.rampX(j, Math.max(j.z, r.z)), side = r.x - at; if (Math.abs(side) < gap + 1) to = Math.abs(side) < j.w / 2 - 0.6 ? at : at + (Math.sign(side) || 1) * (gap + 1.4); } } // up it or well past it, never into its side
    out.x = clamp((to - r.x) * 0.16 - Math.sin(r.dir - Math.atan(course.turn(r.z))) * 0.45, -1, 1); return out;
  }
  const IDLE = { x: 0, n: 0, f: 0 };
  function control(r) {
    const p = g.players[r.who]; if (r.done) { IDLE.n = r.seen; IDLE.f = r.flicked; return IDLE; }
    if (p && g.here(p)) { if (r.auto) { r.auto = false; p.inp.n = r.seen; p.inp.f = r.flicked; } return p.inp; }
    if (!r.auto) { r.auto = true; r.bot.n = r.seen; r.bot.f = r.flicked; } return think(r); // their phone is gone for good: a computer rides on for them
  }
  function stepOne(r, alone = false) {
    r.px = r.x; r.py = r.y; r.pz = r.z; const p = g.players[r.who];
    ride(r, alone ? p.inp : control(r), course, r.who >= 0 && !r.auto ? kit : { ...kit, pace: kit.pace * skill.pace * (r.who < 0 ? 0.25 + 0.75 * paceNow(r.own, g.clock) : 1) }); if (alone) return;
    const did = r.did;
    if (did & DID.hop) g.event('jump', '', r.i);
    if (did & DID.trick) g.event('trick', '', r.i);
    if (did & DID.land && r.who >= 0) g.event('land', '', r.i);
    if (did & DID.clean) { add(p, 'tricks', r.last); g.event('clean', String(r.last), r.i); feel(r, 'good', r.last > 1 ? 'Big trick! Boost!' : 'Trick! Boost!'); }
    if (did & DID.low) { g.event('low', '', r.i); feel(r, 'bad', 'Too low! Flick off a ramp'); }
    if (did & DID.side) { g.event('side', '', r.i); feel(r, 'bad'); }
    if (did & DID.hit) { add(p, 'hits'); g.event('hit', '', r.i); feel(r, 'bad', 'Bonk!'); }
    if (did & DID.gate) { r.gates++; r.row++; add(p, 'gates'); most(p, 'row', r.row); g.event('gate', String(r.row), r.i); feel(r, 'good'); }
    if (did & DID.miss) r.row = 0;
    if (!r.done && r.z >= course.flag) {
      r.done = round(g.clock); order.push(r); r.place = order.length; g.event('home', '', r.i); feel(r, 'good', `${nth(r.place)} place!`);
      if (r.who >= 0) { if (g.left < 0) g.left = TIMES.LAST; if (r.place === 1) add(p, 'first'); }
    }
  }
  function crowd() { // friendly shoulders
    for (let i = 0; i < FIELD; i++) for (let j = i + 1; j < FIELD; j++) {
      const a = g.runners[i], b = g.runners[j]; if (a.done || b.done || a.safe > 0 || b.safe > 0 || Math.abs(a.y - b.y) > 1.2) continue;
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.sqrt(dx * dx + dz * dz); if (d >= 1.1 || d < 1e-6) continue;
      const push = (1.1 - d) * 0.14 / d; a.x -= dx * push; b.x += dx * push; a.z -= dz * push * 0.3; b.z += dz * push * 0.3;
    }
  }
  function places() {
    const out = g.runners.filter((r) => !r.done).sort((a, b) => b.z - a.z || a.i - b.i); out.forEach((r, k) => { r.place = order.length + k + 1; });
    // Whoever is behind gets a little faster, and the computers stay near the best person, so that it is close until the end.
    const front = Math.max(...g.runners.map((r) => r.z)), best = Math.max(...g.runners.filter((r) => r.who >= 0 && !r.auto).map((r) => r.z), -Infinity);
    for (const r of out) r.help = r.who >= 0 && !r.auto ? clamp((front - r.z - 12) * 0.0016, 0, 0.14) : best > -Infinity ? clamp((best - r.z) * 0.0014, -0.06, 0.08) : 0;
  }
  function step() {
    g.tick(STEP); g.ticks++;
    if (g.phase === 'intro') {
      const n = Math.ceil(TIMES.INTRO + TIMES.COUNT - g.time); if (n <= 3 && n > 0 && n !== said) { said = n; g.event('count', '', null); }
      if (g.time >= TIMES.INTRO + TIMES.COUNT) { g.go('race'); g.clock = 0; g.ticks = 0; g.event('go', '', null); g.players.forEach((p, i) => { g.runners[i].seen = p.inp.n; g.runners[i].flicked = p.inp.f; }); }
      return;
    }
    if (g.phase !== 'race') return;
    const t = g.clock = g.ticks * STEP; for (const r of g.runners) stepOne(r);
    crowd(); places();
    if (g.left >= 0) g.left = Math.max(0, g.left - STEP);
    const out = g.runners.some((r) => r.who >= 0 && !r.done && g.here(g.players[r.who]));
    g.rest = out ? undefined : (g.rest ?? 2.4) - STEP;
    if (g.left === 0 || g.rest <= 0 || t >= TIMES.CAP) { g.go('over'); g.event('over', '', null); }
  }
  g.update = (dt) => { acc += clamp(num(dt, 0), 0, 0.1); while (acc >= STEP - 1e-6) { acc -= STEP; step(); } };
  /** From a phone: how far it is tilted, how often it was tapped (k) and flicked (f). */
  g.input = (id, msg) => {
    const p = g.players.find((q) => q.id === id); if (!p || msg?.t !== 'steer') return;
    p.inp.x = clamp(num(msg.x, 0), -1, 1);
    const r = g.runners[g.players.indexOf(p)];
    for (const [key, own, seen] of [['k', 'n', 'seen'], ['f', 'f', 'flicked']]) { const v = msg[key]; if (Number.isInteger(v) && (v > p.inp[own] || v < p.inp[own] - 3)) { p.inp[own] = v; if (r && v < (r[seen] ?? 0)) r[seen] = v; } } // late or twice is fine; a phone that starts again counts from nothing
  };
  g.rowOf = (r, u = 1) => [r.i, round(r.px + (r.x - r.px) * u), round(r.py + (r.y - r.py) * u), round(r.pz + (r.z - r.pz) * u), round(Math.sin(r.dir) * r.v), round(r.vy), round(Math.cos(r.dir) * r.v), r.air > 0.5 ? 1 : 0, r.stun > 0 ? 1 : 0, r.safe > 0 ? 1 : 0, 0, r.place, r.done ? 1 : 0, 0, r.who, round(r.lean), round(r.spin), r.boost > 0 ? 1 : 0, r.gates];
  g.ownOf = (r) => [r.i, g.clock, 0, 0, ...STATE.map((k) => r[k])];
  g.ownSize = 4 + STATE.length;
  g.frame = () => {
    const u = g.phase === 'race' ? clamp(acc / STEP, 0, 1) : 1;
    return {
      ...g.common(), t: g.phase === 'intro' ? round(g.time - TIMES.INTRO - TIMES.COUNT) : round(g.clock - STEP + u * STEP), count: g.phase === 'intro' ? clamp(Math.ceil(TIMES.INTRO + TIMES.COUNT - g.time), 0, 4) : 0, left: g.left >= 0 && g.phase === 'race' ? round(g.left) : -1,
      r: g.runners.map((r) => g.rowOf(r, u)), own: g.phase === 'race' ? g.runners.filter((r) => r.who >= 0 && !r.auto && g.players[r.who].elsewhere).map(g.ownOf) : [], tiles: [], view: g.players.map((_, i) => i),
    };
  };
  // For a friend's computer, which rides its own people on (race-near.js).
  g.restore = (row) => { const r = g.runners[row[0]]; STATE.forEach((k, n) => { r[k] = row[4 + n]; }); r.out = 0; r.px = r.x; r.py = r.y; r.pz = r.z; return r; };
  g.forward = (r) => stepOne(r, true);
  g.standing = () => [...g.runners].sort((a, b) => a.place - b.place);
  const far = (r) => `${Math.round(clamp(r.z / course.flag, 0, 1) * 100)}%`;
  g.result = () => {
    if (g.phase !== 'over') return null; const rows = g.standing(), first = rows[0], me = g.runners[0];
    return { lowWins: true, headline: true, title: g.players.length === 1 ? (me.done ? `You came ${nth(me.place)}!` : `You made it ${far(me)} of the way!`) : `${g.racers[first.i].name} wins!`,
      rows: rows.map((r) => ({ name: g.racers[r.i].name, text: r.done ? clockText(r.done) : far(r), winner: r === first, cpu: r.who < 0, color: g.racers[r.i].color })) };
  };
  g.soloScore = () => g.runners[0].done || null;
  g.stats = () => tallies(g.players, [['Time', (p) => { const r = g.runners[g.players.indexOf(p)]; return r.done ? clockText(r.done) : ''; }], ['Gates', (p) => String(got(p, 'gates'))], ['Gates in a row', 'row'], ['Tricks', (p) => String(got(p, 'tricks'))], ['Bonks', (p) => String(got(p, 'hits'))]]);
  return g;
}
export { GRACE };
