// Party game: two are it. Touch somebody and they are it. Who was it for the shortest time wins.
import { STEP } from './runner-match.js';
import { add } from '../tally.js';
import { deck } from './party-coins.js';

const FREE = 1.6; // seconds in which somebody who just gave it away cannot get it back
export const TAG = {
  id: 'tag', name: 'Tag', how: 'Run away from whoever glows. You glow? Touch somebody!', time: 35, build: deck,
  start(g) { for (const n of [2, 6]) { const r = g.runners[(n + Math.floor(g.random() * 3)) % 8]; give(g, r, null); } }, // seldom a person first
  step(g) {
    for (const r of g.runners) if (r.it) { r.count += STEP; const to = r.free > 0 ? null : g.runners.find((q) => !q.it && !q.out && q.free <= 0 && g.near(r, q)); if (to) { r.it = 0; r.free = FREE; r.pace = TAG.pace(g, r); add(g.of(r), 'tags'); give(g, to, r); } }
  },
  pace: (g, r) => g.paceOf(r) * (r.it ? 1.1 : 1),
  wish: (g, r) => (r.it ? chase(g, r) : run(g, r)),
  score: (r) => -r.count, words: (r) => (r.count < 0.05 ? 'Never it!' : `It for ${Math.round(r.count)} s`),
  say: (g, r) => (r.it ? 'You are it! Touch somebody' : 'Run away!'),
};
export function give(g, r, from) { r.it = 1; r.free = 0.5; r.own.grudge = -1; r.pace = TAG.pace(g, r); g.event('it', '', r.i); g.feel(r, 'bad', 'You are it!'); if (from) g.feel(from, 'good', 'You got rid of it!'); }
/** Whoever is near, but some have somebody in mind and run after them for a while. */
export function chase(g, r) {
  if (g.random() < 0.12) r.own.grudge = g.random() < 0.6 ? Math.floor(g.random() * 8) : -1;
  let best = null, top = Infinity; for (const q of g.runners) if (q !== r && !q.it && !q.gone && !q.out && q.free <= 0.4) { const v = (Math.abs(q.x - r.x) + Math.abs(q.z - r.z)) * (1 + g.random() * 0.4) * (q.i === r.own.grudge ? 0.5 : 1); if (v < top) { top = v; best = q; } } return best && { x: best.x + best.vx * 0.2, z: best.z + best.vz * 0.2, hop: best.y > r.y + 0.6 };
}
/** The careful run early, the brave stand there until it gets close; and some always walk about. */
export function run(g, r) {
  const from = g.runners.filter((q) => q.it && Math.abs(q.x - r.x) + Math.abs(q.z - r.z) < r.own.fear); return from.length ? g.away(r, from) : g.random() < r.own.still ? { x: r.x, z: r.z } : { x: (g.random() * 2 - 1) * 6, z: (g.random() * 2 - 1) * 4 };
}
