// The side-scroller: both levels can be finished, nobody gets stuck, one picture for the group, and the bubble.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDash, stepBody, MODES, ROOM, TIMES, VIEW, BOUNCE, isTaken, walkAt, worthOf, WAVE, R } from '../js/sports/dash-core.js';
import { STEP, DID } from '../js/sports/runner-core.js';
import { ITEMS, FOR, JET, LIFTED, jetAt } from '../js/sports/dash-items.js';
import { createRaceNear } from '../js/sports/race-near.js';

const people = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, color: '#f08' }));
const start = (mode, n = 1) => { const g = createDash({ mode, players: people(n) }); while (g.phase !== 'race') g.update(STEP); return g; };
/** A player with a plan: runs on while that is safe, else jumps, else waits. Tried in its head first, until the feet are on a floor again. */
function pilot(g, i = 0) {
  let n = 0, until = 0, act = 'run';
  const safe = (r, how, t) => {
    const q = { ...r }, inp = { x: how === 'wait' ? 0 : 1, hold: how === 'jump', n: q.seen + (how === 'jump' ? 1 : 0) }; let ok = true; g.world.dry = true;
    for (let k = 1; k <= 110; k++) { stepBody(q, inp, g.world, g.level, t + k * STEP); if (q.did & (DID.fall | DID.hit)) { ok = false; break; } if (k > 14 && q.ground >= 0) break; }
    g.world.dry = false; return ok && (how === 'wait' || q.z > r.z + 0.4);
  };
  return () => {
    const r = g.runners[i]; if (r.ground >= 0 && !r.out && g.clock >= until) { act = ['run', 'jump', 'wait'].find((how) => safe(r, how, g.clock)) ?? 'jump'; if (act === 'jump') { n++; until = g.clock + 0.2; } else until = g.clock + 0.04; }
    g.input(`p${i}`, { t: 'run', x: act === 'wait' && r.ground >= 0 ? 0 : 1, y: 0, j: act === 'jump', k: n });
  };
}

