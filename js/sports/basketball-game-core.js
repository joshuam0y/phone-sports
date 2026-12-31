// Basketball 1 on 1 and 2 on 2, on half a court (pure, no DOM). How it ends and where it is played: `options` in js/catalog.js.
// Everybody runs by themselves; a person decides when to go faster (pump), cross over or steal (swipe), jump, block, pass (flick forward) and shoot.
// Computers fill the empty places. More people than places: teams change after every basket. See docs/SPORTS.md.
import { clamp, createMatch, gauss, lerp, num, round } from './match.js';
import { choicesOf } from '../catalog.js';
import { add, of, tallies } from '../tally.js';
import { ARC, JUMP, TIPS, along, flight, judge, jumpHeight } from './basketball-shot.js';

const ENDS = choicesOf('basketball', 'end'), COURTS = choicesOf('basketball', 'court');
export const GAME = { shot: 14, sudden: 60 };
export const TEAMS = [{ name: 'Orange team', color: '#ff8a3c' }, { name: 'Blue team', color: '#2878e0' }];
export const LOB = { near: 3.4, far: 3.2, time: 0.85, before: 0.6 }; // an alley-oop: how close to the hoop the one is who flies, how far away who throws, and how early to jump
// A dunk needs a run at the hoop and nobody in the way (from: metres; still: so close that no run is needed; room: how near a defender closes the lane).
export const DUNK = { from: 2.4, still: 1.7, room: 1.35, time: 0.5, high: 1.15, hang: 0.5 }, STEAL = { reach: 1.9, wait: 1.1, open: 0.85 }, BLOCK = { reach: 1.45, late: 0.36 };
export const BUMP = { reach: 1.3, wait: 0.4, push: 3.6 }; // shoulder to shoulder: a pump into the defender moves them back
const SIDE = 7.6, BACK = -1.7; // over these lines the ball is out
const DRIVE = 4.9, CLEAR = 5.6, SLIDE = 4.4, RUN = 5.3, JOG = 2.4, EASY = 4.7, PUMP = 0.42, BOUNDS = { x: 7.5, near: -0.7, far: 10.4 };
const SPOTS = [[-6, 1.6], [-5, 4.8], [5, 4.8], [6, 1.6], [-2.4, 1.7], [2.4, 1.7]], TOP = [0, 7.7];
/** What everybody does, in the order of the numbers in a frame. */
export const ACTS = ['idle', 'move', 'dribble', 'drive', 'rise', 'follow', 'guard', 'reach', 'swipe', 'dunk', 'stumble', 'bench', 'cheer', 'sad', 'catch', 'fall', 'hold', 'hang'];
export const MODES_OF_BALL = ['hold', 'pass', 'shot', 'loose', 'dunk', 'dead'];
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), out = (b) => Math.hypot(b.x, b.z);

