import test from 'node:test';
import assert from 'node:assert/strict';
import { MODES, trackOf, wrapAngle } from '../js/sports/kart-tracks.js';

for (const { id } of MODES) test(`track ${id}: closed, never through itself, curves a kart can take`, () => {
  const t = trackOf(id), p = t.points, n = p.length;
  assert.ok(t.length > 700 && t.length < 1300);
  let turn = 0, tight = 1e9;
  for (let i = 0; i < n; i++) {
    const a = p[i], b = p[(i + 1) % n], d = Math.hypot(b.x - a.x, b.z - a.z);
    assert.ok(d > 0.8 && d < 1.2, `a gap of ${d} at ${i}`);
    assert.ok(Math.abs(b.y - a.y) < t.steep, `too steep at ${i}: ${b.y - a.y}`);
    const c = t.at(i), e = t.at(i + 8), bend = wrapAngle(e.dir - c.dir); turn += wrapAngle(t.at(i + 1).dir - c.dir); tight = Math.min(tight, 8 / Math.abs(bend));
    assert.ok(a.y >= 0);
  }
  assert.ok(Math.abs(turn) < 0.1 || Math.abs(Math.abs(turn) - 2 * Math.PI) < 0.1, `turns ${turn}`);
  assert.ok(tight > t.w + 6, `tightest curve ${tight.toFixed(1)}`);
  for (let i = 0; i < n; i++) for (let j = i + 60; j < n; j++) if (n - (j - i) > 60) {
    const d = Math.hypot(p[i].x - p[j].x, p[i].z - p[j].z);
    if (d < p[i].w + p[j].w + t.verge * 2 + 2) assert.ok(Math.abs(p[i].y - p[j].y) > 6.5, `overlap at ${i} and ${j}: ${d.toFixed(1)} m, heights ${p[i].y.toFixed(1)} ${p[j].y.toFixed(1)}`);
  }
  for (const s of [0, 100.5, t.length - 1]) for (const off of [-6, 0, 5]) {
    const q = t.spot(s, off), r = t.near(q.x, q.z, s + 4);
    assert.ok(Math.abs(wrapAngle(((r.s - s) / t.length) * 2 * Math.PI)) < 0.01 && Math.abs(r.off - off) < 0.2);
  }
  for (const f of [...t.ramps, ...t.pads, ...t.boxes]) assert.ok(f.s > 20 && f.s < t.length - 30);
  for (const r of t.ramps) for (const k of [0, 10, 20]) assert.ok(Math.abs(t.at(r.s + k).bend) < 0.03, `ramp at ${r.s} is on a bend ${t.at(r.s + k).bend}`);
  for (const g of t.grid) assert.ok(Math.abs(t.at(g.s).bend) < 0.012, `the grid is on a bend: ${t.at(g.s).bend}`);
});