for (const { id } of MODES) test(`${id}: somebody who plays gets to the flag`, (t) => {
  const g = start(id), go = pilot(g); while (g.phase === 'race' && !g.runners[0].done) { go(); g.update(STEP); }
  t.diagnostic(`${id}: ${g.runners[0].done} s, ${g.runners[0].falls} falls, ${got(g)} falls in all, ${g.taken.size} of ${g.level.coins.length} coins, ${Math.round(g.level.flag)} m`);
  assert.ok(g.runners[0].done > 45 && g.runners[0].done < 110, `${g.runners[0].done} at ${g.runners[0].z}`); assert.ok(g.level.coins.length <= ROOM); assert.ok(g.taken.size > 20);
  while (g.phase !== 'over') g.update(STEP); const s = g.result(); assert.match(s.title, /^You made it! .*\d.*, \d+ of \d+ coins$/); assert.equal(s.rows[0].text, `${g.players[0].coins} coins`);
});
const got = (g) => g.players[0].tally?.falls ?? 0;
test('nobody gets stuck: holding the stick to the right and never jumping still ends at the flag of the pier', () => {
  const g = start('pier'); g.input('p0', { t: 'run', x: 1, y: 0, j: false, k: 0 }); let last = 0, at = 0;
  while (g.phase === 'race' && !g.runners[0].done) { g.update(STEP); if (g.runners[0].z > last + 0.5) { last = g.runners[0].z; at = g.clock; } assert.ok(g.clock - at < 45, `stuck at ${last}`); }
  assert.ok(g.runners[0].done, `${g.clock} ${g.runners[0].z}`);
});
test('one picture: the first one stays in it, and who is left behind comes along in a bubble', () => {
  const g = start('pier', 3), go = pilot(g); let bubbles = 0;
  while (g.phase === 'race' && g.clock < 30) {
    go(); g.update(STEP); const front = g.front(); if (front && g.clock > 1) assert.ok(front.z - g.focus < VIEW.lead + 3 && front.z - g.focus > -4, `${front.z} ${g.focus}`);
    if (g.runners[1].out > 0) bubbles++; for (const r of g.runners) if (!r.out) assert.ok(r.z > front.z - VIEW.lead - VIEW.back - 1);
  }
  assert.ok(bubbles > 60); assert.ok(g.runners[1].z > 60, 'carried along without doing anything');
});
test('the bubble: a fall, next to the one in front, and JUMP lets you out', () => {
  const g = start('pier', 2), [a, b] = g.runners; a.z = 40; a.y = 1; a.last = 1; b.z = 35; for (let i = 0; i < 60; i++) g.update(STEP);
  b.y = -30; g.update(STEP); assert.ok(b.out > 0); let n = 0;
  while (b.out > 0 && n++ < 400) { if (b.out > TIMES.BUBBLE + 0.3) g.input('p1', { t: 'run', x: 0, y: 0, j: true, k: 1 }); g.update(STEP); }
  assert.ok(n < 60 * TIMES.FLOAT, 'sooner than by itself'); assert.ok(Math.abs(b.z - a.z) < 3); for (let i = 0; i < 60; i++) g.update(STEP); assert.ok(!b.out && b.ground >= 0);
});
test('a creature is bounced on from above and bumps from the side', () => {
  const g = start('pier'), r = g.runners[0], w = g.level.walkers[0], drop = (y, dz) => { const at = 10; Object.assign(r, { z: walkAt(w, at) + dz, y: w.y + y, vy: y ? -2 : 0, vz: 0, safe: 0, ground: -1, stun: 0 }); let did = 0; for (let i = 0; i < 30; i++) { stepBody(r, { x: 0, hold: false, n: r.seen }, g.world, g.level, at + i * STEP); did |= r.did; } return did; };
  assert.ok(drop(1.6, 0) & BOUNCE); assert.ok(drop(0, 0.5) & DID.hit);
});
test('coins belong to everybody once and to the one who took them; who comes late is in at once; who leaves holds nobody up', () => {
  const g = start('roofs', 2), go = pilot(g); while (g.clock < 6) { go(); g.update(STEP); }
  assert.ok(g.players[0].coins > 0); assert.equal(g.players.reduce((n, p) => n + p.coins, 0), [...g.taken].reduce((n, i) => n + worthOf(g.level.coins[i]), 0));
  const f = JSON.parse(JSON.stringify(g.frame())); g.level.coins.forEach((_, n) => assert.equal(isTaken(f.coins, n), g.taken.has(n))); assert.ok(f.coins.every((v) => v < 1e6));
  assert.equal(g.join({ id: 'p2', name: 'Late', color: '#0ff' }), true); assert.equal(g.frame().r.length, 3); for (let i = 0; i < 60 * 6; i++) { go(); g.update(STEP); } assert.ok(g.players[2] && g.runners[2].z > 10);
  g.setConnected('p1', false); g.setConnected('p2', false); while (g.phase === 'race') { go(); g.update(STEP); } assert.ok(g.runners[0].done && g.clock < TIMES.CAP);
});
test('the frame rate changes nothing', () => {
  const ends = [30, 60, 144].map((fps) => { const g = createDash({ mode: 'roofs', players: people(2) }); g.input('p0', { t: 'run', x: 1, y: 0, j: false, k: 0 }); for (let i = 0; i < fps * 20; i++) g.update(1 / fps); return g.runners.map((r) => r.z.toFixed(4)); }); assert.deepEqual(ends[0], ends[1]); assert.deepEqual(ends[1], ends[2]);
});
test('a friend at another computer sees their own runner at once', () => {
  const host = start('pier', 2), far = createDash({ mode: 'pier', players: people(2) }), lead = 0.15; host.players[1].elsewhere = true; const near = createRaceNear({ g: far, lead: (id) => (id === 'p1' ? lead : 0) }), list = []; let worst = 0; const truth = [];
  for (let i = 0; i < 60 * 9; i++) {
    const now = i * STEP * 1000, msg = { t: 'run', x: 1, y: 0, j: i % 80 > 40, k: Math.floor((i + 39) / 80) }; host.input('p1', msg); near.tell('p1', msg, now); host.update(STEP); truth.push(host.runners[1].z);
    if (i % 3 === 0) { list.push({ at: now, s: host.frame() }); if (list.length > 20) list.shift(); }
    if (i > 60) { const seen = near.show(list.at(-1).s, list, now, STEP); assert.ok(Number.isFinite(seen.r[1][3])); if (!host.runners[1].out) worst = Math.max(worst, Math.abs(seen.r[1][3] - host.runners[1].z)); }
  }
  assert.ok(worst < 5, `${worst}`);
});

test('the wave: it never stays far behind, catches who stands still, and starts again behind the last flag', () => {
  const g = start('pier'); let caught = 0; while (g.clock < 25) { const was = g.runners[0].out; g.update(STEP); if (!was && g.runners[0].out) caught++; }
  assert.ok(caught >= 1, 'who stands still is caught'); const d = start('pier', 2), go = pilot(d); while (d.clock < 12) { go(); d.update(STEP); if (d.clock > TIMES.WAVE + 0.1 && d.front()) assert.ok(d.front().z - d.wave <= WAVE.far + 0.5); }
});
test('a star makes everybody who runs fast and safe for a while, and coins come by themselves', () => {
  const g = start('pier', 2), [a, b] = g.runners, c = g.level.stars[0]; for (const r of [a, b]) Object.assign(r, { z: c.z - 0.5, y: c.y - 1.3, last: c.y - 1.3, vy: 0 }); g.update(STEP);
  assert.ok(a.star > 5 && b.star > 5 && a.pace > 1); assert.equal(g.frame().r[0].length, Object.keys(R).length + 1); assert.equal(g.frame().stars, 1); g.input('p0', { t: 'run', x: 0, y: 0, j: false, k: 0 }); for (let i = 0; i < 60 * (TIMES.STAR + 0.2); i++) { g.wave = -99; g.update(STEP); } assert.ok(a.star === 0 && a.pace === 1);
});

