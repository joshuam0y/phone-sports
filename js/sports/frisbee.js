// Frisbee: rings in the park, or a short disc golf course. Tilt the phone to bend the path, flick it sideways to throw. See docs/SPORTS.md.
import { createFrisbee, HOLES, MODES, STAGES } from './frisbee-core.js';
import { createFrisbeeScene } from './frisbee-scene.js';
import { createShell } from './shell.js';

export const SPORTS = [{ id: 'frisbee', name: 'Frisbee', controller: 'disc', minPlayers: 1, maxPlayers: 8, modes: MODES.map((m) => ({ ...m })) }];
const windWords = (w) => (Math.abs(w) < 0.15 ? 'No wind' : `Wind blows ${w > 0 ? 'right' : 'left'}${Math.abs(w) > 0.8 ? ' hard' : ''}`);
const count = (n) => `${n} ${n === 1 ? 'throw' : 'throws'}`;

export function createSport({ mode, canvas, players, send = () => {}, toast = () => {}, sound, random = Math.random, watching = false, started, game }) {
  const g = game ?? createFrisbee({ mode, players, random, started }), view = createFrisbeeScene(canvas, { players: g.players, mode: g.mode }), course = g.mode === 'course';
  const tone = (...a) => sound?.tone?.(...a), noise = (...a) => sound?.noise?.(...a), chime = (list, gain = 0.2) => list.forEach((f, i) => tone(f, 0.2, { type: 'triangle', gain, delay: i * 0.07 }));
  return createShell({
    id: 'frisbee', g, view, watching, send, sound, whole: true, toast: (words, ms) => { if (!String(words).startsWith('+')) toast(words, ms); }, // points pop up where they were made
    plain: ['t', 'left'], lists: ['aims', 'discs', 'rings'], rows: { lies: 5, aims: 4, discs: 6, rings: 6 },
    react(kind, words) {
      if (kind === 'throw') { noise(0.3, 1500, 0.22); tone(300, 0.22, { type: 'sine', to: 620, gain: 0.08 }); }
      if (kind === 'ring') { const n = Number(words) || 10; chime(n >= 50 ? [784, 988, 1175, 1568] : n >= 20 ? [659, 880, 1047] : [587, 784]); }
      if (kind === 'in' || kind === 'ace') { for (let i = 0; i < 6; i++) tone(1500 + (i * 317) % 900, 0.06, { type: 'square', gain: 0.05, delay: i * 0.035 }); chime(kind === 'ace' ? [659, 784, 988, 1319] : [659, 880], 0.18); if (kind === 'ace') sound?.cheer?.(0.7); } // the chains
      if (kind === 'tree') { tone(170, 0.12, { type: 'triangle', to: 90, gain: 0.45 }); noise(0.25, 900, 0.3); }
      if (kind === 'splash') { noise(0.5, 700, 0.5); tone(420, 0.2, { type: 'sine', to: 140, gain: 0.2 }); }
      if (kind === 'land') noise(0.12, 600, 0.25);
      if (kind === 'whistle') { tone(2100, 0.35, { type: 'square', gain: 0.07 }); tone(2180, 0.35, { type: 'square', gain: 0.07 }); }
      if (kind === 'over') chime([523, 659, 784, 1047], 0.2);
    },
    hud: (f) => ({
      title: course ? `Hole ${f.stage + 1} of ${g.stages}` : `Round ${f.stage + 1} of ${g.stages}`, info: course ? `Fewest throws wins · ${windWords(f.wind)}` : STAGES[f.stage]?.name ?? '',
      ...(!course && f.ph !== 'over' && { clock: f.left }),
      scores: g.players.map((p, i) => ({ name: p.name, color: p.color, text: course ? `${count(f.score[i])}${f.holed[i] ? ' ✓' : ''}` : String(f.score[i]), active: false, off: !f.on[i] })),
      prompt: f.ph === 'intro' && course ? HOLES[f.stage]?.hint ?? '' : f.ph === 'play' && f.stage === 0 && f.aims.some((a) => a[2]) ? 'Tip your phone to a side to bend the line, then flick sideways' : '',
    }),
    phoneState(p) {
      const ready = g.ready(p), status = course ? count(p.score) : `${p.score} points`, wind = course && Math.abs(g.wind) >= 0.15 ? `. ${windWords(g.wind)}` : '';
      const show = (big, small, icon = 'disc') => ({ yourTurn: ready, detect: 'disc', status, prompt: big, pad: { icon, big, small, color: p.color } });
      if (g.phase === 'intro') return show('Get ready', 'Hold it flat, like a plate', 'flat');
      if (ready) return show('Flick!', `Tip it to a side: your line bends that way${wind}`);
      if (course && p.holed) return show('In!', `${count(p.card[g.stage])} on this hole`, 'star');
      if (g.phase === 'play') return show('Fly!', 'Watch the big screen');
      return show('Wait…', 'Watch the big screen');
    },
  });
}
