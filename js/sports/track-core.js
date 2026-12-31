// Track & Field: the rules of a meet. Pure, no DOM. The scene reads frame(); the phone sends pumps and flicks.
// Races: everybody runs at once, pumping the arm. Field events: one person at a time.
import { clamp, createMatch, num, round } from './match.js';
import { add, most, got, tallies } from '../tally.js';
import { EVENTS, MODES, planOf, pointsFor, better, show, share, gather, topSpeed, drain, tired, leapFar, leapHigh, throwFar, flight, RUNWAY, HIGH_SPOT, BEAT, SPIN, beatOf, facing, MOMENT, CLOSE, cueOf } from './track-events.js';
import { place, HURDLES, SITES, GREEN } from './track-place.js';

export { MODES, EVENTS, show };
const NAMES = ['Biscuit', 'Zigzag', 'Moss', 'Pepper', 'Dot', 'Waffles', 'Captain Crumb', 'Noodle', 'Sprocket', 'Olive'];
const COLORS = ['#e8432e', '#2878e0', '#f2b705', '#2fa36b', '#8a4fd1', '#f07a1a', '#1fb5a8', '#e05a9a'];
// Computers: three strengths. Never tied to how the person is doing.
const BOTS = [{ effort: 0.62, react: 0.34, skill: 0.55 }, { effort: 0.82, react: 0.26, skill: 0.72 }, { effort: 0.97, react: 0.19, skill: 0.86 }];
/** The same three strengths, in another order every time and never quite the same. */
const strengths = (random) => { const list = BOTS.map((b) => [random(), b]).sort((a, b) => a[0] - b[0]).map((v) => v[1]); return Array.from({ length: 8 }, (_, i) => { const b = list[i % 3], u = random() - 0.5; return { effort: Math.min(1, b.effort + u * 0.08), react: b.react - u * 0.06, skill: b.skill + (random() - 0.5) * 0.12 }; }); };
const INTRO = 2.6, MARKS = 1.5, AGAIN = 2.6, AGAINS = 3, HOLD = 15, BOARD = 5.2, READY_WAIT = 14;
export const isRace = (e) => !EVENTS[e].field;
const straight = (e) => e === '100' || e === 'hurdles';

