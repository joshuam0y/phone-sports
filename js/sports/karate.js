// Martial Arts: follow the master, everybody at once, and break the boards. See docs/SPORTS.md.
import { createKarate, BELTS, FROM, K, MODES, STRIKE } from './karate-core.js';
import { createKarateScene } from './karate-scene.js';
import { createShell } from './shell.js';
import { createArms } from './fight-near.js';

export const SPORTS = [{ id: 'karate', name: 'Martial Arts', controller: 'box', minPlayers: 1, maxPlayers: 8, modes: MODES.map((m) => ({ ...m })) }];
const HINT = ['', 'Punch: push your phone forward', 'Chop: swing it across your body', 'Kick: swing it up', 'Block: hold it still, upright'], PUNCHES = ['', ...Object.keys(FROM)];

export function createSport({ mode, canvas, players, send = () => {}, toast = () => {}, sound, random = Math.random, watching = false, lead = () => 0 }) {
  const g = createKarate({ mode, players, random }), view = createKarateScene(canvas, { players: g.players, people: g.people, mode: g.mode }), last = g.mode === 'last';
  const tone = (...a) => sound?.tone?.(...a), noise = (...a) => sound?.noise?.(...a), arms = createArms({ hit: () => STRIKE.hit, lag: () => STRIKE.hit * 0.77 }), guards = new Map();
  const near = (pid, msg) => { if (msg.t === 'guard') guards.set(pid, msg.on === true); else if (msg.t === 'box' && Object.hasOwn(FROM, msg.punch)) arms.swing(pid, msg.punch); };
  // On a friend's computer: the arms of the people who stand at it move at once.
  const ahead = (f, list, dt) => ({ ...f, f: f.f.map((q) => {
    const pid = q[K.who] >= 0 ? g.players[q[K.who]]?.id : null, late = pid ? lead(pid) : 0; if (!late) return q;
    const can = ['play', 'ready', 'smash'].includes(f.ph) && (!last || q[K.hearts] > 0), a = arms.show(pid, q[K.move] ? { kind: PUNCHES[q[K.move]] ?? 'jab', at: q[K.at] } : null, late, can, dt), out = [...q];
    out[K.move] = a ? FROM[a.kind] : 0; out[K.at] = a ? a.at : 0; if (guards.has(pid)) out[K.guard] = guards.get(pid) && !a ? 1 : 0; return out;
  }) });
  return createShell({
    id: 'karate', g, view, watching, send, toast, sound, plain: ['t', 'clock'], rows: { notes: 3, f: 13 }, lists: ['f'], whole: true, near, ahead,
    react(kind, words, n) {
      if (kind === 'master') { tone(190, 0.09, { type: 'triangle', to: 120, gain: 0.4 }); noise(0.05, 1500, 0.3); }
      if (kind === 'swing') noise(0.1, 900, 0.22);
      if (kind === 'great') { tone(784, 0.09, { type: 'triangle', gain: 0.14 }); tone(1175, 0.14, { type: 'triangle', gain: 0.13, delay: 0.06 }); }
      if (kind === 'good') tone(659, 0.1, { type: 'triangle', gain: 0.12 });
      if (kind === 'other') tone(330, 0.12, { type: 'triangle', gain: 0.1 });
      if (kind === 'heart') tone(262, 0.22, { type: 'triangle', to: 165, gain: 0.16 });
      if (kind === 'out') [440, 370, 311].forEach((v, i) => tone(v, 0.16, { type: 'triangle', gain: 0.12, delay: i * 0.1 }));
      if (kind === 'count') tone(n > 1 ? 440 : 660, 0.12, { type: 'triangle', gain: 0.16 });
      if (kind === 'now' || kind === 'go') { tone(110, 1.1, { type: 'triangle', to: 98, gain: 0.32 }); tone(277, 0.8, { gain: 0.07 }); }
      if (kind === 'crack') { noise(0.12, 1800, 0.8); tone(170, 0.12, { type: 'triangle', to: 60, gain: 0.45 }); }
      if (kind === 'over') [523, 659, 784, 1047].forEach((v, i) => tone(v, 0.32, { type: 'triangle', gain: 0.2, delay: i * 0.1 }));
    },
    hud(f) {
      const next = f.ph === 'play' ? f.notes.filter((n) => n[1] > f.clock - 0.1).sort((a, b) => a[1] - b[1])[0] : null;
      return {
        title: last ? 'Last one standing' : BELTS[Math.max(0, Math.min(2, f.belt))].name, info: last ? 'Three hearts each' : `Belt ${f.belt + 1} of ${BELTS.length}`, clock: null,
        scores: g.players.map((p, i) => { const q = f.f[i]; return { name: p.name, color: p.color, text: last ? (q[K.hearts] > 0 ? '♥'.repeat(q[K.hearts]) : 'Out') : String(q[K.points]), active: false, off: !f.on[i] }; }),
        to: null, prompt: f.ph === 'intro' ? 'Do what the sign says when the ring closes' : next ? HINT[next[2]] : f.ph === 'ready' ? 'Ready to swing hard…' : f.ph === 'smash' ? 'Swing hard!' : '',
      };
    },
    phoneState(p) {
      const f = g.people.find((q) => q.who >= 0 && g.players[q.who] === p), status = last ? (f.hearts ? `${f.hearts} ${f.hearts === 1 ? 'heart' : 'hearts'}` : 'Out') : `${f.points} points`;
      if (last && f.hearts <= 0) return { prompt: 'You’re out. Cheer them on!', status };
      if (g.phase === 'intro' || g.phase === 'name') return { detect: 'box', prompt: 'Hold tight and make some room', status };
      if (g.phase === 'play') return { yourTurn: true, detect: 'box', prompt: 'Follow the master', status };
      if (g.phase === 'ready') return { yourTurn: true, detect: 'box', prompt: 'Get ready to swing hard', status };
      if (g.phase === 'smash') return { yourTurn: true, detect: 'box', prompt: f.boards < 0 ? 'Swing hard!' : `${f.boards} ${f.boards === 1 ? 'board' : 'boards'}!`, status };
      return { detect: 'box', prompt: 'Next belt soon', status };
    },
  });
}
