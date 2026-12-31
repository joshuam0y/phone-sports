// Fishing. See docs/SPORTS.md.
import { createOutdoors, FIGHT, BOOT, KINDS, WATERS } from './outdoors-core.js';
import { createOutdoorsScene } from './outdoors-scene.js';
import { createShell } from './shell.js';
import { inches, pounds } from '../units.js';

const HUNT_HELP = 'Point your phone at the screen. Flick up to shoot.';

export const SPORTS = [{ id: 'fishing', name: 'Fishing', controller: 'rod', minPlayers: 1, maxPlayers: 8, modes: [{ id: 'fish', name: 'Heaviest catch' }] }];

export function createSport({ mode, canvas, players, send = () => {}, toast = () => {}, sound, random = Math.random, watching = false, started, game, water = null }) {
  const g = game ?? createOutdoors({ mode, players, random, water: water ?? WATERS[Math.floor(random() * WATERS.length)].id }), view = createOutdoorsScene(canvas, { players: g.players, water: g.water });
  const tone = (...a) => sound?.tone?.(...a), noise = (...a) => sound?.noise?.(...a);
  return createShell({
    id: 'fishing', g, view, watching, send, sound,
    // Each player's own card already says what they hooked or caught.
    toast: (words, ms) => { if (!/ (hooked a fish!|caught )/.test(words)) toast(words, ms); }, plain: ['t', 'clock', 'left'], lists: ['prey'],
    rows: { fish: 7, fight: 6, book: 0, sights: 2, prey: 9, puffs: 5 },
    react(kind) {
      if (kind === 'cast') noise(0.25, 1200, 0.18);
      if (kind === 'bite') tone(700, 0.1, { type: 'triangle', to: 1200, gain: 0.3 });
      if (kind === 'hook') tone(500, 0.12, { type: 'triangle', to: 800, gain: 0.25 });
      if (kind === 'catch' || kind === 'giant') { noise(0.3, 900, 0.3); [659, 880, 1175].forEach((f, i) => tone(f, 0.16, { type: 'triangle', gain: 0.2, delay: i * 0.09 })); }
      if (kind === 'junk') { noise(0.35, 600, 0.3); tone(390, 0.18, { type: 'triangle', to: 260, gain: 0.22 }); tone(260, 0.3, { type: 'triangle', to: 150, gain: 0.22, delay: 0.18 }); }
      if (kind === 'leap') { noise(0.4, 1400, 0.3); tone(520, 0.3, { type: 'triangle', to: 1400, gain: 0.28 }); }
      if (kind === 'leap-ok') [784, 1047].forEach((f, i) => tone(f, 0.12, { type: 'triangle', gain: 0.2, delay: i * 0.07 }));
      if (kind === 'snap') tone(300, 0.3, { type: 'sawtooth', to: 90, gain: 0.2 });
      if (kind === 'hit' || kind === 'goose') { noise(0.08, 2600, 0.5); tone(900, 0.08, { type: 'triangle', to: 1400, gain: 0.2 }); }
      if (kind === 'oops') tone(260, 0.3, { type: 'triangle', to: 150, gain: 0.25 });
      if (kind === 'miss') noise(0.05, 800, 0.2);
      if (kind === 'switch') [523, 659, 784].forEach((f, i) => tone(f, 0.16, { type: 'triangle', gain: 0.22, delay: i * 0.1 }));
    },
    hud: (f) => {
      const hunt = f.part === 'hunt';
      return {
        title: `${hunt ? 'Hunting' : WATERS[f.water]?.name ?? 'Fishing'}${g.mode === 'both' ? ' · Both' : ''}`, clock: f.ph === 'play' ? f.left : null, info: hunt ? 'Don’t shoot the ones with a ribbon' : 'Heaviest catch wins',
        scores: g.players.map((p, i) => ({ name: p.name, color: p.color, text: g.mode === 'fish' ? pounds(f.kg[i]) : g.mode === 'hunt' ? `${f.huntPts[i]}` : `${pounds(f.kg[i])} + ${f.huntPts[i]}`, active: false, off: !f.on[i] })),
        prompt: f.ph !== 'play' ? '' : hunt ? HUNT_HELP : f.t < 9 && f.fish.some((q) => q[0] === 0) ? 'Flick your phone forward to cast' : '',
      };
    },
    phoneState(p) {
      const color = p.color, hunt = g.part() === 'hunt';
      const kg = pounds(p.kg);
      const status = g.mode === 'fish' ? kg : g.mode === 'hunt' ? `${p.huntPts} points` : `${kg} + ${p.huntPts}`;
      if (g.phase === 'over') return { prompt: 'Game over', status };
      if (g.phase === 'intro') return { detect: hunt ? 'hunt' : 'rod', ...(hunt && { stroke: 'centre' }), status, prompt: 'Get ready', pad: { icon: hunt ? 'remote' : 'upright', big: 'Get ready', small: hunt ? HUNT_HELP : 'Hold it upright, like a fishing rod', color } };
      if (hunt) return { yourTurn: true, detect: 'hunt', stroke: 'centre', status, prompt: HUNT_HELP, pad: { icon: 'sight', big: 'Aim!', small: HUNT_HELP, color } };
      const st = p.fs;
      const holding = p.pull !== 0 && p.tilt * -p.pull >= 0.35;
      const flip = p.pull < 0 ? 'right' : 'left';
      const reelPad = p.leap > 0 ? { icon: 'up', big: 'PULL UP!', small: 'It jumps!', color } : p.red ? { icon: 'stop', big: 'Stop!', small: 'Let the line loosen', color }
        : p.pull && !holding ? { icon: flip, big: p.pull < 0 ? 'Tilt right!' : 'Tilt left!', small: p.pull < 0 ? 'Fish pulls left' : 'Fish pulls right', color }
        : { icon: 'reel', big: 'Reel!', small: 'Circle your hand', color };
      const pads = {
        cast: { icon: 'cast', big: 'Cast!', small: p.said && p.said !== 'Cast again!' ? p.said : 'Flick forward over your shoulder', color },
        fly: { icon: 'cast', big: 'Out it goes!', small: '', color },
        wait: { icon: 'wait', big: 'Wait...', small: 'Watch the float', color },
        nibble: { icon: 'wait', big: 'Wait...', small: 'Just a nibble', color },
        bite: { icon: 'up', big: 'PULL UP!', small: 'Lift the rod fast', color },
        reel: { ...reelPad, fill: Math.min(1, p.prog), tension: Math.round(p.tension * 20) / 20 },
        show: { icon: p.fish === BOOT ? 'boot' : 'fish', big: FIGHT[p.fish]?.fun ?? 'Caught!', small: p.fish === BOOT ? inches(p.lastCm) + '. Phew! Toss it back' : pounds(p.lastKg) + '. ' + (p.fresh ? 'New! ' : '') + g.kinds(p) + ' of ' + KINDS + ' kinds', color },
      };
      const pad = { ...pads[st], beat: [p.beat, p.tune] };
      return { yourTurn: st !== 'show' && st !== 'fly', detect: 'rod', stroke: st === 'cast' ? 'cast' : 'wait', status, prompt: pad.big, pad };
    },
  });
}
