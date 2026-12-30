// Basketball shootout: four quick rounds, or racks one by one. See docs/SPORTS.md.
import { COUNT, JUMP, createBasketball, MODES, ROUNDS, TIPS } from './basketball-core.js';
import { createBasketballScene } from './basketball-scene.js';
import { createShell } from './shell.js';

export const SPORTS = [{ id: 'basketball', name: 'Basketball', controller: 'shoot', minPlayers: 1, maxPlayers: 8, modes: MODES.map((m) => ({ ...m })) }];

/** A word about the last shot, or ''. aim: [flick, wanted, number of the tip] */
const coach = ([power, , tip]) => (power < 0 ? '' : TIPS[tip] || 'Lovely shot');

export function createSport({ mode, canvas, players, send = () => {}, toast = () => {}, sound, random = Math.random, watching = false }) {
  const g = createBasketball({ mode, players, random, jump: true }), view = createBasketballScene(canvas, { players: g.players, mode: g.mode });
  const tone = (...a) => sound?.tone?.(...a), noise = (...a) => sound?.noise?.(...a);
  const timed = g.mode === 'timed', solo = g.players.length === 1;
  return createShell({
    id: 'basketball', g, view, watching, send, toast, sound,
    plain: ['t', 'left', 'hoop'], lists: ['p', 'balls'], rows: { p: 9, balls: 5, aim: 3 },
    great: (kind) => kind === 'perfect',
    react(kind) {
      if (kind === 'shot') noise(0.12, 900, 0.25);
      if (kind === 'rim') { tone(410, 0.22, { type: 'triangle', to: 380, gain: 0.22 }); tone(1130, 0.12, { to: 1090, gain: 0.08 }); }
      if (kind === 'board') tone(170, 0.12, { type: 'triangle', to: 110, gain: 0.35 });
      if (kind === 'floor') tone(105, 0.09, { to: 60, gain: 0.3 });
      if (kind === 'jump') tone(1320, 0.14, { type: 'triangle', gain: 0.12, delay: 0.16 });
      if (kind === 'swish' || kind === 'gold') noise(0.22, 3600, 0.7);
      if (kind === 'in' || kind === 'swish') { tone(660, 0.12, { type: 'triangle', gain: 0.16 }); tone(880, 0.18, { type: 'triangle', gain: 0.16, delay: 0.08 }); }
      if (kind === 'gold') [784, 988, 1175].forEach((f, i) => tone(f, 0.25, { type: 'triangle', gain: 0.18, delay: i * 0.08 }));
      if (kind === 'tick') tone(880, 0.06, { gain: 0.15 });
      if (kind === 'rush') [880, 1175].forEach((f, i) => tone(f, 0.16, { type: 'square', gain: 0.06, delay: i * 0.12 }));
      if (kind === 'go') tone(988, 0.3, { type: 'square', gain: 0.06 });
      if (kind === 'horn') { tone(196, 0.7, { type: 'sawtooth', gain: 0.12 }); tone(247, 0.7, { type: 'sawtooth', gain: 0.1 }); }
      if (kind === 'over') [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.32, { type: 'triangle', gain: 0.2, delay: i * 0.1 }));
    },
    hud: (f) => ({
      title: timed ? `Round ${Math.min(COUNT, f.round + 1)} of ${COUNT}` : `Rack ${Math.min(g.racks, (f.rack[f.turn] ?? 0) + 1)} of ${g.racks}`,
      info: f.ph === 'play' ? `${Math.ceil(f.left)} s` : '',
      scores: g.players.map((p, i) => ({ name: p.name, color: p.color, text: String(f.score[i]), active: timed ? f.ph === 'play' : i === f.turn, off: !f.on[i] })),
      prompt: f.ph === 'intro' ? timed && f.round ? ROUNDS[f.kind]?.name ?? '' : 'Flick up to jump. Flick forward at the top' : f.ph === 'play' && solo && f.aim[0] ? coach(f.aim[0]) : '',
    }),
    phoneState(p) {
      const i = g.players.indexOf(p), mine = g.active(i), status = `${p.score} points${p.last && mine ? ` · ${coach(p.last)}` : ''}`;
      if (mine) { const up = g.clock - (p.leapAt ?? -9) < JUMP.air; return { yourTurn: true, detect: 'shoot', leap: p.state === 'ready' && !up, prompt: up ? 'Now flick forward!' : 'Flick up to jump', status }; }
      if (g.phase === 'intro' && (timed || i === g.turn)) return { detect: 'shoot', prompt: 'Get ready to shoot', status };
      return { prompt: timed || i === g.turn ? 'Take a breather' : `${g.current.name} is shooting`, status };
    },
  });
}

/** After a rack without a miss: the last ball again, from beside the hoop. See js/replay.js. */
export const replay = {
  on: (kind) => kind === 'encore', from: (kind) => kind === 'shot', lead: 0.35, tail: 1.9, speed: (s) => (s < 0.7 ? 0.8 : 0.42),
  camera: (f, s) => { const [, x, y, z] = f.balls.at(-1) ?? [0, 0, 3, 0]; return s < 0.6 ? { eye: [x * 0.75 + 1.3, 2.1, z * 0.75], look: [x, y, z], fov: 44, cut: s < 0 } : { eye: [1.5, 3.7, 1.5], look: [0, 3.05, 0], fov: 44, cut: s < 0.68 }; },
};
