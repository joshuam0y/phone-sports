// Air hockey: the table, the pucks, the paddles, teams that take turns at the table, and computer players (pure, no DOM).
// Metres, seen from above: x along the table (side 0 plays on the left), y across it, + is the far side of the screen.
import { skillsFor, padPlayer } from './rivals.js';
import { clamp, createMatch, gauss, lerp, num, round } from './match.js';
import { add, most, tallies } from '../tally.js';

export const MODES = [{ id: 'easy', name: 'Computer: easy' }, { id: 'normal', name: 'Computer: normal' }, { id: 'hard', name: 'Computer: hard' }, { id: 'versus', name: 'Against each other' }];
export const TABLE = { L: 1.2, W: 0.62, GOAL: 0.28, PUCK: 0.066, PAD: 0.112 };
export const WIN = 7, TIME = 180, LATE = 45, SHIFT = 15, SUDDEN = 60; // goals, and seconds: of a match, of its end with two pucks, between changes of a team, of extra time
export const TIMES = { intro: 2.4, face: 0.9, goal: 2 };
const { L, W, GOAL, PUCK, PAD } = TABLE, STEP = 1 / 240, HAND = 4.6, LOST = 1; // m/s of a thumb; seconds without news from a phone
// Computer players. speed: m/s; think: seconds between two ideas; err: metres beside where they mean to be; dash: of a shot
export const LEVELS = { easy: { speed: 0.75, think: 0.34, err: 0.1, dash: 1.0 }, normal: { speed: 1.35, think: 0.2, err: 0.06, dash: 1.7 }, hard: { speed: 2.3, think: 0.09, err: 0.025, dash: 2.6 }, guard: { speed: 0.8, think: 0.2, err: 0.05, dash: 0 } };
export const SIDES = [{ name: 'Blue', color: '#2fd4ff' }, { name: 'Pink', color: '#ff4fa8' }];
/** The end of a side: -1 is left. */
const endOf = (side) => (side ? 1 : -1);
const fold = (y, m) => { const p = 4 * m; let v = (((y + m) % p) + p) % p; if (v > 2 * m) v = p - v; return v - m; }; // a straight line between two walls

/** Who plays where: rows of player numbers, -1 is a computer. */
export function teamsFor(mode, n) {
  const all = Array.from({ length: n }, (_, i) => i), wide = n > 2 || (n > 1 && mode !== 'versus') ? 2 : 1;
  const sides = mode === 'versus' && n > 1 ? [all.filter((i) => i % 2 === 0), all.filter((i) => i % 2)] : [all, []];
  for (const s of sides) while (s.length < wide) s.push(-1);
  return { sides, wide };
}

