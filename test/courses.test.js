import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_COURSES, COURSES, heightAt, surfaceAt } from '../js/course.js';
import { THEMES } from '../js/themes.js';
import { CATALOG } from '../js/catalog.js';
import { stepBall, suggestAim, CLUBS } from '../js/physics.js';
import * as R from '../js/rules.js';

const NEW = ['canyon', 'snow', 'night', 'keys', 'ocean'];
const each = (f) => { for (const c of NEW) COURSES[c].forEach((h, i) => f(h, `${c} ${i + 1}`)); };

test('every course is on the menu and has three holes and a look', () => {
  assert.deepEqual(CATALOG[0].modes.map((m) => m.id).filter((id) => !['any', 'one', 'pin', 'drive', 'mini'].includes(id)), Object.keys(COURSES)); // 'any' draws one of them, 'one' is a single hole for a crowd, the others are quick games and mini golf
  for (const id of ['pin', 'drive']) assert.ok(CATALOG[0].modes.some((m) => m.id === id) && ALL_COURSES[id].length === 1 && THEMES[ALL_COURSES[id][0].theme]);
  for (const holes of Object.values(COURSES)) assert.equal(holes.length, 3);
  for (const c of NEW) assert.ok(THEMES[c]);
  assert.equal(new Set(Object.values(COURSES).flat().map((h) => h.name)).size, 21);
});

test('tees, cups, bunkers, drops and trees of the new holes are where they should be', () => each((h, n) => {
  assert.equal(surfaceAt(h, h.cup.x, h.cup.z), 'green', n);
  assert.equal(surfaceAt(h, h.tee.x, h.tee.z), 'tee', n);
  if (h.drop) assert.equal(surfaceAt(h, h.drop.x, h.drop.z), 'green', n);
  for (const b of h.bunkers) assert.equal(surfaceAt(h, b.x, b.z), 'bunker', n);
  for (const t of h.trees) assert.equal(surfaceAt(h, t.x, t.z), 'rough', n);
  assert.ok(h.trees.length >= (h.sea ? 6 : 15), `${n}: ${h.trees.length} trees`);
  // No sudden steps on the ground people play from.
  for (let z = h.tee.z; z > h.cup.z; z -= 1) if (!['water'].includes(surfaceAt(h, 0, z)) && !['water'].includes(surfaceAt(h, 0, z - 1)) && !h.sea) assert.ok(Math.abs(heightAt(h, 0, z) - heightAt(h, 0, z - 1)) < 0.8, `${n} at ${z}`);
}));

function round(seed, skill, course) {
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, gauss = () => rnd() + rnd() + rnd() - 1.5;
  const g = R.createGame([{ id: 'a', name: 'A' }], { random: rnd }); R.startGame(g, course);
  for (let n = 0; g.phase !== 'gameOver' && n < 90; n++) {
    if (g.phase === 'holeOver' || g.phase === 'result') { R.advance(g); continue; }
    const p = R.currentPlayer(g), h = R.holeOf(g), c = CLUBS[p.club], aim = suggestAim(h, p.pos);
    assert.ok(Number.isFinite(aim));
    const d = Math.hypot(h.cup.x - p.pos.x, h.cup.z - p.pos.z);
    const want = p.club === 'putter' ? Math.sqrt((d + 0.8) / 35) : Math.min(1, Math.sqrt(d / (c.carry * 1.07)));
    const b = R.applySwing(g, 'a', { power: Math.max(0.1, want * (1 + gauss() * skill)), faceDeg: gauss() * skill * 40 });
    let k = 0; while (['fly', 'roll'].includes(b.mode) && k++ < 6000) { stepBall(h, b, 1 / 60); b.events.length = 0; }
    assert.ok(k < 6000); R.finishShot(g, b);
  }
  assert.equal(g.phase, 'gameOver'); return g.players[0].scores;
}
for (const course of NEW) test(`${course}: a steady player gets round, and a wild one is not stuck`, () => {
  for (const [skill, most] of [[0.08, 1.7], [0.3, 4.7]]) {
    const all = Array.from({ length: 50 }, (_, i) => round(i * 77 + 5, skill, course));
    const mean = [0, 1, 2].map((k) => all.reduce((t, r) => t + r[k], 0) / all.length);
    console.log(course, skill, mean.map((m) => m.toFixed(2)).join(' '));
    mean.forEach((m, k) => assert.ok(m <= COURSES[course][k].par + most, `hole ${k + 1}: ${m}`));
  }
});
