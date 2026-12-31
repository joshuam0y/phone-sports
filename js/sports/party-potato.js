// Party game: a hot ball goes round. Touch somebody to give it away; who holds it when it pops is out. Last one in wins.
import { STEP } from './runner-match.js';
import { add } from '../tally.js';
import { deck } from './party-coins.js';
import { chase, run } from './party-tag.js';

const FREE = 1; // seconds before it can come back
export const POTATO = {
  id: 'potato', name: 'Hot ball', how: 'Got the ball? Touch somebody to pass it before it pops!', time: 45, build: deck,
  start(g) { g.fuse = null; g.wait = 0; },
  /** A new ball: seldom to a person first. */
  serve(g) { const all = g.alive(), cpu = all.filter((r) => r.who < 0), from = cpu.length && g.random() < 0.6 ? cpu : all, long = Math.max(4.2, 7.4 - g.clock * 0.09) * (0.8 + g.random() * 0.4); g.fuse = { left: long, long }; take(g, from[Math.floor(g.random() * from.length)]); },
  step(g, t) {
    if (!g.fuse) { g.heat = 0; g.wait -= STEP; if (g.wait <= 0 && g.alive().length > 1) POTATO.serve(g); return; }
    g.fuse.left -= STEP; g.heat = 1 - g.fuse.left / g.fuse.long; const r = g.runners.find((q) => q.it); if (!r) { g.fuse = null; return; }
    if (g.fuse.left <= 0) { g.event('pop', '', r.i); g.lose(r, t, 'Pop! You are out'); g.fuse = null; g.wait = 0.9; return; }
    const to = r.free > 0 ? null : g.runners.find((q) => !q.it && !q.gone && q.free <= 0 && g.near(r, q)); if (to) { r.it = 0; r.free = FREE; r.pace = r.who < 0 ? g.skill.pace : 1; add(g.of(r), 'passed'); g.feel(r, 'good', 'Passed on!'); take(g, to); }
  },
  over: (g) => g.alive().length < 2,
  wish: (g, r) => (r.it ? chase(g, r) : run(g, r)),
  score: (r) => (r.gone ? r.gone : 99), words: (r) => (r.gone ? `Out after ${Math.round(r.gone)} s` : 'Still in!'),
  say: (g, r) => (r.gone ? 'Pop! Cheer for the others' : r.it ? 'You have the ball! Touch somebody' : 'Run from the ball!'),
};
function take(g, r) { r.it = 1; r.free = 0.35; r.pace = (r.who < 0 ? g.skill.pace : 1) * 1.12; g.event('it', '', r.i); g.feel(r, 'bad', 'You have the ball!'); }
