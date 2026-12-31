// Air hockey: a neon table, a thumb on the phone moves the paddle. See docs/SPORTS.md.
import { createAirHockey, MODES, SIDES, WIN } from './airhockey-core.js';
import { createAirHockeyScene } from './airhockey-scene.js';
import { createShell } from './shell.js';
import { withWaiting } from '../cup-stage.js';

export const SPORTS = [{ id: 'airhockey', name: 'Air Hockey', controller: 'slide', minPlayers: 1, maxPlayers: 8, modes: MODES.map((m) => ({ ...m })) }];

export function createSport({ mode, canvas, players, send = () => {}, toast = () => {}, sound, random = Math.random, watching = false }) {
  const g = createAirHockey({ mode, players, random }), view = createAirHockeyScene(canvas, { players: g.players, sideOf: g.sideOf, teamName: g.teamName });
  const tone = (...a) => sound?.tone?.(...a), noise = (...a) => sound?.noise?.(...a);
  const sport = createShell({
    id: 'airhockey', g, view, watching, send, toast, sound, plain: ['t', 'left', 'heat'], lists: ['pads', 'pucks'], rows: { pads: 5, pucks: 3 },
    react(kind) {
      if (kind === 'tap') { tone(620, 0.05, { type: 'triangle', to: 380, gain: 0.3 }); noise(0.03, 3400, 0.25); }
      if (kind === 'smack') { tone(820, 0.07, { type: 'square', to: 300, gain: 0.16 }); noise(0.06, 3000, 0.55); }
      if (kind === 'wall') { tone(300, 0.05, { type: 'triangle', to: 210, gain: 0.26 }); noise(0.025, 1500, 0.2); }
      if (kind === 'goal') { for (const [f, d] of [[233, 0], [293, 0.02], [349, 0.04]]) tone(f, 0.85, { type: 'sawtooth', gain: 0.1, delay: d }); noise(0.9, 1300, 0.3); sound?.cheer?.(0.7); } // the horn
      if (kind === 'double' || kind === 'sudden') [523, 784, 523, 784].forEach((f, i) => tone(f, 0.13, { type: 'square', gain: 0.12, delay: i * 0.13 }));
      if (kind === 'air') noise(0.5, 700, 0.25);
      if (kind === 'change') tone(660, 0.12, { type: 'triangle', to: 990, gain: 0.2 });
      if (kind === 'over') [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.28, { type: 'square', gain: 0.1, delay: 0.1 + i * 0.12 }));
    },
    hud: (f) => ({
      title: `First to ${WIN}`, info: f.sudden ? 'Next goal wins!' : f.late ? 'Two pucks!' : '', ...(!f.sudden && f.ph !== 'over' && { clock: f.left }),
      scores: [0, 1].map((s) => ({ name: g.teamName(s), color: g.players.length < 3 && g.players.find((_, i) => g.sideOf(i) === s)?.color || (s ? '#d6287f' : '#0f7fc4'), text: String(f.score[s]), active: false })),
      prompt: '',
    }),
    phoneState(p) {
      const i = g.players.indexOf(p), side = g.sideOf(i), on = g.onTable(i), status = `You ${g.score[side]} : ${g.score[1 - side]} Them`;
      if (!on) { const w = g.waitOf(i); return { prompt: w === 1 ? 'You are next!' : 'Cheer for your team', status }; }
      const big = g.phase === 'goal' ? (g.lastGoal === side ? 'Goal!' : 'They scored') : g.phase === 'intro' ? g.players.length > 2 ? `You are ${SIDES[side].name.toLowerCase()}` : `Your side: ${side ? 'right' : 'left'}` : g.phase === 'face' ? 'Ready…' : g.sudden ? 'Next goal wins!' : on.held ? '' : 'Slide your thumb';
      return { yourTurn: true, detect: 'slide', status, prompt: 'Slide your thumb to move your paddle', rink: { side, color: p.color, big, status } };
    },
  });
  // The bench throws things on the floor in front of the table.
  return withWaiting(sport, { players: g.players, canvas, sound, watching, root: view.stage.scene, size: 0.16, land: (u, v) => [(u - 0.5) * 2.6, 0.02, 1.0 + v * 0.25], from: (u) => [u < 0.5 ? -2.4 : 2.4, 1, 1.6] });
}
