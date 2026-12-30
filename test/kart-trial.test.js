// Time trial: people only, no items, and the best lap of this visit drives along as a ghost.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createKarts } from '../js/sports/kart-core.js';
import { wrapAngle } from '../js/sports/kart-tracks.js';
import { fits, tidy } from '../js/sports/shell.js';

const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const people = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Player ${i + 1}`, color: '#123456', avatar: {} }));
function drive(n, ghosts, look = 15, watch = () => {}) {
  const g = createKarts({ mode: 'park', way: 'trial', players: people(n), random: seeded(4), ghosts });
  for (const p of g.players) g.input(p.id, { t: 'button', id: 'done' });
  for (let i = 0; i < 9000 && g.phase !== 'over'; i++) {
    g.players.forEach((p, q) => { const k = g.karts[q], c = g.track.at(k.s + look + q * 9); g.input(p.id, { t: 'steer', x: Math.max(-1, Math.min(1, wrapAngle(Math.atan2(c.x - k.x, k.z - c.z) - k.dir) * 2)) }); });
    g.update(1 / 30); watch(g);
  }
  for (let i = 0; i < 40; i++) g.update(1 / 30);
  return g;
}

test('time trial: only people, no items, three laps, and the ghost is the best lap so far', () => {
  const ghosts = new Map(), own = createKarts({ mode: 'park', way: 'trial', players: people(2) }).frame(); let shown = 0, first = 0, near = 1e9, n = 0;
  const g = drive(2, ghosts, 15, (g) => {
    const f = JSON.parse(JSON.stringify(g.frame())); if (n++ % 20 === 0) assert.ok(fits(tidy(f), own, {}, { k: 24, ghosts: 5, things: 6, looks: 5, view: 0 }), 'a friend\'s screen takes it');
    if (g.phase !== 'race') return; if (g.karts[0].lap === 1 && f.ghosts[0][4]) first++; if (f.ghosts[0][4]) { shown++; near = Math.min(near, Math.hypot(f.ghosts[0][0] - f.k[0][0], f.ghosts[0][2] - f.k[0][2])); }
    assert.ok(g.karts.every((k) => !k.item)); assert.match(f.boxes, /^0+$/);
  });
  assert.equal(g.karts.length, 2); assert.equal(first, 0, 'no ghost before there is a lap'); assert.ok(shown > 300); assert.ok(near < 30, 'it starts where you start');
  const best = ghosts.get('park'); assert.ok(best.time > 25 && best.time < 45, `${best.time}`); assert.ok(Math.abs(best.path.length / 10 - best.time) < 0.4, 'the whole lap');
  assert.ok(Math.abs(best.time - Math.min(...g.players.map((p) => p.tally.lap))) < 1e-9);
  const r = g.result(); assert.match(r.title, /^Player [12] had the best lap!$/); assert.equal(r.rows.length, 2); assert.equal(r.places.length, 2); assert.ok(r.lowWins);
});

test('time trial: the next race of the visit starts with that ghost, and only a faster lap takes its place', () => {
  const ghosts = new Map([['park', { name: 'Mom', time: 5, path: Array.from({ length: 51 }, (_, i) => [i, 0, 0, 0]) }]]); let first = 0;
  const g = drive(1, ghosts, 15, (g) => { if (g.phase === 'race' && g.karts[0].lap === 1 && g.frame().ghosts[0][4]) first++; });
  assert.ok(first > 60, 'from the first lap'); assert.equal(ghosts.get('park').name, 'Mom'); assert.equal(g.frame().ghost, 'Mom 0:05.0');
  assert.match(g.result().title, /^Your best lap: 0:\d\d\.\d$/); assert.equal(g.bestKey, 'trial/park'); assert.equal(g.soloScore(), g.players[0].tally.lap);
});
