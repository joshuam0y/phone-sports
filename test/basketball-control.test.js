
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBasketball, needFor } from '../js/sports/basketball-core.js';
import { createDetector } from '../js/motion-more.js';

test('basketball: harder flicks go farther and left and right flicks steer the ball', () => {
  const shot = (power, aim = 0) => {
    const g = createBasketball({ mode: 'racks', players: [{ id: 'p0', name: 'P0', connected: true }], random: () => 0.5 });
    const p = g.players[0];
    while (g.phase !== 'play' || p.state !== 'ready') g.update(1 / 60);
    while (g.clock < p.since + g.first()) g.update(1 / 60);
    p.shots = 1; p.flicks = [[0, 0]];
    assert.ok(g.input('p0', { t: 'shoot', power: needFor(Math.hypot(p.x, p.z)) + power, aim }));
    const f = g.balls.at(-1).f;
    // Compare the balls early in flight, before the rim or backboard sends them back.
    const point = f.path[6], softScale = 1;
    return { x: point[0], z: point[2] * softScale, scored: f.scored, tip: p.tip };
  };
  const soft = shot(-0.08), normal = shot(0), hard = shot(0.08);
  assert.ok(soft.z > normal.z && normal.z > hard.z, JSON.stringify({ soft, normal, hard }));
  for (const s of [soft, normal, hard]) assert.ok(s.scored);
  assert.ok(shot(-0.35).z > soft.z); assert.ok(!shot(-0.35).scored);
  assert.ok(shot(0.35).z < hard.z); assert.ok(!shot(0.35).scored);
  const left = shot(0, -0.4), right = shot(0, 0.4);
  assert.ok(left.x < normal.x && normal.x < right.x);
  assert.equal(left.tip, 5); assert.equal(right.tip, 6);
  assert.ok(!left.scored && !right.scored);
  for (const aim of [-0.1, 0.1]) assert.ok(shot(0, aim).scored);
});

// Phone upright, screen toward the player; a negative turn around x snaps the top forward toward the hoop.
function flick(peak, yaw = 0) {
  const d = createDetector({ kind: 'shoot' }), out = [];
  let q = [1, 0, 0, 0];
  const mul = ([w, x, y, z], [a, b, c, e]) => [w*a-x*b-y*c-z*e, w*b+x*a+y*e-z*c, w*c-x*e+y*a+z*b, w*e+x*c-y*b+z*a];
  const apply = (q, v) => mul(mul(q, [0, ...v]), [q[0], -q[1], -q[2], -q[3]]).slice(1);
  let t = 1000;
  for (let i = 0; i < 90; i++) {
    const speed = i >= 40 && i < 52 ? peak * Math.sin(Math.PI * (i - 40 + .5) / 12) : 0;
    const n = Math.hypot(1, yaw), world = [-speed / n, -yaw * speed / n, 0];
    const local = apply([q[0], -q[1], -q[2], -q[3]], world), angle = speed / 60 * Math.PI / 180;
    q = mul([Math.cos(angle/2), ...world.map(c => c/(speed || 1)*Math.sin(angle/2))], q);
    const up = apply([q[0], -q[1], -q[2], -q[3]], [0, 1, 0]);
    t += 1000 / 60;
    const e = d.push({ t, rx: local[0], ry: local[1], rz: local[2], gx: -up[0]*9.81, gy: -up[1]*9.81, gz: -up[2]*9.81 });
    if (e) out.push(e);
  }
  return out;
}
test('basketball: a forward wrist flick shoots once, with its power and direction', () => {
  const soft = flick(500), normal = flick(700), hard = flick(1000);
  for (const e of [soft, normal, hard]) { assert.equal(e.length, 1); assert.equal(e[0].t, 'shoot'); }
  assert.ok(soft[0].power < normal[0].power && normal[0].power < hard[0].power);
  assert.ok(flick(700, -.5)[0].aim < -.2);
  assert.ok(flick(700, .5)[0].aim > .2);
});

