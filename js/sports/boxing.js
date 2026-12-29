// Boxing: three short rounds against the computer or each other. See docs/SPORTS.md.
import { createBoxing, MODES, RIVALS } from './boxing-core.js';
import { createBoxingScene } from './boxing-scene.js';
import { createShell } from './shell.js';

export const SPORTS = [{ id: 'boxing', name: 'Boxing', controller: 'box', minPlayers: 1, maxPlayers: 4, modes: MODES.map((m) => ({ ...m })) }];

export function createSport({ mode, canvas, players, send = () => {}, toast = () => {}, sound, random = Math.random, watching = false }) {
  const g = createBoxing({ mode, players, random }), view = createBoxingScene(canvas, { players: g.players, mode: g.mode });
  const tone = (...a) => sound?.tone?.(...a), noise = (...a) => sound?.noise?.(...a), versus = g.mode === 'versus';
  const total = g.bouts.length;
  return createShell({
    id: 'boxing', g, view, watching, send, toast, sound, plain: ['t', 'left'], rows: {}, lists: ['box'],
    great: (kind) => kind === 'down',
    react(kind) {
      if (kind === 'swing') noise(0.12, 800, 0.35);
      if (kind === 'hit') { tone(150, 0.1, { type: 'triangle', to: 70, gain: 0.4 }); noise(0.06, 1300, 0.6); }
      if (kind === 'heavy' || kind === 'break') { tone(120, 0.18, { type: 'triangle', to: 45, gain: 0.5 }); noise(0.12, 900, 0.9); }
      if (kind === 'block') { tone(230, 0.07, { type: 'triangle', to: 150, gain: 0.25 }); noise(0.05, 500, 0.5); }
      if (kind === 'tell') tone(520, 0.12, { type: 'triangle', to: 780, gain: 0.12 });
      if (kind === 'down') { tone(90, 0.35, { to: 40, gain: 0.5 }); [880, 740, 622, 523].forEach((f, i) => tone(f, 0.16, { type: 'triangle', gain: 0.12, delay: 0.15 + i * 0.1 })); }
      if (kind === 'bell') for (const d of [0, 0.22]) { tone(1240, 0.6, { type: 'triangle', gain: 0.16, delay: d }); tone(1860, 0.4, { gain: 0.07, delay: d }); }
      if (kind === 'tick') tone(880, 0.05, { gain: 0.12 });
      if (kind === 'over') [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.32, { type: 'triangle', gain: 0.2, delay: i * 0.1 }));
    },
    hud: (f) => {
      const [a, b] = f.box, foe = b[0] < 0;
      return {
        title: versus && total > 3 || versus && g.players.length > 2 ? `Bout ${f.bout + 1} of ${total}` : `Round ${(g.bouts[f.bout]?.[2] ?? 0) + 1} of 3`, info: f.ph === 'fight' ? `${Math.ceil(f.left)} s` : '',
        scores: g.players.map((p, i) => ({ name: p.name, color: p.color, text: String(f.score[i]), active: a[0] === i || b[0] === i, off: !f.on[i] })),
        prompt: f.ph === 'intro' ? `${foe ? (RIVALS[b[1]] ?? RIVALS[0]).name : 'Fists up'}: still is your guard` : f.ph === 'fight' && foe && b[8] && b[9] < 0.55 ? 'Guard, or hit first!' : f.ph === 'fight' && foe && b[4] ? 'An uppercut opens a guard' : f.ph === 'break' ? f.note : '',
      };
    },
    phoneState(p) {
      const slot = g.slotOf(p.id), status = `${p.score} points`;
      if (slot < 0) return { prompt: `${g.name(0)} v ${g.name(1)}`, status };
      const me = g.box[slot];
      if (g.phase === 'intro') return { detect: 'box', prompt: 'Hold tight, clear some space', status };
      if (g.phase !== 'fight') return { prompt: 'Breathe. Next round soon', status };
      return { yourTurn: true, detect: 'box', status, prompt: me.down ? 'Getting up…' : me.guard ? 'Guard up' : 'Punch! Keep still to guard' };
    },
  });
}

/** The punch that knocked somebody down, slowly and from close by. */
export const replay = {
  on: (kind) => kind === 'encore', from: (kind) => kind === 'swing', lead: 0.2, tail: 0.85, speed: (s) => (s < 0.5 ? 0.28 : 0.5),
  camera: (f, s) => ({ eye: [2.3, 1.25, 0.9 - s * 0.5], look: [0, 1.2 - Math.max(0, s - 0.3) * 0.5, 0], fov: 42 }),
};
