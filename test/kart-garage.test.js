import test from 'node:test';
import assert from 'node:assert/strict';
import { createKarts, cleanLook, readGarageButton, garageOver, tiltEffect, garageButtons, GARAGE, BODIES } from '../js/sports/kart-core.js';
import { SteerDetector, TiltDetector } from '../js/motion-kart.js';

const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const people = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Player ${i + 1}`, color: '#123456', avatar: {} }));
const wheel = (deg, top = 1, back = 35, rz = 0, t = 0) => { const a = (deg * Math.PI) / 180, f = Math.cos((back * Math.PI) / 180) * -9.8; return { t, rx: 0, ry: 0, rz, gx: f * Math.cos(a) * top, gy: f * Math.sin(a) * top, gz: Math.sin((back * Math.PI) / 180) * -9.8 }; };
const press = (g, id, button) => g.input(id, { t: 'button', id: button });

test('garage: six bodies, looks are cleaned, and only real garage buttons count', () => {
  assert.ok(BODIES.length >= 6);
  assert.deepEqual(cleanLook({ body: 5, colour: 2, wheels: 3, extra: 4, auto: false }), { body: 5, colour: 2, wheels: 3, extra: 4, auto: false });
  assert.deepEqual(cleanLook({ body: 99, colour: -3, wheels: 'x' }), { body: -1, colour: -1, wheels: 0, extra: 0, auto: true });
  assert.deepEqual(readGarageButton('look:body:4'), { body: 4 });
  assert.deepEqual(readGarageButton('steer:manual'), { auto: false });
  assert.deepEqual(readGarageButton('driftmode:auto'), { driftAuto: true });
  assert.deepEqual(readGarageButton('done'), { done: true });
  for (const bad of ['look:body:6', 'look:paint:1', 'drift', 'item', '', null]) assert.equal(readGarageButton(bad), null, String(bad));
  const ids = garageButtons().map((b) => b.id);
  assert.ok(ids.includes('done') && ids.includes('steer:auto') && ids.includes('driftmode:manual'));
});

test('garage: waits for everybody to tap Done, or 25 s, and choices are kept for the race', () => {
  assert.equal(GARAGE, 25);
  assert.equal(garageOver([{ ready: true }, { ready: false }], 3), false);
  assert.equal(garageOver([{ ready: true }, { ready: false, connected: false }], 3), true);
  assert.equal(garageOver([{ ready: false }], 25), true);
  const g = createKarts({ mode: 'park', players: people(2), random: seeded(1) });
  assert.equal(g.phase, 'garage');
  assert.equal(g.players[0].auto, true, 'Automatic steering by default');
  assert.equal(g.players[0].driftAuto, true, 'Automatic drift by default');
  press(g, 'p0', 'look:body:5'); press(g, 'p0', 'look:colour:3'); press(g, 'p0', 'look:wheels:1'); press(g, 'p0', 'look:extra:2');
  press(g, 'p0', 'steer:manual'); press(g, 'p0', 'driftmode:manual');
  press(g, 'p0', 'done');
  for (let i = 0; i < 30; i++) g.update(1 / 30);
  assert.equal(g.phase, 'garage', 'one of two is done');
  press(g, 'p1', 'done');
  g.update(1 / 30);
  assert.equal(g.phase, 'grid', 'everybody done');
  assert.deepEqual(g.players[0].look, { body: 5, colour: 3, wheels: 1, extra: 2, auto: true });
  assert.equal(g.players[0].auto, false); assert.equal(g.players[0].driftAuto, false);
  const f = g.frame();
  assert.deepEqual(f.looks[0].slice(0, 4), [5, 3, 1, 2]);
  assert.equal(f.looks.length, 12);

  const slow = createKarts({ mode: 'city', players: people(3), random: seeded(2) });
  for (let t = 0; t < 24.5; t += 1 / 30) slow.update(1 / 30);
  assert.equal(slow.phase, 'garage');
  for (let t = 0; t < 1; t += 1 / 30) slow.update(1 / 30);
  assert.equal(slow.phase, 'grid', 'starts after 25 s');
});

test('twelve karts: people first, computers fill the rest, and the grid has a spot for each', () => {
  for (const n of [1, 4, 8]) {
    const g = createKarts({ mode: 'park', players: people(n), random: seeded(n) });
    assert.equal(g.karts.length, 12);
    assert.equal(g.racers.filter((r) => r.who >= 0).length, n);
    assert.equal(new Set(g.racers.map((r) => r.name)).size, 12, 'every racer has its own name');
    const spots = g.karts.map((k) => `${k.s.toFixed(1)},${k.off.toFixed(1)}`);
    assert.equal(new Set(spots).size, 12, 'no two karts share a spot');
  }
});

test('results say who is a computer', () => {
  const g = createKarts({ mode: 'park', players: people(2), random: seeded(5) });
  for (const p of g.players) press(g, p.id, 'done');
  let t = 0; while (g.phase !== 'over' && t < 300) { g.update(1 / 30); t += 1 / 30; }
  for (let i = 0; i < 40; i++) g.update(1 / 30);
  const rows = g.result().rows;
  assert.equal(rows.length, 12);
  assert.equal(rows.filter((r) => r.cpu === false).length, 2);
  assert.ok(rows.every((r) => typeof r.cpu === 'boolean' && typeof r.color === 'string'));
  for (const r of rows.filter((q) => !q.cpu)) assert.ok(['Player 1', 'Player 2'].includes(r.name));
});

const run = (deg, back, ms, d, clock, top = 1) => { for (let i = 0; i < ms / 17; i++) { clock.t += 17; d.push(wheel(deg, top, back, 0, clock.t)); } };

test('tilt: neutral is how the phone is held, with a wide dead zone', () => {
  for (const held of [10, 35, 60]) {
    const d = new TiltDetector(), c = { t: 0 };
    run(0, held, 1500, d, c);
    assert.ok(d.lean === 0, `lean ${d.lean}`);
    run(0, held + 8, 800, d, c); assert.ok(d.lean === 0, 'small lean back does nothing');
    run(0, held - 8, 800, d, c); assert.ok(d.lean === 0, 'small lean forward does nothing');
    run(0, held + 32, 800, d, c); assert.ok(d.lean < -0.8, `lean back ${d.lean}`);
    run(0, held, 1200, d, c);
    run(0, held - 32, 800, d, c); assert.ok(d.lean > 0.9, `lean forward ${d.lean}`);
  }
  // Steering left and right does not read as up and down.
  const d = new TiltDetector(), c = { t: 0 };
  run(0, 35, 1500, d, c); run(30, 35, 800, d, c); assert.ok(d.lean === 0, `lean ${d.lean}`);
});

test('tilt: a quick pull up is a hop, a slow lean back is not', () => {
  const d = new SteerDetector(), c = { t: 0 };
  run(0, 35, 1500, d, c); d.pulled();
  for (let i = 1; i <= 6; i++) { c.t += 17; d.push(wheel(0, 1, 35 + i * 5, 0, c.t)); }
  assert.equal(d.pulled(), true, 'quick pull');
  assert.equal(d.pulled(), false, 'only once');
  run(0, 65, 1000, d, c); d.pulled();
  run(0, 35, 1500, d, c); d.pulled();
  for (let i = 1; i <= 60; i++) { c.t += 17; d.push(wheel(0, 1, 35 + i * 0.5, 0, c.t)); }
  assert.equal(d.pulled(), false, 'slow lean back is braking, not a hop');
  assert.ok(d.lean < -0.5);
});

test('tilt: steering stays as calm as before', () => {
  const d = new SteerDetector(), hold = (deg) => { for (let i = 0; i < 60; i++) d.push(wheel(deg, 1, 35, 0, (d.last ?? 0) + 17)); return d.steer; };
  assert.equal(hold(0), 0); assert.ok(hold(20) > 0.3 && hold(20) < 0.7); assert.ok(hold(45) > 0.95);
});

test('tilt effect: forward is a bit faster, back brakes and turns tighter', () => {
  assert.deepEqual(tiltEffect(0), { speed: 1, turn: 1 });
  assert.ok(tiltEffect(1).speed > 1 && tiltEffect(1).speed < 1.12);
  assert.ok(tiltEffect(-1).speed < 0.8 && tiltEffect(-1).turn > 1.2);
  assert.deepEqual(tiltEffect(NaN), { speed: 1, turn: 1 });
});

function raceTo(g, seconds, drive = () => {}) {
  let t = 0;
  while ((g.phase !== 'race' || g.clock < seconds) && t < 200) { if (g.phase === 'race') drive(g); g.update(1 / 30); t += 1 / 30; }
}

test('Automatic steering keeps a kart that never steers on the road; Manual does not steer for you', () => {
  const off = (manual) => {
    const g = createKarts({ mode: 'volcano', players: people(1), random: seeded(7) });
    for (const id of [...(manual ? ['steer:manual'] : []), 'driftmode:manual', 'done']) press(g, 'p0', id);
    let n = 0, out = 0;
    raceTo(g, 45, (g) => { const k = g.karts[0]; n++; if (Math.abs(k.off) > g.track.at(k.s).w) out++; });
    return out / n;
  };
  assert.ok(off(false) < 0.05, `automatic off road ${off(false)}`);
});

test('Automatic drift slides through sharp bends by itself and gives a small boost after', () => {
  const g = createKarts({ mode: 'park', players: people(1), random: seeded(3) });
  press(g, 'p0', 'done');
  const k = g.karts[0]; let drifted = false, boostAfter = false;
  raceTo(g, 60, () => { if (k.drift) drifted = true; else if (drifted && k.boost > 0) boostAfter = true; });
  assert.ok(drifted, 'drifted on its own');
  assert.ok(boostAfter, 'boost coming out');
});

test('Manual drift does not start by itself', () => {
  const g = createKarts({ mode: 'park', players: people(1), random: seeded(3) });
  press(g, 'p0', 'driftmode:manual'); press(g, 'p0', 'done');
  const k = g.karts[0]; let drifted = false;
  raceTo(g, 60, () => { if (k.drift) drifted = true; });
  assert.equal(drifted, false);
});