export function createAirHockey(options) {
  const g = createMatch({ ...options, mode: MODES.some((m) => m.id === options.mode) ? options.mode : 'normal' }, () => ({ goals: 0 }));
  const { players, random } = g, level = LEVELS[g.mode] ?? LEVELS.normal;
  const skills = skillsFor(4, random);
  g.turn = -1; // nobody has to wait for a turn
  const { sides, wide } = teamsFor(g.mode, players.length);
  Object.assign(g, { sides, wide, score: [0, 0], left: TIME, sudden: false, late: false, extra: 0, shift: SHIFT, pads: [], pucks: [], heat: 0, rally: 0, lastGoal: -1, winner: -2 });
  const nameOf = (i) => players[i]?.name ?? 'Computer';
  g.teamName = (s) => sides[s].filter((i) => i >= 0).sort((a, b) => a - b).map(nameOf).join(' & ') || 'Computer';
  const home = (side, slot) => ({ x: endOf(side) * (L - (slot ? 0.66 : 0.26)), y: wide > 1 ? (slot ? 0.18 : -0.12) : 0 });
  function newPad(side, slot, who) {
    const h = home(side, slot);
    return { id: who >= 0 ? who : 20 + side * 2 + slot, side, slot, who, x: h.x, y: h.y, vx: 0, vy: 0, tx: h.x, ty: h.y, held: false, news: -9, err: [0, 0], idea: 0, own: who < 0 ? padPlayer(level, skills[side * 2 + slot], random) : null };
  }
  for (const s of [0, 1]) for (let k = 0; k < wide; k++) g.pads.push(newPad(s, k, sides[s][k]));
  const benchOf = (s) => sides[s].filter((i) => i >= 0 && !g.pads.some((p) => p.who === i));
  g.onTable = (i) => g.pads.find((p) => p.who === i) ?? null;
  g.sideOf = (i) => (sides[1].includes(i) ? 1 : 0);
  /** How many changes until somebody on the bench plays: 1 is the next. */
  g.waitOf = (i) => benchOf(g.sideOf(i)).indexOf(i) + 1;

  /** The one who has played longest makes room for the one who has waited longest. */
  function change() {
    g.shift = SHIFT;
    for (const s of [0, 1]) {
      const next = benchOf(s).find((i) => g.here(players[i])); if (next === undefined) continue;
      const slot = g.nextSlot?.[s] ?? 0, k = g.pads.findIndex((p) => p.side === s && p.slot === slot), old = g.pads[k];
      (g.nextSlot ??= [0, 0])[s] = (slot + 1) % wide;
      const fresh = newPad(s, slot, next); fresh.x = old.x; fresh.y = old.y; g.pads[k] = fresh;
      if (old.who >= 0) { sides[s].splice(sides[s].indexOf(old.who), 1); sides[s].push(old.who); } // to the end of the line
      g.event('change', '', players[next].id); g.event('feel', 'good|You’re on!', players[next].id);
    }
  }

  function drop(to) { // the puck for whoever let one in
    g.pucks = [{ id: g.eventId * 2 + 100, x: to < 0 ? 0 : endOf(to) * 0.36, y: 0, vx: to < 0 ? (random() < 0.5 ? -0.55 : 0.55) : 0, vy: to < 0 ? (random() - 0.5) * 0.3 : 0, by: [null, null], last: null, still: 0 }];
    if (g.late) g.pucks.push({ ...g.pucks[0], id: g.pucks[0].id + 1, x: to < 0 ? 0 : -g.pucks[0].x, y: to < 0 ? 0.3 : 0, vx: -g.pucks[0].vx, by: [null, null] });
    g.rally = 0; g.heat = 0;
  }

  // ---------- computers, and paddles nobody is holding ----------
  const attends = (p) => p.held && g.clock - p.news < LOST && players[p.who]?.connected;
  function think(p, dt) {
    const human = p.who >= 0, k = human ? (g.here(players[p.who]) ? LEVELS.guard : LEVELS.normal) : p.own, e = endOf(p.side), h = home(p.side, p.slot); if (k.out) h.x -= e * k.out;
    p.idea -= dt; if (p.idea <= 0) { p.idea = k.think * (0.7 + random() * 0.6); p.err = [gauss(random) * k.err, gauss(random) * k.err]; p.sees = null; if (p.own) { p.bank = random() < k.bank ? (random() < 0.5 ? -1 : 1) : 0; p.gentle = random() < k.soft ? 0.65 : 1; if (random() < k.rest) { p.sees = true; p.idea += 0.12 + random() * 0.2; } } }
    if (p.sees) return p.pace; // still busy with the last idea
    const depth = (q) => L - q.x * e; // metres from our own goal line
    const q = [...g.pucks].sort((a, b) => depth(a) + (a.vx * e > 0 ? -0.5 : 0) - depth(b) - (b.vx * e > 0 ? -0.5 : 0))[0];
    p.sees = true; p.pace = k.speed; p.tx = h.x; p.ty = h.y;
    if (!q || g.phase !== 'play') return p.pace;
    const d = depth(q), coming = q.vx * e > 0.15, fast = Math.hypot(q.vx, q.vy), mates = g.pads.filter((m) => m.side === p.side && m !== p);
    const nearest = mates.every((m) => Math.hypot(m.x - q.x, m.y - q.y) > Math.hypot(p.x - q.x, p.y - q.y));
    if (d < L + 0.05 && k.dash && nearest && !(coming && fast > 1.3)) { // ours: get behind it, then through it toward the other goal
      const gx = -e * L, gy = p.bank ? p.bank * 2 * (W - PUCK) : clamp(p.err[1] * 2.4, -0.5, 0.5), n = Math.hypot(gx - q.x, gy - q.y), ax = (gx - q.x) / n, ay = (gy - q.y) / n, off = PAD + PUCK + 0.03;
      const behind = (q.x - p.x) * ax + (q.y - p.y) * ay, beside = Math.abs((q.x - p.x) * ay - (q.y - p.y) * ax);
      if (behind > off * 0.6 && beside < 0.07) { p.tx = q.x + ax * 0.2; p.ty = q.y + ay * 0.2; p.pace = k.dash * (p.gentle ?? 1); }
      else { p.tx = q.x - ax * off + q.vx * 0.1; p.ty = q.y - ay * off + q.vy * 0.1; if (behind < 0 && beside < 0.2) p.ty += (p.y >= q.y ? 1 : -1) * 0.2; }
      return p.pace;
    }
    // Otherwise stand where it will come through.
    const t = coming ? Math.max(0, (h.x - q.x) * e / Math.max(0.15, q.vx * e)) : 0, y = coming ? fold(q.y + q.vy * Math.min(t, 1.6), W - PUCK) : q.y * 0.5;
    p.ty = clamp(y + p.err[1], -GOAL - 0.12, GOAL + 0.12) * (p.slot ? 0.9 : 1); p.tx = h.x + p.err[0] * 0.5;
    if (d < L - Math.abs(h.x) - PAD) p.tx = e * (L - PAD); // it got past: back to the goal
    return p.pace;
  }
  function movePad(p, dt) {
    const free = !attends(p), pace = free ? think(p, dt) : HAND, e = endOf(p.side);
    const lo = e < 0 ? -L + PAD : PAD * 0.9, hi = e < 0 ? -PAD * 0.9 : L - PAD, tx = clamp(p.tx, lo, hi), ty = clamp(p.ty, -W + PAD, W - PAD);
    let vx = (tx - p.x) * 24, vy = (ty - p.y) * 24; const v = Math.hypot(vx, vy); if (v > pace) { vx *= pace / v; vy *= pace / v; }
    const soft = free ? 1 - Math.exp(-dt * 14) : 1; // arms of computers have weight
    p.vx += (vx - p.vx) * soft; p.vy += (vy - p.vy) * soft;
  }
  function apart() { // two paddles of one team
    for (let i = 0; i < g.pads.length; i++) for (let j = i + 1; j < g.pads.length; j++) {
      const a = g.pads[i], b = g.pads[j]; if (a.side !== b.side) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-6, o = PAD * 2 - d; if (o <= 0) continue;
      const ka = attends(a) && !attends(b) ? 0.1 : attends(b) && !attends(a) ? 0.9 : 0.5;
      a.x -= dx / d * o * ka; a.y -= dy / d * o * ka; b.x += dx / d * o * (1 - ka); b.y += dy / d * o * (1 - ka);
      for (const p of [a, b]) { const e = endOf(p.side); p.x = clamp(p.x, e < 0 ? -L + PAD : PAD * 0.9, e < 0 ? -PAD * 0.9 : L - PAD); p.y = clamp(p.y, -W + PAD, W - PAD); }
    }
  }

  // ---------- pucks ----------
  let tapAt = -9, wallAt = -9;
  const top = () => 2.7 + Math.min(1, g.heat) * 0.9;
  function limit(q) { const v = Math.hypot(q.vx, q.vy), m = top(); if (v > m) { q.vx *= m / v; q.vy *= m / v; } }
  const wall = (v) => { if (v > 0.35 && g.clock - wallAt > 0.07) { wallAt = g.clock; g.event('wall'); } };
  function walls(q) {
    const e = Math.sign(q.x), inMouth = Math.abs(q.y) < GOAL - PUCK * 0.4;
    if (Math.abs(q.y) > W - PUCK) { const s = Math.sign(q.y); q.y = s * (W - PUCK); if (q.vy * s > 0) { wall(q.vy * s); q.vy *= -0.93; } }
    if (Math.abs(q.x) > L - PUCK) {
      if (inMouth || Math.abs(q.x) > L) { if (Math.abs(q.x) > L) { const m = GOAL - PUCK; if (Math.abs(q.y) > m) { q.y = Math.sign(q.y) * m; q.vy *= -0.5; } } }
      else { q.x = e * (L - PUCK); if (q.vx * e > 0) { wall(q.vx * e); q.vx *= -0.93; } }
    }
  }
  function touch(q, p) {
    const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy), need = PAD + PUCK; if (d >= need) return;
    const nx = d > 1e-6 ? dx / d : -endOf(p.side), ny = d > 1e-6 ? dy / d : 0, into = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny;
    q.x = p.x + nx * need; q.y = p.y + ny * need;
    if (into < 0) {
      const before = -(q.vx * endOf(p.side)) < -0.9 && Math.abs(q.x) > L * 0.45, hard = -into;
      q.vx -= 1.86 * into * nx; q.vy -= 1.86 * into * ny; limit(q);
      const news = q.last !== p.id || g.clock - (q.at ?? -9) > 0.25; q.at = g.clock;
      if (hard > 0.25 && g.clock - tapAt > 0.06) { tapAt = g.clock; g.event(hard > 2 ? 'smack' : 'tap', '', players[p.who]?.id ?? null); }
      if (news) { q.last = p.id; q.by[p.side] = p.who; g.rally++; g.heat = Math.max(0, (g.rally - 6) / 16); if (p.who >= 0) { add(players[p.who], 'hits'); most(players[p.who], 'fast', Math.round(Math.hypot(q.vx, q.vy) * 12)); if (before) add(players[p.who], 'saves'); } }
    }
    walls(q);
    const ex = q.x - p.x, ey = q.y - p.y, o = need - Math.hypot(ex, ey); // caught between a paddle and the wall: the paddle gives way
    if (o > 0) { const n = Math.hypot(ex, ey) || 1; p.x -= ex / n * o; p.y -= ey / n * o; }
    q.still = 0;
  }
  function slide(q, dt) {
    const k = Math.exp(-dt * 0.16); q.vx *= k; q.vy *= k; q.x += q.vx * dt; q.y += q.vy * dt; walls(q);
    for (const p of g.pads) touch(q, p);
    q.still += dt;
    if (q.still > 5) { q.still = 0; q.vx = -Math.sign(q.x || 1) * (0.8 + random() * 0.4); q.vy = (random() - 0.5) * 0.8; g.event('air'); } // the table blows it back into play
  }
  const bump = (a, b) => { const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-6, o = PUCK * 2 - d; if (o <= 0) return; const nx = dx / d, ny = dy / d; a.x -= nx * o / 2; a.y -= ny * o / 2; b.x += nx * o / 2; b.y += ny * o / 2; const v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (v < 0) { a.vx += v * nx; a.vy += v * ny; b.vx -= v * nx; b.vy -= v * ny; limit(a); limit(b); } };

  function goal(q) {
    const s = q.x > 0 ? 0 : 1, by = q.by[s], who = players[by ?? -1];
    g.score[s]++; g.lastGoal = s; g.scorer = by ?? -1; if (who) { who.goals++; add(who, 'goals'); }
    const far = Math.max(...g.score), own = q.by[s] === null && q.by[1 - s] !== null;
    g.event('goal', own ? 'Own goal!' : who ? `${who.name} scores!` : by === -1 ? 'The computer scores!' : 'Goal!', who?.id ?? null);
    for (const [i, p] of players.entries()) g.event('feel', g.sideOf(i) === s ? (i === by ? 'good|You scored!' : 'good|Goal for you!') : 'bad|They scored', p.id);
    if (far >= WIN || g.sudden) g.winner = s;
    g.go('goal');
  }
  function finish() { if (g.winner < -1) g.winner = g.score[0] === g.score[1] ? -1 : g.score[0] > g.score[1] ? 0 : 1; g.pucks = []; g.event('over'); g.go('over'); }

  g.input = (id, msg, lag = 0) => {
    const i = players.findIndex((p) => p.id === id), p = i >= 0 && g.onTable(i);
    if (!p || msg?.t !== 'slide' || g.phase === 'over') return false;
    if (!msg.on) { p.held = false; return true; }
    const e = endOf(p.side), lo = e < 0 ? -L + PAD : PAD * 0.9, hi = e < 0 ? -PAD * 0.9 : L - PAD;
    p.held = true; p.news = g.clock;
    p.tx = lerp(lo, hi, (clamp(num(msg.x, 0), -1, 1) + 1) / 2); p.ty = clamp(num(msg.y, 0), -1, 1) * (W - PAD);
    return true;
  };
  g.update = (dt) => {
    dt = g.tick(dt);
    if (g.phase === 'over') return;
    for (const p of g.pads) movePad(p, dt);
    const n = Math.max(1, Math.ceil(dt / STEP)), h = dt / n;
    for (let k = 0; k < n; k++) {
      for (const p of g.pads) { p.x += p.vx * h; p.y += p.vy * h; }
      apart();
      if (g.phase !== 'play') continue;
      if (g.pucks.length > 1) bump(g.pucks[0], g.pucks[1]);
      for (const q of g.pucks) { slide(q, h); if (Math.abs(q.x) > L + PUCK) { goal(q); break; } }
    }
    if (g.phase === 'intro') { if (g.time > TIMES.intro) { drop(-1); g.go('face'); } }
    else if (g.phase === 'face') { if (g.time > TIMES.face) g.go('play'); }
    else if (g.phase === 'goal') {
      if (g.time <= TIMES.goal) return;
      if (g.winner >= 0) return finish();
      if (g.left <= 0 && g.score[0] !== g.score[1]) return finish();
      change(); drop(1 - g.lastGoal); g.go('face');
    } else if (g.phase === 'play') {
      if (benchOf(0).length + benchOf(1).length && (g.shift -= dt) <= 0) change();
      if (g.sudden) { if ((g.extra += dt) > SUDDEN) finish(); return; }
      g.left = Math.max(0, g.left - dt);
      if (!g.late && g.left <= LATE) { g.late = true; const [q] = g.pucks; g.pucks.push({ id: q.id + 1, x: 0, y: q.y > 0 ? -0.3 : 0.3, vx: q.x > 0 ? -0.5 : 0.5, vy: 0, by: [null, null], last: null, still: 0 }); g.event('double', 'Two pucks!'); }
      if (g.left <= 0) { if (g.score[0] !== g.score[1]) finish(); else { g.sudden = true; g.event('sudden', 'Next goal wins!'); } }
    }
  };
  // Alone: how many goals better than the computer.
  g.soloScore = () => g.score[0] - g.score[1];
  g.show = (s) => (s > 0 ? `won by ${s}` : s < 0 ? `lost by ${-s}` : 'a tie');
  g.stats = () => tallies(players, [['Goals', 'goals'], ['Saves', 'saves'], ['Hits', 'hits'], ['Fastest shot', (p) => (p.tally?.fast ? `${Math.round(p.tally.fast * 0.621)} mph` : '')]]);
  g.result = () => {
    if (g.phase !== 'over') return null;
    const w = g.winner, order = w === 1 ? [1, 0] : [0, 1], ids = (s) => sides[s].filter((i) => i >= 0).map((i) => players[i].id), many = (s) => ids(s).length > 1;
    return {
      title: w < 0 ? 'It’s a tie!' : `${many(w) && ids(w).length > 2 ? `Team ${SIDES[w].name}` : g.teamName(w)} ${many(w) && ids(w).length < 3 ? 'win' : 'wins'}!`,
      rows: order.map((s) => ({ name: g.teamName(s), text: `${g.score[s]}`, winner: w < 0 || w === s, ...(ids(s).length ? {} : { cpu: true }) })),
      places: (w < 0 ? [[...ids(0), ...ids(1)]] : order.map(ids)).filter((l) => l.length),
    };
  };
  g.frame = () => ({ ...g.common(), score: [...g.score], left: round(g.left), sudden: g.sudden ? 1 : 0, late: g.late ? 1 : 0, last: g.lastGoal, heat: round(Math.min(1, g.heat)), win: g.winner,
    pads: g.pads.map((p) => [p.id, p.side, round(p.x), round(p.y), attends(p) ? 1 : 0]), pucks: g.pucks.map((q) => [q.id, round(q.x), round(q.y)]) });
  g.event('start', 'First to 7');
  return g;
}
