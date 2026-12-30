import test from 'node:test';
import assert from 'node:assert/strict';
import { OrientationPointer, angleDiff, mapPointer, directionAngles, forwardAxis, worldDirection, EDGE_WAIT } from '../js/pointer.js';
import { createDetector } from '../js/motion-more.js';
import { createOutdoors, FIGHT, BOOT, GIANT, preyAt } from '../js/sports/outdoors-core.js';
import { cleanInput } from '../js/arcade.js';

const pose = (yaw = 0, pitch = 0, start = 90) => ({ alpha: (((yaw % 360) + 360) % 360), beta: start + pitch, gamma: 0 });
const near = (a, b, tol = 0.03) => assert.ok(Math.abs(a - b) <= tol, a + ' is not near ' + b);
function hold(p, o, seconds = 1) { for (let i = 0; i < Math.round(seconds * 60); i++) p.update(o, 1 / 60); return p; }

test('pointer: left, right, up and down follow where an upright portrait phone points', () => {
  for (const start of [35, 60, 75, 90, 105]) {
    const p = new OrientationPointer();
    p.update(pose(40, 0, start), 0);
    near(p.x, 0); near(p.y, 0);
    hold(p, pose(52.5, 0, start)); near(p.x, -0.5); near(p.y, 0);
    hold(p, pose(15, 0, start)); near(p.x, 1);
    hold(p, pose(40, 12.5, start)); near(p.x, 0); near(p.y, 0.5);
    hold(p, pose(40, -25, start)); near(p.y, -1);
  }
  assert.deepEqual(mapPointer({ yaw: -90, pitch: 90 }, { yaw: 0, pitch: 0 }).x, 1);
  assert.equal(mapPointer({ yaw: -90, pitch: 90 }, { yaw: 0, pitch: 0 }).y, 1);
  const upright = pose(30, 0, 90);
  assert.deepEqual(forwardAxis(upright).map((v) => Math.round(v) || 0), [0, 0, -1]);
});

test('pointer: crossing 0/360 is a small move, and smoothing is gentle', () => {
  const p = new OrientationPointer();
  p.update(pose(355), 0);
  p.update(pose(5), 1 / 60);
  assert.ok(p.x < 0 && p.x > -0.4, 'smoothing moves part of the way: ' + p.x);
  hold(p, pose(5)); near(p.x, -0.4);
  p.centre(pose(5));
  hold(p, pose(355)); near(p.x, 0.4);
  near(angleDiff(1, 359), 2); near(angleDiff(359, 1), -2);
  const o = pose(20, 0, 60), axis = forwardAxis(o);
  near(directionAngles({ ...o, alpha: o.alpha + 360 }, axis).yaw, directionAngles(o, axis).yaw);
});

test('pointer: an upright phone turning with coupled alpha and gamma still points the right way', () => {
  const p = new OrientationPointer();
  p.update({ alpha: 10, beta: 90, gamma: 0 }, 0);
  // At exactly upright, alpha and gamma together describe the turn.
  hold(p, { alpha: 10, beta: 90, gamma: 12.5 });
  near(p.x, -0.5);
});

test('pointer: re-centres after holding still at an edge, and at the start of a new round', () => {
  const p = new OrientationPointer();
  p.update(pose(100), 0);
  hold(p, pose(110), 4);
  assert.equal(p.recentred, 0, 'the middle of the screen stays put');
  hold(p, pose(76), 1.5);
  assert.equal(p.recentred, 0, 'a short pause at the edge does not re-centre');
  hold(p, pose(76), EDGE_WAIT);
  assert.equal(p.recentred, 1);
  hold(p, pose(76), 1); near(p.x, 0); near(p.y, 0);
  hold(p, pose(76, 24), EDGE_WAIT + 1.5);
  assert.equal(p.recentred, 2);

  const h = simulated();
  h.d.expect('centre-intro/1');
  h.move({ yaw: 20 }, 500); h.move({}, 500);
  h.d.expect('centre-hunt/1');
  h.move({}, 300);
  near(h.d.point.x, 0); near(h.d.point.y, 0);
  h.move({ yaw: -15 }, 500); h.move({}, 400);
  near(h.d.point.x, 0.6, 0.05);
  h.d.expect('centre-hunt/2'); h.move({}, 100);
  near(h.d.point.x, 0);
});

