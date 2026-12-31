// The courses of the obstacle race, as plain data for runner-core.js. x right, y up, z ahead, metres. Pure.
import { createWorld } from './runner-core.js';

/** A pencil that walks along: every piece starts where the last one ended. */
function draw(id, name, sea, help) {
  const pieces = [], hits = [], checks = []; let z = -8, x = 0, y = 0, seed = 1;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const c = {
    /** A floor. to: { w, d, h, x, y } and what it does (move, belt, pad, tile, look). */
    deck(d, o = {}) { x = o.x ?? x; y = o.y ?? y; pieces.push({ ...o, x, y, z: z + d / 2, w: o.w ?? 8, d, h: o.h ?? 0.7, look: o.look ?? 'deck' }); z += d; return c; },
    gap(d) { z += d; return c; },
    /** A place to start again: at the start of the next floor. */
    check() { checks.push({ x: null, y: 0, z: z + 1.6, i: pieces.length }); return c; },
    /** back: metres before the end of the floor that was drawn last. */
    bar(back, o) { hits.push({ kind: 'bar', x: o.x ?? x, y: y + (o.up ?? 0.5), z: z - back, arms: 2, phase: next() * 6, ...o, len: o.len }); return c; },
    hammer(back, o) { const len = o.len ?? 5; hits.push({ kind: 'hammer', len, size: 0.95, swing: 0.95, phase: 0, ...o, x: (o.x ?? x), y: y + len + (o.size ?? 0.95) + 0.12, z: z - back }); return c; },
    move(axis, amp, period, phase = 0) { pieces.at(-1).move = { axis, amp, period, phase }; return c; },
    /** Tiles beside each other in rows; a word of holes: '.' is none. */
    tiles(rows, size, space = 0.12) { for (const row of rows) { const n = row.length; [...row].forEach((q, i) => { if (q !== '.') pieces.push({ x: x + (i - (n - 1) / 2) * size, y, z: z + size / 2, w: size - space, d: size - space, h: 0.35, tile: true, look: 'tile' }); }); z += size; } return c; },
    /** The harder way beside the last floor, for whoever dares: [metres from its end to the middle, wide, deep, up, belt]. */
    short(list, side) { for (const [at, w, d, up, belt] of list) pieces.push({ x: x + side, y: y + up, z: z + at, w, d, h: 0.5, look: 'gold', ...(belt && { belt }) }); return c; },
    done() {
      const flag = z + 5; c.deck(26, { w: 14, look: 'goal' }); checks.forEach((k) => { const p = pieces[k.i]; k.x = p.x; k.y = p.y; });
      return { id, name, sea, help, pieces, hits, checks, flag, start: 0, end: z };
    },
  };
  return c;
}

