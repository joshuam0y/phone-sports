import test from 'node:test';
import assert from 'node:assert/strict';
import { ArmTracker, armOf, armPose, bodyTurn, cleanArm, seenFrom, setArm } from '../js/arm-live.js';
import { perform } from './arm-model.js';

const ready = { elev: 30, elbow: 95, grip: 75 }, level = { elev: 25, elbow: 65, grip: 0 };
const after = (keys, o = {}) => { const d = new ArmTracker(); for (const s of perform(level, [[900, {}], ...keys], { seed: 4, ...o }).samples) d.push(s); return d.arm; };

test('arm: the phone pointed up, ahead and down is told so', () => {
  const ahead = after([]), up = after([[400, { elev: 95, elbow: 80, grip: 60 }], [200, {}]]), down = after([[400, { elev: 5, elbow: 5, grip: 0 }], [200, {}]]);
  assert.ok(ahead.f > 0.75, JSON.stringify(ahead)); assert.ok(up.y > ahead.y + 0.3, JSON.stringify(up)); assert.ok(down.y < ahead.y - 0.3, JSON.stringify(down));
});

test('arm: carried out to one side it goes to that side, for both hands, and comes back', () => {
  for (const left of [false, true]) {
    const s = left ? -1 : 1, out = after([[350, { plane: 80, rot: -10 }]], { left }), across = after([[350, { rot: 70 }]], { left }), home = after([[350, { plane: 80, rot: -10 }], [350, { plane: 10, rot: 20 }], [300, {}]], { left });
    assert.ok((out.x - across.x) * s > 0.7, `out ${out.x} across ${across.x}`); assert.ok(Math.abs(home.x) < 0.45, `home ${home.x}`);
  }
});

test('arm: only sound numbers get to the screen, and old news is dropped', () => {
  assert.equal(cleanArm({ x: 1, y: NaN, f: 0 }), null); assert.equal(cleanArm({ x: 0, y: 0, f: 0 }), null); assert.equal(cleanArm({}), null);
  const a = cleanArm({ x: 9, y: 0, f: 0, evil: 1 }); assert.deepEqual(a, { x: 1, y: 0, f: 0 });
  setArm('a', a, 1000); assert.equal(armOf('a', 1500).x, 1); assert.equal(armOf('a', 9000), null); assert.equal(armOf('nobody'), null);
});

test('arm: the hand is in front, high or at the side as the phone is, and mirrored for left-handers', () => {
  const at = (x, y, f, hand) => armPose({ x, y, f }, hand).pos;
  assert.ok(at(0, 1, 0)[1] > at(0, 0, 1)[1] + 0.4); assert.ok(at(0, -1, 0)[1] < at(0, 0, 1)[1] - 0.3); assert.ok(at(0, 0, 1)[2] > 0.4);
  assert.ok(at(1, 0, 0)[0] < at(0, 0, 1)[0], 'its right is -x'); assert.ok(Math.abs(at(0, 0, 1, 1)[0] + at(0, 0, 1, -1)[0]) < 1e-9);
});

test('arm: turning the whole body turns the character that way, and standing still there becomes straight ahead', () => {
  const right = after([[500, { trunk: 60 }]], { after: 60 }), left = after([[500, { trunk: -60 }]], { after: 60 });
  assert.ok(right.turn * left.turn < 0 && Math.abs(right.turn) > 0.7 && Math.abs(left.turn) > 0.7, `${right.turn} ${left.turn}`);
  const out = after([[350, { plane: 80, rot: -10 }]], { after: 60 }); assert.ok(out.turn > 0.3, `taken back on the right: ${out.turn}`);
  assert.ok(Math.abs(after([[500, { trunk: 60 }], [6000, {}]]).turn) < 0.25);
  assert.ok(Math.abs(after([[2500, {}]]).turn) < 0.05);
  assert.ok(bodyTurn(out) > 0.2 && bodyTurn({ x: 0, y: 0, f: -1 }, 1) > 0.4 && bodyTurn({ x: 0, y: 0, f: -1 }, -1) < -0.4);
  const seen = seenFrom({ x: 1, y: 0, f: 0 }, Math.PI / 2); assert.ok(seen.f > 0.99, 'turned toward it, it is straight ahead');
  assert.equal(cleanArm({ x: 1, y: 0, f: 0, turn: 9 }).turn, 2); assert.ok(!('turn' in cleanArm({ x: 1, y: 0, f: 0, turn: 'x' })));
});

test('the arm looks a moment ahead while it swings, stands exactly where it is when still, and lining up says where ahead is', async () => {
  const { ArmTracker } = await import('../js/arm-live.js'), t = new ArmTracker(), D = Math.PI / 180; let at = 0, a = 0;
  const go = (rate, ms) => { for (const end = at + ms; at < end;) { at += 16; a += rate * 0.016; t.push({ t: at, rx: rate, ry: 0, rz: 0, gx: 0, gy: 9.8 * Math.sin(a * D), gz: 9.8 * Math.cos(a * D) }); } return t.arm.y; };
  const still = go(0, 600); assert.ok(Math.abs(go(0, 200) - still) < 0.01, 'still is still');
  const moving = go(200, 160), stopped = go(0, 300); assert.ok(Math.abs(moving - still) > 0.3 && Math.abs(Math.abs(moving) - Math.abs(stopped)) < 0.2, `${still} ${moving} ${stopped}`);
  t.turn = 1; t.align(); assert.equal(t.turn, 0); assert.ok(t.arm.f > 0.5 * Math.hypot(t.arm.f, t.arm.x), 'it points ahead now');
});
