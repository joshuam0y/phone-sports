import test from 'node:test';
import assert from 'node:assert/strict';
import { createDetector } from '../js/motion-more.js';
import { createBasketball, JUMP, jumpHeight, needFor } from '../js/sports/basketball-core.js';
import { EVERYDAY, SHOTS, act, perform, random } from './arm-model.js';

const DT = 1 / 60;
function ready() {
  const g = createBasketball({ mode: 'racks', jump: true, players: [{ id: 'p0', name: 'P0', connected: true }], random: () => 0.5 }), p = g.players[0];
  while (g.phase !== 'play' || p.state !== 'ready') g.update(DT);
  for (let i = 0; i < 20; i++) g.update(DT);
  p.shots = 1; p.flicks = [[0, 0]];
  return { g, p, shoot: (off = 0) => g.input('p0', { t: 'shoot', power: needFor(Math.hypot(p.x, p.z)) + off }), wait(s) { for (let t = 0; t < s; t += DT) g.update(DT); } };
}

test('jump shot: at the top it goes in and is counted as a jump shot, for the same one point; very late it misses and says why', () => {
  const plain = ready(); assert.ok(plain.shoot()); plain.wait(2.5);
  assert.equal(plain.p.score, 1, 'from the floor it still goes in, whenever you like');
  const top = ready(); assert.ok(top.g.input('p0', { t: 'leap' })); top.wait(JUMP.up); assert.ok(top.g.frame().p[0][8] > 0.45, 'in the air'); assert.ok(top.shoot()); top.wait(2.5);
  assert.equal(top.p.score, 1); assert.equal(top.p.tally.jump, 1);
  const late = ready(); late.g.input('p0', { t: 'leap' }); late.wait(JUMP.air - 0.06); late.shoot(); assert.ok([0, 7].includes(late.p.tip));
  const fast = ready(); fast.g.input('p0', { t: 'leap' }); fast.wait(0.08); fast.shoot(); fast.wait(2.5);
  assert.equal(fast.p.score, 1, 'up and forward in one movement is a shot from the floor'); assert.ok(!fast.p.tally.jump);
});
test('jump shot: once at a time, only with a ball, and a game without jumps has none', () => {
  const { g, wait } = ready(); assert.ok(g.input('p0', { t: 'leap' })); assert.ok(!g.input('p0', { t: 'leap' })); wait(JUMP.air + 0.05); assert.ok(g.input('p0', { t: 'leap' }));
  assert.equal(jumpHeight(-1), 0); assert.equal(jumpHeight(9), 0); assert.ok(Math.abs(jumpHeight(JUMP.up) - JUMP.high) < 1e-9);
  const old = createBasketball({ mode: 'racks', players: [{ id: 'p0', name: 'P0', connected: true }], random: () => 0.5 }); assert.ok(!old.input('p0', { t: 'leap' }));
});

const chest = SHOTS['set shot'].start;
test('jump shot: the phone feels the flick up, then one flick forward, and nothing else', (t) => {
  const r = random(4); let up = 0, shots = 0, extra = 0, n = 50;
  for (let i = 0; i < n; i++) {
    const left = i % 2 === 1, det = createDetector({ kind: 'shoot', handed: left ? 'left' : 'right' }), k = r.range(0.85, 1.2);
    const { samples } = perform(chest, [[400, {}], [210 * k, { elev: 95, elbow: 100, y: 0.06 }], [260, {}], [240 * k, { elev: 122, elbow: [25, 0.1, 0.9], flex: [50, 0.45, 1] }], [600, { ...chest, y: 0 }]], { left, seed: i + 1 });
    let leapt = 0; const events = [];
    for (const s of samples) { const e = det.push(s); if (e) events.push(leapt); if (det.leapt()) leapt++; }
    if (leapt >= 1) up++; if (events.length) shots++; extra += Math.max(0, events.length - 1) + Math.max(0, leapt - 1);
    if (events[0] === 0) extra++; // the flick up may not shoot
  }
  t.diagnostic(`jump felt ${up} of ${n}, shot ${shots}, extra ${extra}`);
  assert.ok(up >= n * 0.85, `${up}`); assert.ok(shots >= n * 0.85, `${shots}`); assert.ok(extra <= n * 0.1, `${extra}`);
});
test('jump shot: walking about with the phone does not jump', () => {
  for (const [name, e] of Object.entries(EVERYDAY)) for (let i = 0; i < 10; i++) {
    const det = createDetector({ kind: 'shoot' }); let n = 0;
    for (const s of perform(e.start, e.keys ?? [[e.ms, {}]], { seed: i + 1, waves: e.waves ?? [] }).samples) { det.push(s); if (det.leapt()) n++; }
    assert.equal(n, 0, name);
  }
});
