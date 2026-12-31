// The levels of the side-scroller. Plain data: a list of stretches, laid one after the other from left to right. The way ahead is z, as in
// runner-core.js (the scene looks at it from the side); y is up. A new level is a new list.
import { createWorld } from './runner-core.js';

export const LEVELS = [
  { id: 'pier', name: 'Beach Pier', easy: true, sea: -7, wave: 3.7 },
  { id: 'roofs', name: 'Neon Rooftops', easy: false, sea: -9, wave: 4.5 },
];
const WIDE = 5, HOP = { near: 3, far: 3.8 };

/**
 * fast(length): a strip that speeds you up. star: a super star on a floor. A coin that is big counts five.
 * go(length, {up, coins, walk, shelf, check}): a floor; up: that much higher than the last one; walk: creatures on it; shelf: a board above it with coins; check: a flag to start again at.
 * gap(length): nothing, with an arc of coins over it. slide(amp, period): a board that goes to and fro. lift(rise, period). spring(rise). tiles(n): they fall a moment after you.
 */
function build(draw) {
  const pieces = [], coins = [], walkers = [], checks = [], stars = [], boxes = [], jets = []; let z = -8, y = 0, boxAt = -2, jetAt = 22;
  const put = (d, more = {}) => { const p = { x: 0, y, z: z + d / 2, w: WIDE, d, h: 0.6, look: 'floor', ...more }; pieces.push(p); return p; };
  const row = (from, to, up = 0.9, step = 1.5) => { const n = Math.max(1, Math.floor((to - from) / step)); for (let i = 0; i <= n; i++) coins.push({ z: from + (to - from) * i / n, y: y + up }); };
  const b = {
    go(d, { up = 0, coins: some = false, walk = 0, shelf = false, check = false, star = false } = {}) {
      y += up; put(d, { h: 1 });
      if (some) row(z + d * 0.25, z + d * 0.75);
      for (let i = 0; i < walk; i++) { const part = d / walk, amp = Math.min(3, part / 2 - 1.6); walkers.push({ z: z + part * (i + 0.5) + 0.8, y, amp, period: 3.4 + amp + i * 0.5, phase: i * 0.37 }); }
      if (shelf) { put(5, { y: y + 2.3, z: z + d * 0.55, h: 0.35, look: 'shelf' }); row(z + d * 0.55 - 1.6, z + d * 0.55 + 1.6, 3.2, 1.1); coins.push({ z: z + d * 0.55, y: y + 4.1, big: true }); }
      if (star) stars.push({ z: z + d * 0.5, y: y + 1.3 });
      // gifts and water jets find their places by themselves: about every 24 and 40 metres, where there is room
      if (d >= 12 && !star && z - boxAt > 22) { boxAt = z; boxes.push({ z: z + d * (shelf ? 0.2 : 0.5), y: y + 1.2 }); }
      if (d >= 14 && !walk && !shelf && !check && !star && z - jetAt > 34) { jetAt = z; jets.push({ z: z + d * 0.78, y, phase: jets.length * 0.37 % 1 }); coins.push({ z: z + d * 0.78, y: y + 4.6, big: true }); }
      if (check) checks.push({ x: 0, y, z: z + 2.2 });
      z += d; return b;
    },
    fast(d) { put(d, { h: 1, look: 'boost', belt: 5 }); z += d; return b; },
    gap(d) { for (const u of [0.15, 0.5, 0.85]) coins.push({ z: z + d * u, y: y + 1.5 + (1 - (2 * u - 1) ** 2) * 0.7 }); z += d; return b; },
    slide(amp, period) { const d = 3.6; put(d, { z: z + 1 + amp + d / 2, h: 0.45, look: 'mover', move: { axis: 'z', amp, period, phase: 0 } }); coins.push({ z: z + 1 + amp + d / 2, y: y + 2 }); z += 2 + amp * 2 + d; return b; },
    lift(rise, period) { const d = 4; z += 0.7; put(d, { y: y + rise / 2, h: 0.45, look: 'mover', move: { axis: 'y', amp: rise / 2 + 0.1, period, phase: 0.75 } }); z += d + 0.7; y += rise; return b; },
    spring(rise) { put(3.4, { h: 1 }); pieces.push({ x: 0, y: y + 0.12, z: z + 2, w: WIDE - 1, d: 1.9, h: 0.12, look: 'spring', pad: Math.sqrt(2 * 25 * (rise + 1.3)) }); for (let k = 1; k < 4; k++) coins.push({ z: z + 2, y: y + 1 + k * rise / 3, big: k === 3 }); z += 3.4; y += rise; return b; },
    tiles(n) { for (let i = 0; i < n; i++) { put(2.4, { look: 'tile', tile: true, h: 0.35 }); coins.push({ z: z + 1.2, y: y + 1 }); z += 2.6; } return b; },
  };
  draw(b); const last = pieces.at(-1);
  return { pieces, coins, walkers, checks, stars, boxes, jets, flag: z - 9, end: z, last };
}

