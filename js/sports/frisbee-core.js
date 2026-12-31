// Frisbee: a park full of rings, and a short disc golf course. Everybody throws at the same time (pure, no DOM).
// Metres: x to the right, z away from the players, y up. A disc leaves along `face` and bends toward the side it was tilted to.
import { clamp, createMatch, gauss, lerp, num, round } from './match.js';
import { add, most, of, tallies } from '../tally.js';
import { far } from '../units.js';

export const MODES = [{ id: 'rings', name: 'Ring party' }, { id: 'course', name: 'Disc golf' }];
export const FLIGHT = { bend: 0.42, wind: 0.055, speed: 18, far: 62, field: 27 }; // how far a full tilt and a wind of 1 carry it sideways, as a share of the way; m/s; metres
export const RINGS = [{ name: '10', points: 10, r: 1.45 }, { name: '20', points: 20, r: 1.15 }, { name: '50', points: 50, r: 0.95 }];
export const ROWS = [{ z: 12, wide: 5 }, { z: 17, wide: 6.6 }, { z: 22, wide: 7.6 }], RING_Y = 2.35;
export const STAGES = [{ name: 'Throw it through the rings' }, { name: 'Now they move!' }, { name: 'Gold rush: all points double' }];
export const HOLES = [
  { name: 'Daisy Meadow', par: 2, basket: [0, 46], trees: [], pond: null, wind: 0, hint: 'Flick it at the basket' },
  { name: 'The Old Oak', par: 2, basket: [2, 58], trees: [[1.2, 30, 3]], pond: null, wind: 0.3, hint: 'Tilt to go around the oak' },
  { name: 'Duck Pond', par: 3, basket: [-6, 80], trees: [[9, 66, 1.8]], pond: [-1, 40, 13, 10], wind: 1, hint: 'Flick hard to get over the pond' },
  { name: 'Two Pines', par: 3, basket: [7, 64], trees: [[2, 28, 1.9], [13, 45, 1.9]], pond: null, wind: 1.2, hint: 'Watch the wind' },
];
export const MOST = 5, CATCH = 1.2; // throws on one hole; metres from the pole that the chains reach
const ROUND = 30, HURRY = 16, AGAIN = 0.45, REACH = 0.1;
export const TIMES = { intro: 2.6, hole: 3.6, walk: 1.3, card: 2.8, rest: 1 };

/** Where a disc is after share s of its way (0..1, a little more is the slide). */
export function flyAt({ x, z, face, range }, bank, wind, s, out = {}) {
  const u = Math.min(s, 1), a = range * s, side = (bank * FLIGHT.bend + wind * FLIGHT.wind) * range * s * s, sn = Math.sin(face), cs = Math.cos(face), rise = 0.5 + range * 0.045;
  out.x = x + sn * a + cs * side; out.z = z + cs * a - sn * side; out.y = lerp(1.15, 1, u) + rise * 4 * u * (1 - u); return out;
}
/** Where to face from here: a little beside the basket (off, as a share of the way), or just past a tree that stands in between, so that the disc has to bend. */
export function lineFrom(x, z, hole, off = 0) {
  const dx = hole.basket[0] - x, dz = hole.basket[1] - z, d = Math.hypot(dx, dz) || 1, straight = Math.atan2(dx, dz); let turn = off;
  for (const [tx, tz, r] of hole.trees) {
    const ux = dx / d, uz = dz / d, along = (tx - x) * ux + (tz - z) * uz, side = (tx - x) * uz - (tz - z) * ux; // + is to the right
    if (along < 3 || along > Math.min(d, FLIGHT.far) - 2 || Math.abs(side) > r + 1) continue;
    const s = along / Math.min(d, FLIGHT.far), way = side >= 0 ? -1 : 1, need = (r + 1.3 - Math.abs(side)) / (Math.min(d, FLIGHT.far) * Math.max(0.12, s - s * s));
    if (way * turn < need) turn = way * Math.min(0.36, Math.abs(need));
  }
  const face = straight + Math.asin(turn), along = d * Math.cos(Math.asin(turn));
  return { x, z, face, range: Math.min(FLIGHT.far, along), d };
}
/** The tilt that brings a disc to the basket, against this wind. */
export function tiltFor(line, hole, wind) {
  const dx = hole.basket[0] - line.x, dz = hole.basket[1] - line.z, side = dx * Math.cos(line.face) - dz * Math.sin(line.face), along = dx * Math.sin(line.face) + dz * Math.cos(line.face), s = Math.min(1, line.range / Math.max(1, along));
  return (side * s * s / line.range - wind * FLIGHT.wind) / FLIGHT.bend;
}
/** How far a flick goes, as a share of what was meant: anything near a normal flick is right. */
export const reachOf = (p) => (p < 0.3 ? lerp(0.6, 1, p / 0.3) : p <= 0.95 ? 1 + (p - 0.6) * 0.07 : 1.03 + (p - 0.95) * 0.8);
const wet = (x, z, pond) => Boolean(pond) && ((x - pond[0]) / pond[2]) ** 2 + ((z - pond[1]) / pond[3]) ** 2 < 1;
export const holesFor = (n) => (n > 5 ? 3 : HOLES.length);

