// Basketball shootout: rules and ball flight (pure, no DOM).
// Metres. The middle of the rim is above x = 0, z = 0; players stand on the +z side, the backboard is on the -z side.
import { clamp, createMatch, gauss, lerp, num, round } from './match.js';
import { add, of, tallies } from '../tally.js';

export const MODES = [{ id: 'timed', name: 'Quick shootout' }, { id: 'racks', name: 'Racks' }];
export const RIM = { y: 3.05, r: 0.27 }, BALL = 0.12, BOARD = { z: -0.45, w: 0.92, low: 2.88, high: 3.98 };
export const ARC = 6.75;
// beat, first: how often the ring closes, and how soon after the catch. Every round is quicker than the one before.
// A game opens close by, ends with the sliding hoop, and has two surprises in between.
// slide: how far the hoop wanders. hop: it jumps between three places instead. rim: a wider hoop. g: gravity. gold: every n-th ball is a money ball.
export const ROUNDS = [
  { name: 'Close range', r: 4.7, points: 2, beat: 1.2, first: 0.8 },
  { name: 'From the arc', r: ARC, points: 3, beat: 1.1, first: 0.72 },
  { name: 'Giant hoop! Shoot fast', r: 5.2, points: 2, beat: 0.8, first: 0.5, rim: 1.7 },
  { name: 'Moon balls! They float', r: 5.6, points: 3, beat: 1.1, first: 0.7, g: 0.42 },
  { name: 'Gold rush! Every other ball is gold', r: 5.2, points: 2, beat: 1.05, first: 0.68, gold: 2 },
  { name: 'Jumping hoop', r: 5.2, points: 3, beat: 1.1, first: 0.72, hop: 1.5 },
  { name: 'The hoop moves! Last 5 seconds count double', r: 5.6, points: 3, slide: 1.1, beat: 1, first: 0.65 },
];
export const COUNT = 4;                    // rounds in a quick shootout
const ROUND_TIME = 15, SPOT_TIME = 5, FIRE = 3, BLAZE = 6, HOP = 3, RUSH = 5, RACK_TIME = 26, RACK = 5;
const ANGLES = [-58, -29, 0, 29, 58];
export const BEAT = 1.15, FIRST = 0.75;    // the ring closes this often, and first this long after the ball is in hand
export const PERFECT = 0.17;               // seconds either side of the beat that cost nothing
export const FEEL = { close: 0.52, far: 0.64, slack: 0.20, learn: 0.5, straight: 0.13 };
// A jump shot: flick up to jump, flick forward at the top. up: seconds to the top, air: the whole jump, high: metres.
// quick: a flick this soon after is one single movement, and counts as a shot from the floor. good: seconds either side of the top for the extra point.
export const JUMP = { up: 0.42, air: 0.84, high: 0.5, quick: 0.2, good: 0.17 };
export const jumpHeight = (since) => (since > 0 && since < JUMP.air ? JUMP.high * 4 * (since / JUMP.air) * (1 - since / JUMP.air) : 0);
const RAD = Math.PI / 180, GRAVITY = 9.81;

export const spotAt = (i, r) => { const a = ANGLES[clamp(i, 0, 4)] * RAD; return [Math.sin(a) * r, Math.cos(a) * r]; };
/** The flick a distance asks for. */
export const needFor = (d) => lerp(FEEL.close, FEEL.far, clamp((d - 4.7) / (ARC - 4.7), 0, 1.2));

/**
 * One shot, worked out in advance: a point every 1/60 s. side and long are metres past the middle of the rim.
 * hoop(t) is where the rim is, t seconds after the ball leaves the hand.
 */
