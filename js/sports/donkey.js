// Pin the Tail: everybody at once. See docs/SPORTS.md.
import { createDonkey, pickAnimals, MODES, ANIMALS, ROUNDS } from './donkey-core.js';
import { createDonkeyScene } from './donkey-scene.js';
import { createShell } from './shell.js';

export const SPORTS = [{ id: 'donkey', name: 'Pin the Tail', controller: 'hunt', minPlayers: 1, maxPlayers: 8, modes: MODES.map((m) => ({ ...m })) }];

export function createSport({ canvas, players, send = () => {}, toast = () => {}, sound, random = Math.random, watching = false, started, game }) {
  const g = game ?? createDonkey({ players, random, animals: pickAnimals(random), slide: true }), view = createDonkeyScene(canvas, { players: g.players });
  const tone = (...a) => sound?.tone?.(...a);
  return createShell({
    id: 'donkey', g, view, watching, send, toast, sound, plain: ['t', 'left'], rows: { pins: 3, stuck: 5, order: 0 },
    react(kind) {
      if (kind === 'blind') tone(400, 0.5, { type: 'triangle', to: 200, gain: 0.25 });
      if (kind === 'peek') tone(300, 0.3, { type: 'triangle', to: 900, gain: 0.2 });
      if (kind === 'stick') tone(520, 0.08, { type: 'triangle', to: 300, gain: 0.3 });
      if (kind === 'lights') [300, 380, 460].forEach((f, i) => tone(f, 0.12, { type: 'triangle', gain: 0.25, delay: i * 0.1 }));
      if (kind === 'show' || kind === 'close') [180, 180, 180].forEach((f, i) => tone(f, 0.06, { gain: 0.3, delay: i * 0.08 }));
      if (kind === 'close') [659, 880].forEach((f, i) => tone(f, 0.18, { type: 'triangle', gain: 0.2, delay: 0.3 + i * 0.1 }));
    },
    hud: (f) => ({
      title: `Pin the Tail · Round ${f.round} of ${ROUNDS}`, info: ANIMALS[f.animal].name.replace('the ', 'The '),
      scores: g.players.map((p, i) => ({ name: p.name, color: p.color, text: String(f.score[i] + (f.ph === 'reveal' && f.order.slice(0, f.shown).includes(i) ? f.pts[i] : 0)), active: f.ph === 'blind' && !f.pins[i]?.[2], off: !f.on[i] })),
      clock: f.ph === 'blind' ? f.left : null, prompt: f.ph === 'look' || f.ph === 'intro' ? 'Put your tail on the ring. Remember where it goes!' : f.ph === 'spin' ? 'Lights off! The picture is moving!' : f.ph === 'blind' ? 'Find the spot again in the dark, then tap your phone' : '',
    }),
    phoneState(p) {
      const i = g.players.indexOf(p), color = p.color, ph = g.phase;
      const status = `${p.score} points`; // one middle for the whole game: the one that was lined up
      let pad;
      if (ph === 'intro' || ph === 'look') pad = { icon: 'eye', big: 'Look!', small: 'Put your tail on the ring', color };
      else if (ph === 'spin') pad = { icon: 'blind', big: 'Lights off!', small: 'The picture is moving', color };
      else if (ph === 'blind') pad = p.stuck ? { icon: 'still', big: 'Pinned!', small: 'Wait for the lights', color } : { icon: 'pin', big: 'TAP TO PIN', small: 'Where does the tail go now?', color, fire: 1 };
      else if (ph === 'reveal') { const mine = p.pins.find((q) => q[0] === g.round); pad = { icon: 'star', big: g.order.slice(0, g.shown).includes(i) && mine ? `+${mine[3]}` : 'Lights on!', small: 'Look at the big screen', color }; }
      if (pad && !('fire' in pad)) pad.fire = 0; // a thumb pins it, never a flick
      return { yourTurn: ph === 'blind' && !p.stuck, detect: 'hunt', stroke: 'centre', status, prompt: pad?.big ?? 'Game over', ...(pad && { pad }) };
    },
  });
}
