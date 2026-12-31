// Swordplay: the phone is the sword. Duel, fight, crowd, slice and free for all. See docs/SPORTS.md.
import { createSword, MODES, PLATFORM, RIVALS } from './sword-core.js';
import { ARENAS } from './sword-arenas.js';
import { coming } from './sword-fight-hud.js';
import { createSwordScene } from './sword-scene.js';
import { SLASH, angles } from './sword-rules.js';
import { createArms } from './fight-near.js';
import { createShell } from './shell.js';

export const SPORTS = [{ id: 'sword', name: 'Swordplay', controller: 'sword', minPlayers: 1, maxPlayers: 8, modes: MODES.map((m) => ({ ...m })) }];

const HOW = 'Swing to slash. Hold still to block.';
const SAME = [1, 7, 9, 12]; // of a row of men: who, act, dir and kind are never halfway

export { ARENAS };
let place = Math.floor(Math.random() * ARENAS.length); // another arena for every fight of this evening
/** arena: the id of one of ARENAS for the whole match; without it every fight is somewhere else. */
export function createSport({ mode, canvas, players, send = () => {}, toast = () => {}, sound, random = Math.random, watching = false, arena = null, here = () => null, game, lead = () => 0 }) {
  const g = game ?? createSword({ mode, players, random, arena, from: place++ }), scene = createSwordScene(canvas, { players: g.players, mode: g.mode }), frameOf = g.plainFrame ?? g.frame; g.plainFrame = frameOf;
  // Always as many views as fit, so that a watching screen knows the shape: -1 is nobody.
  g.frame = () => { const f = frameOf(); return { ...f, view: Array.from({ length: PLATFORM }, (_, i) => f.view[i] ?? -1) }; };
  let latest = null;
  const view = {
    get stage() { return scene.stage; }, event: (...a) => scene.event(...a), resize: () => scene.resize(), dispose: () => scene.dispose(),
    render(f, dt) {
      const fresh = latest && f.ph === latest.ph && Math.abs(f.t - latest.t) < 0.3; // not in a replay
      const men = !fresh ? f.men : f.men.map((row) => {
        if (lead(g.players[row[1]]?.id)) return row; // somebody here: known already
        const now = latest.men.find((m) => Array.isArray(m) && m[0] === row[0]); if (!now) return row;
        const out = [...row]; for (const k of SAME) if (Number.isFinite(now[k])) { if (k === 7 && row[7] !== now[7] && Number.isFinite(now[8])) out[8] = now[8]; out[k] = now[k]; } return out;
      });
      const all = f.view.filter((v) => v >= 0), at = here(), own = at ? all.filter((v) => men.some((m) => m[0] === v && at.has(m[1]))) : all; // friends at other computers have their own picture there
      scene.render({ ...f, men, view: own.length ? own : all }, dt);
    },
  };
  const tone = (...a) => sound?.tone?.(...a), noise = (...a) => sound?.noise?.(...a);
  const duel = g.mode === 'duel', crowd = g.mode === 'crowd', slice = g.mode === 'slice', fight = g.mode === 'fight';
  /** The phone in a fight: one thing to do at a time. */
  function fighter(p) {
    const slot = g.slotOf(p.id), m = g.men[slot], i = g.players.indexOf(p);
    if (!m) { const at = g.line.indexOf(i), out = at < 0; return { prompt: out ? 'Well fought! Cheer for the others' : at < 2 ? 'You are next! Get ready' : 'Watch. Your fight comes soon', status: out ? '' : `${at < 2 ? 'Next fight' : `In ${Math.floor(at / 2) + 1} fights`}` }; }
    const foe = g.men[1 - slot], f = { detect: 'sword', status: g.need > 1 ? `Rounds ${m.wins} : ${foe.wins}` : 'One round' };
    if (g.phase === 'intro' || g.phase === 'ready') return { ...f, stroke: 'point', prompt: 'Point your sword at the screen' };
    if (g.phase === 'between') return { ...f, prompt: g.winner === slot ? 'You won the round!' : foe.wins >= g.need ? 'Well fought!' : 'Shake it off. You can come back!' };
    const c = coming(g.frame());
    const words = m.down > 0 ? 'Getting up…' : m.stun > 0.4 ? 'Dizzy! Wait a moment' : c ? c.words : m.fill >= 1 ? 'Super hit ready! Swing big!' : m.tired ? 'Slow down. Big swings hit harder' : HOW;
    return { ...f, yourTurn: true, prompt: words };
  }
  // On a friend's computer: the swords of the people who stand at it.
  const arms = createArms({ hit: () => SLASH.hit, lag: () => SLASH.hit * 0.9 }), blades = new Map();
  const near = (pid, msg) => { if (msg.t === 'blade') blades.set(pid, { ...blades.get(pid), on: msg.on, at: angles([msg.x, msg.y, msg.f]), held: Math.atan2(msg.y, msg.x) }); else if (msg.t === 'sword') arms.swing(pid, 'slash', msg.dir); };
  const ahead = (f, list, dt) => {
    if (f.ph !== 'fight') return f;
    const blade = [...f.blade];
    return { ...f, blade, men: f.men.map((row, i) => {
      let q = row; if (!Number.isInteger(q[7])) { const now = list.at(-1)?.s.men.find((m) => m[0] === q[0]); if (now) { q = [...q]; for (const k of [...SAME, 8]) q[k] = now[k]; } } // halfway between two things to do is neither
      const pid = g.players[q[1]]?.id, late = pid && !q[12] ? lead(pid) : 0; if (!late) return row;
      const b = blades.get(pid), out = [...q], act = q[7], free = act === 0 || act === 1 || act === 2 || act === 6;
      const a = arms.show(pid, act === 1 ? { kind: 'slash', more: q[9], at: q[8] * SLASH.end } : null, late, free && q[11] < 0.15, dt);
      if (a) { out[7] = 1; out[8] = a.at / SLASH.end; out[9] = a.more; } else if (act === 1) { out[7] = 0; out[8] = 0; }
      if (b) {
        if (i < blade.length) blade[i] = b.at;
        const guards = b.on && !a && free && q[11] < 0.2; b.up = Math.max(0, Math.min(1, (b.up ?? 0) + (guards ? dt : -dt) * 9));
        if (!a && free && (guards || act === 2)) { out[7] = guards ? 2 : 0; out[8] = guards ? b.up : 0; out[9] = b.held; out[10] = Math.max(q[10], b.up * 0.6) * (guards ? 1 : b.up); }
      }
      return out;
    }) };
  };
  const shell = createShell({
    id: 'sword', g, view, watching, send, toast, sound, plain: ['t', 'left', 'dist', 'blade'], lists: ['men', 'things'], rows: { men: 13, blade: 2, things: 9, view: 0, bars: 5, line: 0 }, near, ahead,
    great: (kind, text, who, f) => kind === 'fall' && (duel ? /wins the duel/.test(text) && f.men.some((m) => m[5] < -1) : crowd && /beat them all/.test(text)),
    react(kind) {
      if (kind === 'slash') { noise(0.13, 2300, 0.32); noise(0.09, 900, 0.2); }
      if (kind === 'hit') { tone(190, 0.12, { type: 'triangle', to: 70, gain: 0.4 }); noise(0.07, 1500, 0.65); }
      if (kind === 'clang') { for (const [f, k] of [[1480, 0.16], [2210, 0.1], [3130, 0.06]]) tone(f, 0.34, { type: 'triangle', gain: k }); noise(0.04, 4200, 0.5); }
      if (kind === 'super') { noise(0.4, 1400, 0.6); tone(220, 0.35, { type: 'sawtooth', to: 880, gain: 0.16 }); }
      if (kind === 'smash') { noise(0.35, 500, 1); tone(120, 0.45, { to: 40, gain: 0.5 }); tone(260, 0.2, { type: 'triangle', to: 90, gain: 0.4 }); }
      if (kind === 'last') { noise(0.6, 380, 1); tone(150, 0.9, { to: 45, gain: 0.45 }); }
      if (kind === 'full') [659, 880, 1175].forEach((f, i) => tone(f, 0.16, { type: 'triangle', gain: 0.18, delay: i * 0.07 }));
      if (kind === 'time' || kind === 'more') [784, 784].forEach((f, i) => tone(f, 0.28, { type: 'triangle', gain: 0.2, delay: i * 0.22 }));
      if (kind === 'round') tone(392, 0.45, { type: 'triangle', gain: 0.2 });
      if (kind === 'stun') [880, 1040, 880].forEach((f, i) => tone(f, 0.1, { gain: 0.07, delay: 0.1 + i * 0.1 }));
      if (kind === 'splash') { noise(0.7, 650, 0.8); noise(0.35, 1800, 0.4); tone(160, 0.3, { to: 60, gain: 0.3 }); }
      if (kind === 'hay') { noise(0.5, 1500, 0.6); noise(0.2, 400, 0.6); }
      if (kind === 'hot') { noise(0.9, 3200, 0.45); tone(330, 0.5, { type: 'triangle', to: 990, gain: 0.25 }); }
      if (kind === 'broken') { for (const [f, k] of [[990, 0.18], [1480, 0.12]]) tone(f, 0.4, { type: 'triangle', to: f / 3, gain: k }); noise(0.3, 2600, 0.6); }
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
      const clock = f.ph === 'fight' ? f.left : null; // the shared clock at the top
      if (fight) return { title: 'Fight', info: '', clock, scores: g.players.map((p, i) => ({ name: p.name, color: p.color, text: String(f.score[i]), active: f.men.some((m) => m[1] === i), off: !f.on[i] })), prompt: '' }; // the rest is in sword-fight-hud.js
      const men = f.men.filter((m) => m[1] >= 0).map((m) => m[1]), many = f.waves > 1, first = f.wave === 1 && f.falls[0] + f.falls[1] === 0 && f.t < 9;
      const tell = f.men.some((m) => m[7] === 7), title = duel ? (many ? `Splash duel ${f.heat + 1} of ${f.waves}` : 'Splash duel') : crowd ? `Stage ${f.wave} of ${f.waves}` : `${MODES.find((m) => m.id === g.mode).name}${many ? `, group ${f.heat + 1}` : ''}`;
      const falls = (i) => { const at = f.men.findIndex((m) => m[1] === i); return at === 0 || at === 1 ? f.falls[at] : 0; };
      return {
        title, clock, info: f.ph === 'fight' && crowd && f.lives < 2 ? (f.lives ? 'One chance left' : 'Last chance') : '',
        scores: [...g.players.map((p, i) => ({ name: p.name, color: p.color, text: duel ? String(g.need > 1 && men.includes(i) ? falls(i) : f.score[i]) : String(f.score[i]), active: men.includes(i), off: !f.on[i] })),
          ...(duel && g.players.length === 1 ? [{ name: RIVALS[f.heat]?.name ?? 'Computer', color: '#5b6470', text: String(f.falls[1]), active: true, off: false }] : [])],
        to: f.ph === 'intro' || f.ph === 'fight' ? men : null,
        prompt: f.ph === 'intro' ? 'Point your sword at the screen' : f.ph === 'between' ? f.note : f.ph !== 'fight' ? '' : slice ? (first ? 'Slash the way the arrow points' : '') : tell && first ? 'Block! Hold your blade across the slash' : first ? HOW : '',
      };
    },
    phoneState(p) {
      if (fight) return fighter(p);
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
