// The battle: hearts, points, tiny karts and who wins.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createKarts, HEARTS, FIGHTERS, TIMES, THING, JELLY } from '../js/sports/kart-core.js';
import { trackOf, wrapAngle, MODES } from '../js/sports/kart-tracks.js';
import { fits, tidy } from '../js/sports/shell.js';

const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const people = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Player ${i + 1}`, color: '#123456', avatar: {} }));
function fight(n, seed = 3) {
  const random = seeded(seed), g = createKarts({ mode: 'moon', way: 'battle', players: people(n), random });
  for (const p of g.players) g.input(p.id, { t: 'button', id: 'done' });
  while (g.phase !== 'race') g.update(1 / 30);
  return { g, random };
}
const drive = (g, random) => g.players.forEach((p, i) => { const k = g.karts[i], c = g.track.at(k.s + 15); g.input(p.id, { t: 'steer', x: Math.max(-1, Math.min(1, wrapAngle(Math.atan2(c.x - k.x, k.z - c.z) - k.dir) * 2)) }); if (k.item && random() < 0.03) g.input(p.id, { t: 'button', id: 'item' }); });
const puddle = (g, k, owner = 3) => { k.safe = k.spin = k.shield = k.ducks = k.big = 0; g.things.push({ id: 900, owner, age: 3, kind: THING.jelly, s: k.s, off: k.off, r: 1.5 }); g.update(1 / 60); };

test('the arena: a small closed round road that is not in the list of tracks', () => {
  const t = trackOf('arena'); assert.ok(!MODES.some((m) => m.id === 'arena')); assert.ok(t.length > 300 && t.length < 420 && t.w > 11);
  for (let s = 0; s < t.length; s += 4) assert.ok(Math.abs(t.at(s).bend) < 1 / (t.w + 8), `too tight at ${s}`);
  for (const g of t.grid) assert.ok(Math.abs(t.at(g.s).bend) < 0.012);
  for (const r of t.ramps) for (const k of [0, 10, 20]) assert.ok(Math.abs(t.at(r.s + k).bend) < 0.03, `a ramp on a bend: ${t.at(r.s + k).bend}`);
});

test('battle: three hearts, a hit takes one and gives a point, without hearts you are tiny and safe', () => {
  const { g } = fight(2), [a, b] = g.karts; g.update(1 / 60); assert.equal(g.karts.length, FIGHTERS); assert.ok(g.karts.every((k) => k.hearts === HEARTS));
  puddle(g, a, 1); assert.equal(a.hearts, 2); assert.equal(b.pts, 1); assert.ok(a.safe > 2, 'time to get away');
  g.things.length = 0; g.things.push({ id: 901, owner: 0, age: 9, kind: THING.jelly, s: a.s, off: a.off, r: 1.5 }); a.safe = a.spin = 0; g.update(1 / 60); assert.equal(a.hearts, 2, 'your own trap never hurts you');
  g.things.length = 0; puddle(g, a, 1); puddle(g, a, 1); assert.equal(a.hearts, 0); assert.ok(a.out > 0); assert.ok(g.frame().k[0][11] < 0.7, 'tiny');
  puddle(g, a, 1); assert.ok(a.hearts === 0 && b.pts === 3); a.spin = 0; g.things.length = 0;
  a.item = JELLY; g.input('p0', { t: 'button', id: 'item' }); assert.equal(g.things.length, 1, 'it can still throw things');
});

test('battle: the last one with hearts wins at once', () => {
  const { g } = fight(2); g.karts.forEach((k, i) => { if (i > 1) { k.hearts = 0; k.out = 1; } }); g.karts[0].hearts = 1; puddle(g, g.karts[0], 1);
  assert.equal(g.phase, 'over'); for (let i = 0; i < 40; i++) g.update(1 / 30);
  const r = g.result(); assert.equal(r.title, 'Player 2 wins!'); assert.deepEqual(r.places, [['p1'], ['p0']]); assert.equal(r.rows[0].text, '3 hearts · 1 point'); assert.equal(r.rows.length, FIGHTERS);
});

test('battle: at most two minutes, nobody gets stuck, computers and people both have a chance, friends see it', () => {
  let won = 0, first = 0; const lengths = [];
  for (const n of [1, 1, 1, 4, 8]) {
    const { g, random } = fight(n, 7 + lengths.length * 31), own = { ...createKarts({ mode: 'moon', way: 'battle', players: people(n) }).frame() }, slow = Array(FIGHTERS).fill(0); let i = 0;
    while (g.phase !== 'over' && i++ < 6000) {
      drive(g, random); g.update(1 / 30); g.karts.forEach((k, q) => { slow[q] = k.v < 4 ? slow[q] + 1 : 0; assert.ok(slow[q] < 60, 'stuck'); });
      if (i % 30 === 0) assert.ok(fits(tidy(JSON.parse(JSON.stringify(g.frame()))), own, {}, { k: 23, things: 6, looks: 5, view: 0 }));
    }
    assert.ok(g.phase === 'over' && g.clock <= TIMES.BATTLE + 0.1); lengths.push(Math.round(g.clock)); if (g.racers[g.standing[0]].who >= 0) won++; if (n === 1) first += g.karts[0].place;
    assert.equal(g.soloScore() >= 0, true); assert.ok(g.noBest);
    if (process.env.SHOW) console.log(n, g.clock.toFixed(0), g.standing.map((x) => `${g.racers[x].who >= 0 ? 'P' : 'c'}${g.karts[x].hearts}/${g.karts[x].pts}`).join(' '));
  }
  assert.ok(lengths.every((s) => s > 25), lengths.join()); assert.ok(won > 0 || first < 18);
});
