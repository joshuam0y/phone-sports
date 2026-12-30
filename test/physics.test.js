import test from 'node:test';
import assert from 'node:assert/strict';
import { HOLES, heightAt, surfaceAt } from '../js/course.js';
import { CLUBS, suggestClub, suggestAim, launch, stepBall } from '../js/physics.js';

const DT = 1 / 120;
const flat = (over = {}) => ({
  name: 'flat', par: 4, seed: 1, hills: 0, tee: { x: 0, z: 0 }, cup: { x: 0, z: -900 },
  bounds: { minX: -300, maxX: 300, minZ: -1000, maxZ: 300 },
  path: [{ x: 0, z: 0 }, { x: 0, z: -900 }], width: 18,
  green: { x: 0, z: -900, rx: 10, rz: 10, y: 0 }, water: [], bunkers: [], trees: [], ...over,
});
// A hole that is all green around the origin.
const allGreen = (cup = { x: 0, z: -90 }) => flat({ cup, green: { x: 0, z: 0, rx: 100, rz: 100, y: 0 } });
const at = (hole, x, z) => ({ x, y: heightAt(hole, x, z), z });

function play(hole, pos, club, power, { faceDeg = 0, aim = 0, dt = DT, wind } = {}) {
  const ball = launch({ hole, pos, club, power, faceDeg, aim, wind });
  let t = 0, carry = null, apex = 0;
  while (ball.mode === 'fly' || ball.mode === 'roll') {
    stepBall(hole, ball, dt);
    t += dt;
    apex = Math.max(apex, ball.y);
    if (carry === null && ball.events.length) carry = Math.hypot(ball.x - pos.x, ball.z - pos.z);
    assert.ok(Number.isFinite(ball.x + ball.y + ball.z), 'finite');
    assert.ok(t < 45, `${club} did not finish: ${JSON.stringify(ball)}`);
  }
  return { ball, carry, t, apex, total: Math.hypot(ball.x - pos.x, ball.z - pos.z) };
}

test('full-power carries', () => {
  const h = flat();
  for (const [club, want] of [['driver', 210], ['iron', 150], ['wedge', 85]]) {
    const r = play(h, at(h, 0, 0), club, 1);
    console.log(`${club}: carry ${r.carry.toFixed(1)} total ${r.total.toFixed(1)} apex ${r.apex.toFixed(1)} time ${r.t.toFixed(1)}s`);
    assert.ok(Math.abs(r.carry - want) < 5, `${club} carry ${r.carry}`);
    assert.ok(Math.abs(r.ball.x) < 0.01);
    assert.equal(CLUBS[club].carry, want);
  }
});

test('putter rolls about 35 m at full power and a few metres at .3', () => {
  const h = allGreen();
  const full = play(h, at(h, 0, 0), 'putter', 1);
  const soft = play(h, at(h, 0, 0), 'putter', 0.3);
  console.log(`putter: full ${full.total.toFixed(1)} at .3 ${soft.total.toFixed(1)}`);
  assert.ok(Math.abs(full.total - 35) < 3);
  assert.ok(soft.total > 2 && soft.total < 5);
  assert.ok(full.apex < 0.01);
});

test('launch speed is proportional to power', () => {
  const h = flat(), v = (p) => {
    const b = launch({ hole: h, pos: at(h, 0, -20), club: 'iron', power: p, faceDeg: 0, aim: 0 });
    return Math.hypot(b.vx, b.vy, b.vz);
  };
  assert.ok(Math.abs(v(0.5) / v(1) - 0.5) < 1e-9);
});

test('aim: positive goes right', () => {
  const h = flat();
  const r = play(h, at(h, 0, 0), 'iron', 1, { aim: 0.3 });
  assert.ok(Math.abs(Math.atan2(r.ball.x, -r.ball.z) - 0.3) < 0.01);
});

test('open face goes right, closed left, small errors ignored, beginners forgiven', () => {
  const h = flat(), x = (f, c = 'driver') => play(h, at(h, 0, 0), c, 1, { faceDeg: f }).ball.x;
  assert.ok(Math.abs(x(2)) < 1e-9);
  console.log(`driver offline: 5deg ${x(5).toFixed(1)} 10deg ${x(10).toFixed(1)} 30deg ${x(30).toFixed(1)}`);
  assert.ok(x(10) > 4 && x(10) < 22, `10deg ${x(10)}`);
  assert.ok(Math.abs(x(-10) + x(10)) < 0.01);
  assert.ok(x(30) > x(10) && x(30) < 55, `30deg ${x(30)}`);
  assert.equal(x(90), x(30));
  // It really curves: later flight is further right than the starting line.
  const b = launch({ hole: h, pos: at(h, 0, 0), club: 'driver', power: 1, faceDeg: 15, aim: 0 });
  const start = Math.atan2(b.vx, -b.vz);
  while (b.mode === 'fly' && !b.events.length) stepBall(h, b, DT);
  assert.ok(Math.atan2(b.x, -b.z) > start * 1.3);
});