export function createFrisbee(options) {
  const g = createMatch({ ...options, mode: MODES.some((m) => m.id === options.mode) ? options.mode : 'rings' }, () => ({ score: 0, bank: 0, shown: 0, disc: null, line: null, on: 0, holed: false, wait: 0, combo: 0, last: '', card: [] }));
  const { players, random } = g, course = g.mode === 'course';
  g.turn = -1; g.lowIsBest = course; g.stage = 0; g.stages = course ? holesFor(options.started ?? players.length) : STAGES.length; g.left = course ? 0 : ROUND; g.wind = 0; g.rings = []; let nextId = 1;
  const hole = () => HOLES[g.stage], double = () => (g.stage === 2 ? 2 : 1);

  // ---------- rings ----------
  const ringX = (q, t = g.clock) => q.x + q.amp * Math.sin(t * q.pace + q.phase);
  function hang(row, kind = row) {
    const { z, wide } = ROWS[row], r = RINGS[kind].r, amp = g.stage ? [1.1, 1.5, 1.9][row] : 0; let best = null, most = -9;
    for (let k = 0; k < 14; k++) { const x = (random() * 2 - 1) * (wide - amp), gap = Math.min(9, ...g.rings.filter((q) => q.row === row).map((q) => Math.abs(q.x - x) - q.r - r)); if (gap > most) { most = gap; best = x; } }
    g.rings.push({ id: nextId++, row, kind, x: best, z, r, amp, pace: (0.8 + random() * 0.4) * (g.stage === 2 ? 1.35 : 1), phase: random() * 6, born: g.clock });
  }
  function setRings() { g.rings = []; g.due = []; const more = players.length > 3 ? 1 : 0; for (const [row, kind, n] of g.stage === 2 ? [[0, 1, 2 + more], [1, 2, 2], [2, 2, 2 + more]] : [[0, 0, 2 + more], [1, 1, 2 + more], [2, 2, 2]]) for (let i = 0; i < n; i++) hang(row, kind); }
  const lineUp = (i) => { const x = (i - (players.length - 1) / 2) * (players.length > 5 ? 1.35 : 1.7); return { x, z: 0, face: Math.atan2(-x * 0.75, 22), range: FLIGHT.field }; };
  function through(p, was, now) { // which rings hung between these two places?
    for (const q of [...g.rings]) {
      if (was.z >= q.z || now.z < q.z) continue;
      const k = (q.z - was.z) / Math.max(1e-6, now.z - was.z), x = lerp(was.x, now.x, k); if (Math.abs(x - ringX(q)) > q.r + REACH) continue;
      g.rings.splice(g.rings.indexOf(q), 1); g.due.push([g.clock + 0.9, q.row, q.kind]);
      p.combo++; const pts = RINGS[q.kind].points * double() * p.combo; p.score += pts; p.disc.got += pts;
      add(p, 'rings'); if (q.kind === 2) add(p, 'gold'); if (p.combo === 2) add(p, 'combos');
      g.event('ring', `+${pts}`, p.id); g.event('feel', p.combo > 1 ? `good|${p.combo} rings! +${pts}` : q.kind === 2 ? `good|Gold! +${pts}` : `hit|+${pts}`, p.id);
    }
  }

  // ---------- the course ----------
  function tee() { g.lean = (random() < 0.5 ? -1 : 1) * (0.07 + random() * 0.09); g.wind = round((random() * 2 - 1) * hole().wind); if (hole().wind >= 1 && Math.abs(g.wind) < 0.4) g.wind = 0.4 * Math.sign(g.wind || 1); players.forEach((p, i) => { p.card[g.stage] = 0; p.holed = false; p.disc = null; place(p, (i - (players.length - 1) / 2) * 1.3, 0); }); }
  function place(p, x, z) { p.line = lineFrom(x, z, hole(), (z === 0 ? 1 : 0.6) * g.lean); p.on = 0; }
  const active = (p) => !p.holed && p.card[g.stage] < MOST;
  function holedOut(p) {
    p.holed = true; const n = p.card[g.stage], under = n - hole().par;
    const words = n === 1 ? 'In one throw!' : under < 0 ? 'One under par!' : under === 0 ? 'Par!' : 'In!'; if (n === 1) add(p, 'aces'); if (under < 0) add(p, 'birdies'); add(p, 'baskets'); most(p, 'long', Math.round(p.disc.line.d));
    g.event(n === 1 || under < 0 ? 'ace' : 'in', `${p.name}: ${words}`, p.id); g.event('feel', `good|${words}`, p.id);
  }

  // ---------- a throw ----------
  function toss(p, power, bank, lag = 0) {
    let line = p.line, b = clamp(bank, -1, 1); const k = reachOf(power);
    if (course) { const need = tiltFor(line, hole(), g.wind); b += clamp(need - b, -0.035, 0.035); p.card[g.stage]++; p.score++; }
    line = { ...line, range: line.range * (course ? k : Math.min(1.1, 0.62 + 0.38 * Math.min(1, k) + Math.max(0, k - 1))) };
    p.disc = { line, bank: b, wind: course ? g.wind : 0, s: 0, end: 1, got: 0, soft: power < 0.24, pace: FLIGHT.speed / Math.max(line.range, 14) }; p.disc.at = flyAt(line, b, p.disc.wind, 0);
    p.combo = 0; p.on = 2; add(p, 'throws'); g.event('throw', '', p.id); if (lag) glide(p, lag);
  }
  function rest(p, x, z, kind, say) {
    const d = p.disc; p.on = 3; d.rest = 0; d.at = { x, z, y: 0.06 };
    if (kind) { g.event(kind, '', p.id); g.event('feel', `bad|${say}`, p.id); }
  }
  function glide(p, dt) {
    const d = p.disc, before = { ...d.at }; d.s += dt * d.pace * (1.15 - 0.3 * Math.min(1, d.s)); const now = flyAt(d.line, d.bank, d.wind, d.s); d.at = now;
    if (!course) {
      through(p, before, now);
      if (d.s >= 1) { p.disc = null; p.on = 0; p.wait = AGAIN; if (!d.got) g.event('feel', d.soft ? 'miss|A bit harder!' : 'miss|Tilt to bend it to a ring', p.id); }
      return;
    }
    const h = hole(), [bx, bz] = h.basket;
    for (const [tx, tz, r] of h.trees) if (Math.hypot(now.x - tx, now.z - tz) < r && now.y < 7) { const a = Math.atan2(bx - tx, bz - tz), side = (before.x - tx) * Math.cos(a) - (before.z - tz) * Math.sin(a) < 0 ? -1 : 1; return rest(p, tx + Math.cos(a) * side * (r + 2), tz - Math.sin(a) * side * (r + 2), 'tree', 'You hit a tree. Tilt to go around it'); } // on from beside it
    if (d.s > 0.8 && Math.hypot(now.x - bx, now.z - bz) < CATCH) { p.on = 3; d.rest = 0; d.at = { x: bx, z: bz, y: 1 }; return holedOut(p); }
    if (d.s < 1) return;
    const slip = d.s - 1; now.y = Math.max(0.06, 1 - (slip * d.line.range / 1.6) ** 2); // the last bit: down and along the grass
    if (slip * d.line.range < 1.7) return;
    if (wet(now.x, now.z, h.pond)) { let s = d.s; const q = {}; do { s -= 0.02; flyAt(d.line, d.bank, d.wind, s, q); } while (s > 0.05 && wet(q.x, q.z, h.pond)); flyAt(d.line, d.bank, d.wind, Math.max(0, s - 1.6 / d.line.range), q); g.splash = [round(now.x), round(now.z)]; return rest(p, q.x, q.z, 'splash', 'Splash! Throw again from the shore'); }
    const left = Math.hypot(now.x - bx, now.z - bz); rest(p, now.x, now.z);
    g.event('land', '', p.id); g.event('feel', `hit|${left < 9 ? 'So close! ' : ''}${far(left)} to go`, p.id);
  }

  const begin = () => { g.time = 0; g.go('intro'); if (course) { tee(); g.event('turn', `Hole ${g.stage + 1}: ${hole().name}`); } else { players.forEach((p, i) => { p.line = lineUp(i); p.disc = null; p.on = 0; p.wait = 0; }); setRings(); g.left = ROUND; g.event('turn', STAGES[g.stage].name); } };
  const next = () => { if (g.stage + 1 >= g.stages) { g.event('over'); return g.go('over'); } g.stage++; begin(); };
  const toThrow = (p) => (course ? g.phase === 'play' && active(p) && p.on === 1 : g.phase === 'play' && p.on !== 2 && p.wait <= 0);
  g.ready = toThrow;

  /** Somebody new: rings at once, disc golf from the next hole on, with the most throws for each hole they missed. */
  g.join = (p) => {
    if (g.phase === 'over') return null;
    if (course ? g.phase !== 'intro' : g.phase !== 'intro' && g.phase !== 'play') return (g.stage + 1 >= g.stages ? null : false);
    const q = g.add(p), i = players.length - 1;
    if (course) { q.card = Array(g.stage).fill(MOST + 1); q.score = g.stage * (MOST + 1); q.card[g.stage] = 0; place(q, (i - (players.length - 1) / 2) * 1.3, 0); }
    else { players.forEach((o, k) => { o.line = lineUp(k); }); q.on = g.phase === 'play' ? 1 : 0; }
    return true;
  };
  g.input = (id, msg, lag = 0) => {
    const p = players.find((q) => q.id === id); if (!p || !msg || g.phase === 'over') return false;
    if (msg.t === 'aim') { p.bank = msg.on === false ? p.bank : clamp(num(msg.x, 0), -1, 1); return true; }
    if (msg.t !== 'disc' || !toThrow(p)) return false;
    p.bank = clamp(num(msg.x, 0), -1, 1); toss(p, clamp(num(msg.power, 0.6), 0, 1.1), p.bank, clamp(num(lag, 0), 0, 0.3)); return true;
  };
  g.update = (dt) => {
    dt = g.tick(dt); const k = 1 - Math.exp(-dt * 16);
    for (const p of players) { p.shown += (p.bank - p.shown) * k; p.wait = Math.max(0, p.wait - dt); if (p.on === 2) glide(p, dt); }
    if (g.phase === 'over') return;
    if (g.phase === 'intro') { if (g.time > (course ? TIMES.hole : TIMES.intro)) { g.go('play'); for (const p of players) p.on = 1; } return; }
    if (!course) {
      for (const d of [...g.due]) if (g.clock >= d[0]) { g.due.splice(g.due.indexOf(d), 1); hang(d[1], d[2]); }
      if (g.phase === 'play') { for (const p of players) if (p.on === 0) p.on = 1; g.left = Math.max(0, g.left - dt); if (g.left <= 0) { g.go('rest'); g.event('whistle'); } }
      else if (g.phase === 'rest' && g.time > TIMES.rest && !players.some((p) => p.on === 2)) next();
      return;
    }
    if (g.phase === 'play') {
      for (const p of players) if (toThrow(p) && (g.time > HURRY || (!g.here(p) && g.time > 0.8))) toss(p, 0.6, tiltFor(p.line, hole(), g.wind) + gauss(random) * 0.16); // somebody who is away does not hold the others up
      if (players.every((p) => !active(p) || p.on === 3) && !players.some((p) => p.on === 2)) g.go('rest');
    } else if (g.phase === 'rest') { if (g.time > TIMES.rest) g.go(players.some(active) ? 'walk' : 'card'); if (g.phase === 'walk') for (const p of players) if (active(p)) { place(p, p.disc.at.x, p.disc.at.z); p.disc = null; } if (g.phase === 'card') { for (const p of players) if (!p.holed) { p.card[g.stage]++; p.score++; } g.event('card'); } }
    else if (g.phase === 'walk') { if (g.time > TIMES.walk) { g.go('play'); for (const p of players) if (active(p)) p.on = 1; } }
    else if (g.phase === 'card' && g.time > TIMES.card) next();
  };
  g.par = () => HOLES.slice(0, g.stages).reduce((a, h) => a + h.par, 0);
  g.soloScore = () => players[0].score;
  g.show = (s) => (course ? `${s} throws` : `${s}`);
  g.stats = () => tallies(players, course ? [['Baskets', 'baskets'], ['Holes in one', 'aces'], ['Under par', 'birdies'], ['Longest basket', (p) => (p.tally?.long > 0 ? far(p.tally.long) : '')]] : [['Rings', (p) => of(p.tally?.rings ?? 0, p.tally?.throws ?? 0).replace(/ of .*/, '')], ['Throws', 'throws'], ['Gold rings', 'gold'], ['Two in one throw', 'combos']]);
  const par = (s) => { const d = s - g.par(); return d ? `${Math.abs(d)} ${d < 0 ? 'under' : 'over'} par` : 'par'; };
  g.result = () => (g.phase !== 'over' ? null : course ? g.table((p) => p.score, (p) => `${p.score} throws, ${par(p.score)}`, (s) => `${s} throws, ${par(s)}`) : g.table((p) => p.score, (p) => `${p.score} points`, (s) => `${s} points`));
  g.frame = () => ({ ...g.common(), stage: g.stage, left: round(g.left), wind: g.wind, score: players.map((p) => p.score), card: players.map((p) => p.card[g.stage] ?? 0), holed: players.map((p) => (p.holed ? 1 : 0)),
    lies: players.map((p, i) => [i, round(p.line.x), round(p.line.z), round(p.line.face), round(p.line.range)]), aims: players.map((p, i) => [i, round(p.shown), toThrow(p) ? 1 : 0, p.on]),
    discs: players.flatMap((p, i) => (p.disc ? [[i, round(p.disc.at.x), round(p.disc.at.y), round(p.disc.at.z), round(p.disc.bank), p.on === 2 ? 1 : 0]] : [])), rings: g.rings.map((q) => [q.id, q.kind, round(ringX(q)), q.z, q.r, round(Math.min(1, (g.clock - q.born) * 2.5))]), splash: g.splash ?? [0, 0] });
  begin(); return g;
}
