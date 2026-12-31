// Wakeboard: tilt the phone to carve behind the boat, flick it on the wave to jump, hold it level to land. Tricks are points. See docs/SPORTS.md.
import { createWake, MODES, R } from './wake-core.js';
import { createWakeScene } from './wake-scene.js';
import { createRaceNear } from './race-near.js';
import { playout } from '../playout.js';
import { createShell } from './shell.js';

export const SPORT = { id: 'wake', name: 'Wakeboard', controller: 'steer', minPlayers: 1, maxPlayers: 8, modes: MODES.map((m) => ({ ...m })) };

export function createSport({ mode, canvas, players, options = {}, level = options.level, send = () => {}, toast = () => {}, sound, random = Math.random, watching = false, here = () => null, lead = () => 0 }) {
  const g = createWake({ mode, players, level, random }), scene = createWakeScene(canvas, { players: g.players, racers: g.racers, course: g.course });
  const view = { get stage() { return scene.stage; }, event: (...a) => scene.event(...a), resize: () => scene.resize(), dispose: () => scene.dispose(), render(f, dt) { const mine = here(), own = mine && f.view.filter((k) => mine.has(k)); scene.render(own?.length ? { ...f, view: own } : f, dt); } };
  const nearby = watching ? createRaceNear({ g, lead }) : null, tone = (...a) => sound?.tone?.(...a), noise = (...a) => sound?.noise?.(...a), person = (who) => who !== null && who < g.players.length;
  return createShell({
    id: 'wake', g, view, watching, send, toast, sound, plain: ['t', 'left'], lists: ['r'], whole: true, rows: { r: 21, own: 25, view: 0 },
    near: (pid, msg) => nearby.tell(pid, msg, performance.now() - playout.lag + lead(pid) * 1000), ahead: (f, list, dt) => nearby.show(f, list, playout.time, dt),
    react(kind, text, who) {
      if (kind === 'count') tone(440, 0.22, { type: 'triangle', gain: 0.3 });
      if (kind === 'go') { tone(880, 0.6, { type: 'triangle', gain: 0.34 }); noise(0.6, 900, 0.25); }
      if (kind === 'over') [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.32, { type: 'triangle', gain: 0.2, delay: i * 0.1 }));
      if (!person(who)) return;
      if (kind === 'roll') noise(0.14, 1300, 0.16);
      if (kind === 'pop') { const up = 1 + Number(text) * 0.12; tone(300 * up, 0.24, { type: 'triangle', to: 760 * up, gain: 0.2 }); noise(0.22, 2200, 0.22); }
      if (kind === 'land') { const [n, , fine] = text.split(':').map(Number); noise(0.2, 1500, 0.34); if (n) [660, 880, 1320].slice(0, fine ? 3 : 2).forEach((f, i) => tone(f, 0.15, { type: 'triangle', gain: 0.18, delay: i * 0.07 })); if (n > 3) sound?.cheer?.(0.4 + n * 0.08); }
      if (kind === 'splash') { noise(0.7, 800, 0.6); tone(420, 0.4, { type: 'triangle', to: 90, gain: 0.26 }); }
      if (kind === 'side') { tone(170, 0.12, { type: 'triangle', to: 90, gain: 0.3 }); noise(0.12, 900, 0.3); }
      if (kind === 'home') { [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.25, { type: 'triangle', gain: 0.2, delay: i * 0.09 })); sound?.cheer?.(0.8); }
    },
    hud: (f) => ({ title: g.course.name, info: '', scores: g.players.map((p, i) => ({ name: p.name, color: p.color, text: String(Math.round(f.r[i]?.[R.score] ?? 0)), active: false, off: !f.on[i] })), prompt: f.ph === 'intro' ? 'Tilt: ride. Flick on the wave: jump' : '' }),
    phoneState(p) {
      const r = g.runners[g.players.indexOf(p)], m = g.phase === 'race' ? g.moment(r) : 'far';
      const [label, how] = r.stun > 0 ? ['SPLASH', 'back up in a moment'] : m === 'air' ? ['LEVEL', 'hold it level to land'] : m === 'wave' ? ['FLICK!', 'now, toward you'] : ['RIDE', 'tilt to ride at the wave'];
      return { yourTurn: !r.done, detect: 'steer', slope: true, status: r.done ? `${r.score} points!` : g.phase === 'race' ? `${r.score} points` : 'Get ready', prompt: g.phase === 'intro' ? 'Hold it like a wheel' : 'Flick on the wave to jump', buttons: [{ id: 'drift', label, how, ...(m !== 'far' && r.stun <= 0 && { now: true }) }] };
    },
  });
}
