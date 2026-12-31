// Party games: four small games on one roof, in a row or one by one, and Treasure Walk (board.js), where they come between walks on a board. See docs/SPORTS.md.
import { createParty, MODES } from './party-core.js';
import { createPartyScene } from './party-scene.js';
import { runnerSound } from './runner-stage.js';
import { createRaceNear } from './race-near.js';
import { nth } from './race-core.js';
import { playout } from '../playout.js';
import { createShell } from './shell.js';

export const SPORTS = [{ id: 'party', name: 'Party Games', controller: 'run', minPlayers: 1, maxPlayers: 8, modes: MODES.map((m) => ({ ...m })) }];

export function createSport({ id = 'party', mode, canvas, players, level = 'normal', rounds = '3', send = () => {}, toast = () => {}, sound, random = Math.random, watching = false, lead = () => 0 }) {
  const g = createParty({ mode, players, level, rounds, random }), scene = createPartyScene(canvas, { g, players: g.players, racers: g.racers }), nearby = watching ? createRaceNear({ g, lead }) : null;
  const view = { get stage() { return scene.stage; }, event: (...a) => scene.event(...a), resize: () => scene.resize(), dispose: () => scene.dispose(), render: (f, dt) => scene.render(f, dt) };
  const tone = (...a) => sound?.tone?.(...a), noise = (...a) => sound?.noise?.(...a), person = (who) => who !== null && who < g.players.length; let beat = 0;
  return createShell({
    id, g, view, watching, send, toast, sound, plain: ['t', 'left', 'heat'], lists: ['r'], whole: true, rows: { r: 19, own: 22, tiles: 2, view: 0, things: 5 },
    near: (pid, msg) => nearby.tell(pid, msg, performance.now() - playout.lag + lead(pid) * 1000), ahead: (f, list, dt) => { g.sync(f.leg, f.which); return nearby.show(f, list, playout.time, dt); },
    tick(f, dt) { if (f.ph === 'race' && f.heat > 0) { beat -= dt; if (beat <= 0) { beat = 0.62 - f.heat * 0.48; tone(f.heat > 0.7 ? 880 : 620, 0.05, { type: 'square', gain: 0.05 }); } } },
    react(kind, text, who) {
      if (kind === 'pop') { noise(0.4, 900, 0.7); tone(200, 0.4, { type: 'triangle', to: 60, gain: 0.35 }); return; } if (kind === 'die') { if (person(who)) tone(700, 0.12, { type: 'triangle', to: 1050, gain: 0.2 }); return; } if (kind === 'chest') { [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.22, { type: 'triangle', gain: 0.18, delay: i * 0.08 })); return; } if (kind === 'it') { tone(520, 0.12, { type: 'square', to: 780, gain: 0.08 }); return; }
      if (who !== null && !person(who)) return; if (kind === 'coin') tone(1180, 0.1, { type: 'triangle', to: 1560, gain: 0.14 }); else if (kind === 'jewel') [988, 1319, 1760].forEach((f, i) => tone(f, 0.12, { type: 'triangle', gain: 0.16, delay: i * 0.07 })); else if (kind === 'bubble') tone(300, 0.7, { type: 'sine', to: 900, gain: 0.24 }); else runnerSound(sound, kind);
    },
    hud: (f) => ({ title: g.game.name, info: '', scores: g.players.map((p, i) => ({ name: p.name, color: p.color, text: `${f.r[i]?.[17] ?? 0}`, active: false, off: !f.on[i] })), prompt: f.ph === 'intro' ? g.game.how : '' }),
    phoneState(p) {
      const r = g.runners[g.players.indexOf(p)], live = g.phase === 'race' && !r.gone, status = g.phase === 'race' ? (g.game.board ? g.words(r) : r.gone ? 'Out' : g.game.id === 'coins' ? g.game.words(r) : g.game.name) : g.walks ? g.words(r) : g.list.length > 1 ? `Game ${g.leg + 1} of ${g.list.length}` : 'Get ready';
      const big = g.phase === 'show' ? `You came ${nth(r.place)}` : g.phase !== 'race' ? g.game.name : r.out > 0 ? 'A bubble saves you!' : g.game.say(g, r); return { yourTurn: live, detect: 'run', status, prompt: big, run: { color: p.color, big, status, done: g.phase === 'race' && !live, ...(g.game.board && { roll: g.phase === 'race' && !r.die ? 2 : 1 }) } };
    },
  });
}