export function createTrack({ mode = 'meet', players, random = Math.random }) {
  if (!MODES.some((m) => m.id === mode) ) mode = 'meet';
  const g = createMatch({ mode, players, random }, () => ({}));
  const n = g.players.length;
  const log = (kind, text = '', who = null) => { g.events.push([++g.eventId, kind, text, who]); if (g.events.length > 12) g.events.shift(); };
  g.plan = planOf(mode, random); const bots = strengths(random);
  const size = Math.max(n, 4);
  const names = NAMES.filter((x) => !g.players.some((p) => p.name === x));
  g.cast = g.players.map((p, i) => ({ name: p.name, color: p.color, avatar: p.avatar, person: i }));
  for (let i = n; i < size; i++) g.cast.push({ name: names[(i - n) % names.length], color: COLORS[i % COLORS.length], avatar: null, person: -1, bot: bots[i - n] });
  g.men = g.cast.map((c, i) => ({ i, person: c.person, bot: c.bot ?? null, lane: Math.min(7, i + (size < 8 ? 1 : 0)), x: 0, y: 0, z: 0, dir: 0, v: 0, pose: 0, step: 0, energy: 1, effort: 0, pumpAt: -9, dist: 0, time: null, react: 0, started: false, faults: 0, next: 0, down: 0, stumble: 0, marks: [], best: null, pts: 0, laneShown: -1 }));
  // ---------- 4 x 100 relay ----------
  // Teams: up to 4 friends share one team (1 runs all four legs, 2 alternate, 4 take one leg each); 5 to 8 friends make two teams.
  // Computers fill the other lanes, up to four teams. Each team has four runners, one per leg.
  const relay = mode === 'relay';
  g.teams = []; g.legs = [];
  if (relay) {
    const groups = n <= 4 ? [g.players.map((_, i) => i)] : [g.players.map((_, i) => i).filter((i) => i < Math.ceil(n / 2)), g.players.map((_, i) => i).filter((i) => i >= Math.ceil(n / 2))];
    const teamCount = 4;
    const botNames = NAMES.filter((x) => !g.players.some((p) => p.name === x));
    for (let t = 0; t < teamCount; t++) {
      const members = groups[t] ?? null;
      const name = members ? (members.length === 1 ? g.players[members[0]].name : 'Team ' + g.players[members[0]].name) : botNames[t % botNames.length];
      const color = members ? g.players[members[0]].color : COLORS[(t + 3) % COLORS.length];
      g.teams.push({ t, members, name, color, bot: members ? null : bots[t], legs: [0, 1, 2, 3].map((k) => (members ? members[k % members.length] : -1)), leg: 0, dist: 0, v: 0, time: null, effort: 0, pumpAt: -9, ready: [-9, -9, -9, -9], started: false, faults: 0, react: 0, bonus: 0, handoffs: [] });
    }
    g.cast = [];
    for (const tm of g.teams) for (let k = 0; k < 4; k++) {
      const who = tm.legs[k];
      g.cast.push({ name: who >= 0 ? g.players[who].name : tm.name, color: tm.color, avatar: who >= 0 ? g.players[who].avatar ?? null : null, person: who, team: tm.t, leg: k });
    }
    g.legs = g.cast.map((c, i) => ({ i, team: c.team, leg: c.leg, person: c.person, lane: 1 + g.teams[c.team].t, x: 0, y: 0, z: 0, dir: 0, v: 0, pose: 0, step: 0, carry: false }));
    g.men = g.teams.map((tm) => ({ i: tm.t, person: tm.members ? tm.members[0] : -1, bot: tm.bot, lane: 1 + tm.t, time: null, pts: 0, best: null, energy: 1, down: 0 }));
  }
  g.wait = MARKS; g.agains = 0; g.held = 0; g.busy = () => false; // busy: is a runner's phone being lined up?
  g.no = 0; g.results = []; g.marks = []; g.markId = 0; g.rows = []; g.won = false;
  g.tries = n <= 2 ? 3 : n <= 6 ? 2 : 1;
  const field = () => EVENTS[g.event].field;
  const site = () => SITES[g.event];

  const put = (m, left) => { const p = place(m.lane, left, straight(g.event)); m.x = p.x; m.z = p.z; m.dir = p.dir; };
  function resetMen() {
    if (relay) { resetRelay(); return; }
    for (const m of g.men) {
      Object.assign(m, { v: 0, step: 0, energy: 1, effort: 0, pumpAt: -9, dist: 0, time: null, started: false, next: 0, down: 0, stumble: 0, hop: 0, rise: 0.3, pumps: 0, usual: null, y: 0, marks: [], best: null, faults: 0, told: -1, soon: -1, barNext: null, missed: false });
      if (!field()) { put(m, EVENTS[g.event].metres); m.pose = 0; } else { m.laneShown = -1; m.y = -50; m.pose = 0; }
    }
  }
  function beginEvent() {
    g.event = g.plan[g.no]; g.marks = []; g.rows = []; g.cur = -1; g.slot = -1; g.act = 0; g.actAt = 0; g.clockRace = 0; g.item = [0, 0, -50, 0, 0, 0]; g.aim = -1; g.pow = 0; g.bar = -1; g.fell = 0; g.let = null; g.beat = 0;
    g.cue = g.men.map(() => -1); g.queue = null; g.won = false;
    g.agains = 0; resetMen(); g.go('intro'); log('intro', EVENTS[g.event].name);
  }

  // Relay legs: leg k runs from 100k to 100k + 100 metres. The handover zones are the painted ones, 10 m before each
  // 100 m mark to 20 m after it. The baton is passed by itself when the runner reaches the end of the zone.
  const LEG_END = (k) => 120 + 100 * k; // team distance where leg k hands over (90, then zone ends 30 m later)
  const ZONE_START = (k) => 90 + 100 * k;
  const legSpot = (lane, d) => place(lane, 400 - d, false);
  function resetRelay() {
    for (const tm of g.teams) Object.assign(tm, { leg: 0, dist: 0, v: 0, time: null, effort: 0, pumpAt: -9, ready: [-9, -9, -9, -9], started: false, react: 0, bonus: 0, handoffs: [] });
    for (const r of g.legs) {
      const start = r.leg === 0 ? 0 : 100 * r.leg - 10; // waiting runners stand at the start of their zone
      const p = legSpot(r.lane, start);
      Object.assign(r, { x: p.x, z: p.z, dir: p.dir, y: 0, v: 0, pose: 0, step: 0, carry: r.leg === 0, d: start, gone: 0 });
    }
    g.men.forEach((m, i) => { m.time = null; });
  }
  const teamOf = (slot) => g.teams.find((tm) => tm.members && tm.members.includes(slot));
  /** Which leg of their team this player runs: legs in turn. */
  const legsOf = (slot) => { const tm = teamOf(slot); return tm ? [0, 1, 2, 3].filter((k) => tm.legs[k] === slot) : []; };

  function relayPump(slot, power, at) {
    const tm = teamOf(slot); if (!tm || tm.time !== null) return;
    const k = tm.leg, next = k + 1;
    if (tm.legs[k] === slot) {
      const gap = at - tm.pumpAt; tm.pumpAt = at;
      const pace = gap > 0.9 ? 0.55 : clamp((0.62 - gap) / (0.62 - 0.24), 0.3, 1);
      tm.effort = clamp(0.35 + 0.65 * pace * (0.55 + 0.45 * clamp(power, 0, 1.1)), 0, 1);
      tm.started = true;
    }
    if (next < 4 && tm.legs[next] === slot) tm.ready[next] = at;
  }
  const relayFading = (tm) => (g.clock - tm.pumpAt > 0.55 ? Math.max(0, tm.effort - (g.clock - tm.pumpAt - 0.55) * 1.6) : tm.effort);

  function relayStep(dt) {
    g.clockRace += dt;
    const top = topSpeed.relay, fresh = [];
    for (const tm of g.teams) {
      const m = g.men[tm.t];
      if (tm.time !== null) { tm.v = gather(tm.v, 1.5, dt, 2.2); tm.dist += tm.v * dt; }
      else {
        let effort = 0, go = false;
        if (tm.bot) { go = g.clockRace >= tm.react; effort = go ? tm.bot.effort * (0.96 + 0.04 * Math.sin(g.clockRace * 1.7 + tm.t)) : 0; }
        else {
          const who = tm.legs[tm.leg];
          const lost = !g.here(g.players[who]);
          if (lost && g.clockRace > 0.3) { tm.started = true; effort = 0.7; }
          else if (tm.started) effort = relayFading(tm);
          go = tm.started;
        }
        if (tm.bonus > 0) { tm.bonus -= dt; effort = Math.min(1.15, effort + 0.18); }
        if (go && effort > 0) {
          const want = top * share(Math.min(1, effort)) * (effort > 1 ? 1.03 : 1);
          tm.v = gather(tm.v, want, dt);
        } else tm.v = gather(tm.v, 0, dt);
        if (!tm.bot) most(g.players[tm.legs[tm.leg]], 'fast', tm.v);
        tm.dist += tm.v * dt;
        // handover: automatic at the end of the zone
        if (tm.leg < 3 && tm.dist >= LEG_END(tm.leg)) {
          const next = tm.leg + 1;
          let good;
          if (tm.bot) good = random() < tm.bot.skill;
          else { const who = tm.legs[next]; good = g.clock - tm.ready[next] < 0.8 || !g.here(g.players[who]); }
          tm.handoffs.push(good);
          if (good) { tm.bonus = 1.6; log('pass', tm.name + ': good handoff!', tm.members ? tm.legs[next] : null); }
          else { tm.v *= 0.82; log('pass', tm.name + ': baton passed', tm.members ? tm.legs[next] : null); }
          const prev = g.legs[tm.t * 4 + tm.leg]; prev.carry = false;
          tm.leg = next;
          const now = g.legs[tm.t * 4 + next]; now.carry = true;
          tm.pumpAt = tm.bot ? tm.pumpAt : (tm.legs[next] === tm.legs[next - 1] ? tm.pumpAt : -9);
          if (!tm.bot && tm.legs[next] !== tm.legs[next - 1]) { tm.effort = 0; tm.started = true; }
          if (tm.members && tm.legs[next] !== tm.legs[next - 1]) log('leg', 'Your leg! Pump your arm', tm.legs[next]);
        }
        if (tm.dist >= 400) { tm.time = g.clockRace - (tm.dist - 400) / Math.max(tm.v, 1); m.time = tm.time; fresh.push(tm); }
      }
      // place the four runners
      for (let k = 0; k < 4; k++) {
        const r = g.legs[tm.t * 4 + k];
        if (k === tm.leg || (tm.time !== null && k === 3)) {
          r.d = tm.dist; r.v = tm.v; r.step += tm.v * dt / 1.9; r.pose = tm.v < 0.5 && g.phase !== 'race' ? 0 : 3; r.carry = tm.time === null || k === 3;
          if (tm.time !== null && k === 3) r.carry = true;
        } else if (k < tm.leg) {
          // handed over: slows down and jogs on a little
          r.v = gather(r.v, 0, dt, 1.2); r.d += r.v * dt; r.step += r.v * dt / 1.9; r.pose = r.v < 1 ? 0 : 3; r.carry = false;
        } else {
          // waiting: starts running once the baton is inside the zone before them
          const incoming = k === tm.leg + 1 && tm.dist >= ZONE_START(tm.leg) && tm.time === null;
          if (incoming) { r.v = gather(r.v, top * 0.8, dt); r.d = Math.min(r.d + r.v * dt, LEG_END(tm.leg) + 8); r.step += r.v * dt / 1.9; r.pose = 3; }
          else r.pose = 0;
          r.carry = false;
        }
        const p = legSpot(r.lane, r.d);
        r.x = p.x; r.z = p.z; r.dir = p.dir;
      }
    }
    for (const tm of fresh) {
      log('finish', '', tm.t);
      if (!g.won) { g.won = true; log('win', '', tm.t); }
    }
    const allDone = g.teams.every((tm) => tm.time !== null);
    if ((allDone && g.clockRace > Math.max(...g.teams.map((tm) => tm.time)) + 1.4) || g.clockRace > 12 + 400 / 3.2) endEvent();
  }

  // ---------- running ----------
  function pump(m, power, at) {
    const gap = at - m.pumpAt; m.pumpAt = at;
    const pace = gap > 0.9 ? 0.55 : clamp((0.62 - gap) / (0.62 - 0.24), 0.3, 1);
    m.effort = clamp(0.35 + 0.65 * pace * (0.55 + 0.45 * clamp(power, 0, 1.1)), 0, 1);
  }
  const say = (m, kind, words) => { if (m.person >= 0) log('feel', words ? `${kind}|${words}` : kind, g.players[m.person].id); };
  /** A swing of the arm that is much bigger than the ones before it is meant as a jump, also when the phone took it for running. */
  function big(m, power) {
    const was = m.usual ?? power, much = m.pumps >= 3 && power > Math.max(0.5, was * 1.45);
    m.pumps = (m.pumps ?? 0) + 1; if (!much) m.usual = was + (power - was) * 0.3;
    return much;
  }
  const fading = (m) => (g.clock - m.pumpAt > 0.55 ? Math.max(0, m.effort - (g.clock - m.pumpAt - 0.55) * 1.6) : m.effort);
  function runStep(m, dt, effort, top) {
    if (g.event === '400') m.energy = clamp(m.energy - drain(effort) * dt, 0, 1);
    const want = top * share(effort) * (g.event === '400' ? tired(m.energy) : 1) * (m.stumble > 0 ? 0.55 : 1);
    m.v = gather(m.v, want, dt);
    const d = m.v * dt; m.dist += d; m.step += d / 1.9;
    m.stumble = Math.max(0, m.stumble - dt);
  }

  // ---------- races ----------
  function startRace() {
    g.go('race'); g.clockRace = 0; log('gun');
    for (const m of g.men) { m.pose = 3; m.react = m.bot ? m.bot.react + random() * 0.08 : Infinity; }
    if (relay) for (const tm of g.teams) { tm.react = tm.bot ? tm.bot.react + random() * 0.08 : Infinity; for (const r of g.legs) if (r.leg === 0) r.pose = 3; }
  }
  /** People get into place first: only somebody who runs while everybody is set starts too early. It is a warning and nothing else: the start
   * is done again. Somebody who never holds still would keep the others waiting for ever, so after a few times it is let go. */
  function tooEarly(slot, lag) {
    if (g.phase !== 'set' || g.time - lag < 0.3 || g.agains >= AGAINS) return;
    g.agains++; (relay ? teamOf(slot) : g.men[slot]).faults++;
    log('false', '', slot); add(g.players[slot], 'false');
    g.go('again'); for (const m of g.men) m.pose = 0;
  }
  function toMarks() { g.go('marks'); g.wait = MARKS + random() * 0.8; for (const m of g.men) m.pose = 1; log('marks'); }
  function raceStep(dt) {
    g.clockRace += dt;
    const e = g.event, top = topSpeed[e], metres = EVENTS[e].metres, fresh = [];
    for (const m of g.men) {
      if (m.time !== null) { m.v = gather(m.v, 1.5, dt, 2.2); m.dist += m.v * dt; m.step += m.v * dt / 1.9; put(m, metres - m.dist); m.pose = m.v < 3 ? 0 : 3; continue; }
      let effort = 0, go = false;
      if (m.bot) { go = g.clockRace >= m.react; effort = go ? m.bot.effort * (0.96 + 0.04 * Math.sin(g.clockRace * 1.7 + m.i)) : 0; }
      else {
        const lost = !g.here(g.players[m.person]);
        if (lost && g.clockRace > 0.3) { m.started = true; effort = 0.7; }
        else if (m.started) effort = fading(m);
        go = m.started;
      }
      if (go && effort > 0) runStep(m, dt, effort, top); else m.v = gather(m.v, 0, dt);
      if (e === 'hurdles') hurdleCue(m);
      most(g.players[m.person], 'fast', m.v);
      put(m, metres - m.dist);
      m.pose = m.stumble > 0 ? 11 : m.hop > 0 ? 4 : 3;
      // up until the hurdle is reached, and down behind it
      if (m.hop > 0) { m.hop -= dt; const t = m.rise + DOWN - m.hop; m.y = Math.max(0, HOP * (t < m.rise ? Math.sin(Math.PI / 2 * t / m.rise) : Math.cos(Math.PI / 2 * (t - m.rise) / DOWN))); } else m.y = 0;
      if (m.dist >= metres) { m.time = g.clockRace - (m.dist - metres) / Math.max(m.v, 1); fresh.push(m); }
    }
    for (const m of fresh) {
      log('finish', '', m.i);
      if (!g.won) { g.won = true; log('win', '', m.i); }
      if (m.person >= 0) g.cue[m.person] = -1;
    }
    const limit = 12 + metres / 3.2;
    const allDone = g.men.every((m) => m.time !== null);
    if ((allDone && g.clockRace > Math.max(...g.men.map((m) => m.time)) + 1.4) || g.clockRace > limit) endEvent();
  }
  function hurdleCue(m) {
    while (m.next < HURDLES.length && m.dist >= 110 - HURDLES[m.next] + 0.3) { m.down |= 1 << m.next; m.stumble = 0.8; m.hop = 0; log('fall', '', m.i); say(m, 'bad', 'Flick up at JUMP!'); m.next++; }
    const k = m.next;
    if (k >= HURDLES.length) { if (m.person >= 0) g.cue[m.person] = -1; return; }
    const toGo = (110 - HURDLES[k]) - m.dist;
    const due = toGo / Math.max(m.v, 3); // the ring closes in time, not in metres: green is the moment to flick
    if (m.person >= 0 && m.time === null) showCue(m, due, k);
    if (m.soon === k && due <= 0.8) jumpHurdle(m);
    if (m.bot && toGo < 1.9 && toGo > 0.6) jumpHurdle(m);
  }
  /** The ring, and once for every jump the moment itself. */
  function showCue(m, due, k) {
    const cue = g.cue[m.person] = cueOf(g.event, due);
    if (cue === 0 && m.told !== k) { m.told = k; log('now', '', m.person); }
  }
  const TIMED = { early: 'A bit early', perfect: 'Perfect!', late: 'A bit late' };
  /** How the moment was hit: on the phone in words, and over their head on every screen. */
  function timed(m, how, kind, more = '') { if (m.person < 0) return; say(m, kind, TIMED[how] + more); log(how + ' jump', '', m.i); }
  const HOP = 0.85, DOWN = 0.3;
  function jumpHurdle(m, lag = 0) {
    const k = m.next; if (k >= HURDLES.length || m.time !== null) return;
    const due = ((110 - HURDLES[k]) - m.dist) / Math.max(m.v, 3), meant = due + lag;
    if (m.hop > 0) return;
    if (due > 0.8) { if (due < MOMENT.hurdles + CLOSE) m.soon = k; return; } // the ring is closing: they jump as soon as it can be done. Before that nothing happens
    m.next++; m.rise = clamp(due, 0.14, 0.8); m.hop = m.rise + DOWN; m.pumpAt = Math.max(m.pumpAt, g.clock + m.rise - 0.3); // the legs keep their speed in the air
    if (meant < 0.06) { m.down |= 1 << k; m.stumble = 0.35; log('fall', '', m.i); timed(m, 'late', 'miss'); } else { timed(m, meant < 0.65 ? 'perfect' : 'early', 'good'); log('clean', '', m.i); add(g.players[m.person], 'clean'); }
    if (m.person >= 0) g.cue[m.person] = -1;
  }

  // ---------- field events ----------
  function nextTurn() {
    if (!g.queue) { g.queue = []; for (let r = 0; r < g.tries; r++) for (let i = 0; i < n; i++) g.queue.push(i); }
    if (!g.queue.length) {
      for (const m of g.men) if (m.bot) for (let r = 0; r < g.tries; r++) { const v = botMark(m); m.marks.push(v); if (better(g.event, v, m.best)) m.best = v; }
      endEvent(); return;
    }
    g.slot = g.queue.shift(); g.cur = g.slot;
    g.act = 0; g.actAt = g.clock; g.pow = 0; g.fell = 0; g.value = null;
    g.men[g.slot].pumps = 0; g.men[g.slot].told = -1; if (g.event === 'high') g.bar = g.men[g.slot].barNext ?? 1.3;
    const m = g.men[g.slot], s = site(), e = g.event;
    for (const q of g.men) { q.laneShown = -1; q.y = -50; }
    m.laneShown = 0; m.v = 0; m.effort = 0; m.pumpAt = -9; m.dist = 0; m.step = 0; m.pose = EVENTS[e].throws ? 8 : 0; m.dir = 0; m.y = 0;
    m.x = s.x; m.z = s.z + (EVENTS[e].throws ? (e === 'javelin' ? 16 : 0.2) : e === 'long' ? 32 : 13);
    g.item = EVENTS[e].throws ? [0, 0, 0, 0, 0, 0] : [0, 0, -50, 0, 0, 0];
  }
  function botMark(m) {
    const e = g.event, s = m.bot.skill + (random() - 0.5) * 0.16;
    if (EVENTS[e].throws) return round(throwFar(e, clamp(s, 0.2, 1), (random() - 0.5) * 14));
    if (e === 'long') return round(leapFar(clamp(s + 0.05, 0, 1), random() * 0.5, s));
    return Math.round(leapHigh(clamp(s + 0.05, 0, 1), HIGH_SPOT + (random() - 0.5) * 1.2, s) * 20) / 20;
  }
  function fieldStep(dt) {
    const m = g.men[g.slot], e = g.event, t = g.clock - g.actAt, p = g.players[g.slot], gone = !g.here(p);
    if (g.act === 0) {
      if (EVENTS[e].throws) {
        if (e === 'shot') {
          const b = beatOf(t); if (b.n && b.n !== g.beat) log(b.n === 3 ? 'push' : 'beat'); g.beat = b.n;
          if (m.person >= 0) g.cue[m.person] = b.n && b.off < 0 ? clamp(-b.off / 1.4, 0, 1) : b.off >= 0 && b.off < 0.25 ? 0 : -1;
          if (t > READY_WAIT + 6) release(m, 0.4); else if (gone && t > 3) release(m, 0.6);
        } else if (t > READY_WAIT || (gone && t > 3)) startRun(m);
      } else {
        if (t > READY_WAIT || (gone && t > 3)) startRun(m);
      }
      return;
    }
    if (g.act === 1 && e === 'discus') { // round and round, faster with every swing of the arm
      const effort = Math.max(0.3, gone ? 0.7 : fading(m)), was = facing(m.dir);
      m.v += (SPIN.most * effort - m.v) * (1 - Math.exp(-dt / 1.8)); m.dir += 2 * Math.PI * m.v * dt; m.pose = 8;
      const now = facing(m.dir), front = now >= 0 && now < 90 && (was < 0 || was > now);
      if (front && (g.let !== null || t > 10 || (gone && t > 3))) release(m, g.let ?? 0.5, 0);
      return;
    }
    if (g.act === 1) {
      const effort = gone ? 0.8 : fading(m);
      m.v = gather(m.v, RUNWAY[e] * share(effort), dt); m.dist += m.v * dt; m.step += m.v * dt / 1.9; m.z -= m.v * dt; m.pose = 3;
      const gap = m.z - site().z;
      if (m.person >= 0) { if (e === 'javelin') g.cue[m.person] = clamp(gap / 8, 0, 1); else showCue(m, gap / Math.max(m.v, 3), 0); }
      if (gone && gap < (e === 'long' ? 0.25 : HIGH_SPOT + 0.1)) { leap(m, 0.8); return; }
      if (e === 'javelin' && gap < 0.15) { release(m, gone ? 0.6 : 0.1); return; } // at the line it leaves the hand by itself, without much behind it
      if (e === 'long' && gap < -TOE) { timed(m, 'late', 'miss'); foul(m, 'Over the board'); return; }
      if (e === 'high' && gap < 0.3) { leap(m, 0.2); return; } // nobody runs through the bar: a late, small jump of its own
      if (m.v < 0.3 && t > 2) { foul(m, 'No jump.'); }
      return;
    }
    if (g.act === 2) {
      const f = g.fly; f.t += dt;
      if (f.kind === 'throw') {
        const a = f.path.at(Math.min(f.t, f.path.time));
        g.item = [1, f.x + f.side * a.d, a.y, f.z0 - a.d, 0, e === 'javelin' ? a.pitch : 0];
        if (f.t >= f.path.time) { g.item = [2, f.x + f.side * f.far, 0.1, f.z0 - f.far, 0, 0]; land(m); log('thud'); }
      } else {
        const u = clamp(f.t / f.time, 0, 1);
        m.pose = e === 'long' ? 5 : 6;
        if (e === 'long') { m.z = f.z0 - f.far * u; m.y = Math.sin(u * Math.PI) * f.high; }
        else { // up to the bar, over it, down on the mat behind it. A jump that is too low takes the bar along.
          m.z = u < 0.5 ? f.z0 + (site().z - f.z0) * u * 2 : site().z - MAT * (u - 0.5) * 2; m.y = Math.max(0, Math.sin(u * Math.PI) * f.high);
          if (u > 0.46 && !f.over && !g.fell) { g.fell = 1; log('bar', 'Knocked it off!', m.i); }
        }
        if (u >= 1) { m.y = e === 'long' ? 0 : ON_MAT; land(m); log('land'); }
      }
      return;
    }
    if (g.act === 3 && e === 'high' && t > 0.9) m.pose = m.missed ? 12 : 10; // up again, on the mat
    if (g.act === 3 && t > (e === 'high' ? 3 : 2.6)) {
      if (e === 'high' && m.best !== null) m.barNext = Math.min(2.44, Math.max(1.3, Math.floor((m.best - 0.08) * 20) / 20)); // the next one stands a little under the best: a jump like that clears it
      if (m.person >= 0) g.cue[m.person] = -1;
      nextTurn();
    }
  }
  function startRun(m) { if (g.act !== 0) return; g.act = 1; g.actAt = g.clock; m.pose = 3; g.let = null; }
  const MAT = 1.8, ON_MAT = 0.72, HIPS = 0.95;
  const TOE = 0.25; // metres: a foot on the board is fine
  function leap(m, power, lag = 0) {
    const e = g.event; if (g.act !== 1) return;
    const gap = m.z - site().z, fast = clamp(m.v / RUNWAY[e], 0, 1.05);
    log('leap', '', m.i);
    if (e === 'long' && gap < -TOE) { timed(m, 'late', 'miss'); foul(m, 'Over the board'); return; }
    const value = round(e === 'long' ? leapFar(fast, Math.max(0, gap), power) : leapHigh(fast, gap, power));
    const over = e === 'long' || value >= g.bar;
    // In the high jump the hips go over the bar with a hand to spare, or into it.
    g.fly = { kind: 'jump', t: 0, over, time: e === 'long' ? 0.95 : 1.5, z0: m.z, far: value, high: e === 'long' ? 1.3 : Math.max(0.15, (over ? value + 0.3 : Math.min(value, g.bar - 0.05) + 0.1) - HIPS) };
    // lag: how much older the picture was that they looked at
    const early = gap / Math.max(m.v, 3) + lag > MOMENT[e] + 0.2, late = e === 'long' ? gap < -0.05 : gap < 0.5;
    timed(m, early ? 'early' : late ? 'late' : 'perfect', over ? 'good' : 'miss', !early && !late && (fast < 0.7 || !over) ? ' Now run faster' : '');
    g.value = value; g.act = 2; g.actAt = g.clock;
    if (m.person >= 0) g.cue[m.person] = -1;
  }
  /** Each throw has a skill of its own. off: shot put, seconds beside the push; discus, degrees beside straight ahead. */
  function release(m, power, off = 0) {
    const e = g.event; if (g.act > 1) return;
    let strong = power, wrong = 0, gap = 0, side = 0, words = 'Great throw!';
    if (e === 'shot') { wrong = Math.max(0, Math.abs(off - 0.05) - 0.08) * 75; words = wrong < 4 ? 'Perfect push!' : off < 0 ? 'A bit early' : 'A bit late'; }
    if (e === 'discus') { strong = 0.8 * clamp(m.v / SPIN.most, 0, 1) + 0.2 * power; wrong = Math.max(0, Math.abs(off) - 20) * 0.55; side = -Math.sin(clamp(off, -60, 60) * Math.PI / 180) * 0.45; words = Math.abs(off) > SPIN.green ? 'Too late: wait for green' : m.v < SPIN.most * 0.6 ? 'Good! Spin faster next time' : 'Great throw!'; }
    if (e === 'javelin') { gap = Math.max(0, m.z - site().z); strong = 0.7 * clamp(m.v / RUNWAY.javelin, 0, 1) ** 2 + 0.3 * power; wrong = Math.max(0, gap - 2.5) * 5; words = power <= 0.1 ? 'Throw before the line!' : gap > 3.5 ? 'A bit early' : m.v < RUNWAY.javelin * 0.6 ? 'Good! Run faster next time' : 'Great throw!'; }
    const value = round(throwFar(e, strong, wrong)), far = Math.max(value, 1) + gap;
    say(m, wrong < 8 && power > 0.1 ? 'good' : 'miss', words);
    g.pow = strong; g.aim = -1; g.beat = 0; if (m.person >= 0) g.cue[m.person] = -1;
    const z0 = e === 'javelin' ? m.z : site().z - (e === 'shot' ? 1.07 : 1.25);
    g.fly = { kind: 'throw', t: 0, path: flight(far, GREEN[e]), far, x: m.x, z0, side };
    g.value = value; m.pose = 9; m.dir = 0; m.v = 0; g.act = 2; g.actAt = g.clock; log('throw', '', m.i);
  }
  function foul(m, why) { g.value = null; log('foul', why, m.person); add(g.players[m.person], 'foul'); g.act = 3; measured(m); }
  function land(m) { g.act = 3; measured(m); }
  function measured(m) {
    const e = g.event; let v = g.value;
    g.actAt = g.clock; m.missed = false;
    // The mark is how high the jump was, as long as the bar is still up.
    if (e === 'high' && v !== null && !g.fly.over) { m.missed = true; v = null; }
    m.marks.push(v);
    if (v !== null && better(e, v, m.best)) { const had = m.best !== null; m.best = v; if (had && m.person >= 0) log('best', g.cast[m.i].name + ': your best, ' + show(e, v), m.person); }
    if (v !== null) {
      g.marks.push([++g.markId, m.i, m.x + (EVENTS[e].throws ? g.fly.side * v : 0), site().z - (e === 'high' ? 2 : v), v, 1]);
      for (const r of g.marks) r[5] = r === g.marks.at(-1) ? 1 : 0;
      log('mark', g.cast[m.i].name + ': ' + show(e, v), m.i);
    }
    m.pose = e === 'high' && g.value !== null ? 13 : 7;
  }

  // ---------- end of an event ----------
  const valueOf = (m) => (field() ? m.best : m.time);
  function endEvent() {
    const e = g.event, race = !field();
    const list = g.men.map((m) => ({ m, v: valueOf(m) }));
    const worse = (a, b) => (a.v === null ? 1 : b.v === null ? -1 : race ? a.v - b.v : b.v - a.v);
    list.sort(worse);
    g.rows = list.map((x, k) => [x.m.i, k + 1, x.v === null ? -1 : round(x.v), pointsFor(e, x.v)]);
    for (let k = 1; k < g.rows.length; k++) if (g.rows[k][2] === g.rows[k - 1][2]) g.rows[k][1] = g.rows[k - 1][1];
    for (const r of g.rows) g.men[r[0]].pts += r[3];
    g.results.push({ event: e, rows: g.rows });
    if (!relay) for (const r of g.rows) if (r[1] === 1 && r[2] >= 0) add(g.players[g.men[r[0]].person], 'wins');
    for (const m of g.men) if (race) m.pose = m.energy < 0.3 ? 12 : 0;
    if (g.rows[0] && g.rows[0][2] >= 0) g.men[g.rows[0][0]].pose = 10;
    g.cue = g.men.map(() => -1); g.aim = -1;
    g.go('board'); log('board');
  }
  function afterBoard() {
    g.no++;
    if (g.no >= g.plan.length) { g.go('over'); log('over'); standings(); }
    else beginEvent();
  }
  function standings() {
    const many = g.plan.length > 1, race = !field();
    const list = g.men.map((m) => ({ m, s: many ? m.pts : valueOf(m) }));
    list.sort((a, b) => (many ? b.s - a.s : a.s === null ? 1 : b.s === null ? -1 : race ? a.s - b.s : b.s - a.s));
    g.final = list;
  }

  // ---------- input ----------
  g.input = (id, msg, lag = 0) => {
    const slot = g.players.findIndex((p) => p.id === id); if (slot < 0 || !msg) return;
    const m = g.men[slot], kind = msg.t === 'track' ? msg.kind : null, power = clamp(num(msg.power, 0.6), 0, 1.1);
    lag = clamp(num(lag, 0), 0, 0.5);
    const at = g.clock - lag;
    if (kind !== 'pump' && kind !== 'flick') return;
    if (relay) {
      const tm = teamOf(slot); if (!tm || kind !== 'pump') return;
      if (tm.legs[0] === slot) tooEarly(slot, lag);
      if (g.phase !== 'race') return;
      relayPump(slot, power, at);
      return;
    }
    if (!field()) {
      if (kind === 'pump') tooEarly(slot, lag);
      if (g.phase !== 'race' || m.time !== null) return;
      if (kind === 'pump') { if (!m.started) { m.started = true; } if (big(m, power) && g.event === 'hurdles') jumpHurdle(m, lag); pump(m, power, at); }
      else if (g.event === 'hurdles') jumpHurdle(m, lag);
      return;
    }
    if (g.phase !== 'field' || g.slot !== slot) return;
    const e = g.event;
    if (e === 'shot') { // a push that the phone took for running counts as well, when it comes at the right time
      const { n: beat, off } = beatOf(at - g.actAt); if (g.act !== 0) return;
      if (kind === 'flick' ? off > -0.4 && beat >= 2 : power > 0.55 && Math.abs(off) < 0.3) release(m, power, off); else if (kind === 'flick') say(m, 'miss', 'Wait for PUSH!');
      return;
    }
    if (e === 'discus') {
      if (g.act > 1) return;
      if (g.act === 0) startRun(m);
      if (kind === 'pump' || m.v < 0.4) { pump(m, power, at); return; } // the first swings only get it going
      const off = facing(m.dir - 2 * Math.PI * m.v * lag);
      if (off >= 0 && off < 110) release(m, power, off); else g.let = power; // too early: it goes as soon as they face the field
      return;
    }
    if (kind === 'pump') { if (g.act === 0) startRun(m); const gap = m.z - site().z; if (big(m, power) && g.act === 1 && (g.cue[slot] === 0 || gap < (e === 'high' ? 2.3 : e === 'javelin' ? 2 : 0.9))) return e === 'javelin' ? release(m, Math.min(1, power)) : leap(m, Math.min(1, power), lag); if (g.act <= 1) pump(m, power, at); }
    else if (g.act === 0) startRun(m);
    else if (g.act === 1 && m.z - site().z > 5.5) pump(m, power, at); // far from the board it can only be meant as running
    else if (g.act === 1 && e === 'javelin') release(m, power);
    else if (g.act === 1) leap(m, power, lag);
  };

  // ---------- time ----------
  g.update = (dt) => {
    dt = g.tick(dt);
    const ph = g.phase;
    // The start waits for phones that are being lined up, also when that begins a moment later. Not for ever.
    if (!field() && ['intro', 'marks', 'set'].includes(ph) && g.held < HOLD && g.busy()) { g.held += dt; if (ph !== 'intro') { g.go('intro'); g.time = INTRO; for (const m of g.men) m.pose = 0; } else g.time = Math.min(g.time, INTRO); return; }
    if (ph === 'intro' && g.time > INTRO) {
      if (!field()) toMarks();
      else { g.go('field'); nextTurn(); }
    } else if (ph === 'again' && g.time > AGAIN) toMarks();
    else if (ph === 'marks' && g.time > g.wait) { g.go('set'); g.setWait = 1.1 + random() * 1.5; for (const m of g.men) m.pose = 2; log('set'); }
    else if (ph === 'set' && g.time > g.setWait) startRace();
    else if (ph === 'race') { if (relay) relayStep(dt); else raceStep(dt); }
    else if (ph === 'field') fieldStep(dt);
    else if (ph === 'board' && g.time > BOARD) afterBoard();
  };

  // ---------- what the screen sees ----------
  g.frame = () => {
    const e = g.event, race = !field(), ph = g.phase, s = SITES[e];
    const men = (relay ? g.legs : g.men).map((m) => {
      if (relay) {
        const tm = g.teams[m.team], active = m.leg === tm.leg || (tm.time !== null && m.leg === 3);
        const pose = m.leg === 0 && ph === 'marks' ? 1 : m.leg === 0 && ph === 'set' ? 2 : m.pose;
        return [m.i, round(m.x), 0, round(m.z), round(m.dir), round(m.v), pose, round(m.step), m.lane, active && ph !== 'intro' ? 1 : 0, 1, m.carry && ph !== 'intro' ? 1 : 0];
      }
      let y = m.y, lane = race ? m.lane : m.laneShown;
      if (!race && (m.laneShown < 0 || m.person < 0)) { lane = -1; y = -50; }
      if (!race && (ph === 'board' || ph === 'over') && m.person >= 0) { lane = 0; y = 0; }
      const pose = race && ph === 'marks' ? 1 : race && ph === 'set' ? 2 : m.pose;
      return [m.i, round(m.x), round(y), round(m.z), round(m.dir), round(m.v), pose, round(m.step), lane, 0, round(m.energy), 0];
    });
    if (!race && (ph === 'board' || ph === 'over')) { let k = 0; for (const r of men) if (r[7 + 1] >= 0) { r[1] = s.x + (k - 1.5) * 1.3; r[3] = s.z + 3.5; r[4] = Math.PI; k++; } }
    return {
      ...g.common(), event: e, no: Math.min(g.no + 1, g.plan.length), of: g.plan.length, cur: !race && ph === 'field' ? g.cur : -1,
      act: g.act ?? 0, at: round(g.clock - (g.actAt ?? 0)), rec: EVENTS[e].record, clock: round(race && (ph === 'race' || ph === 'board') ? g.clockRace : 0),
      cue: -1, cues: g.cue.map(round), aim: !race && g.act === 0 && ph === 'field' ? round(g.aim) : -1, pow: round(g.pow ?? 0), bar: e === 'high' && ph === 'field' ? round(g.bar) : -1,
      down: g.men.map((m) => m.down), fell: g.fell ?? 0, air: e === 'high' && ph === 'field' && g.act >= 2 && g.fly ? round(g.act === 2 ? clamp(g.fly.t / g.fly.time, 0, 1) : 1) : 0, men, item: g.item.map(round),
      marks: g.marks.map((r) => r.map(round)), rows: (ph === 'board' || ph === 'over' ? g.rows : []).map((r) => [...r]),
      tries: g.tries,
    };
  };
  /** One event: every try. More of them: every mark. */
  g.stats = () => {
    const slot = (p) => g.players.indexOf(p), speed = ['Top speed', (p) => (got(p, 'fast') ? `${(got(p, 'fast') * 2.237).toFixed(1)} mph` : '')], ends = [['Clean hurdles', 'clean'], ['False starts', 'false'], ['Fouls', 'foul']];
    if (relay) return tallies(g.players, [['Legs run', (p) => legsOf(slot(p)).length], speed, ...ends]);
    const mark = (r, p) => { const v = r.rows.find((row) => row[0] === slot(p))?.[2] ?? -1; return v < 0 ? 'none' : show(r.event, v); };
    if (g.plan.length > 1) return tallies(g.players, [...g.results.map((r) => [EVENTS[r.event].name, (p) => mark(r, p)]), ['Events won', 'wins'], speed, ...ends].slice(0, 10));
    if (!field()) return tallies(g.players, [['Time', (p) => show(g.event, valueOf(g.men[slot(p)]))], speed, ...ends]);
    return tallies(g.players, [...Array.from({ length: g.tries }, (_, k) => [`Try ${k + 1}`, (p) => { const v = g.men[slot(p)].marks[k]; return v == null ? 'none' : show(g.event, v); }]), speed, ...ends]);
  };
  g.result = () => {
    if (g.phase !== 'over') return null;
    const many = g.plan.length > 1, race = !field(), list = g.final ?? [];
    const top = list[0];
    const nameOf = (m) => (relay ? g.teams[m.i].name : g.cast[m.i].name);
    const val = (m) => (many ? m.pts : valueOf(m));
    return {
      title: top ? nameOf(top.m) + ' wins!' : 'Track & Field',
      ...(race && !many && { lowWins: true }),
      headline: true,
      rows: list.map((x) => ({ name: nameOf(x.m), text: many ? x.m.pts + ' points' : show(g.event, valueOf(x.m)), winner: Boolean(top) && val(x.m) === val(top.m) })),
    };
  };
  g.soloScore = () => (g.plan.length > 1 ? g.men[0].pts : valueOf(g.men[0]) ?? 0);
  g.lowIsBest = g.plan.length === 1 && !EVENTS[g.plan[0]].field;
  g.show = (v) => (g.plan.length > 1 ? v + ' points' : show(g.plan[0], v));
  /** For the phone: what this player should be doing in the relay right now. */
  g.relayTurn = (slot) => {
    if (!relay) return null;
    const tm = teamOf(slot); if (!tm) return null;
    if (tm.time !== null) return 'done';
    if (g.phase === 'marks' || g.phase === 'set' || g.phase === 'again') return tm.legs[0] === slot ? 'start' : 'wait';
    if (g.phase !== 'race') return 'watch';
    if (tm.legs[tm.leg] === slot) return 'run';
    if (tm.leg < 3 && tm.legs[tm.leg + 1] === slot && tm.dist >= ZONE_START(tm.leg) - 25) return 'soon';
    return 'wait';
  };
  beginEvent();
  return g;
}
