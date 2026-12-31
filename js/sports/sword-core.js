// Swordplay: duel, crowd, slice and melee (pure, no DOM); the fight with health bars is in sword-fight-core.js. The phone tells which way the sword was swung and how it is held.
// Directions are angles on the plane in front of a fighter, seen by that fighter: 0 = right, PI/2 = up.
import { clamp, createMatch, num, round } from './match.js';
import { add, tallies } from '../tally.js';
import { KEEP, SLASH, angles, stops, wrap } from './sword-rules.js';
import { createFight } from './sword-fight-core.js';

export { CROSS, SLASH, crossing, stops } from './sword-rules.js';

export const MODES = [{ id: 'duel', name: 'Splash duel' }, { id: 'fight', name: 'Fight' }, { id: 'crowd', name: 'Beat the crowd' }, { id: 'slice', name: 'Slice it' }, { id: 'melee', name: 'Free for all' }];
export const RADIUS = 5, HALF = 3, PLATFORM = 4; // metres: the round platform, half the walkway; people on one platform
export const FOLLOW = 0.62, FEINT = 0.6; // seconds of warning before a second cut, and after a feint has changed its mind
// plain: only straight cuts. double: often a second cut from the other side, with its own warning. feint: may change direction once
export const RIVALS = [
  { name: 'Woolly Will', style: 'plain', tell: 1, gap: [1.4, 2.4], guard: 0.3, smart: 0.1, push: 0.75 },
  { name: 'Quick Quinn', style: 'double', tell: 0.8, gap: [1, 1.9], guard: 0.45, smart: 0.4, push: 0.9 },
  { name: 'Captain Storm', style: 'feint', tell: 0.66, gap: [0.7, 1.5], guard: 0.6, smart: 0.7, push: 1 },
];
const FOES = [null, // hp: slashes, pts: for the last one, hurt: share of a person's health
  { hp: 1, pts: 1, hurt: 0.12, tell: 1, gap: [1.6, 3], guard: 0, smart: 0, reach: 1.7, speed: 2.4 },
  { hp: 1, pts: 2, hurt: 0.14, tell: 1, gap: [1.8, 3.2], guard: 1, smart: 0, reach: 1.7, speed: 2 },
  { hp: 3, pts: 4, hurt: 0.2, tell: 1.2, gap: [1.5, 2.6], guard: 0.25, smart: 0.3, reach: 2, speed: 1.6 },
  { hp: 8, pts: 10, hurt: 0.24, tell: 1.15, gap: [1.1, 2], guard: 0.6, smart: 0.5, reach: 2.3, speed: 1.6 },
  { hp: 2, pts: 3, hurt: 0.1, tell: 0.9, gap: [1.4, 2.6], guard: 0.1, smart: 0, reach: 1.7, speed: 3, style: 'double' }, // quick: often cuts twice
  { hp: 6, pts: 8, hurt: 0.2, tell: 1.15, gap: [1.2, 2.2], guard: 0.45, smart: 0.3, reach: 2.1, speed: 1.7 }, // a captain
];
const BIG = [4, 6], some = (kind, count) => Array(Math.round(count)).fill(kind);
const lots = (kind, count) => some(kind, count * 1.8);
/** Several kinds, spread evenly through one another. */
const mix = (...lists) => lists.flatMap((l) => l.map((kind, i) => [(i + 0.5) / l.length, kind])).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
/** The road to the castle: who comes for n people, and the time of day (0 morning, 1 sunset, 2 night, 3 dawn). `short`: also played when groups take turns. */
export const STAGES = [
  { name: 'The bridge', sky: 0, short: true, foes: (n) => lots(1, 6 + 2 * n) },
  { name: 'Shields', sky: 0, short: true, foes: (n) => mix(lots(1, 6 + 2 * n), lots(2, 2 + n)) },
  { name: 'The quick ones', sky: 0, foes: (n) => mix(lots(1, 6 + 2 * n), lots(5, 3 + n)) },
  { name: 'The captain', sky: 1, boss: 'Here comes the captain!', foes: (n) => [6, ...lots(1, 5 + 2 * n)] },
  { name: 'The big ones', sky: 1, short: true, foes: (n) => mix(lots(1, 7 + 2 * n), lots(3, 2 + n / 2), lots(2, 2)) },
  { name: 'The shield wall', sky: 1, foes: (n) => mix(lots(2, 6 + 2 * n), lots(1, 4 + n), lots(3, 1 + n / 2)) },
  { name: 'Night watch', sky: 2, foes: (n) => mix(lots(5, 6 + 2 * n), lots(1, 5 + n), lots(2, 2 + n / 2)) },
  { name: 'Two captains', sky: 2, boss: 'Two captains at once!', foes: (n) => [6, 1, 1, 6, ...lots(1, 4 + 2 * n), ...lots(5, 2)] },
  { name: 'Everyone', sky: 3, foes: (n) => mix(lots(1, 8 + 2 * n), lots(2, 3 + n), lots(5, 4 + n), lots(3, 2 + n / 2)) },
  { name: 'The king', sky: 3, short: true, boss: 'Here comes the king!', foes: (n) => [4, ...lots(1, 5 + 2 * n)] },
];
export const TIMES = { INTRO: 3, BETWEEN: 2.6, DUEL: 40, SLICE: 60, MELEE: 70, CROWD: 120, EXTRA: 30, SHORT: 28 }; // CROWD: for each stage, EXTRA: more of it for one chance; SHORT: a duel when four or more wait
export const FLY = 1.7, EARLY = 0.42, LATE = 0.28, TURN = 0.9; // slice: seconds in the air, the moment to cut, radians off the arrow
const NEAR = 1.8, LANE = 1.5, STEP = 8, STALL = 2.8, HURT = 0.45, DOWN = 4, BACK = 2.2, QUARTER = Math.PI / 2, TAU = Math.PI * 2;
const WAYS = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => (i > 4 ? i - 8 : i) * Math.PI / 4), STRAIGHT = WAYS.filter((w, i) => i % 2 === 0);

