import test from 'node:test';
import assert from 'node:assert/strict';
import { createKarts } from '../js/sports/kart-core.js';

const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
/** One person `back` metres before a ramp, `off` metres right of the middle, turned `turn` away from the road's direction. */
function at(mode, which, back, off, turn = 0) {
  const g = createKarts({ mode, players: [{ id: 'p0', name: 'P', color: '#123456', avatar: {} }], random: seeded(3) });
  for (const id of ['driftmode:manual', 'done']) g.input('p0', { t: 'button', id });
  let t = 0; while ((g.phase !== 'race' || g.clock < 1) && t < 200) { g.update(1 / 30); t += 1 / 30; }
  const k = g.karts[0], p = g.track.ramps[which], c = g.track.spot(p.s - back, off);
  g.karts.forEach((q, i) => { if (i) { q.x += 500; q.done = 1; } }); // nobody in the way
  Object.assign(k, { x: c.x, y: c.y, z: c.z, dir: c.dir + turn, s: p.s - back, off, v: 24, vy: 0, air: false, hop: false });
  return { g, k, p, rise: () => k.y - g.track.at(k.s).y };
}
const TRACKS = ['park', 'city', 'volcano', 'candy', 'moon', 'crater', 'castle', 'coaster'];

for (const mode of TRACKS) test(`ramps on ${mode}: straight up the front is a jump, into the side is a wall`, () => {
  at(mode, 0, 0, 0).g.track.ramps.forEach((_, i) => {
    const up = at(mode, i, 12, 0.5); let flew = 0;
    for (let n = 0; n < 45; n++) { up.g.update(1 / 30); if (up.k.air) flew++; }
    assert.ok(flew > 8, `ramp ${i}: flew ${flew} frames`); assert.ok(up.k.v > 18);
    for (const side of [-1, 1]) {
      const { g, k, p, rise } = at(mode, i, -3, 0, -side * 0.6); // beside it, steering into it
      const c = g.track.spot(k.s, side * (p.w + 1.6)); k.x = c.x; k.y = c.y; k.z = c.z; k.off = side * (p.w + 1.6);
      let slowest = k.v, bumped = false;
      for (let n = 0; n < 20; n++) {
        g.update(1 / 30); slowest = Math.min(slowest, k.v); bumped ||= g.events.some((e) => e[1] === 'bump');
        const u = k.s - p.s; if (u > 0 && u < p.len) { assert.ok(k.off * side >= p.w + 0.6, `ramp ${i}: ${k.off} is inside`); assert.ok(!k.air && Math.abs(rise()) < 1, 'stays on the road'); }
      }
      assert.ok(bumped); assert.ok(slowest < 22, `slowed to ${slowest}`);
    }
  });
});

test('ramps: half in front of a corner, the kart is eased past and keeps most of its speed', () => {
  for (const mode of TRACKS) for (const side of [-1, 1]) {
    const { g, k, p } = at(mode, 0, 8, 0); const c = g.track.spot(k.s, side * (p.w + 0.3)); Object.assign(k, { x: c.x, y: c.y, z: c.z, off: side * (p.w + 0.3) });
    let last = k.off; for (let n = 0; n < 24; n++) { g.update(1 / 30); assert.ok(Math.abs(k.off - last) < 0.75, 'no sudden shove'); last = k.off; }
    assert.ok(k.v > 14, `${mode}: ${k.v}`);
  }
});

test('ramps: from high enough in the air a kart may still land on one', () => {
  const { g, k, p } = at('park', 0, 0, 0); const c = g.track.spot(p.s + 1, p.w + 1); Object.assign(k, { x: c.x, y: c.y + 2.4, z: c.z, off: p.w + 1, dir: c.dir - 0.5, air: true, vy: 3 });
  for (let n = 0; n < 5; n++) g.update(1 / 30);
  assert.ok(Math.abs(k.off) < p.w + 0.4);
});
