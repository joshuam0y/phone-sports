import test from 'node:test';
import assert from 'node:assert/strict';
import { createPractice, practiceWords, createDrillDetector } from '../js/plaza-practice.js';
import { createDetector } from '../js/motion-more.js';
import { IOS_GRAVITY_SIGN } from '../js/motion.js';
import { cleanExtraSnapshot } from '../js/plaza-drills.js';

const sports = ['baseball', 'bowling', 'boxing', 'sword', 'karts'];
const setup = (sport) => {
  const pr = createPractice(sports.map((id) => ({ id })));
  pr.place('a', sport);
  const wait = (seconds) => { for (let t = 0; t < seconds - 1e-9; t += 0.02) pr.update(0.02); };
  return { pr, wait };
};

test('five more sports start practice on walking up and stop on walking away', () => {
  for (const sport of sports) {
    const { pr } = setup(sport);
    assert.equal(pr.view('a').can, true, sport);
    assert.equal(practiceWords(pr.view('a')), pr.view('a').instruction);
    assert.equal(pr.view('b'), null);
    assert.equal(pr.visuals().length, 1);
    assert.equal(pr.drill('a', { t: 'tap', power: 1 }), null);
    pr.place('a', null);
    assert.equal(pr.view('a'), null);
    assert.deepEqual(pr.visuals(), []);
  }
});

test('baseball: an early swing misses and a swing at the green ball hits', () => {
  const { pr, wait } = setup('baseball');
  wait(1.3);
  assert.equal(pr.drill('a', { t: 'drill', sport: 'baseball', power: 0.8 })?.good, false);
  wait(3);
  while (pr.view('a').instruction !== 'Swing now!') wait(0.02);
  const r = pr.drill('a', { t: 'drill', sport: 'baseball', power: 0.9, pitch: pr.view('a').pitch });
  assert.equal(r.good, true);
  assert.equal(pr.visuals()[0].phase, 'hit');
});

test('bowling: pins go down when the ball arrives and stand up again', () => {
  const { pr, wait } = setup('bowling');
  assert.ok(pr.drill('a', { t: 'drill', sport: 'bowling', power: 0.7, angle: 0, spin: 0 }));
  assert.equal(pr.drill('a', { t: 'drill', sport: 'bowling', power: 0.7 }), null);
  wait(1.5);
  assert.match(pr.view('a').instruction, /Strike/);
  wait(1.5);
  assert.equal(pr.visuals()[0].phase, 'ready');
});

test('boxing, sword and karts respond, and kart steering does not resend the whole state', () => {
  for (const sport of ['boxing', 'sword']) {
    const { pr } = setup(sport);
    assert.equal(pr.drill('a', { t: 'drill', sport, power: 0.8, punch: 'hook', dir: 0 }).good, true);
  }
  const { pr, wait } = setup('karts');
  pr.drill('a', { t: 'drill', sport: 'karts', steer: 0.8, lean: 1 });
  assert.equal(pr.drill('a', { t: 'drill', sport: 'karts', steer: 0.8, lean: 1 }).control, true);
  wait(1);
  assert.ok(pr.visuals()[0].lane > 0);
  assert.equal(pr.drill('a', { t: 'drill', sport: 'karts', steer: 0, lean: 0, flip: true }).good, true);
  wait(1);
  assert.ok(pr.visuals()[0].boost > 0);
  assert.equal(cleanExtraSnapshot(pr.visuals())[0].sport, 'karts');
});

test('practice bowling releases during the forward swing without a button', () => {
  const d = createDrillDetector(createDetector, 'bowling');
  const out = [];
  let t = 1000;
  // The phone starts pointing forward and a little down. Positive x turns forward, negative x back.
  let angle = -20 * Math.PI / 180;
  const feed = (ms, speed) => {
    for (let i = 0; i < Math.round(ms / 16); i++) {
      const u = (i + 0.5) / Math.round(ms / 16);
      const rate = speed(u);
      angle += rate * Math.PI / 180 * 0.016;
      t += 16;
      const up = [0, Math.sin(angle), Math.cos(angle)];
      const e = d.push({ t, rx: rate, ry: 0, rz: 0, gx: 0, gy: IOS_GRAVITY_SIGN * 9.81 * up[1], gz: IOS_GRAVITY_SIGN * 9.81 * up[2] });
      if (e) out.push({ e, rate });
    }
  };
  feed(800, () => 0);
  assert.equal(out.length, 0);
  feed(900, (u) => -160 * Math.sin(Math.PI * u) ** 2);
  assert.equal(out.length, 0, 'the backswing is not a roll');
  feed(600, (u) => 400 * Math.sin(Math.PI * u) ** 2);
  feed(800, () => 0);
  assert.equal(out.length, 1);
  assert.equal(out[0].e.sport, 'bowling');
  assert.ok(out[0].e.power > 0.4);
});

test('practice karts use the wheel and its flick', () => {
  const d = createDrillDetector(createDetector, 'karts');
  let t = 0;
  const out = [];
  const feed = (back) => {
    const a = back * Math.PI / 180;
    t += 17;
    const e = d.push({ t, rx: 0, ry: 0, rz: 0, gx: -9.8 * Math.cos(a), gy: 0, gz: -9.8 * Math.sin(a) });
    if (e) out.push(e);
  };
  for (let i = 0; i < 90; i++) feed(35);
  assert.equal(out.some((e) => e.flip), false);
  for (let i = 1; i <= 6; i++) feed(35 + 30 * i / 6);
  for (let i = 0; i < 20; i++) feed(65);
  assert.equal(out.filter((e) => e.flip).length, 1);
});
