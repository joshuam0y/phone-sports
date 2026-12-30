// Kart racing: twelve karts, eight tracks, silly items. See docs/SPORTS.md.
import { createKarts, TEAMS, ITEMS, MODES, nth, TIMES, GARAGE, DRIFT, garageButtons } from './kart-core.js';
import { createKartScene } from './kart-scene.js';
import { createShell } from './shell.js';
import { musicMood } from '../kart-music.js';

/** One line on the big screen while everybody waits for Go. */
const NOTE = { teams: 'Flamingos against Dolphins. Every place counts!', trial: 'Race the ghost of the best lap!', battle: 'Hit the others with items. Keep your hearts!' };

export const SPORTS = [{ id: 'karts', name: 'Karts', controller: 'steer', minPlayers: 1, maxPlayers: 8, modes: MODES.map((m) => ({ ...m })) }];

export function createSport({ mode, canvas, players, send = () => {}, toast = () => {}, sound, random = Math.random, watching = false, here = () => null, way = 'race' }) {
  const g = createKarts({ mode, players, random, way }), { racers, track } = g, solo = g.players.length === 1, battle = g.way === 'battle', many = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const scene = createKartScene(canvas, { players: g.players, mode: g.mode, racers, way: g.way, note: NOTE[g.way] });
  // Friends at other computers see their own kart there: this screen is only split for the people who sit at it.
  const view = { ...scene, get stage() { return scene.stage; }, render(f, dt) { const mine = here(), own = mine && f.view.filter((k) => mine.has(k)); scene.render(own?.length ? { ...f, view: own } : f, dt); } };
  const tune = { over: 0 };
  const tone = (...a) => sound?.tone?.(...a), noise = (...a) => sound?.noise?.(...a), row = (n) => (n ? Math.floor(n) : 0);
  const person = (who) => row(who) < g.players.length && who !== null; // only what happens to people is heard, or it is one long din
  const shell = createShell({
    id: 'karts', g, view, watching, toast, sound, plain: ['t', 'left', 'k', 'ghosts'], lists: ['things'], whole: true, rows: { k: 24, ghosts: 5, things: 6, looks: 5, view: 0 },
    // 'good:Boost!' is a flash with words of its own
    send: (id, msg) => { const [kind, say] = msg.t === 'feel' ? String(msg.kind).split(':') : []; send(id, kind ? { ...msg, kind, ...(say && { say }) } : msg); },
    tick(f, dt) {
      if (!sound?.kartMusic) return;
      const on = f.ph !== 'over' || tune.over < 6;
      if (f.ph === 'over') tune.over += dt; else tune.over = 0;
      sound.kartMusic(on ? (battle ? 'candy' : g.mode) : null);
      const mood = musicMood(f, track.laps, tune);
      sound.kartMood?.(on ? mood.level : 0, mood.heat);
    },
    react(kind, text, who) {
      if (kind === 'count') tone(440, 0.22, { type: 'triangle', gain: 0.3 });
      if (kind === 'go') { tone(880, 0.6, { type: 'triangle', gain: 0.34 }); noise(0.7, 500, 0.3); }
      if (kind === 'last lap') { if (person(who)) [784, 784, 1047].forEach((f, i) => tone(f, 0.16, { type: 'triangle', gain: 0.2, delay: i * 0.13 })); }
      if (kind === 'over') [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.32, { type: 'triangle', gain: 0.2, delay: i * 0.1 }));
      if (!person(who)) return;
      if (kind === 'boost') { noise(0.5, 1500, 0.35); tone(220, 0.45, { type: 'sawtooth', to: 660, gain: 0.08 }); }
      if (kind === 'box') [660, 880, 1175].forEach((f, i) => tone(f, 0.09, { type: 'triangle', gain: 0.16, delay: i * 0.06 }));
      if (kind === 'use') { tone(500, 0.16, { type: 'triangle', to: 900, gain: 0.2 }); }
      if (kind === 'soda') noise(0.8, 2200, 0.4);
      if (kind === 'snack') tone(110, 0.5, { type: 'triangle', to: 220, gain: 0.35 });
      if (kind === 'scrape') { noise(0.3, 3200, 0.22); tone(180, 0.2, { type: 'sawtooth', to: 140, gain: 0.05 }); }
      if (kind === 'hit') { tone(620, 0.5, { type: 'triangle', to: 130, gain: 0.3 }); noise(0.18, 700, 0.6); }
      if (kind === 'bump') { tone(120, 0.1, { type: 'triangle', to: 60, gain: 0.35 }); noise(0.05, 600, 0.4); }
      if (kind === 'flip') { tone(420, 0.22, { type: 'triangle', to: 900, gain: 0.16 }); }
      if (kind === 'hop' || kind === 'trick') tone(330, 0.12, { type: 'triangle', to: 560, gain: 0.14 });
      if (kind === 'land') { tone(100, 0.12, { type: 'triangle', to: 50, gain: 0.3 }); noise(0.07, 400, 0.4); }
      if (kind === 'shield') tone(700, 0.18, { to: 1400, gain: 0.14 });
      if (kind === 'ride') [784, 988, 1319, 988, 1319].forEach((f, i) => tone(f, 0.12, { type: 'triangle', gain: 0.16, delay: i * 0.08 }));
      if (kind === 'ducks' || kind === 'quack') for (const d of kind === 'ducks' ? [0, 0.12, 0.24] : [0]) tone(520, 0.1, { type: 'sawtooth', to: 330, gain: 0.09, delay: d });
      if (kind === 'gum') tone(180, 0.5, { type: 'triangle', to: 520, gain: 0.26 });
      if (kind === 'rod') { noise(0.35, 2600, 0.18); tone(300, 0.35, { type: 'triangle', to: 900, gain: 0.16 }); }
      if (kind === 'best') [784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.2, { type: 'triangle', gain: 0.18, delay: i * 0.09 }));
      if (kind === 'out') [523, 440, 349, 262].forEach((f, i) => tone(f, 0.2, { type: 'triangle', gain: 0.2, delay: i * 0.13 }));
      if (kind === 'pop') tone(1200, 0.18, { to: 300, gain: 0.14 });
      if (kind === 'lap') tone(988, 0.25, { type: 'triangle', gain: 0.18 });
      if (kind === 'finish') { [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.25, { type: 'triangle', gain: 0.2, delay: i * 0.09 })); sound?.cheer?.(0.8); }
    },
    hud: (f) => {
      const me = f.k[0] ?? [], ended = f.left >= 0 && f.ph === 'race' && !battle;
      return {
        title: track.name, info: battle ? '' : solo ? (f.ph === 'grid' ? `${track.laps} laps` : f.ph === 'race' && !me[16] ? g.show(f.t) : '') : `${track.laps} laps`,
        // Everybody's own pane shows lap, place and item already.
        scores: solo ? [] : g.players.map((p, i) => ({ name: p.name, color: p.color, text: nth(f.k[i]?.[15] ?? 1), active: false, off: !f.on[i] })),
        prompt: f.ph === 'garage' ? 'Make your kart on your phone' : f.ph === 'grid' ? 'Hold it sideways, like a steering wheel' : ended && f.left <= TIMES.LAST - 2 ? `Race ends in ${Math.ceil(f.left)}` : '',
      };
    },
    phoneState(p0) {
      const k = g.karts[g.slotOf(p0.id)], ready = g.charged(k), big = ready && k.charge > DRIFT.lots, hand = !g.players[g.slotOf(p0.id)].driftAuto, jump = k.air && !k.hop && !k.trick, drift = { id: 'drift', label: big && hand ? 'Big boost!' : ready ? 'Boost!' : jump ? 'Trick!' : 'Drift' };
      if (battle && g.phase === 'race') return { yourTurn: true, detect: 'steer', status: k.out ? 'Tiny kart' : many(k.hearts, 'heart'),
        prompt: k.gum > 0 ? 'Stuck in gum…' : k.item ? 'Tap Use to throw it!' : k.out ? 'You can still throw things!' : 'Drive into a box', buttons: [drift, { id: 'flip' }, ...(k.item ? [{ id: 'item', label: ITEMS[k.item].name, pic: k.item }] : [])] };
      if (k.done && g.way === 'trial') return { detect: 'steer', prompt: 'Well driven!', status: 'All laps done' };
      if (k.done) return { detect: 'steer', prompt: `You came ${nth(k.place)}!`, status: k.team ? `Team ${TEAMS[k.team].name}` : nth(k.place) };
      if (g.phase === 'garage') {
        const p = g.players[g.slotOf(p0.id)], left = Math.max(0, Math.ceil(GARAGE - g.time)), waiting = g.players.filter((q) => !q.ready && q.connected !== false).length;
        return { yourTurn: true, detect: 'steer', garage: { look: { ...p.look }, driftAuto: p.driftAuto, ready: p.ready, left, taken: g.taken(p0.id), level: g.level }, prompt: p.ready ? `Waiting for ${waiting} more…` : 'Pick your kart, then tap Done', status: `Starts in ${left}`, buttons: garageButtons() };
      }
      if (g.phase === 'grid') return { yourTurn: true, detect: 'steer', stroke: 'lineup', prompt: 'Hold it how you like. Ready…', status: battle ? many(k.hearts, 'heart') : k.team ? `Team ${TEAMS[k.team].name}` : `${track.laps} laps`, buttons: [drift, { id: 'flip' }] };
      return { yourTurn: true, detect: 'steer', status: g.way === 'trial' ? `Lap ${k.lap} of ${track.laps}` : `${nth(k.place)} · lap ${k.lap} of ${track.laps}`, prompt: k.ride > 0 ? 'The flamingo drives. Enjoy!' : k.gum > 0 ? 'Stuck in gum…' : jump && !k.flip ? 'Flick it toward you: flip!' : ready ? (hand && !big ? 'Keep turning: bigger boost…' : 'Now steer straight!') : k.drift ? 'Keep turning…' : !k.slid && k.lap === 1 && g.clock > 7 ? 'Next bend: turn and tap Drift' : k.item ? `Tap Use: ${ITEMS[k.item].name}` : k.lap === track.laps ? 'Last lap!' : '', buttons: [drift, { id: 'flip' }, ...(k.item ? [{ id: 'item', label: ITEMS[k.item].name, pic: k.item }] : [])] };
    },
  });
  const dispose = shell.dispose;
  return { ...shell, dispose: () => { sound?.kartMusic?.(null); dispose(); } };
}
