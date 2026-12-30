// Swordplay: the phone is the sword. Duel, crowd, slice and free for all. See docs/SPORTS.md.
import { createSword, MODES, PLATFORM, RIVALS } from './sword-core.js';
import { createSwordScene } from './sword-scene.js';
import { createShell } from './shell.js';

export const SPORTS = [{ id: 'sword', name: 'Swordplay', controller: 'sword', minPlayers: 1, maxPlayers: 8, modes: MODES.map((m) => ({ ...m })) }];

const HOW = 'Swing to slash. Hold still to block.';
const SAME = [1, 7, 9, 12]; // of a row of men: who, act, dir and kind are never halfway

export function createSport({ mode, canvas, players, send = () => {}, toast = () => {}, sound, random = Math.random, watching = false, here = () => null }) {
  const g = createSword({ mode, players, random }), scene = createSwordScene(canvas, { players: g.players, mode: g.mode }), frameOf = g.frame;
  // Always as many views as fit, so that a watching screen knows the shape: -1 is nobody.
  g.frame = () => { const f = frameOf(); return { ...f, view: Array.from({ length: PLATFORM }, (_, i) => f.view[i] ?? -1) }; };
  let latest = null;
  const view = {
    get stage() { return scene.stage; }, event: (...a) => scene.event(...a), resize: () => scene.resize(), dispose: () => scene.dispose(),
    render(f, dt) {
      const fresh = latest && f.ph === latest.ph && Math.abs(f.t - latest.t) < 0.3; // not in a replay
      const men = !fresh ? f.men : f.men.map((row) => {
        const now = latest.men.find((m) => Array.isArray(m) && m[0] === row[0]); if (!now) return row;
        const out = [...row]; for (const k of SAME) if (Number.isFinite(now[k])) { if (k === 7 && row[7] !== now[7] && Number.isFinite(now[8])) out[8] = now[8]; out[k] = now[k]; } return out;
      });
      const all = f.view.filter((v) => v >= 0), at = here(), own = at ? all.filter((v) => men.some((m) => m[0] === v && at.has(m[1]))) : all; // friends at other computers have their own picture there
      scene.render({ ...f, men, view: own.length ? own : all }, dt);
    },
  };
  const tone = (...a) => sound?.tone?.(...a), noise = (...a) => sound?.noise?.(...a);
  const duel = g.mode === 'duel', crowd = g.mode === 'crowd', slice = g.mode === 'slice';
  const shell = createShell({
    id: 'sword', g, view, watching, send, toast, sound, plain: ['t', 'left', 'dist', 'blade'], lists: ['men', 'things'], rows: { men: 13, blade: 2, things: 9, view: 0 },
    great: (kind, text, who, f) => kind === 'fall' && (duel ? /wins the duel/.test(text) && f.men.some((m) => m[5] < -1) : crowd && /beat them all/.test(text)),
    react(kind) {
      if (kind === 'slash') { noise(0.13, 2300, 0.32); noise(0.09, 900, 0.2); }
      if (kind === 'hit') { tone(190, 0.12, { type: 'triangle', to: 70, gain: 0.4 }); noise(0.07, 1500, 0.65); }
      if (kind === 'clang') { for (const [f, k] of [[1480, 0.16], [2210, 0.1], [3130, 0.06]]) tone(f, 0.34, { type: 'triangle', gain: k }); noise(0.04, 4200, 0.5); }
      if (kind === 'stun') [880, 1040, 880].forEach((f, i) => tone(f, 0.1, { gain: 0.07, delay: 0.1 + i * 0.1 }));
      if (kind === 'splash') { noise(0.7, 650, 0.8); noise(0.35, 1800, 0.4); tone(160, 0.3, { to: 60, gain: 0.3 }); }
      if (kind === 'slice') { noise(0.1, 3000, 0.5); tone(520, 0.09, { type: 'triangle', to: 880, gain: 0.2 }); }
      if (kind === 'wrong') tone(210, 0.12, { type: 'triangle', to: 150, gain: 0.22 });
      if (kind === 'bomb') { noise(0.6, 260, 1); tone(90, 0.5, { to: 35, gain: 0.5 }); }
      if (kind === 'wave' || kind === 'go') [523, 784].forEach((f, i) => tone(f, 0.2, { type: 'triangle', gain: 0.17, delay: i * 0.11 }));
      if (kind === 'boss') [196, 185, 147].forEach((f, i) => tone(f, 0.4, { type: 'sawtooth', gain: 0.13, delay: i * 0.2 }));
      if (kind === 'fall') [523, 659, 784].forEach((f, i) => tone(f, 0.2, { type: 'triangle', gain: 0.16, delay: 0.1 + i * 0.09 }));
      if (kind === 'tick') tone(880, 0.05, { gain: 0.12 });
      if (kind === 'over') [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.32, { type: 'triangle', gain: 0.2, delay: i * 0.1 }));
    },
    hud(f) {
      const here = f.men.filter((m) => m[1] >= 0).map((m) => m[1]), many = f.waves > 1, first = f.wave === 1 && f.falls[0] + f.falls[1] === 0 && f.t < 9;
      const tell = f.men.some((m) => m[7] === 7), title = duel ? (many ? `Duel ${f.heat + 1} of ${f.waves}` : 'Duel') : crowd ? `Stage ${f.wave} of ${f.waves}` : `${MODES.find((m) => m.id === g.mode).name}${many ? `, group ${f.heat + 1}` : ''}`;
      const falls = (i) => { const at = f.men.findIndex((m) => m[1] === i); return at === 0 || at === 1 ? f.falls[at] : 0; };
      return {
        title, info: f.ph === 'fight' ? `${Math.ceil(f.left)} s${crowd && f.lives < 2 ? `, ${f.lives ? 'one chance left' : 'last chance'}` : ''}` : '',
        scores: [...g.players.map((p, i) => ({ name: p.name, color: p.color, text: duel ? String(g.need > 1 && here.includes(i) ? falls(i) : f.score[i]) : String(f.score[i]), active: here.includes(i), off: !f.on[i] })),
          ...(duel && g.players.length === 1 ? [{ name: RIVALS[f.heat]?.name ?? 'Computer', color: '#5b6470', text: String(f.falls[1]), active: true, off: false }] : [])],
        prompt: f.ph === 'intro' ? 'Point your sword at the screen' : f.ph === 'between' ? f.note : f.ph !== 'fight' ? '' : slice ? (first ? 'Slash the way the arrow points' : '') : tell && first ? 'Block! Hold your blade across the slash' : first ? HOW : '',
      };
    },
    phoneState(p) {
      const slot = g.slotOf(p.id), m = g.men[slot], status = duel && g.need > 1 && m ? `${g.falls[slot]} : ${g.falls[1 - slot]}` : `${p.score} point${p.score === 1 ? '' : 's'}`;
      if (!m) return { prompt: 'Watch. Your turn comes soon', status };
      const on = { detect: 'sword', status };
      if (g.phase === 'intro') return { ...on, stroke: 'point', prompt: 'Point your sword at the screen' };
      if (g.phase !== 'fight') return { ...on, prompt: g.onward ? 'Onward!' : 'Catch your breath' };
      const words = m.fall >= 0 ? 'Splash!' : m.down ? 'Getting up…' : m.stun > 0.4 ? 'Dizzy! Wait a moment' : slice ? 'Slash the way the arrow points' : HOW;
      return { ...on, yourTurn: true, prompt: words };
    },
  });
  const { applySnapshot } = shell;
  return {
    ...shell,
    applySnapshot(raw) { applySnapshot(raw); if (watching && Array.isArray(raw?.men) && raw.men.length < 40) latest = { ph: raw.ph, t: raw.t, men: raw.men }; },
  };
}

/** The slash that sent somebody into the water, slowly and from the side. */
export const replay = {
  on: (kind) => kind === 'encore', from: (kind) => kind === 'hit', lead: 0.3, tail: 1.3, speed: (s) => (s < 0.35 ? 0.3 : 0.7),
  camera(f, s) {
    const [a, b] = f.men; if (!a || !b) return null;
    const x = (a[2] + b[2]) / 2, z = (a[3] + b[3]) / 2, d = Math.hypot(b[2] - a[2], b[3] - a[3]) || 1, nx = -(b[3] - a[3]) / d, nz = (b[2] - a[2]) / d;
    return { eye: [x + nx * 4.4, 1.7 - s * 0.3, z + nz * 4.4], look: [x, 0.8, z], fov: 44 };
  },
};
