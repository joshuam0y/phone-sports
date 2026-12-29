import test from 'node:test';
import assert from 'node:assert/strict';
import { MotionDetector, TUNING } from '../js/motion.js';
import { STROKES, act, perform, random } from './arm-model.js';

// The racket games played by a jointed arm (test/arm-model.js): both hands, lazy and lively, any roll of the phone.
function play(sport, name, stroke, { pace, n = 60, hint = true }) {
  const r = random(name.length * 7 + pace * 100), out = { hit: 0, extra: 0, side: 0, power: [], lift: [], late: [] };
  for (let i = 0; i < n; i++) {
    const left = i % 2 === 1, { samples, hit } = act(stroke, r, { pace, left });
    const det = new MotionDetector({ kind: 'racket', sport, handed: left ? 'left' : 'right' });
    if (hint) det.expect(stroke.side); // what the game says while a serve or a high ball is waited for
    const events = samples.flatMap((s) => { const e = det.push(s); return e ? [{ ...e, at: s.t - 5000 }] : []; });
    const k = events.findIndex((e) => e.at > hit.from + 30 && e.at < hit.to + 70);
    if (k >= 0) {
      const [e] = events.splice(k, 1);
      out.hit++; out.power.push(e.power); out.lift.push(e.lift); out.late.push(e.at - hit.handAt);
      if (e.side === (stroke.side === 'under' ? 'fore' : stroke.side)) out.side++;
    }
    out.extra += events.filter((e) => e.at < hit.from + 30).length; // a wind-up taken for the hit spoils the stroke
  }
  const middle = (a) => a.sort((x, y) => x - y)[a.length >> 1];
  return { rate: out.hit / n, extra: out.extra / n, side: out.side / out.hit, power: middle(out.power), lift: middle(out.lift), late: middle(out.late) };
}

for (const [sport, list] of Object.entries(STROKES)) {
  test(`${sport}: every stroke of the real game is felt, on the right side, for both hands`, (t) => {
    for (const [name, stroke] of Object.entries(list)) for (const pace of [0.65, 1]) {
      const s = play(sport, name, stroke, { pace });
      t.diagnostic(`${name} at ${pace}: felt ${(100 * s.rate).toFixed(0)}%, side ${(100 * s.side).toFixed(0)}%, power ${s.power.toFixed(2)}, lift ${s.lift.toFixed(2)}, ${s.late.toFixed(0)} ms after the hand's fastest moment`);
      assert.ok(s.rate >= 0.8, `${name} at ${pace}: felt ${s.rate}`);
      assert.ok(s.side >= 0.93, `${name} at ${pace}: side ${s.side}`);
      assert.ok(s.extra <= 0.1, `${name} at ${pace}: wind-ups taken for hits ${s.extra}`);
      assert.ok(Math.abs(s.late) < 80, `${name}: late ${s.late}`);
      if (stroke.soft) assert.ok(s.power < 0.58, `${name} is a soft stroke: ${s.power}`);
      else if (pace === 1 && stroke.side !== 'under') assert.ok(s.power > 0.65, `${name} is a full stroke: ${s.power}`);
      if (stroke.side === 'under') assert.ok(s.lift > 0.5, `${name} goes up: ${s.lift}`);
    }
  });
}

test('a serve after a proper racket drop is an overhead, a scoop from below is not', () => {
  assert.ok(play('tennis', 'drop', STROKES.tennis['serve with racket drop'], { pace: 1 }).side > 0.95);
  assert.ok(play('badminton', 'lift', { ...STROKES.badminton['underarm lift'], side: 'under' }, { pace: 1, hint: false }).side > 0.95);
});

test('a twist of the wrist during a forehand barely changes it', () => {
  const run = (pro) => {
    const { samples } = perform({}, [[450, { trunk: -50, plane: 95, elev: 45, rot: 0, elbow: 50 }], [330, { trunk: 40, plane: 5, elev: 80, rot: 45, elbow: 95, pro }], [450, { trunk: 0, plane: 10, elev: 25, rot: 20, elbow: 85, pro: 0 }]]);
    const det = new MotionDetector({ kind: 'racket', sport: 'tennis' });
    return samples.map((s) => det.push(s)).find(Boolean);
  };
  const plain = run(0);
  for (const pro of [-25, 25]) {
    const e = run(pro);
    assert.equal(e.side, 'fore');
    assert.ok(Math.abs(e.spin - plain.spin) < 0.3, `spin ${plain.spin} -> ${e.spin}`);
    assert.ok(Math.abs(e.power - plain.power) < 0.25, `power ${plain.power} -> ${e.power}`);
  }
});

test('an upright phone rolled in the hand is not a swing, however fast', () => {
  for (const sport of ['tennis', 'tabletennis']) {
    const det = new MotionDetector({ kind: 'racket', sport });
    const { samples } = perform({ elbow: 90, elev: 20, grip: 70 }, [[4000, {}]], { waves: [{ joint: 'pro', size: 0, hz: 1 }] });
    for (const s of samples) {
      const roll = 500 * Math.sin(s.t / 90);
      assert.equal(det.push({ ...s, ry: s.ry + roll }), null);
    }
  }
});

test('bowling: a thumb that lifts late still counts, and an ordinary arm rolls nearly straight', () => {
  const late = (ms, pro) => {
    const start = { elev: 60, elbow: 20, grip: 5, plane: 0, rot: 0, lean: 10 };
    const { samples, strokes } = perform(start, [[700, { elev: -45, elbow: 5 }], [600, { elev: 70, elbow: 15, pro }]], { before: 700 });
    const det = new MotionDetector({ kind: 'bowl' });
    let held = false;
    for (const s of samples) {
      if (!held && s.t > 5300) { det.holdStart(); held = true; }
      if (s.t - 5000 > strokes[1].at + ms) return det.holdEnd();
      det.push(s);
    }
    return null;
  };
  for (const ms of [-40, 0, 120, 220]) assert.ok(late(ms, 0)?.power > 0.4, `${ms} ms after the fastest moment: ${JSON.stringify(late(ms, 0))}`);
  assert.ok(Math.abs(late(40, 12).spin) < 0.35, `an unmeant turn of the hand: ${late(40, 12).spin}`);
  assert.ok(TUNING.bowl.loose > 0);
});
