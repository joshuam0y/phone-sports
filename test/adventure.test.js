import test from 'node:test';
import assert from 'node:assert/strict';
import { COURSES, heightAt, surfaceAt } from '../js/course.js';
import { launch, stepBall, suggestAim, suggestClub, CLUBS } from '../js/physics.js';
import * as R from '../js/rules.js';

const [mini, cliffs, island] = COURSES.adventure;
const fly = (ball, hole) => { let n = 0; const seen = []; while (['fly', 'roll'].includes(ball.mode) && n++ < 6000) { stepBall(hole, ball, 1 / 60); seen.push(...ball.events.splice(0)); } assert.ok(n < 6000); return seen; };

test('every tee, cup and drop is on land, and the sea is water', () => {
  assert.deepEqual(COURSES.adventure.map((h) => h.par), [3, 4, 3]);
  for (const h of COURSES.adventure) {
    assert.equal(surfaceAt(h, h.cup.x, h.cup.z), 'green');
    assert.ok(['tee', 'green'].includes(surfaceAt(h, h.tee.x, h.tee.z)));
    for (const t of h.trees) assert.equal(surfaceAt(h, t.x, t.z), 'rough');
    for (const b of h.bunkers) assert.equal(surfaceAt(h, b.x, b.z), 'bunker');
  }
  assert.equal(surfaceAt(island, 0, -45), 'water');
  assert.equal(surfaceAt(cliffs, 40, -297), 'water');
  assert.equal(surfaceAt(cliffs, 900, 0), 'water');
  assert.ok(heightAt(cliffs, 40, -297) < -10);
  assert.equal(surfaceAt(island, island.drop.x, island.drop.z), 'green');
});

test('a mini golf ball never leaves the lane, whatever the shot', () => {
  let walls = 0;
  for (let i = 0; i < 300; i++) {
    const ball = launch({ hole: mini, pos: { x: 0, z: 0 }, club: 'putter', power: 0.1 + (i % 10) / 9, faceDeg: 0, aim: i * 0.021, wind: null });
    walls += fly(ball, mini).filter((e) => e === 'wall').length;
    assert.ok(['rest', 'holed'].includes(ball.mode));
    assert.equal(surfaceAt(mini, ball.x, ball.z), 'green');
    for (const p of mini.posts) assert.ok(Math.hypot(ball.x - p.x, ball.z - p.z) >= p.r);
  }
  assert.ok(walls > 100);
});

function round(seed, skill, course = 'adventure') {
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, gauss = () => rnd() + rnd() + rnd() - 1.5;
  const g = R.createGame([{ id: 'a', name: 'A' }], { random: rnd }); R.startGame(g, course);
  for (let n = 0; g.phase !== 'gameOver' && n < 60; n++) {
    if (g.phase === 'holeOver' || g.phase === 'result') { R.advance(g); continue; }
    const p = R.currentPlayer(g), h = R.holeOf(g), c = CLUBS[p.club];
    const d = Math.hypot(h.cup.x - p.pos.x, h.cup.z - p.pos.z);
    let want = p.club === 'putter' ? Math.sqrt((h.mini && Math.abs(suggestAim(h, p.pos) - Math.atan2(h.cup.x - p.pos.x, p.pos.z - h.cup.z)) > 0.05 ? 20 : d + 0.8) / 35) : Math.min(1, Math.sqrt(d / (c.carry * 1.07)));
    const b = R.applySwing(g, 'a', { power: Math.max(0.1, want * (1 + gauss() * skill)), faceDeg: gauss() * skill * 40 });
    fly(b, h); R.finishShot(g, b);
  }
  assert.equal(g.phase, 'gameOver'); return g.players[0].scores;
}
test('a steady player gets round, and a wild one is not stuck', () => {
  for (const [skill, most] of [[0.08, 1.6], [0.3, 4.6]]) {
    const all = Array.from({ length: 60 }, (_, i) => round(i * 77 + 5, skill));
    const mean = [0, 1, 2].map((k) => all.reduce((t, r) => t + r[k], 0) / all.length);
    console.log('skill', skill, 'mean strokes', mean.map((m) => m.toFixed(2)).join(' '));
    mean.forEach((m, k) => assert.ok(m <= COURSES.adventure[k].par + most, `hole ${k + 1}: ${m}`));
  }
});

test('the putter is the only club on the lane, the wind blows on the cliffs, and the lake course is the default', () => {
  const g = R.createGame([{ id: 'a', name: 'A' }], { random: () => 0 }); R.startGame(g, 'adventure');
  R.setClub(g, 'a', 'driver'); assert.equal(g.players[0].club, 'putter');
  assert.equal(suggestClub(mini, { x: 0, z: 0 }), 'putter');
  g.phase = 'holeOver'; R.advance(g); assert.ok(Math.hypot(g.wind.x, g.wind.z) >= 4);
  R.endGame(g); R.startGame(g); assert.equal(R.holeOf(g), COURSES.lake[0]);
  R.startGame(R.createGame([{ id: 'a' }]), 'nonsense');
});

test('two splashes on the island hole move the ball to the island', () => {
  const g = R.createGame([{ id: 'a', name: 'A' }], { random: () => 0 }); R.startGame(g, 'adventure'); g.holeIndex = 2;
  for (let i = 0; i < 2; i++) { g.phase = 'ready'; g.players[0].strokes++; g.phase = 'flight'; R.finishShot(g, { mode: 'water' }); }
  assert.equal(g.players[0].pos.z, island.drop.z);
});
