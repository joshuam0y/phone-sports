// Darts: party targets, a quick high score, or 301. See docs/SPORTS.md.
import { createDarts, MODES, PARTY, scoreAt, strike } from './darts-core.js';
import { createDartsScene } from './darts-scene.js';
import { createShell } from './shell.js';
import { withWaiting } from '../cup-stage.js';

export const SPORTS = [{ id: 'darts', name: 'Darts', controller: 'dart', minPlayers: 1, maxPlayers: 8, modes: MODES.map((m) => ({ ...m })) }];

export function createSport({ mode, canvas, players, send = () => {}, toast = () => {}, sound, random = Math.random, watching = false, started, game }) {
  const g = game ?? createDarts({ mode, players, random, started }), view = createDartsScene(canvas, { players: g.players, mode: g.mode, from: g.from });
  const tone = (...a) => sound?.tone?.(...a), noise = (...a) => sound?.noise?.(...a), down = g.mode === '301', party = g.mode === 'party';
  /** What a flick would hit now. */
  const under = (f) => { if (!f.aim) return ''; if (party) { const s = strike(f.goal, ...f.aim); return s ? `${s.points} points` : ''; } const s = scoreAt(...f.aim); return s.points ? `${s.text}${s.n === f.lucky ? ', double' : ''}` : ''; };
  const sport = createShell({
    id: 'darts', g, view, watching, send, toast, sound, plain: ['t', 'aim'], lists: ['goal'], rows: { stuck: 4, goal: 6 }, loose: { aim: 2, dart: 2 },
    great: (kind) => !party && (kind === 'ton' || kind === 'out'),
    react(kind) {
      if (kind === 'throw') noise(0.14, 1700, 0.25);
      if (kind === 'stick' || kind === 'big' || kind === 'out' || kind === 'bust') { tone(190, 0.08, { type: 'triangle', to: 90, gain: 0.4 }); noise(0.05, 2400, 0.5); }
      if (party && (kind === 'stick' || kind === 'big')) { noise(0.06, 3200, 0.8); tone(720, 0.09, { type: 'triangle', to: 1180, gain: 0.25, delay: 0.03 }); }
      if (kind === 'off') { tone(150, 0.12, { type: 'triangle', to: 80, gain: 0.3 }); tone(900, 0.05, { gain: 0.08, delay: 0.12 }); }
      if (kind === 'bust') tone(240, 0.4, { type: 'triangle', to: 130, gain: 0.2, delay: 0.1 });
      if (['big', 'out', 'ton', 'over'].includes(kind)) [659, 784, 988, 1319].slice(0, kind === 'big' ? 3 : 4).forEach((f, i) => tone(f, 0.26, { type: 'triangle', gain: 0.18, delay: 0.08 + i * 0.09 }));
    },
    hud: (f) => ({
      title: `${down ? `${g.from} · ` : ''}Round ${f.round} of ${g.rounds}`, info: [party ? PARTY[f.stage]?.name ?? '' : f.lucky ? `Lucky ${f.lucky}: double` : down && !f.stuck.length ? 'First to zero wins' : '', f.stuck.length ? `${party || f.lucky ? 't' : 'T'}his turn ${f.taken}` : ''].filter(Boolean).join(' · '),
      scores: g.players.map((p, i) => ({ name: p.name, color: p.color, text: String(f.score[i]), active: i === f.turn, off: !f.on[i], done: f.round >= g.rounds && i <= f.turn })),
      to: f.turn, away: f.ph === 'ready' ? `${g.players[f.turn]?.name} is throwing` : '',
      prompt: f.ph === 'ready' ? (f.aim ? (under(f) ? `On ${under(f).replace(/!$/, '')}. Flick and let go!` : party ? 'Point the ring at a target' : 'Point the ring at the board') : down && f.score[f.turn] <= 40 ? `${f.score[f.turn]} to finish` : 'Hold the button to aim') : '',
    }),
    phoneState(p) {
      const mine = p === g.current, status = down ? `${p.score} left` : `${p.score} points`;
      if (!mine) return { prompt: `${g.current.name} is throwing`, status };
      const ready = g.phase === 'ready';
      return { yourTurn: ready, detect: 'dart', status, prompt: ready ? `Dart ${Math.min(g.each, g.stuck.length + 1)} of ${g.each}: hold, aim, flick` : g.phase === 'intro' ? 'You’re up' : g.phase === 'collect' ? `This turn ${g.taken}` : g.note || 'Flying' };
    },
  });
  // Against the planks left of the board: clear of the board, the blackboard and the player.
  return withWaiting(sport, { players: g.players, canvas, sound, watching, root: view.stage.scene, size: 0.42, wall: true, land: (u, v) => [-1.75 + u * 0.6, 1.3 + v * 1.3, 0.03], from: () => [-2.7, 0.9, 4.4] });
}

/** A turn of a hundred or more, or the dart that ends the game, once more from beside the board. */
export const replay = {
  on: (kind) => kind === 'encore', from: (kind) => kind === 'throw', lead: 0.25, tail: 0.95, speed: (s) => (s < 0.36 ? 0.22 : 0.6),
  camera: (f, s) => ({ eye: [1.15 - (s + 0.25) * 0.25, 2.2, 1.05], look: [0, 1.95, 0.12], fov: 50 }),
};