/** Two or more on the long first floor, side by side, with something in the hand. */
const armed = (item, zs = [10, 14]) => { const g = start('pier', zs.length); g.wave = -99; if (item !== 'magnet') g.level.coins.forEach((_, n) => g.taken.add(n)); zs.forEach((z, i) => { Object.assign(g.runners[i], { z, y: 0, last: 0, ground: 0, safe: 0, vz: 0, box: 99 }); g.players[i].coins = 10; }); g.runners[0].item = ITEMS.findIndex((q) => q?.id === item); return g; };
const press = (g, i = 0, more = {}) => { g.input(`p${i}`, { t: 'run', x: 0, y: 0, j: false, k: 0, u: (g.players[i].inp.u ?? 0) + 1, ...more }); g.update(STEP); }, wait = (g, s) => { for (let i = 0; i < s * 60; i++) { g.wave = -99; g.update(STEP); } };
test('gifts: running through a box puts one thing in the hand, once for each box, and the button plays it', () => {
  for (const { id } of MODES) { const g = start(id); assert.ok(g.level.boxes.length >= 7, `${id} ${g.level.boxes.length}`); assert.ok(g.level.jets.length >= 3, `${id} ${g.level.jets.length}`); }
  const g = start('pier', 2), r = g.runners[0], b = g.level.boxes[0]; Object.assign(r, { z: b.z - 0.5, y: b.y - 1.2, last: b.y - 1.2 }); Object.assign(g.runners[1], { z: b.z - 3, y: b.y - 1.2, last: b.y - 1.2 }); g.update(STEP); const had = r.item; assert.ok(ITEMS[had]); wait(g, 0.5); assert.equal(r.item, had);
  assert.equal(Math.round(g.frame().r[0][R.item]), had); press(g); wait(g, 0.1); assert.equal(r.item, 0, 'used, and the same box gives no second one');
  const solo = start('pier'); for (let i = 0; i < 20; i++) { Object.assign(solo.runners[0], { item: 0, box: -1, z: b.z, y: b.y - 1.2, out: 0 }); solo.wave = -99; solo.update(STEP); assert.ok(['rocket', 'magnet'].includes(ITEMS[solo.runners[0].item].id), 'alone there is nobody to throw at'); }
});
test('a balloon stops whoever is ahead for a moment and three of their coins change hands; a star or shoes keep you dry', () => {
  const g = armed('balloon', [10, 14, 6]); press(g); wait(g, FOR.fly + 0.05); assert.ok(g.runners[1].stun > 0); assert.deepEqual(g.players.map((p) => p.coins), [13, 7, 10]); wait(g, 2); assert.ok(g.runners[1].stun === 0 && !g.runners[1].out);
  const h = armed('balloon'); h.runners[1].star = 3; press(h); wait(h, FOR.fly + 0.05); assert.equal(h.players[1].coins, 10); assert.equal(h.runners[1].stun, 0);
});
test('a peel lies where it was dropped, trips the next one but not its owner, and is gone after that', () => {
  const g = armed('peel', [14, 8]); press(g); assert.equal(g.frame().peels.length, 1); wait(g, 0.3); assert.equal(g.runners[0].stun, 0); Object.assign(g.runners[1], { z: g.frame().peels[0][0] }); g.update(STEP);
  assert.ok(g.runners[1].stun > 0); assert.equal(g.frame().peels.length, 0); assert.deepEqual(g.players.map((p) => p.coins), [13, 7]);
});
test('swap trades places with the first one; shoes are fast and safe; the magnet pulls coins', () => {
  const g = armed('swap', [8, 15]); press(g); assert.ok(Math.abs(g.runners[0].z - 15) < 0.5 && Math.abs(g.runners[1].z - 8) < 0.5);
  const s = armed('rocket'); press(s); assert.ok(s.runners[0].pace > 1.3 && s.runners[0].safe > 0); assert.equal(s.frame().r[0][R.wear], 1); wait(s, FOR.rocket + 0.1); assert.equal(s.runners[0].pace, 1);
  const m = armed('magnet', [3, 9]), c = m.level.coins[0]; Object.assign(m.runners[0], { z: c.z - 2.5 }); press(m); assert.equal(m.frame().r[0][R.wear], 2); m.update(STEP); assert.ok(m.taken.has(0));
});
test('a water jet lifts whoever stands on it while it is on, gently enough to come down on the same floor', () => {
  const g = start('pier'), j = g.level.jets[0]; let t = 40; while (jetAt(j, t) !== 1) t += STEP; const r = g.runners[0]; Object.assign(r, { z: j.z, y: j.y, last: j.y, vz: 0, vy: 0, ground: g.world.under(0, j.z, j.y + 0.1, t).p.id });
  stepBody(r, { x: 0, hold: false, n: r.seen }, g.world, g.level, t); assert.ok(r.did & LIFTED); let top = 0; for (let i = 1; i < 100; i++) { stepBody(r, { x: 0, hold: false, n: r.seen }, g.world, g.level, t + JET.on + i * STEP); top = Math.max(top, r.y - j.y); assert.ok(!(r.did & DID.fall)); } assert.ok(top > 3 && top < 5, String(top)); assert.ok(r.ground >= 0);
});
