import test from 'node:test';
import assert from 'node:assert/strict';
import { createLevels, levelOf, played } from '../js/levels.js';
import { CATALOG as SPORTS } from '../js/catalog.js';

test('every game has a level and one plain goal, and a loss still gains something', () => {
  for (const { id } of SPORTS) { const { keep, show } = played(id, null); assert.ok(keep.points > 0); assert.equal(show.level, 1); assert.ok(show.part > show.from); assert.match(show.next, /^Next: [\w ]{4,40}$/); }
});
test('a reached goal gains more and the next one is another, later a bigger one', () => {
  let r = played('bowling', null, { stats: [['Strikes', '1']] }); assert.ok(r.show.done); assert.equal(r.show.next, 'Next: a spare in one game'); assert.ok(r.keep.points > played('bowling', null).keep.points);
  r = played('bowling', r.keep, { stats: [['Spares', '2']] }); assert.equal(r.show.next, 'Next: 2 strikes in one game');
});
test('a goal that is missed three times makes way for another', () => { let s = null, r; for (let i = 0; i < 3; i++) { r = played('volleyball', s); s = r.keep; } assert.doesNotMatch(r.show.next, /3 perfect hits in one game/); });
test('levels take a little longer each time', () => { assert.equal(levelOf(0).level, 1); assert.equal(levelOf(20).level, 2); assert.equal(levelOf(49).level, 2); assert.equal(levelOf(50).level, 3); });
test('a game counts once, also after opening the page again; broken storage is no problem', () => {
  const kept = { levels: '{oops' }, store = { get: (k) => kept[k] ?? null, set: (k, v) => { kept[k] = v; } }, game = { sport: 'darts', n: 4, won: true, stats: [['Bullseyes', '1']] };
  const one = createLevels(store); assert.ok(one(game).done); const was = JSON.parse(kept.levels).darts.points; one(game); createLevels(store)(game);
  assert.equal(JSON.parse(kept.levels).darts.points, was); assert.equal(one(null), null); one({ ...game, n: 5 }); assert.ok(JSON.parse(kept.levels).darts.points > was);
});
