// Track & Field: races, jumps and throws in one stadium. See docs/SPORTS.md and handoff/TRACK.md.
import { createTrack, EVENTS, MODES, show } from './track-core.js';
import { SITES } from './track-place.js';
import { createTrackScene } from './track-scene.js';
import { createShell } from './shell.js';
import { withWaiting } from '../cup-stage.js';

export const SPORTS = [{ id: 'track', name: 'Track & Field', controller: 'track', minPlayers: 1, maxPlayers: 8, modes: MODES.map((m) => ({ ...m })) }];

const THROWS = ['javelin', 'discus', 'shot'];
const KEY = 'pocket-track-best';
function readBests() { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}; } catch { return {}; } }
function saveBest(event, value) {
  try { const all = readBests(), old = all[event], field = EVENTS[event].field; if (old === undefined || (field ? value > old : value < old)) { all[event] = value; localStorage.setItem(KEY, JSON.stringify(all)); return old ?? null; } return old; } catch { return null; }
}

export function createSport({ mode, canvas, players, send = () => {}, toast = () => {}, sound, random = Math.random, watching = false }) {
  const g = createTrack({ mode, players, random });
  const view = createTrackScene(canvas, { players: g.players, cast: g.cast, mode: g.mode });
  const tone = (...a) => sound?.tone?.(...a), noise = (...a) => sound?.noise?.(...a);
  const slotOf = (p) => g.players.indexOf(p);
  const single = g.plan.length === 1;
  let saved = false;
  const shell = createShell({
    id: 'track', g, view, watching, send, toast, sound,
    plain: ['t', 'clock', 'aim', 'bar', 'at'], lists: ['men', 'marks', 'rows'],
    rows: { men: 12, marks: 6, rows: 4 },
    great: (kind) => kind === 'best',
    react(kind) {
      if (kind === 'gun') { noise(0.25, 900, 0.9); tone(1600, 0.25, { gain: 0.2 }); }
      if (kind === 'marks' || kind === 'set') tone(660, 0.12, { type: 'triangle', gain: 0.12 });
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
        return { name: f.event === 'relay' ? g.teams[i].name : g.cast[i].name, color: f.event === 'relay' ? g.teams[i].color : g.cast[i].color, text, active: race ? f.ph === 'race' : i === f.cur, off: m.person >= 0 && !f.on[m.person] };
      });
      let prompt = '';
      if (f.ph === 'intro') prompt = e.how;
      else if (f.ph === 'marks') prompt = 'On your marks...';
      else if (f.ph === 'set') prompt = 'Set... wait for the bang!';
      else if (f.ph === 'race' && f.event === 'relay') prompt = 'Pump your arm to run your leg!';
      else if (f.ph === 'race') prompt = f.event === 'hurdles' ? 'Pump to run. Flick up at each hurdle!' : 'Pump your arm to run!';
      else if (f.ph === 'field' && f.act === 1 && f.men.find((r) => r[0] === f.cur)[3] - SITES[f.event].z > (f.event === 'long' ? 7 : 6)) prompt = 'Pump your arm to run up';
      else if (f.ph === 'field') prompt = f.act === 0 ? (THROWS.includes(f.event) ? 'Throw when the arrow is green!' : 'Pump your arm to run up') : f.act === 1 ? (f.event === 'long' ? 'Flick up at the white board!' : 'Flick up in front of the bar!') : '';
      view.big?.({ title, time: race && f.clock > 0 ? `${f.clock.toFixed(f.ph === 'race' ? 1 : 2)}` : '', rows: scores.slice(0, 8).map(({ name, color, text }) => ({ name, color, text })) });
      return { title, info, scores, prompt };
    },
    phoneState(p) {
      const slot = slotOf(p), f = g.frame(), e = EVENTS[f.event], race = !e.field;
      const m = g.men[slot];
      const best = single && g.players.length >= 1 ? readBests()[g.plan[0]] : undefined;
      const status = [f.event === '400' && f.ph === 'race' && m.time === null ? 'Energy ' + Math.round(m.energy * 10) * 10 + '%' : '', f.of > 1 ? `${m.pts} pts` : '', best !== undefined ? `Your best ${show(g.plan[0], best)}` : ''].filter(Boolean).join(' · ');
      if (g.phase === 'over') return { prompt: 'Game over', status };
      if (f.event === 'relay') {
        const turn = g.relayTurn(slot);
        if (f.ph === 'intro') return { detect: 'track', prompt: e.how, status };
        if (turn === 'start') return { yourTurn: true, detect: 'track', prompt: 'Keep still until the bang!', status };
        if (turn === 'run' || turn === 'soon') return { yourTurn: true, detect: 'track', prompt: 'Your leg! Pump your arm', status };
        if (turn === 'wait') return { detect: 'track', prompt: 'Wait for your leg', status };
        if (turn === 'done') return { prompt: 'You finished!', status };
        return { prompt: 'Watch the big screen', status };
      }
      if (race) {
        if (f.ph === 'intro') return { detect: 'track', prompt: e.how, status };
        if (f.ph === 'marks' || f.ph === 'set') return { yourTurn: true, detect: 'track', prompt: 'Keep still until the bang!', status };
        if (f.ph === 'race' && m.time === null) return { yourTurn: true, detect: 'track', prompt: f.event === 'hurdles' ? 'Pump to run. Flick up at each hurdle!' : 'Pump your arm to run!', status };
        return { prompt: f.ph === 'race' ? 'You finished!' : 'Watch the big screen', status };
      }
      if (f.ph === 'field' && f.cur === slot) {
        let prompt = 'Your turn';
        if (f.act === 0) prompt = THROWS.includes(f.event) ? e.how : 'Pump your arm to run up';
        else if (f.act === 1 && m.z - SITES[f.event].z > (f.event === 'long' ? 7 : 6)) prompt = 'Pump your arm to run up';
        else if (f.act === 1) prompt = f.event === 'long' ? 'Flick up at the white board!' : 'Flick up in front of the bar!';
        else prompt = 'Watch where it went';
        return { yourTurn: f.act <= 1, detect: 'track', prompt, status };
      }
      return { prompt: f.ph === 'field' && f.cur >= 0 ? `${g.cast[f.cur].name} is up. Cheer!` : 'Watch the big screen', status };
    },
  });
  const s = SITES_SAFE();
  return withWaiting(shell, { players: g.players, canvas, sound, watching, root: view.stage.scene, size: 0.5, land: (u, v) => [s.x - 8 + u * 2, 1 + v * 1.5, s.z + 6], from: () => [s.x - 12, 1, s.z + 10] });
}
function SITES_SAFE() { return { x: 30.4, z: 9 }; }

export const replay = {
  on: (kind) => kind === 'encore', from: (kind) => kind === 'leap' || kind === 'throw', lead: 0.4, tail: 1.6, speed: () => 0.5,
};
