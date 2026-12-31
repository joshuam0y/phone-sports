// Team Dash: a side-scroller for one to eight, one picture for the group, stick and JUMP. See docs/SPORTS.md.
import { createDash, MODES } from './dash-core.js';
import { createDashScene } from './dash-scene.js';
import { ITEMS } from './dash-items.js';
import { createRaceNear } from './race-near.js';
import { playout } from '../playout.js';
import { createShell } from './shell.js';

export const SPORTS = [{ id: 'dash', name: 'Team Dash', controller: 'run', minPlayers: 1, maxPlayers: 8, modes: MODES.map((m) => ({ ...m })) }];

export function createSport({ mode, canvas, players, game = null, send = () => {}, toast = () => {}, sound, random = Math.random, watching = false, here = () => null, lead = () => 0 }) {
  const g = game ?? createDash({ mode, players, random }), scene = createDashScene(canvas, { players: g.players, level: g.level, world: g.world });
  // Friends at other computers have a picture of their own people; the people at the host share one, as do those of a room without friends.
  const view = { get stage() { return scene.stage; }, event: (...a) => scene.event(...a), resize: () => scene.resize(), dispose: () => scene.dispose(), render(f, dt) { const mine = here(); scene.render(f, dt, watching && mine?.size ? mine : null); } };
  const nearby = watching ? createRaceNear({ g, lead }) : null, tone = (...a) => sound?.tone?.(...a), noise = (...a) => sound?.noise?.(...a), last = {};
  return createShell({
    id: 'dash', g, view, watching, send, toast, sound, plain: ['t', 'left', 'focus', 'wave'], lists: ['r'], whole: true, rows: { r: 18, peels: 2, shots: 3, own: 22, tiles: 2 },
    near: (pid, msg) => nearby.tell(pid, msg, performance.now() - playout.lag + lead(pid) * 1000), ahead: (f, list, dt) => nearby.show(f, list, playout.time, dt),
    react(kind) {
      const now = performance.now(); if (now - (last[kind] ?? 0) < 45) return; last[kind] = now; // eight people pick up a lot at once
      if (kind === 'count') tone(440, 0.22, { type: 'triangle', gain: 0.3 });
      if (kind === 'go') { tone(880, 0.6, { type: 'triangle', gain: 0.34 }); noise(0.5, 900, 0.2); }
      if (kind === 'over') [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.32, { type: 'triangle', gain: 0.2, delay: i * 0.1 }));
      if (kind === 'coin') tone(1180, 0.09, { type: 'triangle', to: 1480, gain: 0.12 });
      if (kind === 'big') [1180, 1480, 1760].forEach((f, i) => tone(f, 0.12, { type: 'triangle', gain: 0.15, delay: i * 0.06 }));
      if (kind === 'star') { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.16, { type: 'square', gain: 0.07, delay: i * 0.07 })); sound?.cheer?.(0.4); }
      if (kind === 'jump') tone(300, 0.14, { type: 'triangle', to: 560, gain: 0.12 });
      if (kind === 'bounce' || kind === 'boing') tone(180, 0.35, { type: 'sine', to: 720, gain: 0.26 });
      if (kind === 'hit') { tone(420, 0.3, { type: 'triangle', to: 110, gain: 0.26 }); noise(0.12, 800, 0.4); }
      if (kind === 'splash') { noise(0.7, 1200, 0.45); tone(260, 0.3, { to: 90, gain: 0.15 }); }
      if (kind === 'box') [784, 988, 1319].forEach((f, i) => tone(f, 0.1, { type: 'triangle', gain: 0.16, delay: i * 0.05 }));
      if (kind === 'rocket') { noise(0.7, 600, 0.35); tone(160, 0.6, { type: 'sawtooth', to: 620, gain: 0.08 }); }
      if (kind === 'magnet') tone(330, 0.4, { type: 'square', to: 660, gain: 0.07 });
      if (kind === 'throw') noise(0.25, 1500, 0.25);
      if (kind === 'drop') tone(520, 0.12, { type: 'triangle', to: 300, gain: 0.16 });
      if (kind === 'splat') { noise(0.35, 1000, 0.6); tone(300, 0.2, { to: 90, gain: 0.2 }); }
      if (kind === 'slip') tone(1100, 0.45, { type: 'triangle', to: 180, gain: 0.2 });
      if (kind === 'swap') { tone(400, 0.25, { type: 'triangle', to: 1200, gain: 0.18 }); tone(1200, 0.25, { type: 'triangle', to: 400, gain: 0.18 }); }
      if (kind === 'jet') { noise(0.5, 1800, 0.35); tone(240, 0.4, { type: 'sine', to: 900, gain: 0.16 }); }
      if (kind === 'pop') noise(0.08, 2400, 0.4);
      if (kind === 'check') [660, 990].forEach((f, i) => tone(f, 0.16, { type: 'triangle', gain: 0.18, delay: i * 0.09 }));
      if (kind === 'home') { [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.25, { type: 'triangle', gain: 0.2, delay: i * 0.09 })); sound?.cheer?.(0.8); }
    },
    hud: (f) => ({ title: MODES.find((m) => m.id === g.level.id).name, info: '', scores: g.players.map((p, i) => ({ name: p.name, color: p.color, text: String(Math.round(f.r[i]?.[14] ?? 0)), active: false, off: !f.on[i] })), prompt: f.ph === 'intro' ? 'Run! A big wave is coming' : '' }),
    phoneState(p) {
      const r = g.runners[g.players.indexOf(p)], status = p.coins === 1 ? '1 coin' : `${p.coins} coins`, big = r.done ? 'You made it!' : g.phase === 'intro' ? 'Push the stick right' : r.out > 0 ? 'Tap JUMP to pop your bubble' : r.star > 0 ? 'SUPER STAR!' : g.phase === 'race' && r.z - g.wave < 7 ? 'Run! The wave!' : r.falls ? 'Jump just before the edge' : '';
      return { yourTurn: !r.done, detect: 'run', status, prompt: big || 'Run to the flag', run: { color: p.color, big, status, done: Boolean(r.done), ...(r.item && !r.done && !r.out && { item: ITEMS[r.item].name, use: ITEMS[r.item].use }) } };
    },
  });
}