// An upright phone sending both gravity and orientation.
function simulated(kind = 'hunt', start = 90) {
  const d = createDetector({ kind });
  const state = { yaw: 350, pitch: 0, roll: 0 };
  let t = 1000;
  const shots = [];
  function move(delta = {}, ms = 500) {
    const n = Math.round(ms * 60 / 1000), sec = ms / 1000;
    const dy = delta.yaw ?? 0, dp = delta.pitch ?? 0, dr = delta.roll ?? 0;
    for (let i = 0; i < n; i++) {
      t += 1000 / 60;
      const wave = delta.smooth ? Math.PI * Math.sin(Math.PI * (i + 0.5) / n) / 2 : 1;
      state.yaw += dy / n * wave; state.pitch += dp / n * wave; state.roll += dr / n * wave;
      const o = pose(state.yaw, state.pitch, start);
      let up = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((v) => worldDirection(o, v)[2]);
      if (state.roll) {
        const r = state.roll * Math.PI / 180;
        up = [-Math.sin(r), Math.cos(r) * up[1], Math.cos(r) * up[2]];
      }
      const yawRate = dy / sec * wave, rad = o.beta * Math.PI / 180;
      const sample = {
        t, rx: dp / sec * wave, ry: yawRate * Math.sin(rad), rz: yawRate * Math.cos(rad) - dr / sec * wave,
        gx: -up[0] * 9.81, gy: -up[1] * 9.81, gz: -up[2] * 9.81,
        ...(kind === 'hunt' && { orientation: o }),
      };
      const e = d.push(sample);
      if (e) shots.push(e);
    }
  }
  move({}, 800);
  return { d, shots, move };
}

test('pointer: an upright phone aims without firing, and a quick flick up fires at the aim before it', () => {
  for (const start of [60, 80, 90]) {
    const h = simulated('hunt', start);
    h.move({ yaw: 12, pitch: -5 }, 700); h.move({}, 600);
    assert.equal(h.shots.length, 0);
    const aim = { ...h.d.point };
    near(aim.x, -12 / 25, 0.04); near(aim.y, -5 / 25, 0.04);
    h.move({ pitch: 20, smooth: true }, 150);
    h.move({ pitch: -20, smooth: true }, 230); h.move({}, 800);
    assert.equal(h.shots.length, 1, JSON.stringify({ start, shots: h.shots }));
    near(h.shots[0].x, aim.x, 0.08); near(h.shots[0].y, aim.y, 0.1);
    near(h.d.point.y, aim.y, 0.1);
  }
});

test('fishing tilt: rolling the phone right or left is read correctly', () => {
  const r = simulated('rod', 75);
  r.d.expect('wait');
  r.move({ roll: 25 }, 200); r.move({}, 1000);
  assert.ok(r.d.tilt > 0.8, 'right ' + r.d.tilt);
  r.move({ roll: -50 }, 200); r.move({}, 1000);
  assert.ok(r.d.tilt < -0.8, 'left ' + r.d.tilt);
  r.move({ roll: 25 }, 200); r.move({}, 1000);
  near(r.d.tilt, 0, 0.05);
  assert.deepEqual(cleanInput({ t: 'reel', v: 0.5, tilt: -3 }, ['rod']), { t: 'reel', v: 0.5, tilt: -1 });
  assert.deepEqual(cleanInput({ t: 'reel', v: 0.5 }, ['rod']), { t: 'reel', v: 0.5 });
});

function seeded(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; }; }
const people = (n) => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'P' + i, color: '#ff0000' }));
function start(mode = 'fish', n = 1, seed = 4) {
  const g = createOutdoors({ mode, players: people(n), random: seeded(seed) });
  while (g.phase !== 'play') g.update(1 / 30);
  return g;
}
const input = (g, id, msg) => g.input(id, cleanInput(msg, ['rod', 'hunt']));
function hook(g, id = 'p0', fish = null) {
  const p = g.players.find((q) => q.id === id);
  input(g, id, { t: 'cast', power: 0.7 });
  for (let i = 0; i < 300 && p.fs !== 'bite'; i++) g.update(1 / 30);
  assert.equal(p.fs, 'bite');
  input(g, id, { t: 'jerk', power: 0.8 });
  assert.equal(p.fs, 'reel');
  if (fish !== null) p.fish = fish;
  return p;
}
function fight(g, good = true, limit = 30) {
  const p = g.players[0];
  let t = 0;
  const pulls = new Set();
  let pausing = false;
  for (; t < limit && p.fs === 'reel' && g.phase === 'play'; t += 1 / 30) {
    if (p.pull) pulls.add(p.pull);
    if (p.tension >= 0.7) pausing = true;
    if (p.tension <= 0.4) pausing = false;
    input(g, 'p0', { t: 'reel', v: good && pausing ? 0 : 1, tilt: good ? -p.pull : p.pull });
    g.update(1 / 30);
  }
  return { t, pulls };
}

test('fish fight: reeling while the fish pulls raises tension, and tilting the other way helps', () => {
  const result = (mode) => {
    const g = start(), p = hook(g, 'p0', 3);
    p.pull = -1; p.pullFor = 2; p.tension = 0.3;
    for (let i = 0; i < 30; i++) {
      input(g, 'p0', { t: 'reel', v: mode === 'rest' ? 0 : 1, tilt: mode === 'good' ? 1 : mode === 'bad' ? -1 : 0 });
      g.update(1 / 30);
    }
    return { tension: p.tension, frame: g.frame() };
  };
  const bad = result('bad'), none = result('none'), good = result('good'), rest = result('rest');
  assert.ok(bad.tension > none.tension - 0.001 && none.tension > 0.8);
  assert.ok(good.tension > 0.3 && good.tension < none.tension - 0.3);
  assert.ok(rest.tension < 0.3);
  assert.equal(bad.frame.fight[0][0], -1);
  assert.equal(good.frame.fight[0][2], 1);
  assert.ok(bad.frame.fight[0][1] < 0);
});

