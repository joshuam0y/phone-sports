// Ski & Snowboard: tilt the phone to lean, tap to hop, eight down one slope. On a snowboard a flick off a ramp is a trick; on skis it is a slalom. See docs/SPORTS.md.
import { createSnow, MODES, R, nth } from './snow-core.js';
import { createSnowScene } from './snow-scene.js';
import { createRaceNear } from './race-near.js';
import { playout } from '../playout.js';
import { createShell } from './shell.js';

export const SPORT = { id: 'snow', name: 'Ski & Snowboard', controller: 'steer', minPlayers: 1, maxPlayers: 8, modes: MODES.map((m) => ({ ...m })) };

export function createSport({ mode, canvas, players, options = {}, level = options.level, gear = options.gear, send = () => {}, toast = () => {}, sound, random = Math.random, watching = false, here = () => null, lead = () => 0 }) {
  const g = createSnow({ mode, players, level, gear, random }), scene = createSnowScene(canvas, { players: g.players, racers: g.racers, course: g.course, gear: g.gear });
  // Friends at other computers see their own racer there: this screen is only split for the people who sit at it.
  const view = { get stage() { return scene.stage; }, event: (...a) => scene.event(...a), resize: () => scene.resize(), dispose: () => scene.dispose(), render(f, dt) { const mine = here(), own = mine && f.view.filter((k) => mine.has(k)); scene.render(own?.length ? { ...f, view: own } : f, dt); } };
  const nearby = watching ? createRaceNear({ g, lead }) : null, tone = (...a) => sound?.tone?.(...a), noise = (...a) => sound?.noise?.(...a), person = (who) => who !== null && who < g.players.length;
  return createShell({
    id: 'snow', g, view, watching, send, toast, sound, plain: ['t', 'left'], lists: ['r'], whole: true, rows: { r: 19, own: 29, view: 0 },
    near: (pid, msg) => nearby.tell(pid, msg, performance.now() - playout.lag + lead(pid) * 1000), ahead: (f, list, dt) => nearby.show(f, list, playout.time, dt),
    react(kind, text, who) {
      if (kind === 'count') tone(440, 0.22, { type: 'triangle', gain: 0.3 });
      if (kind === 'go') { tone(880, 0.6, { type: 'triangle', gain: 0.34 }); noise(0.6, 900, 0.25); }
      if (kind === 'over') [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.32, { type: 'triangle', gain: 0.2, delay: i * 0.1 }));
      if (!person(who)) return;
      if (kind === 'jump') tone(300, 0.14, { type: 'triangle', to: 560, gain: 0.16 });
      if (kind === 'trick') { tone(420, 0.3, { type: 'triangle', to: 980, gain: 0.16 }); noise(0.25, 2600, 0.12); }
      if (kind === 'land') { tone(120, 0.08, { type: 'triangle', to: 70, gain: 0.2 }); noise(0.16, 1600, 0.3); }
      if (kind === 'clean') [660, 880, 1320].forEach((f, i) => tone(f, 0.14, { type: 'triangle', gain: 0.18, delay: i * 0.07 }));
      if (kind === 'gate') { const up = 2 ** (Math.min(8, Number(text) || 1) / 12); tone(740 * up, 0.12, { type: 'triangle', to: 990 * up, gain: 0.18 }); }
      if (kind === 'side') { tone(170, 0.12, { type: 'triangle', to: 90, gain: 0.3 }); noise(0.14, 900, 0.35); }
      if (kind === 'hit' || kind === 'low') { tone(420, 0.3, { type: 'triangle', to: 110, gain: 0.3 }); noise(0.3, 1100, 0.5); }
      if (kind === 'home') { [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.25, { type: 'triangle', gain: 0.2, delay: i * 0.09 })); sound?.cheer?.(0.8); }
    },
    hud: (f) => ({ title: g.course.name, info: '', scores: g.players.map((p, i) => ({ name: p.name, color: p.color, text: nth(Math.round(f.r[i]?.[R.place] ?? 1)), active: false, off: !f.on[i] })), prompt: f.ph === 'intro' ? g.gear === 'ski' ? 'Slalom! Through every gate' : 'Tap: jump. Flick off a ramp: trick' : '' }),
    phoneState(p) {
      const r = g.runners[g.players.indexOf(p)], air = r.air > 0.5, ramp = g.gear === 'board' && g.phase === 'race' && r.stun <= 0 && (air ? r.high > 0 && r.tricks === 0 && r.spin === 0 : Boolean(g.course.rampAt(r.x, r.z + 5)));
      return { yourTurn: !r.done, detect: 'steer', slope: true, status: r.done ? `You came ${nth(r.place)}!` : g.phase === 'race' ? nth(r.place) : 'Get ready', prompt: g.phase === 'intro' ? 'Hold it like a wheel' : g.gear === 'ski' ? 'Through every gate' : 'Tilt left and right', buttons: [{ id: 'drift', ...(ramp ? { label: 'FLICK!', how: 'toward you: trick', now: true } : { label: 'JUMP', how: 'tap anywhere' }) }] };
    },
  });
}