test('putter hardly notices the face angle', () => {
  const h = allGreen();
  const deg = (f) => {
    const { ball } = play(h, at(h, 0, 0), 'putter', 0.4, { faceDeg: f });
    return Math.atan2(ball.x, -ball.z) * 180 / Math.PI;
  };
  assert.ok(deg(30) > 0 && deg(30) < 3.5, `${deg(30)}`);
  assert.ok(deg(10) < 1.2);
});

test('wind: pushes the flight, helps or hurts distance, ignored by putts', () => {
  const h = flat(), go = (wind, club = 'driver') => play(h, at(h, 0, 0), club, 1, { wind });
  const calm = go({ x: 0, z: 0 });
  const cross = go({ x: 7, z: 0 }), tail = go({ x: 0, z: -7 }), head = go({ x: 0, z: 7 });
  console.log(`7 m/s wind, driver: cross ${cross.ball.x.toFixed(1)} tail ${tail.carry.toFixed(1)} head ${head.carry.toFixed(1)}`);
  assert.ok(cross.ball.x > 10 && cross.ball.x < 20, `cross ${cross.ball.x}`);
  assert.ok(tail.carry > calm.carry + 3 && tail.carry < calm.carry + 35);
  assert.ok(head.carry < calm.carry - 3 && head.carry > calm.carry - 35);
  const g = allGreen(), putt = (wind) => play(g, at(g, 0, 0), 'putter', 0.6, { wind }).ball;
  assert.deepEqual([putt({ x: 7, z: 7 }).x, putt({ x: 7, z: 7 }).z], [putt().x, putt().z]);
  const b = launch({ hole: h, pos: at(h, 0, 0), club: 'iron', power: 1, faceDeg: 0, aim: 0, wind: { x: 1, z: 2 } });
  assert.deepEqual(b.wind, { x: 1, z: 2 });
});

test('a 10 degree driver error off every tee stays in play', () => {
  for (const h of HOLES.slice(1)) for (const f of [-10, 10]) {
    const pos = at(h, h.tee.x, h.tee.z);
    const r = play(h, pos, 'driver', 0.95, { faceDeg: f, aim: suggestAim(h, pos) });
    assert.equal(r.ball.mode, 'rest', `${h.name} ${f}: ${r.ball.mode}`);
  }
});

test('cup: captures good putts, forgives near misses, lets a blast go past', () => {
  const h = allGreen({ x: 0, z: -5 });
  const p = (d) => Math.sqrt(d / 35);
  assert.equal(play(h, at(h, 0, 0), 'putter', p(6)).ball.mode, 'holed');
  assert.equal(play(h, at(h, 0.2, 0), 'putter', p(6)).ball.mode, 'holed');
  assert.equal(play(h, at(h, 0.4, 0), 'putter', p(6)).ball.mode, 'rest');
  const blast = play(h, at(h, 0, 0), 'putter', 1);
  assert.equal(blast.ball.mode, 'rest');
  assert.ok(blast.ball.z < -20);
  const holed = play(h, at(h, 0, 0), 'putter', p(6)).ball;
  assert.ok(holed.events.includes('holed'));
  assert.equal(holed.x, 0); assert.equal(holed.z, -5);
});

test('cup capture is checked between steps, even with coarse steps', () => {
  for (let off = 0; off < 0.5; off += 0.05) {
    const h = allGreen({ x: 0, z: -5 - off });
    assert.equal(play(h, at(h, 0, 0), 'putter', Math.sqrt(6.5 / 35), { dt: 0.25 }).ball.mode, 'holed');
  }
});

test('water, out of bounds and trees', () => {
  const w = flat({ water: [{ x: 0, z: -150, rx: 40, rz: 15, level: -1 }] });
  const s = play(w, at(w, 0, 0), 'iron', 1);
  assert.equal(s.ball.mode, 'water');
  assert.ok(s.ball.events.includes('splash'));
  const o = flat({ bounds: { minX: -20, maxX: 20, minZ: -80, maxZ: 20 } });
  assert.equal(play(o, at(o, 0, 0), 'iron', 1).ball.mode, 'out');
  const t = flat({ trees: [{ x: 0, z: -30, h: 10 }] });
  const hit = play(t, at(t, 0, 0), 'driver', 0.8);
  assert.ok(hit.ball.events.includes('tree'));
  assert.ok(hit.total < 60, `after tree ${hit.total}`);
  const putt = play(t, at(t, 0, -26), 'putter', 1);
  assert.ok(putt.ball.z > -30, 'trunk stops a roller');
  // Right behind a tree you can still play on.
  assert.ok(play(t, at(t, 0, -29.3), 'wedge', 1).total > 60);
});

