import test from 'node:test';
import assert from 'node:assert/strict';
import { MODES, trackOf, wrapAngle } from '../js/sports/kart-tracks.js';
import { createKarts, hazardOff } from '../js/sports/kart-core.js';

const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
/** One person in a time trial (nobody in the way), set down at s, off. */
function alone(mode, s, off, v = 25, seed = 5) {
  const random = seeded(seed), g = createKarts({ mode, players: [{ id: 'p0', name: 'P', color: '#123456', avatar: {} }], random, way: 'trial', ghosts: new Map() });
  for (const id of ['driftmode:manual', 'done']) g.input('p0', { t: 'button', id });
  while (g.phase !== 'race' || g.clock < 1) g.update(1 / 30);
  const k = g.karts[0], c = g.track.spot(s, off); Object.assign(k, { x: c.x, y: c.y, z: c.z, dir: c.dir, s: g.track.mod(s), off, v, vy: 0, air: false, boost: 0 });
  return { g, k, t: g.track, random };
}
/** Drives past the hidden lane, on the road or through it. Returns the seconds and whether the kart was behind the hedge. */
function pass(mode, hidden, from, seed) {
  const q = trackOf(mode).secret, start = q.s0 - 45, { g, k, t, random } = alone(mode, start, from, 25, seed), late = []; let time = 0, inside = false;
  while (time < 20 && t.mod(k.s - start + 1) < q.len + 76) {
    const u = t.mod(k.s - q.s0 + 40), into = hidden && u < 24 + q.len, off = into ? q.side * (u < 40 ? t.w - 1.5 : t.w + 5) : 0, p = t.spot(k.s + (into && u >= 40 ? 12 : 16), off);
    late.push(Math.max(-1, Math.min(1, wrapAngle(Math.atan2(p.x - k.x, k.z - p.z) - k.dir) * 2 + (random() - 0.5) * 0.3))); if (late.length > 4) late.shift();
    g.input('p0', { t: 'steer', x: late[0] }); g.update(1 / 30); time += 1 / 30;
    const h = t.hedgeAt(k.s); if (h && (k.off - h.at) * h.side > 0) inside = true;
  }
  return { time, inside };
}

for (const { id } of MODES) test(`${id}: the hidden lane can be found by hand and is quicker, but only a little`, () => {
  const t = trackOf(id), q = t.secret; assert.ok(q && q.len > 60);
  assert.ok(q.s1 < t.cut.s0 || q.s0 > t.cut.s1, 'not on top of the shortcut with the sign');
  let road = 0, lane = 0, inside = 0; for (const from of [-3, 0, 4]) for (const seed of [1, 2, 3]) { road += pass(id, false, from, seed).time / 9; const r = pass(id, true, from, seed); lane += r.time / 9; inside += r.inside; }
  assert.ok(inside >= 7, `a small risk only: ${inside} of 9 got in`);
  assert.ok(road - lane > 0.12 && road - lane < 2, `road ${road.toFixed(2)} lane ${lane.toFixed(2)}`);
});

for (const { id } of MODES) test(`${id}: the hedge is solid from both sides and nobody gets stuck on it`, () => {
  const q = trackOf(id).secret, mid = q.s0 + q.len * 0.5;
  for (const from of [-1, 1]) for (const turn of [0.4, 0.9]) {
    const { g, k, t } = alone(id, mid, 0, 24), w = t.hedgeAt(mid), c = t.spot(mid, w.at + from * 3); Object.assign(k, { x: c.x, y: c.y, z: c.z, off: w.at + from * 3 }); k.dir -= from * turn;
    for (let i = 0; i < 90; i++) { g.input('p0', { t: 'steer', x: -from }); g.update(1 / 60); const h = t.hedgeAt(k.s); if (!h || h.room < 0.5) break; assert.ok((k.off - h.at) * from >= h.room - 0.01, 'through the hedge'); }
    assert.ok(k.v > 6);
  }
  // Nose first into its point: led past on one side.
  const { g, k, t } = alone(id, q.s0 + q.mouth - 14, q.side * (trackOf(id).w + 0.6), 25); const was = k.prog; for (let i = 0; i < 60; i++) g.update(1 / 30); assert.ok(k.prog - was > 30, `only ${(k.prog - was).toFixed(1)} m`); void t;
});

test('hidden lanes: computers take one now and then, never most of them', () => {
  for (const mode of ['park', 'moon', 'castle']) {
    const g = createKarts({ mode, players: [{ id: 'p0', name: 'P', color: '#123456', avatar: {} }], random: seeded(8) }), took = new Set(); g.input('p0', { t: 'button', id: 'done' });
    for (let i = 0; i < 3300; i++) { g.update(1 / 30); if (g.phase === 'race') for (const k of g.karts) { const h = g.track.hedgeAt(k.s); if (h && (k.off - h.at) * h.side > 0) took.add(`${k.i}/${k.lap}`); } }
    assert.ok(took.size >= 1 && took.size <= 8, `${mode}: ${took.size}`);
  }
});

test('every track has a jump long enough for two tricks, and two tricks boost longer than one', () => {
  for (const { id } of MODES) {
    const t = trackOf(id), big = t.jumps[0]?.s ?? t.ramps.find((r) => r.big)?.s ?? t.ramps[0].s, boost = (tricks) => {
      const { g, k } = alone(id, big - 6, 0); let air = 0, done = 0;
      for (let i = 0; i < 180; i++) { g.update(1 / 60); if (k.air && !k.hop) { air++; if (air > 4 && done < tricks.length) g.input('p0', { t: 'button', id: tricks[done++] }); } else if (air > 20) return [air / 60, k.boost]; }
      return [air / 60, 0];
    };
    const [air, one] = boost(['flip']), [, two] = boost(['flip', 'drift']); assert.ok(air > 0.8, `${id}: ${air.toFixed(2)} s in the air`); assert.ok(two > one + 0.4, `${id}: ${one} ${two}`);
  }
});

test('blocks: a kart that keeps steering into one is past it within two seconds', () => {
  for (const { id } of MODES) trackOf(id).hazards.forEach((h) => { for (const wait of [0, 1.7, 3.4, 5.1]) for (const aim of [-1.5, 0, 1.5]) {
    const { g, k, t } = alone(id, h.s - 60, 0); for (let i = 0; i < wait * 30; i++) { k.s = h.s - 60; g.update(1 / 30); }
    const off = hazardOff(t, h, g.clock) + aim, c = t.spot(h.s - 5, off); Object.assign(k, { x: c.x, y: c.y, z: c.z, dir: c.dir, s: t.mod(h.s - 5), off, v: 24, air: false }); let time = 0;
    while (time < 4 && t.mod(k.s - h.s + 20) < 23) { const p = t.spot(k.s + 12, hazardOff(t, h, g.clock)); g.input('p0', { t: 'steer', x: Math.max(-1, Math.min(1, 2 * wrapAngle(Math.atan2(p.x - k.x, k.z - p.z) - k.dir))) }); g.update(1 / 30); time += 1 / 30; }
    assert.ok(time < 2, `${h.kind} on ${id}: ${time.toFixed(1)} s`);
  } });
});