export function flight(from, { side = 0, long = 0, hoop = () => 0, rim = 1, g: pull = 1 }) {
  const G = GRAVITY * pull, R = RIM.r * rim;
  const apex = RIM.y + 1 + Math.hypot(from[0], from[2]) * 0.1, up = Math.sqrt(2 * G * (apex - from[1])), T = up / G + Math.sqrt(2 * (apex - RIM.y) / G);
  const x0 = hoop(T), dx = x0 - from[0], dz = -from[2], d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d;
  let [x, y, z] = from, vx = (dx + ux * long - uz * side) / T, vz = (dz + uz * long + ux * side) / T, vy = up;
  const path = [[x, y, z]], h = 1 / 240, near = R - 0.05;
  let scored = 0, touched = 0, floor = 0, hit = [];
  for (let i = 1; i < 240 * 7; i++) {
    const t = i * h, cx = hoop(t), py = y;
    vy -= G * h; x += vx * h; y += vy * h; z += vz * h;
    const rx = x - cx, rh = Math.hypot(rx, z);
    if (!scored) {
      const px = cx + (rh ? rx / rh : 1) * R, pz = (rh ? z / rh : 0) * R, nx = x - px, ny = y - RIM.y, nz = z - pz, n = Math.hypot(nx, ny, nz);
      if (n < BALL + 0.012 && n > 0) { // the iron
        const v = (vx * nx + vy * ny + vz * nz) / n;
        if (v < 0) { const k = 1.5 * v / n; vx = (vx - k * nx) * 0.86; vy -= k * ny; vz = (vz - k * nz) * 0.86; if (t - touched > 0.06) hit.push([t, 'rim']); touched = t; }
        x = px + nx / n * (BALL + 0.013); y = RIM.y + ny / n * (BALL + 0.013); z = pz + nz / n * (BALL + 0.013);
      }
      if (z - BALL < BOARD.z && z > BOARD.z - 0.2 && Math.abs(rx) < BOARD.w + BALL && y > BOARD.low - BALL && y < BOARD.high + BALL && vz < 0) {
        z = BOARD.z + BALL; vz *= -0.6; vx *= 0.9; hit.push([t, 'board']);
      }
    }
    if (!scored && py >= RIM.y && y < RIM.y && Math.hypot(x - cx, z) < near) { scored = t; vx = vx * 0.15; vz *= 0.15; vy *= 0.55; } // the net slows it
    if (y < BALL && vy < 0) { y = BALL; vy *= -0.62; vx *= 0.8; vz *= 0.8; if (!floor) floor = t; hit.push([t, 'floor']); }
    if (i % 4 === 0) path.push([x, y, z]);
    if (floor && t > floor + 0.9) break;
  }
  return { path, scored, clean: scored > 0 && !hit.some(([t]) => t < scored), hit: hit.slice(0, 6), end: path.length / 60 };
}

