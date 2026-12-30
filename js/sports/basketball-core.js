// Basketball: the three point contest (pure, no DOM). 1 on 1 and 2 on 2 are in basketball-game-core.js, the shot itself in basketball-shot.js.
// Real rules: five racks of five from corner to corner, a ball is 1 point, the last of a rack 2, one rack of your choice is all money balls,
// two balls from far out are worth 3, and there are 70 seconds. The most anybody can score is 40.
import { clamp, createMatch, lerp, num, round } from './match.js';
import { add, of, tallies } from '../tally.js';
import { ARC, JUMP, TIPS, along, flight, judge, jumpHeight } from './basketball-shot.js';
import { choicesOf, sportById } from '../catalog.js';
import { createHoopsGame } from './basketball-game-core.js';
export * from './basketball-shot.js';

export const MODES = sportById('basketball').modes;
export const CONTEST = { time: 70, pick: 12, best: 40, money: 2 }; // money: the rack in the middle, for whoever does not choose
export const RACK = 5, STAND = ARC + 0.2, FAR = 8.55;
export const BEAT = 1.15, FIRST = 0.75;    // without jumps: the ring closes this often, and first this long after the ball is in hand
const FIRE = 3, WALK = 6.2, RAD = Math.PI / 180;
/** The seven places of the contest from the left corner to the right: five racks and two single balls far out. */
export const STOPS = [{ rack: 0, a: -58 }, { rack: 1, a: -29 }, { rack: -1, a: -14.5 }, { rack: 2, a: 0 }, { rack: -1, a: 14.5 }, { rack: 3, a: 29 }, { rack: 4, a: 58 }];
export const TOTAL = STOPS.reduce((n, s) => n + (s.rack < 0 ? 1 : RACK), 0);
export const spotAt = (i, r) => { const a = STOPS[[0, 1, 3, 5, 6][clamp(i, 0, 4)]].a * RAD; return [Math.sin(a) * r, Math.cos(a) * r]; };
/** Where somebody stands at a stop. slot 1: on the other side of the rack, 2 and 3: behind, when several get there together. */
export function standAt(stop, slot = 0) {
  const { a, rack } = STOPS[stop], s = Math.sin(a * RAD), c = Math.cos(a * RAD), r = (rack < 0 ? FAR : STAND) + (slot > 1 ? 1.45 : 0), along = slot % 2 ? (rack < 0 ? 1.4 : 2.1) : 0;
  return [s * r + c * along, c * r - s * along];
}
/** The way round the racks for the j-th of m people who shoot together: nobody starts where another does. */
export function routeFor(j, m) {
  const all = STOPS.map((_, i) => i);
  if (m === 2 && j === 1) return all.reverse();
  const from = m < 3 ? 0 : [0, 3, 6, 1, 5][j % 5];
  return [...all.slice(from), ...all.slice(0, from)];
}