export function createHoopsGame(options) {
  const size = options.mode === 'one' ? 1 : 2;
  const extra = () => ({ x: 0, z: 9, face: Math.PI, act: 'bench', since: 0, leapAt: -9, push: 0, lane: 1, stun: 0, stealAt: -9, crossAt: -9, handAt: -9, doing: 0, score: 0, points: 0, made: 0, shots: 0, threes: 0, shift: 0, sway: 0, flicks: [], last: null, think: 1, fire: 0, jumpIn: 0, vx: 0, vz: 0, hangAt: -9, bumpAt: -9, hits: 0 });
  const g = createMatch({ ...options, mode: options.mode }, extra), { players, random } = g, chance = (v) => random() < v;
  g.noBest = true; g.size = size; g.end = ENDS.find((e) => e.id === options.end) ?? ENDS[0];
  const place = COURTS.findIndex((c) => c.id === options.court); g.court = place < 0 ? Math.floor(random() * COURTS.length) : place;
  const bodies = players.map((p, i) => Object.assign(p, { k: i, team: options.mode === 'mates' ? 0 : i % 2, cpu: false }));
  let made = 0;
  for (const team of [0, 1]) while (bodies.filter((b) => b.team === team).length < size) bodies.push({ ...extra(), k: bodies.length, team, cpu: true, id: `c${made}`, name: size === 1 ? 'Computer' : `Computer ${++made}`, color: TEAMS[team].color, connected: true, left: false });
  g.bodies = bodies;
  g.teams = TEAMS.map((t, k) => {
    const members = bodies.filter((b) => b.team === k).map((b) => b.k), people = members.filter((i) => !bodies[i].cpu).map((i) => bodies[i].name);
    return { ...t, members, people, short: people.length === 1 ? people[0] : people.length ? t.name : 'Computer', color: people.length === 1 ? bodies[members.find((i) => !bodies[i].cpu)].color : t.color, next: 0 };
  });
  if (g.teams[0].color === g.teams[1].color) g.teams[1].color = TEAMS[1].color;
  g.score = [0, 0]; g.poss = 0; g.left = g.end.time; g.shot = GAME.shot; g.sudden = false; g.on = [[], []]; g.starts = [0, 0];
  g.ball = { mode: 'dead', by: 0, x: 0, y: 1, z: 7.5 }; g.expose = 0; g.exposeIn = 2.5; g.cleared = true; g.last = null;
  const auto = (b) => b.cpu || !g.here(b), body = (k) => bodies[k], court = () => [...g.on[0], ...g.on[1]].map(body);
  const handler = () => (g.ball.mode === 'hold' ? body(g.ball.by) : null), foes = (b) => g.on[1 - b.team].map(body), mates = (b) => g.on[b.team].map(body).filter((q) => q !== b);
  const nearest = (b) => foes(b).reduce((a, q) => (!a || far(b, q) < far(b, a) ? q : a), null);
  const air = (b) => g.clock - b.leapAt, high = (b) => {
    if (b.act === 'dunk') return DUNK.high * (1 - (1 - clamp((g.clock - b.since) / DUNK.time, 0, 1)) ** 2); // up to the rim, slower and slower
    return Math.max(jumpHeight(air(b)), DUNK.high - 4.9 * Math.max(0, g.clock - b.hangAt - DUNK.hang) ** 2, 0); // hangs on the rim, lets go, falls
  };
  const act = (b, what) => { if (b.act !== what) { b.act = what; b.since = g.clock; } };
  const feel = (b, kind, say = '') => { if (!b.cpu) g.event('feel', `${kind}${say ? `|${say}` : ''}`, b.id); };
  g.handler = handler; g.isOn = (k) => g.on[bodies[k].team].includes(k); g.manOf = (b) => { const i = g.on[b.team].indexOf(b.k); return body(g.on[1 - b.team][i] ?? g.on[1 - b.team][0]); };
  g.canLob = (b, to) => Boolean(to) && g.cleared && out(to) < LOB.near && out(b) > LOB.far && to.stun <= 0;
  /** Is it a dunk right now? A run at the hoop, or right under it, and the lane open. */
  g.canDunk = (b) => g.cleared && out(b) < DUNK.from && (b.push > 0 || out(b) < DUNK.still) && !foes(b).some((q) => q.stun <= 0 && air(q) >= JUMP.air && far(q, b) < DUNK.room && out(q) < out(b) + 0.15);
  g.nearest = nearest; g.air = air; g.far = far; g.out = out; g.mates = mates;

  // ---------- who plays, and where the ball starts ----------
  function pickFive(team, first) { // the ones who waited longest come on
    const t = g.teams[team], ready = t.members.filter((k) => g.here(body(k))), list = ready.length ? ready : t.members;
    if (!first && list.length > size) t.next += size;
    g.on[team] = Array.from({ length: Math.min(size, list.length) }, (_, i) => list[(t.next + i) % list.length]);
    while (g.on[team].length < size) g.on[team].push(t.members.find((k) => !g.on[team].includes(k)));
  }
  function setUp(first = false) {
    pickFive(0, first); pickFive(1, first);
    for (const b of bodies) { b.push = b.stun = b.hits = 0; b.leapAt = b.hangAt = -9; b.jumpIn = b.fire = 0; }
    const list = g.on[g.poss], people = list.filter((k) => !auto(body(k))), start = people.length === 1 ? people[0] : list[g.starts[g.poss]++ % list.length];
    g.starter = start; const giver = g.manOf(body(start)); g.ball = { mode: 'hold', by: giver.k, x: giver.x, y: 1.1, z: giver.z }; g.cleared = true; // the defender checks the ball g.shot = GAME.shot; g.expose = 0; g.exposeIn = 2.4; g.lastPass = null;
    g.go('set');
  }
  const mark = (b) => { // where somebody stands before the ball is in play
    const i = g.on[b.team].indexOf(b.k);
    if (i < 0) { const wait = g.teams[b.team].members.filter((k) => !g.on[b.team].includes(k)); return [(b.team ? 1 : -1) * 7.95, 6.4 + wait.indexOf(b.k) * 1.15]; }
    if (b.team === g.poss) return b.k === g.starter ? TOP : [b.lane * 5, 4.8];
    const [x, z] = mark(g.manOf(b)), d = Math.hypot(x, z) || 1; return [x - x / d * 1.5, z - z / d * 1.5];
  };

  function give(b, fresh = false) { // the ball in somebody's hands
    const was = g.poss;
    g.ball = { mode: 'hold', by: b.k, x: b.x, y: 1, z: b.z }; b.handAt = g.clock; b.think = 0.5 + random() * 0.8; b.fire = 0; g.expose = 0; g.exposeIn = 1.8 + random() * 1.6;
    if (b.team !== was) { g.poss = b.team; g.cleared = false; g.shot = GAME.shot; } else if (fresh) g.shot = Math.max(g.shot, 10);
  }

  // ---------- moves ----------
  function pass(b, to) {
    if (g.ball.mode !== 'hold' || g.ball.by !== b.k || !to || air(b) < JUMP.air * 0.3) return false;
    if (g.canLob(b, to)) { // high to the rim: who jumps for it, dunks it
      g.ball = { mode: 'pass', lob: true, by: b.k, to: to.k, at: g.clock, time: LOB.time, from: [b.x, 1.5, b.z], x: b.x, y: 1.5, z: b.z }; g.lastPass = { by: b.k, to: to.k, at: g.clock };
      if (auto(to) && chance(0.8)) to.jumpIn = LOB.time - 0.3;
      b.handAt = g.clock; add(b, 'passes'); g.event('lob', 'Alley-oop!', b.id); return true;
    }
    g.ball = { mode: 'pass', by: b.k, to: to.k, at: g.clock, time: 0.18 + far(b, to) / 11, from: [b.x, 1.35, b.z], x: b.x, y: 1.35, z: b.z }; g.lastPass = { by: b.k, to: to.k, at: g.clock };
    for (const q of foes(b)) if (auto(q)) { const u = clamp(((q.x - b.x) * (to.x - b.x) + (q.z - b.z) * (to.z - b.z)) / (far(b, to) ** 2 || 1), 0, 1); if (u > 0.2 && u < 0.85 && Math.hypot(b.x + (to.x - b.x) * u - q.x, b.z + (to.z - b.z) * u - q.z) < 0.5 && chance(0.22)) g.ball.cut = q.k; }
    b.handAt = g.clock; add(b, 'passes'); g.event('pass', '', b.id); return true;
  }
  function leap(b, now = g.clock) {
    if (now - b.leapAt < JUMP.air || b.stun > 0 || b.act === 'dunk') return false;
    b.leapAt = now;
    if (g.ball.mode === 'hold' && g.ball.by === b.k && g.canDunk(b)) { // so close: up to the rim it goes
      act(b, 'dunk'); b.since = g.clock; b.leapAt = -9; g.ball = { mode: 'dunk', by: b.k, at: g.clock, from: [b.x, b.z], x: b.x, y: 1.6, z: b.z, slam: b.cpu && chance(0.5) }; g.event('rise', '', b.id);
      for (const q of foes(b)) if (auto(q) && far(q, b) < 1.7 && chance(0.4)) q.jumpIn = 0.05 + random() * 0.2;
    } else if (g.ball.mode === 'hold' && g.ball.by === b.k) {
      g.event('rise', '', b.id);
      for (const q of foes(b)) if (auto(q) && far(q, b) < 1.8 && chance(0.45)) q.jumpIn = 0.1 + random() * 0.32;
    } else if (g.poss !== b.team) { if (g.ball.mode === 'shot' && g.clock - g.ball.at < BLOCK.late) tryBlock(b); }
    else if (g.ball.mode === 'hold' && !b.cpu) call(b);
    return true;
  }
  function call(b) { // open, and says so
    const h = handler(); if (!h || h.team !== b.team || h === b) return false;
    if (auto(h)) { if (out(b) > 0 && air(h) > JUMP.air) h.wish = g.clock + 0.15; } else feel(h, 'hit', `${b.name} is open!`);
    g.event('call', '', b.id); return true;
  }
  function pressure(b) { const q = nearest(b); if (!q) return 0; const near = clamp((1.9 - far(q, b)) / 1.1, 0, 1); return near * (air(q) < 0.65 ? 1 : 0.5) * (q.stun > 0 ? 0.2 : 1); }

  function shoot(b, { power = 0.5, aim = 0, when = g.clock } = {}) {
    if (g.ball.mode !== 'hold' || g.ball.by !== b.k || !g.cleared || g.clock - b.handAt < 0.15) return false;
    const d = out(b), t = when - b.leapAt, up = t >= JUMP.quick && t < JUMP.air, off = up ? t - JUMP.up : 0, top = up && Math.abs(off) <= JUMP.good, hard = pressure(b) * (top ? 0.6 : 1), worth = d >= ARC ? 3 : 2;
    let side, long;
    if (auto(b)) { // a computer: it goes in or not, and looks like it
      const lead = g.score[b.team] - g.score[1 - b.team], ease = g.teams[1 - b.team].people.length ? clamp(1 - lead * 0.04, 0.6, 1.1) : 1;
      const good = chance(lerp(0.7, 0.36, clamp((d - 2) / 5, 0, 1)) * (1 - hard * 0.45) * ease), way = chance(0.5) ? 1 : -1;
      side = good ? gauss(random) * 0.02 : way * (0.24 + random() * 0.22); long = good ? 0.04 + gauss(random) * 0.02 : chance(0.6) ? -0.2 - random() * 0.15 : 0.35;
    } else {
      const j = judge(b, { d, power, aim, off, high: up, random }); b.last = j.last;
      side = j.side + gauss(random) * 0.13 * hard; long = j.long + gauss(random) * 0.17 * hard;
    }
    const from = [b.x + (b.left ? -0.15 : 0.15), 2.35 + (up ? jumpHeight(t) : 0), b.z - 0.2], f = flight(from, { side, long }), rim = f.hit[0]?.[0] ?? 0.9;
    let i = f.path.findIndex((q, k) => k / 60 > rim + 0.08 && q[1] < 1.9); if (i < 0) i = f.path.length - 1;
    g.ball = { mode: 'shot', by: b.k, at: g.clock, f, worth, told: 0, top, hard, drop: i / 60, spot: { x: clamp(f.path[i][0], -7, 7), z: clamp(f.path[i][2], 0.2, 9) }, x: from[0], y: from[1], z: from[2], tried: [] };
    b.shots++; b.push = 0; act(b, 'follow'); b.since = g.clock; g.event('shot', '', b.id);
    for (const q of foes(b)) if (air(q) < 0.6) tryBlock(q);
    return true;
  }
  function tryBlock(q) {
    const s = g.ball, b = body(s.by), t = air(q);
    if (s.mode !== 'shot' || s.tried.includes(q.k) || far(q, b) > BLOCK.reach || t > 0.62 || q.team === b.team) return;
    s.tried.push(q.k);
    if (!chance((auto(q) ? 0.3 : 0.8) - (s.top ? 0.12 : 0))) return;
    blocked(q, b);
  }
  function blocked(q, b) {
    const a = random() * 2 - 1, away = chance(0.35), way = Math.sign(b.x + a * 2) || 1; add(q, 'blocks'); // now and then right over the line
    toss(away ? [way * (SIDE + 1.2), clamp(b.z + 0.6 + random() * 2, 0.5, 9)] : [clamp(b.x + a * 2.6, -7, 7), clamp(b.z + 1.2 + random() * 1.8, 1, 9)], away ? 0.95 : 0.7, q);
    g.event('block', `${q.name} blocks it!`, q.id); feel(q, 'good', 'Blocked it!'); feel(b, 'bad', 'Blocked! Get open first');
  }
  function toss([x, z], time, touch = null) { const s = g.ball; g.ball = { mode: 'loose', by: s.by, touch: touch?.k ?? s.by, at: g.clock, time, from: [s.x, Math.max(1.2, s.y), s.z], spot: { x, z }, x: s.x, y: s.y, z: s.z }; }

  function outside(last) { // over the line: a whistle, and the ball goes to the other side
    g.poss = 1 - last.team; for (const b of bodies) b.push = b.fire = b.jumpIn = 0;
    g.event('whistle', `Out of bounds! ${g.teams[g.poss].short}’s ball`, last.id); g.go('out');
  }
  function bump(b) { // the shoulder into whoever is in the way
    const q = nearest(b); if (!q || q.stun > 0 || g.clock - b.bumpAt < BUMP.wait || far(q, b) > BUMP.reach || out(q) > out(b) + 0.2 || air(b) < JUMP.air || !g.cleared) return false;
    const d = far(q, b) || 1, x = (q.x - b.x) / d, z = (q.z - b.z) / d; b.hits = g.clock - b.bumpAt < 1.7 ? b.hits + 1 : 1; b.bumpAt = g.clock;
    q.vx += x * BUMP.push; q.vz += z * BUMP.push; b.vx -= x * 1.2; b.vz -= z * 1.2; g.event('bump', '', b.id); feel(q, 'hit');
    if (b.hits >= 3 && chance(0.6)) { b.hits = 0; q.stun = 0.75; q.fell = chance(0.4); g.event('truck', '', b.id); feel(b, 'good', 'Right through! Go!'); }
    return true;
  }

  function swipe(b, dir) {
    const h = handler();
    if (h === b) { // a crossover: the ball changes hands and the defender is left behind
      if (g.clock - b.crossAt < 0.8) return false;
      b.crossAt = g.clock; b.lane = dir || -b.lane; b.push = Math.max(b.push, 0.55); g.event('cross', '', b.id);
      const saved = g.expose > 0; g.expose = 0; g.exposeIn = 2.2 + random() * 1.8;
      const q = nearest(b); if (q && far(q, b) < 2.3 && q.stun <= 0 && g.clock - (b.brokeAt ?? -9) > 2 && chance(saved ? 0.85 : 0.35)) { q.stun = 1.05; q.fell = chance(0.5); b.brokeAt = g.clock; add(b, 'crosses'); g.event('ankles', '', b.id); feel(b, 'good', 'You got past! Go!'); }
      return true;
    }
    if (g.poss === b.team || b.stun > 0 || g.clock - b.stealAt < STEAL.wait) return false;
    if (g.ball.mode === 'pass') { b.stealAt = g.clock; act(b, 'swipe'); b.since = g.clock; return true; } // see roll: the hand has to be in the lane
    if (!h) return false;
    b.stealAt = g.clock; act(b, 'swipe'); b.since = g.clock; g.event('swipe', '', b.id);
    if (far(b, h) > STEAL.reach) { if (size === 1) feel(b, 'miss', 'Too far away'); return true; } // 2 on 2: perhaps for a pass that is about to come
    if (chance(g.expose > 0 ? 0.85 : 0.12)) return stolen(b);
    b.stun = 0.7; b.fell = false; feel(b, 'miss', 'Wait until the ball glows'); return true;
  }
  function stolen(b) { const h = body(g.ball.by), lane = g.ball.mode === 'pass'; add(b, 'steals'); give(b); g.event('steal', lane ? `${b.name} jumps the pass!` : `${b.name} steals it!`, b.id); feel(b, 'good', 'Got it! Take it out'); feel(h, 'bad', 'Stolen!'); return true; }

  g.input = (id, msg, lag = 0) => {
    const b = players.find((p) => p.id === id);
    if (!b || g.phase !== 'play' || !g.isOn(b.k)) return false;
    lag = clamp(num(lag, 0), 0, 0.3); b.busyAt = g.clock;
    switch (msg?.t) {
      case 'leap': return leap(b, g.clock - Math.min(lag, 0.12));
      case 'hoops':
        if (msg.kind === 'swipe') return swipe(b, Math.sign(num(msg.dir, 0)));
        if (msg.kind !== 'pump' || g.ball.by !== b.k || g.ball.mode !== 'hold') return false;
        bump(b); b.push = Math.min(0.95, b.push + PUMP); b.pumped = (b.pumped ?? 0) + 1; return true;
      case 'shoot': {
        if (g.ball.mode === 'dunk' && g.ball.by === b.k) { g.ball.slam = true; return true; }
        // On the floor a flick forward is a pass. One that comes just after the landing was meant as a shot, and so is one with the clock running out.
        if (size === 2 && handler() === b && air(b) >= JUMP.air + 0.4 && g.shot > 1.5) return pass(b, mates(b)[0]);
        return shoot(b, { power: clamp(num(msg.power, 0.5), 0, 1.1), aim: clamp(num(msg.aim, 0), -1, 1), when: g.clock - lag });
      }
      case 'button': return msg.id === 'pass' ? (handler() === b ? pass(b, mates(b)[0]) : call(b)) : false;
      default: return false;
    }
  };

  // ---------- computers ----------
  function think(b, dt) {
    const h = handler(), d = out(b), k = b.own ??= { shot: 0.65 + random() * 0.7, far: 0.4 + random() * 1.2, share: 0.5 + random(), hands: 0.5 + random(), quick: 0.75 + random() * 0.6, side: 0.25 + random() * 0.5 }; // a shooter, a passer, a thief: each likes something else
    if (b.jumpIn > 0 && (b.jumpIn -= dt) <= 0) { b.jumpIn = 0; leap(b); }
    if (h !== b) { if (h && h.team !== b.team && g.expose > 0 && g.expose < 0.4 && !g.tried && g.manOf(b) === h) { g.tried = true; if (chance(0.3 * k.hands)) swipe(b, 1); } return; }
    if (b.fire > 0) { if ((b.fire -= dt) <= 0) { b.fire = 0; shoot(b); } return; }
    if (b.wish && g.clock > b.wish) { b.wish = 0; if (pass(b, mates(b)[0])) return; }
    if (!g.cleared) return;
    if (g.expose > 0 && g.expose < 0.35 && !g.saved) { g.saved = true; if (chance(0.35 * k.hands)) swipe(b, 0); }
    if (b.push > 0 && chance(dt * 2.2 * k.hands)) bump(b);
    if (d < 2.1 && b.push > 0) { leap(b); b.push = 0; if (g.ball.mode === 'hold') b.fire = JUMP.up + (random() - 0.5) * 0.1; return; } // a dunk, or a lay-up when somebody is in the way
    if ((b.think -= dt) > 0) return;
    b.think = (0.45 + random() * 0.7) * k.quick;
    const near = nearest(b), open = !near || far(near, b) > 1.75 || near.stun > 0, hurry = g.shot < 4, mate = mates(b)[0];
    if (hurry || (open && d < 7.4 && chance(d < ARC ? 0.55 * k.shot : 0.4 * k.far)) || chance(0.08)) { b.push = 0; leap(b); if (g.ball.mode === 'hold') b.fire = JUMP.up + (random() - 0.5) * 0.1; return; }
    if (mate && chance((g.canLob(b, mate) ? 0.6 : auto(mate) ? 0.2 : 0.4) * k.share)) return void pass(b, mate);
    if (chance(0.25 * k.hands)) swipe(b, 0);
    if (d > 1.6) { b.push = 0.7 + random() * 0.7; b.lane = chance(k.side) ? 1 : -1; }
  }

  // ---------- everybody's legs ----------
  function walk(b, dt) {
    const s = g.ball, h = handler(), own = g.poss === b.team;
    let tx = b.x, tz = b.z, speed = 0; b.stun = Math.max(0, b.stun - dt);
    const go = (x, z, v) => { tx = x; tz = z; speed = v; };
    if (b.act === 'dunk' || b.stun > 0) b.vx = b.vz = 0;
    if (b.act === 'dunk') { const u = clamp((g.clock - s.at) / DUNK.time, 0, 1); if (s.mode === 'dunk' && s.by === b.k) { b.x = lerp(s.from[0], s.from[0] * 0.06, u); b.z = lerp(s.from[1], 0.62, u); } return; }
    if (b.stun > 0) return;
    if (h === b) {
      if (!g.cleared) go(b.x * 0.75, 7.6, CLEAR);
      else if (air(b) < JUMP.air) speed = 0;
      else if (b.push > 0 || (!auto(b) && g.clock - b.handAt > 0.7 && out(b) > EASY)) { // a jog to where a shot is easy, or a sprint to the hoop for whoever pumps
        b.push = Math.max(0, b.push - dt); const d = out(b) || 1, q = nearest(b), ahead = q && far(q, b) < 1.7 && out(q) < d + 0.2;
        let vx = -b.x / d, vz = -b.z / d; if (ahead) { vx += b.z / d * b.lane * 0.95; vz -= b.x / d * b.lane * 0.95; } // round the defender
        const n = Math.hypot(vx, vz) || 1; go(b.x + vx / n, b.z + vz / n, b.push > 0 ? DRIVE : JOG);
      }
    } else if (s.mode === 'shot' || s.mode === 'loose') {
      if (b.act !== 'follow' || g.clock - b.since > 0.5) { const i = g.on[b.team].indexOf(b.k); go(s.spot.x + (b.team ? 0.35 : -0.35), s.spot.z + i * 0.6, RUN); }
    } else if (s.mode === 'pass' && s.to === b.k) { if (s.lob) go(b.x * 0.4, 1.1, RUN); }
    else if (air(b) < JUMP.air) speed = 0;
    else if (own) { // get open
      if (!b.spot || g.clock > (b.moveAt ?? 0) || (h && g.clock > (b.fled ?? 0) && Math.hypot(b.spot[0] - h.x, b.spot[1] - h.z) < 2.6)) { b.fled = g.clock + 1; const by = body(s.by), list = SPOTS.filter((q) => Math.hypot(q[0] - by.x, q[1] - by.z) > 3.4); b.spot = list[Math.floor(random() * list.length)] ?? SPOTS[1]; b.moveAt = g.clock + 2.2 + random() * 1.6; }
      go(b.spot[0], b.spot[1], RUN * 0.8);
    } else { // stay between the man and the hoop
      const q = g.manOf(b), d = out(q) || 1, ball = q === h, gap = ball ? (g.cleared ? (d > 8 ? 1.6 : 1.05) : 1.9) : 1.9; let x = q.x - q.x / d * Math.min(gap, d * 0.6), z = q.z - q.z / d * Math.min(gap, d * 0.6);
      if (!ball && h) { const l = Math.hypot(h.x - q.x, h.z - q.z) || 1; x += (h.x - q.x) / l * 1.1; z += (h.z - q.z) / l * 1.1; } // a step into the passing lane
      go(x, z, SLIDE);
    }
    const dx = tx - b.x, dz = tz - b.z, d = Math.hypot(dx, dz), v = d > 0.04 ? Math.min(speed, d * 7) : 0, k = 1 - Math.exp(-dt * (v ? 11 : 8)); // bodies have weight: nobody starts, stops or turns at once
    b.vx += ((v ? dx / d * v : 0) - b.vx) * k; b.vz += ((v ? dz / d * v : 0) - b.vz) * k; b.pace = Math.hypot(b.vx, b.vz); b.x += b.vx * dt; b.z += b.vz * dt;
  }
  function apart() { // nobody walks through anybody
    const list = court();
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j], d = far(a, b), room = 0.84; if (d >= room || a.act === 'dunk' || b.act === 'dunk') continue;
      const x = d > 0.01 ? (a.x - b.x) / d : 1, z = d > 0.01 ? (a.z - b.z) / d : 0, m = room - d, w = clamp(0.5 + (a.pace - b.pace) * 0.12, 0.2, 0.8); // whoever stands firm gives way the least
      a.x += x * m * w; a.z += z * m * w; b.x -= x * m * (1 - w); b.z -= z * m * (1 - w);
      const rush = (a.vx - b.vx) * x + (a.vz - b.vz) * z; if (rush < 0) { a.vx -= x * rush * w; a.vz -= z * rush * w; b.vx += x * rush * (1 - w); b.vz += z * rush * (1 - w); }
    }
    for (const b of list) { b.x = clamp(b.x, -BOUNDS.x, BOUNDS.x); b.z = clamp(b.z, BOUNDS.near, BOUNDS.far); const d = out(b); if (d < 0.75 && b.act !== 'dunk') { b.x = d ? b.x / d * 0.75 : 0; b.z = d ? b.z / d * 0.75 : 0.75; } }
  }
  function look(b, dt) {
    const s = g.ball, h = handler(), own = g.poss === b.team, turn = (x, z) => { const want = Math.atan2(x - b.x, z - b.z); let d = (want - b.face + Math.PI * 3) % (Math.PI * 2) - Math.PI; b.face += d * clamp(dt * 11, 0, 1); };
    if (b.act === 'dunk') return turn(0, -0.3);
    if (b.act === 'follow' && g.clock - b.since < 0.5) return turn(0, 0);
    if (b.act === 'swipe' && g.clock - b.since < 0.35) return h ? turn(h.x, h.z) : undefined;
    if (h === b) { turn(0, 0); return act(b, air(b) < JUMP.air ? 'rise' : b.pace > 0.3 ? 'drive' : 'dribble'); }
    if (b.stun > 0) return act(b, b.fell ? 'fall' : 'stumble');
    if (own) turn(s.x, s.z); else { const q = g.manOf(b); if (s.mode === 'hold' || s.mode === 'dunk') turn(q.x, q.z); else turn(s.x, s.z); }
    act(b, air(b) < JUMP.air ? 'reach' : b.pace > 0.6 ? (own || s.mode === 'shot' || s.mode === 'loose' ? 'move' : 'guard') : own ? s.mode === 'pass' && s.to === b.k ? 'catch' : 'idle' : 'guard');
  }

  // ---------- the ball ----------
  function basket(b, worth, how, oop = false) {
    b.points += worth; b.score = b.points; b.made++; if (worth === 3) b.threes++; if (how === 'dunk') add(b, 'dunks');
    if (g.lastPass?.to === b.k && g.clock - g.lastPass.at < 5) { const q = body(g.lastPass.by); if (q !== b) add(q, 'assists'); }
    g.score[b.team] += worth; g.last = { by: b.k, worth, how };
    g.event(how, oop ? `${b.name} finishes the alley-oop!` : how === 'dunk' ? `${b.name} dunks it!` : worth === 3 ? `${b.name} for three!` : `${b.name} scores!`, b.id);
    feel(b, 'good', how === 'dunk' ? 'What a dunk!' : `+${worth} points!`);
    for (const q of court()) act(q, q.team === b.team ? 'cheer' : 'sad'); if (how === 'dunk') { act(b, 'hang'); b.hangAt = g.clock; }
    g.won = g.sudden || (g.end.target > 0 && g.score[b.team] >= g.end.target); g.poss = 1 - b.team; g.go('score');
    if (g.won) g.event('winner', '', b.id);
  }
  function rebound(b, high = false) { add(b, 'boards'); if (high) g.event('sky', '', b.id); const same = b.team === g.poss; give(b, true); g.event('board', '', b.id); feel(b, 'hit', same ? 'Your ball! Go again' : 'Your ball! Take it out'); }
  const grab = (spot, reach) => { let best = null, least = reach; for (const b of court()) { if (b.stun > 0) continue; const d = Math.hypot(b.x - spot.x, b.z - spot.z) - (air(b) < 0.7 ? 0.9 : 0); if (d < least) { least = d; best = b; } } return best; };
  const V = [0, 0, 0];
  function roll() {
    const s = g.ball, t = g.clock - (s.at ?? 0);
    if (s.mode === 'hold') { const b = body(s.by); s.x = b.x; s.z = b.z; s.y = 1; }
    else if (s.mode === 'pass') {
      const q = body(s.cut ?? s.to), u = clamp(t / s.time, 0, 1); s.x = lerp(s.from[0], q.x, u); s.z = lerp(s.from[2], q.z, u); s.y = 1.35 + Math.sin(u * Math.PI) * 0.35;
      if (s.lob) {
        s.x = lerp(s.from[0], q.x * 0.5, u); s.z = lerp(s.from[2], 0.7, u); s.y = lerp(1.5, 3, u) + Math.sin(u * Math.PI) * 1.9;
        if (u < 1) return;
        if (air(q) < LOB.before && out(q) < LOB.near) { act(q, 'dunk'); q.since = g.clock; q.leapAt = -9; g.poss = q.team; g.ball = { mode: 'dunk', by: q.k, at: g.clock, from: [q.x, q.z], x: q.x, y: 2.6, z: q.z, slam: true, oop: true }; g.event('rise', '', q.id); for (const d of foes(q)) if (auto(d) && far(d, q) < 1.7 && chance(0.25)) d.jumpIn = 0.05 + random() * 0.2; return; }
        s.lob = false; s.y = 2;
      }
      if (s.cut === undefined && g.phase === 'play' && u > 0.12 && u < 0.95) for (const d of foes(body(s.by))) { // in the lane at the right moment: a swipe takes it, a hand up tips it
        const near = Math.hypot(d.x - s.x, d.z - s.z), swiped = g.clock - d.stealAt < 0.4; if (d.stun > 0 || s.tried?.includes(d.k) || !(swiped ? near < 1.3 : air(d) > 0.05 && air(d) < 0.6 && near < 0.95)) continue;
        (s.tried ??= []).push(d.k); if (!chance(swiped ? 0.85 : 0.7)) continue;
        if (swiped) return stolen(d);
        g.event('tip', '', d.id); feel(d, 'good', 'Tipped it! Get the ball'); return toss([clamp(s.x + (random() - 0.5) * 6, -SIDE - 1, SIDE + 1), clamp(s.z + random() * 2, 1, 9)], 0.75, d);
      }
      if (u >= (s.cut === undefined ? 1 : 0.75)) { if (s.cut !== undefined) { if (chance(0.45)) stolen(q); else { g.event('tip', '', q.id); toss([(Math.sign(s.x) || 1) * (chance(0.6) ? SIDE + 1 : 5), clamp(s.z + random() * 2, 1, 9)], 0.8, q); } } else { give(q); g.event('caught', '', q.id); } }
    } else if (s.mode === 'dunk') {
      const b = body(s.by), u = clamp(t / DUNK.time, 0, 1); s.x = b.x * 0.6; s.z = lerp(b.z, 0.1, u * 0.7); s.y = lerp(1.6, 3.3, Math.sin(u * Math.PI / 2));
      if (u < 1) return;
      const stop = foes(b).find((q) => air(q) > 0.05 && air(q) < 0.62 && far(q, b) < 1.75); b.shots++;
      b.hangAt = g.clock - DUNK.hang; act(b, 'follow'); // comes down; whoever scores hangs on first, see basket
      if (stop && chance((auto(stop) ? 0.4 : 0.5) * (s.slam && !auto(b) ? 0.6 : 1))) return blocked(stop, b);
      if (auto(b) && chance(0.25)) { g.event('rim'); return toss([b.x + (random() - 0.5) * 3, 2 + random() * 1.5], 0.8, b); }
      if (s.oop) add(b, 'oops'); basket(b, 2, 'dunk', s.oop); g.ball = { mode: 'dead', by: b.k, x: 0, y: 2.9, z: 0, fall: 0 };
    } else if (s.mode === 'shot') {
      along(s.f.path, t, V); [s.x, s.y, s.z] = V;
      while (s.f.hit[s.told] && s.f.hit[s.told][0] <= t) g.event(s.f.hit[s.told++][1]);
      if (s.f.scored) { if (t >= s.f.scored) { const b = body(s.by); if (s.top) add(b, 'jump'); basket(b, s.worth, s.f.clean ? 'swish' : 'in'); g.ball = { mode: 'dead', by: b.k, x: s.x, y: s.y, z: s.z, fall: 0 }; } return; }
      if (!s.missed && t > (s.f.hit[0]?.[0] ?? 0.9) + 0.02) { s.missed = true; const b = body(s.by); g.event('miss', '', b.id); if (!b.cpu) feel(b, 'miss', s.hard > 0.45 ? 'Too crowded! Get open first' : TIPS[b.last?.[2] ?? 0] || 'So close!'); }
      if (s.missed && !s.up && t > s.drop - 0.45) { s.up = true; for (const q of court()) if (auto(q) && Math.hypot(q.x - s.spot.x, q.z - s.spot.z) < 1.5 && chance(0.45)) q.jumpIn = 0.1 + random() * 0.3; }
      if (t > s.drop - 0.28) { const b = court().find((q) => air(q) > 0.08 && air(q) < 0.62 && q.stun <= 0 && Math.hypot(q.x - s.x, q.z - s.z) < 1.15); if (b && s.missed) return rebound(b, true); } // who goes up at the right moment takes it out of the air
      if (t > s.drop) { const b = grab(s, 1 + (t - s.drop) * 1.6); if (b) return rebound(b); }
    } else if (s.mode === 'loose') {
      const u = Math.min(1, t / s.time); s.x = lerp(s.from[0], s.spot.x, u); s.z = lerp(s.from[2], s.spot.z, u); s.y = t < s.time ? lerp(s.from[1], 0.12, u * u) + Math.sin(u * Math.PI) * 0.6 : 0.12 + Math.abs(Math.sin((t - s.time) * 6)) * 0.5 * Math.exp(-(t - s.time) * 1.5);
      if (Math.abs(s.x) > SIDE || s.z < BACK) return outside(body(s.touch));
      if (u > 0.6) { const b = grab(s, 0.9 + (t - s.time * 0.6) * 1.5); if (b) return rebound(b); }
    }
  }

  g.update = (dt) => {
    dt = g.tick(dt); const s = g.ball;
    for (const b of bodies) if (!g.isOn(b.k) || g.phase === 'set' || g.phase === 'intro') {
      const [x, z] = g.on[0].length ? mark(b) : [0, 9], dx = x - b.x, dz = z - b.z, d = Math.hypot(dx, dz), m = Math.min(d, dt * Math.min(6.5, 0.4 + d * 7)); b.vx = b.vz = 0;
      const face = (want) => { const q = (want - b.face + Math.PI * 3) % (Math.PI * 2) - Math.PI; b.face += q * clamp(dt * 12, 0, 1); };
      if (d > 0.03) { b.x += dx / d * m; b.z += dz / d * m; }
      if (d > 0.35) { face(Math.atan2(dx, dz)); act(b, 'move'); }
      else if (g.isOn(b.k)) { const q = g.on[0].length ? g.manOf(b) : null, holds = s.mode === 'hold' && b.k === s.by; act(b, holds ? 'hold' : s.mode === 'pass' && s.to === b.k ? 'catch' : b.team === g.poss ? 'idle' : 'guard'); if (q) face(Math.atan2(q.x - b.x, q.z - b.z)); }
      else { face(Math.atan2(-b.x, 4 - b.z)); act(b, g.phase === 'score' && b.team !== g.poss ? 'cheer' : 'bench'); }
    }
    if (g.phase === 'intro') { if (!g.on[0].length) { g.poss = random() < 0.5 ? 0 : 1; setUp(true); g.go('intro'); } if (g.time > 3) g.go('set'); return; }
    if (g.phase === 'set') { // the defender hands the ball over, and off they go
      const h = body(g.starter), near = (b) => { const [x, z] = mark(b); return Math.hypot(b.x - x, b.z - z) < 0.25; };
      if (s.mode === 'hold') {
        const k = body(s.by); s.x = k.x; s.z = k.z; s.y = 1.1;
        if (g.time > 0.6 && ((near(h) && near(k)) || g.time > 3)) { g.ball = { mode: 'pass', by: k.k, to: h.k, at: g.clock, time: 0.42, from: [k.x, 1.2, k.z], x: k.x, y: 1.2, z: k.z }; g.event('check', '', h.id); }
      } else if (g.clock - s.at >= s.time) { give(h); g.cleared = true; g.shot = GAME.shot; g.go('play'); g.event('go', g.sudden ? 'Next basket wins!' : '', h.id); } else roll();
      return;
    }
    if (g.phase === 'out') { // it rolls away while everybody hears the whistle
      if (s.mode === 'loose') { const t = g.clock - s.at, u = t / s.time; s.x = lerp(s.from[0], s.spot.x, Math.min(1.5, u)); s.z = lerp(s.from[2], s.spot.z, Math.min(1.5, u)); s.y = 0.12 + Math.abs(Math.sin(t * 6)) * 0.4 * Math.exp(-t); }
      for (const b of court()) act(b, b.team === g.poss ? 'idle' : 'sad');
      if (g.time > 1.1) { if (g.left <= 0) { if (g.score[0] !== g.score[1]) return finish(); extraTime(); } setUp(); }
      return;
    }
    if (g.phase === 'score') {
      if (s.fall !== undefined) { s.fall += dt; s.y = Math.max(0.12, Math.abs(2.8 - 4.9 * s.fall * s.fall) * (s.fall > 0.75 ? 0.4 : 1)); s.z += dt * 0.3; }
      for (const b of court()) if ((b.act === 'follow' && g.clock - b.since > 0.4) || (b.act === 'hang' && high(b) <= 0)) act(b, 'cheer');
      if (g.time > 1.9) { if (g.won || (g.left <= 0 && g.score[0] !== g.score[1])) return finish(); if (g.left <= 0) extraTime(); setUp(); }
      return;
    }
    if (g.phase !== 'play') return;
    const before = Math.ceil(g.left), beforeShot = Math.ceil(g.shot); g.left = Math.max(0, g.left - dt);
    if (Math.ceil(g.left) < before && g.left <= 10 && g.left > 0) g.event('tick');
    const h = handler();
    if (h) {
      g.shot = Math.max(0, g.shot - dt); if (Math.ceil(g.shot) < beforeShot && g.shot <= 3 && g.shot > 0 && g.left > 5) g.event('tick');
      // Now and then the ball is easy to reach for a moment: the defender may swipe, the one with the ball may cross over.
      const q = nearest(h);
      if (g.expose > 0) { if ((g.expose -= dt) <= 0) { g.expose = 0; g.exposeIn = 2.2 + random() * 2; } }
      else if (g.cleared && air(h) > JUMP.air && q && far(q, h) < 2.2 && (g.exposeIn -= dt) <= 0) { g.expose = STEAL.open; g.tried = g.saved = false; g.event('open', '', h.id); }
      if (!g.cleared && out(h) > ARC + 0.25) { g.cleared = true; h.think = 0.4; g.event('clear', '', h.id); }
    }
    for (const b of court()) if (auto(b)) think(b, dt);
    for (const b of court()) walk(b, dt);
    apart(); for (const b of court()) look(b, dt);
    if (g.ball.mode === 'shot' && g.clock - g.ball.at < BLOCK.late) for (const q of foes(body(g.ball.by))) if (air(q) < 0.6) tryBlock(q);
    roll();
    if (g.phase !== 'play') return;
    if (g.ball.mode === 'hold' || g.ball.mode === 'loose') {
      if (g.left <= 0) { g.event('horn'); if (g.score[0] !== g.score[1] || g.sudden) return finish(); extraTime(); g.poss = 1 - g.poss; return setUp(); }
      if (g.shot <= 0 && g.ball.mode === 'hold') { const b = body(g.ball.by); g.event('late', 'Too slow! The other side gets the ball', b.id); feel(b, 'bad', 'Shoot a bit sooner'); g.poss = 1 - b.team; setUp(); }
    }
  };
  function extraTime() { g.sudden = true; g.left = GAME.sudden; }
  function finish() { const [a, b] = g.score; for (const q of bodies) act(q, a === b || g.score[q.team] === Math.max(a, b) ? 'cheer' : 'sad'); g.event('over'); g.go('over'); }

  g.soloScore = () => g.score[0];
  g.stats = () => tallies(players, [['Points', (p) => p.points], ['Shots in', (p) => of(p.made, p.shots)], ['Threes', (p) => p.threes], ['Dunks', 'dunks'], ['Alley-oops', 'oops'], ['Steals', 'steals'], ['Blocks', 'blocks'], ['Rebounds', 'boards'], ['Assists', 'assists'], ['Ankle breakers', 'crosses']]);
  g.result = () => {
    if (g.phase !== 'over') return null;
    const [a, b] = g.score, top = Math.max(a, b), order = b > a ? [1, 0] : [0, 1], ids = (k) => g.teams[k].members.map(body).filter((q) => !q.cpu).map((q) => q.id), who = (k) => (g.teams[k].people.length ? g.teams[k].people.join(' & ') : 'Computer');
    return { title: a === b ? 'It’s a tie!' : g.teams[order[0]].people.length > 1 ? `${g.teams[order[0]].name} wins!` : `${who(order[0])} wins!`, places: (a === b ? [[...ids(0), ...ids(1)]] : order.map(ids)).filter((l) => l.length),
      rows: order.map((k) => ({ name: who(k), text: `${g.score[k]} points`, winner: g.score[k] === top, cpu: !g.teams[k].people.length, color: g.teams[k].color })) };
  };
  g.frame = () => ({
    ...g.common(), court: g.court, left: round(g.left), shot: round(g.shot), poss: g.poss, sudden: g.sudden ? 1 : 0, cleared: g.cleared ? 1 : 0, score: [...g.score], points: bodies.map((b) => b.points),
    // x, y, z, what it does, whose, seconds it is easy to steal
    ball: [round(g.ball.x), round(g.ball.y), round(g.ball.z), MODES_OF_BALL.indexOf(g.ball.mode), g.ball.by, round(g.expose)],
    // number, x, z, where it faces, what it does, for how long, height, on the court, seconds since the jump
    k: bodies.map((b) => [b.k, round(b.x), round(b.z), round(b.face), ACTS.indexOf(b.act), round(g.clock - b.since), round(high(b)), g.isOn(b.k) ? 1 : 0, round(Math.min(9, air(b)))]),
  });
  for (const b of bodies) { b.x = (b.team ? 1 : -1) * (2 + b.k * 0.5); b.z = 9.5; }
  return g;
}

