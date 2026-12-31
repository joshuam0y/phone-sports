import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG } from '../js/catalog.js';
import { createOutdoors, WATERS, FISH, FIGHT, BOOT, KINDS } from '../js/sports/outdoors-core.js';

const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const make = (water, seed = 3, book = new Map()) => { const g = createOutdoors({ mode: 'fish', water, book, random: seeded(seed), players: [{ id: 'a', name: 'A', color: '#123456', avatar: {} }] }); while (g.phase !== 'play') g.update(0.1); return { g, p: g.players[0], book }; };
/** Someone who does what the phone says: reels, stops at red, leans against the fish, pulls up when it bites or jumps. */
function fish(g, p, seconds, pullsUp = true, power = 1) {
  const seen = new Set(), leaps = []; let was = '';
  for (let i = 0; i < seconds * 30 && g.phase === 'play'; i++) {
    if (p.fs === 'cast') g.input('a', { t: 'cast', power });
    if (p.fs === 'bite' || (p.leap > 0 && p.leap < 2.2 && pullsUp)) g.input('a', { t: 'jerk' });
    if (p.fs === 'reel') g.input('a', { t: 'reel', v: p.red || p.leap > 0 ? 0 : 1, tilt: -p.pull });
    g.update(1 / 30); if (p.leap > 0 && !was) leaps.push(p.fish); was = p.leap > 0;
    if (p.fs === 'show') seen.add(p.fish);
  }
  return { seen, leaps };
}

test('three waters, each with its own fish and a rare one, all on the menu', () => {
  assert.deepEqual(CATALOG.find((s) => s.id === 'fishing').options.find((o) => o.id === 'water').choices.map((c) => c.id), WATERS.map((w) => w.id));
  const all = WATERS.flatMap((w) => w.fish.filter((f) => f !== BOOT)); assert.equal(new Set(all).size, all.length); assert.equal(all.length, KINDS);
  for (const w of WATERS) assert.ok(w.fish.some((f) => FIGHT[f].rare && FIGHT[f].leaps?.length), w.id);
  assert.equal(new Set(FIGHT.map((f) => f.fun)).size, FISH.length);
});

for (const w of WATERS) test(`${w.id}: only its own fish bite, the common ones often, and a careful player lands them`, () => {
  const seen = new Set(); let caught = 0, rare = 0; for (let s = 1; s <= 14; s++) { const { g, p } = make(w.id, s * 91); assert.equal(g.frame().water, WATERS.indexOf(w)); for (const f of fish(g, p, 999).seen) { seen.add(f); if (FIGHT[f].rare) rare++; } caught += p.caught; }
  for (const f of seen) assert.ok(w.fish.includes(f), `${f} in ${w.id}`);
  assert.ok(seen.size >= 5 && caught / 14 >= 4, `${seen.size} kinds, ${(caught / 14).toFixed(1)} each time`); assert.ok(rare >= 1, 'somebody met a rare one');
});

test('the collection counts every kind once and stays for the visit, over all waters', () => {
  const book = new Map(); let had = 0;
  for (const [i, w] of WATERS.entries()) { const { g, p } = make(w.id, 40 + i, book); fish(g, p, 999); const n = g.kinds(p); assert.ok(n > had && n <= KINDS); assert.equal(g.frame().book[0], n); had = n; }
  assert.equal(book.get('a').has(BOOT), false);
});

test('a rare fish jumps: pulling up brings it closer, doing nothing is forgiven', () => {
  const at = (pull) => { const { g, p } = make('sea'), rare = WATERS.find((w) => w.id === 'sea').fish.find((f) => FIGHT[f].rare); Object.assign(p, { fs: 'reel', fish: rare, ft: 0, prog: FIGHT[rare].leaps[0] - 0.01, leaps: 0, leap: 0, pull: 0, pullFor: 9 });
    while (!p.leap) { g.input('a', { t: 'reel', v: 1 }); g.update(1 / 30); } const before = p.prog; assert.ok(g.frame().fight[0][4] > 0); assert.match(p.said, /PULL UP/); if (pull) g.input('a', { t: 'jerk' }); while (p.leap > 0) g.update(1 / 30); assert.equal(p.fs, 'reel'); return p.prog - before; };
  assert.ok(at(true) > 0.1); const late = at(false); assert.ok(late < 0 && late > -0.15);
});
