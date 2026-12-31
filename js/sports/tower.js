// Tower climb: stick and JUMP, up and up before the water gets you. See docs/SPORTS.md.
import { createTower, MODES } from './tower-core.js';
import { createTowerScene } from './tower-scene.js';
import { runnerSound } from './runner-stage.js';
import { createRaceNear } from './race-near.js';
import { nth } from './race-core.js';
import { playout } from '../playout.js';
import { createShell } from './shell.js';

export const SPORTS = [{ id: 'tower', name: 'Tower Climb', controller: 'run', minPlayers: 1, maxPlayers: 8, modes: MODES.map((m) => ({ ...m })) }];

export function createSport({ mode, canvas, players, level = 'normal', rounds = '3', send = () => {}, toast = () => {}, sound, random = Math.random, watching = false, here = () => null, lead = () => 0 }) {
  const g = createTower({ mode, players, level, rounds, random }), scene = createTowerScene(canvas, { g, players: g.players, racers: g.racers });
  const view = { get stage() { return scene.stage; }, event: (...a) => scene.event(...a), resize: () => scene.resize(), dispose: () => scene.dispose(), render(f, dt) { const mine = here(), own = mine && f.view.filter((k) => mine.has(k)); scene.render(own?.length ? { ...f, view: own } : f, dt); } };
  const nearby = watching ? createRaceNear({ g, lead }) : null, tone = (...a) => sound?.tone?.(...a), person = (who) => who !== null && who < g.players.length;
  return createShell({
    id: 'tower', g, view, watching, send, toast, sound, plain: ['t', 'left', 'water'], lists: ['r'], whole: true, rows: { r: 18, own: 22, tiles: 2, view: 0 },
    near: (pid, msg) => nearby.tell(pid, msg, performance.now() - playout.lag + lead(pid) * 1000), ahead: (f, list, dt) => { g.sync(f.seed); return nearby.show(f, list, playout.time, dt); },
    react(kind, text, who) { if (who !== null && !person(who)) return; if (kind === 'bubble') tone(300, 0.7, { type: 'sine', to: 900, gain: 0.24 }); else if (kind === 'half') [660, 990].forEach((f, i) => tone(f, 0.16, { type: 'triangle', gain: 0.18, delay: i * 0.09 })); else runnerSound(sound, kind); },
    hud: (f) => ({ title: 'Tower Climb', info: '', scores: g.players.map((p, i) => ({ name: p.name, color: p.color, text: nth(Math.round(f.r[i]?.[11] ?? 1)), active: false, off: !f.on[i] })), prompt: f.ph === 'intro' ? 'Jump up. Stay above the water!' : '' }),
    phoneState(p) {
      const r = g.runners[g.players.indexOf(p)], live = g.phase === 'race' && !r.gone && !r.done, status = g.phase === 'race' ? (r.gone ? `${r.top} m` : nth(r.place)) : g.rounds > 1 ? `Round ${g.round}` : 'Get ready';
      const big = g.phase === 'show' ? `You came ${nth(r.place)}` : g.phase !== 'race' ? 'Jump up, stay dry!' : r.done ? 'You are at the top!' : r.gone ? 'Splash! Cheer for the others' : r.out > 0 ? 'A bubble saves you!' : r.top < 3 ? 'Tap JUMP under the next floor' : r.y - g.water < 4 ? 'Quick, the water!' : '';
      return { yourTurn: live, detect: 'run', status, prompt: big || 'Climb!', run: { color: p.color, big, status, done: g.phase === 'race' && !live } };
    },
  });
}