const DRAW = {
  pier(b) {
    b.go(26, { coins: true }).go(12, { up: 0.8, star: true }).go(14, { up: -0.8, shelf: true }).gap(2.2).go(16, { coins: true }).go(18, { walk: 1 });
    b.gap(2.4).go(14, { check: true, coins: true }).spring(3).go(12, { coins: true }).fast(6).gap(3).go(14, { up: -1, coins: true }).gap(2.6).go(16, { up: -1, shelf: true }).go(20, { walk: 1, coins: true });
    b.go(12, { check: true }).slide(1.6, 5).go(16, { coins: true }).go(10, { up: 0.9 }).go(10, { up: 0.9, coins: true }).gap(2.6).go(16, { up: -1.8, coins: true });
    b.go(26, { check: true, walk: 2, star: true }).spring(2.6).go(14, { coins: true }).gap(2.6).go(14, { up: -1.3, shelf: true }).gap(2.4).go(16, { up: -1.3, coins: true });
    b.go(12, { check: true }).slide(1.6, 5).go(14, { coins: true }).go(20, { walk: 1, shelf: true }).gap(2.6).go(14, { up: 0.6, star: true }).fast(8).go(40, { coins: true });
  },
  roofs(b) {
    b.go(24, { coins: true }).gap(HOP.near).go(12, { up: 0.8, star: true }).gap(HOP.near).go(14, { up: 0.8, walk: 1 }).gap(HOP.far).go(14, { up: -1.6, shelf: true });
    b.gap(3.2).go(12, { check: true }).spring(3.6).go(8, { coins: true }).fast(6).gap(4.2).go(18, { up: -1.4, walk: 1 }).gap(3.4).go(14, { up: -1.2, coins: true }).tiles(4).go(10, { coins: true });
    b.go(10, { check: true }).slide(2.4, 5).go(12, { walk: 1 }).lift(3, 5.4).go(16, { coins: true, shelf: true }).gap(HOP.far).go(12, { up: 0.6, star: true }).gap(3.4).go(24, { up: -1.5, walk: 2 });
    b.gap(3.2).go(12, { check: true, coins: true }).tiles(5).go(12, { up: 0.5 }).slide(2, 4.6).go(8, { coins: true }).slide(2.4, 5).go(14, { walk: 1 }).spring(3.4).go(14, { shelf: true });
    b.gap(HOP.far).go(12, { up: -1.6, check: true }).gap(3.4).go(12, { up: -1, coins: true }).lift(2.6, 5).go(26, { walk: 2 }).gap(HOP.far).go(14, { up: 0.8, coins: true }).tiles(5);
    b.go(12, { check: true, coins: true }).gap(3.4).go(14, { up: -1.2, walk: 1 }).gap(3.6).go(16, { coins: true, shelf: true }).gap(3.4).go(12, { up: 0.6, star: true }).fast(8).go(36, { coins: true });
  },
};
export const levelOf = (id) => { const l = LEVELS.find((v) => v.id === id) ?? LEVELS[0]; return { ...l, ...build(DRAW[l.id]) }; };
export const worldOf = (level) => createWorld({ pieces: level.pieces, sea: Math.min(...level.pieces.map((p) => p.y)) + level.sea });
