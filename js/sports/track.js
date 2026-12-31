// Track & Field: races, jumps and throws in one stadium. See docs/SPORTS.md and handoff/TRACK.md.
import { createTrack, EVENTS, MODES, show } from './track-core.js';
import { callFor, GO_TIME } from './track-events.js';
import { SITES } from './track-place.js';
import { createTrackScene } from './track-scene.js';
import { createShell } from './shell.js';
import { withWaiting } from '../cup-stage.js';

export const SPORTS = [{ id: 'track', name: 'Track & Field', controller: 'track', minPlayers: 1, maxPlayers: 8, modes: MODES.map((m) => ({ ...m })) }];

const words = ([big, how]) => `${big}${/[!.]$/.test(big) ? '' : '.'} ${how}`; // for the phone
const KEY = 'pocket-track-best';
function readBests() { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}; } catch { return {}; } }
function saveBest(event, value) {
  try { const all = readBests(), old = all[event], field = EVENTS[event].field; if (old === undefined || (field ? value > old : value < old)) { all[event] = value; localStorage.setItem(KEY, JSON.stringify(all)); return old ?? null; } return old; } catch { return null; }
}

export function createSport({ mode, canvas, players, send = () => {}, toast = () => {}, sound, random = Math.random, watching = false, here = () => null, lining = () => false }) {
  const g = createTrack({ mode, players, random });
  g.busy = lining;
  const view = createTrackScene(canvas, { players: g.players, cast: g.cast, mode: g.mode });
  const tone = (...a) => sound?.tone?.(...a), noise = (...a) => sound?.noise?.(...a);
  const slotOf = (p) => g.players.indexOf(p);
  const single = g.plan.length === 1;
  let saved = false;
  // A friend's computer shows everything a moment later. Its people get their GO! and JUMP! on the phone when their own screen has it.
  const seen = new Map(), waiting = [];
  const tell = (slot, msg) => { const p = g.players[slot]; if (!p || watching) return; const late = seen.get(p.id) ?? 0; if (late > 0.03) waiting.push([late, p.id, msg]); else send(p.id, msg); };
  const starters = () => (g.mode === 'relay' ? g.teams.map((tm) => tm.legs[0]).filter((k) => k >= 0) : g.players.map((_, i) => i));
  /** Whose moment this screen calls out: with more than one runner at it everybody watches their own ring. */
  const mineOf = (f) => { const at = here(), all = f.cues.map((_, i) => i).filter((i) => f.on[i] && (!at || at.has(i))); return all.length === 1 ? all[0] : -1; };
  const shell = createShell({
    id: 'track', g, view, watching, send, toast, sound,
    plain: ['t', 'clock', 'aim', 'air', 'at'], lists: ['men', 'marks', 'rows'],
    rows: { men: 12, marks: 6, rows: 4 },
    great: (kind) => kind === 'best',
    tick(f, dt) { for (let i = waiting.length; i--;) if ((waiting[i][0] -= dt) <= 0) { send(waiting[i][1], waiting[i][2]); waiting.splice(i, 1); } },
    react(kind, text, who) {
      if (kind === 'gun') { sound?.event?.('pistol'); for (const k of starters()) tell(k, { t: 'feel', kind: 'go' }); }
      if (kind === 'false') for (const k of starters()) tell(k, { t: 'feel', kind: 'warn' });
      if (kind === 'now') { tell(who, { t: 'feel', kind: 'jump' }); const f = g.frame(); if (EVENTS[g.event].field || mineOf(f) === who) tone(880, 0.12, { type: 'triangle', to: 1320, gain: 0.26 }); }
      if (kind === 'marks' || kind === 'set') tone(kind === 'set' ? 660 : 495, 0.12, { type: 'triangle', gain: 0.12 });
      if (kind === 'beat') tone(440, 0.12, { type: 'triangle', gain: 0.25 });
      if (kind === 'push') tone(880, 0.22, { type: 'triangle', gain: 0.32 });
      if (kind === 'false') tone(300, 0.3, { type: 'square', gain: 0.1 });
      if (kind === 'fall' || kind === 'bar') noise(0.2, 500, 0.5);
      if (kind === 'thud' || kind === 'land') { tone(120, 0.12, { type: 'triangle', to: 60, gain: 0.35 }); noise(0.12, 700, 0.4); }
      if (kind === 'finish') tone(880, 0.1, { type: 'triangle', gain: 0.12 });
      if (kind === 'over') [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.32, { type: 'triangle', gain: 0.2, delay: i * 0.1 }));
      if (kind === 'over' && !watching && !saved && single) {
        saved = true;
        const v = g.soloScore();
        if (g.players.length === 1 && v) saveBest(g.plan[0], v);
      }
    },
    hud(f) {
      const e = EVENTS[f.event], race = !e.field;
      const title = `${e.name}${f.of > 1 ? ` · ${f.no} of ${f.of}` : ''}`;
      let info = `World record ${show(f.event, f.rec)}`;
      if (race && (f.ph === 'race' || f.ph === 'board')) info = `${f.clock.toFixed(2)} s · ${info}`;
      if (f.event === '400' && f.ph === 'race') info = 'Energy left · ' + info;
      const scores = g.men.map((m, i) => {
        const row = f.rows.find((r) => r[0] === i);
        const pts = m.pts;
        let text = f.of > 1 ? `${pts} pts` : row ? (row[2] < 0 ? '-' : show(f.event, row[2])) : '';
        if (race && f.ph === 'race') text = m.time !== null ? `${m.time.toFixed(2)} s` : '';
        if (f.event === '400' && f.ph === 'race' && m.time === null) {
          const energy = Math.max(0, Math.min(1, f.men.find((r) => r[0] === i)?.[10] ?? m.energy));
          text = Math.round(energy * 100) + '%';
        }
        return { name: f.event === 'relay' ? g.teams[i].name : g.cast[i].name, color: f.event === 'relay' ? g.teams[i].color : g.cast[i].color, text, active: race ? f.ph === 'race' : i === f.cur, off: m.person >= 0 && !f.on[m.person], done: m.person < 0 }; // computers never have a turn
      });
      let prompt = '';
      if (f.ph === 'intro') prompt = e.how;
      const row = f.men.find((r) => r[0] === f.cur) ?? [], only = mineOf(f), mine = race ? f.cues[only] ?? -1 : f.cues.find((c) => c >= 0) ?? -1;
      const call = f.ph === 'intro' ? null : callFor(f.event, { ph: f.ph, act: f.act, at: f.at, cue: mine, gap: row[3] - SITES[f.event]?.z, dir: row[4], spin: row[5], clock: f.clock });
      if (f.event === 'hurdles' && only < 0 && call?.[0] === 'RUN!') call[1] = 'Flick up when your ring turns green';
      if (f.ph === 'field' && f.event === 'high' && f.act <= 1) prompt = `The bar is at ${show('high', f.bar)}`;
      view.big?.({ title, time: race && f.clock > 0 ? `${f.clock.toFixed(f.ph === 'race' ? 1 : 2)}` : '', rows: scores.slice(0, 8).map(({ name, color, text }) => ({ name, color, text })) });
      const turn = !race && f.ph === 'field' ? g.men[f.cur]?.person ?? -1 : null; // one at a time: the others only see whose turn it is
      return { title, info, scores, prompt, call, to: turn, away: turn === null || turn < 0 ? prompt : `${g.cast[f.cur].name}'s turn`.replace("'", '\u2019') };
    },
    phoneState(p) {
      const slot = slotOf(p), f = g.frame(), e = EVENTS[f.event], race = !e.field;
      const m = g.men[slot];
      const best = single && g.players.length >= 1 ? readBests()[g.plan[0]] : undefined;
      const status = [f.event === '400' && f.ph === 'race' && m.time === null ? 'Energy ' + Math.round(m.energy * 10) * 10 + '%' : '', f.of > 1 ? `${m.pts} points` : '', best !== undefined ? `Your best ${show(g.plan[0], best)}` : ''].filter(Boolean).join(' · ');
      if (g.phase === 'over') return { prompt: 'Game over', status };
      if (f.event === 'relay') {
        const turn = g.relayTurn(slot);
        if (f.ph === 'intro') return { detect: 'track', prompt: e.how, status };
        if (turn === 'start' || (turn === 'run' && f.clock < GO_TIME)) return { yourTurn: true, detect: 'track', prompt: words(callFor(f.event, f)), status };
        if (turn === 'run' || turn === 'soon') return { yourTurn: true, detect: 'track', prompt: 'Your leg! Pump your arm', status };
        if (turn === 'wait') return { detect: 'track', prompt: 'Wait for your leg', status };
        if (turn === 'done') return { prompt: 'You finished!', status };
        return { prompt: 'Watch the big screen', status };
      }
      if (race) {
        if (f.ph === 'intro') return { detect: 'track', prompt: e.how, status };
        if (f.ph === 'marks' || f.ph === 'set' || f.ph === 'again') return { yourTurn: true, detect: 'track', prompt: words(callFor(f.event, f)), status };
        if (f.ph === 'race' && m.time === null) return { yourTurn: true, detect: 'track', prompt: words(callFor(f.event, { ph: 'race', cue: f.cues[slot], clock: f.clock })), status };
        return { prompt: f.ph === 'race' ? 'You finished!' : 'Watch the big screen', status };
      }
      if (f.ph === 'field' && f.cur === slot) {
        const prompt = f.act > 1 ? 'Watch where it went' : words(callFor(f.event, { ph: 'field', act: f.act, at: f.at, cue: f.cues[slot], gap: m.z - SITES[f.event].z, dir: m.dir, spin: m.v }));
        return { yourTurn: f.act <= 1, detect: 'track', prompt, status };
      }
      return { prompt: f.ph === 'field' && f.cur >= 0 ? `${g.cast[f.cur].name} is up. Cheer!` : 'Watch the big screen', status };
    },
  });
  // both: the way from the phone and the age of the picture together. The way to the phone passes by itself.
  shell.setLate = (id, both, picture = 0) => { seen.set(id, Math.min(0.6, Math.max(0, picture - Math.max(0, both - picture)) || 0)); };
  const s = SITES_SAFE();
  return withWaiting(shell, { players: g.players, canvas, sound, watching, root: view.stage.scene, size: 0.5, land: (u, v) => [s.x - 8 + u * 2, 1 + v * 1.5, s.z + 6], from: () => [s.x - 12, 1, s.z + 10] });
}
function SITES_SAFE() { return { x: 30.4, z: 9 }; }

export const replay = {
  on: (kind) => kind === 'encore', from: (kind) => kind === 'leap' || kind === 'throw', lead: 0.4, tail: 1.6, speed: () => 0.5,
};