test('fish fight: the line snaps when tension maxes out, and nothing is caught', () => {
  for (const fish of [0, 2, 4, GIANT]) {
    const g = start(), p = hook(g, 'p0', fish);
    for (let i = 0; i < 900 && p.fs === 'reel'; i++) {
      p.pull = 1; p.pullFor = 1;
      input(g, 'p0', { t: 'reel', v: 1, tilt: 0 });
      g.update(1 / 30);
    }
    assert.equal(p.fs, 'cast'); assert.match(p.said, /Snap/);
    assert.equal(p.caught, 0); assert.equal(p.kg, 0);
    assert.ok(g.events.some((e) => e[1] === 'snap'));
  }
});

test('fish fight: small, medium, rare giant and junk all turn up, with sizes, and a giant fights longest', () => {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  for (let seed = 1; seed <= 120; seed++) {
    const g = start('fish', 1, seed * 7919);
    const p = hook(g);
    counts[p.fish]++;
  }
  const sum = (kind) => counts.reduce((a, c, i) => a + (FIGHT[i].kind === kind ? c : 0), 0);
  assert.ok(sum('small') > sum('medium') && sum('medium') > 0);
  assert.ok(counts[BOOT] > 0);

  const times = [];
  for (let fish = 0; fish < FIGHT.length; fish++) {
    const g = start(), p = hook(g, 'p0', fish);
    const { t, pulls } = fight(g, true);
    assert.equal(p.fs, 'show', FIGHT[fish].fun + ': ' + p.said + ' tension ' + p.tension);
    assert.ok(p.lastCm > 0);
    const f = g.frame();
    assert.equal(f.fight[0][3], p.lastCm);
    if (fish === BOOT) { assert.equal(p.kg, 0); assert.equal(pulls.size, 0); assert.ok(g.events.some((e) => e[1] === 'junk')); }
    else { assert.ok(p.kg > 0); assert.ok(pulls.size > 0); }
    times.push(t);
  }
  assert.ok(times[GIANT] > Math.max(...times.slice(0, GIANT)) * 1.5, JSON.stringify(times));
  assert.ok(times[2] > times[0]);

  // The rare giant is the least common catch over many seeded draws.
  let giant = 0, total = 0;
  const g = start('fish', 8, 99);
  for (let round = 0; round < 8; round++) {
    for (const p of g.players) { p.fs = 'bite'; p.ft = 0; p.power = 1; input(g, p.id, { t: 'jerk', power: 1 }); if (p.fish === GIANT) giant++; total++; }
  }
  assert.ok(giant < total * 0.15);
});

test('both: several players fish independently, then hunt independently', () => {
  const g = start('both', 3, 17);
  const [a, b, c] = g.players;
  for (const p of g.players) input(g, p.id, { t: 'cast', power: 0.8 });
  for (let i = 0; i < 300 && !g.players.every((p) => p.fs === 'bite' || p.fs === 'reel'); i++) {
    g.update(1 / 30);
    for (const p of g.players) if (p.fs === 'bite') input(g, p.id, { t: 'jerk', power: 1 });
  }
  assert.ok(g.players.every((p) => p.fs === 'reel'));
  a.fish = 2; b.fish = 2; c.fish = BOOT;
  for (let i = 0; i < 300; i++) {
    input(g, 'p0', { t: 'reel', v: a.tension > 0.65 ? 0 : 1, tilt: -a.pull });
    input(g, 'p1', { t: 'reel', v: b.tension > 0.65 ? 0 : 1, tilt: -b.pull });
    input(g, 'p2', { t: 'reel', v: 1, tilt: 0 });
    assert.ok(g.frame().fight.every((row, k) => row[0] === g.players[k].pull));
    if (g.players.every((p) => p.caught === 1)) break;
    g.update(1 / 30);
  }
  assert.deepEqual(g.players.map((p) => p.caught), [1, 1, 1]);
  while (g.part() !== 'hunt' || g.prey.filter((q) => !q[8] && Math.abs(preyAt(q, g.clock)[0]) < 1).length < 2) g.update(1 / 30);
  input(g, 'p0', { t: 'aim', on: true, x: -0.5, y: 0.5 });
  input(g, 'p1', { t: 'aim', on: true, x: 0.5, y: -0.5 });
  input(g, 'p2', { t: 'aim', on: true, x: 0, y: 0 });
  assert.deepEqual(g.frame().sights, [[-0.5, 0.5], [0.5, -0.5], [0, 0]]);
  input(g, 'p0', { t: 'tap', x: 0, y: 0 });
  assert.equal(a.shots, 0, 'a tap does not shoot');
  const targets = g.prey.filter((q) => !q[8] && Math.abs(preyAt(q, g.clock)[0]) < 1);
  for (const [i, q] of targets.slice(0, 2).entries()) {
    const [x, y] = preyAt(q, g.clock);
    input(g, 'p' + i, { t: 'hunt', x, y });
  }
  assert.equal(a.shots, 1); assert.equal(b.shots, 1); assert.equal(c.shots, 0);
});
