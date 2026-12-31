// Hunting: everybody rides one cart through the woods and shoots what pops up; a boss waits at the end (pure, no DOM).
// Places are seen from the cart: x to the right, y up, d metres ahead. The road bends for the eye only, by the same sum here and in the scene.
import { clamp, createMatch, num, round } from './match.js';
import { add, most, got, of, tallies } from '../tally.js';

export const MODES = [{ id: 'points', name: 'Most points' }, { id: 'team', name: 'Beat the boss together' }, { id: 'sides', name: 'Two teams' }, { id: 'hearts', name: 'Last one standing' }, { id: 'draw', name: 'Quick draw' }];
export const HEARTS = 3, SIDES = ['Red team', 'Blue team'], ROUNDS = 7; // quick draw: rounds
const LAST_IN = 12; // seconds: with less than this left nobody new comes in
export const RIDE = 62, BOSS = 34, INTRO = 3; // seconds
export const EYE = 2.3, WIDE = Math.tan(27 * Math.PI / 180), ASPECT = 16 / 9, SPEED = 6;
// points; r: metres; v: how fast it comes closer, a share of the cart's speed
export const KINDS = [
  { name: 'Duck', points: 10, r: 0.62, v: 0.55 }, { name: 'Rabbit', points: 15, r: 0.55, v: 0.8 }, { name: 'Deer', points: 20, r: 0.95, v: 0.85 }, { name: 'Golden goose', points: 60, r: 0.6, v: 0.35 },
  { name: 'Target', points: 10, r: 0.7, v: 1 }, { name: 'Balloon', points: 5, r: 0.7, v: 0.7 }, { name: 'Bandit', points: 25, r: 0.75, v: 1 }, { name: 'Pinecone', points: 10, r: 0.6, v: 0 }, { name: 'Weak spot', points: 20, r: 0.6, v: 0 },
];
export const DUCK = 0, RABBIT = 1, DEER = 2, GOOSE = 3, TARGET = 4, BALLOON = 5, BANDIT = 6, CONE = 7, SPOT = 8;
export const POWERS = ['Rapid fire', 'Big shots', 'Double points'];
export const FRIEND = -15;
const GAP = 0.24, POWER = 8, NEAR = 0.05;
export const AREAS = [{ at: 0, name: 'Sunny woods' }, { at: 22, name: 'Mushroom valley' }, { at: 43, name: 'Firefly forest' }, { at: RIDE, name: 'Goose King' }];

/** How the road bends and climbs at time t: metres sideways and up for every metre ahead, squared. */
export const bendAt = (t) => [0.0062 * Math.sin(t * 0.23) + 0.0035 * Math.sin(t * 0.51 + 1), 0.0022 * Math.sin(t * 0.31 + 2)];
/** Where something is on the screen, -1..1 both ways, and how big one metre is there. */
export function project(x, y, d, t) {
  const [b, h] = bendAt(t), up = WIDE * d;
  return [(x + b * d * d) / (up * ASPECT), (y - EYE + h * d * d) / up, 1 / up];
}
/** a: [id, kind, friend, born, x, vx, y, d0, power, hitAt, side]. Where it is at time t: [x, y, d]. */
export function placeOf(a, t) {
  const age = t - a[3], [, k, , , x, vx, y, d0] = a, d = d0 - KINDS[k].v * SPEED * age;
  if (k === DUCK || k === GOOSE) return [x + vx * age, y + Math.sin(age * 2.4 + a[0]) * 0.35, d];
  if (k === RABBIT) return [x + vx * age, 0.4 + Math.abs(Math.sin(age * 5 + a[0])) * 0.8, d];
  if (k === DEER) return [x + vx * age, 1.05 + Math.max(0, Math.sin(age * 2.6 + a[0])) * 0.5, d];
  if (k === TARGET) return [x, y * Math.min(1, age * 5) - (1 - Math.min(1, age * 5)), d];
  if (k === BALLOON) return [x + Math.sin(age * 1.3 + a[0]) * 0.8, y + age * 0.35, d];
  if (k === BANDIT) return [x + vx * Math.sin(Math.min(1, age / 0.5) * Math.PI / 2), y, d]; // jumps out from behind a tree
  if (k === CONE) { const u = age / 2.3; return [x + (vx - x) * u, y + (1.9 - y) * u + Math.sin(Math.PI * Math.min(1, u)) * 2.6, d0 + (1.2 - d0) * u]; } // thrown at the cart
  return [x, y, d0]; // a weak spot: moves with the boss, see bossAt
}
/** The boss at `s` seconds of the fight: [x, y, d]. */
export const bossAt = (s) => [Math.sin(s * 0.7) * 3.6, 2.5 + Math.sin(s * 1.9) * 0.45 + Math.max(0, 1.6 - s) * 6, 11.5 + Math.sin(s * 0.43) * 1.6];

