// Tennis, pickleball, badminton and table tennis: one engine, four sports. See docs/SPORTS.md.
import { SPORT, RALLY_MODES, createMatch, step, swing, setConnected, pack, unpack, teamName, tennisPoints, peopleTeam, pointCall, endWords } from './rally-core.js';
import { createRallyScene } from './rally-scene.js';

const BLURB = {
  tennis: 'Big swings by the sea. First to 2 games.',
  pickleball: 'Paddles in the park. Mind the kitchen! First to 7.',
  badminton: 'Smash the shuttle in the big hall. First to 7.',
  tabletennis: 'Quick hands on the rooftop. First to 7.',
};
export const SPORTS = Object.keys(SPORT).map((id) => ({ id, name: SPORT[id].name, blurb: BLURB[id], controller: 'racket', minPlayers: 1, maxPlayers: 4, modes: RALLY_MODES.map((m) => ({ ...m })) }));

const DELAY = 0.12; // a watching screen runs this far behind the newest snapshot

/** Beyond the contract: `view` 0 | 1 | 'split' picks the end a screen looks from (default: where the people are). */
export function createSport({ sportId, mode = 'normal', canvas, players, send = () => {}, toast = () => {}, sound, random = Math.random, watching = false, view = null }) {
  const m = createMatch({ sportId, mode, players, random }), scene = createRallyScene(canvas, m, { view });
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
    if (e.type === 'hit') { HIT[sportId](e.q); if (e.kind === 'smash') noise(0.22, 700, 0.5); if (e.label === 'Perfect!') tone(1320, 0.14, { gain: 0.08, delay: 0.03 }); }
    if (e.type === 'bounce') { if (sportId === 'tabletennis') tone(1950, 0.03, { type: 'triangle', to: 1700, gain: 0.22 }); else if (sportId === 'badminton') noise(0.05, 500, 0.3); else tone(sportId === 'tennis' ? 190 : 420, 0.07, { to: 90, gain: 0.2 }); }
    if (e.type === 'net' || e.type === 'cord') noise(0.12, 420, 0.5);
    if (e.type === 'whiff') noise(0.16, 900, 0.18);
    if (e.type === 'feel' && !watching) send(e.id2, { t: 'feel', kind: e.kind });
    if (e.type === 'fault' || e.type === 'let') { toast(e.type === 'let' ? 'Let! Serve again' : 'Fault! Second serve', 1100); tone(300, 0.2, { type: 'square', gain: 0.05, to: 220 }); }
    if (e.type === 'point') {
      const loud = Math.min(1, 0.4 + e.shots * 0.05);
      noise(1.1, 1500, 0.28 * loud); noise(0.7, 2600, 0.18 * loud);
      const mine = peopleTeam(m), lost = mine !== null && mine !== e.team;
      if (e.over) (lost ? [523, 440, 349] : [523, 659, 784, 1047]).forEach((f, i) => tone(f, 0.35, { type: 'triangle', gain: 0.2, delay: i * 0.12 }));
      const why = pointCall(m, e.team, e.reason);
      toast(e.over ? endWords(m, !watching) : `${why}  ${e.text}`, e.over ? 2600 : 1700);
      if (!watching) for (const p of m.players) if (p.human && !p.bot) send(p.id, { t: 'feel', kind: p.team === e.team ? 'good' : 'bad' });
    }
  }
  const me = (id) => m.players.find((p) => p.human && p.id === id);
  const color = (t) => (m.players.find((p) => p.team === t && p.human) || m.players.find((p) => p.team === t)).color;
  const points = (t) => (sportId === 'tennis' ? `${m.games[t]} games · ${tennisPoints(m.score, t)}` : String(m.score[t]));

  /** Which side to get ready on, for the person the ball is coming to. */
  function call() {
    const k = m.contact, p = k && m.players[k.seat];
    if (!p?.human || p.bot) return '';
    const words = k.high ? 'Overhead!' : k.fore ? 'Forehand!' : 'Backhand!';
    return m.players.filter((q) => q.human).length > 1 ? `${p.name}: ${words}` : words;
  }

  /** Watching: apply buffered snapshots as the slightly delayed clock reaches them. */
  function follow(dt) {
    if (!last) return;
    const aim = last.t - DELAY, gap = aim - m.time;
    m.time += Math.abs(gap) > 0.6 ? gap : Math.max(0, dt + gap * Math.min(1, dt * 3));
    while (queue.length && queue[0].t <= m.time) unpack(m, queue.shift());
    for (const p of m.players) if (p.nx !== undefined) {
      const far = Math.hypot(p.nx - p.x, p.nz - p.z) > 3, k = far ? 1 : 1 - Math.exp(-12 * dt);
      p.nx += p.vx * dt; p.nz += p.vz * dt; p.x += (p.nx - p.x) * k; p.z += (p.nz - p.z) * k;
    }
  }

  return {
    update(dt) {
      dt = Math.min(Math.max(dt || 0, 0), 0.1);
      if (watching) follow(dt); else step(m, dt);
      for (const e of [...m.events]) if (e.id > seen) { seen = e.id; onEvent(e); }
      scene.render(dt);
    },
    input(playerId, msg, lagSec = 0) { if (!watching && msg?.t === 'racket') swing(m, playerId, msg, lagSec); },
    setConnected(playerId, on) { setConnected(m, playerId, on); },
    setHanded(playerId, handed) { const p = me(playerId); if (p) p.left = handed === 'left'; },
    setView: scene.setView,
    hud() {
      const s = m.players[m.server];
      const info = sportId === 'tennis' ? `First to 2 games · ${m.serveNo > 1 ? 'second serve' : `game ${m.games[0] + m.games[1] + 1}`}` : `First to 7, win by 2${m.phase === 'rally' && m.shots > 6 ? ` · ${m.shots} hits` : ''}`;
      return {
        title: `${SPORT[sportId].name}${m.doubles ? ' doubles' : ''}`, info,
        scores: [0, 1].map((t) => ({ name: teamName(m, t), color: color(t), text: points(t), active: m.server % 2 === t, off: m.players.filter((p) => p.team === t).every((p) => p.human && p.bot) })),
        prompt: m.phase === 'serve' ? `${s.name} to serve` : m.phase === 'rally' ? call() : m.winner !== null ? endWords(m, !watching) : m.message,
      };
    },
    phoneState(playerId) {
      const p = me(playerId), out = { yourTurn: false, detect: null, prompt: 'Watch the big screen', status: '', buttons: [] };
      if (!p) return out;
      out.handed = p.left ? 'left' : 'right';
      out.status = `${points(p.team)} : ${points(1 - p.team)}`;
      if (m.phase === 'over') { out.prompt = m.winner === p.team ? 'You won!' : 'You lost this one'; return out; }
      out.detect = 'racket';
      const serve = m.phase === 'serve' && m.server === p.seat, hit = m.phase === 'rally' && m.contact?.seat === p.seat;
      out.yourTurn = serve || hit;
      // Tells the phone which way the arm is about to move (js/motion.js, expect).
      const under = sportId === 'pickleball' || sportId === 'badminton';
      out.stroke = serve ? (sportId === 'tennis' ? 'over' : under ? 'under' : null) : hit && m.contact.high && sportId !== 'tabletennis' ? 'over' : null;
      out.side = hit && !m.contact.high ? (m.contact.fore ? 'fore' : 'back') : null;
      out.prompt = serve ? (sportId === 'tennis' ? 'Your serve: swing overhead when the ball is at the top' : under ? 'Your serve: swing up from below' : 'Your serve: a short swing')
        : hit ? (m.contact.high ? 'Overhead!' : m.contact.fore ? 'Forehand!' : 'Backhand!') : 'Get ready';
      return out;
    },
    result() {
      if (m.phase !== 'over') return null;
      return { title: endWords(m, !watching), rows: [0, 1].map((t) => ({ name: teamName(m, t), text: sportId === 'tennis' ? `${m.games[t]} games` : `${m.score[t]} points`, winner: m.winner === t })) };
    },
    snapshot: () => pack(m),
    applySnapshot(s) {
      if (!watching || !s || (last && s.t === last.t)) return;
      if (last && s.t < last.t - 1) { queue = []; m.time = s.t - DELAY; m.eventId = seen = 0; } // the host started again
      if (!last) { m.time = s.t - DELAY; seen = m.eventId = s.ev.length ? s.ev.at(-1).id : 0; unpack(m, s); for (const p of m.players) { p.x = p.nx ?? p.x; p.z = p.nz ?? p.z; } }
      last = s; queue.push(s); if (queue.length > 60) queue.shift();
    },
    resize: scene.resize,
    dispose: scene.dispose,
    debug: m,
    view: scene, // replays (js/replay.js) draw through it
  };
}