// ---------- races ----------
import { createKarts, SODA, JELLY, STORM, SNACK, THING, clockText } from '../js/sports/kart-core.js';
const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const people = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Player ${i + 1}`, color: '#123456', avatar: {} }));
/** Somebody who looks a little ahead, reacts late, wobbles and presses item now and then. */
function steady(g, slot, random, late = []) {
  const k = g.karts[slot], c = g.track.at(k.s + 16), err = wrapAngle(Math.atan2(c.x - k.x, k.z - c.z) - k.dir);
  late.push(Math.max(-1, Math.min(1, err * 2 + (random() - 0.5) * 0.25))); if (late.length > 5) late.shift();
  g.input(`p${slot}`, { t: 'steer', x: late[0] });
  if (k.item && random() < 0.03) g.input(`p${slot}`, { t: 'button', id: 'item' });
}
function race(mode, n, seed, driver = steady, watch = () => {}) {
  const random = seeded(seed), g = createKarts({ mode, players: people(n), random }), late = g.players.map(() => []);
  // These races are about driving by hand: everybody taps Done in the garage and turns Automatic drift off.
  for (const p of g.players) for (const id of ['driftmode:manual', 'done']) g.input(p.id, { t: 'button', id });
  let t = 0;
  while (g.phase !== 'over' && t < 260) { if (g.phase === 'race') g.players.forEach((_, i) => driver(g, i, random, late[i])); g.update(1 / 30); t += 1 / 30; watch(g, t); }
  for (let i = 0; i < 40; i++) g.update(1 / 30);
  return g;
}

const wins = [];
for (const { id } of MODES) test(`races on ${id}: right length, nobody stuck, a steady person has a fair chance`, () => {
  for (let seed = 1; seed <= (Number(process.env.RACES) || 2); seed++) {
    const slow = Array(12).fill(0); // twelve karts
    const g = race(id, 1, seed * 977, steady, (g) => {
      if (g.phase === 'race' && g.clock > 5) g.karts.forEach((k, i) => { slow[i] = k.v < 4 ? slow[i] + 1 : 0; assert.ok(slow[i] < 60, `${id}: kart ${i} is stuck`); });
      for (const k of g.karts) assert.ok(Number.isFinite(k.x + k.y + k.z) && k.y > g.track.at(k.s).y - Math.max(2.5, Math.sin(g.track.bankMost) * (g.track.w + 1) + 0.4) && k.y < g.track.at(k.s).y + 8);
    });
    const times = g.karts.map((k) => k.final).sort((a, b) => a - b);
    assert.equal(trackOf(id).laps, 3, 'three laps on every track');
    assert.ok(times[0] > 85 && times[0] < (id === 'volcano' ? 130 : 118), `${id}: won in ${clockText(times[0])}`);
    assert.ok(times[7] - times[0] < 22, `${id}: the last is ${(times[7] - times[0]).toFixed(1)} s behind`);
    assert.equal(g.result().rows.length, 12); // twelve karts
    wins.push(g.karts[0].place); if (process.env.SHOW) console.log(id, seed, 'place', g.karts[0].place, times.map((x) => x.toFixed(1)).join(' '));
  }
});
test('the steady person wins some races and loses some', () => { assert.ok(wins.some((p) => p === 1) && wins.some((p) => p > 1), wins.join(' ')); });
// Shaky, and nearly half a second late.
const poor = (g, slot, random, q) => {
  const k = g.karts[slot], c = g.track.at(k.s + 14), noise = (q.noise ?? 0) * 0.9 + (random() - 0.5) * 0.25; q.noise = noise;
  q.push(Math.max(-1, Math.min(1, wrapAngle(Math.atan2(c.x - k.x, k.z - c.z) - k.dir) * 1.3 + noise))); if (q.length > 14) g.input(`p${slot}`, { t: 'steer', x: q.shift() });
  if (k.item && random() < 0.01) g.input(`p${slot}`, { t: 'button', id: 'item' });
};
const watched = (mode, driver, seed) => { let n = 0, off = 0, company = 0; const g = race(mode, 1, seed, driver, (g) => { if (g.phase === 'race' && !g.karts[0].done) { const k = g.karts[0]; n++; off += Math.abs(k.off) > g.track.at(k.s).w; company += k.place < 12; } } /* not last of twelve */); if (process.env.SHOW) console.log(mode, 'off', (off / n).toFixed(2), 'not last', (company / n).toFixed(2), 'place', g.karts[0].place, 'behind', (g.karts[0].final - Math.min(...g.karts.map((k) => k.final))).toFixed(1)); return { g, off: off / n, company: company / n }; };
test('a poor driver stays on the road and has company', () => { for (const mode of ['park', 'volcano']) { const r = watched(mode, poor, 11); assert.ok(r.off < 0.08, `${mode} off the road ${r.off}`); assert.ok(r.company > 0.5, `${mode} not last ${r.company}`); } });
test('not steering never beats poor steering, and scraping the fence costs speed', () => {
  const a = watched('city', poor, 5).g.karts[0].final, r = watched('city', () => {}, 5), b = r.g.karts[0].final; assert.ok(r.off < 0.45, 'mostly on the road all the same'); assert.ok(a + 2 < b, `poor ${a} none ${b}`);
  const g = createKarts({ mode: 'city', players: people(1), random: seeded(2) }), k = g.karts[0]; while (g.phase !== 'race' || g.clock < 5) g.update(1 / 30);
  const v = k.v; k.scrape = 9; for (let i = 0; i < 60; i++) { k.boost = k.spin = 0; g.update(1 / 60); } assert.ok(k.v < v * 0.92, `${k.v} of ${v}`);
});

test('items: storms never fall on the one in last place, a shield saves you once, a big kart is not stopped', () => {
  const g = createKarts({ mode: 'park', players: people(2), random: seeded(3) });
  for (const p of g.players) g.input(p.id, { t: 'button', id: 'done' }); // straight through the garage
  for (let i = 0; i < 300; i++) g.update(1 / 30);
  assert.equal(g.phase, 'race');
  const [a, b] = g.karts, top = g.karts.find((k) => k.place === 1), last = g.karts.find((k) => k.place === 8);
  last.item = STORM; g.things.length = 0;
  if (last.who < 0) { last.wait = 0; } else g.input(`p${last.who}`, { t: 'button', id: 'item' });
  for (let i = 0; i < 4; i++) g.update(1 / 30);
  const cloud = g.things.find((t) => t.kind === THING.storm); assert.equal(cloud.target, top.i);
  g.things.length = 0; a.safe = 0; a.spin = 0; a.shield = 5; a.big = 0;
  const puddle = () => ({ id: 900, owner: 7, age: 3, kind: THING.jelly, s: a.s, off: a.off, r: 1.5 });
  g.things.push(puddle()); g.update(1 / 60); assert.ok(a.spin === 0 && a.shield === 0, 'the bubble pops instead');
  a.safe = 0; g.things.push(puddle()); g.update(1 / 60); assert.ok(a.spin > 0);
  b.spin = b.safe = 0; b.item = SNACK; g.input('p1', { t: 'button', id: 'item' }); assert.ok(b.big > 0 && b.item === 0);
  g.input('p1', { t: 'button', id: 'item' }); // nothing in the hand: nothing happens
  b.item = SODA; g.input('p1', { t: 'button', id: 'item' }); assert.ok(b.boost > 1);
  a.item = JELLY; a.spin = 0; const n = g.things.length; g.input('p0', { t: 'button', id: 'item' }); assert.equal(g.things.length, n + 1);
});
test('drift: a hop while steering slides, and letting go gives a boost', () => {
  const g = createKarts({ mode: 'park', players: people(1), random: seeded(9) }), k = g.karts[0];
  for (const id of ['driftmode:manual', 'done']) g.input('p0', { t: 'button', id }); // this is the Manual drift
  while (g.phase !== 'race' || g.clock < 5) g.update(1 / 30);
  g.input('p0', { t: 'steer', x: 0.8 }); g.input('p0', { t: 'button', id: 'drift' });
  for (let i = 0; i < 40; i++) g.update(1 / 60);
  k.boost = 0; assert.equal(k.drift, 1); k.charge = 1; g.input('p0', { t: 'steer', x: 0 });
  for (let i = 0; i < 20; i++) g.update(1 / 60);
  assert.ok(k.drift === 0 && k.boost > 0);
});
test('eight people, and phones that go away: the race still ends, frames hold plain numbers only', () => {
  const said = new Set(), g = race('city', 8, 21, (g, i, r, late) => { if (i === 3 && g.clock > 20) g.setConnected('p3', false); else steady(g, i, r, late); }, (g) => { for (const e of g.events) if (e[1] !== 'feel' && e[2]) said.add(e[2]); });
  assert.deepEqual([...said].map((s) => s.replace(/^.* wins!$/, 'X wins!')), ['X wins!'], 'big letters only for what concerns everybody');
  assert.equal(g.phase, 'over'); const f = g.frame();
  assert.deepEqual(JSON.parse(JSON.stringify(f)), f); assert.equal(f.k.length, 12); // twelve karts assert.ok(f.k.every((k) => k.length === 17 && k.every(Number.isFinite)));
  assert.ok(g.result().rows.some((r) => r.name === 'Player 4'));
});

// ---------- the wheel ----------
import { SteerDetector } from '../js/motion-kart.js';
import { cleanInput } from '../js/arcade.js';
/** An iPhone held sideways: turned `deg` clockwise, its screen leaning back by `back`; top 1 = its top points left. */
const wheel = (deg, top = 1, back = 35, rz = 0, t = 0) => { const a = (deg * Math.PI) / 180, f = Math.cos((back * Math.PI) / 180) * -9.8; return { t, rx: 0, ry: 0, rz, gx: f * Math.cos(a) * top, gy: f * Math.sin(a) * top, gz: Math.sin((back * Math.PI) / 180) * -9.8 }; };
test('the phone as a wheel: right is right whichever way round it is held', () => {
  for (const top of [1, -1]) for (const back of [0, 35, 60]) {
    const d = new SteerDetector(), hold = (deg) => { for (let i = 0; i < 60; i++) d.push(wheel(deg, top, back, 0, (d.last ?? 0) + 17)); return d.steer; };
    assert.equal(hold(0), 0); assert.ok(hold(20) > 0.3 && hold(20) < 0.7); assert.ok(hold(45) > 0.95); assert.ok(hold(-20) < -0.3); assert.ok(hold(-60) === -1); assert.equal(d.side, top);
  }
  const quick = new SteerDetector(); let t = 0, deg = 0;
  for (; t < 500; t += 17) quick.push(wheel(0, 1, 35, 0, t));
  for (let i = 0; i < 8; i++) { t += 17; deg += 4; quick.push(wheel(deg, 1, 35, -4 / 0.017, t)); }
  assert.ok(quick.angle > 28 && quick.angle < 36, `it follows at once: ${quick.angle}`);
  const tall = new SteerDetector(); for (let i = 0; i < 90; i++) tall.push(wheel(90, 1, 35, 0, i * 17));
  assert.ok(!tall.sideways && tall.steer === 0, 'held upright it goes straight and says so');
});
test('a phone held upright is no wheel: soon the kart waits, and sideways again it drives at once', () => {
  for (const back of [20, 35, 55]) { // leaning back as far as people do when they read
    const d = new SteerDetector(); let t = 0; const hold = (deg, ms) => { for (const end = t + ms; t < end; t += 17) d.push(wheel(deg, 1, back, 0, t)); };
    hold(0, 1000); assert.ok(!d.standing); hold(90, 2000); assert.ok(d.standing, `leaning back ${back}`); hold(0, 60); assert.ok(!d.standing);
    hold(50, 4000); assert.ok(!d.standing, 'a hard turn is not upright');
  }
  const g = createKarts({ mode: 'park', players: people(1), random: seeded(4) }), k = g.karts[0], go = (s, msg) => { for (let i = 0; i < s * 30; i++) { g.input('p0', { t: 'steer', x: 0, ...msg }); g.update(1 / 30); } };
  while (g.phase !== 'race') go(0.1, {});
  go(3, {}); assert.ok(k.v > 12); go(6, { u: 1 }); assert.ok(k.v < 1, `still rolls at ${k.v}`); go(4, {}); assert.ok(k.v > 12);
  assert.deepEqual(cleanInput({ t: 'steer', x: 0, p: 0, u: 1 }, ['steer']), { t: 'steer', x: 0, p: 0, u: 1 }); assert.deepEqual(cleanInput({ t: 'steer', x: 0, u: 5 }, ['steer']), { t: 'steer', x: 0 });
});
test('the headline says the place when a computer wins, and the winner when a person does', () => {
  for (const [n, best, want] of [[1, 2, /^You came 2nd!$/], [2, 3, /^.+ wins! Best of you: Player 1, 3rd$/], [2, 1, /^Player 1 wins!$/]]) {
    const g = createKarts({ mode: 'park', players: people(n), random: seeded(4) }); while (g.phase !== 'race') g.update(1 / 30);
    let c = 0; g.karts.forEach((k) => { k.done = k.who === 0 ? best : k.who > 0 ? 9 : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter((x) => x !== best)[c++]; });
    for (let i = 0; i < 120; i++) g.update(1 / 30);
    assert.match(g.result().title, want); assert.equal(g.result().headline, true);
  }
});

// ---------- what stands in the road, who has which paint, and how good the computers are ----------
import { hazardOff, PAINTS, CPU } from '../js/sports/kart-core.js';
for (const { id } of MODES) test(`blocks on ${id}: solid, a kart stops against one and gets round it, never through`, () => {
  trackOf(id).hazards.forEach((h, n) => { for (const aim of [-1, 0, 1]) {
    const g = createKarts({ mode: id, players: people(1), random: seeded(4 + n) }); g.input('p0', { t: 'button', id: 'done' });
    while (g.phase !== 'race' || g.clock < 1) g.update(1 / 30);
    g.karts.forEach((q, i) => { if (i) { q.x += 500; q.done = 1; } });
    const k = g.karts[0], half = { ball: 1.5, barrier: 1.6, rock: 1.4, candy: 1.55, robot: 1.1, ghost: 1.2, cup: 1.3 }[h.kind], long = { ball: 1.5, barrier: 0.4, rock: 1.4, candy: 0.5, robot: 1, ghost: 0.9, cup: 1.3 }[h.kind];
    let off = hazardOff(g.track, h, g.clock + 0.3) + aim; const c = g.track.spot(h.s - 8, off);
    Object.assign(k, { x: c.x, y: c.y, z: c.z, dir: c.dir, s: h.s - 8, off, v: 24, vy: 0, air: false, hop: false }); let hit = false, past = false;
    for (let i = 0; i < 90 && !past; i++) {
      g.update(1 / 30); const ds = k.s - h.s, d = Math.abs(k.off - hazardOff(g.track, h, g.clock));
      hit ||= g.events.some((e) => e[1] === 'bump'); past = ds > 3;
      assert.ok(Math.abs(ds) > long + 0.5 || d > half + 0.4, `${h.kind}: inside it at ${ds.toFixed(1)}, ${d.toFixed(1)}`);
    }
    assert.ok(hit, 'it is felt'); assert.ok(past, 'nobody gets stuck on it');
  } });
});
test('paint: people first, computers take what is left, and nobody shares one', () => {
  const g = createKarts({ mode: 'park', players: people(2), random: seeded(8) }), bots = () => g.frame().looks.slice(2).map((l) => l[1]);
  assert.equal(new Set(bots()).size, 10);
  for (let c = 0; c < 10; c++) { g.input('p0', { t: 'button', id: `look:colour:${c}` }); assert.equal(g.frame().looks[0][1], c); assert.ok(!bots().includes(c), `a computer kept paint ${c}`); assert.equal(new Set(bots()).size, 10); assert.ok(bots().every((b) => PAINTS[b])); }
  g.input('p1', { t: 'button', id: 'look:colour:9' }); assert.equal(g.frame().looks[1][1], -1, 'somebody was first'); assert.deepEqual(g.taken('p1'), [9]);
  g.input('p0', { t: 'button', id: 'look:colour:none' }); assert.equal(g.frame().looks[0][1], -1); g.input('p1', { t: 'button', id: 'look:colour:9' }); assert.equal(g.frame().looks[1][1], 9);
});
test('computers: Easy, Normal and Hard, picked in the garage', () => {
  const g = createKarts({ mode: 'park', players: people(1), random: seeded(8) }); assert.equal(g.level, 'normal');
  for (const l of Object.keys(CPU)) { g.input('p0', { t: 'button', id: `level:${l}` }); assert.equal(g.level, l); } g.input('p0', { t: 'button', id: 'level:silly' }); assert.equal(g.level, 'hard');
  assert.ok(CPU.easy.least < CPU.normal.least && CPU.normal.least < CPU.hard.least && CPU.easy.hunt < CPU.normal.hunt && CPU.normal.hunt < CPU.hard.hunt);
});
