// Hunting: a cart ride through the woods, everybody at once. Rules in hunt-core.js, picture in hunt-scene.js. See docs/SPORTS.md.
import { AREAS, createHunt, MODES, POWERS, ROUNDS, SIDES } from './hunt-core.js';
import { createHuntScene } from './hunt-scene.js';
import { createShell } from './shell.js';

export const SPORTS = [{ id: 'hunting', name: 'Hunting', controller: 'hunt', minPlayers: 1, maxPlayers: 8, modes: MODES.map((m) => ({ ...m })) }];
const TEAM = ['#e8432e', '#2878e0'];

export function createSport({ mode, canvas, players, send = () => {}, toast = () => {}, sound, random = Math.random, watching = false, started, game }) {
  const g = game ?? createHunt({ mode, players, random }), view = createHuntScene(canvas, { players: g.players });
  const tone = (...a) => sound?.tone?.(...a), noise = (...a) => sound?.noise?.(...a), chime = (...n) => n.forEach((f, i) => tone(f, 0.16, { type: 'triangle', gain: 0.2, delay: i * 0.08 }));
  return createShell({
    id: 'hunting', g, view, watching, send, sound, toast: (words, ms) => { if (!AREAS.some((a) => a.name === words)) toast(words, ms); }, // the scene says the names of places itself
    plain: ['t', 'clock', 'go', 'left', 'splat'], lists: [], whole: true, rows: { prey: 11, puffs: 7, sights: 2 },
    react(kind) {
      if (['hit', 'miss', 'ouch', 'oops', 'early', 'goose', 'power'].includes(kind)) { noise(0.07, 3600, 0.5); noise(0.16, 1100, 0.45); noise(0.55, 260, 0.4); tone(130, 0.16, { type: 'triangle', to: 42, gain: 0.35 }); } // a rifle: crack, boom, and the echo in the trees
      if (kind === 'hit') { tone(760, 0.09, { type: 'triangle', to: 1300, gain: 0.2 }); }
      if (kind === 'ouch') { tone(420, 0.14, { type: 'square', to: 220, gain: 0.1 }); }
      if (kind === 'oops' || kind === 'early') tone(260, 0.3, { type: 'triangle', to: 150, gain: 0.25 });
      if (kind === 'goose' || kind === 'power') chime(659, 880, 1175);
      if (kind === 'go' || kind === 'area') chime(523, 659, 784);
      if (kind === 'boss') { tone(130, 0.7, { type: 'sawtooth', to: 70, gain: 0.22 }); noise(0.5, 300, 0.4); }
      if (kind === 'now') tone(1200, 0.16, { type: 'square', gain: 0.14 });
      if (kind === 'throw') tone(300, 0.25, { type: 'triangle', to: 700, gain: 0.14 });
      if (kind === 'splat') { noise(0.3, 500, 0.5); tone(180, 0.25, { type: 'triangle', to: 70, gain: 0.3 }); }
      if (kind === 'out') tone(330, 0.45, { type: 'triangle', to: 110, gain: 0.25 });
    },
    hud: (f) => {
      const hearts = g.mode === 'hearts', draw = g.mode === 'draw', sides = g.mode === 'sides' && g.players.length > 1, sum = (k) => f.pts.reduce((a, v, i) => a + (f.side[i] === k ? v : 0), 0);
      const own = g.players.map((p, i) => ({ name: p.name, color: p.color, text: draw ? `${f.pts[i]} won` : hearts ? (f.hearts[i] > 0 ? `${'♥'.repeat(f.hearts[i])} ${f.pts[i]} points` : 'Out') : `${f.pts[i]}`, active: false, off: !f.on[i] }));
      return {
        title: draw ? `Round ${Math.min(ROUNDS, Math.max(1, f.duel[0]))} of ${ROUNDS}` : AREAS[Math.min(3, Math.round(f.area))].name, clock: draw || f.ph === 'over' ? null : f.left,
        info: draw ? 'First to hit wins the round' : g.mode === 'team' && f.boss[0] < 0 ? `Together: ${f.pts.reduce((a, b) => a + b, 0)}` : f.boss[0] >= 0 ? 'Hit the glowing spots' : hearts ? 'Six misses cost a heart' : 'Leave the ones with a heart alone',
        scores: sides ? [0, 1].map((k) => ({ name: SIDES[k], color: TEAM[k], text: String(sum(k)), active: false, off: false })) : own, prompt: f.ph === 'intro' ? 'Point your phone at the screen. Tap it to shoot.' : '',
      };
    },
    phoneState(p) {
      const color = g.mode === 'sides' && g.players.length > 1 ? TEAM[p.side] : p.color, status = g.mode === 'draw' ? `${p.wins} won` : g.mode === 'hearts' ? `${'♥'.repeat(p.hearts)} ${p.pts} points` : `${p.pts} points`, beat = [p.beat, p.tune];
      if (p.out) return { prompt: 'You are out!', status, pad: { icon: 'eye', big: 'Out!', small: 'Watch the big screen', color: '#4a5560', beat } };
      if (g.phase === 'intro') return { detect: 'hunt', stroke: 'centre', prompt: 'Get ready', status, pad: { icon: 'remote', big: 'Get ready', small: 'Point the top of your phone at the big screen', color } };
      const early = p.early && g.mode === 'draw', wait = g.mode === 'draw' && g.duel && !g.duel.over && g.duel.id < 0, small = p.said && g.clock - (p.saidAt ?? -9) < 1.6 ? p.said : p.power >= 0 ? `${POWERS[p.power]}!` : early ? 'You are back in the next round' : wait ? 'Do not shoot yet' : 'Tap anywhere to shoot';
      return { yourTurn: true, detect: 'hunt', stroke: 'centre', prompt: 'Shoot!', status, pad: { icon: 'sight', big: p.early ? 'Too soon!' : wait ? 'Wait…' : 'SHOOT', small, color, hint: status, beat, fire: p.power === 0 ? 2 : 1 } };
    },
  });
}
