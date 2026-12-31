// Tennis, pickleball, badminton and table tennis: one engine, four sports. See docs/SPORTS.md.
import { withRow } from './knack.js';
import { ofHere } from '../whose.js';
import { intensityOf } from '../venue-music.js';
import { armOf } from '../arm-live.js';
import { playout } from '../playout.js';
import { statsOf, SPORT, RALLY_MODES, serveWords, createMatch, step, swing, leap, setConnected, pack, unpack, teamName, tennisPoints, peopleTeam, pointCall, endWords, cupRules, restart, hold, reading, LEAP } from './rally-core.js';
import { createRallyScene } from './rally-scene.js';
import { createJumps, createSwings, over } from './court-near.js';
import { createCup } from '../bracket.js';
import { withCup } from '../cup-stage.js';

const BLURB = {
  tennis: 'Full swings, by the sea. First to 2 games.',
  pickleball: 'Like tennis on a smaller court. First to 7.',
  badminton: 'Hit the shuttle before it lands. First to 7.',
  tabletennis: 'Small, quick swings. First to 7.',
};
export const SPORTS = Object.keys(SPORT).map((id) => ({ id, name: SPORT[id].name, blurb: BLURB[id], controller: 'racket', minPlayers: 1, maxPlayers: 8, modes: RALLY_MODES.map((m) => ({ ...m })) }));

const DELAY = 0.12; // a watching screen runs this far behind the newest snapshot of an older host; otherwise js/playout.js says how far
const wait = (s) => (s.at === null || playout.time === null ? DELAY : Math.max(-0.25, (s.at - playout.time) / 1000));

