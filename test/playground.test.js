import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlaza, PARK } from '../js/plaza.js';
import { BALL, BLOCKS, FLOOR, PIANO, SLIDE, START, TRAMPOLINES, YARD, PITCH, cleanLook } from '../js/playground.js';

const seeded = () => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
function world(ids = ['a']) {
  const plaza = createPlaza(['golf', 'tennis', 'bowling', 'darts'], { random: seeded() }), events = []; let now = 0;
  plaza.setMembers(ids);
  const tick = (n = 1, act) => { for (let i = 0; i < n; i++) { now += 1000 / 60; act?.(now, i); plaza.update(1 / 60, now, events); } };
  /** Walk to a place; jumps when `hop` says so. */
  const go = (id, x, z, { near = 0.35, most = 900, hop } = {}) => {
    for (let i = 0; i < most; i++) {
      const p = plaza.person(id), dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
      if (d < near && !p.air) { plaza.move(id, 0, 0, now); tick(6); return true; }
      const k = Math.min(1, d / 0.9); plaza.move(id, dx / d * k, -dz / d * k, now);
      if (hop?.(p)) plaza.jump(id);
      tick();
    }
    return false;
  };
  tick(60);
  return { plaza, events, tick, go, at: (id = 'a') => plaza.person(id), now: () => now };
}

test('people walk through the gate into the playground and back, and never get out', () => {
  const w = world();
  assert.ok(w.go('a', 0, 21)); assert.ok(w.at().z > 20);
  for (const [x, y] of [[1, 0], [0.5, -1], [-1, -0.4], [-1, 1], [0, 1], [1, 1], [0, -1]]) for (let i = 0; i < 300; i++) { w.tick(1, (now) => w.plaza.move('a', x, y, now)); const p = w.at(); assert.ok(p.x >= -PARK.rx && p.x <= PARK.rx && p.z <= YARD.z1 && p.z >= -PARK.rz);  } // the bigger park reaches past the yard
});

test('the climb can be done with the joystick and Jump, and is timed', () => {
  const w = world(); w.go('a', 0, 20.9); w.go('a', START.x, START.z - 0.2);
  assert.equal(w.at().h, 0);
  for (const [i, b] of BLOCKS.entries()) {
    const x = (b.x0 + b.x1) / 2, z = i === 3 ? 23.4 : i === 4 ? 16.6 : (b.z0 + b.z1) / 2, from = i ? BLOCKS[i - 1] : null;
    if (i === 4) assert.ok(w.go('a', x, 19.4, { near: 0.3 }), 'along the beam');
    let jumped = false;
    const edge = (p) => { if (jumped || p.air) return false; const inFrom = from ? Math.min(...(i === 4 ? [p.z - from.z0] : i === 6 || i === 5 ? [p.x - from.x0] : [from.x1 - p.x])) < 0.35 : b.x0 - p.x < 1; if (inFrom) jumped = true; return inFrom; };
    assert.ok(w.go('a', x, z, { hop: edge, most: 400 }), `block ${i + 1}: stuck at ${JSON.stringify(w.at())}`);
    assert.equal(w.at().h, b.h, `block ${i + 1}`);
  }
  const bell = w.events.find((e) => e.t === 'bell'); assert.ok(bell && bell.time > 4 && bell.time < 60, JSON.stringify(bell));
  assert.match(w.plaza.yard.look().result.words, /Best climb/);
  // Down the slide without a jump.
  w.tick(200, (now) => w.plaza.move('a', -0.6, 0, now)); assert.equal(w.at().h, 0); assert.ok(w.at().x < SLIDE.x0 + 1.1);
});

test('nobody walks through a block', () => {
  const w = world(); w.go('a', 0, 20.9); w.go('a', BLOCKS[0].x0 - 2.5, 24.6);
  w.tick(200, (now) => w.plaza.move('a', 1, 0, now));
  assert.ok(w.at().x < BLOCKS[0].x0); assert.equal(w.at().h, 0);
});

test('trampolines bounce, higher each time up to a limit', () => {
  const w = world(); w.go('a', 0, 20.9); let top = 0; const t = TRAMPOLINES[0];
  w.go('a', t.x - 1.9, t.z); w.tick(40, (now) => w.plaza.move('a', 0.7, 0, now));
  for (let i = 0; i < 600; i++) { w.tick(1, (now) => { const p = w.at(); w.plaza.move('a', (t.x - p.x) * 0.8, -(t.z - p.z) * 0.8, now); }); top = Math.max(top, w.at().h); }
  assert.ok(w.events.filter((e) => e.t === 'bounce').length > 4); assert.ok(top > 2.5 && top < 6, String(top));
});

