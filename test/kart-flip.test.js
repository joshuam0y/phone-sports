import test from 'node:test';
import assert from 'node:assert/strict';
import { createKarts } from '../js/sports/kart-core.js';
import { SteerDetector } from '../js/motion-kart.js';

const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const people = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Player ${i + 1}`, color: '#123456', avatar: {} }));
const wheel = (deg, back, t) => { const a = (deg * Math.PI) / 180, f = Math.cos((back * Math.PI) / 180) * -9.8; return { t, rx: 0, ry: 0, rz: 0, gx: f * Math.cos(a), gy: f * Math.sin(a), gz: Math.sin((back * Math.PI) / 180) * -9.8 }; };

/** Feeds the wheel and counts flicks. */
function counter() {
  const d = new SteerDetector(); const c = { t: 0, hits: 0 };
  c.step = (deg, back) => { c.t += 17; d.push(wheel(deg, back, c.t)); if (d.flicked()) c.hits++; };
  c.hold = (deg, back, ms) => { for (let t = 0; t < ms; t += 17) c.step(deg, back); };
  c.hold(0, 35, 1500);
  return c;
}
const flickTo = (c, from, to) => { for (let i = 1; i <= 6; i++) c.step(0, from + (to - from) * i / 6); };

test('flip: a fast flick of the top toward you is a flip, a slow lean back is not', () => {
  const fast = counter(); flickTo(fast, 35, 65); fast.hold(0, 65, 500);
  assert.equal(fast.hits, 1, 'fast flick');
  const slow = counter(); for (let i = 1; i <= 60; i++) slow.step(0, 35 + i * 0.5); slow.hold(0, 65, 500);
  assert.equal(slow.hits, 0, 'slow lean back');
});

test('flip: steering left and right, and flicking away from you, never flips', () => {
  const steer = counter(); for (let i = 0; i < 240; i++) steer.step(Math.sin(i / 5) * 40, 35);
  assert.equal(steer.hits, 0, 'steering');
  const away = counter(); flickTo(away, 35, 5); away.hold(0, 5, 500);
  assert.equal(away.hits, 0, 'flick away');
});

test('flip: a cooldown stops a second flick straight after the first', () => {
  const c = counter(); flickTo(c, 35, 65); c.hold(0, 65, 300);
  flickTo(c, 65, 35); c.hold(0, 35, 100);
  flickTo(c, 35, 65); c.hold(0, 65, 300);
  assert.equal(c.hits, 1, 'second flick inside the cooldown');
  flickTo(c, 65, 35); c.hold(0, 35, 1200);
  flickTo(c, 35, 65); c.hold(0, 65, 300);
  assert.equal(c.hits, 2, 'flick after the cooldown');
});

test('flip: on the ground the kart hops and flips, and landing gives a boost', () => {
  const g = createKarts({ mode: 'park', players: people(1), random: seeded(3) });
  for (const id of ['steer:manual', 'driftmode:manual', 'done']) g.input('p0', { t: 'button', id });
  let t = 0; while ((g.phase !== 'race' || g.clock < 2) && t < 200) { g.update(1 / 30); t += 1 / 30; }
  const k = g.karts[0];
  assert.equal(g.phase, 'race'); assert.equal(k.air, false);
  g.input('p0', { t: 'button', id: 'flip' });
  assert.ok(k.air && k.flip, 'flips off the ground');
  assert.ok(g.events.some((e) => e[1] === 'flip'), 'flip event for the animation');
  let boosted = false;
  for (let i = 0; i < 60 && !boosted; i++) { g.update(1 / 30); if (!k.air && k.boost > 0.5) boosted = true; }
  assert.ok(boosted, 'boost on landing');
  assert.equal(k.flip, false);
});
