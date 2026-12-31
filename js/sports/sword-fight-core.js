// Swordplay, "Fight": two fighters, two health bars, best of three rounds (pure, no DOM). See docs/SPORTS.md.
// They stand on a line, x from left to right. A slash and a block work as everywhere in Swordplay (sword-rules.js).
import { clamp, createMatch, num, round } from './match.js';
import { add, most, tallies } from '../tally.js';
import { ARENAS, arenaAt } from './sword-arenas.js';
import { KEEP, SLASH, angles, stops, wrap } from './sword-rules.js';

const Q = Math.PI / 2, DOWNWARD = [-Q], SIDES = [0, Math.PI], STRAIGHT = [-Q, 0, Math.PI, Q], WAYS = [...STRAIGHT, Q / 2, -Q / 2, 3 * Q / 2, -3 * Q / 2];
/**
 * The ladder, easiest first. cuts: where they come from. style: plain, double (often a second cut at once), feint (may change its mind) or both.
 * tell: seconds of warning, gap: rest between attacks, guard: how often it blocks, power: how hard, thick: how little a hit takes from it, tough: how often a hit does not stop its swing, fill: how fast its bar fills.
 */
export const FIGHTERS = [
  { name: 'Chef Crumb', tip: 'Always chops from above. Hold your sword flat!', style: 'plain', cuts: DOWNWARD, tell: 1.2, gap: [1.6, 2.6], guard: 0.12, smart: 0, power: 0.36, thick: 1, tough: 0, fill: 0.4 },
  { name: 'Buzzy Bea', tip: 'Always cuts from the side. Hold your sword upright!', style: 'double', cuts: SIDES, tell: 1, gap: [1.1, 2], guard: 0.2, smart: 0.1, power: 0.45, thick: 0.92, tough: 0.15, fill: 0.5 },
  { name: 'Sir Clank', tip: 'Hides behind his sword. Block his swing, then hit back!', style: 'plain', cuts: STRAIGHT, tell: 0.95, gap: [1, 1.9], guard: 0.75, smart: 0.3, power: 0.75, thick: 0.85, tough: 0.35, fill: 0.7 },
  { name: 'Slippery Sal', tip: 'Likes to change his mind. Keep watching!', style: 'feint', cuts: STRAIGHT, tell: 0.85, gap: [0.8, 1.6], guard: 0.4, smart: 0.5, power: 0.8, thick: 0.8, tough: 0.45, fill: 0.85 },
  { name: 'Queen Coral', tip: 'The champion. She can do it all!', style: 'both', cuts: WAYS, tell: 0.78, gap: [0.7, 1.4], guard: 0.55, smart: 0.7, power: 1, thick: 0.68, tough: 0.7, fill: 1 },
];
export const LADDER = 11; // the kind of the first of them, for the scene
export const HEALTH = 100, SUPER = 28, BIG = 0.6; // a super hit; how hard a swing has to be to become one (the third try always is)
export const SPAN = { INTRO: 3.6, READY: 1.9, ROUND: 45, SHORT: 35, EXTRA: 10, ENDED: 4.6, WON: 6, SLOW: 1.3, FOLLOW: 0.62, FEINT: 0.62 }; // SHORT: when four or more wait for their turn. SLOW: of the last hit
const SLOWLY = 0.24, WALL = 3.9, EDGE = 5, WATER = -2.4, GAP = 1.75, REACH = 2.7, HURT = 0.45, CHAIN = 2.3, MOST = 5;

