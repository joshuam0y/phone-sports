// Party game: every tile falls a moment after somebody stood on it. Last one up wins.
import { STEP } from './runner-match.js';

const SIZE = 2, COLS = 8, ROWS = 6, SHAKE = 1.05, LAST = 25; // seconds from the first foot to the fall
export const TILES = {
  id: 'tiles', name: 'Falling tiles', how: 'Keep moving! Tiles fall after you step on them.', time: 40, open: true, shake: SHAKE,
  build: () => ({ still: [], pieces: Array.from({ length: COLS * ROWS }, (_, i) => ({ x: (i % COLS - (COLS - 1) / 2) * SIZE, y: 0, z: (Math.floor(i / COLS) - (ROWS - 1) / 2) * SIZE, w: SIZE - 0.08, d: SIZE - 0.08, h: 0.4, tile: true, look: 'tile' })) }),
  world(w) { w.gone = (p, t) => { const at = w.tiles.get(p.id); return at !== undefined && t - at > SHAKE; }; }, // and they stay away
  start(g) { g.drop = 9; },
  step(g, t) {
    if (t < LAST) for (const [id, at] of g.world.tiles) if (t - at > SHAKE + 1.7 + t * 0.07) g.world.tiles.delete(id); // a new one comes up, until the end is near
    g.drop -= STEP; if (g.drop <= 0) { g.drop = Math.max(0.22, 1.1 - t * 0.025); const left = t > 8 ? g.world.pieces.filter((p) => !g.world.tiles.has(p.id)) : []; if (left.length) g.world.tiles.set(left[Math.floor(g.random() * left.length)].id, t); } // so that it never takes long
    for (const r of g.runners) if (!r.gone && !r.out && r.y < -3.6) {
      const safe = g.world.pieces.filter((p) => !g.world.tiles.has(p.id)), to = safe[Math.floor(g.random() * safe.length)]; g.event('splash', '', r.i);
      if (r.bubbles > 0 && to) g.save(r, to.x, 0, to.z); else g.lose(r, t, 'Splash!');
    }
  },
  over: (g) => g.alive().length < 2,
  /** The next good tile: one nobody was on, with many such beside it. */
  wish(g, r, t) {
    const { pieces, tiles } = g.world, fresh = (p) => !tiles.has(p.id); let best = null, top = -Infinity;
    for (const p of pieces) { if (g.world.gone(p, t + 0.35)) continue; const d = Math.max(Math.abs(p.x - r.x), Math.abs(p.z - r.z)); if (d > SIZE * 2.2) continue; let v = (fresh(p) ? 3 : 0) - d * 0.9 + g.random() * (1.4 - g.skill.pace) * r.own.slow; for (const q of pieces) if (fresh(q) && Math.abs(q.x - p.x) < SIZE * 1.5 && Math.abs(q.z - p.z) < SIZE * 1.5) v += 0.22; if (v > top) { top = v; best = p; } }
    return best && { x: best.x + (g.random() - 0.5) * 0.7, z: best.z + (g.random() - 0.5) * 0.7 };
  },
  score: (r) => (r.gone ? r.gone : 99), words: (r) => (r.gone ? `${Math.round(r.gone)} s` : 'Last one up!'),
  say: (g, r) => (r.gone ? 'Splash! Cheer for the others' : 'Keep moving!'),
};
