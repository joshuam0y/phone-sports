// Sand volleyball. See docs/SPORTS.md.
import { statsOf, MODES, RULES, createMatch, step, swing, leap, setConnected, tossing, worthReplay, pack, unpack, wordsFor, teamName, reading, LEAP } from './volley-core.js';
import { withRow } from './knack.js';
import { ofHere } from '../whose.js';
import { armOf } from '../arm-live.js';
import { playout } from '../playout.js';
import { createJumps, createSwings, over } from './court-near.js';
import { createVolleyScene } from './volley-scene.js';

export const SPORTS = [{ id: 'volleyball', name: 'Sand Volleyball', blurb: 'Bump, set, spike on the beach. First to 7.', controller: 'racket', minPlayers: 1, maxPlayers: 8, modes: MODES.map((m) => ({ ...m })) }];
/** The spike once more, slowly: see js/replay.js. */
export const replay = { state: true, on: (e) => Boolean(e.great), from: (e) => e.type === 'hit', lead: 0.6, tail: 0.6, speed: () => 0.6 };
const DELAY = 0.12; // a watching screen runs this far behind the newest snapshot of an older host; otherwise js/playout.js says how far
const wait = (s) => (s.at === null || playout.time === null ? DELAY : Math.max(-0.25, (s.at - playout.time) / 1000));