export function createFight(options) {
  const g = createMatch({ ...options, mode: 'fight' }, () => ({ score: 0, wins: 0, rounds: 0, blade: [0, 0.7, 0.7], holds: false }));
  const { players, random } = g, n = players.length, alone = n === 1;
  const between = (a, b) => a + random() * (b - a), pickOf = (list) => list[Math.floor(random() * list.length)];
  // Who fights next: the first two of the line. The winner goes to the back of it, so eight people make a proper knockout and nobody waits longer than they must.
  // Where: the arena somebody chose, or another one every fight, beginning with number `from`.
  const chosen = arenaAt(options.arena), from = Math.abs(Math.floor(num(options.from, Math.floor(random() * ARENAS.length)))); let matches = 0; g.arena = 0;
  g.line = alone ? [] : players.map((p, i) => i);
  g.level = 0; g.beaten = 0; g.tries = 1; // one person: which computer, and one more try against the first that wins
  g.men = []; g.round = 0; g.need = 2; g.heat = 0; g.slow = 0; g.left = SPAN.ROUND; g.length = SPAN.ROUND; g.extra = false; g.winner = -1; g.how = 0; g.fought = 0;
  g.heats = Array(alone ? FIGHTERS.length : n - 1).fill(0);

  const make = (slot, who) => ({ slot, who, kind: who < 0 ? LADDER + g.level : 0, skill: FIGHTERS[who < 0 ? g.level : 1], name: who < 0 ? FIGHTERS[g.level].name : players[who].name, wins: 0, fill: 0, x: 0, h: 0, vx: 0, vh: 0 });
  const human = (m) => m.who >= 0 && g.here(players[m.who]);
  const other = (m) => g.men[1 - m.slot];
  const feel = (m, kind) => { if (m.who >= 0) g.event('feel', kind, players[m.who].id); };
  const side = (m) => (m.slot ? 1 : -1); // the first stands on the left

  // ---------- setting up ----------
  function place() {
    for (const m of g.men) Object.assign(m, {
      x: side(m) * 1.7, h: 0, vx: 0, vh: 0, hp: HEALTH, at: -1, landed: false, dir: 0, power: 0, force: 0, big: false, wind: 1, tired: false, stun: 0, hurt: 0, safe: 0, guard: false, up: 0, held: Q, shield: 1,
      down: 0, lying: false, fly: false, wet: false, cheer: false, combo: 0, chain: 0, tell: 0, long: 1, plan: 0, wait: between(1, 1.8), cover: 0, again: false, feint: false, next: null, waited: 0, pushed: 0, stride: 0, walking: false, hits: 0,
    });
    g.left = g.length; g.extra = false; g.slow = 0; g.winner = -1; g.how = 0;
  }
  function match() { // the next two
    g.arena = chosen >= 0 ? chosen : (from + matches++) % ARENAS.length;
    const pair = alone ? [0, -1] : [g.line.shift(), g.line.shift()];
    g.final = !alone && !g.line.length;
    g.need = n < 4 || g.final ? 2 : 1; g.length = g.need > 1 ? SPAN.ROUND : SPAN.SHORT;
    g.men = pair.map((who, i) => make(i, who)); g.men.forEach((m) => { m.target = other(m); }); g.round = 1; g.heat = alone ? g.level : g.fought; g.turn = Math.max(0, pair[0]);
    place(); g.event('round'); g.go('intro');
  }
  function done() { // after the winner has had a moment
    const w = g.men[g.winner], l = other(w); g.fought++;
    if (alone) {
      if (w.who < 0) { if (!g.tries) return finish(); g.tries--; return match(); }
      g.beaten++; if (g.level + 1 >= FIGHTERS.length) return finish();
      g.level++; return match();
    }
    if (!g.line.length) return finish();
    g.line.push(w.who); l.out = true;
    match();
  }
  function finish() { for (const m of g.men) m.cheer = m.slot === g.winner; g.event('over', '', g.winner); g.go('over'); }

  // ---------- a round ends ----------
  function end(winner, how) { // how: 1 health gone, 2 time
    const w = g.men[winner], l = other(w), won = ++w.wins >= g.need;
    g.winner = winner; g.how = how; g.slow = how === 1 ? SPAN.SLOW : 0;
    if (w.who >= 0) { players[w.who].rounds++; if (won) players[w.who].wins++; players[w.who].score = alone ? players[0].wins : players[w.who].wins; }
    for (const m of g.men) { m.guard = false; m.tell = 0; m.next = null; m.cover = 0; }
    if (how === 1) Object.assign(l, { fly: true, vx: side(l) * between(6.3, 7), vh: 4.7, at: -1, stun: 0, hurt: 0, down: 0 });
    else { l.lying = true; l.down = 0.001; l.at = -1; l.stun = 0; }
    l.fill = Math.min(1, l.fill + 0.35); // something for the next round
    g.event(how === 1 ? 'last' : 'time', '', l.slot); g.go('between');
  }

  // ---------- swords ----------
  const busy = (m) => m.stun > 0.15 || m.down > 0 || (m.at >= 0 && m.at < SLASH.end - 0.16);
  const charge = (m, much) => { const was = m.fill; m.fill = clamp(m.fill + much * (m.who < 0 ? m.skill.fill : 1) * (m.hp < 30 ? 1.5 : 1), 0, 1); if (was < 1 && m.fill >= 1) { m.waited = 0; g.event('full', '', m.slot); if (human(m)) feel(m, 'good|Super hit ready! Swing big!'); } };
  function strike(m, dir, power, lag = 0) {
    if (busy(m)) return false;
    const t = other(m), open = t.safe < 0.1 && !t.down && t.x * side(t) - m.x * side(t) < REACH; // never wasted on somebody who cannot be hit now
    m.big = open && m.fill >= 1 && (power >= BIG || m.waited >= 2); if (open && m.fill >= 1 && !m.big) m.waited++;
    // Strength counts, and so does a rest before it: a row of fast little swings does next to nothing.
    m.force = m.big ? SUPER : (3 + 10 * clamp((power - 0.3) / 0.7, 0, 1)) * (0.12 + 0.88 * m.wind) ** 1.6;
    m.wind = Math.max(0, m.wind - 0.36); if (m.wind < 0.3) m.tired = true;
    if (m.big) { m.fill = 0; m.waited = 0; g.event('super', '', m.slot); add(players[m.who], 'supers'); }
    Object.assign(m, { next: null, at: lag, landed: false, dir, power, guard: false, tell: 0, cover: 0 });
    g.event('slash', '', m.slot); add(players[m.who], 'swings');
    return true;
  }
  const push = (m, metres) => { m.vx += side(m) * metres * 6; m.pushed = 0.4; }; // slows down at 6 a second
  function hurt(m, t, much) { t.hp = Math.max(0, t.hp - much * (t.hp < 30 ? 0.75 : 1) * (t.who < 0 ? t.skill.thick : 1)); if (t.hp <= 0) end(m.slot, 1); }
  function parried(m, by) {
    m.combo = 0; m.again = false; by.shield -= 0.3; charge(by, 0.24); add(players[by.who], 'blocks');
    push(by, 0.15);
    if (by.shield <= 0) { // worn down: the sword is pushed away
      Object.assign(by, { guard: false, cover: 0, stun: 0.7, tell: 0, shield: 0.4 }); feel(by, 'bad'); feel(m, 'hit'); g.event('clang', '', by.slot); g.event('stun', '', by.slot);
    } else { Object.assign(m, { stun: human(m) ? 0.8 : 1.3, at: -1, wait: Math.max(m.wait, 0.7) }); push(m, 0.15); feel(by, 'good'); feel(m, 'miss'); g.event('clang', '', by.slot); g.event('stun', '', m.slot); }
    hurt(m, by, m.force * 0.1);
  }
  function wound(m, t) {
    m.combo = g.clock - m.chain < CHAIN ? m.combo + 1 : 1; m.chain = g.clock; t.combo = 0; m.hits++;
    if (m.who >= 0) { add(players[m.who], 'hits'); most(players[m.who], 'row', m.combo); } add(players[t.who], 'taken');
    const much = m.force * (t.stun > 0.3 ? 1.3 : 1) * (1 + 0.08 * Math.min(4, m.combo - 1)), last = m.combo >= MOST;
    charge(m, m.big ? 0 : 0.05 + 0.006 * m.force); charge(t, 0.06);
    const heavy = t.tell > 0 && t.fill >= 1; if (heavy) { t.fill = 0.5; g.event('saved', '', t.slot); if (human(m)) feel(m, 'good|You stopped it!'); } // nothing blocks a super hit, but whoever strikes first stops it
    const goesOn = t.tell > 0 && !heavy && !m.big && random() < t.skill.tough; // the tough ones finish what they started
    Object.assign(t, { hurt: HURT, stun: goesOn ? 0 : 0.36, safe: last ? 1 : 0.32, guard: false, cover: 0, ...(!goesOn && { at: -1, tell: 0, again: false, wait: Math.max(t.wait, 0.5) }) });
    if (m.big) Object.assign(t, { down: 1.5, stun: 0, safe: 2, combo: 0 });
    push(t, m.big ? 1.5 : last ? 1.1 : 0.32);
    g.event(m.big ? 'smash' : 'hit', '', t.slot); feel(m, m.big ? 'good|Super hit!' : m.combo > 2 ? `good|${m.combo} hits in a row!` : 'hit'); feel(t, 'bad');
    if (last) m.chain = -9; // the row is over: a fresh start for both
    hurt(m, t, much);
  }
  function land(m) {
    const t = other(m);
    if (t.safe > 0 || t.down > 0 || Math.abs(t.x - m.x) > REACH) return;
    if (t.guard && m.big) { t.shield = 0.3; g.event('broken', '', t.slot); } // a super hit goes right through a block
    else if (t.guard && stops(t.held, m.dir)) return parried(m, t);
    if (t.at >= 0 && !t.landed && !m.big) { // both at once: the stronger one gets through
      if (t.big || t.force > m.force * 1.15) return;
      if (m.force <= t.force * 1.15) { for (const f of g.men) { f.at = -1; f.stun = 0.25; f.landed = true; push(f, 0.35); charge(f, 0.06); feel(f, 'miss'); } g.event('clang', '', t.slot); return; }
      t.landed = true;
    }
    wound(m, t);
  }

  // ---------- the computer ----------
  function think(m, dt) {
    const s = m.skill, t = other(m);
    if (m.at >= 0 || m.stun > 0 || m.down > 0) { m.guard = false; return; }
    if (m.tell > 0) {
      m.guard = false; m.tell -= dt;
      if (m.tell <= 0) {
        const back = wrap(m.plan + Math.PI); m.tell = 0; strike(m, m.plan, m.fill >= 1 ? 1 : s.power); m.wind = Math.max(m.wind, 0.8); m.wait = between(...s.gap);
        if (!m.big && !m.again && /double|both/.test(s.style) && random() < 0.5) { m.again = true; m.plan = back; m.wait = 0.1; } else m.again = false;
      } else if (m.feint && m.tell < m.long * 0.5) { m.feint = false; m.plan = wrap(m.plan + (random() < 0.5 ? 1 : -1) * Q); m.long = m.tell = SPAN.FEINT + (players[t.who]?.far ?? 0); }
      return;
    }
    m.cover = Math.max(0, m.cover - dt); m.guard = m.cover > 0 && m.shield > 0.05;
    if (m.guard || t.down > 0 || Math.abs(t.x - m.x) > REACH || (m.wait -= dt) > 0) return;
    if (!m.again && random() < s.guard * 0.5) { m.cover = between(0.7, 1.3); m.held = pickOf([0, Q]); m.wait = 0.2; return; }
    const far = players[t.who]?.far ?? 0; // somebody at a friend's computer sees it that much later
    if (m.again) { m.long = m.tell = SPAN.FOLLOW + far; return; }
    m.plan = pickOf(s.cuts); m.feint = /feint|both/.test(s.style) && random() < 0.4;
    if (t.guard && random() < s.smart) m.plan = pickOf(s.cuts.filter((w) => !stops(t.held, w)).concat(m.plan));
    m.long = m.tell = m.fill >= 1 ? Math.max(1.5, s.tell * 1.4) + far : s.tell * between(0.95, 1.1) + far; if (m.fill >= 1) m.feint = false; // a super hit is told for longer
  }

  // ---------- moving ----------
  function body(m, dt) { // what goes on by itself; true while this one can act
    for (const k of ['stun', 'hurt', 'safe', 'pushed']) m[k] = Math.max(0, m[k] - dt);
    m.wind = Math.min(1, m.wind + dt * 0.4); if (m.wind > 0.6) m.tired = false;
    m.shield = clamp(m.shield + dt * (m.guard ? -0.1 : 0.3), 0, 1); m.up = clamp(m.up + (m.guard ? dt : -dt) * 9, 0, 1); m.walking = false;
    if (g.clock - m.chain > CHAIN) m.combo = 0;
    m.x += m.vx * dt;
    if (m.fly) {
      const land = ARENAS[g.arena].land;
      if (m.wet) { m.vx = 0; const bob = land === 'hot' ? -2 + 1.3 * Math.abs(Math.sin(g.clock * 6)) : land === 'hay' ? -1.55 : -1.95 + 0.07 * Math.sin(g.clock * 5); m.h += (bob - m.h) * Math.min(1, dt * (land === 'hot' ? 14 : 3)); return false; } // bobbing about, or hopping with a hot seat
      m.vh -= 9.8 * dt; m.h += m.vh * dt;
      if (Math.abs(m.x) < EDGE + 0.3 && m.h < 0) { m.h = 0; m.vh = 2.2; m.vx = side(m) * Math.max(5, Math.abs(m.vx)); } // one bounce on the boards
      m.x = clamp(m.x, -7.3, 7.3); // short of the boats
      if (m.h <= WATER) { m.h = WATER; m.wet = true; m.vx = 0; g.event(land, '', m.slot); }
      return false;
    }
    m.vx *= Math.exp(-6 * dt); m.x = clamp(m.x, -WALL, WALL);
    if (m.lying) { m.down = Math.min(1, m.down + dt * 1.6); return false; }
    if (m.down > 0) { m.down = Math.max(0, m.down - dt); return false; }
    if (m.next && (m.next.left -= dt) <= 0) m.next = null;
    if (m.next && !busy(m)) strike(m, m.next.dir, m.next.power);
    if (m.at >= 0) {
      m.at += dt;
      if (!m.landed && m.at >= SLASH.hit) { m.landed = true; land(m); }
      if (m.at >= SLASH.end) m.at = -1;
    }
    return true;
  }
  function hold(m) {
    const p = players[m.who]; m.guard = p.holds && m.at < 0 && m.stun < 0.2 && m.down <= 0 && m.shield > (m.guard ? 0 : 0.2);
    if (m.guard) m.held = Math.atan2(p.blade[1], p.blade[0]);
  }
  function step(dt) { // they keep their distance by themselves, and find back to the middle
    const [a, b] = g.men, gap = b.x - a.x, off = GAP - gap, mid = (a.x + b.x) / 2;
    if (gap < 1.15) { const k = (1.15 - gap) / 2; a.x -= k; b.x += k; }
    for (const m of g.men) {
      if (m.pushed || m.stun > 0.3 || m.down > 0 || m.fly || m.lying) continue;
      const want = side(m) * off * 0.5 - mid * 0.5, go = clamp(want, -1, 1) * Math.min(Math.abs(want), (m.at >= 0 && m.at < SLASH.hit ? 5 : 2.2) * dt);
      m.walking = Math.abs(want) > 0.12; m.x += go; if (m.walking) m.stride = (m.stride + dt * 1.8) % 1;
    }
  }

  // ---------- the match ----------
  g.slotOf = (id) => g.men.findIndex((m) => m.who >= 0 && players[m.who].id === id);
  g.input = (id, msg, lag = 0) => {
    const p = players.find((q) => q.id === id), m = g.men[g.slotOf(id)];
    if (!p || !msg) return false;
    if (msg.t === 'blade') { p.blade = [num(msg.x, 0), num(msg.y, 0.7), num(msg.f, 0.7)].map((v) => clamp(v, -1, 1)); p.holds = msg.on === true; return true; }
    if (!m || msg.t !== 'sword' || g.phase !== 'fight' || !Number.isFinite(msg.dir)) return false;
    const dir = wrap(msg.dir), power = clamp(num(msg.power, 0.5), 0, 1);
    if (strike(m, dir, power, Math.min(clamp(num(lag, 0), 0, 0.25), SLASH.hit * 0.9))) return true;
    if (m.down > 0) return false;
    m.next = { dir, power, left: KEEP };
    return true;
  };
  g.update = (dt) => {
    dt = g.tick(dt);
    if (g.phase === 'intro' || g.phase === 'ready') {
      for (const m of g.men) { if (human(m)) hold(m); m.up = clamp(m.up + (m.guard ? dt : -dt) * 9, 0, 1); m.walking = false; }
      if (g.time > (g.phase === 'intro' ? SPAN.INTRO : SPAN.READY) - 1) step(dt); // up to each other
      if (g.time >= (g.phase === 'intro' ? SPAN.INTRO : SPAN.READY)) { g.go('fight'); g.event('go'); }
    } else if (g.phase === 'fight') {
      const before = Math.ceil(g.left); g.left = Math.max(0, g.left - dt);
      if (Math.ceil(g.left) < before && g.left > 0 && g.left <= 5) g.event('tick');
      for (const m of g.men) { const able = body(m, dt); if (g.phase !== 'fight') return; if (able) { if (human(m)) hold(m); else think(m, dt); } }
      step(dt);
      if (g.left > 0) return;
      const [a, b] = g.men;
      if (Math.abs(a.hp - b.hp) > 0.5) end(a.hp > b.hp ? 0 : 1, 2);
      else if (!g.extra) { g.extra = true; g.left = SPAN.EXTRA; g.event('more'); } // the same: a little longer
      else end(a.hits !== b.hits ? (a.hits > b.hits ? 0 : 1) : Math.floor(random() * 2), 2);
    } else if (g.phase === 'between') {
      const quick = g.slow > 0 ? SLOWLY : 1; g.slow = Math.max(0, g.slow - dt);
      const w = g.men[g.winner], won = w.wins >= g.need;
      for (const m of g.men) body(m, dt * quick);
      if (g.time > (g.how === 1 ? 2.2 : 0.8)) w.cheer = true;
      if (g.time < (won ? SPAN.WON : SPAN.ENDED) - (g.how === 1 ? 0 : 1.2)) return;
      if (won) done(); else { g.round++; place(); g.event('round'); g.go('ready'); }
    }
  };

  g.soloScore = () => g.beaten;
  g.show = (s) => `${s} of ${FIGHTERS.length} beaten`;
  g.stats = () => tallies(players, [['Swings', 'swings'], ['Hits', 'hits'], ['Blocks', 'blocks'], ['Hits in a row', 'row'], ['Super hits', 'supers'], ['Hits taken', 'taken'], ['Rounds won', (p) => p.rounds]]);
  g.result = () => {
    if (g.phase !== 'over') return null;
    const s = (v, one) => `${v} ${one}${v === 1 ? '' : 's'} won`;
    if (alone) {
      const won = g.beaten === FIGHTERS.length, row = { name: players[0].name, text: `${g.beaten} of ${FIGHTERS.length} beaten`, winner: won }, foe = FIGHTERS[g.level].name;
      return { title: won ? 'Champion! You beat them all!' : `${foe} is still standing. ${g.beaten} of ${FIGHTERS.length} beaten`, rows: won ? [row] : [{ name: foe, text: 'Ready for another try?', winner: true }, row] };
    }
    const best = g.men[g.winner].who, r = g.table((p) => (players[best] === p ? 1e6 : 0) + p.wins * 100 + p.rounds, (p) => (n === 2 ? s(p.rounds, 'round') : s(p.wins, 'fight')), () => '');
    return r;
  };
  const act = (m) => (m.fly ? [4, 1] : m.lying ? [4, m.down] : m.down > 0 ? [4, clamp((1.5 - m.down) / 0.4, 0, 1) * clamp(m.down / 0.3, 0, 1)] : m.at >= 0 ? [1, m.at / SLASH.end] : m.tell > 0 ? [7, 1 - m.tell / m.long] : m.hurt ? [3, 1 - m.hurt / HURT]
    : m.guard ? [2, m.up] : m.cheer ? [5, (g.clock * 0.8) % 1] : m.walking ? [6, m.stride] : [0, (g.clock * 0.4) % 1]);
  g.frame = () => ({
    ...g.common(), left: round(g.left), wave: g.round, waves: 3, heat: g.heat, need: g.need, final: g.final ? 1 : 0, tries: g.tries, slow: g.slow > 0 ? 1 : 0, arena: g.arena, winner: g.winner, how: g.how, extra: g.extra ? 1 : 0, dist: 0, view: [0],
    men: g.men.map((m) => { const [a, u] = act(m); return [m.slot, m.who, round(m.x), 0, round(-side(m) * Q), round(m.h), round(m.hp / HEALTH), a, round(u), round(a === 7 ? m.plan : a === 1 ? m.dir : m.held), round(m.up * (0.3 + 0.7 * m.shield)), round(clamp(m.hurt ? 0 : m.stun, 0, 1)), m.kind]; }),
    // power bar, hits in a row, rounds won, a super hit under way (or told), out of breath
    bars: g.men.map((m) => [round(m.fill), m.combo, m.wins, (m.at >= 0 && m.big) || (m.tell > 0 && m.fill >= 1) ? 1 : 0, m.tired ? 1 : 0]),
    blade: g.men.map((m) => angles(m.who < 0 ? [0, 0.7, 0.7] : players[m.who].blade)), things: [], line: [...g.line], score: players.map((p) => p.score),
  });
  match();
  return g;
}