export function createHunt(options) {
  const mode = MODES.some((m) => m.id === options.mode) ? options.mode : 'points';
  const g = createMatch({ ...options, mode }, () => ({ pts: 0, hearts: HEARTS, out: 0, wins: 0, best: 9, early: 0, side: 0, combo: 0, hits: 0, shots: 0, oops: 0, sx: 0, sy: 0, shotAt: -9, power: -1, powerTill: 0, bossHits: 0, said: '', saidAt: -9, beat: 0, tune: '' }));
  const { players, random } = g, n = players.length;
  g.prey = []; g.puffs = []; g.id = 0; g.next = 0; g.boss = null; g.splat = -9; g.won = null; g.start = 0; g.area = -1; g.line = 0;
  players.forEach((p, i) => { p.side = i % 2; });
  const health = Math.round(16 + n * 11), standing = () => players.filter((p) => !p.out && g.here(p));
  g.duel = null; // quick draw: { round, at: when the target pops up, id, over }
  const t = () => g.clock - g.start, say = (p, word, tune = '') => { p.said = word; p.saidAt = g.clock; p.beat++; p.tune = tune; };
  const live = () => g.prey.filter((a) => !a[9]);
  const put = (k, o = {}) => g.prey.push([g.id++, k, o.friend ? 1 : 0, g.clock, o.x ?? 0, o.vx ?? 0, o.y ?? 0, o.d ?? 30, o.power ?? -1, 0, o.side ?? 0]);
  const side = () => (random() < 0.5 ? -1 : 1);

  /** What comes next: little scenes instead of one animal at a time. It gets busier on the way. */
  function scene() {
    const s = side(), r = random(), hard = clamp(t() / RIDE, 0, 1), friend = random() < 0.16;
    if (r < 0.2) for (let i = 0; i < 3 + (hard > 0.5 ? 1 : 0) + (n > 3 ? 1 : 0); i++) put(DUCK, { x: -s * (9 + i * 1.5), vx: s * (2.6 + hard), y: 4.2 + i * 0.55, d: 22 + i });
    else if (r < 0.36) for (let i = 0; i < 2 + (n > 3 ? 1 : 0); i++) put(RABBIT, { x: s * (2.4 + i * 1.7), vx: -s * (0.5 + random() * 0.8), d: 22 + i * 4, friend: friend && !i });
    else if (r < 0.48) put(DEER, { x: s * 9, vx: -s * (1.9 + hard), d: 24, friend });
    else if (r < 0.7) for (let i = 0; i < 3 + Math.round(hard * 2); i++) put(TARGET, { x: (i % 2 ? -1 : 1) * (2.6 + random() * 2.6), y: 1.2 + random() * 1.8, d: 21 + i * 4 });
    else if (r < 0.85) for (let i = 0; i < 1 + Math.round(hard * 1.4); i++) { const q = i % 2 ? -s : s; put(BANDIT, { x: q * 5.4, vx: -q * 1.9, y: 1.15, d: 18 + i * 5, side: q }); }
    else if (r < 0.94) put(BALLOON, { x: s * (1.5 + random() * 2.5), y: 1.6, d: 19, power: Math.floor(random() * 3) });
    else put(GOOSE, { x: -s * 10, vx: s * 4.6, y: 4.6 + random(), d: 17 });
    g.next = g.clock + (1.45 - hard * 0.45 - Math.min(0.45, n * 0.08)) * (0.8 + random() * 0.4);
  }

  function points(p, base) {
    p.combo++; most(p, 'combo', p.combo);
    const times = Math.min(4, 1 + Math.floor(p.combo / 5)) * (p.power === 2 ? 2 : 1), won = base * times;
    p.pts += won; if (p.combo % 5 === 0 && p.combo <= 15) say(p, `Combo! ${Math.min(4, 1 + p.combo / 5)} times the points`, 'win');
    return won;
  }
  /** Last one standing: a friend hit, or a pinecone that gets through, costs a heart. */
  function hurt(p, word) {
    if (mode !== 'hearts' || p.out || g.phase !== 'play') return;
    p.hearts = Math.max(0, p.hearts - 1); say(p, p.hearts ? word : 'You’re out! Watch the big screen', 'no');
    if (p.hearts) return;
    p.out = g.clock; g.event('out', `${p.name} is out!`, p.id);
    if (n > 1 && standing().length <= 1) g.go('over');
    else if (n === 1) g.go('over');
  }
  function shoot(p, msg, lag) {
    if (p.out || g.phase !== 'play' || g.clock - p.shotAt < (p.power === 0 ? 0.11 : GAP)) return;
    p.shotAt = g.clock; p.shots++;
    const when = g.clock - lag, x = clamp(num(msg.x, p.sx), -1, 1), y = clamp(num(msg.y, p.sy), -1, 1), more = NEAR + (p.power === 1 ? 0.09 : 0);
    let best = null, off = more;
    for (const a of live()) {
      const [ax, ay, d] = placeOf(a, when); if (d < 1 || when < a[3]) continue;
      const [px, py, one] = a[1] === SPOT ? spotAt(a, when) : project(ax, ay, d, when), away = Math.hypot((px - x) * ASPECT, py - y) - KINDS[a[1]].r * one;
      if (away < off) { off = away; best = a; }
    }
    const who = players.indexOf(p); g.line++;
    g.puffs.push([g.line, who, round(x), round(y), best ? best[1] : -1, 0, g.clock]);
    if (mode === 'draw') { drawShot(p, best, when); return; }
    if (!best) { p.missed = (p.missed ?? 0) + 1; if (mode === 'hearts' && p.missed % 6 === 0) hurt(p, 'Six misses! One heart less'); if (p.combo >= 5) say(p, 'Combo lost', 'no'); p.combo = 0; g.event('miss', '', p.id); return; }
    best[9] = g.clock;
    if (best[2]) { p.pts += FRIEND; p.combo = 0; p.oops++; g.puffs.at(-1)[5] = FRIEND; say(p, 'That one is a friend!', 'no'); hurt(p, 'That was a friend! One heart less'); g.event('oops', '', p.id); return; }
    p.hits++; const k = best[1], won = points(p, KINDS[k].points); g.puffs.at(-1)[5] = won;
    if (k === BALLOON) { p.power = best[8]; p.powerTill = g.clock + POWER; say(p, `${POWERS[p.power]}!`, 'win'); g.event('power', '', p.id); }
    else if (k === GOOSE) { add(p, 'goose'); g.event('goose', '', p.id); }
    else if (k === SPOT) { p.bossHits++; g.boss.hp = Math.max(0, g.boss.hp - 1); g.boss.hurt = g.clock; g.event('ouch', '', p.id); }
    else g.event('hit', '', p.id);
  }
  /** Quick draw: everybody waits, a target pops up, the first to hit it wins the round. Shooting before it is there sits you out for the round. */
  function nextDuel() {
    const round = (g.duel?.round ?? 0) + 1;
    if (round > ROUNDS && !tied()) { g.go('over'); return; }
    g.prey = []; for (const p of players) p.early = 0;
    g.duel = { round, at: g.clock + 2.2 + random() * 3.2, id: -1, over: 0 }; g.event('steady', '', null);
  }
  const tied = () => { const top = Math.max(...players.map((p) => p.wins)); return players.length > 1 && players.filter((p) => p.wins === top).length > 1 && (g.duel?.round ?? 0) < ROUNDS + 4; };
  function drawShot(p, best, when) {
    const d = g.duel; if (!d || d.over || p.early) { if (best) best[9] = 0; return; }
    if (!best) { if (d.id < 0) { p.early = 1; p.oops++; say(p, 'You’re back in the next round', 'no'); g.event('early', `${p.name} was too quick!`, p.id); if (players.every((q) => q.early || !g.here(q))) d.over = g.clock; } else say(p, 'Missed! Again!', 'no'); return; }
    const took = Math.max(0.05, when - d.at); d.over = g.clock; p.wins++; p.hits++; p.pts = p.wins; p.best = Math.min(p.best, took);
    say(p, `${took.toFixed(2)} seconds!`, 'win'); g.puffs.at(-1)[5] = 1; g.event('goose', `${p.name} wins the round: ${took.toFixed(2)} seconds!`, p.id);
  }
  function drawStep() {
    const d = g.duel; if (!d) { nextDuel(); return; }
    if (d.over) { if (g.clock - d.over > 2) nextDuel(); return; }
    if (d.id < 0 && g.clock >= d.at) { d.id = g.id; d.at = g.clock; const k = [TARGET, BANDIT, BALLOON][Math.floor(random() * 3)], x = (random() * 2 - 1) * 4.4; put(k, { x: k === BANDIT ? x - 1.9 : x, vx: k === BANDIT ? 1.9 : 0, y: 1.2 + random() * 2.4, d: 15 }); g.event('now', '', null); }
    if (d.id >= 0 && g.clock - d.at > 4) { g.prey = []; d.over = g.clock; g.event('miss', 'Nobody hit it!', null); }
  }
  /** Weak spots sit on the boss. */
  function spotAt(a, when) { const b = bossAt(when - g.boss.since); return project(b[0] + a[4], b[1] + a[6], b[2] - 1.2, when); }

  function bossStep() {
    const b = g.boss, s = g.clock - b.since, spots = live().filter((a) => a[1] === SPOT);
    if (s > 2 && !spots.length && g.clock > b.nextSpot) { const places = [[-1.6, 0.3], [1.6, 0.3], [0, 1.9], [0, -0.8], [-1, 1.4], [1, 1.4]].sort(() => random() - 0.5); for (const [x, y] of places.slice(0, Math.min(5, 2 + Math.ceil(n / 2)))) put(SPOT, { x, y, d: 12 }); b.nextSpot = g.clock + 0.5; }
    if (s > 3 && g.clock > b.nextCone) { const [x, y, d] = bossAt(s); for (let i = 0; i < (s > BOSS / 2 ? 2 : 1) + (n > 4 ? 1 : 0); i++) put(CONE, { x: x + i, y: y + 0.5, vx: (i - 0.5) * 1.6 + (random() - 0.5), d: d - 1 }); b.nextCone = g.clock + 2.6 - Math.min(0.9, s / BOSS); g.event('throw', '', null); }
    for (const a of live()) if (a[1] === CONE && g.clock - a[3] > 2.3) { a[9] = g.clock; if (g.clock - g.splat > 1) { g.splat = g.clock; g.event('splat', '', null); const all = standing(); if (mode === 'hearts' && all.length) hurt(all.reduce((a, q) => (q.pts < a.pts ? q : a)), 'A pinecone got you! One heart less'); } }
    if (b.hp <= 0 || s >= BOSS) for (const a of live()) a[9] = g.clock; // nothing is left hanging in the air
    if (b.hp <= 0) { g.won = true; for (const p of players) p.pts += 50; g.event('over', 'The Goose King is beaten!', null); g.go('over'); }
    else if (s >= BOSS) { g.won = false; g.event('over', 'The Goose King got away!', null); g.go('over'); }
  }

  /** Somebody new: straight away with points of their own, in quick draw from the next round on. Teams and hearts are not fair to join late. */
  g.join = (p) => {
    if (g.phase === 'over' || mode === 'sides' || mode === 'hearts' || (g.boss && g.left() < LAST_IN)) return null;
    if (mode === 'draw' && g.duel && !g.duel.over) return false;
    if (mode === 'draw' && g.duel?.round >= ROUNDS) return null;
    g.add(p); return true;
  };
  g.input = (id, msg, lag = 0) => {
    const p = players.find((q) => q.id === id); if (!p || !msg) return;
    if (msg.t === 'aim' || msg.t === 'hunt') { if (msg.on !== false) { p.sx = clamp(num(msg.x, p.sx), -1, 1); p.sy = clamp(num(msg.y, p.sy), -1, 1); } }
    if (msg.t === 'hunt') shoot(p, msg, clamp(num(lag, 0), 0, 0.3));
  };
  g.update = (dt) => {
    dt = g.tick(dt);
    if (g.phase === 'intro') { if (g.time >= INTRO) { g.start = g.clock; g.next = g.clock + 0.4; g.event('go', '', null); g.go('play'); } return; }
    if (g.phase !== 'play') return;
    if (mode === 'draw') { drawStep(); g.puffs = g.puffs.filter((q) => g.clock - q[6] < 1.1); return; }
    const area = AREAS.findLastIndex((a) => t() >= a.at);
    if (area !== g.area) { g.area = area; if (area > 0) g.event(area === 3 ? 'boss' : 'area', AREAS[area].name, null); }
    if (!g.boss && t() >= RIDE) { g.prey = g.prey.filter((a) => a[9]); g.boss = { hp: health, max: health, since: g.clock, nextSpot: 0, nextCone: 0, hurt: -9 }; }
    if (g.boss) bossStep(); else if (g.clock >= g.next && live().length < 9) scene();
    for (const p of players) if (p.power >= 0 && g.clock > p.powerTill) p.power = -1;
    g.prey = g.prey.filter((a) => { if (a[9]) return g.clock - a[9] < 0.7; const [x, , d] = placeOf(a, g.clock); return d > 2.2 && Math.abs(x) < 16 && g.clock - a[3] < 14; });
    g.puffs = g.puffs.filter((q) => g.clock - q[6] < 1.1);
  };

  const team = () => players.reduce((s, p) => s + p.pts, 0);
  g.soloScore = () => players[0].pts; g.show = String;
  g.left = () => (mode === 'draw' ? -1 : g.phase === 'intro' ? RIDE : g.boss ? Math.max(0, BOSS - (g.clock - g.boss.since)) : Math.max(0, RIDE - t()));
  g.stats = () => tallies(players, [['Shots hit', (p) => of(p.hits, p.shots)], ['Best combo', (p) => got(p, 'combo') || ''], ['Golden geese', 'goose'], ['Boss hits', (p) => p.bossHits || ''], [mode === 'draw' ? 'Too soon' : 'Friends hit', (p) => p.oops || ''], ...(mode === 'draw' ? [['Fastest', (p) => (p.best < 9 ? `${p.best.toFixed(2)} s` : '')]] : [])]);
  const sideSum = (k) => players.reduce((a, p) => a + (p.side === k ? p.pts : 0), 0);
  g.result = () => {
    if (g.phase !== 'over') return null;
    if (mode === 'draw') return g.table((p) => p.wins, (p) => `${p.wins} ${p.wins === 1 ? 'round' : 'rounds'}${p.best < 9 ? `, fastest ${p.best.toFixed(2)} s` : ''}`, (v) => `${v} of ${ROUNDS} rounds`);
    if (mode === 'hearts' && n > 1) return g.table((p) => (p.out || 1e5 + p.pts), (p) => (p.out ? `${p.pts} points, out` : `${p.pts} points, still standing`), () => '');
    if (mode === 'sides' && n > 1) { const a = sideSum(0), b = sideSum(1), top = a === b ? -1 : a > b ? 0 : 1, t2 = g.table((p) => p.pts, (p) => `${SIDES[p.side]}, ${p.pts} points`, () => ''); return { ...t2, title: top < 0 ? 'It’s a tie!' : `${SIDES[top]} wins!`, headline: true, rows: [...[0, 1].sort((x, y) => sideSum(y) - sideSum(x)).map((k) => ({ name: SIDES[k], text: `${sideSum(k)} points`, winner: k === top })), ...t2.rows.map((q) => ({ ...q, winner: false }))] }; }
    const r = g.table((p) => p.pts, (p) => `${p.pts} points, ${p.hits} hit`, (s) => `${s} points`);
    return mode === 'team' ? { ...r, title: g.won ? 'You beat the Goose King!' : 'The Goose King got away!', headline: true, rows: [...r.rows, { name: 'Together', text: `${team()} points`, winner: false }] } : r;
  };
  g.frame = () => ({
    ...g.common(), clock: round(g.clock), go: round(g.phase === 'intro' ? 0 : t()), left: round(g.left()), area: Math.max(0, g.area), splat: round(g.clock - g.splat > 3 ? 9 : g.clock - g.splat), won: g.won === null ? -1 : g.won ? 1 : 0,
    pts: players.map((p) => p.pts), hearts: players.map((p) => p.hearts), side: players.map((p) => p.side), duel: g.duel ? [g.duel.round, g.duel.id < 0 ? 0 : 1, g.duel.over ? 1 : 0] : [0, 0, 0], combo: players.map((p) => p.combo), power: players.map((p) => p.power), sights: players.map((p) => [round(p.sx), round(p.sy)]), shot: players.map((p) => round(Math.min(9, g.clock - p.shotAt))),
    boss: g.boss ? [g.boss.hp, g.boss.max, round(g.clock - g.boss.since), round(Math.min(9, g.clock - g.boss.hurt))] : [-1, 0, 0, 9],
    prey: g.prey.map((a) => a.map((v, i) => (i >= 3 ? round(v) : v))), puffs: g.puffs.map((q) => q.map((v) => round(v))),
  });
  return g;
}
