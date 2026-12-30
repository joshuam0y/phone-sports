import test from 'node:test';
import assert from 'node:assert/strict';
import { MODES, trackOf } from '../js/sports/kart-tracks.js';
import { createKarts, fallAt, hazardOff, swingUp, WARN, CPU, JELLY, clockText } from '../js/sports/kart-core.js';

const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const people = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Player ${i + 1}`, color: '#123456', avatar: {} }));
const FRESH = ['moon', 'crater', 'castle', 'coaster'];
/** One person alone on the road, one second into the race, everybody else half a lap away. put(s, off, v): sets them down there. */
function alone(mode) {
  const g = createKarts({ mode, players: people(1), random: seeded(5) });
  for (const id of ['driftmode:manual', 'done']) g.input('p0', { t: 'button', id });
  while (g.phase !== 'race' || g.clock < 1) g.update(1 / 30);
  const k = g.karts[0], t = g.track;
  const put = (s, off, v = 24, more = {}) => { const c = t.spot(s, off); g.events.length = 0; g.karts.forEach((q, i) => { if (i) { const e = t.spot(s + t.length / 2 + i * 9, 0); Object.assign(q, { x: e.x, y: e.y, z: e.z, dir: e.dir, s: t.mod(s + t.length / 2 + i * 9), off: 0, done: 1 }); } }); Object.assign(k, { x: c.x, y: c.y, z: c.z, dir: c.dir, s: t.mod(s), off, v, vy: 0, air: false, hop: false, boost: 0, spin: 0, safe: 0, slowed: 0, fly: 0, ...more }); };
  const ahead = (s) => { const d = s - k.s; return d - t.length * Math.round(d / t.length); };
  return { g, k, t, put, ahead };
}

test('each new track has something no other track has', () => {
  const has = (id) => { const t = trackOf(id); return { low: t.low.length, falls: t.falls.length, swings: t.swings.length, split: t.split ? 1 : 0, coast: t.coast ? 1 : 0 }; };
  const all = Object.fromEntries(MODES.map(({ id }) => [id, has(id)]));
  for (const [id, thing] of [['moon', 'low'], ['crater', 'falls'], ['castle', 'swings'], ['castle', 'split'], ['coaster', 'coast']]) for (const { id: other } of MODES) assert.equal(all[other][thing] > 0, other === id, `${thing} on ${other}`);
  assert.ok(trackOf('crater').jumps.length && trackOf('coaster').jumps.length);
  for (const { id } of MODES) if (!FRESH.includes(id)) { const t = trackOf(id); assert.equal(t.jumps.length, 0); assert.equal(t.bankMost, 0.2); for (let s = 0; s < t.length; s += 9) assert.ok(t.pull(s) === 1 && !t.gapAt(s) && !t.splitAt(s)); }
});

for (const mode of FRESH) test(`${mode}: twelve karts finish on Easy, Normal and Hard, whoever drives, and nobody is ever stuck`, () => {
  for (const level of Object.keys(CPU)) for (const [n, seed] of [[1, 31], [8, 77]]) {
    const g = createKarts({ mode, players: people(n), random: seeded(seed) }), slow = Array(12).fill(0);
    g.input('p0', { t: 'button', id: `level:${level}` }); for (const p of g.players) g.input(p.id, { t: 'button', id: 'done' });
    for (const p of g.players) g.setConnected(p.id, false); // computers drive for everybody
    for (let i = 0; i < 6000 && g.karts.some((k) => k.prog < g.track.laps * g.track.length); i++) {
      g.update(1 / 30); g.left = -1; delete g.quiet; if (g.phase === 'over') break;
      if (g.phase === 'race' && g.clock > 5) g.karts.forEach((k, j) => { slow[j] = k.v < 4 ? slow[j] + 1 : 0; assert.ok(slow[j] < 60, `${level}: kart ${j} is stuck at ${(k.s / g.track.length).toFixed(3)}`); });
      for (const k of g.karts) assert.ok(k.y >= g.track.ground(k.s, k.off) - 0.01 && Number.isFinite(k.x + k.z), 'never under the road');
    }
    assert.ok(g.karts.every((k) => k.prog >= g.track.laps * g.track.length - 1), `${level}: all of them three laps`);
    const t = g.karts.map((k) => k.done || k.final).sort((a, b) => a - b); if (process.env.SHOW) console.log(mode, level, n, clockText(t[0]), clockText(t[11]));
    assert.ok(t[11] < 135, `${level}: the last in ${clockText(t[11])}`);
  }
});

test('nobody at the wheel: the kart still gets round every new track', () => {
  for (const mode of FRESH) { const { g, k, put } = alone(mode); put(30, 0); const from = k.prog; for (let i = 0; i < 30 * 80; i++) g.update(1 / 30); assert.ok(k.prog - from > g.track.length * 1.2, `${mode}: ${(k.prog - from).toFixed(0)} m`); }
});

for (const mode of ['crater', 'castle', 'coaster']) test(`${mode}: the big jump carries everybody over, slow, fast or spinning`, () => {
  for (const speed of [2, 12, 25, 36]) for (const off of [-7, 0, 7]) for (const spin of [0, 1.1]) {
    const { g, k, t, put, ahead } = alone(mode), j = t.jumps[0]; put(j.s - 3, off, speed, { spin, boost: speed > 30 ? 2 : 0 });
    let flew = 0, top = 0;
    for (let i = 0; i < 240 && ahead(j.s + j.gap + 25) > 0; i++) {
      g.update(1 / 60); const over = t.gapAt(k.s);
      if (over && ahead(j.s) < -0.6) assert.ok(k.air, `touched down in the gap with ${speed} m/s, ${-ahead(j.s)} m in`);
      if (k.air) { flew += 1 / 60; top = Math.max(top, k.y - t.at(k.s).y); }
    }
    assert.ok(ahead(j.s + j.gap + 25) <= 0, 'arrived'); assert.ok(flew > 1.2 && top > 4 && top < 8.5, `flew ${flew.toFixed(2)} s, ${top.toFixed(1)} m high`);
  }
  // Nothing can lie where there is no road.
  const { g, k, t, put } = alone(mode), j = t.jumps[0]; put(j.s + 12, 0, 25, { air: true, y: 30, fly: 25, item: JELLY });
  g.input('p0', { t: 'button', id: 'item' }); assert.equal(t.gapAt(g.things[0].s), null);
});

test('moon: a hop lasts much longer where gravity is low, and is as always elsewhere', () => {
  const hop = (mode, s) => { const { g, k, put } = alone(mode); put(s, 0, 20); g.input('p0', { t: 'button', id: 'drift' }); let n = 0; for (let i = 0; i < 200; i++) { g.update(1 / 60); if (!k.air) break; n++; } return n / 60; };
  const t = trackOf('moon'), z = t.low[0], near = hop('moon', 40), far = hop('moon', z.s0 + 25), park = hop('park', 40);
  assert.ok(Math.abs(near - park) < 0.05, `${near} ${park}`); assert.ok(far > near * 1.8, `${far} against ${near}`);
  const fly = (mode, i) => { const { g, k, t, put } = alone(mode); put(t.ramps[i].s - 6, 0, 25); let n = 0; for (let q = 0; q < 240; q++) { g.update(1 / 60); if (k.air) n++; } return n / 60; };
  assert.ok(fly('moon', 0) > fly('park', 0) * 1.7);
});

test('crater: a falling rock warns first, bumps who is under it and leaves nothing on the road', () => {
  const t = trackOf('crater');
  for (const h of t.falls) for (let c = 0; c < 6; c++) {
    const lands = c * h.period - h.phase + WARN; if (lands < 1) continue;
    const f = fallAt(t, h, lands - 1.5); assert.ok(Math.abs(f.left - 1.5) < 1e-6); assert.ok(Math.abs(f.off) <= t.w - 2, 'on the road'); assert.equal(fallAt(t, h, lands + 0.5).off, f.off, 'where the ring was');
    for (const away of [0, 4]) {
      const { g, k, put } = alone('crater'); g.clock = lands - 0.02; put(h.s, f.off + (f.off > 0 ? -away : away), 20); g.update(1 / 20);
      assert.equal(g.events.some((e) => e[1] === 'bump'), !away, `${away} m away`); assert.equal(k.air, !away);
      for (let i = 0; i < 60; i++) g.update(1 / 30); assert.ok(k.v > 12 && !k.air, 'and on it goes');
    }
  }
});

test('castle: a pendulum is solid while it is low, and there is room under it at the sides', () => {
  const t = trackOf('castle');
  for (const h of t.swings) {
    let low = 0, high = 0; for (let c = 0; c < h.period; c += 0.05) { const off = hazardOff(t, h, c), up = swingUp(h, c); assert.ok(up > 0.1 && Math.abs(off) < t.w); if (up < 1.5) { low++; assert.ok(Math.abs(off) < 5.2); } else high++; }
    assert.ok(low > 10 && high > 10, `${low} ${high}`);
    for (let c = 0; c < h.period; c += 0.3) for (const off of [-6.9, -2, 0, 2, 6.9]) {
      const { g, k, put, ahead } = alone('castle'); g.clock = 5 + c; put(h.s - 6, off, 24); let past = false;
      for (let i = 0; i < 120 && !past; i++) { g.update(1 / 30); const d = Math.abs(k.off - hazardOff(t, h, g.clock)), ds = Math.abs(ahead(h.s)); if (swingUp(h, g.clock) < 1.4 && k.y < t.ground(k.s, k.off) + 1) assert.ok(ds > 1 || d > 1.5, `inside it: ${ds.toFixed(1)} ${d.toFixed(1)}`); past = ahead(h.s) < -3; }
      assert.ok(past, 'nobody gets stuck on it'); if (Math.abs(off) > 6) assert.ok(!g.events.some((e) => e[1] === 'bump'), 'the sides are free');
    }
  }
});

test('castle: the wall of the shortcut is solid from both sides, and its front leads you past', () => {
  const t = trackOf('castle'), w = t.split, mid = t.mod(w.s0 + 20);
  for (const from of [-1, 1]) { // from the road into it, and from the shortcut into it
    const { g, k, put } = alone('castle'), wall = t.splitAt(mid); put(mid, wall.at + from * 3, 24); k.dir -= from * 0.7;
    for (let i = 0; i < 60; i++) { g.update(1 / 60); const q = t.splitAt(k.s); if (!q) break; assert.ok((k.off - q.at) * from >= q.room - 0.01, 'through the wall'); }
    assert.ok(k.v > 8);
  }
  for (let d = -1.6; d <= 1.6; d += 0.2) { const { g, k, put } = alone('castle'), s = t.mod(w.s0 - 14); put(s, w.side * (t.w + 0.6) + d, 24); let last = k.off; for (let i = 0; i < 90; i++) { g.update(1 / 60); assert.ok(Math.abs(k.off - last) < 0.4, 'no sudden shove'); last = k.off; } assert.ok(k.v > 12, `${d}: ${k.v}`); }
  // Some computers take it, most do not.
  const g = createKarts({ mode: 'castle', players: people(1), random: seeded(6) }); g.input('p0', { t: 'button', id: 'done' }); const took = new Set();
  for (let i = 0; i < 3300; i++) { g.update(1 / 30); for (const k of g.karts) { const q = t.splitAt(k.s); if (g.phase === 'race' && q && (k.off - q.at) * w.side > 0) took.add(`${k.i}/${k.lap}`); } }
  assert.ok(took.size >= 3 && took.size < 14, `${took.size} times`);
});

test('coaster: down the big drop everybody is faster, and nothing is slower uphill', () => {
  const speed = (from, metres) => { const { g, k, put, ahead } = alone('coaster'); put(from * g.track.length, 0, 25); let top = 0; for (let i = 0; i < 300 && ahead(from * g.track.length + metres) > 0; i++) { g.update(1 / 60); k.boost = 0; top = Math.max(top, k.v); } return top; };
  assert.ok(speed(0.34, 45) > 26.5, `down ${speed(0.34, 45)}`); assert.ok(speed(0.12, 40) > 24, 'up');
});

test('every new track has a shortcut and a big jump, and a flip in that jump gives a boost', () => {
  for (const mode of FRESH) {
    const { g, k, t, put } = alone(mode); assert.ok(t.cut.len > 60 && t.cut.extra >= 8, 'a shortcut');
    put((t.jumps[0]?.s ?? t.ramps[0].s) - 5, 0, 25); let air = 0, asked = false, boosted = false;
    for (let i = 0; i < 240; i++) { g.update(1 / 60); if (k.air) { air += 1 / 60; if (!asked && air > 0.2) { asked = true; g.input('p0', { t: 'button', id: 'flip' }); assert.ok(k.flip, `${mode}: it flips`); } } else if (asked && k.boost > 0.5) { boosted = true; break; } }
    assert.ok(air > 1.2, `${mode}: ${air.toFixed(2)} s in the air`); assert.ok(boosted, `${mode}: a boost for it`);
  }
});

test('every track has its name in the menus, its music and its pictures', async () => {
  const { KART_TRACKS } = await import('../js/catalog.js'), { TRACK_SONGS } = await import('../js/kart-music.js'), { statSync } = await import('node:fs');
  assert.deepEqual(KART_TRACKS.map(([id, name]) => ({ id, name })), MODES); assert.deepEqual([...TRACK_SONGS].sort(), MODES.map((m) => m.id).sort());
  for (const { id } of MODES) for (const [type, most] of [['jpg', 90000], ['mp4', 700000]]) { const n = statSync(new URL(`../assets/tracks/${id}.${type}`, import.meta.url)).size; assert.ok(n > 9000 && n < most, `${id}.${type}: ${n}`); }
});
