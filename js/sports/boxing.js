// Boxing: three short rounds against the computer or each other. See docs/SPORTS.md.
import { createBoxing, countAt, landsIn, KINDS, MODES, PUNCH, RIVALS } from './boxing-core.js';
import { createBoxingScene } from './boxing-scene.js';
import { createShell } from './shell.js';
import { createArms } from './fight-near.js';
import { withCup } from '../cup-stage.js';

export const SPORTS = [{ id: 'boxing', name: 'Boxing', controller: 'box', minPlayers: 1, maxPlayers: 8, modes: MODES.map((m) => ({ ...m })) }];

export function createSport({ mode, canvas, players, send = () => {}, toast = () => {}, sound, random = Math.random, watching = false, lead = () => 0 }) {
  const g = createBoxing({ mode, players, random }), view = createBoxingScene(canvas, { players: g.players, mode: g.mode, cup: Boolean(g.cup) });
  const tone = (...a) => sound?.tone?.(...a), noise = (...a) => sound?.noise?.(...a), versus = g.mode === 'versus';
  const { cup } = g;
  // On a friend's computer: the gloves of the people who stand at it.
  const arms = createArms({ hit: (k) => PUNCH[k].hit, lag: landsIn }), guards = new Map();
  const near = (pid, msg) => { if (msg.t === 'guard') guards.set(pid, msg.on); else if (msg.t === 'box') arms.swing(pid, msg.punch); };
  const ahead = (f, list, dt) => (f.ph !== 'fight' ? f : { ...f, box: f.box.map((q, i) => {
    const pid = g.players[q[0]]?.id, late = pid ? lead(pid) : 0; if (!late) return q;
    const can = !q[11] && q[10] < 0.2 && !f.box[1 - i][11], a = arms.show(pid, q[6] ? { kind: KINDS[q[6]], at: q[7] } : null, late, can, dt), out = [...q];
    out[6] = a ? KINDS.indexOf(a.kind) : 0; out[7] = a ? a.at : 0;
    if (guards.has(pid)) out[4] = guards.get(pid) && !a && q[5] > 0.05 && q[10] < 0.2 ? 1 : 0;
    return out;
  }) });
  const sport = createShell({
    id: 'boxing', g, view, watching, send, toast, sound, plain: ['t', 'left'], rows: { box: 15 }, lists: ['box'], whole: true, near, ahead,
    react(kind, words, n) {
      if (kind === 'count') tone(n > 7 ? 520 : 390, 0.16, { type: 'square', gain: 0.07 + n * 0.006 });
      if (kind === 'ko') { for (const d of [0, 0.16, 0.32]) tone(1240, 0.7, { type: 'triangle', gain: 0.18, delay: d }); sound?.cheer?.(1); }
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
      const [a, b] = f.box, foe = b[0] < 0, low = f.box.find((q) => q[11] > 0), who = low && low[0] >= 0 ? g.players[low[0]].name : low && (RIVALS[low[1]] ?? RIVALS[0]).name;
      return {
        title: cup ? cup.match().name : g.players.length > 4 ? 'One round each' : `Round ${(g.bouts[f.bout]?.[2] ?? 0) + 1} of 3`, info: 'Winning a round is 10 points', clock: f.ph === 'fight' ? f.left : null,
        scores: cup ? f.box.map((q) => ({ name: g.players[q[0]].name, color: g.players[q[0]].color, text: '', active: false, off: !f.on[q[0]] })) : g.players.map((p, i) => ({ name: p.name, color: p.color, text: String(f.score[i]), active: a[0] === i || b[0] === i, off: !f.on[i] })),
        to: f.ph !== 'fight' ? null : low && low[0] >= 0 && !low[14] ? low[0] : foe && !low ? a[0] : null, away: low ? `${who} is down` : '',
        prompt: f.ph === 'intro' ? `${foe ? (RIVALS[b[1]] ?? RIVALS[0]).name : 'Fists up'}: still is your guard` : f.ph === 'fight' && low ? (low[14] ? `${who} is up!` : low[0] >= 0 ? `${g.players.length > 1 ? `${who}: s` : 'S'}hake to get up!` : `${who} is down`) : f.ph === 'fight' && foe && b[8] && b[9] < 0.55 ? 'Guard, or hit first!' : f.ph === 'fight' && foe && b[4] ? 'An uppercut opens a guard' : f.ph === 'break' ? f.note : '',
      };
    },
    phoneState(p) {
      const slot = g.slotOf(p.id), status = cup ? '' : `${p.card} points`;
      if (slot < 0) return { prompt: `${g.name(0)} v ${g.name(1)}`, status };
      const me = g.box[slot];
      if (g.phase === 'intro') return { detect: 'box', prompt: 'Hold tight, clear some space', status };
      if (g.phase !== 'fight') return { prompt: g.ko ? (g.ko === slot + 1 ? 'Knocked out!' : 'Knockout! You win') : 'Breathe. Next round soon', status };
      const foe = g.box[1 - slot], count = (f) => (countAt(f.down) ? `Count: ${countAt(f.down)}` : 'Knock-down!');
      if (me.down) return { yourTurn: true, detect: 'box', stroke: 'shake', status: count(me), prompt: me.rising ? 'You are up!' : 'Shake to get up!' };
      if (foe.down) return { yourTurn: true, detect: 'box', status: count(foe), prompt: `${g.name(1 - slot)} is ${foe.rising ? 'up!' : 'down'}` };
      return { yourTurn: true, detect: 'box', status, prompt: me.guard ? 'Guard up' : 'Punch! Keep still to guard' };
    },
  });
  if (!cup) return sport;
  // Thrown from the stands behind the ring; it lands at the ropes on the far side or in the corners, never between the boxers and the camera.
  const land = (u, v) => (u < 0.6 ? [-2.35 + (u / 0.6) * 1.1, 0.02, (v - 0.5) * 4.4] : [-1.4 + (u - 0.6) * 2.5, 0.02, (v < 0.5 ? -1 : 1) * (1.75 + (v * 2 % 1) * 0.6)]);
  return withCup(sport, { cup, players: g.players, canvas, root: view.stage.scene, size: 0.6, land, from: (u, v) => [-6.5, 1.6, (v - 0.5) * 7], detect: 'box', rule: `One round of ${g.length} seconds`, sound, send, watching });
}