/** One useful thing after a miss, by number (see p.last). */
export const TIPS = ['', 'Too soft: flick a bit harder', 'Too hard: a bit softer', 'Too early: wait for the ring', 'Too late: go as it closes', 'Too far left: flick straight', 'Too far right: flick straight', 'Too late: flick at the top of your jump'];
export function createBasketball(options) {
  const g = createMatch({ ...options, mode: options.mode === 'racks' ? 'racks' : 'timed' }, () => ({
    score: 0, made: 0, shots: 0, streak: 0, long: 0, spot: 0, x: 0, z: 9, state: 'run', since: 0, ball: 0, shift: 0, sway: 0, flicks: [], clean: 0, last: null, tip: 0, racks: 0,
  }));
  const { random, players } = g, jumps = options.jump === true, n = players.length, timed = g.mode === 'timed';
  // Two different surprises, in any order.
  const pool = [1, 2, 3, 4, 5], draw = () => pool.splice(Math.min(pool.length - 1, Math.floor(random() * pool.length)), 1)[0];
  g.plan = timed ? [0, draw(), draw(), ROUNDS.length - 1] : [0]; g.kind = () => g.plan[g.round] ?? 0;
  g.round = 0; g.balls = []; g.ballId = 0; g.left = ROUND_TIME;
  g.racks = n > 6 ? 3 : n > 4 ? 4 : 5; // for everybody
  const rule = () => ROUNDS[g.kind()];
  // Where the hoop is t seconds into the round. During the introduction and the break it waits in the middle.
  const slide = (t) => {
    if (!timed || g.phase !== 'play') return 0;
    const u = Math.max(0, t - g.began), { slide: wide, hop } = rule(), stop = (k) => [0, 1, 0, -1][k % 4] * hop;
    if (wide) return Math.sin(u * 0.85) * wide;
    if (hop) { const k = Math.floor(u / HOP), v = clamp((u - k * HOP) / 0.45, 0, 1); return k ? lerp(stop(k - 1), stop(k), v * v * (3 - 2 * v)) : 0; }
    return 0;
  };
  g.began = 0;
  g.active = (i) => g.phase === 'play' && (timed || i === g.turn);
  g.first = () => (timed ? rule().first : FIRST); g.beat = () => (timed ? rule().beat : BEAT);
  const rush = () => timed && g.round === COUNT - 1 && g.phase === 'play' && g.left <= RUSH;
  // The last rack of the long game is all gold.
  const money = (p) => (timed && rule().gold ? p.ball % rule().gold === rule().gold - 1 : (p.ball % RACK) === RACK - 1 || (!timed && p.racks === g.racks - 1));
  const times = (p) => (!timed || p.streak < FIRE ? 1 : p.streak < BLAZE ? 2 : 3);

  function place(p, i) { // where a player should stand now
    if (timed && n > 4) { const a = lerp(-62, 62, ((i + g.moves) % n) / (n - 1)) * RAD, r = rule().r; return [Math.sin(a) * r, Math.cos(a) * r]; } // a place for everybody, side by side
    if (timed) return spotAt((i * (n > 2 ? 1 : 2) + g.moves + (n === 1 ? 2 : n === 4 ? 0 : 1)) % 5, rule().r);
    if (i === g.turn && g.phase !== 'over') return spotAt(p.racks % 5, ARC);
    return g.phase === 'over' ? [(i - (n - 1) / 2) * 1.2, 6] : [-5.6 + i * 0.9, 8.6];
  }
  g.moves = 0;
  const intro = () => { g.event('round', timed ? `Round ${g.round + 1}: ${rule().name}` : `${g.current.name}: ${g.current.racks === g.racks - 1 ? 'the golden rack' : `rack ${g.current.racks + 1} of ${g.racks}`}`); g.go('intro'); };

  function shoot(p, i, power, when, aim) {
    const d = Math.hypot(p.x, p.z), need = needFor(d);
    // Some flick from the wrist and some with the whole arm. The first shot tells what is normal for this player.
    // The middle of the last five flicks is what is normal, so a single wild one stays wild.
    if (!p.flicks.length) { p.shift = clamp(need - num(power, need), -FEEL.learn, FEEL.learn); p.sway = aim; }
    p.flicks = [...p.flicks.slice(-4), [need - num(power, need), aim]];
    const flick = num(power, need) + p.shift;
    // How far from the moment the ring closed, on the beat before or after.
    const beat = g.beat(), u = when - p.since - g.first(), pe = flick - need;
    // In the air only the top of the jump counts; from the floor, with jumps, there is no hurry at all.
    const air = when - (p.leapAt ?? -9), up = jumps && air >= JUMP.quick && air < JUMP.air, top = up && Math.abs(air - JUMP.up) <= JUMP.good;
    const te = up ? air - JUMP.up : jumps ? 0 : u < -0.55 ? -0.55 : u - Math.round(Math.max(0, u) / beat) * beat;
    const over = (v, free) => Math.sign(v) * Math.max(0, Math.abs(v) - free);
    const we = aim - p.sway, usual = (k) => { const a = p.flicks.map((q) => q[k]).sort((x, y) => x - y); return a[a.length >> 1]; };
    if (p.flicks.length > 2) { p.shift = clamp(usual(0), -FEEL.learn, FEEL.learn); p.sway = usual(1); }
    const side = clamp(over(te, PERFECT) * 0.6 + Math.sign(we) * (Math.min(Math.abs(we), FEEL.straight) * 0.6 + over(Math.abs(we), FEEL.straight) * 2.2), -1.1, 1.1) + gauss(random) * 0.012, much = over(pe, FEEL.slack);
    // Too hard goes past the rim.
    // Every change in power moves the ball a little; a normal flick still drops in.
    const long = (much < 0 ? -0.08 + much * 3.2 : much > 0.10 ? Math.min(2.3, 1.75 + (much - 0.10) * 2) : much > 0 ? 0.14 + much * 3 : 0.03 + pe / FEEL.slack * 0.11) + gauss(random) * 0.012;
    const base = g.clock, from = [p.x + (p.left ? -0.15 : 0.15), 2.35 + (up ? jumpHeight(air) : 0), p.z - 0.25];
    const f = flight(from, { side, long, hoop: (t) => slide(base + t), rim: rule().rim, g: rule().g });
    const gold = money(p), worth = (timed ? rule().points * times(p) * (rush() ? 2 : 1) : 1) * (gold ? 2 : 1) + (top ? 1 : 0);
    g.balls.push({ id: ++g.ballId, at: base, f, who: i, gold, worth, top, told: 0, done: false });
    p.shots++; p.ball++; p.state = 'shot'; p.since = g.clock; // What spoiled it most, for one tip: 0 nothing, 1 too soft, 2 too hard, 3 early, 4 late, 5 left, 6 right.
    const bad = Math.abs(over(pe, FEEL.slack)) * 2.6, late = Math.abs(over(te, PERFECT)) * 0.6, wide = Math.abs(over(we, FEEL.straight)) * 1.9;
    p.last = [round(flick), round(need), bad + late + wide < 0.06 ? 0 : wide > bad && wide > late ? (we < 0 ? 5 : 6) : bad > late ? (pe < 0 ? 1 : 2) : te < 0 ? 3 : up ? 7 : 4];
    p.tip = p.last[2];
    g.event('shot', '', p.id);
  }

  function land(b) {
    const p = players[b.who];
    b.done = true;
    if (b.f.scored) {
      p.made++; p.streak++; if (!timed) p.clean++; p.long = Math.max(p.long, p.streak); p.score += b.worth;
      g.event(b.gold ? 'gold' : b.f.clean ? 'swish' : 'in', b.gold ? `Money ball! +${b.worth}` : timed && p.streak === BLAZE ? `${p.name} is unstoppable! Triple points` : p.streak === FIRE ? `${p.name} is on fire!${timed ? ' Double points' : ''}` : '', p.id);
      if (b.top) { add(p, 'jump'); if (!b.gold && p.streak !== FIRE && !(timed && p.streak === BLAZE)) g.event('jump', '', p.id); }
      if (b.f.clean) add(p, 'swish'); if (b.gold) add(p, 'gold');
      g.event('feel', b.f.clean || b.gold ? 'good' : 'hit', p.id);
      if (b.gold && p.clean === RACK) add(p, 'perfect'), g.event('perfect', 'Perfect rack!', p.id);
    } else { p.streak = 0; g.event('miss', '', p.id); g.event('feel', `miss|${TIPS[p.tip] || 'So close! Same again'}`, p.id); }
  }

  function next() { // racks: somebody else, or the end
    const open = (p) => p.racks < g.racks && (g.here(p) || !players.some(g.here));
    let k = g.turn;
    for (let i = 0; i < n; i++) { k = (k + 1) % n; if (open(players[k])) break; }
    const least = Math.min(...players.filter(open).map((p) => p.racks));
    if (!players.some(open)) { g.event('over'); return g.go('over'); }
    if (players[k].racks > least) k = players.findIndex((p) => open(p) && p.racks === least);
    g.turn = k; intro();
  }

  g.input = (id, msg, lag = 0) => {
    const i = players.findIndex((p) => p.id === id), p = players[i];
    if (jumps && p && msg?.t === 'leap') {
      const now = g.clock - clamp(num(lag, 0), 0, 0.15);
      if (!g.active(i) || p.state !== 'ready' || now - (p.leapAt ?? -9) < JUMP.air) return false;
      p.leapAt = now; return true;
    }
    if (!p || msg?.t !== 'shoot' || !g.active(i) || p.state !== 'ready' || (timed && g.left <= 0)) return false;
    const when = g.clock - clamp(num(lag, 0), 0, 0.5);
    if (when - p.since < 0.15) return false; // still catching it
    shoot(p, i, clamp(num(msg.power, 0.5), 0, 1.1), when, clamp(num(msg.aim, 0), -1, 1));
    return true;
  };

  g.update = (dt) => {
    dt = g.tick(dt);
    players.forEach((p, i) => {
      const [x, z] = place(p, i), dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
      if (p.state === 'shot' && g.clock - p.since > (timed ? 0.45 : 0.6)) { p.state = 'catch'; p.since = g.clock; }
      if (p.state !== 'shot' && d > 0.02) { const s = Math.min(d, dt * 5.2); p.x += dx / d * s; p.z += dz / d * s; p.state = 'run'; p.since = g.clock; }
      else if (p.state === 'run' || (p.state === 'catch' && g.clock - p.since > 0.25)) { if (g.active(i) && (timed || p.ball < RACK)) { p.state = 'ready'; p.since = g.clock; } else p.state = 'catch'; }
      if (!g.active(i) && p.state === 'ready') p.state = 'catch';
    });
    for (const b of g.balls) {
      const t = g.clock - b.at;
      while (b.f.hit[b.told] && b.f.hit[b.told][0] <= t) g.event(b.f.hit[b.told++][1]);
      const at = b.f.scored || b.f.hit.find(([, k]) => k === 'floor')?.[0] || b.f.end;
      if (!b.done && t >= at) land(b);
    }
    g.balls = g.balls.filter((b) => g.clock - b.at < b.f.end);
    const air = g.balls.some((b) => !b.done);
    if (g.phase === 'intro') { if (g.time > 2.3 && players.every((p, i) => (timed || i === g.turn ? p.state !== 'run' : true))) { g.left = timed ? ROUND_TIME : RACK_TIME; g.began = g.clock; g.go('play'); g.event('go'); } }
    else if (g.phase === 'play') {
      const before = Math.ceil(g.left);
      g.left = Math.max(0, g.left - dt);
      if (Math.ceil(g.left) < before && g.left <= 5 && g.left > 0) g.event('tick');
      if (timed) {
        if (before > RUSH && Math.ceil(g.left) <= RUSH && rush()) g.event('rush', 'Double points!');
        const m = g.round * 4 + Math.min(3, Math.floor(g.time / SPOT_TIME));
        if (m !== g.moves && g.left > 0) g.moves = m;
        if (g.left <= 0 && !air) { g.event('horn'); g.go('break'); }
      } else {
        const p = g.current;
        if ((p.ball >= RACK || g.left <= 0 || (!g.here(p) && players.some(g.here))) && !air) { p.racks++; p.ball = 0; p.clean = 0; g.go('break'); }
      }
    } else if (g.phase === 'break' && g.time > (timed ? 1.9 : 1.4)) {
      if (!timed) return next();
      for (const p of players) { p.ball = 0; p.streak = 0; }
      if (++g.round >= COUNT) { g.round = COUNT - 1; g.event('over'); g.go('over'); } else { g.moves = g.round * 4; intro(); }
    }
  };

  g.soloScore = () => players[0].score;
  g.show = (s) => `${s}`;
  g.stats = () => tallies(players, [['Shots in', (p) => of(p.made, p.shots)], ['Swishes', 'swish'], ...(jumps ? [['Jump shots', 'jump']] : []), ['Best streak', (p) => p.long], ['Money balls', 'gold'], ['Perfect racks', 'perfect']]);
  g.result = () => (g.phase === 'over' ? g.table((p) => p.score, (p) => `${p.score} points, ${p.made} of ${p.shots} in`, (s) => `${s} points`) : null);
  g.frame = () => ({
    ...g.common(), round: g.round, kind: g.kind(), left: round(g.left), hoop: round(slide(g.clock)),
    // index, x, z, state (0 run, 1 waiting, 2 ball in hand, 3 shooting), its age, money ball, streak, seconds to the beat
    p: players.map((p, i) => [i, round(p.x), round(p.z), ['run', 'catch', 'ready', 'shot'].indexOf(p.state), round(g.clock - p.since), money(p) ? 1 : 0, p.streak, p.state !== 'ready' ? 9 : jumps ? (g.clock - (p.leapAt ?? -9) < JUMP.air ? round((JUMP.up - g.clock + p.leapAt) * BEAT / JUMP.up) : 9) : round(toBeat(g.clock - p.since, g.first(), g.beat())), round(jumpHeight(g.clock - (p.leapAt ?? -9)))]),
    score: players.map((p) => p.score), ball: players.map((p) => p.ball), rack: players.map((p) => p.racks), aim: players.map((p) => p.last ?? [-1, 0, 0]),
    balls: g.balls.map((b) => { const k = clamp((g.clock - b.at) * 60, 0, b.f.path.length - 1), a = b.f.path[Math.floor(k)], c = b.f.path[Math.min(b.f.path.length - 1, Math.floor(k) + 1)]; return [b.id, ...a.map((v, i) => round(lerp(v, c[i], k % 1))), b.gold ? 1 : 0]; }),
  });
  g.rule = rule;
  intro();
  return g;
}
/** Seconds until the ring closes next; negative just after it did. */
export function toBeat(age, first = FIRST, every = BEAT) {
  const u = age - first;
  if (u < 0) return -u;
  const r = u % every;
  return r < 0.2 ? -r : every - r;
}
