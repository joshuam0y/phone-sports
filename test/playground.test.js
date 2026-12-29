import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlaza } from '../js/plaza.js';
import { BLOCKS, PADS, START, TRAMPOLINES, YARD, PITCH, cleanLook, COINS, APART } from '../js/playground.js';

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
  for (const [x, y] of [[1, 0], [0.5, -1], [-1, -0.4], [-1, 1], [0, 1], [1, 1], [0, -1]]) for (let i = 0; i < 300; i++) { w.tick(1, (now) => w.plaza.move('a', x, y, now)); const p = w.at(); assert.ok(p.x >= YARD.x0 && p.x <= YARD.x1 && p.z <= YARD.z1 && p.z >= -10); }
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
  w.tick(200, (now) => w.plaza.move('a', -0.6, 0, now)); assert.equal(w.at().h, 0); assert.ok(w.at().x < 4.5);
});

test('nobody walks through a block', () => {
  const w = world(); w.go('a', 0, 20.9); w.go('a', 4, 24.6);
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
  const w = world(), y = w.plaza.yard; w.go('a', 0, 20); w.go('a', -7, 18.9);
  for (let i = 0; i < 1500 && !w.events.some((e) => e.t === 'goal'); i++) w.tick(1, (now) => { const p = w.at(), b = y.ball, behind = { x: b.x + 1, z: b.z + (b.z - 18.9) * 0.3 }, ready = p.x > b.x + 0.5 && Math.abs(p.z - b.z) < 0.6, to = ready ? { x: PITCH.x0, z: 18.9 } : behind; const dx = to.x - p.x, dz = to.z - p.z, d = Math.hypot(dx, dz) || 1; w.plaza.move('a', dx / d, -dz / d, now); });
  const goal = w.events.find((e) => e.t === 'goal'); assert.ok(goal, 'no goal'); assert.equal(goal.by, 'a'); assert.equal(y.score[goal.side], 1);
  w.plaza.move('a', 0, 0, w.now()); w.tick(180); assert.ok(y.ball.wait <= 0 && y.ball.x > PITCH.x0);
});

test('standing on a pad starts a coin hunt that ends with a winner', () => {
  const w = world(['a', 'b']); w.go('b', 6, 0); const pad = PADS.find((p) => p.id === 'coins');
  w.go('a', pad.x, pad.z); w.tick(80);
  assert.equal(w.plaza.yard.round?.kind, 'coins'); assert.equal(w.plaza.yard.round.coins.length, COINS);
  for (const [i, a] of w.plaza.yard.round.coins.entries()) for (const b of w.plaza.yard.round.coins.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= APART, 'coins in a bunch');
  for (let i = 0; i < 60 * 45 && w.plaza.yard.round; i++) w.tick(1, (now) => {
    const p = w.at(), c = w.plaza.yard.round.coins.filter((q) => q.y < 1).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; if (!c) return;
    const d = Math.hypot(c.x - p.x, c.z - p.z) || 1; w.plaza.move('a', (c.x - p.x) / d, -(c.z - p.z) / d, now);
  });
  assert.equal(w.plaza.yard.round, null); assert.equal(w.events.find((e) => e.t === 'over').by, 'a'); assert.match(w.plaza.yard.look().result.words, /wins the coin hunt/);
});

test('tag needs two people, passes on by touch and ends', () => {
  const one = world(); assert.equal(one.plaza.yard.start('tag', ['a']), false);
  const w = world(['a', 'b']); assert.ok(w.plaza.yard.start('tag', ['a', 'b'])); const it = w.plaza.yard.round.it, other = it === 'a' ? 'b' : 'a';
  w.tick(130); for (let i = 0; i < 400 && w.plaza.yard.round.it === it; i++) w.tick(1, (now) => { const p = w.at(it), q = w.at(other), d = Math.hypot(q.x - p.x, q.z - p.z) || 1; w.plaza.move(it, (q.x - p.x) / d, -(q.z - p.z) / d, now); });
  assert.equal(w.plaza.yard.round.it, other);
  w.plaza.setMembers([it]); w.tick(5); assert.equal(w.plaza.yard.round.it, it);
  w.tick(60 * 50); assert.equal(w.plaza.yard.round, null);
});

test('only clean playground news gets through from another computer', () => {
  const w = world(['a']); w.plaza.yard.start('coins', ['a']); const look = JSON.parse(JSON.stringify(w.plaza.yard.look(() => 'p0')));
  assert.deepEqual(cleanLook(look), look);
  assert.equal(cleanLook(null), null);
  const bad = cleanLook({ ball: ['x', 1e9], round: { kind: '<b>', it: 'real-id', coins: Array(500).fill([1, 1, 1]), score: [['evil', 3]] }, result: { words: 'x'.repeat(999), by: 'q' } });
  assert.ok(bad.round.coins.length <= COINS && bad.round.it === null && !bad.round.score.length && bad.result.words.length === 70);
});