test('running into the ball kicks it, and a goal counts for the last one to touch it', () => {
  const w = world(), y = w.plaza.yard, mid = (PITCH.z0 + PITCH.z1) / 2; w.go('a', 4, mid);
  for (let i = 0; i < 1500 && !w.events.some((e) => e.t === 'goal'); i++) w.tick(1, (now) => { // get behind the ball, seen from the goal, then run through it
    const p = w.at(), b = y.ball, gx = PITCH.x0 - 1 - b.x, gz = mid - b.z, L = Math.hypot(gx, gz), ux = gx / L, uz = gz / L, along = (p.x - b.x) * ux + (p.z - b.z) * uz, off = (p.x - b.x) * -uz + (p.z - b.z) * ux, s = off < 0 ? -1.4 : 1.4;
    const to = along < -0.4 && Math.abs(off) < 0.3 ? [b.x + ux * 2, b.z + uz * 2] : along > -0.6 ? [b.x - ux * 1.6 - uz * s, b.z - uz * 1.6 + ux * s] : [b.x - ux * 1.2, b.z - uz * 1.2], dx = to[0] - p.x, dz = to[1] - p.z, d = Math.hypot(dx, dz) || 1; w.plaza.move('a', dx / d, -dz / d, now);
  });
  const goal = w.events.find((e) => e.t === 'goal'); assert.ok(goal, 'no goal'); assert.equal(goal.by, 'a'); assert.equal(y.score[goal.side], 1);
  w.plaza.move('a', 0, 0, w.now()); w.tick(180); assert.ok(y.ball.wait <= 0 && y.ball.x > PITCH.x0);
});

test('only clean playground news gets through from another computer', () => {
  const w = world(['a']); const look = JSON.parse(JSON.stringify(w.plaza.yard.look(() => 'p0')));
  assert.deepEqual(cleanLook(look), look);
  assert.equal(cleanLook(null), null);
  const bad = cleanLook({ ball: ['x', 1e9], runs: [['evil', 3]], result: { words: 'x'.repeat(999), by: 'q' } });
  assert.ok(Number.isFinite(bad.ball[0]) && bad.ball[0] >= -25 && bad.ball[0] <= 25 && bad.ball[1] <= 12 && bad.ball[2] <= 32 && !bad.runs.length && bad.result.words.length === 70 && bad.result.by === null);
});

test('the floor takes the colour of who runs over it; when it is full the most tiles win, and it starts again', () => {
  const w = world(['a', 'b']), y = w.plaza.yard, at = (i) => [FLOOR.x0 + (i % FLOOR.n + 0.5) * FLOOR.s, FLOOR.z0 + (Math.floor(i / FLOOR.n) + 0.5) * FLOOR.s];
  const fill = (from, to, id) => { for (let i = from; i < to; i++) { const row = Math.floor(i / FLOOR.n), k = i % FLOOR.n; assert.ok(w.go(id, ...at(row * FLOOR.n + (row % 2 ? FLOOR.n - 1 - k : k)), { near: 0.3 })); } };
  assert.ok(y.look().tiles.every((v) => v === null)); w.go('b', 0, 14); w.go('b', 0, 26.3); w.go('b', ...at(24)); w.go('a', 0, 17.6); fill(0, 18, 'a');
  assert.equal(y.look().tiles.filter((v) => v === 'a').length, 18); assert.equal(y.calm, true); fill(18, 30, 'b');
  assert.match(y.look().result.words, /^painted the most: 18 of 30 tiles!$/); assert.equal(y.look().result.by, 'a'); assert.ok(w.events.some((e) => e.t === 'painted'));
  w.go('b', 13.6, 20); w.tick(300); assert.ok(y.look().tiles.filter(Boolean).length < 3, 'white again');
});

test('every key of the piano plays its own note, once for every step onto it', () => {
  const w = world(['a']), z = PIANO.z0 + PIANO.d / 2; w.go('a', 0, 15.5); w.go('a', PIANO.x0 + PIANO.n * PIANO.w + 1, 15.5); w.go('a', PIANO.x0 + PIANO.n * PIANO.w + 1, z);
  assert.ok(w.go('a', PIANO.x0 + 0.5 * PIANO.w, z)); assert.deepEqual(w.events.filter((e) => e.t === 'note').map((e) => e.n), [7, 6, 5, 4, 3, 2, 1, 0]);
  assert.deepEqual(w.plaza.yard.look().keys, [0]); w.tick(120); assert.equal(w.events.filter((e) => e.t === 'note').length, 8, 'standing still is quiet');
});

test('the pitch is in the middle of the park; the toys are in the yard, apart from each other and from the gate', () => {
  assert.ok(Math.abs(PITCH.x0 + PITCH.x1) < 0.1 && PITCH.z1 < YARD.z0 && PITCH.z1 - PITCH.z0 > 8 * BALL);
  const areas = { floor: [FLOOR.x0, FLOOR.x0 + FLOOR.n * FLOOR.s, FLOOR.z0, FLOOR.z0 + FLOOR.m * FLOOR.s], piano: [PIANO.x0, PIANO.x0 + PIANO.n * PIANO.w, PIANO.z0, PIANO.z0 + PIANO.d], ...Object.fromEntries(BLOCKS.map((b, i) => [`block${i}`, [b.x0, b.x1, b.z0, b.z1]])), slide: [SLIDE.x0, SLIDE.x1, SLIDE.z0, SLIDE.z1], ...Object.fromEntries(TRAMPOLINES.map((t, i) => [`t${i}`, [t.x - t.r, t.x + t.r, t.z - t.r, t.z + t.r]])) };
  for (const [n, [x0, x1, z0, z1]] of Object.entries(areas)) { assert.ok(x0 > YARD.x0 && x1 < YARD.x1 && z0 > YARD.z0 && z1 < YARD.z1, n); assert.ok(x0 > 2.5 || x1 < -2.5, `${n} is in the way`); }
  for (const a of ['floor', 'piano', 't0', 't1']) for (const [n, q] of Object.entries(areas)) if (n !== a) { const p = areas[a]; assert.ok(p[1] <= q[0] || q[1] <= p[0] || p[3] <= q[2] || q[3] <= p[2], `${a} and ${n}`); }
});
