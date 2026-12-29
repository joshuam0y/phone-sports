// Lake & Woods: fishing, hunting, or both. See docs/SPORTS.md.
import { createOutdoors, MODES } from './outdoors-core.js';
import { createOutdoorsScene } from './outdoors-scene.js';
import { createShell } from './shell.js';

export const SPORTS = [{ id: 'outdoors', name: 'Lake & Woods', controller: 'rod', minPlayers: 1, maxPlayers: 8, modes: MODES.map((m) => ({ ...m })) }];

export function createSport({ mode, canvas, players, send = () => {}, toast = () => {}, sound, random = Math.random, watching = false }) {
  const g = createOutdoors({ mode, players, random }), view = createOutdoorsScene(canvas, { players: g.players });
  const tone = (...a) => sound?.tone?.(...a), noise = (...a) => sound?.noise?.(...a);
  return createShell({
    id: 'outdoors', g, view, watching, send, toast, sound, plain: ['t', 'clock', 'left'], lists: ['prey'],
    rows: { fish: 7, sights: 2, prey: 9, puffs: 5 },
    react(kind) {
      if (kind === 'cast') noise(0.25, 1200, 0.18);
      if (kind === 'bite') tone(700, 0.1, { type: 'triangle', to: 1200, gain: 0.3 });
      if (kind === 'hook') tone(500, 0.12, { type: 'triangle', to: 800, gain: 0.25 });
      if (kind === 'catch' || kind === 'giant') { noise(0.3, 900, 0.3); [659, 880, 1175].forEach((f, i) => tone(f, 0.16, { type: 'triangle', gain: 0.2, delay: i * 0.09 })); }
      if (kind === 'snap') tone(300, 0.3, { type: 'sawtooth', to: 90, gain: 0.2 });
      if (kind === 'hit' || kind === 'goose') { noise(0.08, 2600, 0.5); tone(900, 0.08, { type: 'triangle', to: 1400, gain: 0.2 }); }
      if (kind === 'oops') tone(260, 0.3, { type: 'triangle', to: 150, gain: 0.25 });
      if (kind === 'miss') noise(0.05, 800, 0.2);
      if (kind === 'switch') [523, 659, 784].forEach((f, i) => tone(f, 0.16, { type: 'triangle', gain: 0.22, delay: i * 0.1 }));
    },
    hud: (f) => {
      const hunt = f.part === 'hunt';
      return {
        title: `${hunt ? 'Hunting' : 'Fishing'}${g.mode === 'both' ? ' · Both' : ''} · ${Math.ceil(f.left)} s`, info: hunt ? 'Leave the ones with a ribbon alone' : 'Most weight wins',
        scores: g.players.map((p, i) => ({ name: p.name, color: p.color, text: g.mode === 'fish' ? `${f.kg[i].toFixed(1)} kg` : g.mode === 'hunt' ? `${f.huntPts[i]}` : `${f.kg[i].toFixed(1)} kg + ${f.huntPts[i]}`, active: false, off: !f.on[i] })),
        prompt: f.ph !== 'play' ? '' : hunt ? 'Tilt to aim, flick up to shoot' : 'Flick to cast, pull up when the float goes under, circle to reel',
      };
    },
    phoneState(p) {
      const color = p.color, hunt = g.part() === 'hunt';
      const kg = (Math.round(p.kg * 10) / 10).toFixed(1);
      const status = g.mode === 'fish' ? `${kg} kg` : g.mode === 'hunt' ? `${p.huntPts} points` : `${kg} kg + ${p.huntPts}`;
      if (g.phase === 'over') return { prompt: 'Game over', status };
      if (g.phase === 'intro') return { detect: hunt ? 'hunt' : 'rod', status, prompt: 'Get ready', pad: { icon: hunt ? 'sight' : 'cast', big: 'Get ready', small: hunt ? 'Tilt to aim, flick up to shoot' : 'Flick to cast', color } };
      if (hunt) return { yourTurn: true, detect: 'hunt', status, prompt: 'Tilt to aim, flick up to shoot', pad: { icon: 'sight', big: 'Aim!', small: 'Leave the ribbons alone', color, hint: 'Tilt to aim, flick up to shoot' } };
      const st = p.fs;
      const pads = {
        cast: { icon: 'cast', big: 'Cast!', small: p.said && p.said !== 'Cast again!' ? p.said : 'Flick forward over your shoulder', color },
        fly: { icon: 'cast', big: 'Out it goes!', small: '', color },
        wait: { icon: 'wait', big: 'Wait...', small: 'Watch the float', color },
        nibble: { icon: 'wait', big: 'Wait...', small: 'Just a nibble', color },
        bite: { icon: 'up', big: 'PULL UP!', small: 'Jerk the rod up', color },
        reel: { icon: p.tension > 0.82 ? 'stop' : 'reel', big: p.tension > 0.82 ? 'Stop!' : 'Reel!', small: p.tension > 0.82 ? 'The line is red' : 'Circle your hand', color, fill: Math.min(1, p.prog) },
        show: { icon: 'fish', big: `${p.lastKg} kg`, small: p.said, color },
      };
      const pad = { ...pads[st], beat: [p.beat, p.tune] };
      return { yourTurn: st !== 'show' && st !== 'fly', detect: 'rod', stroke: st === 'cast' ? 'cast' : 'wait', status, prompt: pad.big, pad };
    },
  });
}