export function createSport({ mode = 'normal', canvas, players, send = () => {}, toast = () => {}, sound, random = Math.random, watching = false, here = () => null, lead = () => 0, court = 'home' }) {
  const m = createMatch({ mode, players, random }), scene = createVolleyScene(canvas, m, here, court), tone = (...a) => sound?.tone?.(...a), noise = (...a) => sound?.noise?.(...a);
  const view = { render: (dt) => scene.render(dt), event: (e) => scene.event(e) }; // js/replay.js listens in here
  let seen = 0, last = null, queue = []; scene.resize();
  const me = (id) => m.players.find((p) => p.human && p.id === id), people = m.players.filter((p) => p.human);
  const color = (t) => (m.players.find((p) => p.team === t && p.human) ?? m.players.find((p) => p.team === t)).color;
  const HIT = {
    bump: () => tone(210, 0.1, { to: 130, gain: 0.34 }), set: () => tone(420, 0.09, { to: 520, gain: 0.2 }), over: () => tone(260, 0.1, { to: 170, gain: 0.3 }), serve: () => { tone(240, 0.12, { to: 120, gain: 0.36 }); noise(0.05, 900, 0.4); },
    spike: () => { noise(0.18, 700, 0.8); tone(190, 0.16, { to: 70, gain: 0.45 }); }, block: () => { noise(0.14, 500, 0.8); tone(150, 0.18, { type: 'square', to: 80, gain: 0.12 }); },
  };
  const ending = () => `${teamName(m, m.winner)} ${people.filter((p) => p.team === m.winner).length === 1 || !people.some((p) => p.team === m.winner) ? 'wins' : 'win'}!`;
  function onEvent(e) {
    view.event(worthReplay(m, e) ? { ...e, great: true } : e);
    if (e.type === 'hit') { HIT[e.kind]?.(); if (e.step === 'hard') { noise(0.24, 420, 1); tone(120, 0.26, { to: 45, gain: 0.5 }); } }
    if (e.type === 'hit' && e.row) tone(660 * 1.122 ** Math.min(e.row, 8), 0.16, { gain: 0.1, delay: 0.04 }); // higher with every one in a row
    if (e.type === 'net') noise(0.14, 420, 0.5);
    if (e.type === 'sand') noise(0.2, 380, 0.55);
    if (e.type === 'whiff') noise(0.16, 900, 0.18);
    if (e.type === 'feel' && !watching) send(e.id2, { t: 'feel', kind: e.kind, ...(e.say && { say: withRow(e.say, e.row), row: e.row }) });
    if (e.type === 'point') {
      const loud = Math.min(1, 0.4 + e.hits * 0.05), lost = !people.some((p) => p.team === e.team); noise(1.1, 1500, 0.28 * loud); noise(0.7, 2600, 0.18 * loud);
      if (e.over) (lost ? [523, 440, 349] : [523, 659, 784, 1047]).forEach((f, i) => tone(f, 0.35, { type: 'triangle', gain: 0.2, delay: i * 0.12 }));
      toast(e.over ? ending() : `${e.reason}  ${m.score[0]} : ${m.score[1]}`, e.over ? 2600 : 1600);
      if (!watching) for (const p of people) if (!p.bot) send(p.id, { t: 'feel', kind: p.team === e.team ? 'good' : 'bad' });
    }
  }
  // On a friend's computer: the people who stand at it swing and jump at once, see court-near.js.
  const jumps = createJumps({ air: LEAP.air, back: 0.1 }), swings = createSwings();
  function near(pid, msg) {
    const p = me(pid), late = lead(pid), now = m.time, k = m.contact; if (!late || !p || p.bot) return;
    if (msg.t === 'leap' && msg.soft) return; // only the host knows whether a gentle lift counts
    if (msg.t === 'leap' && !(m.phase === 'rally' && k?.seat === p.seat && k.kind !== 'spike')) { if ((m.phase === 'rally' || (m.phase === 'serve' && m.server === p.seat && now - m.phaseAt >= 0.5)) && !jumps.busy(pid, now)) jumps.tell(pid, now, late); return; }
    if ((msg.t !== 'racket' && msg.t !== 'leap') || swings.busy(pid, now)) return;
    const what = reading(m, p, msg, now); if (what !== 'hit' && what !== 'serve') return;
    swings.tell(pid, now, { way: what === 'hit' ? Math.max(late, k.t - now) : late, host: { t: p.actAt }, more: { kind: what === 'serve' ? 'serve' : k.dive ? 'dive' : k.kind } });
  }
  function ahead() { for (const p of m.players) if (p.human && !p.bot && (p.over || lead(p.id))) { const a = swings.at(p.id, { t: p.actAt, at: p.actAt }, m.time); p.near = a.near === undefined ? null : a; over(p, 'leapAt', (h) => jumps.at(p.id, h, m.time)); } }
  function follow(dt) {
    if (!last) return;
    const gap = last.t - wait(last) - m.time; m.time += Math.abs(gap) > 0.6 ? gap : Math.max(0, dt + gap * Math.min(1, dt * 3));
    while (queue.length && queue[0].t <= m.time) unpack(m, queue.shift());
    for (const p of m.players) if (p.nx !== undefined) { const k = Math.hypot(p.nx - p.x, p.nz - p.z) > 3 ? 1 : 1 - Math.exp(-12 * dt); p.nx += p.vx * dt; p.nz += p.vz * dt; p.x += (p.nx - p.x) * k; p.z += (p.nz - p.z) * k; }
    ahead();
  }
  return {
    view,
    update(dt) {
      dt = Math.min(Math.max(dt || 0, 0), 0.1); if (watching) follow(dt); else { step(m, dt); m.tossed = tossing(m, armOf(m.players[m.server].id)); }
      for (const e of [...m.events]) if (e.id > seen) { seen = e.id; onEvent(e); }
      view.render(dt);
    },
    input(id, msg, lagSec = 0) { if (watching) return; if (msg?.t === 'racket') swing(m, id, { ...msg, aim: armOf(id)?.turn }, lagSec + (msg.ago ?? 0) / 1000); else if (msg?.t === 'leap') leap(m, id, lagSec, armOf(id)?.turn, msg.soft); },
    ...(watching && { near }),
    setConnected(id, on) { setConnected(m, id, on); },
    setLate(id, s) { const p = me(id); if (p) p.late = Math.min(0.5, Math.max(0, s)); }, // the ball waits that much longer for them
    setHanded(id, handed) { const p = me(id); if (p) p.left = handed === 'left'; },
    hud() {
      // One instruction at a time: the person whose ball it is, or the one at the net.
      const k = m.contact, at = here(), seatOf = (q) => Number(q.id.slice(1)), awake = [m.phase === 'serve' ? m.players[m.server] : k?.reach ? m.players[k.seat] : null, m.phase === 'rally' ? m.players[m.blocker] : null].filter((q) => q?.human && !q.bot);
      const p = ofHere(awake, at, seatOf)[0] ?? null, words = p ? wordsFor(m, p) : '', several = ofHere(people, at, seatOf).length > 1; // never the words for a friend at another screen
      return {
        title: 'Sand Volleyball', info: `${m.together ? `${{ easy: 'Easy', normal: 'Normal', hard: 'Hard' }[m.mode] ?? 'Normal'} · ` : ''}${m.size} on ${m.size}, first to ${RULES.target}${m.phase === 'rally' && m.hits > 6 ? ` · ${m.hits} hits` : ''}`,
        scores: [0, 1].map((t) => ({ name: teamName(m, t), color: color(t), text: String(m.score[t]), active: m.players[m.server].team === t, off: m.players.filter((q) => q.team === t).every((q) => q.human && q.bot) })),
        prompt: m.winner !== null ? ending() : m.phase === 'point' ? m.message : p ? (several ? `${p.name}: ${words}` : words) : m.phase === 'serve' ? `${m.players[m.server].name} serves` : '',
      };
    },
    phoneState(id) {
      const p = me(id), out = { yourTurn: false, detect: null, prompt: 'Watch the big screen', status: '', buttons: [] }; if (!p) return out;
      out.handed = p.left ? 'left' : 'right'; out.status = `${m.score[p.team]} : ${m.score[1 - p.team]}`;
      if (m.phase === 'over') { out.prompt = m.winner === p.team ? 'You won!' : 'You lost this one'; return out; }
      const k = m.contact?.seat === p.seat && m.contact.reach ? m.contact : null;
      out.detect = 'racket'; const serves = m.phase === 'serve' && m.server === p.seat; out.leap = m.phase === 'rally' || serves; out.yourTurn = Boolean(k) || serves;
      out.stroke = k ? (k.kind === 'spike' ? 'over' : 'under') : serves ? 'serve' : m.phase === 'rally' && m.blocker === p.seat ? 'over' : null; out.prompt = wordsFor(m, p); return out;
    },
    stats: () => (watching ? null : statsOf(m)),
    result: () => (m.phase !== 'over' ? null : { title: ending(), rows: [0, 1].map((t) => ({ name: teamName(m, t), text: `${m.score[t]} points`, winner: m.winner === t })) }),
    snapshot: () => pack(m),
    applySnapshot(s) {
      if (!watching || !s || (last && s.t === last.t)) return;
      s = { ...s, at: playout.stamp };
      if (last && s.t < last.t - 1) { queue = []; m.time = s.t - DELAY; m.eventId = seen = 0; } // the host started again
      if (!last) { m.time = s.t - DELAY; seen = m.eventId = s.ev.length ? s.ev.at(-1).id : 0; unpack(m, s); for (const p of m.players) { p.x = p.nx ?? p.x; p.z = p.nz ?? p.z; } }
      last = s; queue.push(s); if (queue.length > 60) queue.shift();
    },
    resize: scene.resize, dispose: scene.dispose, debug: m,
  };
}
