// Archery: one target, or three further and further away. See docs/SPORTS.md.
import { createArchery, MODES } from './archery-core.js';
import { createArcheryScene } from './archery-scene.js';
import { createShell } from './shell.js';
import { yards } from '../units.js';

export const SPORTS = [{ id: 'archery', name: 'Archery', controller: 'bow', minPlayers: 1, maxPlayers: 8, modes: MODES.map((m) => ({ ...m })) }];
const windy = (v) => (Math.abs(v) < 0.3 ? 'No wind' : `${Math.abs(v) < 1.5 ? 'Light wind' : Math.abs(v) < 3.5 ? 'Wind' : 'Strong wind'} ${v < 0 ? '←' : '→'}`);

export function createSport({ mode, canvas, players, send = () => {}, toast = () => {}, sound, random = Math.random, watching = false, started, game }) {
  const g = game ?? createArchery({ mode, players, random, started }), view = createArcheryScene(canvas, { players: g.players });
  const tone = (...a) => sound?.tone?.(...a), noise = (...a) => sound?.noise?.(...a);
  return createShell({
    id: 'archery', g, view, watching, send, toast, sound, plain: ['t', 'aim', 'arrow'], rows: { stuck: 4 }, loose: { aim: 4, arrow: 3, last: 3 },
    great: (kind, words, who, f) => kind === 'big' && f.last?.[2] === 10,
    react(kind) {
      if (kind === 'draw') tone(140, 0.5, { type: 'triangle', to: 210, gain: 0.1 });
      if (kind === 'loose') { tone(330, 0.18, { type: 'triangle', to: 140, gain: 0.3 }); noise(0.35, 1500, 0.35); }
      if (kind === 'stick' || kind === 'big') { tone(140, 0.12, { type: 'triangle', to: 70, gain: 0.45 }); noise(0.07, 1100, 0.7); }
      if (kind === 'miss') { noise(0.18, 420, 0.5); tone(260, 0.3, { type: 'triangle', to: 170, gain: 0.14 }); }
      if (kind === 'big' || kind === 'over') [587, 740, 880, 1175].slice(0, kind === 'big' ? 3 : 4).forEach((f, i) => tone(f, 0.28, { type: 'triangle', gain: 0.18, delay: 0.08 + i * 0.09 }));
    },
    hud: (f) => ({
      title: `Arrow ${Math.min(g.total, f.shot[f.turn] + (f.ph === 'intro' || f.ph === 'ready' ? 1 : 0))} of ${g.total}`, info: `${yards(f.far)} yards · ${windy(f.wind)}`,
      scores: g.players.map((p, i) => ({ name: p.name, color: p.color, text: String(f.score[i]), active: i === f.turn, off: !f.on[i], done: f.shot[i] >= g.total })),
      to: f.turn, away: f.ph === 'ready' ? `${g.players[f.turn]?.name} is shooting` : '',
      prompt: f.ph !== 'ready' ? '' : !f.aim ? 'Hold the button to draw the bow' : f.aim[2] < 1 ? 'Keep holding' : Math.abs(f.wind) >= 1.5 ? `Aim a little ${f.wind > 0 ? 'left' : 'right'}, then let go` : 'Steady, then let go',
    }),
    phoneState(p) {
      const mine = p === g.current, status = `${p.score} points · ${windy(g.wind)}`;
      if (!mine) return { prompt: `${g.current.name} is shooting`, status };
      const ready = g.phase === 'ready';
      return { yourTurn: ready, detect: 'bow', status, prompt: ready ? 'Hold, tilt to aim, let go' : g.phase === 'intro' ? 'You are up' : g.phase === 'land' ? g.note : 'Flying' };
    },
  });
}

/** A ten: the arrow comes in, seen from beside the target. */
export const replay = {
  on: (kind) => kind === 'encore', from: (kind) => kind === 'loose', lead: 0.3, tail: 1.6, speed: (s) => (s < 0 ? 0.5 : 0.45),
  camera: (f, s) => (s < 0.25 ? { eye: [1.5, 1.6, -2.2], look: [0, 1.4, 0], fov: 42 } : { eye: [1.7, 1.55, -f.far + 2.3], look: [0, 1.32, -f.far + 0.3], fov: 46, cut: s < 0.32 }),
};