export function createBasketball(options) {
  if (options.mode === 'one' || options.mode === 'two') return createHoopsGame(options);
  const g = createMatch({ ...options, mode: 'racks' }, () => ({
    score: 0, made: 0, shots: 0, streak: 0, long: 0, x: 0, z: 9, state: 'wait', since: 0, at: 0, ball: 0, slot: 0, shift: 0, sway: 0, flicks: [], clean: 0, last: null, tip: 0, money: CONTEST.money, sure: false,
  }));
  const courts = choicesOf('basketball', 'court'), chosen = courts.findIndex((c) => c.id === options.court);
  const { random, players } = g, jumps = options.jump === true, n = options.started ?? players.length;
  // Up to five shoot at once. Six to eight take two turns, so nobody waits longer than one clock.
  const each = Math.ceil(n / (n > 5 ? 2 : 1));
  players.forEach((p, i) => { p.heat = Math.floor(i / each); p.route = routeFor(i % each, Math.min(each, n - p.heat * each)); });
  g.court = chosen < 0 ? Math.floor(random() * courts.length) : chosen; g.heat = 0; g.heats = n > 5 ? 2 : 1; g.balls = []; g.ballId = 0; g.left = CONTEST.time; g.phase = 'pick';
  const inHeat = (p) => p.heat === g.heat, stop = (p) => STOPS[p.route[Math.min(p.at, STOPS.length - 1)]], size = (s) => (s.rack < 0 ? 1 : RACK);
  g.stop = stop;
  g.active = (i) => g.phase === 'play' && inHeat(players[i]) && players[i].at < STOPS.length;
  g.first = () => FIRST; g.beat = () => BEAT;
  /** What a ball is worth: 1, a money ball 2, from far out 3. */
  g.worth = (p, k = p.ball) => { const s = stop(p); return s.rack < 0 ? 3 : k === RACK - 1 || s.rack === p.money ? 2 : 1; };

  function place(p, i) {
    if (g.phase === 'over') return [(i - (players.length - 1) / 2) * 1.2, 6];
    if (inHeat(p) && g.phase !== 'pick' && p.at < STOPS.length) return standAt(p.route[p.at], p.slot);
    if (g.phase === 'pick') return [(i - (players.length - 1) / 2) * 1.15, 5.2 + Math.abs(i - (players.length - 1) / 2) * 0.12];
    return [(i - (players.length - 1) / 2) * 1.25, 10.7];
  }
  /** A free side of the rack. */
  function settle(p) {
    if (p.at >= STOPS.length) return;
    const here = p.route[p.at], taken = players.filter((q) => q !== p && inHeat(q) && q.at < STOPS.length && q.route[q.at] === here).map((q) => q.slot);
    p.slot = [0, 1, 2, 3].find((k) => !taken.includes(k)) ?? 0;
  }
  function begin() {
    for (const p of players) if (inHeat(p)) { p.ball = p.at = p.clean = p.streak = 0; p.state = 'run'; settle(p); }
    g.turn = players.findIndex(inHeat); g.left = CONTEST.time;
    g.event('round', g.heats > 1 ? `Group ${g.heat + 1} of ${g.heats}` : `${CONTEST.time} seconds. Go get them!`); g.go('intro');
  }

  function shoot(p, i, power, when, aim) {
    // In the air only the top of the jump counts; from the floor, with jumps, there is no hurry at all.
    const air = when - (p.leapAt ?? -9), up = jumps && air >= JUMP.quick && air < JUMP.air, u = when - p.since - FIRST;
    const off = up ? air - JUMP.up : jumps ? 0 : u < -0.55 ? -0.55 : u - Math.round(Math.max(0, u) / BEAT) * BEAT;
    const { side, long, last } = judge(p, { d: Math.hypot(p.x, p.z), power, aim, off, high: up, random });
    const top = up && Math.abs(off) <= JUMP.good, from = [p.x + (p.left ? -0.15 : 0.15), 2.35 + (up ? jumpHeight(air) : 0), p.z - 0.25], worth = g.worth(p), s = stop(p);
    g.balls.push({ id: ++g.ballId, at: g.clock, f: flight(from, { side, long }), who: i, look: s.rack < 0 ? 2 : worth === 2 ? 1 : 0, gold: s.rack >= 0 && worth === 2, worth, top, told: 0, done: false, rack: s.rack, last: s.rack >= 0 && p.ball === RACK - 1 });
    p.shots++; p.ball++; p.state = 'shot'; p.since = g.clock; p.last = last; p.tip = last[2];
    g.event('shot', '', p.id);
  }

  function land(b) {
    const p = players[b.who]; b.done = true;
    if (b.f.scored) {
      p.made++; p.streak++; p.long = Math.max(p.long, p.streak); p.score += b.worth; if (b.rack >= 0) p.clean++;
      g.event(b.gold ? 'gold' : b.f.clean ? 'swish' : 'in', b.worth === 3 ? `${p.name} from far out! +3` : p.streak === FIRE ? `${p.name} is on fire!` : '', p.id);
      if (b.top) add(p, 'jump'); if (b.f.clean) add(p, 'swish'); if (b.gold) add(p, 'gold'); if (b.worth === 3) add(p, 'far');
      g.event('feel', `${b.gold || b.worth === 3 || b.f.clean ? 'good' : 'hit'}|+${b.worth}`, p.id);
    } else { p.streak = 0; g.event('miss', '', p.id); g.event('feel', `miss|${TIPS[p.tip] || 'So close! Same again'}`, p.id); }
    if (b.last) { if (p.clean === RACK) { add(p, 'perfect'); g.event('perfect', `${p.name}: perfect rack!`, p.id); } p.clean = 0; }
  }

  /** Somebody new shoots with the group after this one, on a full clock of their own; before the first group starts, with that one. */
  g.join = (p) => {
    if (g.phase === 'over' || (g.phase === 'break' && g.heat + 1 >= g.heats)) return null;
    if (g.phase === 'pick' && players.filter(inHeat).length < 5) { const q = g.add(p); q.heat = 0; q.route = routeFor(players.filter(inHeat).length - 1, 3); return true; }
    const last = g.heats - 1, room = last > g.heat && players.filter((q) => q.heat === last).length < 5, q = g.add(p);
    if (!room) g.heats++;
    q.heat = g.heats - 1; q.route = routeFor(players.filter((o) => o.heat === q.heat).length - 1, 3);
    return true;
  };
  g.input = (id, msg, lag = 0) => {
    const i = players.findIndex((p) => p.id === id), p = players[i];
    if (!p) return false;
    if (msg?.t === 'button') { // which rack is all money balls: until your own clock starts
      const k = /^rack([1-5])$/.exec(msg.id)?.[1];
      if (!k || !(g.phase === 'pick' || p.heat > g.heat)) return false;
      p.money = k - 1; p.sure = true; g.event('picked', '', p.id); return true;
    }
    if (msg?.t === 'leap') {
      const now = g.clock - clamp(num(lag, 0), 0, 0.15);
      if (!jumps || !g.active(i) || p.state !== 'ready' || now - (p.leapAt ?? -9) < JUMP.air) return false;
      p.leapAt = now; return true;
    }
    if (msg?.t !== 'shoot' || !g.active(i) || p.state !== 'ready' || g.left <= 0) return false;
    const when = g.clock - clamp(num(lag, 0), 0, 0.5);
    if (when - p.since < 0.12) return false; // still catching it
    shoot(p, i, clamp(num(msg.power, 0.5), 0, 1.1), when, clamp(num(msg.aim, 0), -1, 1));
    return true;
  };

  g.update = (dt) => {
    dt = g.tick(dt);
    players.forEach((p, i) => {
      const [x, z] = place(p, i), dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
      if (p.state === 'shot' && g.clock - p.since > 0.42) {
        p.state = 'catch'; p.since = g.clock;
        if (p.at < STOPS.length && p.ball >= size(stop(p))) { p.at++; p.ball = 0; settle(p); }
      }
      if (p.state !== 'shot' && d > 0.02) {
        if (p.state !== 'run') { p.state = 'run'; p.pace = Math.max(WALK, d / 1.3); } // the one long way round is run faster
        const s = Math.min(d, dt * (p.pace ?? WALK)); p.x += dx / d * s; p.z += dz / d * s; p.since = g.clock;
      } else if (p.state === 'run' || p.state === 'wait' || (p.state === 'catch' && g.clock - p.since > 0.16)) { if (g.active(i)) { p.state = 'ready'; p.since = g.clock; } else p.state = 'wait'; }
      if (!g.active(i) && p.state === 'ready') p.state = 'wait';
    });
    for (const b of g.balls) {
      const t = g.clock - b.at;
      while (b.f.hit[b.told] && b.f.hit[b.told][0] <= t) g.event(b.f.hit[b.told++][1]);
      const at = b.f.scored || b.f.hit.find(([, k]) => k === 'floor')?.[0] || b.f.end;
      if (!b.done && t >= at) land(b);
    }
    g.balls = g.balls.filter((b) => g.clock - b.at < b.f.end);
    if (g.phase === 'pick') {
      const all = players.filter((p) => g.here(p) && inHeat(p));
      if (g.time > CONTEST.pick || (g.time > 1 && all.length && all.every((p) => p.sure))) begin();
    } else if (g.phase === 'intro') { if (g.time > 2.2 && players.every((p) => !inHeat(p) || p.state !== 'run')) { g.go('play'); g.event('go'); } }
    else if (g.phase === 'play') {
      const before = Math.ceil(g.left); g.left = Math.max(0, g.left - dt);
      if (Math.ceil(g.left) < before && g.left <= 5 && g.left > 0) g.event('tick');
      if (g.left <= 0 && before > 0) g.event('horn');
      const busy = g.balls.some((b) => !b.done), going = players.some((p, i) => g.active(i) && (g.here(p) || !players.some(g.here)));
      if ((g.left <= 0 || !going) && !busy) g.go('break');
    } else if (g.phase === 'break' && g.time > 1.6) {
      if (++g.heat < g.heats) begin(); else { g.heat = g.heats - 1; g.event('over'); g.go('over'); }
    }
  };

  g.soloScore = () => players[0].score;
  g.stats = () => tallies(players, [['Shots in', (p) => of(p.made, p.shots)], ['Swishes', 'swish'], ...(jumps ? [['Jump shots', 'jump']] : []), ['Best streak', (p) => p.long], ['Money balls', 'gold'], ['Far balls', 'far'], ['Perfect racks', 'perfect']]);
  g.result = () => (g.phase === 'over' ? g.table((p) => p.score, (p) => `${p.score} of ${CONTEST.best} points, ${p.made} of ${p.shots} in`, (s) => `${s} of ${CONTEST.best} points`) : null);
  const STATES = ['run', 'catch', 'ready', 'shot', 'wait'], at = [0, 0, 0];
  g.frame = () => ({
    ...g.common(), court: g.court, heat: g.heat, heats: g.heats, left: round(g.left),
    // index, x, z, state, its age, look of the ball in hand, streak, seconds to the beat, height, stop (-1: not shooting), balls gone here
    p: players.map((p, i) => { const air = g.clock - (p.leapAt ?? -9), on = inHeat(p) && p.at < STOPS.length && g.phase !== 'pick'; return [i, round(p.x), round(p.z), STATES.indexOf(p.state), round(g.clock - p.since), on ? stop(p).rack < 0 ? 2 : g.worth(p) - 1 : 0, p.streak, p.state !== 'ready' ? 9 : jumps ? (air < JUMP.air ? round((JUMP.up - air) * BEAT / JUMP.up) : 9) : round(toBeat(g.clock - p.since)), round(jumpHeight(air)), on ? p.route[p.at] : -1, p.ball]; }),
    score: players.map((p) => p.score), money: players.map((p) => p.money), sure: players.map((p) => (p.sure ? 1 : 0)), aim: players.map((p) => p.last ?? [-1, 0, 0]),
    // number, x, y, z, look (1 money ball, 2 from far out), whose
    balls: g.balls.map((b) => { along(b.f.path, g.clock - b.at, at); return [b.id, round(at[0]), round(at[1]), round(at[2]), b.look, b.who]; }),
  });
  return g;
}
/** Seconds until the ring closes next; negative just after it did. */
export function toBeat(age, first = FIRST, every = BEAT) {
  const u = age - first;
  if (u < 0) return -u;
  const r = u % every;
  return r < 0.2 ? -r : every - r;
}