/** About a minute. Wide, few gaps and a hand at the edges; the golden stones beside the belt that runs the wrong way are the quick way, for the brave. */
function pier() {
  return draw('pier', 'Sunset Pier', -4.5, true)
    .deck(30, { w: 12, look: 'start' })
    .gap(1.7).check().deck(14, { w: 9 }).deck(5, { w: 9, y: 0.35 }).deck(5, { w: 9, y: 0.7 }).deck(9, { w: 9, y: 1.05 })
    .gap(1.9).check().deck(15, { w: 9, y: 0.6 })
    .deck(16, { w: 7, belt: 2.6, look: 'belt' })
    .gap(1.8).check().deck(13, { w: 10, y: 0.6 }).hammer(7, { period: 4.2, len: 5.2, swing: 0.9 })
    .deck(16, { w: 7, belt: -2.6, look: 'belt' })
    .short([[-14.6, 1.5, 2.2, 0.9], [-10.2, 1.5, 2.2, 1.3], [-4.2, 1.3, 5.2, 1.3, 5]], 5.6)
    .deck(9, { w: 13 })
    .gap(1.6).deck(6, { w: 6 }).move('x', 1.6, 6).gap(1.6).deck(6, { w: 6 }).move('x', 1.6, 6, 0.5)
    .gap(1.6).check().deck(12, { w: 9, y: 0.6 })
    .deck(3, { w: 9, pad: 14.5, look: 'pad' })
    .gap(1.2).deck(15, { w: 9, y: 3.2 }).bar(6, { len: 4, speed: 0.95 })
    .gap(1.8).check().deck(8, { w: 9, y: 2.6 })
    .deck(14, { w: 2.6, look: 'beam' })
    .deck(8, { w: 9 })
    .gap(1.2).tiles(['###', '###', '###', '###'], 3)
    .gap(1.2).check().deck(14, { w: 9, y: 2.2 }).hammer(8, { period: 4.6, len: 5.2, swing: 0.9, phase: 0.25 })
    .gap(1.8).deck(6, { w: 6.5, y: 2.2 }).move('y', 0.8, 5)
    .gap(1.7).check().deck(12, { w: 9, y: 1.4 })
    .deck(14, { w: 7, belt: 2.6, look: 'belt' })
    .gap(1.9).deck(15, { w: 9, y: 0.8 }).bar(7, { len: 4, speed: -1.05 })
    .gap(1.8).check().deck(18, { w: 9, y: 0.8 })
    .gap(1.7).done();
}
/** For who knows the pier: longer, narrower and more to dodge, with two golden ways. The first two falls at a place are your own; then there is a hand at the edges here too. */
function night() {
  return draw('night', 'Midnight Marina', -4.5, 'late')
    .deck(26, { w: 12, look: 'start' })
    .gap(2.2).check().deck(9, { w: 6 }).gap(2.4).deck(9, { w: 6, y: 0.6 }).gap(2.4).deck(9, { w: 6, y: 1.2 })
    .gap(2).check().deck(12, { w: 9, y: 1.2 }).bar(6, { len: 4, speed: 1.15 })
    .gap(1.6).tiles(['####', '#..#', '####', '.##.', '####'], 2.6)
    .gap(1.6).check().deck(9, { w: 9, y: 1.2 })
    .gap(1.8).deck(5, { w: 4.5 }).move('x', 2.2, 5.6).gap(1.8).deck(5, { w: 4.5 }).move('x', 2.2, 5.6, 0.5).gap(1.8).deck(5, { w: 4.5 }).move('x', 2.2, 5.6)
    .gap(1.8).check().deck(20, { w: 9, y: 1.2 }).hammer(14, { period: 3.9, len: 5.2, swing: 0.9 }).hammer(6, { period: 3.9, len: 5.2, swing: 0.9, phase: 0.5 })
    .deck(18, { w: 7, belt: -3, look: 'belt' })
    .short([[-16.4, 1.4, 2, 0.9], [-12.2, 1.4, 2, 1.4], [-7.8, 1.4, 2, 1.4], [-3.4, 1.4, 3.6, 1.4, 5]], 5.6)
    .deck(8, { w: 13 })
    .deck(3, { w: 9, pad: 15, look: 'pad' })
    .gap(1.4).check().deck(9, { w: 8, y: 4.4 })
    .deck(16, { w: 2, look: 'beam' })
    .deck(7, { w: 8 })
    .gap(2.2).deck(5.5, { w: 5.5, y: 4 }).move('y', 0.9, 4.6).gap(2).deck(5.5, { w: 5.5, y: 4 }).move('y', 0.9, 4.6, 0.5)
    .gap(1.9).check().deck(15, { w: 9, y: 3.2 }).bar(8, { len: 4, speed: -1.25 })
    .gap(2.2).deck(8, { w: 6, y: 2.4 }).gap(2.4).deck(8, { w: 6, y: 1.6 })
    .gap(1.8).check().deck(16, { w: 7, belt: 3, look: 'belt' })
    .gap(2.6).tiles(['###', '###', '#.#', '###'], 2.8)
    .gap(1.6).check().deck(22, { w: 9, y: 0.8 }).hammer(15, { period: 4.1, len: 5.2, swing: 0.9 }).bar(5, { len: 4, speed: 1.1 })
    .gap(2).done();
}
export const COURSES = { pier, night };
export const courseOf = (id) => (COURSES[id] ?? pier)();
export const worldOf = (course) => createWorld(course);