test('bunkers damp the ball, and the suggested wedge gets out of every bunker', () => {
  for (const h of HOLES) for (const b of h.bunkers) {
    for (const [dx, dz] of [[0, 0], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]]) {
      const pos = at(h, b.x + dx * b.rx, b.z + dz * b.rz);
      const club = suggestClub(h, pos);
      assert.ok(['wedge', 'sand'].includes(club), club);
      for (const c of new Set([club, 'wedge'])) {
        const r = play(h, pos, c, 0.6, { aim: suggestAim(h, pos) });
        assert.notEqual(surfaceAt(h, r.ball.x, r.ball.z), 'bunker', c);
      }
    }
  }
  const h = flat({ bunkers: [{ x: 0, z: -150, rx: 12, rz: 12 }] });
  const r = play(h, at(h, 0, 0), 'iron', 1);
  assert.equal(surfaceAt(h, r.ball.x, r.ball.z), 'bunker');
  assert.ok(r.total - r.carry < 5);
});

test('always comes to rest, on every hole, from everywhere', () => {
  let worst = 0;
  for (const h of HOLES) {
    const b = h.bounds;
    for (let x = b.minX + 4; x < b.maxX; x += 13) for (let z = b.minZ + 4; z < b.maxZ; z += 17) {
      if (surfaceAt(h, x, z) === 'water') continue;
      for (const [club, power, aim, faceDeg] of
        [['driver', 1.1, x, 30], ['wedge', 0.5, z, -20], ['putter', 1, x + z, 0], ['iron', 0.05, 0, 0]]) {
        const r = play(h, at(h, x, z), club, power, { aim, faceDeg, wind: { x: 4, z: -5 } });
        worst = Math.max(worst, r.t);
        if (r.ball.mode === 'rest') {
          const before = [r.ball.x, r.ball.y, r.ball.z];
          stepBall(h, r.ball, DT);
          assert.deepEqual([r.ball.x, r.ball.y, r.ball.z], before);
        }
      }
    }
  }
  console.log(`longest shot ${worst.toFixed(1)}s`);
  assert.ok(worst < 30);
});

test('comes to rest even on a slope steeper than friction', () => {
  const h = flat({ green: { x: 0, z: 0, rx: 90, rz: 90, y: 0, tilt: 0.3 },
    bounds: { minX: -1e5, maxX: 1e5, minZ: -1e5, maxZ: 1e5 } });
  assert.equal(play(h, at(h, 0, -20), 'putter', 0.5).ball.mode, 'rest');
});

test('silly input is survivable', () => {
  const h = flat();
  for (const power of [NaN, -1, 0, 99, undefined]) for (const faceDeg of [NaN, 1e9, undefined]) {
    play(h, at(h, 0, 0), 'nonsense', power, { faceDeg, aim: NaN, wind: { x: NaN } });
  }
});

test('suggestions', () => {
  const [a, b, c] = HOLES;
  assert.equal(suggestClub(a, at(a, 0, 0)), 'iron');
  assert.equal(suggestClub(b, at(b, 0, 0)), 'driver');
  assert.equal(suggestClub(a, at(a, a.cup.x + 5, a.cup.z)), 'putter');
  assert.equal(suggestClub(a, at(a, 0, -70)), 'wedge');
  // Dogleg tee: points down the fairway, not at the flag.
  const cupAim = Math.atan2(b.cup.x, -b.cup.z), aim = suggestAim(b, at(b, 0, 0));
  assert.ok(aim >= 0 && aim < cupAim * 0.6, `${aim} vs ${cupAim}`);
  // In reach: straight at the cup.
  const p = at(b, 5, -200);
  assert.ok(Math.abs(suggestAim(b, p) - Math.atan2(b.cup.x - 5, -b.cup.z - 200)) < 1e-9);
  // A full suggested shot along the fairway never lands in the lake.
  for (let z = 0; z > -260; z -= 5) {
    const pos = at(c, 0, z), r = play(c, pos, suggestClub(c, pos), 1, { aim: suggestAim(c, pos) });
    assert.notEqual(r.ball.mode, 'water', `from z=${z} with ${suggestClub(c, pos)}`);
  }
});
