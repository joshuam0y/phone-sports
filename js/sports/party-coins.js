// Party game: coins drop all over the roof. Most coins when the time is up.
import { STEP, clamp } from './runner-match.js';
import { add } from '../tally.js';

const BOXES = [[-4, 1.6, 2.6], [4, -1.6, 2.6], [0, 0, 2.2]]; // x, z, wide; one jump high
/** The roof with three boxes on it, for the games where nobody can fall off. */
export const deck = () => ({ still: BOXES, pieces: [{ x: 0, y: 0, z: 0, w: 17, d: 13, h: 0.8, look: 'deck' }, ...BOXES.map(([x, z, w]) => ({ x, y: 1.1, z, w, d: w, h: 1.1, look: 'box' }))] });
export const COINS = {
  id: 'coins', name: 'Coin grab', how: 'Run into the coins. The big one counts three!', time: 35, build: deck,
  start(g) { g.next = 0; g.big = 7; g.coin = 0; for (let i = 0; i < 9; i++) COINS.drop(g, 0); },
  /** kind 0: a coin; 1: the big one, up on a box. */
  drop(g, kind) {
    let x = 0, z = 0, y = 0; for (let i = 0; i < 8; i++) { if (kind) { [x, z] = BOXES[Math.floor(g.random() * BOXES.length)]; } else { x = (g.random() * 2 - 1) * 7; z = (g.random() * 2 - 1) * 5; } if (!g.runners.some((r) => Math.abs(r.x - x) + Math.abs(r.z - z) < 1.8) && !g.things.some((q) => Math.abs(q.x - x) + Math.abs(q.z - z) < 1.2)) break; }
    y = g.world.under(x, z, 3, 0, 0)?.y ?? 0; g.things.push({ id: ++g.coin, x: Math.round(x * 100) / 100, y, z: Math.round(z * 100) / 100, kind });
  },
  step(g, t) {
    g.next -= STEP; g.big -= STEP; if (g.next <= 0) { g.next = clamp(0.42 - t * 0.006, 0.2, 1); if (g.things.length < 16) COINS.drop(g, 0); } if (g.big <= 0) { g.big = 6; if (!g.things.some((q) => q.kind)) COINS.drop(g, 1); }
    for (const r of g.runners) g.things = g.things.filter((q) => {
      const dx = q.x - r.x, dz = q.z - r.z, reach = q.kind ? 1.05 : 0.85; if (dx * dx + dz * dz > reach * reach || r.y - q.y > 1.3 || q.y - r.y > 1) return true;
      const n = q.kind ? 3 : 1; r.count += n; add(g.of(r), 'coins', n); g.event(q.kind ? 'jewel' : 'coin', '', r.i); if (q.kind) g.feel(r, 'good', '3 coins!'); return false;
    });
  },
  wish(g, r) { let best = null, top = Infinity; for (const q of g.things) { const v = (Math.abs(q.x - r.x) + Math.abs(q.z - r.z)) * (1 + g.random() * (1.5 - g.skill.pace) * r.own.slow) / (q.kind ? 1 + r.own.greed : 1); if (v < top) { top = v; best = q; } } return best && { x: best.x, z: best.z }; },
  score: (r) => r.count, words: (r) => `${r.count} ${r.count === 1 ? 'coin' : 'coins'}`,
  say: (g, r) => (r.count ? `${r.count} ${r.count === 1 ? 'coin' : 'coins'}` : 'Run into the coins!'),
};
