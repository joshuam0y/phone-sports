// A grand prix: four tracks in a row with the same karts, and a table of points between them. Pure, no DOM.
import { MODES } from './kart-tracks.js';
import { POINTS, nth } from './kart-core.js';

export const LEGS = 4;
/** Four different tracks: the picked ones ('park-moon-city-candy'), or the first one and three that go with it. The same on every screen. */
export function prixTracks(first, picked = null) { const own = String(picked ?? '').split('-'); if (own.length === LEGS && new Set(own).size === LEGS && own.every((id) => MODES.some((m) => m.id === id))) return own; const at = Math.max(0, MODES.findIndex((m) => m.id === first)); return [0, 3, 6, 1].map((n) => MODES[(at + n) % MODES.length].id); }

/** racers: {name, color, who}, who -1 for a computer. */
export function createPoints(racers) {
  const sum = racers.map(() => 0), won = racers.map(() => 0); let gain = racers.map(() => 0), last = racers.map((_, i) => i);
  const order = () => racers.map((_, i) => i).sort((a, b) => sum[b] - sum[a] || won[b] - won[a] || last.indexOf(a) - last.indexOf(b));
  return {
    /** standing: racers in the order they came home. */
    add(standing) { last = [...standing]; gain = racers.map(() => 0); standing.forEach((i, n) => { gain[i] = POINTS[n] ?? 0; sum[i] += gain[i]; }); if (standing.length) won[standing[0]]++; },
    of: (i) => sum[i], place: (i) => order().indexOf(i) + 1,
    /** The table, best first: [name, points, points of the last race, person, color]. */
    table: () => order().map((i) => [racers[i].name, sum[i], gain[i], racers[i].who >= 0 ? 1 : 0, racers[i].color]),
    result(ids) {
      const by = order(), top = racers[by[0]], people = by.filter((i) => racers[i].who >= 0), mine = by.indexOf(people[0]);
      return { headline: true, title: top.who >= 0 ? `${top.name} wins the grand prix!` : people.length > 1 ? `${top.name} wins! Best of you: ${racers[people[0]].name}, ${nth(mine + 1)}` : `You came ${nth(mine + 1)}!`,
        places: people.map((i) => [ids[racers[i].who]]),
        rows: by.map((i, n) => ({ name: racers[i].name, text: `${nth(n + 1)} · ${sum[i]} points`, winner: n === 0, cpu: racers[i].who < 0, color: racers[i].color })) };
    },
  };
}
