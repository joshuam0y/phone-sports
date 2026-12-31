// Obstacle race: stick and JUMP, eight on one course, first to the flag. See docs/SPORTS.md.
import { createRace, MODES, nth } from './race-core.js';
import { createRaceScene } from './race-scene.js';
import { createRaceNear } from './race-near.js';
import { playout } from '../playout.js';
import { createShell } from './shell.js';

export const SPORTS = [{ id: 'race', name: 'Obstacle Race', controller: 'run', minPlayers: 1, maxPlayers: 8, modes: MODES.map((m) => ({ ...m })) }];

export function createSport({ mode, canvas, players, options = {}, level = options.level, send = () => {}, toast = () => {}, sound, random = Math.random, watching = false, here = () => null, lead = () => 0 }) {
  const g = createRace({ mode, players, level, random }), { course } = g, scene = createRaceScene(canvas, { players: g.players, racers: g.racers, course, world: g.world });
  // Friends at other computers see their own runner there: this screen is only split for the people who sit at it.
  const view = { get stage() { return scene.stage; }, event: (...a) => scene.event(...a), resize: () => scene.resize(), dispose: () => scene.dispose(), render(f, dt) { const mine = here(), own = mine && f.view.filter((k) => mine.has(k)); scene.render(own?.length ? { ...f, view: own } : f, dt); } };
  const nearby = watching ? createRaceNear({ g, lead }) : null, tone = (...a) => sound?.tone?.(...a), noise = (...a) => sound?.noise?.(...a), person = (who) => who !== null && who < g.players.length;
  return createShell({
    id: 'race', g, view, watching, send, toast, sound, plain: ['t', 'left'], lists: ['r'], whole: true, rows: { r: 15, own: 22, tiles: 2, view: 0 },
    near: (pid, msg) => nearby.tell(pid, msg, performance.now() - playout.lag + lead(pid) * 1000), ahead: (f, list, dt) => nearby.show(f, list, playout.time, dt),
    react(kind, text, who) {
      if (kind === 'count') tone(440, 0.22, { type: 'triangle', gain: 0.3 });
      if (kind === 'go') { tone(880, 0.6, { type: 'triangle', gain: 0.34 }); noise(0.5, 900, 0.2); }
      if (kind === 'over') [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.32, { type: 'triangle', gain: 0.2, delay: i * 0.1 }));
      if (!person(who)) return;
      if (kind === 'jump') tone(300, 0.14, { type: 'triangle', to: 560, gain: 0.16 });
      if (kind === 'land') { tone(120, 0.07, { type: 'triangle', to: 70, gain: 0.2 }); noise(0.03, 700, 0.2); }
      if (kind === 'bounce') tone(180, 0.4, { type: 'sine', to: 720, gain: 0.26 });
      if (kind === 'hit') { tone(420, 0.3, { type: 'triangle', to: 110, gain: 0.3 }); noise(0.12, 800, 0.5); }
      if (kind === 'splash') { noise(0.7, 1200, 0.5); tone(260, 0.3, { to: 90, gain: 0.15 }); }
      if (kind === 'check') [660, 990].forEach((f, i) => tone(f, 0.16, { type: 'triangle', gain: 0.18, delay: i * 0.09 }));
      if (kind === 'home') { [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.25, { type: 'triangle', gain: 0.2, delay: i * 0.09 })); sound?.cheer?.(0.8); }
    },
    hud: (f) => ({ title: course.name, info: '', scores: g.players.map((p, i) => ({ name: p.name, color: p.color, text: nth(Math.round(f.r[i]?.[11] ?? 1)), active: false, off: !f.on[i] })), prompt: f.ph === 'intro' ? 'Stick: run. JUMP: jump. First to the flag!' : '' }),
    phoneState(p) {
      const r = g.runners[g.players.indexOf(p)], status = g.phase === 'race' ? nth(r.place) : 'Get ready', big = r.done ? `You came ${nth(r.place)}!` : g.phase === 'intro' ? 'First to the flag!' : r.out > 0 ? 'Splash! Back in a second' : r.falls ? 'Jump just before the edge' : '';
      return { yourTurn: !r.done, detect: 'run', status, prompt: big || 'Run to the flag', run: { color: p.color, big, status, done: Boolean(r.done) } };
    },
  });
}