/** Groups for one platform, as even as they can be: 5 people are 3 and 2. */
export function groupsOf(n, most = PLATFORM) {
  const count = Math.max(1, Math.ceil(n / most)), out = Array.from({ length: count }, () => []);
  for (let i = 0; i < n; i++) out[Math.floor(i * count / n)].push(i);
  return out;
}

export function createSword(options) {
  if (options.mode === 'fight') return createFight(options);
  const g = createMatch({ ...options, mode: MODES.some((m) => m.id === options.mode) ? options.mode : 'duel' },
    () => ({ score: 0, wins: 0, falls: 0, mark: 0, quick: 0, combo: 0, longest: 0, blade: [0, 0.7, 0.7], holds: false }));
  const { players, random, mode } = g, n = players.length, alone = n === 1, duel = mode === 'duel', crowd = mode === 'crowd', slice = mode === 'slice', melee = mode === 'melee';
  const between = (a, b) => a + random() * (b - a), pickOf = (list) => list[Math.floor(random() * list.length)];
  // Who is on the platform when. Duels: [a, b], b = -1 is the computer. Three people all meet; from four on it is one duel each, and somebody plays twice when they are odd.
  g.heats = !duel ? groupsOf(n) : alone ? RIVALS.map(() => [0, -1]) : n === 2 ? [[0, 1]] : n === 3 ? [[0, 1], [1, 2], [2, 0]] : Array.from({ length: Math.ceil(n / 2) }, (_, i) => [i * 2, (i * 2 + 1) % n]);
  g.need = duel && n < 3 ? 2 : 1; // falls to win a duel
  g.heat = 0; g.men = []; g.falls = [0, 0]; g.wave = 0; g.dist = 0; g.lives = 0; g.cleared = false; g.onward = false; g.both = false; g.left = 0; g.note = '';
  g.length = (slice ? TIMES.SLICE : crowd ? TIMES.CROWD : melee ? TIMES.MELEE : n > 3 ? TIMES.SHORT : TIMES.DUEL) * (g.heats.length > 1 && (slice || melee) ? 0.75 : 1);
  g.stages = STAGES.filter((s) => g.heats.length < 2 || s.short); // shorter while others wait for their turn
  const stage = () => g.stages[g.wave - 1] ?? g.stages[0];
  let nextId = 0, spare = [], belt = [], born = 0;

  const make = (who, more = {}) => ({
    slot: nextId++, who, kind: 0, level: 0, name: who >= 0 ? players[who].name : 'Computer', x: 0, z: 0, vx: 0, vz: 0, face: 0, h: 0, hp: 1, life: 1, most: 1,
    at: -1, landed: false, dir: 0, power: 0, wind: 1, stun: 0, hurt: 0, guard: false, up: 0, held: QUARTER, shield: 1, safe: 0, fall: -1, wet: false, down: 0, gone: 0, stride: 0, walking: false, cheer: false,
    plan: 0, tell: 0, long: 1, wait: 1.2, cover: 0, hits: 0, pushed: 0, by: null, target: null, points: 0, when: 0, next: null, again: false, feint: false, clash: 0, ...more,
  });
  const human = (m) => m.who >= 0 && g.here(players[m.who]);
  // Further along the road the foes are a little quicker and hit harder.
  const foe = (kind) => { const f = FOES[kind], u = clamp((g.wave - 1) / (g.stages.length - 1), 0, 1); return { ...f, hurt: f.hurt * (1 + 0.9 * u), tell: f.tell * (1 - 0.22 * u), gap: f.gap.map((v) => v * (1 - 0.45 * u)) }; };
  const skill = (m) => (m.kind ? m.skill : RIVALS[m.level] ?? RIVALS[0]);
  const able = (m) => m.fall < 0 && !m.down && !m.gone;
  const apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const toward = (m, x, z) => Math.atan2(x - m.x, -(z - m.z)); // 0 looks along -z, more is to the right
  const nearest = (m, list) => list.reduce((best, o) => (!best || apart(m, o) < apart(m, best) ? o : best), null);
  const feel = (m, kind) => { if (m.who >= 0) g.event('feel', kind, players[m.who].id); };
  const earn = (m, points) => { m.points += points; if (m.who >= 0) players[m.who].score += points; };
  const rivals = (m) => g.men.filter((o) => o !== m && able(o) && (!crowd || Boolean(o.kind) !== Boolean(m.kind)));
  const look = (m, x, z, rate, dt) => { m.face += clamp(wrap(toward(m, x, z) - m.face), -rate * dt, rate * dt); }; // never jumps from PI to -PI
  g.name = (i) => g.men[i]?.name ?? '';

  // ---------- setting up ----------
  function place() { // everybody back to where a fight starts
    const people = g.men.filter((m) => !m.kind);
    people.forEach((m, i) => {
      const a = i * TAU / people.length, r = duel ? 0.95 : 2.6;
      Object.assign(m, { vx: 0, vz: 0, h: 0, at: -1, wind: 1, stun: 0, hurt: 0, guard: false, shield: 1, tell: 0, cover: 0, fall: -1, wet: false, down: 0, pushed: 0, cheer: false, wait: between(1, 2), target: null, safe: 0, by: null, hits: 0, clash: 0, chain: [] });
      if (duel || melee) { m.x = Math.sin(a) * r; m.z = Math.cos(a) * r; m.face = -a; }
      else { m.x = (i - (people.length - 1) / 2) * (crowd ? LANE : 2.8); m.z = crowd ? 0 : 1.5; m.face = 0; }
    });
  }
  function start() {
    const h = g.heats[g.heat]; nextId = 0;
    g.men = h.map((who) => make(who, who < 0 ? { level: g.heat, name: RIVALS[g.heat].name } : { level: 1 }));
    if (melee && g.heats.length < 2) for (let i = 0; g.men.length < PLATFORM; i++) g.men.push(make(-1, { level: i % 3, name: RIVALS[i % 3].name }));
    g.falls = [0, 0]; g.turn = Math.max(0, h[0]); g.left = g.length; g.note = ''; g.wave = crowd ? 1 : g.heat + 1; g.dist = 0; g.lives = 2; g.cleared = g.onward = false;
    spare = []; belt = []; born = 0;
    for (const i of h) if (i >= 0) players[i].combo = 0;
    place();
    if (slice) lay();
    const names = g.men.filter((m) => m.who >= 0).map((m) => m.name).join(' & ');
    g.event('round', duel ? `${g.men[0].name} v ${g.men[1].name}` : g.heats.length > 1 ? `Your turn: ${names}` : ''); g.go('intro');
  }
  function next() {
    if (duel && alone && g.falls[0] < g.need) { finish(); return; } // beaten: the ladder ends here
    g.heat++;
    while (g.heat < g.heats.length && !duel && players.some(g.here) && !g.heats[g.heat].some((i) => g.here(players[i]))) g.heat++;
    if (g.heat >= g.heats.length) { g.heat = g.heats.length - 1; finish(); } else start();
  }
  function finish() { for (const m of g.men) if (able(m) && !duel) m.cheer = true; g.event('over'); g.go('over'); }
  const pause = (note) => { g.note = note; for (const m of g.men) { m.guard = false; m.tell = 0; m.at = -1; m.next = null; } g.go('between'); };

  // ---------- swords ----------
  const busy = (m) => m.stun > 0.15 || (m.at >= 0 && m.at < SLASH.end - 0.16);
  function strike(m, dir, power, lag = 0) {
    if (!able(m) || busy(m)) return false;
    m.next = null; m.counted = false;
    m.at = lag; m.landed = false; m.dir = dir; m.power = power; m.guard = false; m.tell = 0; m.cover = 0;
    m.wind = Math.max(0.3, m.wind - 0.16); // swinging without a rest gets weaker
    g.event('slash', '', m.slot); add(players[m.who], 'swings');
    return true;
  }
  function shove(m, from, metres) { // slows down at 6 a second, see body
    const d = Math.max(0.01, apart(m, from)), k = metres * 6 / d;
    m.vx += (m.x - from.x) * k; m.vz += (m.z - from.z) * k; m.pushed = 0.75;
  }
  function parried(m, by) {
    add(players[by.who], 'blocks');
    m.chain = [];
    by.shield -= 0.3; m.again = false;
    if (by.shield <= 0 && by.kind !== 2) { // worn down: the push gets through
      by.guard = false; by.cover = 0; by.stun = 0.9; by.tell = 0; shove(by, m, 0.6); by.by = m;
      g.event('clang', 'Guard broken!', by.slot); g.event('stun', '', by.slot); feel(by, 'bad'); feel(m, 'hit');
      return;
    }
    m.stun = human(m) ? 1 : 1.4; m.at = -1; m.wait = Math.max(m.wait, 0.8);
    shove(m, by, 0.3);
    g.event('clang', human(by) && !human(m) ? 'Blocked! Hit back!' : '', by.slot); g.event('stun', '', m.slot); feel(by, 'good'); feel(m, 'miss');
  }
  function wound(m, t) {
    // Only hits count. Two or three different directions, with time to breathe between them.
    let combo = '', bonus = 0;
    if (human(m) && !m.counted) {
      m.counted = true;
      let chain = m.chain && born - m.chainAt <= 2.5 ? m.chain : [];
      if (chain.length && Math.abs(wrap(m.dir - chain[chain.length - 1])) < QUARTER * 0.5) chain = [];
      chain = [...chain, m.dir];
      const side = (a) => Math.abs(Math.cos(a)) >= Math.SQRT1_2;
      if (chain.length === 3) { combo = 'Triple combo!'; bonus = 2; chain = []; }
      else if (chain.length === 2) {
        if (side(chain[0]) && side(chain[1])) { combo = 'Double side cut!'; bonus = 1; }
        else if (side(chain[0]) !== side(chain[1])) { combo = 'Cross cut!'; bonus = 1; }
      }
      m.chain = chain; m.chainAt = born;
    }
    t.chain = []; add(players[m.who], 'hits'); add(players[t.who], 'taken'); if (combo) add(players[m.who], 'combos');
    const weak = t.stun > 0.3, share = (0.75 + 0.4 * m.power) * (0.45 + 0.55 * m.wind) * (weak ? 1.35 : 1) * (t.guard ? 0.7 : 1) * (1 + bonus * 0.12);
    Object.assign(t, { at: -1, tell: 0, cover: 0, guard: false, again: false, clash: 0, hurt: HURT, stun: 0.38, safe: 0.3, by: m, wait: Math.max(t.wait, 0.5) }); t.hits++;
    g.event('hit', combo, t.slot);
    if (combo) { earn(m, bonus); g.event('feel', 'good|' + combo, players[m.who].id); } else feel(m, 'hit');
    feel(t, 'bad');
    if (!crowd) {
      const late = 1 + 4 * clamp(1 - g.left / g.length, 0, 1) ** 2; // the longer it takes, the further they fly
      shove(t, m, 0.85 * share * late * (human(m) ? 1 : skill(m).push)); earn(m, 1);
    } else if (m.kind) { // a foe hits a person
      t.hp = Math.max(0, t.hp - skill(m).hurt); shove(t, m, 0.35);
      if (!t.hp) { t.down = DOWN; t.stun = 0; }
    } else {
      t.life -= weak || bonus === 2 ? 2 : 1; t.hp = clamp(t.life / t.most, 0, 1);
      shove(t, m, t.kind === 4 ? 0.3 : t.kind === 3 || t.kind === 6 ? 0.7 : 1.9);
      if (t.life > 0) earn(m, 1); else { t.gone = 0.001; earn(m, skill(t).pts); }
    }
  }
  function land(m) {
    const sweeping = human(m) && Math.abs(Math.cos(m.dir)) > 0.7;
    const reach = BIG.includes(m.kind) ? 2.9 : sweeping ? 2.8 : 2.5;
    const all = rivals(m).filter((o) => !o.safe && apart(m, o) < reach && Math.abs(wrap(toward(m, o.x, o.z) - m.face)) < (sweeping ? 1.5 : 1.25)).sort((a, b) => apart(m, a) - apart(m, b));
    for (const t of all.slice(0, m.kind || duel ? 1 : 3)) {
      if (t.guard && stops(t.held, m.dir)) { parried(m, t); return; }
      if (t.at >= 0 && !t.landed && t.target === m) { // both at once
        const a = m.power * m.wind, b = t.power * t.wind;
        if (a > b * 1.15) { wound(m, t); continue; }
        if (b > a * 1.15) { t.landed = true; wound(t, m); return; }
        // About equal: both are pushed away from the middle between them, further every time in a row, until somebody gets wet.
        const far = Math.min(5, 0.4 * 1.45 ** Math.max(m.clash, t.clash)), middle = { x: (m.x + t.x) / 2, z: (m.z + t.z) / 2 };
        for (const f of [m, t]) { f.at = -1; f.stun = 0.3; f.clash++; shove(f, middle, crowd ? 0.35 : far); feel(f, 'miss'); }
        g.event('clang', '', t.slot); return;
      }
      wound(m, t);
    }
  }

  // ---------- the computer ----------
  const farOf = (foe) => players[foe?.who]?.far ?? 0; // somebody at a friend's computer sees a slash coming that much later
  function think(m, foe, dt, may) {
    const s = skill(m);
    if (m.at >= 0 || m.stun > 0) { m.guard = false; return; }
    if (m.tell > 0) { m.guard = false; if ((m.tell -= dt) <= 0) { m.tell = 0; const other = wrap(m.plan + Math.PI); strike(m, m.plan, 0.55); m.wait = between(...s.gap);
        if (s.style === 'double' && !m.again && random() < 0.55) { m.again = true; m.plan = other; m.wait = 0.1; } else m.again = false;
      } else if (m.feint && m.tell < m.long * 0.5) { m.feint = false; m.plan = wrap(m.plan + (random() < 0.5 ? 1 : -1) * QUARTER); m.long = m.tell = FEINT + farOf(foe); }
      return;
    }
    if (m.hits >= 3) { m.hits = 0; if (random() < s.guard) { m.cover = between(0.9, 1.5); m.held = pickOf([0, QUARTER]); } }
    m.cover = Math.max(0, m.cover - dt);
    m.guard = m.kind === 2 || (m.cover > 0 && m.shield > 0.05); // a shield is always up
    if (m.guard && m.kind !== 2) return;
    if (!foe || !may || apart(m, foe) > (BIG.includes(m.kind) ? 2.8 : 2.4)) return;
    if ((m.wait -= dt) > 0) return;
    if (m.kind !== 2 && !m.again && random() < s.guard * 0.5) { m.cover = between(0.7, 1.3); m.held = pickOf([0, QUARTER]); m.wait = 0.2; return; }
    if (m.again) { m.long = m.tell = FOLLOW + farOf(foe); return; } // the second cut of two
    m.plan = pickOf(s.style === 'plain' || random() < 0.6 ? STRAIGHT : WAYS); m.feint = s.style === 'feint' && random() < 0.35;
    if (foe.guard && random() < s.smart) m.plan = pickOf(WAYS.filter((w) => !stops(foe.held, w)).concat(m.plan));
    m.long = m.tell = s.tell * between(0.95, 1.1) + farOf(foe); m.guard = false; m.cover = 0;
    if (m.kind === 2) m.held = m.held ? 0 : QUARTER; // comes back up the other way
  }

  // ---------- moving ----------
  function walk(m, x, z, speed, dt) {
    const dx = x - m.x, dz = z - m.z, d = Math.hypot(dx, dz), go = Math.min(d, speed * dt);
    m.walking = d > 0.12;
    if (d > 0.02) { m.x += dx / d * go; m.z += dz / d * go; }
    if (m.walking) m.stride = (m.stride + dt * 1.8) % 1;
  }
  function body(m, dt) { // what goes on by itself; true while this one can act
    for (const k of ['stun', 'hurt', 'safe', 'pushed']) m[k] = Math.max(0, m[k] - dt);
    m.wind = Math.min(1, m.wind + dt * 0.3); m.shield = clamp(m.shield + dt * (m.guard ? -0.12 : 0.3), 0, 1);
    m.x += m.vx * dt; m.z += m.vz * dt;
    if (m.fall < 0) { const slow = Math.exp(-6 * dt); m.vx *= slow; m.vz *= slow; }
    m.up = clamp(m.up + (m.guard ? dt : -dt) * 9, 0, 1); m.walking = false;
    if (m.down) { m.down = Math.max(0, m.down - dt); if (!m.down) { m.hp = 0.6; m.safe = 1.2; } return false; }
    if (crowd && !m.kind) m.x = clamp(m.x, -HALF + 0.3, HALF - 0.3);
    else if (m.fall < 0 && (crowd ? Math.abs(m.x) > HALF + 0.1 : Math.hypot(m.x, m.z) > RADIUS)) { // over the edge
      const d = Math.hypot(m.x, crowd ? 0 : m.z) || 1;
      Object.assign(m, { fall: 0, at: -1, tell: 0, guard: false, vx: m.x / d * 2.2, vz: crowd ? 0 : m.z / d * 2.2 });
    }
    if (m.fall >= 0) {
      m.fall += dt; m.h = Math.max(-2.4, -4.9 * m.fall * m.fall);
      if (m.h > -2.4 || m.wet) return false;
      m.wet = true; m.vx = m.vz = 0; g.event('splash', '', m.slot); return 'splash';
    }
    if (m.gone) { m.gone += dt; return false; }
    if (m.next && (m.next.left -= dt) <= 0) m.next = null;
    if (m.next && !busy(m)) { const q = m.next; if (strike(m, q.dir, q.power)) m.when = q.when; }
    if (m.at >= 0) {
      m.at += dt;
      if (!m.landed && m.at >= SLASH.hit) { m.landed = true; if (slice) cut(m); else land(m); }
      if (m.at >= SLASH.end) m.at = -1;
    }
    return true;
  }
  function hold(m) { // a person's own sword
    const p = players[m.who]; m.guard = p.holds && !slice && m.at < 0 && m.stun < 0.2 && m.shield > (m.guard ? 0 : 0.2);
    if (m.guard) m.held = Math.atan2(p.blade[1], p.blade[0]);
  }
  function spread(dt) { // nobody stands inside somebody else
    for (let i = 0; i < g.men.length; i++) for (let j = i + 1; j < g.men.length; j++) {
      const a = g.men[i], b = g.men[j], d = apart(a, b), gap = 1.15 - d;
      if (gap <= 0 || !able(a) || !able(b)) continue;
      const k = Math.min(gap, 3 * dt) / 2 / Math.max(d, 0.01), dx = (a.x - b.x || 0.01) * k, dz = (a.z - b.z) * k;
      if (!crowd || a.kind) { a.x += dx; a.z += dz; } if (!crowd || b.kind) { b.x -= dx; b.z -= dz; } // foes make room for people
    }
  }

  // ---------- duel and melee ----------
  const room = (s, m) => Math.min(9, ...g.men.filter((o) => o !== m && able(o)).map((o) => Math.hypot(o.x - s.x, o.z - s.z)));
  function arena(dt) {
    for (const m of g.men) {
      const state = body(m, dt);
      if (state === 'splash') fell(m);
      if (g.phase !== 'fight') return;
      if (melee && m.wet && m.fall > BACK) { // back on, where there is room
        const spot = [0, 1, 2, 3, 4, 5].map((i) => ({ x: Math.sin(i * TAU / 6) * 2.4, z: Math.cos(i * TAU / 6) * 2.4 })).sort((a, b) => room(b, m) - room(a, m))[0];
        Object.assign(m, { ...spot, fall: -1, wet: false, h: 0, vx: 0, vz: 0, stun: 0, safe: 1.5, hits: 0, by: null, target: null, wait: 1, shield: 1 });
      }
      if (state !== true) continue;
      const near = nearest(m, rivals(m));
      if (!m.target || !able(m.target) || (near && apart(m, near) + 0.7 < apart(m, m.target))) m.target = near;
      const t = m.target;
      if (t) look(m, t.x, t.z, 7, dt);
      if (human(m)) hold(m); else think(m, t, dt, true);
      if (!t || m.pushed || m.stun > 0.3) continue;
      const d = apart(m, t) || 0.01, want = d > NEAR + 0.1 ? NEAR : d < 1.4 && Math.hypot(m.x, m.z) < RADIUS - 1 ? 1.5 : 0;
      if (want) walk(m, t.x + (m.x - t.x) / d * want, t.z + (m.z - t.z) / d * want, m.at >= 0 ? 0.8 : 2.3, dt);
    }
    spread(dt);
  }
  function fell(m) {
    const other = duel && g.men[1 - m.slot];
    if (other && other.fall >= 0 && Math.abs(other.fall - m.fall) < 0.12) { g.both = true; g.event('fall', 'Both in the water! Again!'); pause('No point for that one'); return; }
    const by = m.by ?? (duel ? g.men[1 - m.slot] : null);
    if (by) { earn(by, 5); if (by.who >= 0) players[by.who].falls++; }
    if (duel) drop(1 - m.slot, `${m.name} is in the water!`); else g.event('big', by ? `${by.name} splashes ${m.name}!` : '', m.slot);
  }
  function drop(winner, words) { // one fall of a duel
    const w = g.men[winner], won = ++g.falls[winner] >= g.need;
    if (won) for (const m of g.men) if (m.who >= 0) { const p = players[m.who]; if (m === w) p.wins++; p.mark = Math.max(p.mark, m.points + (m === w ? 1000 + round(g.left) * 10 : 0)); if (m === w) p.quick = Math.min(p.quick || 99, Math.ceil(g.length - g.left)); }
    g.event('fall', won ? `${w.name} wins the duel!` : words, winner); pause(won ? `${w.name} wins the duel` : `${g.name(0)} ${g.falls[0]}, ${g.name(1)} ${g.falls[1]}. First to ${g.need} wins.`); w.cheer = able(w);
  }

  // ---------- the crowd ----------
  function call() { // the foes of this wave, one after another
    const n = g.men.filter((m) => !m.kind).length, s = stage();
    spare = s.foes(n).map((kind, i) => ({ kind, at: i * 0.7 })); g.left = g.length; g.helped = false;
    g.event(s.boss ? 'boss' : 'wave', s.boss ?? `Stage ${g.wave}: ${s.name}`);
  }
  function enter(dt) {
    for (const s of spare) s.at -= dt;
    const n = g.men.filter((m) => !m.kind).length;
    while (spare.length && spare[0].at <= 0 && g.men.length < 4 + 3 * n && g.men.length < 15) {
      const { kind } = spare.shift(), life = FOES[kind].hp + (kind === 4 ? 4 : kind === 6 ? 3 : 0) * (n - 1);
      g.men.push(make(-1, { kind, skill: foe(kind), name: 'Foe', life, most: life, x: between(-2.2, 2.2), z: -g.dist - 10, face: Math.PI, wait: between(0.6, 1.8), held: pickOf([0, QUARTER]) }));
    }
  }
  function mob(dt, fighting) {
    const people = g.men.filter((m) => !m.kind), foes = g.men.filter((m) => m.kind);
    people.forEach((m, i) => {
      if (body(m, dt) !== true) return;
      const near = m.target = nearest(m, foes.filter(able));
      if (near && apart(m, near) < 5) look(m, clamp(near.x, m.x - 2, m.x + 2), Math.min(near.z, m.z - 0.8), 6, dt); else look(m, m.x, m.z - 5, 4, dt);
      if (human(m)) hold(m); else think(m, near, dt, true);
      if (!m.pushed) walk(m, (i - (people.length - 1) / 2) * LANE, -g.dist, fighting ? 2 : STEP / STALL * 1.15, dt);
    });
    const up = people.filter(able), places = new Map(), telling = new Set(foes.filter((f) => f.tell > 0).map((f) => f.target)), count = (p) => places.get(p) ?? 0;
    for (const f of foes.filter(able)) {
      if (!f.target || !able(f.target)) f.target = [...up].sort((a, b) => count(a) - count(b) || apart(f, a) - apart(f, b))[0] ?? null;
      if (f.target) { f.place = count(f.target); places.set(f.target, f.place + 1); }
    }
    for (const f of foes) {
      if (body(f, dt) !== true) continue;
      const t = f.target;
      if (!t) { f.guard = false; continue; }
      look(f, t.x, t.z, 6, dt);
      const calm = f.tell <= 0;
      think(f, t, dt, fighting && f.place < 3 && (!telling.has(t) || !calm)); // one attack at a time for each person
      if (calm && f.tell > 0) telling.add(t);
      if (f.pushed || f.stun > 0 || f.at >= 0) continue;
      const a = [0, 0.75, -0.75][f.place] ?? (f.place % 2 ? 0.45 : -0.45), r = f.place < 3 ? FOES[f.kind].reach : 3.6 + (f.place - 3) * 0.3;
      walk(f, clamp(t.x + Math.sin(a) * r, -2.6, 2.6), t.z - Math.cos(a) * r, FOES[f.kind].speed * (apart(f, t) > 5 ? 1.5 : 1), dt);
    }
    spread(dt);
    g.men = g.men.filter((m) => !m.kind || !(m.gone > 1.1 || m.fall > 1.3));
    if (!fighting) return;
    enter(dt);
    const king = foes.find((f) => f.kind === 4 && able(f) && f.life <= f.most / 2);
    if (king && !g.helped) { g.helped = true; spare = some(1, 1 + people.length).map((kind, i) => ({ kind, at: i * 0.7 })); g.event('wave', 'The king calls for help!'); }
    if (people.every((m) => m.down)) {
      if (g.lives > 0) {
        g.lives--; for (const m of people) m.down = 0.001;
        for (const f of foes) { shove(f, people[0], 1.2); f.wait += 1.5; f.tell = 0; }
        g.event('big', g.lives ? 'Get up! One more chance' : 'Get up! Last chance');
      } else { g.event('fall', 'The crowd wins this time'); pause('The crowd wins'); }
    } else if (!spare.length && !g.men.some((m) => m.kind && able(m))) {
      if (g.wave >= g.stages.length) {
        g.cleared = true; g.event('fall', 'You beat them all!'); pause('You beat them all');
        for (const m of people) { m.cheer = able(m); if (m.who >= 0) players[m.who].score += 10 + 5 * g.lives; }
      } else { // a rest on the way: health comes back, and a whole chance after a captain
        const more = Boolean(stage().boss) && g.lives < 2; if (more) g.lives++;
        for (const m of people) { m.hp = stage().boss ? 1 : Math.min(1, m.hp + 0.4); if (m.down) m.down = 0.001; }
        g.wave++; g.dist += STEP; pause(more ? 'More are coming! You get an extra chance' : `More are coming! Next: ${stage().name}`); g.onward = true;
      }
    }
  }

  // ---------- slice ----------
  function lay() { // what flies in and when, the same for everybody
    let t = 1.6, before = 0;
    while (t < g.length - 0.4) {
      const k = t / g.length, bomb = t > 9 && before !== 4 && random() < 0.17, kind = bomb ? 4 : Math.floor(random() * 4);
      belt.push({ id: belt.length, at: t, kind, dir: bomb ? 0 : pickOf(k > 0.25 ? WAYS : STRAIGHT), side: between(-3, 3), rise: between(0.5, 2), spin: between(2, 5) * (random() < 0.5 ? -1 : 1), done: new Map(), past: false });
      before = kind; t += (1.55 - 0.65 * k) * between(0.92, 1.08) + (bomb ? 0.25 : 0);
    }
  }
  const isCut = (b, m) => b.done.get(m)?.cut !== undefined;
  function cut(m) {
    const t = m.when, p = players[m.who], near = belt.filter((b) => !isCut(b, m) && t > b.at - EARLY && t < b.at + LATE).sort((a, b) => Math.abs(a.at - t) - Math.abs(b.at - t));
    if (!near.length || !p) return;
    const good = near.find((b) => b.kind !== 4 && Math.abs(wrap(b.dir - m.dir)) < TURN), b = near[0];
    if (good) {
      const clean = !good.done.get(m); // shaking both ways cuts it as well, but earns no more than one point
      good.done.set(m, { cut: born });
      if (clean) { p.combo++; add(p, 'cuts'); }
      p.longest = Math.max(p.longest, p.combo);
      const points = !clean ? 1 : p.combo >= 10 ? 3 : p.combo >= 5 ? 2 : 1; earn(m, points);
      g.event('slice', clean && (p.combo === 5 || p.combo === 10) ? `${p.combo} in a row! ${points} points each` : '', m.slot); feel(m, 'hit');
    } else if (b.kind === 4) {
      b.done.set(m, { cut: born }); p.combo = 0; add(p, 'bombs'); p.score = Math.max(0, p.score - 3); m.stun = 0.9; m.hurt = HURT; m.at = -1;
      g.event('bomb', 'Boom! Leave those alone', m.slot); feel(m, 'bad');
    } else if (!b.done.get(m)) { b.done.set(m, {}); g.event('wrong', '', m.slot); feel(m, 'miss'); }
  }
  function fruit(dt) {
    born += dt;
    for (const m of g.men) if (body(m, dt) === true && human(m)) hold(m);
    for (const b of belt) if (!b.past && born > b.at + LATE + 0.35) { b.past = true; if (b.kind !== 4) for (const m of g.men) if (!isCut(b, m)) players[m.who].combo = 0; }
  }
  function flying() {
    const out = [];
    for (const b of belt) {
      const u = (born - b.at) / FLY + 1;
      if (u < 0) break;
      if (u > 1.9) continue;
      for (const m of g.men) {
        const c = isCut(b, m) ? clamp((born - b.done.get(m).cut) / 0.8, 0.001, 1) : 0;
        if (c >= 1 || (!c && u > 1.35)) continue;
        const v = c ? (b.done.get(m).cut - b.at) / FLY + 1 : u, off = 1 - v; // a cut one stays where it was cut
        out.push([(g.heat * 500 + b.id) * 8 + m.slot, b.kind, round(m.x + b.side * off), round(1.25 + b.rise * 4 * v * Math.max(0, off) + Math.min(0, off) * 1.5), round(m.z - 1.25 - 13 * off), round(b.spin * (born - b.at)), round(b.dir), round(c), m.slot]);
      }
    }
    return out;
  }

  /** Somebody new: in "Beat the crowd" from the next stage on, in "Slice it" at once. Everything else is one against another. */
  g.join = (p) => {
    const people = g.men.filter((m) => !m.kind);
    if (g.phase === 'over' || !(crowd || slice) || g.heats.length > 1 || people.length >= PLATFORM || (crowd && g.wave >= g.stages.length && g.phase !== 'intro')) return null;
    if (g.phase !== 'intro' && (crowd ? !(g.phase === 'between' && g.onward) : g.phase !== 'fight')) return false;
    if (slice && g.left < 10) return null;
    const who = players.length; g.add(p); g.heats[0].push(who);
    const m = make(who, { level: 1, z: crowd ? -g.dist : 1.5, chain: [] }), all = [...people, m];
    g.men = [...all, ...g.men.filter((o) => o.kind)];
    all.forEach((o, i) => { if (slice || o === m) o.x = (i - (all.length - 1) / 2) * (crowd ? LANE : 2.8); });
    return true;
  };

  // ---------- the match ----------
  g.slotOf = (id) => g.men.findIndex((m) => m.who >= 0 && players[m.who].id === id);
  g.input = (id, msg, lag = 0) => {
    const p = players.find((q) => q.id === id), m = g.men[g.slotOf(id)];
    if (!p || !msg) return false;
    if (msg.t === 'blade') { p.blade = [num(msg.x, 0), num(msg.y, 0.7), num(msg.f, 0.7)].map((v) => clamp(v, -1, 1)); p.holds = msg.on === true; return true; } // remembered between rounds
    if (!m || msg.t !== 'sword' || g.phase !== 'fight' || !Number.isFinite(msg.dir)) return false;
    lag = clamp(num(lag, 0), 0, 0.25);
    const dir = wrap(msg.dir), power = clamp(num(msg.power, 0.5), 0, 1), when = born - lag;
    if (strike(m, dir, power, Math.min(lag, SLASH.hit * 0.9))) m.when = when;
    else if (able(m)) m.next = { dir, power, when, left: KEEP }; // a little early: it comes as soon as it can
    else return false;
    return true;
  };
  g.update = (dt) => {
    dt = g.tick(dt);
    if (g.phase === 'intro') {
      for (const m of g.men) { if (human(m)) hold(m); m.up = clamp(m.up + (m.guard ? dt : -dt) * 9, 0, 1); }
      if (g.time >= TIMES.INTRO) { g.go('fight'); g.event('go', duel ? 'Fight!' : 'Go!'); if (crowd) call(); }
    } else if (g.phase === 'between') {
      if (g.onward) mob(dt, false); else for (const m of g.men) body(m, dt);
      if (g.time < (g.onward ? STALL : TIMES.BETWEEN)) return;
      if (g.onward) { g.onward = false; g.go('fight'); call(); }
      else if (duel && Math.max(...g.falls) < g.need) { place(); if (!g.both || g.left < 3) g.left = g.length; g.both = false; g.go('fight'); g.event('go', 'Fight!'); }
      else next();
    } else if (g.phase === 'fight') {
      const before = Math.ceil(g.left);
      g.left = Math.max(0, g.left - dt);
      if (Math.ceil(g.left) < before && g.left > 0 && g.left <= 5) g.event('tick');
      if (crowd) mob(dt, true); else if (slice) fruit(dt); else arena(dt);
      if (g.phase !== 'fight' || g.left > 0) return;
      if (duel) { // whoever was pushed back further loses this one
        if (g.men.some((m) => m.fall >= 0)) return;
        const [a, b] = g.men.map((m) => Math.hypot(m.x, m.z)); const [p, q] = g.men.map((m) => m.points); drop(Math.abs(a - b) > 0.05 ? (a < b ? 0 : 1) : p !== q ? (p > q ? 0 : 1) : Math.floor(random() * 2), 'Time! Nearest to the middle wins');
      } else if (crowd && g.lives > 0) { g.lives--; g.left = TIMES.EXTRA; g.event('big', g.lives ? 'Hurry! One more chance' : 'Hurry! Last chance'); }
      else { g.event('fall', 'Time!'); pause('Time!'); for (const m of g.men) m.cheer = able(m); }
    }
  };

  g.soloScore = () => players[0].score;
  g.show = (s) => `${s}`;
  g.stats = () => tallies(players, [['Swings', 'swings'], ['Hits', 'hits'], ['Blocks', 'blocks'], ['Combos', 'combos'], ['Splashes', (p) => p.falls], ['Hits taken', 'taken'], ['Sliced', 'cuts'], ['Best run', (p) => p.longest], ['Bombs', 'bombs']]);
  g.result = () => {
    if (g.phase !== 'over') return null;
    const s = (v, one) => `${v} ${one}${v === 1 ? '' : one === 'splash' ? 'es' : 's'}`;
    if (duel && n > 3) return g.table((p) => p.mark, (p) => (p.wins ? `Won in ${p.quick} s` : `Lost, ${s(p.score, 'point')}`), () => '');
    if (duel && !alone) return g.table((p) => p.wins * 10000 + p.score, (p) => `${s(p.wins, 'duel')} won, ${s(p.falls, 'splash')}`, () => '');
    if (duel) {
      const [p] = players, won = p.wins === RIVALS.length, row = { name: p.name, text: `${p.wins} of ${RIVALS.length} rivals beaten`, winner: won };
      return { title: won ? 'Champion of the lake!' : `${RIVALS[g.heat].name} is still standing. ${p.wins} of ${RIVALS.length} beaten`, rows: won ? [row] : [{ name: RIVALS[g.heat].name, text: 'Try again?', winner: true }, row] };
    }
    const r = g.table((p) => p.score, { crowd: (p) => s(p.score, 'point'), slice: (p) => `${s(p.score, 'point')}, best run ${p.longest}`, melee: (p) => `${s(p.score, 'point')}, ${s(p.falls, 'splash')}` }[mode], (v) => s(v, 'point'));
    if (crowd && g.heats.length < 2) r.title = g.cleared ? 'You beat them all!' : `You reached stage ${g.wave} of ${g.stages.length}`;
    const extra = melee ? g.men.filter((m) => m.who < 0) : []; // the computers were in it too
    if (extra.length) {
      const top = Math.max(...g.men.map((m) => m.points));
      r.rows = [...g.men].sort((a, b) => b.points - a.points || b.who - a.who).map((m) => ({ name: m.name, text: m.who < 0 ? s(m.points, 'point') : `${s(m.points, 'point')}, ${s(players[m.who].falls, 'splash')}`, winner: m.points === top }));
      const first = r.rows.filter((row) => row.winner); if (!alone || extra.some((m) => m.points === top)) r.title = first.length > 1 ? 'It’s a tie!' : `${first[0].name} wins!`;
    }
    return r;
  };
  const act = (m) => (m.fall >= 0 ? [4, clamp(m.fall / 0.7, 0, 1)] : m.down ? [4, clamp((DOWN - m.down) / 0.6, 0, 1)] : m.gone ? [4, clamp(m.gone / 0.8, 0, 1)] : m.at >= 0 ? [1, m.at / SLASH.end]
    : m.hurt ? [3, 1 - m.hurt / HURT] : m.tell > 0 ? [7, 1 - m.tell / m.long] : m.guard ? [2, m.up] : m.cheer ? [5, (g.clock * 0.8) % 1] : m.walking ? [6, m.stride] : [0, (g.clock * 0.4) % 1]);
  // The bar over a head: health in the crowd, otherwise how much platform is left behind you.
  const bar = (m) => (crowd || slice ? m.hp : clamp((RADIUS - Math.hypot(m.x, m.z)) / (RADIUS - (duel ? 1 : 2.6)), 0, 1));
  g.frame = () => ({
    ...g.common(), left: round(g.left), wave: g.wave, sky: crowd ? stage().sky : 0, waves: crowd ? g.stages.length : g.heats.length, heat: g.heat, lives: g.lives, dist: round(g.dist), note: g.note,
    // the crowd shares one picture; otherwise everybody sees over their own shoulder
    view: crowd ? [0] : g.men.filter((m) => m.who >= 0).map((m) => m.slot),
    men: g.men.map((m) => { const [a, u] = act(m); return [m.slot, m.who, round(m.x), round(m.z), round(m.face), round(m.h), round(bar(m)), a, round(u), round(a === 7 ? m.plan : a === 1 ? m.dir : m.held), round(m.up * (0.3 + 0.7 * m.shield)), round(clamp(m.hurt ? 0 : m.stun, 0, 1)), m.kind]; }),
    blade: g.men.filter((m) => !m.kind).map((m) => angles(m.who < 0 ? [0, 0.7, 0.7] : players[m.who].blade)),
    things: slice ? flying() : [], score: players.map((p) => p.score), falls: [...g.falls],
  });
  start();
  return g;
}