/** Beyond the contract: `view` 0 | 1 | 'split' picks the end a screen looks from (default: where the people are). */
export function createSport({ sportId, mode = 'normal', canvas, players, send = () => {}, toast = () => {}, sound, random = Math.random, watching = false, view = null, here = () => null, lead = () => 0, court = 'home' }) {
  // More than two people, one against one: a cup, on the same court. A court holds four, so with more people it is always one.
  // pair: the slots of the two who are on it.
  if (players.length > 4) mode = 'versus';
  const cup = mode === 'versus' && players.length > 2 ? createCup({ players, random }) : null, rules = cup && cupRules(sportId, players.length);
  const roster = players.map((p) => ({ ...p, tally: {} })), two = () => pair.map((s) => ({ ...roster[s], connected: cup.isOn(s) }));
  let pair = cup?.pair();
  const m = createMatch({ sportId, mode, players: cup ? two() : roster, random, rules }), scene = createRallyScene(canvas, m, { view, here, court });
  const tone = (...a) => sound?.tone?.(...a), noise = (...a) => sound?.noise?.(...a);
  let seen = 0, last = null, queue = [];
  scene.resize();

  const HIT = {
    tennis: (q) => { noise(0.07, 1100, 0.5 + 0.4 * q); tone(430, 0.1, { type: 'triangle', to: 170, gain: 0.3 }); },
    pickleball: (q) => { tone(1250, 0.06, { type: 'triangle', to: 720, gain: 0.35 }); noise(0.03, 2400, 0.4 * q + 0.2); },
    badminton: (q) => { noise(0.05, 3400, 0.4 + 0.4 * q); tone(820, 0.05, { to: 380, gain: 0.22 }); },
    tabletennis: () => { tone(1500, 0.035, { type: 'triangle', to: 1200, gain: 0.3 }); },
  };
  function onEvent(e) {
    scene.event(e);
    if (e.type === 'hit') { HIT[sportId](e.q); if (e.kind === 'smash') noise(0.22, 700, 0.5); if (e.label === 'Jump smash!') { noise(0.3, 420, 0.7); tone(660, 0.2, { type: 'triangle', to: 1320, gain: 0.2 }); } if (e.label === 'Perfect!') tone(1320, 0.14, { gain: 0.08, delay: 0.03 }); }
    if (e.type === 'bounce') { if (sportId === 'tabletennis') tone(1950, 0.03, { type: 'triangle', to: 1700, gain: 0.22 }); else if (sportId === 'badminton') noise(0.05, 500, 0.3); else tone(sportId === 'tennis' ? 190 : 420, 0.07, { to: 90, gain: 0.2 }); }
    if (e.type === 'hit' && e.row) tone(660 * 1.122 ** Math.min(e.row, 8), 0.16, { gain: 0.1, delay: 0.04 }); // higher with every one in a row
    if (e.type === 'net' || e.type === 'cord') noise(0.12, 420, 0.5);
    if (e.type === 'whiff') noise(0.16, 900, 0.18);
    if (e.type === 'feel' && !watching) send(e.id2, { t: 'feel', kind: e.kind, ...(e.say && { say: withRow(e.say, e.row), row: e.row }) });
    if (e.type === 'fault' || e.type === 'let') { toast(e.type === 'let' ? 'Let! Serve again' : 'Fault! Second serve', 1100); tone(300, 0.2, { type: 'square', gain: 0.05, to: 220 }); }
    if (e.type === 'point') {
      const loud = Math.min(1, 0.4 + e.shots * 0.05);
      noise(1.1, 1500, 0.28 * loud); noise(0.7, 2600, 0.18 * loud);
      const mine = peopleTeam(m), lost = mine !== null && mine !== e.team;
      if (e.over) (lost ? [523, 440, 349] : [523, 659, 784, 1047]).forEach((f, i) => tone(f, 0.35, { type: 'triangle', gain: 0.2, delay: i * 0.12 }));
      if (!e.over) sound?.announce?.(e.reason === 'Ace' ? 'serve' : !cup && intensityOf(sportId, { phase: 'serve', score: m.score, games: m.games }) === 2 ? 'match' : null);
      const why = pointCall(m, e.team, e.reason);
      toast(e.over ? endWords(m, !watching) : `${why}  ${e.text}`, e.over ? 2600 : 1700);
      if (!watching) for (const p of m.players) if (p.human && !p.bot) send(p.id, { t: 'feel', kind: p.team === e.team ? 'good' : 'bad' });
    }
  }
  const me = (id) => m.players.find((p) => p.human && p.id === id);
  const color = (t) => (m.players.find((p) => p.team === t && p.human) || m.players.find((p) => p.team === t)).color;
  const RULE = !cup ? '' : sportId === 'tennis' ? 'One game wins' : `First to ${rules.target}`;
  const many = (n) => `${n} game${n === 1 ? '' : 's'}`;
  const points = (t) => (sportId === 'tennis' ? `${many(m.games[t])} · ${tennisPoints(m.score, t)}` : String(m.score[t]));

  const seatOf = (p) => Number(p.id.slice(1));
  /** Which side to get ready on, for the person the ball is coming to. */
  function call() {
    const k = m.contact, p = k && m.players[k.seat];
    if (!p?.human || p.bot || !ofHere([p], here(), seatOf).length) return ''; // a friend at another screen reads it there
    const words = k.high ? 'Overhead!' : k.fore ? 'Forehand!' : 'Backhand!';
    return ofHere(m.players.filter((q) => q.human), here(), seatOf).length > 1 ? `${p.name}: ${words}` : words;
  }

  // On a friend's computer: the people who stand at it swing and jump at once, see court-near.js.
  const jumps = createJumps({ air: LEAP.air, back: 0.1 }), swings = createSwings();
  function near(pid, msg) {
    const p = me(pid), late = lead(pid), now = m.time; if (!late || !p || p.bot) return;
    if (msg.t === 'leap') { if (sportId === 'badminton' && m.phase === 'rally' && !jumps.busy(pid, now)) jumps.tell(pid, now, late); return; }
    const what = msg.t === 'racket' && !swings.busy(pid, now) ? reading(m, p, msg, now) : null; if (!what || what === 'setup') return;
    const k = m.contact, hand = p.left ? -1 : 1, ball = what === 'hit' || what === 'miss', host = p.over?.swing?.host ?? p.swing;
    swings.tell(pid, now, { miss: what === 'air' || what === 'miss', way: what === 'hit' ? Math.max(late, k.t - 0.07 - now) : late, host, more: {
      side: what === 'serve' ? hand : ball ? k.side : msg.side === 'back' ? -hand : hand, high: what === 'serve' ? sportId === 'tennis' : ball ? k.high || (what === 'hit' && msg.side === 'over') : msg.side === 'over', under: what === 'serve' && (sportId === 'pickleball' || sportId === 'badminton') } });
  }
  function ahead() { for (const p of m.players) if (p.human && !p.bot && (p.over || lead(p.id))) { over(p, 'swing', (h) => swings.at(p.id, h, m.time)); over(p, 'leapAt', (h) => jumps.at(p.id, h, m.time)); } }

  /** The cup goes on: the next two walk on, or it is over. */
  function change(next = cup.pair()) {
    if (next.join() === pair.join() && m.phase !== 'over' && m.total[0] + m.total[1] === 0) return;
    pair = next; restart(m, two()); swings.clear(); jumps.clear(); scene.recast();
  }
  function runCup(dt) {
    const was = cup.phase, what = cup.tick(dt);
    if (was === 'play' && (what === 'forfeit' || m.phase === 'over')) {
      const side = what === 'forfeit' && m.winner === null ? cup.ahead(m.total) : m.winner;
      cup.finish(side, m.total, m.winner === null);
      if (cup.phase !== 'done') change();
    } else if (what === 'walkover' && cup.phase !== 'done') change();
    if (cup.phase === 'done' && m.phase !== 'over') { m.phase = 'over'; m.winner = pair.indexOf(cup.match().winner); m.contact = null; } // decided without a last ball
    if (what === 'start') { toast(`${teamName(m, 0)} v ${teamName(m, 1)}`, 1500); sound?.event?.('bell'); }
    if (cup.phase === 'play' || m.phase === 'over') step(m, dt); else hold(m, dt);
  }

  /** Watching: apply buffered snapshots as the slightly delayed clock reaches them. */
  function follow(dt) {
    if (!last) return;
    const aim = last.t - wait(last), gap = aim - m.time;
    m.time += Math.abs(gap) > 0.6 ? gap : Math.max(0, dt + gap * Math.min(1, dt * 3));
    while (queue.length && queue[0].t <= m.time) {
      const s = queue.shift();
      if (cup && String(s.pair) !== String(pair) && isPair(s.pair)) { change(s.pair); m.time = s.t; }
      unpack(m, s);
    }
    for (const p of m.players) if (p.nx !== undefined) {
      const far = Math.hypot(p.nx - p.x, p.nz - p.z) > 3, k = far ? 1 : 1 - Math.exp(-12 * dt);
      p.nx += p.vx * dt; p.nz += p.vz * dt; p.x += (p.nx - p.x) * k; p.z += (p.nz - p.z) * k;
    }
    ahead();
  }

  const isPair = (v) => Array.isArray(v) && v.length === 2 && v[0] !== v[1] && v.every((s) => roster[s]);

  const sport = {
    update(dt) {
      dt = Math.min(Math.max(dt || 0, 0), 0.1);
      if (watching) follow(dt); else if (cup) runCup(dt); else step(m, dt);
      for (const e of [...m.events]) if (e.id > seen) { seen = e.id; onEvent(e); }
      scene.render(dt);
    },
    input(playerId, msg, lagSec = 0) { if (!watching && msg?.t === 'racket') swing(m, playerId, { ...msg, aim: armOf(playerId)?.turn }, lagSec + (msg.ago ?? 0) / 1000); if (!watching && msg?.t === 'leap') leap(m, playerId, lagSec); },
    ...(watching && { near }),
    setConnected(playerId, on) { setConnected(m, playerId, on); },
    setHanded(playerId, handed) { for (const q of roster) if (q.id === playerId) q.handed = handed; const p = me(playerId); if (p) p.left = handed === 'left'; },
    setLate(playerId, s) { const p = me(playerId); if (p && s > 0.12) p.lag = Math.min(0.5, s); }, // the ball waits that much longer for them
    setView: scene.setView,
    hud() {
      const serving = serveWords(m);
      const info = sportId === 'tennis' ? `First to 2 games · ${m.serveNo > 1 ? 'second serve' : `game ${m.games[0] + m.games[1] + 1}`}` : `First to 7, win by 2${m.phase === 'rally' && m.shots > 6 ? ` · ${m.shots} hits` : ''}`;
      return {
        title: cup ? cup.match().name : `${SPORT[sportId].name}${m.doubles ? ' doubles' : ''}`, info: cup ? RULE : info,
        scores: [0, 1].map((t) => ({ name: teamName(m, t), color: color(t), text: cup && sportId === 'tennis' ? tennisPoints(m.score, t) : points(t), active: m.server % 2 === t, off: m.players.filter((p) => p.team === t).every((p) => p.human && p.bot) })),
        prompt: m.winner !== null ? endWords(m, !watching) : m.phase === 'rally' ? call() : m.phase === 'serve' ? serving.title + '. ' + serving.why : m.phase === 'point' ? m.message + '. ' + serving.title + '. ' + serving.why : m.message,
      };
    },
    phoneState(playerId) {
      const p = me(playerId), out = { yourTurn: false, detect: null, prompt: 'Watch the big screen', status: '', buttons: [] };
      if (!p) return out;
      out.handed = p.left ? 'left' : 'right';
      out.status = sportId === 'tennis' ? `${tennisPoints(m.score, p.team)} : ${tennisPoints(m.score, 1 - p.team)}${cup ? '' : ` · games ${m.games[p.team]} : ${m.games[1 - p.team]}`}` : `${points(p.team)} : ${points(1 - p.team)}`;
      if (m.phase === 'over') { out.prompt = m.winner === p.team ? 'You won!' : 'You lost this one'; return out; }
      out.detect = 'racket';
      if (sportId === 'badminton') out.leap = m.phase === 'rally';
      const serve = m.phase === 'serve' && m.server === p.seat, hit = m.phase === 'rally' && m.contact?.seat === p.seat;
      out.yourTurn = serve || hit;
      // Tells the phone which way the arm is about to move (js/motion.js, expect).
      const under = sportId === 'pickleball' || sportId === 'badminton';
      out.stroke = serve ? (sportId === 'tennis' ? 'over' : under ? 'under' : null) : hit && m.contact.high && sportId !== 'tabletennis' ? 'over' : null;
      out.side = hit && !m.contact.high ? (m.contact.fore ? 'fore' : 'back') : null;
      out.prompt = serve ? (sportId === 'tennis' ? 'Your serve: swing overhead when the ball is at the top' : under ? 'Your serve: swing up from below' : 'Your serve: a short swing')
        : hit ? (m.contact.high ? 'Overhead!' : m.contact.fore ? 'Forehand!' : 'Backhand!') : 'Get ready';
      if (m.winner === null && (m.phase === 'serve' || m.phase === 'point')) {
        const serving = serveWords(m, p.seat);
        if (!serve) out.prompt = serving.title;
        else if (sportId === 'tennis') out.prompt = 'Your serve: this whole game. Swing overhead at the top';
        out.status = out.status + ' · ' + serving.why;
      }
      return out;
    },
    stats: () => (watching ? null : statsOf(roster)),
    result() {
      if (m.phase !== 'over') return null;
      return { title: endWords(m, !watching), rows: [0, 1].map((t) => ({ name: teamName(m, t), text: sportId === 'tennis' ? many(m.games[t]) : `${m.score[t]} points`, winner: m.winner === t })) };
    },
    snapshot: () => (cup ? { ...pack(m), pair } : pack(m)),
    applySnapshot(s) {
      if (!watching || !s || (last && s.t === last.t)) return;
      s = { ...s, at: playout.stamp };
      if (last && s.t < last.t - 1) { queue = []; m.time = s.t - DELAY; m.eventId = seen = 0; } // the host started again
      if (!last) { if (cup && isPair(s.pair)) change(s.pair); m.time = s.t - DELAY; seen = m.eventId = s.ev.length ? s.ev.at(-1).id : 0; unpack(m, s); for (const p of m.players) { p.x = p.nx ?? p.x; p.z = p.nz ?? p.z; } }
      last = s; queue.push(s); if (queue.length > 60) queue.shift();
    },
    resize: scene.resize,
    dispose: scene.dispose,
    debug: m,
    view: scene, // replays (js/replay.js) draw through it
  };
  if (!cup) return sport;
  // Things are thrown from the stands and land beside the court, never on it.
  const c = SPORT[sportId], small = c.top > 0, edge = c.W2 / 2 + (small ? 0.75 : 0.45), wide = small ? 0.7 : 1.3, long = small ? 3.2 : c.L * 0.8;
  const beside = (u, v) => [(u < 0.5 ? -1 : 1) * (edge + ((u * 2) % 1) * wide), 0.02, (v - 0.5) * long];
  return withCup(sport, { cup, players, canvas, root: scene.root, size: small ? 0.55 : 1, land: beside, from: (u, v) => { const [x, , z] = beside(u, v); return [x + Math.sign(x) * (small ? 3 : 6), small ? 1.6 : 2.6, z * 0.8]; }, detect: 'racket', rule: RULE, sound, send, watching });
}
